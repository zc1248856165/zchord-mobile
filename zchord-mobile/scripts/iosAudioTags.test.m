// Run in zchord-mobile with Apple's command line tools. Extra audio fixture
// paths may be passed as arguments. The tests edit private copies only.
// clang -fobjc-arc -Iios/ZChordMobile -framework Foundation -framework AVFoundation -framework AudioToolbox -framework CoreMedia -framework ImageIO ios/ZChordMobile/ZCAudioTags.m scripts/iosAudioTags.test.m -o /tmp/zc-tags && /tmp/zc-tags
#import "ZCAudioTags.h"

static void exercise(NSURL *source, NSURL *directory, NSData *picture) {
  NSFileManager *manager = NSFileManager.defaultManager;
  NSURL *url = [directory URLByAppendingPathComponent:[@"试音 #1" stringByAppendingPathExtension:source.pathExtension]];
  NSURL *lrc = [directory URLByAppendingPathComponent:@"试音 #1.lrc"];
  NSError *error;
  NSCAssert([manager copyItemAtURL:source toURL:url error:&error], @"Copy failed: %@", error);
  NSDictionary *before = ZCReadMetadata(url);
  NSCAssert(before && [before[@"size"] integerValue] > 0, @"No audio in %@", source);
  NSDictionary *updates = @{@"name": @"夜航 🌕", @"singer": @"甲、乙", @"albumName": @"海岸"};
  NSString *embedded = @"[00:01.00]夜航\n[00:02.00]海岸";
  NSCAssert(ZCWriteTags(url, updates, NO, &error), @"Title update failed: %@", error);
  NSCAssert(ZCWriteTags(url, @{@"lyric": embedded}, NO, &error), @"Lyric update failed: %@", error);
  NSCAssert(ZCWriteTags(url, @{@"pic": picture}, NO, &error), @"Artwork update failed: %@", error);
  NSDictionary *after = ZCReadMetadata(url);
  for (NSString *field in updates) NSCAssert([after[field] isEqual:updates[field]], @"Lost %@", field);
  NSCAssert([after[@"bitrate"] isEqual:before[@"bitrate"]], @"Embedded artwork changed the reported bitrate");
  NSCAssert([after[@"interval"] isEqual:before[@"interval"]], @"Unexpected audio duration");
  NSCAssert([ZCReadArtwork(url) isEqual:picture], @"Embedded artwork mismatch");
  NSCAssert([ZCReadLyrics(url, YES) isEqual:embedded], @"Embedded lyrics mismatch");
  NSCAssert([@"外部歌词" writeToURL:lrc atomically:YES encoding:NSUTF16StringEncoding error:&error], @"%@", error);
  NSCAssert([ZCReadLyrics(url, YES) isEqual:@"外部歌词"], @"The sidecar must take precedence");
  NSCAssert([ZCReadLyrics(url, NO) isEqual:embedded], @"The editor must ignore the sidecar");
  NSDictionary *removal = @{@"lyric": @"", @"pic": [NSData data]};
  NSCAssert(ZCWriteTags(url, removal, NO, &error), @"Tag removal failed: %@", error);
  NSCAssert(!ZCReadArtwork(url).length && !ZCReadLyrics(url, NO).length, @"Expected empty tags");
  NSData *snapshot = [NSData dataWithContentsOfURL:url];
  NSCAssert(!ZCWriteTags(url, @{@"pic": [@"bad" dataUsingEncoding:NSUTF8StringEncoding]}, NO, NULL), @"Accepted malformed image");
  NSCAssert([snapshot isEqual:[NSData dataWithContentsOfURL:url]], @"Failed transaction changed original");
  [manager removeItemAtURL:url error:nil];
  [manager removeItemAtURL:lrc error:nil];
  NSLog(@"Passed %@", source.lastPathComponent);
}

int main(int argc, const char *argv[]) {
  @autoreleasepool {
    NSFileManager *manager = NSFileManager.defaultManager;
    NSURL *directory = [manager.temporaryDirectory URLByAppendingPathComponent:NSUUID.UUID.UUIDString isDirectory:YES];
    NSData *picture = [NSData dataWithContentsOfFile:@"ios/ZChordMobile/Images.xcassets/AppIcon.appiconset/AppIcon-120.png"];
    NSCAssert(picture && [manager createDirectoryAtURL:directory withIntermediateDirectories:YES attributes:nil error:nil], @"Check fixture paths");
    @try {
      exercise([NSURL fileURLWithPath:@"src/resources/medias/Silence02s.mp3"], directory, picture);
      for (int i = 1; i < argc; i++) exercise([NSURL fileURLWithPath:@(argv[i])], directory, picture);
    } @finally {
      [manager removeItemAtURL:directory error:nil];
    }
  }
  return 0;
}
