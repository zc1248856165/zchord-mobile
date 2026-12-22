#import "ZCAudioTags.h"
#import <AVFoundation/AVFoundation.h>
#import <AudioToolbox/AudioToolbox.h>
#import <ImageIO/ImageIO.h>

// Never load the audio stream into memory to change a small tag. Limit the
// amount of metadata accepted from an imported file and copy audio in chunks.
static const NSUInteger maxTagSize = 32 * 1024 * 1024;

static NSData *readBytes(FILE *input, NSUInteger length) {
  if (length > maxTagSize) return nil;
  NSMutableData *data = [NSMutableData dataWithLength:length];
  return fread(data.mutableBytes, 1, length, input) == length ? data : nil;
}

static BOOL copyBytes(FILE *input, FILE *output, off_t length) {
  if (length < 0) return NO;
  uint8_t buffer[65536];
  while (length > 0) {
    size_t count = MIN(sizeof(buffer), (size_t)length);
    if (fread(buffer, 1, count, input) != count || fwrite(buffer, 1, count, output) != count) return NO;
    length -= count;
  }
  return YES;
}

static uint32_t number(const uint8_t *bytes, BOOL little) {
  uint32_t value;
  memcpy(&value, bytes, sizeof(value));
  return little ? CFSwapInt32LittleToHost(value) : CFSwapInt32BigToHost(value);
}

static void appendUInt(NSMutableData *data, NSUInteger value, BOOL little) {
  uint32_t encoded = little ? CFSwapInt32HostToLittle((uint32_t)value) : CFSwapInt32HostToBig((uint32_t)value);
  [data appendBytes:&encoded length:4];
}

static void appendString(NSMutableData *data, NSString *text) {
  [data appendData:[text dataUsingEncoding:NSUTF8StringEncoding]];
}

static NSDictionary *pictureInfo(NSData *data) {
  if (!data.length || data.length >= 0xffff00) return nil;
  CGImageSourceRef source = CGImageSourceCreateWithData((__bridge CFDataRef)data, NULL);
  if (!source) return nil;
  NSString *type = (__bridge NSString *)CGImageSourceGetType(source);
  NSDictionary *properties = CFBridgingRelease(CGImageSourceCopyPropertiesAtIndex(source, 0, NULL));
  CFRelease(source);
  NSString *mime = @{@"public.jpeg": @"image/jpeg", @"public.png": @"image/png"}[type ?: @""];
  if (!mime || !properties) return nil;
  return @{@"mime": mime, @"width": properties[(__bridge NSString *)kCGImagePropertyPixelWidth] ?: @0,
           @"height": properties[(__bridge NSString *)kCGImagePropertyPixelHeight] ?: @0};
}

// ID3v2.3 uses big-endian frame lengths. ID3v2.4 frame lengths and both
// versions' tag lengths use four seven-bit bytes.
static NSUInteger syncSize(const uint8_t *p) {
  if ((p[0] | p[1] | p[2] | p[3]) & 0x80) return NSNotFound;
  return (p[0] << 21) | (p[1] << 14) | (p[2] << 7) | p[3];
}

static void appendSyncSize(NSMutableData *data, NSUInteger size) {
  for (int shift = 21; shift >= 0; shift -= 7) {
    uint8_t byte = (size >> shift) & 0x7f;
    [data appendBytes:&byte length:1];
  }
}

static void readFrame(NSMutableDictionary *tags, NSString *field, const uint8_t *p, NSUInteger length) {
  if (!length || tags[field] || *p > 3) return;
  NSStringEncoding encodings[] = {NSISOLatin1StringEncoding, NSUTF16StringEncoding, NSUTF16BigEndianStringEncoding, NSUTF8StringEncoding};
  NSUInteger unit = *p == 1 || *p == 2 ? 2 : 1;
  NSStringEncoding encoding = encodings[*p];
  NSUInteger offset = 1;
  BOOL artwork = [field isEqual:@"pic"];
  if (artwork || [field isEqual:@"lyric"]) {
    if (artwork) {
      while (offset < length && p[offset]) offset++;
      offset += 2; // MIME terminator and picture type
    } else offset += 3; // language
    // Skip the description including its terminator.
    while (offset + unit <= length && (p[offset] || (unit == 2 && p[offset + 1]))) offset += unit;
    offset += unit;
  }
  if (offset >= length) return;
  if (artwork) tags[field] = [NSData dataWithBytes:p + offset length:length - offset];
  else {
    NSString *text = [[NSString alloc] initWithBytes:p + offset length:length - offset encoding:encoding];
    text = [text stringByTrimmingCharactersInSet:NSCharacterSet.controlCharacterSet];
    if (text.length) tags[field] = [text stringByReplacingOccurrencesOfString:@"\0" withString:@"、"];
  }
}

