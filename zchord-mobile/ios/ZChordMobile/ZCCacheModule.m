#import <React/RCTBridgeModule.h>

// AVPlayer manages its own cache and in-flight downloads. Never recursively
// erase Library/Caches, which also holds files owned by iOS and other modules.
@interface ZCCacheModule : NSObject <RCTBridgeModule>
@end

@implementation ZCCacheModule
RCT_EXPORT_MODULE(CacheModule)
+ (BOOL)requiresMainQueueSetup { return NO; }

- (NSURL *)artworkDirectory {
  NSURL *root = [NSFileManager.defaultManager URLsForDirectory:NSCachesDirectory
                                                   inDomains:NSUserDomainMask].firstObject;
  return [root URLByAppendingPathComponent:@"local-media-metadata" isDirectory:YES];
}

RCT_EXPORT_METHOD(getAppCacheSize:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  NSUInteger bytes = NSURLCache.sharedURLCache.currentDiskUsage;
  NSDirectoryEnumerator *files = [NSFileManager.defaultManager enumeratorAtURL:self.artworkDirectory
                        includingPropertiesForKeys:@[NSURLFileSizeKey] options:0 errorHandler:nil];
  for (NSURL *file in files) {
    NSNumber *size;
    if ([file getResourceValue:&size forKey:NSURLFileSizeKey error:nil]) bytes += size.unsignedIntegerValue;
  }
  resolve(@(bytes));
}

RCT_EXPORT_METHOD(clearAppCache:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  [NSURLCache.sharedURLCache removeAllCachedResponses];
  NSError *error;
  if (![NSFileManager.defaultManager removeItemAtURL:self.artworkDirectory error:&error]
      && error.code != NSFileNoSuchFileError) {
    reject(@"cache_clear", error.localizedDescription, error);
    return;
  }
  resolve(nil);
}
@end
