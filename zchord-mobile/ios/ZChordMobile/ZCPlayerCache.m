#import "ZCPlayerCache.h"
#import <CommonCrypto/CommonDigest.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>

// Serve AVFoundation's byte ranges from the same requests that populate the cache.
// Non-range responses, playlists and live streams are handed back to native AVPlayer.
static const long long ZCBlockSize = 256 * 1024;
static NSUInteger ZCClearGeneration;

static dispatch_queue_t CacheQueue(void)
{
  static dispatch_queue_t queue;
  static dispatch_once_t once;
  dispatch_once(&once, ^{ queue = dispatch_queue_create("cn.zichord.music.audio-cache", DISPATCH_QUEUE_SERIAL); });
  return queue;
}

static NSURL *CacheFolder(NSURL *root, NSURL *url)
{
  NSData *data = [url.absoluteString dataUsingEncoding:NSUTF8StringEncoding];
  unsigned char digest[CC_SHA256_DIGEST_LENGTH];
  CC_SHA256(data.bytes, (CC_LONG)data.length, digest);
  NSMutableString *key = [NSMutableString string];
  for (int i = 0; i < CC_SHA256_DIGEST_LENGTH; ++i) [key appendFormat:@"%02x", digest[i]];
  return [root URLByAppendingPathComponent:key isDirectory:YES];
}

static long long DirectorySize(NSURL *directory)
{
  long long size = 0;
  NSDirectoryEnumerator *files = [NSFileManager.defaultManager enumeratorAtURL:directory
    includingPropertiesForKeys:@[NSURLFileSizeKey] options:0 errorHandler:nil];
  for (NSURL *url in files) {
    NSNumber *bytes;
    if ([url getResourceValue:&bytes forKey:NSURLFileSizeKey error:nil]) size += bytes.longLongValue;
  }
  return size;
}

// Reserve space for the entire current track so seeking cannot evict its own prefix.
static BOOL Reserve(NSURL *folder, long long length, long long limit)
{
  if (length <= 0 || length > limit) return NO;
  NSFileManager *files = NSFileManager.defaultManager;
  NSURL *root = folder.URLByDeletingLastPathComponent;
  NSMutableArray<NSURL *> *other = [[files contentsOfDirectoryAtURL:root
    includingPropertiesForKeys:@[NSURLContentModificationDateKey] options:0 error:nil] mutableCopy];
  [other removeObject:folder];
  long long total = DirectorySize(root) - DirectorySize(folder) + length;
  if (total > limit) {
    [other sortUsingComparator:^NSComparisonResult(NSURL *a, NSURL *b) {
      NSDate *aDate = nil, *bDate = nil;
      [a getResourceValue:&aDate forKey:NSURLContentModificationDateKey error:nil];
      [b getResourceValue:&bDate forKey:NSURLContentModificationDateKey error:nil];
      return [(aDate ?: NSDate.distantPast) compare:bDate ?: NSDate.distantPast];
    }];
    for (NSURL *dir in other) {
      long long bytes = DirectorySize(dir);
      if ([files removeItemAtURL:dir error:nil]) total -= bytes;
      if (total <= limit) break;
    }
  }
  return total <= limit && [files createDirectoryAtURL:folder withIntermediateDirectories:YES attributes:nil error:nil];
}

@interface ZCPlayerCache () <AVAssetResourceLoaderDelegate, NSURLSessionDataDelegate>
@end

@implementation ZCPlayerCache {
  NSURL *_url;
  NSURL *_folder;
  NSURLSession *_session;
  NSURLSessionDataTask *_task;
  NSMutableArray<AVAssetResourceLoadingRequest *> *_requests;
  NSMutableData *_received;
  NSString *_type;
  NSString *_validator;
  long long _capacity;
  long long _length;
  long long _offset;
  NSUInteger _generation;
  BOOL _closed;
  BOOL _reserved;
  BOOL _canWrite;
}

