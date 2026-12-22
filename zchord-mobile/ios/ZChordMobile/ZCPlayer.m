#import <React/RCTEventEmitter.h>
#import <MediaPlayer/MediaPlayer.h>
#import <UIKit/UIKit.h>
#import "ZCPlayerCache.h"

static void *ZCPlaybackObservation = &ZCPlaybackObservation;

static double Seconds(CMTime time)
{
  return CMTIME_IS_NUMERIC(time) ? MAX(0, CMTimeGetSeconds(time)) : 0;
}

static NSURL *MediaURL(NSString *path)
{
  if (![path isKindOfClass:NSString.class] || !path.length) return nil;
  if (path.isAbsolutePath) return [NSURL fileURLWithPath:path];
  NSURL *url = [NSURL URLWithString:path];
  if (!url) url = [NSURL URLWithString:[path stringByAddingPercentEncodingWithAllowedCharacters:NSCharacterSet.URLFragmentAllowedCharacterSet]];
  if (url.isFileURL || (url.host.length && [@[@"http", @"https"] containsObject:url.scheme.lowercaseString])) return url;
  return nil;
}

@interface ZCPlayer : RCTEventEmitter
@end

@implementation ZCPlayer {
  AVPlayer *_player;
  ZCPlayerCache *_cache;
  long long _capacity;
  NSURL *_source;
  NSString *_trackID;
  NSString *_state;
  float _speed;
  double _startTime;
  BOOL _ready;
  BOOL _shouldPlay;
  BOOL _resumeAfterInterruption;
  BOOL _listening;
  NSMutableDictionary *_metadata;
  NSString *_cover;
  NSURLSessionDataTask *_imageTask;
  NSMutableArray<void (^)(void)> *_removeCommands;
  UIBackgroundTaskIdentifier _transition;
}

RCT_EXPORT_MODULE(ZCPlayer)

+ (BOOL)requiresMainQueueSetup { return YES; }
- (dispatch_queue_t)methodQueue { return dispatch_get_main_queue(); }

- (instancetype)init
{
  if ((self = [super init])) {
    _trackID = @"";
    _speed = 1;
    _metadata = [NSMutableDictionary dictionary];
    _transition = UIBackgroundTaskInvalid;
  }
  return self;
}

- (NSArray<NSString *> *)supportedEvents
{
  return @[@"zc-player-state", @"zc-player-command", @"zc-player-buffer", @"zc-player-seeked", @"zc-player-duration"];
}

- (void)startObserving { _listening = YES; }
- (void)stopObserving { _listening = NO; }

- (void)endTransition
{
  if (_transition == UIBackgroundTaskInvalid) return;
  [UIApplication.sharedApplication endBackgroundTask:_transition];
  _transition = UIBackgroundTaskInvalid;
}

// A track boundary can require another asynchronous source lookup while locked.
- (void)beginTransition
{
  [self endTransition];
  __weak ZCPlayer *weakSelf = self;
  _transition = [UIApplication.sharedApplication beginBackgroundTaskWithName:@"ZChordTrackChange"
    expirationHandler:^{ [weakSelf endTransition]; }];
  UIBackgroundTaskIdentifier task = _transition;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 20 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
    ZCPlayer *owner = weakSelf;
    if (owner && owner->_transition == task) [owner endTransition];
  });
}

- (void)registerCommand:(MPRemoteCommand *)command action:(NSString *)action
{
  __weak ZCPlayer *weakSelf = self;
  command.enabled = YES;
  id token = [command addTargetWithHandler:^MPRemoteCommandHandlerStatus(MPRemoteCommandEvent *event) {
    if (!weakSelf) return MPRemoteCommandHandlerStatusNoSuchContent;
    double position = [event isKindOfClass:MPChangePlaybackPositionCommandEvent.class] ?
      ((MPChangePlaybackPositionCommandEvent *)event).positionTime : 0;
    dispatch_async(dispatch_get_main_queue(), ^{
      ZCPlayer *owner = weakSelf;
      if (!owner || !owner->_listening) return;
      NSString *name = [action isEqualToString:@"toggle"] ? (owner->_shouldPlay ? @"pause" : @"play") : action;
      if ([name isEqualToString:@"next"] || [name isEqualToString:@"previous"]) [owner beginTransition];
      [owner sendEventWithName:@"zc-player-command" body:@{@"action": name, @"position": @(position)}];
    });
    return MPRemoteCommandHandlerStatusSuccess;
  }];
  [_removeCommands addObject:^{ [command removeTarget:token]; }];
}

