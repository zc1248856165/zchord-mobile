#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

// Shared by the React Native bridge and the isolated music source script context.
// Binary parameters and ciphertext use Base64. Decryption returns UTF-8 text.
FOUNDATION_EXPORT NSData * _Nullable ZCDecodeBase64(NSString *string);
FOUNDATION_EXPORT NSString *ZCAesEncrypt(NSString *text, NSString *key, NSString *iv, NSString *mode);
FOUNDATION_EXPORT NSString *ZCAesDecrypt(NSString *text, NSString *key, NSString *iv, NSString *mode);
FOUNDATION_EXPORT NSString *ZCRsaEncrypt(NSString *text, NSString *key, NSString *padding);
FOUNDATION_EXPORT NSString *ZCRsaDecrypt(NSString *text, NSString *key, NSString *padding);
FOUNDATION_EXPORT NSDictionary<NSString *, NSString *> * _Nullable ZCGenerateRSAKeyPair(void);
FOUNDATION_EXPORT NSString *ZCSHA1(NSString *input);
FOUNDATION_EXPORT NSString *ZCMD5(NSString *input);

NS_ASSUME_NONNULL_END
