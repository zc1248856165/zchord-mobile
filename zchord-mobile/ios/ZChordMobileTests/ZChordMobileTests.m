#import <UIKit/UIKit.h>
#import <XCTest/XCTest.h>
#import <React/RCTBridge.h>
#import <ReactNativeNavigation/ReactNativeNavigation.h>

@interface ZChordMobileTests : XCTestCase
@end

@implementation ZChordMobileTests

- (BOOL)containsScreen:(UIView *)view
{
  if ([view.accessibilityIdentifier isEqualToString:@"zchord-screen"]) return YES;
  for (UIView *child in view.subviews) {
    if ([self containsScreen:child]) return YES;
  }
  return NO;
}

- (void)testLaunchAndNativeModules
{
  // The home view is mounted only after preferences, language, audio events,
  // custom sources and the library have initialized. No network is required.
  NSPredicate *mounted = [NSPredicate predicateWithBlock:^BOOL(id object, NSDictionary *bindings) {
    UIWindow *window = UIApplication.sharedApplication.delegate.window;
    return [self containsScreen:window.rootViewController.view];
  }];
  [self expectationForPredicate:mounted evaluatedWithObject:self handler:nil];
  [self waitForExpectationsWithTimeout:45 handler:nil];
  RCTBridge *bridge = [ReactNativeNavigation getBridge];
  XCTAssertNotNil(bridge);
  for (NSString *name in @[@"UtilsModule", @"CacheModule", @"CryptoModule", @"LocalMediaMetadata",
                           @"UserApiModule", @"LyricModule", @"ZCFilePicker", @"ZCPlayer",
                           @"RNFSManager", @"RNBackgroundTimer"]) {
    XCTAssertNotNil([bridge moduleForName:name], @"Missing native module %@", name);
  }
}

- (void)testBundleResources
{
  NSBundle *bundle = NSBundle.mainBundle;
  XCTAssertNotNil([bundle URLForResource:@"user-api-preload" withExtension:@"js"]);
  XCTAssertNotNil([bundle URLForResource:@"icomoon" withExtension:@"ttf"]);
  XCTAssertNotNil([UIFont fontWithName:@"icomoon" size:16]);
  XCTAssertTrue([[bundle objectForInfoDictionaryKey:@"UIBackgroundModes"] containsObject:@"audio"]);
  XCTAssertTrue([[bundle objectForInfoDictionaryKey:@"CFBundleURLTypes"][0][@"CFBundleURLSchemes"] containsObject:@"zchord"]);
}
@end