- (void)registerControls
{
  _removeCommands = [NSMutableArray array];
  MPRemoteCommandCenter *center = MPRemoteCommandCenter.sharedCommandCenter;
  [self registerCommand:center.playCommand action:@"play"];
  [self registerCommand:center.pauseCommand action:@"pause"];
  [self registerCommand:center.stopCommand action:@"pause"];
  [self registerCommand:center.togglePlayPauseCommand action:@"toggle"];
  [self registerCommand:center.nextTrackCommand action:@"next"];
  [self registerCommand:center.previousTrackCommand action:@"previous"];
  [self registerCommand:center.changePlaybackPositionCommand action:@"seek"];
  NSNotificationCenter *notifications = NSNotificationCenter.defaultCenter;
  [notifications addObserver:self selector:@selector(interruption:) name:AVAudioSessionInterruptionNotification object:nil];
  [notifications addObserver:self selector:@selector(routeChanged:) name:AVAudioSessionRouteChangeNotification object:nil];
}

RCT_EXPORT_METHOD(setup:(NSDictionary *)options resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  AVAudioSessionCategoryOptions mode = [options[@"isHandleAudioFocus"] boolValue] ? 0 : AVAudioSessionCategoryOptionMixWithOthers;
  NSError *error = nil;
  if (![AVAudioSession.sharedInstance setCategory:AVAudioSessionCategoryPlayback mode:AVAudioSessionModeDefault options:mode error:&error]) {
    reject(@"audio_session", error.localizedDescription, error);
    return;
  }
  if (!_player) {
    _player = [AVPlayer new];
    _player.allowsExternalPlayback = YES;
    [_player addObserver:self forKeyPath:@"timeControlStatus" options:0 context:ZCPlaybackObservation];
    [self registerControls];
  }
  _capacity = MAX(0, [options[@"cacheSize"] longLongValue]) * 1024LL * 1024;
  [self setVolume:[options[@"volume"] floatValue]];
  [self setRate:[options[@"playRate"] floatValue]];
  resolve(nil);
}

- (double)position { return _ready && _player.currentItem ? Seconds(_player.currentTime) : _startTime; }
- (double)duration { return _player.currentItem ? Seconds(_player.currentItem.duration) : 0; }

- (double)buffered
{
  if (!_ready) return 0;
  if (_source.isFileURL) return 1;
  double duration = [self duration];
  if (!duration) return 0;
  double position = [self position];
  for (NSValue *value in _player.currentItem.loadedTimeRanges) {
    CMTimeRange range = value.CMTimeRangeValue;
    double end = Seconds(CMTimeRangeGetEnd(range));
    if (Seconds(range.start) <= position + 0.1 && end >= position) return MIN(1, end / duration);
  }
  return 0;
}

- (void)sendBuffer
{
  if (_listening) [self sendEventWithName:@"zc-player-buffer" body:@{@"id": _trackID, @"buffered": @([self buffered])}];
}

RCT_EXPORT_METHOD(snapshot:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  resolve(@{@"position": @([self position]), @"duration": @([self duration]), @"buffered": @([self buffered])});
}

- (void)publish
{
  if (!_metadata[MPMediaItemPropertyTitle]) return;
  _metadata[MPNowPlayingInfoPropertyElapsedPlaybackTime] = @([self position]);
  _metadata[MPNowPlayingInfoPropertyPlaybackRate] = @(_player.timeControlStatus == AVPlayerTimeControlStatusPlaying ? _player.rate : 0);
  _metadata[MPNowPlayingInfoPropertyDefaultPlaybackRate] = @(_speed);
  _metadata[MPMediaItemPropertyPlaybackDuration] = @([self duration]);
  MPNowPlayingInfoCenter.defaultCenter.nowPlayingInfo = _metadata.copy;
}

