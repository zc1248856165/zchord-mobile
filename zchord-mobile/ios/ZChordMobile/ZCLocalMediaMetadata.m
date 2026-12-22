#import <React/RCTBridgeModule.h>
#import <CommonCrypto/CommonDigest.h>
#import "ZCAudioTags.h"
#import "ZCFilePicker.h"

// Matches the JS API of react-native-local-media-metadata. RN supplies a
// serial queue per module, so readers never race a pending tag replacement.
@interface ZCLocalMediaMetadata : NSObject <RCTBridgeModule>
@end

@implementation ZCLocalMediaMetadata
RCT_EXPORT_MODULE(LocalMediaMetadata)

+ (BOOL)requiresMainQueueSetup { return NO; }

static NSURL *audioURL(NSString *path) {
  NSString *file = ZCResolvePath(path);
  return file.isAbsolutePath ? [NSURL fileURLWithPath:file] : nil;
}

static id readFile(NSString *path, id (^reader)(NSURL *url)) {
  NSURL *url = audioURL(path);
  if (!url) return nil;
  __block id result;
  NSFileCoordinator *coordinator = [[NSFileCoordinator alloc] initWithFilePresenter:nil];
  [coordinator coordinateReadingItemAtURL:url options:0 error:nil byAccessor:^(NSURL *file) {
    result = reader(file);
  }];
  return result;
}

RCT_EXPORT_METHOD(readMetadata:(NSString *)path
                  resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  // A single unreadable song must not reject a batch import.
  resolve(readFile(path, ^id(NSURL *file) { return ZCReadMetadata(file); }) ?: NSNull.null);
}

RCT_EXPORT_METHOD(readLyric:(NSString *)path includeLrc:(BOOL)includeLrc
                  resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  resolve(readFile(path, ^id(NSURL *file) { return ZCReadLyrics(file, includeLrc); }) ?: @"");
}

RCT_EXPORT_METHOD(readPic:(NSString *)path picDir:(NSString *)picDir
                  resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  NSData *picture = readFile(path, ^id(NSURL *file) { return ZCReadArtwork(file); });
  if (!picture.length) {
    resolve(@"");
    return;
  }
  // Content-based filenames disambiguate equal track names in different
  // albums and invalidate the platform image cache when a cover is replaced.
  uint8_t digest[CC_SHA256_DIGEST_LENGTH];
  CC_SHA256(picture.bytes, (CC_LONG)picture.length, digest);
  NSMutableString *name = [NSMutableString string];
  for (NSUInteger i = 0; i < sizeof(digest); i++) [name appendFormat:@"%02x", digest[i]];
  [name appendString:((const uint8_t *)picture.bytes)[0] == 0x89 ? @".png" : @".jpg"];
  NSURL *directory = audioURL(picDir);
  NSURL *url = [directory URLByAppendingPathComponent:name];
  NSFileManager *manager = NSFileManager.defaultManager;
  NSError *error;
  if (url && ([manager fileExistsAtPath:url.path] ||
              ([manager createDirectoryAtURL:directory withIntermediateDirectories:YES attributes:nil error:&error] &&
               [picture writeToURL:url options:NSDataWritingAtomic error:&error]))) {
    resolve(url.path);
  } else reject(@"E_ARTWORK", @"Cannot cache embedded artwork", error);
}

static void writeFile(NSString *path, NSDictionary *edits, BOOL overwrite,
                      RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject) {
  NSURL *url = audioURL(path);
  if (!url) {
    reject(@"E_PATH", @"Expected a local audio file", nil);
    return;
  }
  NSFileCoordinator *coordinator = [[NSFileCoordinator alloc] initWithFilePresenter:nil];
  __block BOOL saved = NO;
  __block NSError *error;
  NSError *coordinationError;
  [coordinator coordinateWritingItemAtURL:url options:NSFileCoordinatorWritingForReplacing
                                   error:&coordinationError byAccessor:^(NSURL *file) {
    saved = ZCWriteTags(file, edits, overwrite, &error);
  }];
  if (saved) resolve(nil);
  else reject(@"E_TAGS", @"Cannot update tags in this audio file", error ?: coordinationError);
}

RCT_EXPORT_METHOD(writeMetadata:(NSString *)path metadata:(NSDictionary *)metadata overwrite:(BOOL)overwrite
                  resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  for (NSString *key in @[@"name", @"singer", @"albumName"]) {
    if (![metadata[key] isKindOfClass:NSString.class]) {
      reject(@"E_METADATA", @"Invalid metadata", nil);
      return;
    }
  }
  writeFile(path, [metadata dictionaryWithValuesForKeys:@[@"name", @"singer", @"albumName"]], overwrite, resolve, reject);
}

RCT_EXPORT_METHOD(writePic:(NSString *)path picPath:(NSString *)picPath
                  resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  NSData *picture = [NSData data];
  if (picPath.length) {
    picture = readFile(picPath, ^id(NSURL *file) {
      NSNumber *size;
      if (![file getResourceValue:&size forKey:NSURLFileSizeKey error:nil] || size.unsignedIntegerValue > 16 * 1024 * 1024) return nil;
      return [NSData dataWithContentsOfURL:file];
    });
    if (!picture.length) {
      reject(@"E_PICTURE", @"Invalid artwork file", nil);
      return;
    }
  }
  writeFile(path, @{@"pic": picture}, NO, resolve, reject);
}

RCT_EXPORT_METHOD(writeLyric:(NSString *)path lyric:(NSString *)lyric
                  resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  writeFile(path, @{@"lyric": lyric ?: @""}, NO, resolve, reject);
}

@end
