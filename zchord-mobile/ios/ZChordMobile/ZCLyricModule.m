#import <UIKit/UIKit.h>
#import <QuartzCore/QuartzCore.h>
#import <math.h>
#import <React/RCTConvert.h>
#import <React/RCTEventEmitter.h>
#import <React/RCTUtils.h>

static CGFloat ZCClamp(CGFloat value, CGFloat min, CGFloat max)
{
  return MAX(min, MIN(max, value));
}

// Only the visible text receives touches. A locked lyric never intercepts the app below it.
@interface ZCFloatingLyrics : UIView
@property (nonatomic, strong) NSMutableDictionary *style;
@property (nonatomic, strong) UIView *clip;
@property (nonatomic, strong) UILabel *label;
@property (nonatomic, copy) NSDictionary *line;
@property (nonatomic, copy) void (^onMove)(CGFloat x, CGFloat y);
@end

@implementation ZCFloatingLyrics

- (instancetype)initWithFrame:(CGRect)frame
{
  if ((self = [super initWithFrame:frame])) {
    _style = [NSMutableDictionary new];
    self.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    _clip = [UIView new];
    _clip.clipsToBounds = YES;
    [self addSubview:_clip];
    _label = [UILabel new];
    _label.layer.shadowOffset = CGSizeMake(0, 1);
    _label.layer.shadowRadius = 1.5;
    _label.layer.shadowOpacity = 1;
    [_clip addSubview:_label];
    [_clip addGestureRecognizer:[[UIPanGestureRecognizer alloc] initWithTarget:self action:@selector(drag:)]];
  }
  return self;
}

- (BOOL)pointInside:(CGPoint)point withEvent:(UIEvent *)event
{
  return !_clip.hidden && _clip.userInteractionEnabled && CGRectContainsPoint(_clip.frame, point);
}

- (CGRect)availableRect
{
  return CGRectInset(UIEdgeInsetsInsetRect(self.bounds, self.safeAreaInsets), 10, 6);
}

- (CGPoint)originInSize:(CGSize)size
{
  CGFloat width = size.width * ZCClamp([_style[@"width"] doubleValue], 10, 100) / 100;
  CGFloat height = _label.font.lineHeight * ZCClamp([_style[@"maxLineNum"] integerValue], 1, 8);
  return CGPointMake(ZCClamp(size.width * [_style[@"lyricViewX"] doubleValue] / 100, 0, size.width - width),
                     ZCClamp(size.height * [_style[@"lyricViewY"] doubleValue] / 100, 0, size.height - height));
}

- (void)drag:(UIPanGestureRecognizer *)gesture
{
  CGSize size = self.availableRect.size;
  if (size.width <= 0 || size.height <= 0) return;
  CGPoint delta = [gesture translationInView:self];
  CGPoint origin = [self originInSize:size];
  [gesture setTranslation:CGPointZero inView:self];
  _style[@"lyricViewX"] = @((origin.x + delta.x) * 100 / size.width);
  _style[@"lyricViewY"] = @((origin.y + delta.y) * 100 / size.height);
  [self setNeedsLayout];
  if (gesture.state == UIGestureRecognizerStateEnded || gesture.state == UIGestureRecognizerStateCancelled) {
    origin = [self originInSize:size];
    if (_onMove) _onMove(origin.x * 100 / size.width, origin.y * 100 / size.height);
  }
}

- (void)layoutSubviews
{
  [super layoutSubviews];
  CGRect area = self.availableRect;
  if (_clip.hidden || area.size.width <= 0 || area.size.height <= 0) return;
  CGPoint origin = [self originInSize:area.size];
  CGFloat width = area.size.width * ZCClamp([_style[@"width"] doubleValue], 10, 100) / 100;
  CGFloat height = MIN(area.size.height, ceil(_label.font.lineHeight * ZCClamp([_style[@"maxLineNum"] integerValue], 1, 8)));
  BOOL single = [_style[@"isSingleLine"] boolValue];
  CGSize textSize = [_label sizeThatFits:CGSizeMake(single ? CGFLOAT_MAX : width, CGFLOAT_MAX)];
  CGFloat w = MIN(width, ceil(textSize.width)), h = MIN(height, ceil(textSize.height));
  NSString *x = _style[@"textX"], *y = _style[@"textY"];
  CGFloat left = [x isEqual:@"RIGHT"] ? width - w : [x isEqual:@"CENTER"] ? (width - w) / 2 : 0;
  CGFloat top = [y isEqual:@"BOTTOM"] ? height - h : [y isEqual:@"CENTER"] ? (height - h) / 2 : 0;
  BOOL resized = _clip.bounds.size.width != w;
  _clip.frame = CGRectMake(CGRectGetMinX(area) + origin.x + left, CGRectGetMinY(area) + origin.y + top, w, h);
  _label.frame = CGRectMake(0, 0, single ? ceil(textSize.width) : w, h);
  if (resized) [_label.layer removeAnimationForKey:@"scroll"];
  if (single && textSize.width > w && !UIAccessibilityIsReduceMotionEnabled() && ![_label.layer animationForKey:@"scroll"]) {
    CABasicAnimation *scroll = [CABasicAnimation animationWithKeyPath:@"transform.translation.x"];
    scroll.fromValue = @0;
    scroll.toValue = @(w - textSize.width);
    scroll.duration = MAX(2, (textSize.width - w) / 36);
    scroll.beginTime = CACurrentMediaTime() + 0.6;
    scroll.fillMode = kCAFillModeForwards;
    scroll.removedOnCompletion = NO;
    [_label.layer addAnimation:scroll forKey:@"scroll"];
  }
}