- (void)applyImage:(UIImage *)image forCover:(NSString *)cover
{
  if (!image || ![_cover isEqualToString:cover]) return;
  _metadata[MPMediaItemPropertyArtwork] = [[MPMediaItemArtwork alloc] initWithBoundsSize:image.size requestHandler:^UIImage *(CGSize size) {
    return image;
  }];
  [self publish];
}

RCT_EXPORT_METHOD(updateMetadata:(NSDictionary *)info)
{
  if (!_trackID.length) return;
  if (info[@"title"]) _metadata[MPMediaItemPropertyTitle] = info[@"title"];
  if (info[@"artist"]) _metadata[MPMediaItemPropertyArtist] = info[@"artist"];
  if (info[@"album"]) _metadata[MPMediaItemPropertyAlbumTitle] = info[@"album"];
  NSString *cover = info[@"artwork"];
  if (cover && ![_cover isEqualToString:cover]) {
    _cover = [cover copy];
    [_imageTask cancel];
    _imageTask = nil;
    [_metadata removeObjectForKey:MPMediaItemPropertyArtwork];
    NSURL *url = MediaURL(cover);
    __weak ZCPlayer *weakSelf = self;
    if (url.isFileURL) {
      dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
        UIImage *image = [UIImage imageWithContentsOfFile:url.path];
        dispatch_async(dispatch_get_main_queue(), ^{ [weakSelf applyImage:image forCover:cover]; });
      });
    } else if (url) {
      _imageTask = [NSURLSession.sharedSession dataTaskWithURL:url completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
        if (error || !data.length) return;
        UIImage *image = [UIImage imageWithData:data];
        dispatch_async(dispatch_get_main_queue(), ^{ [weakSelf applyImage:image forCover:cover]; });
      }];
      [_imageTask resume];
    }
  }
  [self publish];
}

- (void)emitState:(NSString *)state error:(NSError *)error
{
  if ([_state isEqualToString:state] || !_trackID.length) return;
  _state = state;
  if ([state isEqualToString:@"Playing"] || [state isEqualToString:@"Paused"]) [self endTransition];
  if (_listening) [self sendEventWithName:@"zc-player-state" body:@{
    @"id": _trackID, @"state": state, @"message": error.localizedDescription ?: @""
  }];
  [self publish];
}

- (void)detach
{
  _ready = NO;
  AVPlayerItem *item = _player.currentItem;
  if (item) {
    for (NSString *key in @[@"status", @"loadedTimeRanges", @"duration"]) {
      [item removeObserver:self forKeyPath:key context:ZCPlaybackObservation];
    }
    NSNotificationCenter *notifications = NSNotificationCenter.defaultCenter;
    [notifications removeObserver:self name:AVPlayerItemDidPlayToEndTimeNotification object:item];
    [notifications removeObserver:self name:AVPlayerItemFailedToPlayToEndTimeNotification object:item];
    [_player replaceCurrentItemWithPlayerItem:nil];
  }
  [_cache invalidate];
  _cache = nil;
}

- (void)attachAsset:(AVURLAsset *)asset
{
  AVPlayerItem *item = [AVPlayerItem playerItemWithAsset:asset];
  item.audioTimePitchAlgorithm = AVAudioTimePitchAlgorithmSpectral;
  NSNotificationCenter *notifications = NSNotificationCenter.defaultCenter;
  [notifications addObserver:self selector:@selector(itemEnded:) name:AVPlayerItemDidPlayToEndTimeNotification object:item];
  [notifications addObserver:self selector:@selector(itemEnded:) name:AVPlayerItemFailedToPlayToEndTimeNotification object:item];
  for (NSString *key in @[@"status", @"loadedTimeRanges", @"duration"]) {
    [item addObserver:self forKeyPath:key options:NSKeyValueObservingOptionInitial context:ZCPlaybackObservation];
  }
  [_player replaceCurrentItemWithPlayerItem:item];
}