static NSData *makeFrame(NSString *field, id value, BOOL version4) {
  NSMutableData *data = [NSMutableData data];
  if ([field isEqual:@"pic"]) {
    [data appendBytes:"\0" length:1];
    appendString(data, pictureInfo(value)[@"mime"]);
    [data appendBytes:"\0\3\0" length:3];
    [data appendData:value];
  } else {
    uint8_t encoding = version4 ? 3 : 1;
    [data appendBytes:&encoding length:1];
    if ([field isEqual:@"lyric"]) [data appendBytes:"eng\0\0" length:version4 ? 4 : 5];
    [data appendData:[value dataUsingEncoding:version4 ? NSUTF8StringEncoding : NSUTF16StringEncoding]];
  }
  return data;
}

// Reuse unrelated frames verbatim, refuse tags with an extended header,
// unsynchronization or footer rather than rewriting them incorrectly.
static NSData *id3Tags(FILE *input, NSMutableDictionary *tags, NSDictionary *edits, BOOL overwrite) {
  NSDictionary *fields = @{@"TIT2": @"name", @"TPE1": @"singer", @"TALB": @"albumName", @"USLT": @"lyric", @"APIC": @"pic"};
  NSMutableData *frames = [NSMutableData data];
  uint8_t header[10] = {'I','D','3',4,0,0};
  off_t offset = input ? ftello(input) : 0;
  uint8_t old[10];
  if (input && fread(old, 1, 10, input) != 10) return nil;
  if (input && !memcmp(old, "ID3", 3)) {
    if ((old[3] != 3 && old[3] != 4) || old[5]) return nil;
    header[3] = old[3];
    NSData *body = readBytes(input, syncSize(old + 6));
    if (!body) return nil;
    const uint8_t *p = body.bytes;
    NSUInteger left = body.length;
    for (NSUInteger i = 0; left && p[0]; i++) {
      if (left < 10 || i > 65536) return nil;
      NSUInteger length = header[3] == 4 ? syncSize(p + 4) : number(p + 4, NO);
      if (length > left - 10) return nil;
      NSString *key = [[NSString alloc] initWithBytes:p length:4 encoding:NSASCIIStringEncoding];
      if (!key) return nil;
      NSString *field = fields[key];
      if (field && !p[9] && tags) readFrame(tags, field, p + 10, length);
      if (edits && !overwrite && (!field || !edits[field])) [frames appendBytes:p length:length + 10];
      p += length + 10;
      left -= length + 10;
    }
    if (edits) {
      for (NSUInteger i = 0; i < left; i++) if (p[i]) return nil;
    }
  } else if (input && (old[0] != 0xff || (old[1] & 0xe0) != 0xe0 || fseeko(input, offset, SEEK_SET))) return nil;
  if (!edits) return nil;
  for (NSString *key in fields) {
    NSString *field = fields[key];
    id value = edits[field];
    if (![value length]) continue;
    NSData *frame = makeFrame(field, value, header[3] == 4);
    appendString(frames, key);
    if (header[3] == 4) appendSyncSize(frames, frame.length);
    else appendUInt(frames, frame.length, NO);
    [frames appendBytes:"\0\0" length:2];
    [frames appendData:frame];
  }
  if (frames.length > maxTagSize) return nil;
  NSMutableData *result = [NSMutableData dataWithBytes:header length:6];
  appendSyncSize(result, frames.length);
  [result appendData:frames];
  return result;
}