- (void)updateText
{
  NSString *text = _line[@"text"];
  _clip.hidden = !text.length;
  [_label.layer removeAnimationForKey:@"scroll"];
  if (_clip.hidden) return;
  NSMutableAttributedString *result = [[NSMutableAttributedString alloc] initWithString:text attributes:@{
    NSForegroundColorAttributeName: [RCTConvert UIColor:_style[@"playedColor"]] ?: UIColor.systemGreenColor
  }];
  if (![_style[@"isSingleLine"] boolValue]) {
    for (NSString *extra in _line[@"extendedLyrics"]) {
      [result appendAttributedString:[[NSAttributedString alloc] initWithString:[@"\n" stringByAppendingString:extra]
                                                                    attributes:@{
        NSForegroundColorAttributeName: [RCTConvert UIColor:_style[@"unplayColor"]] ?: UIColor.whiteColor
      }]];
    }
  }
  _label.attributedText = result;
  [self setNeedsLayout];
}

- (void)applyStyle:(NSDictionary *)changes
{
  [_style addEntriesFromDictionary:changes];
  _clip.userInteractionEnabled = ![_style[@"isLock"] boolValue];
  _clip.alpha = ZCClamp([_style[@"alpha"] doubleValue], 0.1, 1);
  _label.font = [UIFont systemFontOfSize:ZCClamp([_style[@"textSize"] doubleValue], 10, 50) weight:UIFontWeightSemibold];
  _label.numberOfLines = [_style[@"isSingleLine"] boolValue] ? 1 : ZCClamp([_style[@"maxLineNum"] integerValue], 1, 8);
  _label.layer.shadowColor = [RCTConvert UIColor:_style[@"shadowColor"]].CGColor;
  NSString *x = _style[@"textX"];
  _label.textAlignment = [x isEqual:@"CENTER"] ? NSTextAlignmentCenter : [x isEqual:@"RIGHT"] ? NSTextAlignmentRight : NSTextAlignmentLeft;
  [self updateText];
}

- (void)setLine:(NSDictionary *)line
{
  _line = [line copy];
  [self updateText];
  if (line && [_style[@"isShowToggleAnima"] boolValue] && !UIAccessibilityIsReduceMotionEnabled()) {
    CATransition *fade = [CATransition animation];
    fade.type = kCATransitionFade;
    fade.duration = 0.22;
    [_clip.layer addAnimation:fade forKey:@"line"];
  }
}

@end

// React Native animation frames stop in the background. Use the parsed LRC timeline
// and a monotonic clock so remote line updates can continue during audio playback.
@interface ZCLyricModule : RCTEventEmitter
@end

@implementation ZCLyricModule {
  ZCFloatingLyrics *_overlay;
  NSTimer *_timer;
  NSArray<NSDictionary *> *_lines;
  NSUInteger _index;
  double _offset, _rate, _position, _startedAt;
  BOOL _playing, _remote, _observing;
}

RCT_EXPORT_MODULE(LyricModule)

+ (BOOL)requiresMainQueueSetup { return YES; }
- (dispatch_queue_t)methodQueue { return dispatch_get_main_queue(); }

- (instancetype)init
{
  if ((self = [super init])) {
    _rate = 1;
    _index = NSNotFound;
    NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
    [center addObserver:self selector:@selector(refreshForState:) name:UIApplicationDidBecomeActiveNotification object:nil];
    [center addObserver:self selector:@selector(refreshForState:) name:UIApplicationDidEnterBackgroundNotification object:nil];
  }
  return self;
}

- (NSArray<NSString *> *)supportedEvents { return @[@"set-position", @"lyric-line-play"]; }
- (void)startObserving { _observing = YES; }
- (void)stopObserving { _observing = NO; }

- (void)invalidate
{
  [super invalidate];
  [NSNotificationCenter.defaultCenter removeObserver:self];
  [_timer invalidate];
  [_overlay removeFromSuperview];
}

- (double)currentPosition
{
  return _position + (_playing ? (NSProcessInfo.processInfo.systemUptime - _startedAt) * 1000 * _rate : 0);
}

- (void)refreshForState:(NSNotification *)note
{
  [self refresh];
}

