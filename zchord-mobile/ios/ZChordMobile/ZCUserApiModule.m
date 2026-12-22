#import <JavaScriptCore/JavaScriptCore.h>
#import "ZCUserApiModule.h"
#import "ZCCrypto.h"

// Each source has a separate JS VM, queue and key. Only the bundled preload
// sees the native callbacks. No RN objects or filesystem APIs enter the VM.
@interface ZCUserApiScript : NSObject
@property (nonatomic, readonly) dispatch_queue_t queue;
@property (nonatomic, copy) void (^onEvent)(ZCUserApiScript *, NSDictionary *);
- (void)load:(NSDictionary *)info;
- (void)call:(NSString *)action payload:(NSString *)payload;
@end

@implementation ZCUserApiScript {
  JSContext *_context;
  NSString *_key;
}

- (instancetype)init
{
  if ((self = [super init])) {
    _queue = dispatch_queue_create("cn.zichord.music.user-api", DISPATCH_QUEUE_SERIAL);
    _key = NSUUID.UUID.UUIDString;
  }
  return self;
}

- (void)emit:(NSDictionary *)event
{
  dispatch_async(dispatch_get_main_queue(), ^{
    self.onEvent(self, event);
  });
}

- (void)log:(NSString *)level message:(NSString *)message
{
  NSString *text = message.length > 4096 ? [message substringToIndex:4096] : message;
  [self emit:@{@"action": @"log", @"type": level, @"log": text ?: @""}];
}

- (void)fail:(NSString *)message
{
  [self log:@"error" message:message];
  [self emit:@{@"action": @"init", @"data": @"{\"status\":false,\"info\":null}",
               @"errorMessage": message ?: @"Create JavaScript Env Failed"}];
}

- (BOOL)checkException
{
  JSValue *exception = _context.exception;
  if (!exception) return NO;
  NSString *message = [exception toString];
  _context.exception = nil;
  [self fail:message.length > 1024 ? [message substringToIndex:1024] : message];
  return YES;
}

- (void)installCallbacks
{
  __weak typeof(self) weakSelf = self;
  JSValue *console = [JSValue valueWithNewObjectInContext:_context];
  for (NSString *level in @[@"log", @"info", @"warn", @"error"]) {
    console[level] = ^{
      NSMutableArray *parts = [NSMutableArray array];
      for (JSValue *arg in JSContext.currentArguments) {
        [parts addObject:[arg toString] ?: @""];
      }
      [weakSelf log:level message:[parts componentsJoinedByString:@" "]];
    };
  }
  _context[@"console"] = console;
  _context[@"__lx_native_call__"] = ^(NSString *key, NSString *action, NSString *data) {
    ZCUserApiScript *script = weakSelf;
    if (!script || ![script->_key isEqualToString:key] || !action || !data) return;
    [script emit:@{@"action": action, @"data": data}];
  };
  _context[@"__lx_native_call__set_timeout"] = ^(NSNumber *timer, double milliseconds) {
    ZCUserApiScript *script = weakSelf;
    if (!script || !timer) return;
    // clearTimeout removes the callback from the preload's own map. A pending
    // timer must never keep a retired script alive or run on its successor.
    double delay = isfinite(milliseconds) ? MIN(MAX(milliseconds, 0), INT32_MAX) : 0;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(delay * NSEC_PER_MSEC)), script.queue, ^{
      [weakSelf call:@"__set_timeout__" payload:timer.stringValue];
    });
  };
  _context[@"__lx_native_call__utils_str2b64"] = ^NSString *(NSString *value) {
    return [[value dataUsingEncoding:NSUTF8StringEncoding] base64EncodedStringWithOptions:0] ?: @"";
  };
  _context[@"__lx_native_call__utils_b642buf"] = ^NSString *(NSString *value) {
    NSData *data = ZCDecodeBase64(value ?: @"");
    const uint8_t *bytes = data.bytes;
    NSMutableArray *buffer = [NSMutableArray arrayWithCapacity:data.length];
    for (NSUInteger i = 0; i < data.length; i++) [buffer addObject:@(bytes[i])];
    NSData *json = [NSJSONSerialization dataWithJSONObject:buffer options:0 error:nil];
    return [[NSString alloc] initWithData:json encoding:NSUTF8StringEncoding];
  };
  _context[@"__lx_native_call__utils_str2md5"] = ^NSString *(NSString *value) {
    NSString *text = [[value stringByReplacingOccurrencesOfString:@"+" withString:@" "] stringByRemovingPercentEncoding];
    return text ? ZCMD5(text) : @"";
  };
  _context[@"__lx_native_call__utils_aes_encrypt"] =
    ^NSString *(NSString *text, NSString *key, NSString *iv, NSString *mode) {
      return ZCAesEncrypt(text, key, iv, mode) ?: @"";
    };
  _context[@"__lx_native_call__utils_rsa_encrypt"] =
    ^NSString *(NSString *text, NSString *key, NSString *padding) {
      return ZCRsaEncrypt(text, key, padding) ?: @"";
    };
}