- (void)failed:(NSError *)error
{
  if (_cache) {
    _startTime = [self position];
    [self detach];
    [self attachAsset:[AVURLAsset URLAssetWithURL:_source options:nil]];
    return;
  }
  _shouldPlay = NO;
  [self beginTransition];
  [self emitState:@"Error" error:error];
}

RCT_EXPORT_METHOD(replace:(NSString *)identifier url:(NSString *)path position:(double)position metadata:(NSDictionary *)metadata)
{
  [self detach];
  _state = nil;
  _trackID = identifier;
  _source = MediaURL(path);
  _startTime = MAX(0, position);
  _shouldPlay = YES;
  _resumeAfterInterruption = NO;
  [self updateMetadata:metadata];
  [self sendBuffer];
  [self emitState:@"Connecting" error:nil];
  if (!_source) {
    [self failed:[NSError errorWithDomain:NSURLErrorDomain code:NSURLErrorBadURL userInfo:nil]];
    return;
  }
  if (_capacity > 0 && !_source.isFileURL && ![@[@"m3u8", @"m3u"] containsObject:_source.pathExtension.lowercaseString]) {
    _cache = [[ZCPlayerCache alloc] initWithURL:_source capacity:_capacity];
  }
  [self attachAsset:_cache.asset ?: [AVURLAsset URLAssetWithURL:_source options:nil]];
}

RCT_EXPORT_METHOD(play)
{
  if (!_player.currentItem) return;
  _shouldPlay = YES;
  if (!_ready) return;
  NSError *error = nil;
  if (![AVAudioSession.sharedInstance setActive:YES error:&error]) {
    _shouldPlay = NO;
    [self emitState:@"Paused" error:error];
    return;
  }
  _player.rate = _speed;
}

RCT_EXPORT_METHOD(pause)
{
  _shouldPlay = NO;
  _resumeAfterInterruption = NO;
  [_player pause];
  [self emitState:@"Paused" error:nil];
}

RCT_EXPORT_METHOD(stop)
{
  _shouldPlay = NO;
  _resumeAfterInterruption = NO;
  _trackID = @"";
  _startTime = 0;
  _source = nil;
  _state = nil;
  [_player pause];
  [self detach];
  [_imageTask cancel];
  _imageTask = nil;
  _cover = nil;
  [_metadata removeAllObjects];
  MPNowPlayingInfoCenter.defaultCenter.nowPlayingInfo = nil;
  [self sendBuffer];
}

RCT_EXPORT_METHOD(seek:(double)seconds)
{
  _startTime = MAX(0, seconds);
  if (!_ready) return;
  if ([self duration] > 0) _startTime = MIN(_startTime, [self duration]);
  __weak ZCPlayer *weakSelf = self;
  NSString *track = _trackID;
  [_player seekToTime:CMTimeMakeWithSeconds(_startTime, 600) toleranceBefore:kCMTimeZero toleranceAfter:kCMTimeZero
    completionHandler:^(BOOL finished) {
      if (!finished) return;
      dispatch_async(dispatch_get_main_queue(), ^{
        ZCPlayer *owner = weakSelf;
        if (!owner || ![owner->_trackID isEqualToString:track]) return;
        [owner publish];
        [owner sendBuffer];
        if (owner->_listening && owner->_shouldPlay && owner->_player.timeControlStatus == AVPlayerTimeControlStatusPlaying) {
          [owner sendEventWithName:@"zc-player-seeked" body:@{@"id": track, @"position": @([owner position])}];
        }
      });
    }];
}

RCT_EXPORT_METHOD(setRate:(float)rate)
{
  _speed = MAX(0.6f, MIN(rate, 2.f));
  if (_ready && _shouldPlay) _player.rate = _speed;
  [self publish];
}

RCT_EXPORT_METHOD(setVolume:(float)volume)
{
  _player.volume = MAX(0.f, MIN(1.f, volume));
}

