#import "AppDelegate.h"
#import "ZCFilePicker.h"
#import <RCTAppSetupUtils.h>
#import <React/RCTModalHostViewManager.h>
#import <ReactNativeNavigation/ReactNativeNavigation.h>

#import <React/RCTBundleURLProvider.h>
#import <React/RCTLinkingManager.h>

@implementation AppDelegate

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)launchOptions
{
  ZCRememberIncomingFileURL(launchOptions[UIApplicationLaunchOptionsURLKey]);
  RCTAppSetupPrepareApp(application, NO);
  self.bridge = [self createBridgeWithDelegate:self launchOptions:launchOptions];
  [ReactNativeNavigation bootstrapWithBridge:self.bridge];
  // RNN only presents a splash for a storyboard or legacy launch image.
  // Builds using the iOS 14 launch dictionary still need a visible window.
  if (!self.window.rootViewController) {
    UIViewController *splash = [UIViewController new];
    splash.view.backgroundColor = UIColor.systemBackgroundColor;
    UIImageView *logo = [[UIImageView alloc] initWithImage:[UIImage imageNamed:@"AppIcon60x60"]];
    logo.center = CGPointMake(CGRectGetMidX(splash.view.bounds), CGRectGetMidY(splash.view.bounds));
    logo.autoresizingMask = UIViewAutoresizingFlexibleLeftMargin | UIViewAutoresizingFlexibleRightMargin |
                            UIViewAutoresizingFlexibleTopMargin | UIViewAutoresizingFlexibleBottomMargin;
    [splash.view addSubview:logo];
    self.window.rootViewController = splash;
    [self.window makeKeyAndVisible];
  }

  [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(bridgeReady:)
                                             name:RCTJavaScriptDidLoadNotification object:self.bridge];
  return YES;
}

- (void)bridgeReady:(NSNotification *)notification
{
  // React Native Navigation installs the modal handlers during this notification.
  // Keep its stack bookkeeping, but let UIKit finish closing the previous sheet.
  dispatch_async(dispatch_get_main_queue(), ^{
    RCTModalHostViewManager *manager = [self.bridge moduleForClass:RCTModalHostViewManager.class];
    RCTModalViewInteractionBlock show = manager.presentationBlock;
    if (!show) return;
    __weak UIWindow *mainWindow = self.window;
    manager.presentationBlock = ^(UIViewController *host, UIViewController *sheet,
                                  BOOL animated, dispatch_block_t completion) {
      UIViewController *top = mainWindow.rootViewController;
      while (top.presentedViewController) top = top.presentedViewController;
      if (top.isBeingDismissed &&
          [top.transitionCoordinator animateAlongsideTransition:nil
              completion:^(id<UIViewControllerTransitionCoordinatorContext> context) {
                dispatch_async(dispatch_get_main_queue(), ^{ show(host, sheet, animated, completion); });
              }]) return;
      show(host, sheet, animated, completion);
    };
  });
}

- (BOOL)application:(UIApplication *)application openURL:(NSURL *)url
             options:(NSDictionary<UIApplicationOpenURLOptionsKey, id> *)options
{
  ZCRememberIncomingFileURL(url);
  return [RCTLinkingManager application:application openURL:url options:options];
}

- (NSArray<id<RCTBridgeModule>> *)extraModulesForBridge:(RCTBridge *)bridge {
  return [ReactNativeNavigation extraModulesForBridge:bridge];
}

- (NSURL *)sourceURLForBridge:(RCTBridge *)bridge
{
  return [self getBundleURL];
}
- (NSURL *)getBundleURL
{
#if DEBUG
  return [[RCTBundleURLProvider sharedSettings] jsBundleURLForBundleRoot:@"index"];
#else
  return [[NSBundle mainBundle] URLForResource:@"main" withExtension:@"jsbundle"];
#endif
}

@end
