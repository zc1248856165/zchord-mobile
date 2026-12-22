#import <XCTest/XCTest.h>
#import "../ZChordMobile/ZCUserApiModule.h"

// Capture the RN event boundary without using a network or a live JS bridge.
@interface ZCUserApiProbe : ZCUserApiModule
@property (nonatomic, copy) void (^receive)(NSString *, NSDictionary *);
@end

@implementation ZCUserApiProbe
- (void)sendEventWithName:(NSString *)name body:(id)body
{
  self.receive(name, body);
}
@end

@interface ZCUserApiTests : XCTestCase
@end

@implementation ZCUserApiTests

- (void)testScriptRoundTrip
{
  ZCUserApiProbe *module = [ZCUserApiProbe new];
  __weak ZCUserApiProbe *weakModule = module;
  XCTestExpectation *result = [self expectationWithDescription:@"source returned audio URL"];
  module.receive = ^(NSString *name, NSDictionary *event) {
    XCTAssertEqualObjects(name, @"api-action");
    XCTAssertEqualObjects(event[@"session"], @1);
    NSString *action = event[@"action"];
    if ([action isEqualToString:@"log"]) return;
    NSData *json = [event[@"data"] dataUsingEncoding:NSUTF8StringEncoding];
    NSDictionary *data = [NSJSONSerialization JSONObjectWithData:json options:0 error:nil];
    if ([action isEqualToString:@"init"]) {
      XCTAssertEqualObjects(data[@"status"], @YES, @"%@", event[@"errorMessage"]);
      XCTAssertEqualObjects(data[@"info"][@"sources"][@"kw"][@"qualitys"], (@[@"128k"]));
      [weakModule sendAction:@"request" data:
        @"{\"requestKey\":\"42\",\"data\":{\"source\":\"kw\",\"action\":\"musicUrl\",\"info\":{\"type\":\"128k\"}}}"];
    } else if ([action isEqualToString:@"request"]) {
      XCTAssertEqualObjects(data[@"url"], @"https://example.com/track");
      [weakModule sendAction:@"response" data:[NSString stringWithFormat:
        @"{\"requestKey\":\"%@\",\"response\":{\"body\":\"https://example.com/audio.mp3\",\"statusCode\":200}}",
        data[@"requestKey"]]];
    } else if ([action isEqualToString:@"response"]) {
      XCTAssertEqualObjects(data[@"requestKey"], @"42");
      XCTAssertEqualObjects(data[@"result"][@"data"][@"url"], @"https://example.com/audio.mp3");
      [result fulfill];
    }
  };
  NSString *script =
    @"if (typeof require !== 'undefined' || typeof __lx_native_call__ !== 'undefined') throw Error('isolation');"
    @"const {crypto,buffer}=lx.utils;"
    @"if (crypto.md5('abc') !== '900150983cd24fb0d6963f7d28e17f72') throw Error('md5');"
    @"const encrypted=crypto.aesEncrypt('abc','aes-128-cbc','1234567890123456','1234567890123456');"
    @"if (buffer.bufToString(encrypted,'hex') !== 'f479efae2d41d23227f61e675fced95c') throw Error('aes');"
    @"clearTimeout(setTimeout(()=>{throw Error('cancel failed')},0));"
    @"lx.on('request',()=>new Promise((resolve,reject)=>"
      @"lx.request('https://example.com/track',{},(e,r,b)=>e?reject(e):resolve(b))));"
    @"setTimeout(()=>lx.send('inited',{sources:{kw:{type:'music',actions:['musicUrl'],qualitys:['128k']}}}),5);";
  [module loadScript:@{@"session": @1, @"script": script}];
  [self waitForExpectationsWithTimeout:5 handler:nil];
  [module destroy];
}

- (void)testRetiredSourcesAreIgnoredAndSyntaxErrorsFailInitialization
{
  ZCUserApiProbe *module = [ZCUserApiProbe new];
  XCTestExpectation *failure = [self expectationWithDescription:@"invalid source failed"];
  module.receive = ^(NSString *name, NSDictionary *event) {
    XCTAssertEqualObjects(event[@"session"], @3);
    if (![event[@"action"] isEqualToString:@"init"]) return;
    NSData *json = [event[@"data"] dataUsingEncoding:NSUTF8StringEncoding];
    NSDictionary *data = [NSJSONSerialization JSONObjectWithData:json options:0 error:nil];
    XCTAssertEqualObjects(data[@"status"], @NO);
    XCTAssertNotNil(event[@"errorMessage"]);
    [failure fulfill];
  };
  NSString *source = @"lx.send('inited',{sources:{}})";
  [module loadScript:@{@"session": @1, @"script": source}];
  [module destroy];
  [module loadScript:@{@"session": @2, @"script": source}];
  [module loadScript:@{@"session": @3, @"script": @"const =;"}];
  [self waitForExpectationsWithTimeout:5 handler:nil];
}

@end
