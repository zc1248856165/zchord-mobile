#import "ZCFilePicker.h"
#import <React/RCTBridgeModule.h>
#import <React/RCTInvalidating.h>
#import <React/RCTUtils.h>
#import <UIKit/UIKit.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>

static NSString *const ZCBookmarkKey = @"ZChord.fileAccess.bookmarks";

static NSMutableArray<NSURL *> *ZCIncomingFiles(void)
{
  static NSMutableArray *files;
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{ files = [NSMutableArray array]; });
  return files;
}

void ZCRememberIncomingFileURL(NSURL *url)
{
  if (!url.isFileURL) return;
  NSMutableArray *files = ZCIncomingFiles();
  @synchronized (files) {
    // Bound pending events even when JS declines an unsupported extension.
    if (files.count >= 16) [files removeObjectAtIndex:0];
    [files addObject:url];
  }
}

static NSURL *ZCTakeIncomingFileURL(NSString *input)
{
  NSMutableArray<NSURL *> *files = ZCIncomingFiles();
  @synchronized (files) {
    for (NSUInteger index = 0; index < files.count; index++) {
      NSURL *url = files[index];
      if (![url.absoluteString isEqualToString:input]) continue;
      [files removeObjectAtIndex:index];
      return url;
    }
  }
  return [NSURL URLWithString:input];
}

static NSMutableDictionary<NSString *, NSURL *> *ZCOpenFolders(void)
{
  static NSMutableDictionary *folders;
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{ folders = [NSMutableDictionary dictionary]; });
  return folders;
}

static BOOL ZCUnder(NSString *item, NSString *folder)
{
  return [item isEqual:folder] || [item hasPrefix:[folder stringByAppendingString:@"/"]];
}

static NSMutableDictionary<NSString *, NSData *> *ZCBookmarks(void)
{
  return [[[NSUserDefaults standardUserDefaults] dictionaryForKey:ZCBookmarkKey] mutableCopy]
      ?: [NSMutableDictionary dictionary];
}

static BOOL ZCBookmark(NSURL *url, NSString *originalPath, NSError **error)
{
  NSData *data = [url bookmarkDataWithOptions:NSURLBookmarkCreationMinimalBookmark
              includingResourceValuesForKeys:nil relativeToURL:nil error:error];
  if (!data) return NO;
  NSMutableDictionary *bookmarks = ZCBookmarks();
  bookmarks[originalPath] = data;
  [[NSUserDefaults standardUserDefaults] setObject:bookmarks forKey:ZCBookmarkKey];
  return YES;
}

NSString *ZCResolvePath(NSString *path)
{
  if ([path hasPrefix:@"file://"]) path = [NSURL URLWithString:path].path ?: path;
  if (![path isAbsolutePath]) return path;
  NSString *home = NSHomeDirectory();
  if (ZCUnder(path, home)) return path;

  // iOS can replace the app's container UUID during an update or restore.
  static NSRegularExpression *container;
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    container = [NSRegularExpression regularExpressionWithPattern:
      @"^.+/Containers/Data/Application/[0-9a-fA-F-]{36}/(Documents|Library/Caches)(/|$)"
      options:0 error:nil];
  });

  @synchronized (ZCOpenFolders()) {
    // A just-picked directory can point into another app's Documents folder.
    // Preserve its scope before trying to rebase an old sandbox path.
    for (NSURL *url in ZCOpenFolders().allValues) {
      if (ZCUnder(path, url.path)) return path;
    }
    NSDictionary<NSString *, NSData *> *bookmarks = ZCBookmarks();
    NSString *root = nil;
    for (NSString *folder in bookmarks) {
      if (folder.length > root.length && ZCUnder(path, folder)) root = folder;
    }
    if (root) {
      NSURL *url = ZCOpenFolders()[root];
      if (!url) {
        BOOL stale = NO;
        url = [NSURL URLByResolvingBookmarkData:bookmarks[root] options:NSURLBookmarkResolutionWithoutUI
                                  relativeToURL:nil bookmarkDataIsStale:&stale error:nil];
        if (!url || ![url startAccessingSecurityScopedResource]) return path;
        ZCOpenFolders()[root] = url;
        if (stale) ZCBookmark(url, root, nil);
      }
      return [url.path stringByAppendingString:[path substringFromIndex:root.length]];
    }
  }
  NSTextCheckingResult *match = [container firstMatchInString:path options:0 range:NSMakeRange(0, path.length)];
  if (match) return [home stringByAppendingPathComponent:[path substringFromIndex:[match rangeAtIndex:1].location]];
  return path;
}

