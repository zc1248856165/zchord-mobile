#import "ZCCrypto.h"
#import <CommonCrypto/CommonCrypto.h>
#import <Security/Security.h>

NSData *ZCDecodeBase64(NSString *string)
{
  if (![string isKindOfClass:NSString.class]) return nil;
  // Android accepts both wrapped PEM bodies and Base64 without trailing padding.
  if ([string rangeOfCharacterFromSet:NSCharacterSet.whitespaceAndNewlineCharacterSet].location != NSNotFound) {
    string = [[string componentsSeparatedByCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet]
              componentsJoinedByString:@""];
  }
  switch (string.length % 4) {
    case 1: return nil;
    case 2: string = [string stringByAppendingString:@"=="]; break;
    case 3: string = [string stringByAppendingString:@"="]; break;
  }
  return [[NSData alloc] initWithBase64EncodedString:string options:0];
}

static NSString *formatResult(NSData *data, BOOL encrypt)
{
  if (!data) return @"";
  if (encrypt) return [data base64EncodedStringWithOptions:0];
  return [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding] ?: @"";
}

static NSString *aes(CCOperation operation, NSString *text, NSString *key, NSString *iv, NSString *mode)
{
  NSData *input = ZCDecodeBase64(text);
  NSData *secret = ZCDecodeBase64(key);
  if (!input || (secret.length != kCCKeySizeAES128 && secret.length != kCCKeySizeAES192 &&
                 secret.length != kCCKeySizeAES256)) return @"";

  uint8_t vector[kCCBlockSizeAES128] = {0};
  CCOptions options = kCCOptionPKCS7Padding;
  if ([mode isEqualToString:@"AES"]) {
    // The Android JCE alias "AES" uses ECB with padding, despite the JS enum's name.
    options |= kCCOptionECBMode;
  } else if ([mode isEqualToString:@"AES/CBC/PKCS7Padding"]) {
    NSData *ivData = ZCDecodeBase64(iv);
    if (!ivData.length) return @"";
    [ivData getBytes:vector length:MIN(sizeof(vector), ivData.length)];
  } else {
    return @"";
  }

  NSMutableData *output = [NSMutableData dataWithLength:input.length + kCCBlockSizeAES128];
  size_t count = 0;
  CCCryptorStatus status = CCCrypt(operation, kCCAlgorithmAES, options, secret.bytes, secret.length, vector,
                                   input.bytes, input.length, output.mutableBytes, output.length, &count);
  if (status != kCCSuccess) return @"";
  output.length = count;
  return formatResult(output, operation == kCCEncrypt);
}

NSString *ZCAesEncrypt(NSString *text, NSString *key, NSString *iv, NSString *mode)
{
  return aes(kCCEncrypt, text, key, iv, mode);
}

NSString *ZCAesDecrypt(NSString *text, NSString *key, NSString *iv, NSString *mode)
{
  return aes(kCCDecrypt, text, key, iv, mode);
}

// Security exports PKCS#1. The Android sync protocol transmits X.509 SubjectPublicKeyInfo
// and PKCS#8 PrivateKeyInfo. Both include the rsaEncryption AlgorithmIdentifier below.
static const uint8_t rsaAlgorithm[] = {
  0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00
};
static const uint8_t rsaVersion[] = {0x02, 0x01, 0x00};

static NSData *wrapDER(uint8_t tag, NSData *body)
{
  NSUInteger length = body.length;
  if (length > UINT16_MAX) return nil;
  uint8_t header[] = {tag, (uint8_t)length, 0, 0};
  NSUInteger headerSize = 2;
  if (length >= 128) {
    header[1] = length > 255 ? 0x82 : 0x81;
    if (length > 255) header[headerSize++] = (uint8_t)(length >> 8);
    header[headerSize++] = (uint8_t)length;
  }
  NSMutableData *result = [NSMutableData dataWithBytes:header length:headerSize];
  [result appendData:body];
  return result;
}

// Read one DER value that must extend exactly to the end of the buffer.
static NSData *unwrapDER(NSData *der, NSUInteger start, uint8_t tag)
{
  if (start > der.length || der.length - start < 2) return nil;
  const uint8_t *bytes = der.bytes;
  if (bytes[start++] != tag) return nil;
  NSUInteger length = bytes[start++];
  if (length >= 128) {
    NSUInteger count = length & 0x7f;
    if (count == 0 || count > 2 || count > der.length - start) return nil;
    length = 0;
    for (NSUInteger i = 0; i < count; ++i) length = (length << 8) | bytes[start++];
  }
  if (length != der.length - start) return nil;
  return [der subdataWithRange:NSMakeRange(start, length)];
}

static NSData *privateKeyData(NSData *pkcs8)
{
  NSData *body = unwrapDER(pkcs8, 0, 0x30);
  NSUInteger prefixLength = sizeof(rsaVersion) + sizeof(rsaAlgorithm);
  if (body.length < prefixLength) return nil;
  const uint8_t *bytes = body.bytes;
  if (memcmp(bytes, rsaVersion, sizeof(rsaVersion)) ||
      memcmp(bytes + sizeof(rsaVersion), rsaAlgorithm, sizeof(rsaAlgorithm))) return nil;
  return unwrapDER(body, prefixLength, 0x04);
}