// Vorbis comments use little-endian length prefixes even in a FLAC stream.
static NSData *comments(NSData *old, NSMutableDictionary *tags, NSDictionary *edits, BOOL overwrite) {
  NSDictionary *fields = @{@"TITLE": @"name", @"ARTIST": @"singer", @"ALBUM": @"albumName", @"LYRICS": @"lyric", @"UNSYNCEDLYRICS": @"lyric"};
  NSMutableArray<NSData *> *entries = [NSMutableArray array];
  NSData *vendor = [@"ZChord" dataUsingEncoding:NSUTF8StringEncoding];
  if (old) {
    const uint8_t *p = old.bytes;
    if (old.length < 8 || number(p, YES) > old.length - 8) return nil;
    vendor = [old subdataWithRange:NSMakeRange(4, number(p, YES))];
    NSUInteger offset = 8 + vendor.length;
    uint32_t count = number(p + offset - 4, YES);
    if (count > 65536) return nil;
    for (uint32_t i = 0; i < count; i++) {
      if (offset + 4 > old.length) return nil;
      NSUInteger length = number(p + offset, YES);
      offset += 4;
      if (length > old.length - offset) return nil;
      NSData *entry = [old subdataWithRange:NSMakeRange(offset, length)];
      offset += length;
      NSString *line = [[NSString alloc] initWithData:entry encoding:NSUTF8StringEncoding];
      NSRange separator = [line rangeOfString:@"="];
      NSString *field = line && separator.length ? fields[[line substringToIndex:separator.location].uppercaseString] : nil;
      if (field && tags) {
        NSString *value = [line substringFromIndex:NSMaxRange(separator)];
        if (!tags[field]) tags[field] = value;
        else if ([field isEqual:@"singer"]) tags[field] = [tags[field] stringByAppendingFormat:@"、%@", value];
      }
      if (edits && !overwrite && (!field || !edits[field])) [entries addObject:entry];
    }
    if (offset != old.length) return nil;
  }
  if (!edits) return old;
  for (NSString *key in fields) {
    if ([key isEqual:@"UNSYNCEDLYRICS"]) continue;
    NSString *value = edits[fields[key]];
    if (!value.length) continue;
    [entries addObject:[[NSString stringWithFormat:@"%@=%@", key, value] dataUsingEncoding:NSUTF8StringEncoding]];
  }
  NSMutableData *result = [NSMutableData data];
  appendUInt(result, vendor.length, YES);
  [result appendData:vendor];
  appendUInt(result, entries.count, YES);
  for (NSData *entry in entries) {
    appendUInt(result, entry.length, YES);
    [result appendData:entry];
  }
  return result;
}

static NSData *flacPicture(NSData *block) {
  const uint8_t *p = block.bytes;
  NSUInteger offset = 4;
  for (int i = 0; i < 2; i++) {
    if (offset + 4 > block.length) return nil;
    offset += 4 + (NSUInteger)number(p + offset, NO);
  }
  offset += 16;
  if (offset + 4 > block.length) return nil;
  NSUInteger length = number(p + offset, NO);
  offset += 4;
  if (length > block.length - offset) return nil;
  return [block subdataWithRange:NSMakeRange(offset, length)];
}

static NSData *flacTags(FILE *input, NSMutableDictionary *tags, NSDictionary *edits, BOOL overwrite) {
  uint8_t header[4];
  if (fread(header, 1, 4, input) != 4 || memcmp(header, "fLaC", 4)) return nil;
  NSMutableData *result = [NSMutableData dataWithBytes:header length:4];
  NSData *oldComments = nil;
  for (NSUInteger i = 0; ; i++) {
    if (i > 65536 || fread(header, 1, 4, input) != 4 || ftello(input) > (off_t)maxTagSize) return nil;
    NSUInteger length = number(header, NO) & 0xffffff;
    uint8_t type = header[0] & 0x7f;
    if ((i == 0 && (type || length != 34)) || type == 127) return nil;
    NSData *body = readBytes(input, length);
    if (!body) return nil;
    if (type == 4) {
      if (oldComments) return nil;
      oldComments = body;
    } else if (type == 6 && tags && !tags[@"pic"]) {
      tags[@"pic"] = flacPicture(body);
    } else if (edits && !(type == 6 && (edits[@"pic"] || overwrite))) {
      appendUInt(result, (type << 24) | length, NO);
      [result appendData:body];
    }
    if (header[0] & 0x80) break;
  }
  NSData *text = comments(oldComments, tags, edits, overwrite);
  if (!edits || !text || text.length > 0xffffff) return nil;
  NSData *picture = edits[@"pic"];
  if (picture.length) {
    NSDictionary *info = pictureInfo(picture);
    NSString *mime = info[@"mime"];
    NSMutableData *block = [NSMutableData data];
    appendUInt(block, 3, NO);
    appendUInt(block, mime.length, NO);
    appendString(block, mime);
    appendUInt(block, 0, NO);
    appendUInt(block, [info[@"width"] unsignedIntegerValue], NO);
    appendUInt(block, [info[@"height"] unsignedIntegerValue], NO);
    appendUInt(block, [mime hasSuffix:@"png"] ? 32 : 24, NO);
    appendUInt(block, 0, NO);
    appendUInt(block, picture.length, NO);
    [block appendData:picture];
    appendUInt(result, 0x06000000 | block.length, NO);
    [result appendData:block];
  }
  appendUInt(result, 0x84000000 | text.length, NO);
  [result appendData:text];
  return result.length <= maxTagSize ? result : nil;
}

