// Run from zchord-mobile using macOS Command Line Tools:
// clang -fobjc-arc -framework Foundation -framework Security -Iios/ZChordMobile ios/ZChordMobile/ZCCrypto.m scripts/iosCrypto.test.m -o "$TMPDIR/zc-crypto-test" && "$TMPDIR/zc-crypto-test"
#import "ZCCrypto.h"
#include <assert.h>

int main(void)
{
  @autoreleasepool {
    // Independent Java JCE vectors. The 16-byte UTF-8 payload checks full-block
    // padding, and the short IV checks the Android bridge's zero extension.
    NSString *plain = @"知弦音乐🎶";
    NSString *input = @"55+l5bym6Z+z5LmQ8J+Otg==";
    NSString *key = @"MDEyMzQ1Njc4OWFiY2RlZg==";
    NSString *iv = @"ZXhhbXBsZQ==";
    NSString *ecb = @"/BrIuOl0NcfUyqa21bCeojdyIuBhqSTFkc2cJ+oWPtQ=";
    NSString *cbc = @"OKwLNbwnn7KwVvNlECpPs8wILlFI2L3jk8LwZpqkEa4=";
    assert([ZCDecodeBase64(@"55+l5bym\n6Z+z5LmQ8J+Otg") isEqualToData:[plain dataUsingEncoding:NSUTF8StringEncoding]]);
    assert(ZCDecodeBase64(@"!") == nil);
    assert([ZCAesEncrypt(input, key, @"", @"AES") isEqualToString:ecb]);
    assert([ZCAesDecrypt(ecb, key, @"", @"AES") isEqualToString:plain]);
    assert([ZCAesEncrypt(input, key, iv, @"AES/CBC/PKCS7Padding") isEqualToString:cbc]);
    assert([ZCAesDecrypt(cbc, key, iv, @"AES/CBC/PKCS7Padding") isEqualToString:plain]);
    assert([ZCSHA1(plain) isEqualToString:@"4a4e84dad2feb94e8d6b482ebc402aa4bd8346f0"]);
    assert([ZCMD5(plain) isEqualToString:@"16db03d6b143ad9697bcd7cb03431012"]);
    assert(!ZCAesEncrypt(input, @"bad", @"", @"AES").length);

    NSDictionary *pair = ZCGenerateRSAKeyPair();
    assert([pair[@"publicKey"] hasSuffix:@"\n"] && [pair[@"privateKey"] hasSuffix:@"\n"]);
    NSString *oaep = @"RSA/ECB/OAEPWithSHA1AndMGF1Padding";
    NSString *cipher = ZCRsaEncrypt(input, pair[@"publicKey"], oaep);
    assert(cipher.length == 344);
    assert([ZCRsaDecrypt(cipher, pair[@"privateKey"], oaep) isEqualToString:plain]);
    assert(!ZCRsaDecrypt(cipher, @"MII=", oaep).length);

    NSString *raw = @"RSA/ECB/NoPadding";
    NSString *prefix = [@"" stringByPaddingToLength:240 withString:@"." startingAtIndex:0];
    NSString *padded = [prefix stringByAppendingString:plain];
    NSString *base64 = [[padded dataUsingEncoding:NSUTF8StringEncoding] base64EncodedStringWithOptions:0];
    NSString *block = ZCRsaEncrypt(base64, pair[@"publicKey"], raw);
    assert([ZCRsaDecrypt(block, pair[@"privateKey"], raw) isEqualToString:padded]);
    assert(ZCRsaEncrypt(input, pair[@"publicKey"], raw).length == 344);
    puts("iOS crypto checks passed");
  }
  return 0;
}