static BOOL ZCInContainer(NSURL *url)
{
  return ZCUnder(url.path.stringByStandardizingPath, NSHomeDirectory().stringByStandardizingPath);
}

// Private files are local. External documents also require coordination with the Files provider.
static NSError *ZCCopyDocument(NSURL *from, NSURL *to)
{
  __block NSError *copyError = nil;
  void (^copy)(NSURL *, NSURL *) = ^(NSURL *file, NSURL *destination) {
    NSNumber *regular = nil;
    if (![file getResourceValue:&regular forKey:NSURLIsRegularFileKey error:&copyError]) return;
    if (!regular.boolValue) {
      copyError = [NSError errorWithDomain:NSCocoaErrorDomain code:NSFileReadUnknownError
                                  userInfo:@{NSLocalizedDescriptionKey: @"Expected a regular file"}];
      return;
    }
    [NSFileManager.defaultManager copyItemAtURL:file toURL:destination error:&copyError];
  };
  NSError *error = nil;
  if (ZCInContainer(from) && ZCInContainer(to)) {
    copy(from, to);
  } else {
    NSFileCoordinator *coordinator = [[NSFileCoordinator alloc] initWithFilePresenter:nil];
    [coordinator coordinateReadingItemAtURL:from options:0 writingItemAtURL:to options:0
                                      error:&error byAccessor:copy];
  }
  return copyError ?: error;
}

@interface ZCFilePicker : NSObject <RCTBridgeModule, RCTInvalidating, UIDocumentPickerDelegate>
@property (nonatomic, copy) RCTPromiseResolveBlock resolvePicker;
@property (nonatomic, copy) RCTPromiseRejectBlock rejectPicker;
@property (nonatomic, strong) UIDocumentPickerViewController *activePicker;
@property (nonatomic) BOOL folder;
@property (nonatomic) BOOL persist;
@end

@implementation ZCFilePicker
RCT_EXPORT_MODULE()

+ (BOOL)requiresMainQueueSetup { return NO; }

RCT_EXPORT_METHOD(resolvePath:(NSString *)path resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
{
  resolve(ZCResolvePath(path));
}

RCT_EXPORT_METHOD(getManagedFolders:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  @synchronized (ZCOpenFolders()) {
    resolve(ZCBookmarks().allKeys);
  }
}

RCT_EXPORT_METHOD(removeManagedFolder:(NSString *)path resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
{
  @synchronized (ZCOpenFolders()) {
    [ZCOpenFolders()[path] stopAccessingSecurityScopedResource];
    [ZCOpenFolders() removeObjectForKey:path];
    NSMutableDictionary *bookmarks = ZCBookmarks();
    [bookmarks removeObjectForKey:path];
    [[NSUserDefaults standardUserDefaults] setObject:bookmarks forKey:ZCBookmarkKey];
  }
  resolve(nil);
}

- (void)invalidate
{
  dispatch_async(dispatch_get_main_queue(), ^{
    self.activePicker.delegate = nil;
    [self.activePicker dismissViewControllerAnimated:NO completion:nil];
    self.activePicker = nil;
    self.resolvePicker = nil;
    self.rejectPicker = nil;
  });
  @synchronized (ZCOpenFolders()) {
    for (NSURL *url in ZCOpenFolders().allValues) [url stopAccessingSecurityScopedResource];
    [ZCOpenFolders() removeAllObjects];
  }
}

// React schedules menu dismissal and the bridge call independently. RCTPresentedViewController
// skips dismissing controllers, but their presenters cannot present another modal yet.
- (void)presentPicker:(UIDocumentPickerViewController *)picker retries:(NSUInteger)remaining
{
  if (self.activePicker != picker || picker.presentingViewController) return;
  UIViewController *host = RCTPresentedViewController();
  if (host.viewIfLoaded.window && !host.isBeingDismissed && !host.isBeingPresented &&
      !host.presentedViewController && !host.transitionCoordinator) {
    [host presentViewController:picker animated:YES completion:nil];
    if (picker.presentingViewController) return;
  }
  if (remaining) {
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 50 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
      [self presentPicker:picker retries:remaining - 1];
    });
  } else {
    self.rejectPicker(@"E_PRESENTER", @"Cannot present document picker", nil);
    self.activePicker = nil;
    self.resolvePicker = nil;
    self.rejectPicker = nil;
  }
}