// WAVE and AIFF carry an ID3 chunk. Keep the other chunks and their padding.
static BOOL chunkTags(FILE *input, FILE *output, NSMutableDictionary *tags, NSDictionary *edits, BOOL overwrite) {
  uint8_t header[12];
  if (fread(header, 1, 12, input) != 12) return NO;
  BOOL wave = !memcmp(header, "RIFF", 4) && !memcmp(header + 8, "WAVE", 4);
  if (!wave && (memcmp(header, "FORM", 4) || memcmp(header + 8, "AIF", 3))) return NO;
  off_t end = (off_t)number(header + 4, wave) + 8;
  if (fseeko(input, 0, SEEK_END) || ftello(input) != end || fseeko(input, 12, SEEK_SET)) return NO;
  if (output && fwrite(header, 1, 12, output) != 12) return NO;
  NSData *id3 = nil;
  for (NSUInteger n = 0; ftello(input) < end; n++) {
    uint8_t chunk[8];
    if (n > 65536 || fread(chunk, 1, 8, input) != 8) return NO;
    NSUInteger size = number(chunk + 4, wave);
    off_t next = ftello(input) + size + (size % 2);
    if (next > end) return NO;
    if (!memcmp(chunk, "id3 ", 4) || !memcmp(chunk, "ID3 ", 4)) {
      if (id3 || size < 10) return NO;
      id3 = id3Tags(input, tags, edits, overwrite);
      if (!output || !id3 || ftello(input) > next) return NO;
    } else if (output && (fwrite(chunk, 1, 8, output) != 8 || !copyBytes(input, output, size + size % 2))) return NO;
    if (fseeko(input, next, SEEK_SET)) return NO;
  }
  if (!output) return NO;
  if (!id3) id3 = id3Tags(NULL, nil, edits, overwrite);
  if (!id3) return NO;
  NSMutableData *chunk = [NSMutableData dataWithBytes:"ID3 " length:4];
  appendUInt(chunk, id3.length, wave);
  [chunk appendData:id3];
  if (id3.length % 2) [chunk appendBytes:"\0" length:1];
  if (fwrite(chunk.bytes, 1, chunk.length, output) != chunk.length) return NO;
  off_t length = ftello(output) - 8;
  if (length < 0 || length > UINT32_MAX || fseeko(output, 4, SEEK_SET)) return NO;
  uint32_t value = wave ? CFSwapInt32HostToLittle((uint32_t)length) : CFSwapInt32HostToBig((uint32_t)length);
  return fwrite(&value, 4, 1, output) == 1;
}

static BOOL usesChunks(NSString *ext) {
  return [@[@"wav", @"wave", @"aif", @"aiff", @"aifc"] containsObject:ext];
}

static NSDictionary *readTags(NSURL *url) {
  NSMutableDictionary *tags = [NSMutableDictionary dictionary];
  FILE *input = fopen(url.fileSystemRepresentation, "rb");
  if (!input) return nil;
  NSString *ext = url.pathExtension.lowercaseString;
  if ([ext isEqual:@"flac"]) flacTags(input, tags, nil, NO);
  else if (usesChunks(ext)) chunkTags(input, NULL, tags, nil, NO);
  else if ([ext isEqual:@"mp3"] || [ext isEqual:@"aac"]) id3Tags(input, tags, nil, NO);
  fclose(input);
  return tags;
}