- (void)observeValueForKeyPath:(NSString *)keyPath ofObject:(id)object change:(NSDictionary *)change context:(void *)context
{
  if (context != ZCPlaybackObservation) {
    [super observeValueForKeyPath:keyPath ofObject:object change:change context:context];
    return;
  }
  dispatch_async(dispatch_get_main_queue(), ^{
    AVPlayerItem *item = self->_player.currentItem;
    if (!item || (object != item && object != self->_player)) return;
    if ([keyPath isEqualToString:@"status"]) {
      if (item.status == AVPlayerItemStatusFailed) {
        [self failed:item.error];
      } else if (item.status == AVPlayerItemStatusReadyToPlay && !self->_ready) {
        self->_ready = YES;
        if (self->_startTime) [self seek:self->_startTime];
        if (self->_shouldPlay) [self play];
        [self sendBuffer];
      }
    } else if ([keyPath isEqualToString:@"timeControlStatus"]) {
      if (!self->_shouldPlay || !self->_ready) return;
      if (self->_player.timeControlStatus == AVPlayerTimeControlStatusPlaying) {
        [self emitState:@"Playing" error:nil];
      } else if (self->_player.timeControlStatus == AVPlayerTimeControlStatusWaitingToPlayAtSpecifiedRate) {
        [self emitState:@"Buffering" error:nil];
      }
    } else if ([keyPath isEqualToString:@"duration"]) {
      if (self->_listening && [self duration] > 0) {
        [self sendEventWithName:@"zc-player-duration" body:@{@"id": self->_trackID, @"duration": @([self duration])}];
      }
      [self publish];
    } else [self sendBuffer];
  });
}

- (void)itemEnded:(NSNotification *)notification
{
  dispatch_async(dispatch_get_main_queue(), ^{
    if (notification.object != self->_player.currentItem) return;
    if ([notification.name isEqualToString:AVPlayerItemFailedToPlayToEndTimeNotification]) {
      [self failed:notification.userInfo[AVPlayerItemFailedToPlayToEndTimeErrorKey]];
      return;
    }
    self->_shouldPlay = NO;
    [self beginTransition];
    [self emitState:@"Ended" error:nil];
  });
}

- (void)interruption:(NSNotification *)notification
{
  dispatch_async(dispatch_get_main_queue(), ^{
    NSDictionary *data = notification.userInfo;
    if ([data[AVAudioSessionInterruptionTypeKey] integerValue] == AVAudioSessionInterruptionTypeBegan) {
      BOOL resume = self->_shouldPlay;
      [self pause];
      self->_resumeAfterInterruption = resume;
    } else if (self->_resumeAfterInterruption) {
      self->_resumeAfterInterruption = NO;
      if ([data[AVAudioSessionInterruptionOptionKey] unsignedIntegerValue] & AVAudioSessionInterruptionOptionShouldResume) [self play];
    }
  });
}

- (void)routeChanged:(NSNotification *)notification
{
  if ([notification.userInfo[AVAudioSessionRouteChangeReasonKey] integerValue] == AVAudioSessionRouteChangeReasonOldDeviceUnavailable) {
    dispatch_async(dispatch_get_main_queue(), ^{ [self pause]; });
  }
}

RCT_EXPORT_METHOD(cacheSize:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  [ZCPlayerCache size:^(NSNumber *size) { resolve(size); }];
}

RCT_EXPORT_METHOD(isCached:(NSString *)url resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  if (_capacity <= 0) {
    resolve(@NO);
    return;
  }
  [ZCPlayerCache containsURL:MediaURL(url) completion:^(NSNumber *cached) { resolve(cached); }];
}

RCT_EXPORT_METHOD(clearCache:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  [ZCPlayerCache clear:^(NSError *error) {
    if (error) reject(@"player_cache_clear", error.localizedDescription, error);
    else resolve(nil);
  }];
}

- (void)invalidate
{
  [super invalidate];
  [self endTransition];
  [[NSNotificationCenter defaultCenter] removeObserver:self];
  for (void (^remove)(void) in _removeCommands) remove();
  [_player removeObserver:self forKeyPath:@"timeControlStatus" context:ZCPlaybackObservation];
  [self stop];
  _player = nil;
  [AVAudioSession.sharedInstance setActive:NO withOptions:AVAudioSessionSetActiveOptionNotifyOthersOnDeactivation error:nil];
}
@end