RCT_EXPORT_METHOD(pick:(BOOL)folder persist:(BOOL)persist image:(BOOL)image
                  resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self.activePicker) {
      reject(@"E_BUSY", @"A document picker is already open", nil);
      return;
    }
    self.resolvePicker = resolve;
    self.rejectPicker = reject;
    self.folder = folder;
    self.persist = persist;
    UTType *type = folder ? UTTypeFolder : (image ? UTTypeImage : UTTypeData);
    UIDocumentPickerViewController *picker = [[UIDocumentPickerViewController alloc]
      initForOpeningContentTypes:@[type] asCopy:!folder];
    picker.delegate = self;
    picker.allowsMultipleSelection = NO;
    picker.modalPresentationStyle = UIModalPresentationFullScreen;
    self.activePicker = picker;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 50 * NSEC_PER_MSEC), dispatch_get_main_queue(), ^{
      [self presentPicker:picker retries:40];
    });
  });
}

- (void)documentPickerWasCancelled:(UIDocumentPickerViewController *)controller
{
  if (self.activePicker != controller) return;
  self.activePicker = nil;
  if (self.resolvePicker) self.resolvePicker(nil);
  self.resolvePicker = nil;
  self.rejectPicker = nil;
}

- (void)documentPicker:(UIDocumentPickerViewController *)controller didPickDocumentsAtURLs:(NSArray<NSURL *> *)urls
{
  if (self.activePicker != controller) return;
  NSURL *url = urls.firstObject;
  if (!url) return [self documentPickerWasCancelled:controller];
  self.activePicker = nil;
  RCTPromiseResolveBlock resolve = self.resolvePicker;
  RCTPromiseRejectBlock reject = self.rejectPicker;
  self.resolvePicker = nil;
  self.rejectPicker = nil;
  if (!resolve) return;
  BOOL folder = self.folder;
  BOOL persist = self.persist;
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
    if (!folder) {
      // asCopy gives a temporary file. Move it under the app's normal import-cache lifecycle.
      NSError *error = nil;
      NSFileManager *fm = NSFileManager.defaultManager;
      NSURL *cache = [fm URLsForDirectory:NSCachesDirectory inDomains:NSUserDomainMask].firstObject;
      NSURL *dir = [[cache URLByAppendingPathComponent:@"tempFile"] URLByAppendingPathComponent:NSUUID.UUID.UUIDString];
      NSURL *target = [dir URLByAppendingPathComponent:url.lastPathComponent];
      if (![fm createDirectoryAtURL:dir withIntermediateDirectories:YES attributes:nil error:&error] ||
          ![fm moveItemAtURL:url toURL:target error:&error]) {
        reject(@"E_IMPORT", error.localizedDescription, error);
        return;
      }
      resolve(target.path);
      return;
    }

    @synchronized (ZCOpenFolders()) {
      BOOL access = [url startAccessingSecurityScopedResource];
      if (!access && ![NSFileManager.defaultManager isReadableFileAtPath:url.path]) {
        reject(@"E_ACCESS", @"Folder access denied", nil);
        return;
      }
      if (access) {
        NSError *error = nil;
        if (persist && !ZCBookmark(url, url.path, &error)) {
          [url stopAccessingSecurityScopedResource];
          reject(@"E_BOOKMARK", error.localizedDescription, error);
          return;
        }
        [ZCOpenFolders()[url.path] stopAccessingSecurityScopedResource];
        ZCOpenFolders()[url.path] = url;
      }
    }
    resolve(url.path);
  });
}

