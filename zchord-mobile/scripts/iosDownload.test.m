// After npm ci, run from zchord-mobile with the macOS Command Line Tools:
// clang -fobjc-arc -framework Foundation -I node_modules/react-native-fs scripts/iosDownload.test.m -o "$TMPDIR/zc-download-test" && "$TMPDIR/zc-download-test"
#import "Downloader.m"
#include <assert.h>

// Inject the same callbacks as RNFSManager without starting a network connection.
@interface TestParams : RNFSDownloadParams <NSCopying>
@end
@implementation TestParams
- (id)copyWithZone:(NSZone *)zone { return self; }
@end

@interface TestTask : NSObject
@end
@implementation TestTask
- (NSURLSessionTaskState)state { return NSURLSessionTaskStateRunning; }
- (void)cancelByProducingResumeData:(void (^)(NSData *resumeData))completion {
  completion([@"resume" dataUsingEncoding:NSUTF8StringEncoding]);
}
@end

int main(void)
{
  @autoreleasepool {
    RNFSDownloader *downloader = [RNFSDownloader new];
    TestParams *params = [TestParams new];
    __block int failures = 0;
    __block int resumes = 0;
    params.errorCallback = ^(NSError *error) { failures++; };
    downloader.params = params;
    downloader.task = (id)[TestTask new];
    NSError *error = [NSError errorWithDomain:NSURLErrorDomain code:NSURLErrorTimedOut
      userInfo:@{NSURLSessionDownloadTaskResumeData: [@"retry" dataUsingEncoding:NSUTF8StringEncoding]}];

    [downloader stopDownload];
    [downloader URLSession:NSURLSession.sharedSession task:downloader.task didCompleteWithError:error];
    assert(failures == 2);

    params.resumableCallback = ^{ resumes++; };
    [downloader stopDownload];
    [downloader URLSession:NSURLSession.sharedSession task:downloader.task didCompleteWithError:error];
    assert(failures == 2 && resumes == 2);
  }
  return 0;
}
