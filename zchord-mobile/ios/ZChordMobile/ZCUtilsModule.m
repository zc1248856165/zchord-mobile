#import <React/RCTBridgeModule.h>
#import <React/RCTReloadCommand.h>
#import <React/RCTUtils.h>
#import <UIKit/UIKit.h>
#import <arpa/inet.h>
#import <ifaddrs.h>
#import <net/if.h>

@interface ZCUtilsModule : NSObject <RCTBridgeModule>
@property (nonatomic, weak) UIView *toast;
@end

@implementation ZCUtilsModule
RCT_EXPORT_MODULE(UtilsModule)

+ (BOOL)requiresMainQueueSetup { return NO; }
- (dispatch_queue_t)methodQueue { return dispatch_get_main_queue(); }

RCT_EXPORT_METHOD(screenkeepAwake) {
  UIApplication.sharedApplication.idleTimerDisabled = YES;
}

RCT_EXPORT_METHOD(screenUnkeepAwake) {
  UIApplication.sharedApplication.idleTimerDisabled = NO;
}

RCT_EXPORT_METHOD(reload) {
  RCTTriggerReloadCommandListeners(@"Retry ZChord initialization");
}

RCT_EXPORT_METHOD(getWIFIIPV4Address:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  struct ifaddrs *list = NULL;
  NSString *address = @"";
  if (getifaddrs(&list) == 0) {
    for (struct ifaddrs *it = list; it; it = it->ifa_next) {
      if (!it->ifa_addr || it->ifa_addr->sa_family != AF_INET ||
          !(it->ifa_flags & IFF_UP) || strcmp(it->ifa_name, "en0") != 0) continue;
      char ip[INET_ADDRSTRLEN];
      struct sockaddr_in *wifi = (struct sockaddr_in *)it->ifa_addr;
      if (inet_ntop(AF_INET, &wifi->sin_addr, ip, sizeof(ip))) {
        address = [NSString stringWithUTF8String:ip];
        break;
      }
    }
    freeifaddrs(list);
  }
  resolve(address);
}

RCT_EXPORT_METHOD(getDeviceName:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  resolve(UIDevice.currentDevice.name);
}

RCT_EXPORT_METHOD(getSystemLocales:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  NSString *language = NSLocale.preferredLanguages.firstObject.lowercaseString;
  if ([language hasPrefix:@"zh"] || [language hasPrefix:@"yue"]) {
    BOOL traditional = [language containsString:@"hant"] || [language hasPrefix:@"yue"] ||
      (![language containsString:@"hans"] && ([language hasSuffix:@"-tw"] ||
        [language hasSuffix:@"-hk"] || [language hasSuffix:@"-mo"]));
    resolve(traditional ? @"zh_tw" : @"zh_cn");
  } else {
    resolve(@"en_us");
  }
}

RCT_EXPORT_METHOD(showToast:(NSString *)text duration:(NSString *)duration position:(NSString *)position) {
  UIWindow *window = RCTKeyWindow();
  if (!window || !text.length) return;
  [self.toast removeFromSuperview];
  UIView *bubble = [UIView new];
  bubble.userInteractionEnabled = NO;
  bubble.backgroundColor = [UIColor colorWithWhite:0.1 alpha:0.9];
  bubble.layer.cornerRadius = 12;
  UILabel *label = [UILabel new];
  label.text = text;
  label.numberOfLines = 0;
  label.textAlignment = NSTextAlignmentCenter;
  label.textColor = UIColor.whiteColor;
  label.font = [UIFont preferredFontForTextStyle:UIFontTextStyleSubheadline];
  label.adjustsFontForContentSizeCategory = YES;
  bubble.translatesAutoresizingMaskIntoConstraints = NO;
  label.translatesAutoresizingMaskIntoConstraints = NO;
  [bubble addSubview:label];
  [window addSubview:bubble];
  self.toast = bubble;
  UILayoutGuide *safe = window.safeAreaLayoutGuide;
  NSLayoutConstraint *vertical;
  if ([position isEqualToString:@"top"]) {
    vertical = [bubble.topAnchor constraintEqualToAnchor:safe.topAnchor constant:48];
  } else if ([position isEqualToString:@"center"]) {
    vertical = [bubble.centerYAnchor constraintEqualToAnchor:safe.centerYAnchor];
  } else {
    vertical = [bubble.bottomAnchor constraintEqualToAnchor:safe.bottomAnchor constant:-70];
  }
  vertical.priority = UILayoutPriorityDefaultHigh;
  [NSLayoutConstraint activateConstraints:@[
    vertical, [bubble.centerXAnchor constraintEqualToAnchor:safe.centerXAnchor],
    [bubble.widthAnchor constraintLessThanOrEqualToAnchor:safe.widthAnchor multiplier:0.9],
    [bubble.heightAnchor constraintLessThanOrEqualToAnchor:safe.heightAnchor multiplier:0.85],
    [label.leadingAnchor constraintEqualToAnchor:bubble.leadingAnchor constant:16],
    [label.trailingAnchor constraintEqualToAnchor:bubble.trailingAnchor constant:-16],
    [label.topAnchor constraintEqualToAnchor:bubble.topAnchor constant:10],
    [label.bottomAnchor constraintEqualToAnchor:bubble.bottomAnchor constant:-10],
  ]];
  UIAccessibilityPostNotification(UIAccessibilityAnnouncementNotification, text);
  [UIView animateWithDuration:0.2 delay:[duration isEqualToString:@"long"] ? 3.5 : 1.8
                      options:UIViewAnimationOptionAllowUserInteraction
                   animations:^{ bubble.alpha = 0; }
                   completion:^(BOOL finished) { [bubble removeFromSuperview]; }];
}
@end
