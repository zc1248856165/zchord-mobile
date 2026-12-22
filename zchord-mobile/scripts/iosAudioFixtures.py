"""Generate short, silent test tracks without the optional system audio encoders."""
import struct
import sys
import wave
from pathlib import Path

output = Path(sys.argv[1])
with wave.open(str(output / 'test.wav'), 'wb') as track:
    track.setparams((1, 2, 44100, 0, 'NONE', 'not compressed'))
    track.writeframes(bytes(44100 * 2 * 3))


def crc(data, width, poly):
    value = 0
    for byte in data:
        value ^= byte << (width - 8)
        for _ in range(8):
            high = value & (1 << (width - 1))
            value = ((value << 1) & ((1 << width) - 1)) ^ (poly if high else 0)
    return value.to_bytes(width // 8, 'big')


# FLAC stream info and 32 constant-value frames at 44.1 kHz, mono, 16-bit.
count, block = 32, 4096
info = (struct.pack('>HH', block, block) + bytes(6) +
        struct.pack('>Q', 44100 << 44 | 15 << 36 | count * block) + bytes(16))
stream = b'fLaC' + bytes([128, 0, 0, len(info)]) + info
for i in range(count):
    frame = bytes([255, 248, 0xc9, 8, i])
    frame += crc(frame, 8, 0x07) + bytes(3)
    stream += frame + crc(frame, 16, 0x8005)
(output / 'test.flac').write_bytes(stream)


def i32(*items):
    return struct.pack(f'>{len(items)}I', *items)


def atom(name, data):
    return i32(len(data) + 8) + name.encode() + data


def full(name, data, flags=0):
    return atom(name, i32(flags) + data)


# One M4A chunk containing 110 silent stereo AAC frames.
ftyp = atom('ftyp', b'M4A ' + i32(0) + b'M4A isommp42')
count = 110
aac = bytes.fromhex('211004608c1c')
mdat = atom('mdat', aac * count)
matrix = i32(65536, 0, 0, 0, 65536, 0, 0, 0, 0x40000000)
duration, scale = count * 1024, 44100
mvhd = full('mvhd', i32(0, 0, scale, duration, 65536, 1 << 24, 0, 0) + matrix + bytes(24) + i32(2))
tkhd = full('tkhd', i32(0, 0, 1, 0, duration, 0, 0, 0, 1 << 24) + matrix + i32(0, 0), 7)
mdhd = full('mdhd', i32(0, 0, scale, duration, 0x55c40000))
hdlr = full('hdlr', i32(0) + b'soun' + bytes(12) + b'Audio\0')
smhd = full('smhd', i32(0))
dinf = atom('dinf', full('dref', i32(1) + full('url ', b'', 1)))
esds = full('esds', bytes.fromhex('031900010004114015000000000100000001000005021210060102'))
mp4a = atom('mp4a', bytes(6) + bytes([0, 1]) + bytes(8) + i32(0x00020010, 0, scale << 16) + esds)
stsd = full('stsd', i32(1) + mp4a)
stts = full('stts', i32(1, count, 1024))
stsc = full('stsc', i32(1, 1, count, 1))
stsz = full('stsz', i32(len(aac), count))
stco = full('stco', i32(1, len(ftyp) + 8))
stbl = atom('stbl', stsd + stts + stsc + stsz + stco)
minf = atom('minf', smhd + dinf + stbl)
mdia = atom('mdia', mdhd + hdlr + minf)
moov = atom('moov', mvhd + atom('trak', tkhd + mdia))
(output / 'test.m4a').write_bytes(ftyp + mdat + moov)