// Coordinate writes with Files providers. Copying a track must never replace an existing file.
RCT_EXPORT_METHOD(copyFile:(NSString *)source target:(NSString *)target
                  resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  NSURL *from = [NSURL fileURLWithPath:ZCResolvePath(source)];
  NSURL *to = [NSURL fileURLWithPath:ZCResolvePath(target)];
  NSError *error = ZCCopyDocument(from, to);
  if (error) reject(@"E_COPY", error.localizedDescription, error);
  else resolve(nil);
}

RCT_EXPORT_METHOD(writeBackup:(NSString *)path base64:(NSString *)base64
                  resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  NSURL *url = [NSURL fileURLWithPath:ZCResolvePath(path)];
  NSData *data = [[NSData alloc] initWithBase64EncodedString:base64 options:0];
  NSError *error = nil;
  __block NSError *writeError = nil;
  __block BOOL success = NO;
  if (ZCInContainer(url)) {
    success = [data writeToURL:url options:NSDataWritingAtomic error:&writeError];
  } else {
    NSFileCoordinator *coordinator = [[NSFileCoordinator alloc] initWithFilePresenter:nil];
    [coordinator coordinateWritingItemAtURL:url options:NSFileCoordinatorWritingForReplacing
                                      error:&error byAccessor:^(NSURL *file) {
      success = [data writeToURL:file options:NSDataWritingAtomic error:&writeError];
    }];
  }
  @synchronized (ZCOpenFolders()) {
    NSString *folder = url.path.stringByDeletingLastPathComponent;
    if (!ZCBookmarks()[folder]) {
      [ZCOpenFolders()[folder] stopAccessingSecurityScopedResource];
      [ZCOpenFolders() removeObjectForKey:folder];
    }
  }
  if (success) resolve(nil);
  else reject(@"E_BACKUP", @"Cannot save backup", writeError ?: error);
}

// File URLs delivered by Files, AirDrop and other apps can have a temporary security scope.
// Make a coordinated copy before invoking any asynchronous playlist or player actions.
RCT_EXPORT_METHOD(importURL:(NSString *)input audio:(BOOL)audio
                  resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
{
  NSURL *url = ZCTakeIncomingFileURL(input);
  if (!url.isFileURL || !url.lastPathComponent.length) {
    reject(@"E_URL", @"Invalid document URL", nil);
    return;
  }
  NSFileManager *fm = NSFileManager.defaultManager;
  NSURL *base = [fm URLsForDirectory:audio ? NSDocumentDirectory : NSCachesDirectory
                           inDomains:NSUserDomainMask].firstObject;
  if (audio && ZCUnder(url.path, base.path) && !ZCUnder(url.path, [base.path stringByAppendingPathComponent:@"Inbox"])) {
    resolve(url.path);
    return;
  }
  NSURL *dir = [base URLByAppendingPathComponent:audio ? @"Music" : @"tempFile"];
  if (!audio) dir = [dir URLByAppendingPathComponent:NSUUID.UUID.UUIDString];
  NSError *error = nil;
  if (![fm createDirectoryAtURL:dir withIntermediateDirectories:YES attributes:nil error:&error]) {
    reject(@"E_IMPORT", error.localizedDescription, error);
    return;
  }
  NSURL *target = [dir URLByAppendingPathComponent:url.lastPathComponent];
  for (int suffix = 2; [fm fileExistsAtPath:target.path]; suffix++) {
    NSString *name = [NSString stringWithFormat:@"%@ (%d).%@", url.lastPathComponent.stringByDeletingPathExtension,
                      suffix, url.pathExtension];
    target = [dir URLByAppendingPathComponent:name];
  }
  BOOL scoped = [url startAccessingSecurityScopedResource];
  error = ZCCopyDocument(url, target);
  if (scoped) [url stopAccessingSecurityScopedResource];
  if (error) {
    reject(@"E_IMPORT", error.localizedDescription, error);
    return;
  }
  resolve(target.path);
}

@end
