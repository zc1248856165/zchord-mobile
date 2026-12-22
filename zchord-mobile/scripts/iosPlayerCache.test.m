// clang -fobjc-arc -Wall -Werror -Wno-deprecated-declarations -framework Foundation -framework AVFoundation -framework CoreMedia -framework UniformTypeIdentifiers scripts/iosPlayerCache.test.m ios/ZChordMobile/ZCPlayerCache.m -o /tmp/zc-cache-test && /tmp/zc-cache-test
#import "../ios/ZChordMobile/ZCPlayerCache.h"
#import <stdatomic.h>

// Exercise the real resource loader and AVFoundation decoder without a network or audio output.
static NSURL *root;
static NSData *wave;
static atomic_int requests;

@interface RangeFixture : NSURLProtocol
@end
@implementation RangeFixture
+ (BOOL)canInitWithRequest:(NSURLRequest *)request { return YES; }
+ (NSURLRequest *)canonicalRequestForRequest:(NSURLRequest *)request { return request; }
- (void)stopLoading {}
- (void)startLoading
{
  requests++;
  long long first, last;
  assert(sscanf([self.request valueForHTTPHeaderField:@"Range"].UTF8String, "bytes=%lld-%lld", &first, &last) == 2);
  last = MIN(last, (long long)wave.length - 1);
  NSString *range = [NSString stringWithFormat:@"bytes %lld-%lld/%lu", first, last, (unsigned long)wave.length];
  NSHTTPURLResponse *response = [[NSHTTPURLResponse alloc] initWithURL:self.request.URL statusCode:206
    HTTPVersion:@"HTTP/1.1" headerFields:@{@"Content-Type":@"audio/wav", @"Content-Range":range}];
  [self.client URLProtocol:self didReceiveResponse:response cacheStoragePolicy:NSURLCacheStorageNotAllowed];
  [self.client URLProtocol:self didLoadData:[wave subdataWithRange:NSMakeRange(first, last - first + 1)]];
  [self.client URLProtocolDidFinishLoading:self];
}
@end

@interface FixtureCache : ZCPlayerCache
@end
@implementation FixtureCache
+ (NSURL *)cacheRoot { return root; }
- (NSURLSessionConfiguration *)sessionConfiguration
{
  NSURLSessionConfiguration *config = NSURLSessionConfiguration.ephemeralSessionConfiguration;
  config.protocolClasses = @[RangeFixture.class];
  return config;
}
@end

static void ReadTrack(NSURL *url)
{
  ZCPlayerCache *cache = [[FixtureCache alloc] initWithURL:url capacity:1000000];
  AVURLAsset *asset = cache.asset;
  AVAssetReader *reader = [AVAssetReader assetReaderWithAsset:asset error:nil];
  NSArray *tracks = [asset tracksWithMediaType:AVMediaTypeAudio];
  assert(tracks.count == 1);
  AVAssetReaderTrackOutput *output = [AVAssetReaderTrackOutput assetReaderTrackOutputWithTrack:tracks[0] outputSettings:nil];
  [reader addOutput:output];
  assert([reader startReading]);
  long long count = 0;
  CMSampleBufferRef sample;
  while ((sample = [output copyNextSampleBuffer])) {
    count += CMSampleBufferGetNumSamples(sample);
    CFRelease(sample);
  }
  assert(reader.status == AVAssetReaderStatusCompleted && count == 44100 * 5);
  [cache invalidate];
}

int main(void)
{
  @autoreleasepool {
    root = [[NSURL fileURLWithPath:NSTemporaryDirectory()] URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
    // Five seconds of stereo 44.1 kHz PCM, spanning several non-contiguous range requests.
    uint32_t dataSize = 44100 * 5 * 4;
    uint32_t header[] = {
      0x46464952, dataSize + 36, 0x45564157, 0x20746D66, 16, 0x00020001,
      44100, 44100 * 4, 0x00100004, 0x61746164, dataSize,
    };
    NSMutableData *fixture = [NSMutableData dataWithBytes:header length:sizeof(header)];
    [fixture increaseLengthBy:dataSize];
    wave = fixture;
    NSURL *url = [NSURL URLWithString:@"https://example.invalid/sample.wav"];
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
      ReadTrack(url);
      int networkCount = requests;
      assert(networkCount > 1);
      ReadTrack(url);
      assert(requests == networkCount);
      [FixtureCache containsURL:url completion:^(NSNumber *cached) { assert(cached.boolValue); }];
      [FixtureCache size:^(NSNumber *size) { assert(size.longLongValue >= wave.length); }];
      NSURL *other = [NSURL URLWithString:@"https://example.invalid/second.wav"];
      ReadTrack(other);
      [FixtureCache containsURL:url completion:^(NSNumber *cached) { assert(!cached.boolValue); }];
      [FixtureCache containsURL:other completion:^(NSNumber *cached) { assert(cached.boolValue); }];
      [FixtureCache size:^(NSNumber *size) { assert(size.longLongValue <= 1000000); }];
      [FixtureCache clear:^(NSError *error) {
        assert(!error);
        assert(![NSFileManager.defaultManager fileExistsAtPath:root.path]);
        puts("AVFoundation decoded three tracks of 220500 samples and verified cache reuse, eviction and clearing.");
        exit(0);
      }];
    });
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 30 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{ exit(2); });
    dispatch_main();
  }
}