- (void)load:(NSDictionary *)info
{
  NSURL *url = [NSBundle.mainBundle URLForResource:@"user-api-preload" withExtension:@"js"];
  NSError *error = nil;
  NSString *preload = url ? [NSString stringWithContentsOfURL:url encoding:NSUTF8StringEncoding error:&error] : nil;
  if (!preload.length) {
    [self fail:error.localizedDescription ?: @"Missing user-api-preload.js"];
    return;
  }
  _context = [JSContext new];
  [self installCallbacks];
  [_context evaluateScript:preload withSourceURL:url];
  if ([self checkException]) return;

  NSMutableArray *args = [NSMutableArray arrayWithObject:_key];
  for (NSString *key in @[@"id", @"name", @"description", @"version", @"author", @"homepage", @"script"]) {
    [args addObject:[info[key] isKindOfClass:NSString.class] ? info[key] : @""];
  }
  [_context[@"lx_setup"] callWithArguments:args];
  if ([self checkException]) return;
  [_context evaluateScript:args.lastObject];
  [self checkException];
}

- (void)call:(NSString *)action payload:(NSString *)payload
{
  [_context[@"__lx_native__"] callWithArguments:@[_key, action, payload]];
  [self checkException];
}

@end

@implementation ZCUserApiModule {
  ZCUserApiScript *_script;
  BOOL _initialized;
}

RCT_EXPORT_MODULE(UserApiModule)

+ (BOOL)requiresMainQueueSetup { return NO; }
- (dispatch_queue_t)methodQueue { return dispatch_get_main_queue(); }
- (NSArray<NSString *> *)supportedEvents { return @[@"api-action"]; }

RCT_EXPORT_METHOD(loadScript:(NSDictionary *)info)
{
  _initialized = NO;
  ZCUserApiScript *script = [ZCUserApiScript new];
  _script = script;
  NSNumber *session = info[@"session"] ?: @0;
  __weak typeof(self) weakSelf = self;
  script.onEvent = ^(ZCUserApiScript *origin, NSDictionary *event) {
    ZCUserApiModule *module = weakSelf;
    if (!module || module->_script != origin) return;
    if ([event[@"action"] isEqualToString:@"init"]) {
      if (module->_initialized) return;
      module->_initialized = YES;
      if (event[@"errorMessage"]) module->_script = nil;
    }
    NSMutableDictionary *body = [event mutableCopy];
    body[@"session"] = session;
    [module sendEventWithName:@"api-action" body:body];
  };
  dispatch_async(script.queue, ^{
    [script load:info];
  });

  // A script that forgets to send 'inited' must not leave playback waiting
  // forever. Allow a full 60 s request before timing out its initialization.
  __weak ZCUserApiScript *weakScript = script;
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 65 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
    ZCUserApiModule *module = weakSelf;
    if (module && !module->_initialized && module->_script == weakScript) {
      [weakScript fail:@"Source initialization timed out"];
    }
  });
}

RCT_EXPORT_METHOD(sendAction:(NSString *)action data:(NSString *)data)
{
  ZCUserApiScript *script = _script;
  if (!script || !action || !data) return;
  dispatch_async(script.queue, ^{
    [script call:action payload:data];
  });
}

RCT_EXPORT_METHOD(destroy)
{
  _script = nil;
}

- (void)invalidate
{
  [self destroy];
  [super invalidate];
}

@end