static AVMetadataItem *item(AVAsset *asset, AVMetadataKey key) {
  return [AVMetadataItem metadataItemsFromArray:asset.commonMetadata withKey:key keySpace:AVMetadataKeySpaceCommon].firstObject;
}

NSDictionary *ZCReadMetadata(NSURL *url) {
  AVURLAsset *asset = [AVURLAsset URLAssetWithURL:url options:nil];
  AVAssetTrack *track = nil;
  for (AVAssetTrack *candidate in asset.tracks) {
    if ([candidate.mediaType isEqual:AVMediaTypeAudio]) {
      track = candidate;
      break;
    }
  }
  if (!track) return nil;
  NSDictionary *tags = readTags(url);
  NSString *name = tags[@"name"] ?: item(asset, AVMetadataCommonKeyTitle).stringValue;
  NSString *artist = tags[@"singer"] ?: item(asset, AVMetadataCommonKeyArtist).stringValue;
  NSString *album = tags[@"albumName"] ?: item(asset, AVMetadataCommonKeyAlbumName).stringValue;
  double seconds = CMTimeGetSeconds(asset.duration);
  if (!isfinite(seconds) || seconds < 0) seconds = 0;
  NSNumber *bytes;
  [url getResourceValue:&bytes forKey:NSURLFileSizeKey error:nil];
  // AudioFile excludes ID3 tags and artwork from the reported data rate.
  double bitrate = track.estimatedDataRate;
  AudioFileID audio;
  if (AudioFileOpenURL((__bridge CFURLRef)url, kAudioFileReadPermission, 0, &audio) == noErr) {
    UInt32 rate = 0, length = sizeof(rate);
    if (AudioFileGetProperty(audio, kAudioFilePropertyBitRate, &length, &rate) == noErr && rate) bitrate = rate;
    AudioFileClose(audio);
  }
  if (!(bitrate > 0) && seconds > 0) bitrate = bytes.doubleValue * 8 / seconds;
  NSString *ext = url.pathExtension.lowercaseString;
  return @{@"name": name.length ? name : url.lastPathComponent.stringByDeletingPathExtension,
           @"singer": artist ?: @"", @"albumName": album ?: @"", @"ext": ext, @"type": ext,
           @"interval": @(floor(seconds)), @"size": bytes ?: @0,
           @"bitrate": [NSString stringWithFormat:@"%.0f", bitrate / 1000]};
}

NSData *ZCReadArtwork(NSURL *url) {
  NSData *artwork = readTags(url)[@"pic"];
  if (!artwork.length) artwork = item([AVURLAsset URLAssetWithURL:url options:nil], AVMetadataCommonKeyArtwork).dataValue;
  return artwork.length <= maxTagSize ? artwork : nil;
}

NSString *ZCReadLyrics(NSURL *url, BOOL includeLrc) {
  if (includeLrc) {
    for (NSString *ext in @[@"lrc", @"LRC"]) {
      NSURL *sidecar = [url.URLByDeletingPathExtension URLByAppendingPathExtension:ext];
      NSNumber *size;
      if (![sidecar getResourceValue:&size forKey:NSURLFileSizeKey error:nil] || size.unsignedIntegerValue > 4 * 1024 * 1024) continue;
      NSData *data = [NSData dataWithContentsOfURL:sidecar];
      NSString *text = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
      const uint8_t *p = data.bytes;
      if (!text && data.length >= 2 && ((p[0] == 0xff && p[1] == 0xfe) || (p[0] == 0xfe && p[1] == 0xff))) {
        text = [[NSString alloc] initWithData:data encoding:NSUTF16StringEncoding];
      }
      if (!text) text = [[NSString alloc] initWithData:data encoding:CFStringConvertEncodingToNSStringEncoding(kCFStringEncodingGB_18030_2000)];
      if (text.length) return text;
    }
  }
  return readTags(url)[@"lyric"] ?: [AVURLAsset URLAssetWithURL:url options:nil].lyrics ?: @"";
}

