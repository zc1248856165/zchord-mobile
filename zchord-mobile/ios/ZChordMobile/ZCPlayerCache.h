#import <AVFoundation/AVFoundation.h>

// One loader per AVPlayerItem. Audio stays in Library/Caches, outside imported music.
@interface ZCPlayerCache : NSObject
+ (void)size:(void (^)(NSNumber *bytes))completion;
+ (void)clear:(void (^)(NSError *error))completion;
+ (void)containsURL:(NSURL *)url completion:(void (^)(NSNumber *cached))completion;
- (instancetype)initWithURL:(NSURL *)url capacity:(long long)capacity;
- (AVURLAsset *)asset;
- (void)invalidate;
@end
