#import <React/RCTEventEmitter.h>

@interface ZCUserApiModule : RCTEventEmitter
- (void)loadScript:(NSDictionary *)info;
- (void)sendAction:(NSString *)action data:(NSString *)data;
- (void)destroy;
@end