// AVFoundation can remux the MPEG-4 container without re-encoding the audio.
static BOOL exportM4A(NSURL *url, NSURL *output, NSDictionary *edits, BOOL overwrite, NSError **error) {
  AVURLAsset *asset = [AVURLAsset URLAssetWithURL:url options:nil];
  AVAssetExportSession *session = [AVAssetExportSession exportSessionWithAsset:asset presetName:AVAssetExportPresetPassthrough];
  if (![session.supportedFileTypes containsObject:AVFileTypeAppleM4A]) return NO;
  NSDictionary *keys = @{@"name": AVMetadataIdentifieriTunesMetadataSongName, @"singer": AVMetadataIdentifieriTunesMetadataArtist,
                         @"albumName": AVMetadataIdentifieriTunesMetadataAlbum, @"lyric": AVMetadataIdentifieriTunesMetadataLyrics,
                         @"pic": AVMetadataIdentifieriTunesMetadataCoverArt};
  NSMutableArray *metadata = [NSMutableArray array];
  if (!overwrite) {
    NSArray *replaced = [keys objectsForKeys:edits.allKeys notFoundMarker:NSNull.null];
    for (AVMetadataItem *existing in asset.metadata) {
      if (!existing.identifier || ![replaced containsObject:existing.identifier]) [metadata addObject:existing];
    }
  }
  for (NSString *field in edits) {
    if (![edits[field] length] || !keys[field]) continue;
    AVMutableMetadataItem *updated = [AVMutableMetadataItem metadataItem];
    updated.identifier = keys[field];
    updated.value = edits[field];
    [metadata addObject:updated];
  }
  session.outputURL = output;
  session.outputFileType = AVFileTypeAppleM4A;
  session.metadata = metadata;
  dispatch_semaphore_t completion = dispatch_semaphore_create(0);
  [session exportAsynchronouslyWithCompletionHandler:^{ dispatch_semaphore_signal(completion); }];
  if (dispatch_semaphore_wait(completion, dispatch_time(DISPATCH_TIME_NOW, 120 * NSEC_PER_SEC))) {
    [session cancelExport];
    return NO;
  }
  if (session.error && error) *error = session.error;
  return session.status == AVAssetExportSessionStatusCompleted;
}

static BOOL writeBinaryTags(NSURL *url, NSURL *output, NSDictionary *edits, BOOL overwrite) {
  FILE *input = fopen(url.fileSystemRepresentation, "rb");
  if (!input) return NO;
  FILE *out = fopen(output.fileSystemRepresentation, "wbx");
  BOOL ok = NO;
  if (out) {
    NSString *ext = url.pathExtension.lowercaseString;
    if (usesChunks(ext)) ok = chunkTags(input, out, nil, edits, overwrite);
    else if (!fseeko(input, 0, SEEK_END)) {
      off_t end = ftello(input);
      rewind(input);
      NSData *data = nil;
      if ([ext isEqual:@"flac"]) data = flacTags(input, nil, edits, overwrite);
      else if ([ext isEqual:@"mp3"] || [ext isEqual:@"aac"]) data = id3Tags(input, nil, edits, overwrite);
      off_t start = ftello(input);
      ok = data && start >= 0 && end > start && fwrite(data.bytes, 1, data.length, out) == data.length && copyBytes(input, out, end - start);
    }
    if (fclose(out)) ok = NO;
  }
  fclose(input);
  return ok;
}

BOOL ZCWriteTags(NSURL *url, NSDictionary *edits, BOOL overwrite, NSError **error) {
  NSData *picture = edits[@"pic"];
  if ((picture.length && !pictureInfo(picture)) || [edits[@"lyric"] length] > 4 * 1024 * 1024 || !ZCReadMetadata(url)) return NO;
  NSFileManager *manager = NSFileManager.defaultManager;
  NSURL *output = [[url.URLByDeletingLastPathComponent URLByAppendingPathComponent:NSUUID.UUID.UUIDString] URLByAppendingPathExtension:url.pathExtension];
  BOOL m4a = [@[@"m4a", @"m4b"] containsObject:url.pathExtension.lowercaseString];
  BOOL ok = m4a ? exportM4A(url, output, edits, overwrite, error) : writeBinaryTags(url, output, edits, overwrite);
  // Do not publish a partial file or a remux that lost the audio stream.
  if (ok && ZCReadMetadata(output) && [manager replaceItemAtURL:url withItemAtURL:output backupItemName:nil options:0 resultingItemURL:nil error:error]) return YES;
  [manager removeItemAtURL:output error:nil];
  return NO;
}
