import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';

const source = process.env.ACEX_SOURCE ?? process.argv[2] ?? new URL('../assets/acex.png', import.meta.url);
const target = new URL('../assets/acex.png', import.meta.url);
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function crc32(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

function paeth(left, above, upperLeft) {
  const estimate = left + above - upperLeft;
  const leftDistance = Math.abs(estimate - left);
  const aboveDistance = Math.abs(estimate - above);
  const upperLeftDistance = Math.abs(estimate - upperLeft);
  return leftDistance <= aboveDistance && leftDistance <= upperLeftDistance ? left : aboveDistance <= upperLeftDistance ? above : upperLeft;
}

const input = readFileSync(source);
if (!input.subarray(0, 8).equals(signature)) throw new Error('参考文件不是 PNG。');

let offset = 8;
let header;
let palette;
const idat = [];
while (offset < input.length) {
  const length = input.readUInt32BE(offset);
  const type = input.subarray(offset + 4, offset + 8).toString('ascii');
  const data = input.subarray(offset + 8, offset + 8 + length);
  offset += length + 12;
  if (type === 'IHDR') header = data;
  if (type === 'PLTE') palette = data;
  if (type === 'IDAT') idat.push(data);
}

if (!header || !palette) throw new Error('参考 PNG 缺少 IHDR 或 PLTE。');
const width = header.readUInt32BE(0);
const height = header.readUInt32BE(4);
const bitDepth = header[8];
const colorType = header[9];
const interlace = header[12];
if (width !== 1024 || height !== 1024 || (bitDepth !== 4 && bitDepth !== 8) || colorType !== 3 || interlace !== 0) {
  throw new Error('参考 PNG 必须是 1024²、非隔行的 4-bit 或 8-bit 索引色 PNG。');
}
const colors = new Set(Array.from({ length: palette.length / 3 }, (_, index) => palette.subarray(index * 3, index * 3 + 3).toString('hex')));
if (colors.size !== 3 || !['aaaaaa', 'cccccc', 'eeeeee'].every(color => colors.has(color))) {
  throw new Error('参考 PNG 的调色板必须且只能包含 #AAAAAA、#CCCCCC、#EEEEEE。');
}

const filtered = inflateSync(Buffer.concat(idat));
const pixels = Buffer.alloc(width * height);
const rowBytes = Math.ceil((width * bitDepth) / 8);
let previous = Buffer.alloc(rowBytes);
let readOffset = 0;
for (let y = 0; y < height; y += 1) {
  const filter = filtered[readOffset++];
  const row = Buffer.from(filtered.subarray(readOffset, readOffset + rowBytes));
  readOffset += rowBytes;
  for (let i = 0; i < rowBytes; i += 1) {
    const left = i ? row[i - 1] : 0;
    const above = previous[i];
    const upperLeft = i ? previous[i - 1] : 0;
    if (filter === 1) row[i] = (row[i] + left) & 0xff;
    else if (filter === 2) row[i] = (row[i] + above) & 0xff;
    else if (filter === 3) row[i] = (row[i] + Math.floor((left + above) / 2)) & 0xff;
    else if (filter === 4) row[i] = (row[i] + paeth(left, above, upperLeft)) & 0xff;
    else if (filter !== 0) throw new Error(`不支持的 PNG 滤波器：${filter}`);
  }
  if (bitDepth === 8) {
    row.copy(pixels, y * width);
  } else {
    for (let x = 0; x < width; x += 1) {
      const byte = row[x >> 1];
      pixels[y * width + x] = x & 1 ? byte & 0x0f : byte >> 4;
    }
  }
  previous = row;
}

const unfiltered = Buffer.alloc(height * (width + 1));
for (let y = 0; y < height; y += 1) {
  pixels.copy(unfiltered, y * (width + 1) + 1, y * width, (y + 1) * width);
}
const validIndexes = new Set(Array.from({ length: palette.length / 3 }, (_, index) => index));
const usedIndexes = new Set();
for (let y = 0; y < height; y += 1) {
  for (let x = 0; x < width; x += 1) {
    const pixel = pixels[y * width + x];
    if (!validIndexes.has(pixel)) throw new Error(`像素使用了调色板外索引：${pixel}`);
    usedIndexes.add(pixel);
    if (pixel !== pixels[y * width + (width - 1 - x)] || pixel !== pixels[(height - 1 - y) * width + x]) {
      throw new Error(`图案不满足四象限镜像对称：(${x}, ${y})`);
    }
  }
}
if (usedIndexes.size !== 3) throw new Error('图像必须实际使用三种 ace 颜色。');
const outputHeader = Buffer.from(header);
outputHeader[8] = 8;
const output = Buffer.concat([
  signature,
  chunk('IHDR', outputHeader),
  chunk('PLTE', palette),
  chunk('IDAT', deflateSync(unfiltered, { level: 0 })),
  chunk('IEND', Buffer.alloc(0)),
]);
writeFileSync(target, output);
console.log(`${target.pathname}: ${output.length} B; three palette colors, mirror symmetry, filter None, DEFLATE level 0.`);