+ (NSURL *)cacheRoot
{
  NSURL *caches = [NSFileManager.defaultManager URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
  return [caches URLByAppendingPathComponent:@"ZChordPlayer" isDirectory:YES];
}

- (NSURLSessionConfiguration *)sessionConfiguration
{
  NSURLSessionConfiguration *config = NSURLSessionConfiguration.ephemeralSessionConfiguration;
  config.URLCache = nil;
  config.timeoutIntervalForRequest = 15;
  return config;
}

+ (void)size:(void (^)(NSNumber *))completion
{
  dispatch_async(CacheQueue(), ^{ completion(@(DirectorySize([self cacheRoot]))); });
}

+ (void)clear:(void (^)(NSError *error))completion
{
  dispatch_async(CacheQueue(), ^{
    ZCClearGeneration++;
    NSError *error = nil;
    [NSFileManager.defaultManager removeItemAtURL:[self cacheRoot] error:&error];
    completion(error.code == NSFileNoSuchFileError ? nil : error);
  });
}

+ (void)containsURL:(NSURL *)url completion:(void (^)(NSNumber *))completion
{
  dispatch_async(CacheQueue(), ^{
    completion(@(url && [NSFileManager.defaultManager fileExistsAtPath:[CacheFolder([self cacheRoot], url) URLByAppendingPathComponent:@"0"].path]));
  });
}

- (instancetype)initWithURL:(NSURL *)url capacity:(long long)capacity
{
  if ((self = [super init])) {
    _url = url;
    _capacity = capacity;
    _folder = CacheFolder([self.class cacheRoot], url);
    _requests = [NSMutableArray array];
    dispatch_async(CacheQueue(), ^{
      self->_generation = ZCClearGeneration;
      NSDictionary *info = [NSDictionary dictionaryWithContentsOfURL:[self->_folder URLByAppendingPathComponent:@"info.plist"]];
      if ([info[@"type"] isKindOfClass:NSString.class] && [info[@"length"] longLongValue] > 0) {
        self->_length = [info[@"length"] longLongValue];
        self->_type = info[@"type"];
        self->_validator = info[@"validator"];
        [NSFileManager.defaultManager setAttributes:@{ NSFileModificationDate: NSDate.date }
                                      ofItemAtPath:self->_folder.path error:nil];
      }
    });
  }
  return self;
}

- (AVURLAsset *)asset
{
  NSURLComponents *components = [NSURLComponents componentsWithURL:_url resolvingAgainstBaseURL:NO];
  components.scheme = @"zchord-audio";
  AVURLAsset *asset = [AVURLAsset URLAssetWithURL:components.URL options:nil];
  [asset.resourceLoader setDelegate:self queue:CacheQueue()];
  return asset;
}

- (void)closeWithError:(NSError *)error
{
  _closed = YES;
  [_session invalidateAndCancel];
  _session = nil;
  _task = nil;
  _received = nil;
  for (AVAssetResourceLoadingRequest *request in _requests.copy) {
    if (!request.cancelled && !request.finished) [request finishLoadingWithError:error];
  }
  [_requests removeAllObjects];
}

- (void)invalidate
{
  dispatch_async(CacheQueue(), ^{
    [self closeWithError:[NSError errorWithDomain:NSURLErrorDomain code:NSURLErrorCancelled userInfo:nil]];
  });
}

- (NSURL *)blockURL:(long long)offset
{
  return [_folder URLByAppendingPathComponent:@(offset).stringValue];
}

- (void)fetch:(long long)offset
{
  if (!_session) {
    NSOperationQueue *queue = [NSOperationQueue new];
    queue.maxConcurrentOperationCount = 1;
    queue.underlyingQueue = CacheQueue();
    _session = [NSURLSession sessionWithConfiguration:[self sessionConfiguration] delegate:self delegateQueue:queue];
  }
  NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:_url];
  [request setValue:@"identity" forHTTPHeaderField:@"Accept-Encoding"];
  [request setValue:[NSString stringWithFormat:@"bytes=%lld-%lld", offset, offset + ZCBlockSize - 1]
      forHTTPHeaderField:@"Range"];
  if (_validator.length) [request setValue:_validator forHTTPHeaderField:@"If-Range"];
  _offset = offset;
  _received = [NSMutableData data];
  _task = [_session dataTaskWithRequest:request];
  [_task resume];
}

// Satisfy all outstanding requests before scheduling another range. AVFoundation
// may request the first two bytes and the content information together.
- (void)serve:(NSData *)fresh
{
  long long freshOffset = _offset;
  for (AVAssetResourceLoadingRequest *request in _requests.copy) {
    if (request.cancelled || request.finished) {
      [_requests removeObject:request];
      continue;
    }
    if (!_length) {
      if (!_task) [self fetch:0];
      return;
    }
    AVAssetResourceLoadingContentInformationRequest *info = request.contentInformationRequest;
    info.contentLength = _length;
    info.contentType = _type;
    info.byteRangeAccessSupported = YES;
    AVAssetResourceLoadingDataRequest *data = request.dataRequest;
    long long end = data.requestsAllDataToEndOfResource ? _length : MIN(_length, data.requestedOffset + data.requestedLength);
    long long position = MAX(data.requestedOffset, data.currentOffset);
    while (data && position < end) {
      long long offset = position / ZCBlockSize * ZCBlockSize;
      NSData *chunk = (fresh && offset == freshOffset) ? fresh : [NSData dataWithContentsOfURL:[self blockURL:offset]];
      if ((long long)chunk.length != MIN(ZCBlockSize, _length - offset)) {
        if (!_task) [self fetch:offset];
        break;
      }
      NSUInteger count = (NSUInteger)MIN(end - position, offset + (long long)chunk.length - position);
      [data respondWithData:[chunk subdataWithRange:NSMakeRange((NSUInteger)(position - offset), count)]];
      position += count;
    }
    if (!data || position >= end) {
      [_requests removeObject:request];
      [request finishLoading];
    }
  }
}

