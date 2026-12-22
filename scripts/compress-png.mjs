import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { constants, deflateSync, inflateSync } from 'node:zlib';

const source = process.env.ACEX_SOURCE ?? process.argv[2] ?? new URL('../assets/acex.png', import.meta.url);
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
const bitDepth = header[8];
if (width !== 1024 || height !== 1024 || (bitDepth !== 4 && bitDepth !== 8) || header[9] !== 3 || header[12] !== 0) {
  throw new Error('参考图必须为 1024²、非隔行的 4-bit 或 8-bit 索引色 PNG。');
}
const colors = new Set(Array.from({ length: palette.length / 3 }, (_, index) => palette.subarray(index * 3, index * 3 + 3).toString('hex')));
if (colors.size !== 3 || !['aaaaaa', 'cccccc', 'eeeeee'].every(color => colors.has(color))) throw new Error('调色板必须且只能包含 ace 三色。');
const sourceIndexToColor = Array.from({ length: palette.length / 3 }, (_, index) => palette.subarray(index * 3, index * 3 + 3).toString('hex'));
const aceColors = ['aaaaaa', 'cccccc', 'eeeeee'];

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

function packRows(bitDepth, sampleAt) {
  const pixelsPerByte = 8 / bitDepth;
  return Array.from({ length: height }, (_, y) => {
    const packed = Buffer.alloc(Math.ceil(width / pixelsPerByte));
    for (let x = 0; x < width; x += 1) {
      const sample = sampleAt(pixels[y * width + x]);
      if (sample >= 2 ** bitDepth) throw new Error(`${bitDepth}-bit 编码无法表示样本：${sample}`);
      packed[Math.floor(x / pixelsPerByte)] |= sample << (8 - bitDepth - (x % pixelsPerByte) * bitDepth);
    }
    return packed;
  });
}
function permutations(values) {
  if (values.length < 2) return [values];
  return values.flatMap((value, index) => permutations([...values.slice(0, index), ...values.slice(index + 1)]).map(rest => [value, ...rest]));
}
function paletteBuffer(order) {
  return Buffer.from(order.flatMap(color => [parseInt(color.slice(0, 2), 16), parseInt(color.slice(2, 4), 16), parseInt(color.slice(4, 6), 16)]));
}
// 所有候选均使用 None 滤波（类型 0）：实测中 Sub/Up/Average/Paeth 以及逐行自适应在该图案下都明显更大，
// 因为索引字节本身分布集中、长游程多，未滤波的字节流对 DEFLATE 最友好。
function noneStream(rows) {
  const stride = rows[0].length;
  const output = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y += 1) {
    const start = y * (stride + 1);
    output[start] = 0;
    rows[y].copy(output, start + 1);
  }
  return output;
}

const configurations = [];
for (const order of permutations(aceColors)) {
  const remap = new Map(order.map((color, index) => [color, index]));
  for (const bitDepth of [2, 4, 8]) {
    configurations.push({
      family: `indexed ${bitDepth}-bit`,
      paletteOrder: order.join('/'),
      colorType: 3,
      bitDepth,
      palette: paletteBuffer(order),
      stream: noneStream(packRows(bitDepth, sourceIndex => remap.get(sourceIndexToColor[sourceIndex]))),
    });
  }
}
const graySamples = new Map([['aaaaaa', 10], ['cccccc', 12], ['eeeeee', 14]]);
configurations.push({
  family: 'grayscale 4-bit',
  paletteOrder: 'none',
  colorType: 0,
  bitDepth: 4,
  palette: null,
  stream: noneStream(packRows(4, sourceIndex => graySamples.get(sourceIndexToColor[sourceIndex]))),
});

// 定位可用的 zopfli：环境变量 > PATH > ~/.local/bin。zopfli 的 --zlib 输出即 PNG IDAT 所需的 zlib 流。
function resolveZopfli() {
  const candidates = [process.env.ZOPFLI, 'zopfli', `${process.env.HOME}/.local/bin/zopfli`];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      execSync(`command -v ${JSON.stringify(candidate).slice(1, -1)}`, { stdio: 'ignore' });
      return candidate;
    } catch {
      try { execSync(`${candidate} -h`, { stdio: 'ignore' }); return candidate; } catch { /* try next */ }
    }
  }
  return null;
}
const zopfli = resolveZopfli();
const coarseIterations = Number(process.env.ZOPFLI_COARSE || 15);
const refineIterations = Number(process.env.ZOPFLI_REFINE || 500);
const zopfliTemp = new URL('file:///tmp/acex-zopfli-stream.bin');
function zopfliZlib(stream, iterations) {
  writeFileSync(zopfliTemp, stream);
  return execSync(`${zopfli} --zlib -c --i${iterations} ${zopfliTemp.pathname}`, { maxBuffer: 1 << 26 });
}

// 1) 用 zlib level 9 对所有候选快速排序（zlib 与 zopfli 在本图上的深度/调色板排序一致）。
for (const configuration of configurations) {
  configuration.ranking = deflateSync(configuration.stream, { level: 9, memLevel: 9, windowBits: 15 }).length;
}
// 2) 若有 zopfli，对排名前若干个候选用低迭代精筛，再对最优者做高迭代定稿；否则回退到 zlib 最优。
let best;
if (zopfli) {
  const shortlist = [...configurations].sort((left, right) => left.ranking - right.ranking).slice(0, 6);
  for (const configuration of shortlist) {
    configuration.compressed = zopfliZlib(configuration.stream, coarseIterations);
  }
  const coarseBest = shortlist.reduce((bestSoFar, configuration) => configuration.compressed.length < bestSoFar.compressed.length ? configuration : bestSoFar);
  coarseBest.compressed = zopfliZlib(coarseBest.stream, refineIterations);
  best = coarseBest;
} else {
  for (const configuration of configurations) configuration.compressed = deflateSync(configuration.stream, { level: 9, memLevel: 9, windowBits: 15 });
  best = configurations.reduce((bestSoFar, configuration) => configuration.compressed.length < bestSoFar.compressed.length ? configuration : bestSoFar);
}

const outputHeader = Buffer.from(header);
outputHeader[8] = best.bitDepth;
outputHeader[9] = best.colorType;
const output = Buffer.concat([signature, chunk('IHDR', outputHeader), ...(best.palette ? [chunk('PLTE', best.palette)] : []), chunk('IDAT', best.compressed), chunk('IEND', Buffer.alloc(0))]);
writeFileSync(target, output);
console.table(['indexed 2-bit', 'indexed 4-bit', 'indexed 8-bit', 'grayscale 4-bit'].map(family => {
  const candidate = configurations.filter(item => item.family === family).sort((left, right) => left.ranking - right.ranking)[0];
  return { family, paletteOrder: candidate.paletteOrder, bitDepth: candidate.bitDepth, zlibRanking: candidate.ranking };
}));
const encoder = zopfli ? `zopfli --i${refineIterations}（粗筛 --i${coarseIterations}）` : 'node:zlib level 9（未找到 zopfli，回退）';
console.log(`Best: ${best.family}, palette=${best.paletteOrder}, filter=None, IDAT=${best.compressed.length} B, encoder=${encoder}, three colors and mirror symmetry verified, file=${output.length} B.`);
