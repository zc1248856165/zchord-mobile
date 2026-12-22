#import <Foundation/Foundation.h>

// Converts file URLs and paths retained across app updates into current filesystem paths.
// Resolving a bookmarked folder keeps its security scope open for playback and metadata I/O.
FOUNDATION_EXPORT NSString * _Nonnull ZCResolvePath(NSString * _Nonnull path);

// Retain the system URL while React Native delivers its absoluteString to JS.
FOUNDATION_EXPORT void ZCRememberIncomingFileURL(NSURL * _Nullable url);
