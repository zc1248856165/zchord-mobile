#import <Foundation/Foundation.h>

// File operations run on the media module's serial background queue.
// The supported keys are name, singer, albumName, lyric (NSString) and pic (NSData).
NSDictionary *ZCReadMetadata(NSURL *url);
NSData *ZCReadArtwork(NSURL *url);
NSString *ZCReadLyrics(NSURL *url, BOOL includeLrc);
BOOL ZCWriteTags(NSURL *url, NSDictionary *edits, BOOL overwrite, NSError **error);