- (BOOL)resourceLoader:(AVAssetResourceLoader *)loader shouldWaitForLoadingOfRequestedResource:(AVAssetResourceLoadingRequest *)request
{
  if (_closed || (!request.dataRequest && !request.contentInformationRequest)) return NO;
  [_requests addObject:request];
  [self serve:nil];
  return YES;
}

- (void)resourceLoader:(AVAssetResourceLoader *)loader didCancelLoadingRequest:(AVAssetResourceLoadingRequest *)request
{
  [_requests removeObject:request];
  if (!_requests.count) {
    [_task cancel];
    _task = nil;
    _received = nil;
  }
}

- (void)URLSession:(NSURLSession *)session dataTask:(NSURLSessionDataTask *)task
didReceiveResponse:(NSURLResponse *)response completionHandler:(void (^)(NSURLSessionResponseDisposition))completion
{
  if (task != _task || ![response isKindOfClass:NSHTTPURLResponse.class]) {
    completion(NSURLSessionResponseCancel);
    return;
  }
  NSHTTPURLResponse *http = (NSHTTPURLResponse *)response;
  NSString *range = [http valueForHTTPHeaderField:@"Content-Range"];
  long long first = 0, last = 0, length = 0;
  NSString *mime = response.MIMEType.lowercaseString;
  NSDictionary *known = @{
    @"audio/wav": UTTypeWAV, @"audio/x-wav": UTTypeWAV, @"wav": UTTypeWAV,
    @"audio/mpeg": UTTypeMP3, @"audio/mp3": UTTypeMP3, @"mp3": UTTypeMP3,
    @"audio/mp4": UTTypeMPEG4Audio, @"audio/x-m4a": UTTypeMPEG4Audio, @"m4a": UTTypeMPEG4Audio,
  };
  NSString *extension = _url.pathExtension.lowercaseString;
  UTType *type = known[mime ?: @""] ?: known[extension ?: @""];
  if (!type) {
    type = mime.length ? [UTType typeWithMIMEType:mime] : nil;
    if (extension.length && ![type conformsToType:UTTypeAudio]) type = [UTType typeWithFilenameExtension:extension];
    if (![type conformsToType:UTTypeAudio]) type = nil;
  }
  if (http.statusCode != 206 || !range || sscanf(range.UTF8String, "bytes %lld-%lld/%lld", &first, &last, &length) != 3 ||
      length <= 0 || first != _offset || last != MIN(length, _offset + ZCBlockSize) - 1 ||
      (_length && length != _length) || !type) {
    completion(NSURLSessionResponseCancel);
    [self closeWithError:[NSError errorWithDomain:NSURLErrorDomain code:NSURLErrorCannotDecodeContentData userInfo:nil]];
    return;
  }
  _length = length;
  _type = type.identifier;
  _validator = [http valueForHTTPHeaderField:@"ETag"] ?: [http valueForHTTPHeaderField:@"Last-Modified"];
  if ([_validator hasPrefix:@"W/"]) _validator = nil;
  completion(NSURLSessionResponseAllow);
}

- (void)URLSession:(NSURLSession *)session dataTask:(NSURLSessionDataTask *)task didReceiveData:(NSData *)data
{
  if (task != _task) return;
  if (_received.length + data.length > ZCBlockSize) {
    [self closeWithError:[NSError errorWithDomain:NSURLErrorDomain code:NSURLErrorDataLengthExceedsMaximum userInfo:nil]];
    return;
  }
  [_received appendData:data];
}

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task didCompleteWithError:(NSError *)error
{
  if (task != _task) return;
  _task = nil;
  if (error || (long long)_received.length != MIN(ZCBlockSize, _length - _offset)) {
    [self closeWithError:error ?: [NSError errorWithDomain:NSURLErrorDomain code:NSURLErrorBadServerResponse userInfo:nil]];
    return;
  }
  if (!_reserved) {
    _reserved = YES;
    _canWrite = _generation == ZCClearGeneration && _length <= _capacity && Reserve(_folder, _length + 1024, _capacity);
    if (_canWrite) {
      NSDictionary *info = @{@"length": @(_length), @"type": _type, @"validator": _validator ?: @""};
      _canWrite = [info writeToURL:[_folder URLByAppendingPathComponent:@"info.plist"] atomically:YES];
    }
  }
  NSData *fresh = _received;
  _received = nil;
  if (_canWrite && _generation == ZCClearGeneration) [fresh writeToURL:[self blockURL:_offset] atomically:YES];
  [self serve:fresh];
}
@end