- (void)refresh
{
  [_timer invalidate];
  _timer = nil;
  BOOL visible = _overlay && UIApplication.sharedApplication.applicationState != UIApplicationStateBackground;
  if (!_remote && !visible) return;

  NSUInteger index = NSNotFound;
  if (_playing && _lines.count) {
    double time = self.currentPosition + _offset;
    // Recompute after seeks, rate changes or late timer callbacks instead of counting ticks.
    NSUInteger first = 0, end = _lines.count;
    while (first < end) {
      NSUInteger mid = first + (end - first) / 2;
      if ([_lines[mid][@"time"] doubleValue] <= time) first = mid + 1;
      else end = mid;
    }
    index = first ? first - 1 : 0;
    if (index + 1 < _lines.count) {
      double delay = ([_lines[index + 1][@"time"] doubleValue] - time) / (_rate * 1000);
      __weak typeof(self) weakSelf = self;
      _timer = [NSTimer timerWithTimeInterval:MAX(delay, 0.001) repeats:NO block:^(NSTimer *timer) {
        [weakSelf refresh];
      }];
      [NSRunLoop.mainRunLoop addTimer:_timer forMode:NSRunLoopCommonModes];
    }
  }
  NSDictionary *line = index == NSNotFound ? nil : _lines[index];
  // The navigation library installs its root controller after player initialization.
  if (visible && !_overlay.superview) {
    UIWindow *window = UIApplication.sharedApplication.delegate.window ?: RCTKeyWindow();
    _overlay.frame = window.bounds;
    [window addSubview:_overlay];
  }
  if (visible && _overlay.line != line) {
    if (line) [_overlay.superview bringSubviewToFront:_overlay];
    _overlay.line = line;
  }
  if (_remote && _observing && _index != index) {
    [self sendEventWithName:@"lyric-line-play" body:line ?: @{@"text": @"", @"extendedLyrics": @[]}];
  }
  _index = index;
}

RCT_EXPORT_METHOD(showDesktopLyric:(NSDictionary *)style
                  resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  UIWindow *window = UIApplication.sharedApplication.delegate.window ?: RCTKeyWindow();
  if (!window) {
    reject(@"no_window", @"Cannot show lyrics without a window", nil);
    return;
  }
  if (!_overlay) {
    _overlay = [[ZCFloatingLyrics alloc] initWithFrame:window.bounds];
    __weak typeof(self) weakSelf = self;
    _overlay.onMove = ^(CGFloat x, CGFloat y) {
      [weakSelf sendEventWithName:@"set-position" body:@{@"x": @(x), @"y": @(y)}];
    };
    [window addSubview:_overlay];
  }
  [_overlay applyStyle:style];
  [self refresh];
  resolve(nil);
}

RCT_EXPORT_METHOD(hideDesktopLyric)
{
  [_overlay removeFromSuperview];
  _overlay = nil;
  [self refresh];
}

RCT_EXPORT_METHOD(setSendLyricTextEvent:(BOOL)send)
{
  _remote = send;
  _index = NSNotFound;
  [self refresh];
}

RCT_EXPORT_METHOD(setTimeline:(NSArray *)lines offset:(double)offset)
{
  _offset = offset;
  _lines = lines;
  _playing = NO;
  [self refresh];
}

RCT_EXPORT_METHOD(play:(double)time)
{
  _position = time;
  _startedAt = NSProcessInfo.processInfo.systemUptime;
  _playing = YES;
  [self refresh];
}

RCT_EXPORT_METHOD(pause)
{
  _playing = NO;
  [self refresh];
}

RCT_EXPORT_METHOD(setPlaybackRate:(double)rate)
{
  if (!isfinite(rate) || rate <= 0) return;
  _position = self.currentPosition;
  _startedAt = NSProcessInfo.processInfo.systemUptime;
  _rate = rate;
  [self refresh];
}

RCT_EXPORT_METHOD(toggleLock:(BOOL)value) { [_overlay applyStyle:@{@"isLock": @(value)}]; }
RCT_EXPORT_METHOD(setAlpha:(double)value) { [_overlay applyStyle:@{@"alpha": @(value)}]; }
RCT_EXPORT_METHOD(setTextSize:(double)value) { [_overlay applyStyle:@{@"textSize": @(value)}]; }
RCT_EXPORT_METHOD(setMaxLineNum:(double)value) { [_overlay applyStyle:@{@"maxLineNum": @(value)}]; }
RCT_EXPORT_METHOD(setWidth:(double)value) { [_overlay applyStyle:@{@"width": @(value)}]; }
RCT_EXPORT_METHOD(setSingleLine:(BOOL)value) { [_overlay applyStyle:@{@"isSingleLine": @(value)}]; }
RCT_EXPORT_METHOD(setShowToggleAnima:(BOOL)value) { [_overlay applyStyle:@{@"isShowToggleAnima": @(value)}]; }
RCT_EXPORT_METHOD(setPosition:(double)x y:(double)y)
{
  [_overlay applyStyle:@{@"lyricViewX": @(x), @"lyricViewY": @(y)}];
}
RCT_EXPORT_METHOD(setLyricTextPosition:(NSString *)x y:(NSString *)y)
{
  [_overlay applyStyle:@{@"textX": x, @"textY": y}];
}
RCT_EXPORT_METHOD(setColor:(double)unplayed played:(double)played shadow:(double)shadow)
{
  [_overlay applyStyle:@{@"unplayColor": @(unplayed), @"playedColor": @(played), @"shadowColor": @(shadow)}];
}

@end