static NSString *encodeKey(SecKeyRef key, BOOL isPrivate)
{
  NSData *raw = CFBridgingRelease(SecKeyCopyExternalRepresentation(key, NULL));
  if (!raw.length) return nil;
  NSMutableData *body = [NSMutableData data];
  if (isPrivate) [body appendBytes:rsaVersion length:sizeof(rsaVersion)];
  [body appendBytes:rsaAlgorithm length:sizeof(rsaAlgorithm)];
  // The publicly shared BIT STRING begins with a zero unused-bit count.
  NSMutableData *payload = [NSMutableData dataWithLength:isPrivate ? 0 : 1];
  [payload appendData:raw];
  NSData *value = wrapDER(isPrivate ? 0x04 : 0x03, payload);
  if (!value) return nil;
  [body appendData:value];
  NSString *encoded = [wrapDER(0x30, body) base64EncodedStringWithOptions:
                       NSDataBase64Encoding76CharacterLineLength | NSDataBase64EncodingEndLineWithLineFeed];
  // crypto.ts adds the PEM footer directly after this string.
  return [encoded stringByAppendingString:@"\n"];
}

NSDictionary<NSString *, NSString *> *ZCGenerateRSAKeyPair(void)
{
  NSDictionary *attributes = @{
    (__bridge id)kSecAttrKeyType: (__bridge id)kSecAttrKeyTypeRSA,
    (__bridge id)kSecAttrKeySizeInBits: @2048,
#if TARGET_OS_OSX
    // Use the iOS Security backend for command-line interoperability tests.
    (__bridge id)kSecUseDataProtectionKeychain: @YES,
#endif
  };
  SecKeyRef privateKey = SecKeyCreateRandomKey((__bridge CFDictionaryRef)attributes, NULL);
  if (!privateKey) return nil;
  SecKeyRef publicKey = SecKeyCopyPublicKey(privateKey);
  NSString *publicBody = publicKey ? encodeKey(publicKey, NO) : nil;
  NSString *privateBody = encodeKey(privateKey, YES);
  if (publicKey) CFRelease(publicKey);
  CFRelease(privateKey);
  if (!publicBody || !privateBody) return nil;
  return @{@"publicKey": publicBody, @"privateKey": privateBody};
}

static NSString *rsa(BOOL encrypt, NSString *text, NSString *key, NSString *padding)
{
  SecKeyAlgorithm algorithm;
  if ([padding isEqualToString:@"RSA/ECB/OAEPWithSHA1AndMGF1Padding"]) {
    algorithm = kSecKeyAlgorithmRSAEncryptionOAEPSHA1;
  } else if ([padding isEqualToString:@"RSA/ECB/NoPadding"]) {
    algorithm = kSecKeyAlgorithmRSAEncryptionRaw;
  } else {
    return @"";
  }
  NSData *input = ZCDecodeBase64(text);
  NSData *keyData = ZCDecodeBase64(key);
  // SecKey accepts an X.509 public key directly, but expects a PKCS#1 private key.
  if (!encrypt) keyData = privateKeyData(keyData);
  if (!keyData.length || !input) return @"";
  NSDictionary *attributes = @{
    (__bridge id)kSecAttrKeyType: (__bridge id)kSecAttrKeyTypeRSA,
    (__bridge id)kSecAttrKeyClass: (__bridge id)(encrypt ? kSecAttrKeyClassPublic : kSecAttrKeyClassPrivate),
  };
  SecKeyRef rsaKey = SecKeyCreateWithData((__bridge CFDataRef)keyData, (__bridge CFDictionaryRef)attributes, NULL);
  if (!rsaKey) return @"";
  CFDataRef result = encrypt
      ? SecKeyCreateEncryptedData(rsaKey, algorithm, (__bridge CFDataRef)input, NULL)
      : SecKeyCreateDecryptedData(rsaKey, algorithm, (__bridge CFDataRef)input, NULL);
  CFRelease(rsaKey);
  return formatResult(CFBridgingRelease(result), encrypt);
}

NSString *ZCRsaEncrypt(NSString *text, NSString *key, NSString *padding)
{
  return rsa(YES, text, key, padding);
}

NSString *ZCRsaDecrypt(NSString *text, NSString *key, NSString *padding)
{
  return rsa(NO, text, key, padding);
}

static NSString *hexDigest(const unsigned char *bytes, size_t length)
{
  NSMutableString *result = [NSMutableString stringWithCapacity:length * 2];
  for (size_t i = 0; i < length; ++i) [result appendFormat:@"%02x", bytes[i]];
  return result;
}

NSString *ZCSHA1(NSString *input)
{
  NSData *data = [input dataUsingEncoding:NSUTF8StringEncoding];
  if (!data || data.length > UINT32_MAX) return @"";
  unsigned char digest[CC_SHA1_DIGEST_LENGTH];
  CC_SHA1(data.bytes, (CC_LONG)data.length, digest);
  return hexDigest(digest, sizeof(digest));
}

NSString *ZCMD5(NSString *input)
{
  NSData *data = [input dataUsingEncoding:NSUTF8StringEncoding];
  if (!data || data.length > UINT32_MAX) return @"";
  unsigned char digest[CC_MD5_DIGEST_LENGTH];
  // Required by the existing user script protocol for request checksums.
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
  CC_MD5(data.bytes, (CC_LONG)data.length, digest);
#pragma clang diagnostic pop
  return hexDigest(digest, sizeof(digest));
}
