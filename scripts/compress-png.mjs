import { readFileSync, writeFileSync } from 'node:fs';
import { constants, deflateSync, inflateSync } from 'node:zlib';

const source = '/Users/xhugoliu/Pictures/xhugoliu.png';
const target = new URL('../assets/acex.png', import.meta.url);
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
const crc32 = buffer => {
  let value = 0xffffffff;
  for (const byte of buffer) value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
};
const paeth = (left, above, upperLeft) => {
  const estimate = left + above - upperLeft;
  const distances = [Math.abs(estimate - left), Math.abs(estimate - above), Math.abs(estimate - upperLeft)];
  return distances[0] <= distances[1] && distances[0] <= distances[2] ? left : distances[1] <= distances[2] ? above : upperLeft;
};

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
  else if (type === 'PLTE') palette = data;
  else if (type === 'IDAT') idat.push(data);
}
if (!header || !palette) throw new Error('参考 PNG 缺少 IHDR 或 PLTE。');
const width = header.readUInt32BE(0);
const height = header.readUInt32BE(4);
if (width !== 1024 || height !== 1024 || header[8] !== 8 || header[9] !== 3 || header[12] !== 0) throw new Error('参考图必须为 1024²、非隔行的 8-bit 索引色 PNG。');
const colors = new Set(Array.from({ length: palette.length / 3 }, (_, index) => palette.subarray(index * 3, index * 3 + 3).toString('hex')));
if (colors.size !== 3 || !['aaaaaa', 'cccccc', 'eeeeee'].every(color => colors.has(color))) throw new Error('调色板必须且只能包含 ace 三色。');

const filtered = inflateSync(Buffer.concat(idat));
const pixels = Buffer.alloc(width * height);
let previous = Buffer.alloc(width);
let readOffset = 0;
for (let y = 0; y < height; y += 1) {
  const filter = filtered[readOffset++];
  const row = Buffer.from(filtered.subarray(readOffset, readOffset + width));
  readOffset += width;
  for (let x = 0; x < width; x += 1) {
    const left = x ? row[x - 1] : 0;
    const above = previous[x];
    const upperLeft = x ? previous[x - 1] : 0;
    if (filter === 1) row[x] = (row[x] + left) & 0xff;
    else if (filter === 2) row[x] = (row[x] + above) & 0xff;
    else if (filter === 3) row[x] = (row[x] + Math.floor((left + above) / 2)) & 0xff;
    else if (filter === 4) row[x] = (row[x] + paeth(left, above, upperLeft)) & 0xff;
    else if (filter !== 0) throw new Error(`不支持的 PNG 滤波器：${filter}`);
  }
  row.copy(pixels, y * width);
  previous = row;
}
const usedIndexes = new Set();
for (let y = 0; y < height; y += 1) {
  for (let x = 0; x < width; x += 1) {
    const pixel = pixels[y * width + x];
    if (pixel >= palette.length / 3) throw new Error(`像素使用了调色板外索引：${pixel}`);
    usedIndexes.add(pixel);
    if (pixel !== pixels[y * width + width - 1 - x] || pixel !== pixels[(height - 1 - y) * width + x]) {
      throw new Error(`图案不满足四象限镜像对称：(${x}, ${y})`);
    }
  }
}
if (usedIndexes.size !== 3) throw new Error('图像必须实际使用三种 ace 颜色。');

function filterRow(row, above, filter) {
  const encoded = Buffer.alloc(width);
  let score = 0;
  for (let x = 0; x < width; x += 1) {
    const left = x ? row[x - 1] : 0;
    const up = above[x];
    const upperLeft = x ? above[x - 1] : 0;
    const predictor = filter === 1 ? left : filter === 2 ? up : filter === 3 ? Math.floor((left + up) / 2) : filter === 4 ? paeth(left, up, upperLeft) : 0;
    const value = (row[x] - predictor) & 0xff;
    encoded[x] = value;
    score += value < 128 ? value : 256 - value;
  }
  return { filter, encoded, score };
}

function scanlines(mode) {
  const output = Buffer.alloc(height * (width + 1));
  const histogram = [0, 0, 0, 0, 0];
  let above = Buffer.alloc(width);
  for (let y = 0; y < height; y += 1) {
    const row = pixels.subarray(y * width, (y + 1) * width);
    const options = mode === 'adaptive' ? [0, 1, 2, 3, 4].map(filter => filterRow(row, above, filter)) : [filterRow(row, above, mode)];
    const best = options.reduce((bestSoFar, option) => option.score < bestSoFar.score ? option : bestSoFar);
    const start = y * (width + 1);
    output[start] = best.filter;
    best.encoded.copy(output, start + 1);
    histogram[best.filter] += 1;
    above = row;
  }
  return { output, histogram };
}

const modes = [0, 1, 2, 3, 4, 'adaptive'];
const strategies = [
  ['default', constants.Z_DEFAULT_STRATEGY],
  ['filtered', constants.Z_FILTERED],
  ['rle', constants.Z_RLE],
];
const results = [];
for (const mode of modes) {
  const data = scanlines(mode);
  for (const level of [6, 9]) {
    for (const [strategyName, strategy] of strategies) {
      const compressed = deflateSync(data.output, { level, strategy, memLevel: 9, windowBits: 15 });
      results.push({ mode, level, strategyName, compressed, histogram: data.histogram });
    }
  }
}
results.sort((left, right) => left.compressed.length - right.compressed.length);
const best = results[0];
const output = Buffer.concat([signature, chunk('IHDR', header), chunk('PLTE', palette), chunk('IDAT', best.compressed), chunk('IEND', Buffer.alloc(0))]);
writeFileSync(target, output);
console.table(results.map(candidate => ({ filter: candidate.mode, level: candidate.level, strategy: candidate.strategyName, idatBytes: candidate.compressed.length })));
console.log(`Best: filter=${best.mode}, level=${best.level}, strategy=${best.strategyName}, filters=${best.histogram.join('/')}, three colors and mirror symmetry verified, file=${output.length} B.`);
