#import <React/RCTBridgeModule.h>
#import "ZCCrypto.h"

@interface ZCCryptoModule : NSObject <RCTBridgeModule>
@end

@implementation ZCCryptoModule

RCT_EXPORT_MODULE(CryptoModule)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

RCT_EXPORT_METHOD(generateRsaKey:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  NSDictionary *pair = ZCGenerateRSAKeyPair();
  if (pair) resolve(pair);
  else reject(@"RSA_KEY_ERROR", @"Unable to generate RSA keys", nil);
}

RCT_EXPORT_METHOD(sha1:(NSString *)input resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  NSString *result = ZCSHA1(input);
  if (result.length) resolve(result);
  else reject(@"SHA1_ERROR", @"Unable to compute SHA-1", nil);
}

RCT_EXPORT_METHOD(aesEncrypt:(NSString *)text key:(NSString *)key iv:(NSString *)iv mode:(NSString *)mode
                  resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  resolve(ZCAesEncrypt(text, key, iv, mode));
}

RCT_EXPORT_METHOD(aesDecrypt:(NSString *)text key:(NSString *)key iv:(NSString *)iv mode:(NSString *)mode
                  resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  resolve(ZCAesDecrypt(text, key, iv, mode));
}

RCT_EXPORT_BLOCKING_SYNCHRONOUS_METHOD(aesEncryptSync:(NSString *)text key:(NSString *)key
                                      iv:(NSString *)iv mode:(NSString *)mode)
{
  return ZCAesEncrypt(text, key, iv, mode);
}

RCT_EXPORT_BLOCKING_SYNCHRONOUS_METHOD(aesDecryptSync:(NSString *)text key:(NSString *)key
                                      iv:(NSString *)iv mode:(NSString *)mode)
{
  return ZCAesDecrypt(text, key, iv, mode);
}

RCT_EXPORT_METHOD(rsaEncrypt:(NSString *)text key:(NSString *)key padding:(NSString *)padding
                  resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  resolve(ZCRsaEncrypt(text, key, padding));
}

RCT_EXPORT_METHOD(rsaDecrypt:(NSString *)text key:(NSString *)key padding:(NSString *)padding
                  resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  resolve(ZCRsaDecrypt(text, key, padding));
}

RCT_EXPORT_BLOCKING_SYNCHRONOUS_METHOD(rsaEncryptSync:(NSString *)text key:(NSString *)key padding:(NSString *)padding)
{
  return ZCRsaEncrypt(text, key, padding);
}

RCT_EXPORT_BLOCKING_SYNCHRONOUS_METHOD(rsaDecryptSync:(NSString *)text key:(NSString *)key padding:(NSString *)padding)
{
  return ZCRsaDecrypt(text, key, padding);
}

@end
