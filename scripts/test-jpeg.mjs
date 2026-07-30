import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

const input = fileURLToPath(new URL('../assets/acex.png', import.meta.url));
const expectedColors = new Set(['aaaaaa', 'cccccc', 'eeeeee']);
const suppliedJpeg = process.env.ACEX_JPEG_INPUT ? resolve(process.cwd(), process.env.ACEX_JPEG_INPUT) : null;
const qualities = process.env.ACEX_JPEG_QUALITIES
  ? [...new Set(process.env.ACEX_JPEG_QUALITIES.split(',').map(value => Number(value.trim())))].sort((left, right) => left - right)
  : Array.from({ length: 100 }, (_, index) => index + 1);

if (!qualities.length || qualities.some(value => !Number.isInteger(value) || value < 1 || value > 100)) {
  throw new Error('ACEX_JPEG_QUALITIES 必须是以逗号分隔的 1–100 整数，例如 90,95,100。');
}

function readReferencePng(path) {
  const input = readFileSync(path);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!input.subarray(0, 8).equals(signature)) throw new Error('参考文件不是 PNG。');

  let offset = 8;
  let header;
  let palette;
  const idat = [];
  while (offset < input.length) {
    if (offset + 12 > input.length) throw new Error('PNG chunk 被截断。');
    const length = input.readUInt32BE(offset);
    const end = offset + 12 + length;
    if (end > input.length) throw new Error('PNG chunk 长度非法。');
    const type = input.subarray(offset + 4, offset + 8).toString('ascii');
    const data = input.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') header = data;
    else if (type === 'PLTE') palette = data;
    else if (type === 'IDAT') idat.push(data);
    offset = end;
  }
  if (!header || !palette || header.length !== 13) throw new Error('参考 PNG 缺少 IHDR 或 PLTE。');

  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);
  const bitDepth = header[8];
  const colorType = header[9];
  if (width !== 1024 || height !== 1024 || colorType !== 3 || ![1, 2, 4, 8].includes(bitDepth) || header[12] !== 0) {
    throw new Error('参考 PNG 必须是 1024²、非隔行的 1/2/4/8-bit 索引色 PNG。');
  }

  const colors = Array.from({ length: palette.length / 3 }, (_, index) => palette.subarray(index * 3, index * 3 + 3));
  if (colors.length !== 3 || new Set(colors.map(color => color.toString('hex'))).size !== 3 || ![...expectedColors].every(color => colors.some(value => value.toString('hex') === color))) {
    throw new Error('参考 PNG 的调色板必须且只能包含 #AAAAAA、#CCCCCC、#EEEEEE。');
  }

  const bytesPerRow = Math.ceil(width * bitDepth / 8);
  const filtered = inflateSync(Buffer.concat(idat));
  if (filtered.length !== height * (bytesPerRow + 1)) throw new Error('PNG 解压后的扫描线长度不正确。');
  const rows = Buffer.alloc(height * bytesPerRow);
  let readOffset = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = filtered[readOffset++];
    const row = rows.subarray(y * bytesPerRow, (y + 1) * bytesPerRow);
    const previous = y ? rows.subarray((y - 1) * bytesPerRow, y * bytesPerRow) : null;
    for (let x = 0; x < bytesPerRow; x += 1) {
      const value = filtered[readOffset++];
      const left = x ? row[x - 1] : 0;
      const above = previous ? previous[x] : 0;
      const upperLeft = x && previous ? previous[x - 1] : 0;
      if (filter === 0) row[x] = value;
      else if (filter === 1) row[x] = (value + left) & 0xff;
      else if (filter === 2) row[x] = (value + above) & 0xff;
      else if (filter === 3) row[x] = (value + Math.floor((left + above) / 2)) & 0xff;
      else if (filter === 4) {
        const estimate = left + above - upperLeft;
        const paeth = Math.abs(estimate - left) <= Math.abs(estimate - above) && Math.abs(estimate - left) <= Math.abs(estimate - upperLeft)
          ? left
          : Math.abs(estimate - above) <= Math.abs(estimate - upperLeft) ? above : upperLeft;
        row[x] = (value + paeth) & 0xff;
      } else throw new Error(`不支持的 PNG 滤波器：${filter}`);
    }
  }

  const rgb = Buffer.alloc(width * height * 3);
  const used = new Set();
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const sampleOffset = x * bitDepth;
      const index = (rows[y * bytesPerRow + Math.floor(sampleOffset / 8)] >> (8 - bitDepth - sampleOffset % 8)) & (2 ** bitDepth - 1);
      const color = colors[index];
      if (!color) throw new Error(`参考 PNG 使用了调色板外索引：${index}`);
      used.add(index);
      color.copy(rgb, (y * width + x) * 3);
    }
  }
  if (used.size !== 3) throw new Error('参考 PNG 没有实际使用全部三种颜色。');
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 3;
      const horizontalMirror = (y * width + width - 1 - x) * 3;
      const verticalMirror = ((height - 1 - y) * width + x) * 3;
      if (!rgb.subarray(offset, offset + 3).equals(rgb.subarray(horizontalMirror, horizontalMirror + 3)) || !rgb.subarray(offset, offset + 3).equals(rgb.subarray(verticalMirror, verticalMirror + 3))) {
        throw new Error(`参考 PNG 不满足镜像对称：(${x}, ${y})`);
      }
    }
  }
  return { width, height, rgb };
}

function inspectJpeg(path) {
  const input = readFileSync(path);
  if (input[0] !== 0xff || input[1] !== 0xd8) throw new Error(`${basename(path)} 不是 JPEG。`);
  for (let offset = 2; offset < input.length;) {
    while (input[offset] === 0xff) offset += 1;
    const marker = input[offset++];
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || marker >= 0xd0 && marker <= 0xd7) continue;
    const length = input.readUInt16BE(offset);
    if (length < 2 || offset + length > input.length) throw new Error(`${basename(path)} 的 marker 长度非法。`);
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      return { precision: input[offset + 2], height: input.readUInt16BE(offset + 3), width: input.readUInt16BE(offset + 5), components: input[offset + 7] };
    }
    offset += length;
  }
  throw new Error(`${basename(path)} 缺少 SOF marker。`);
}

function readBmp(path, width, height) {
  const input = readFileSync(path);
  if (input.subarray(0, 2).toString('ascii') !== 'BM') throw new Error(`${basename(path)} 不是 BMP。`);
  const offset = input.readUInt32LE(10);
  const bmpWidth = input.readInt32LE(18);
  const bmpHeight = input.readInt32LE(22);
  if (bmpWidth !== width || Math.abs(bmpHeight) !== height || input.readUInt16LE(28) !== 24 || input.readUInt32LE(30) !== 0) {
    throw new Error(`${basename(path)} 不是预期的 ${width}²、24-bit 未压缩 BMP。`);
  }
  const stride = Math.ceil(width * 3 / 4) * 4;
  const rgb = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y += 1) {
    const sourceY = bmpHeight < 0 ? y : height - 1 - y;
    for (let x = 0; x < width; x += 1) {
      const from = offset + sourceY * stride + x * 3;
      const to = (y * width + x) * 3;
      rgb[to] = input[from + 2];
      rgb[to + 1] = input[from + 1];
      rgb[to + 2] = input[from];
    }
  }
  return rgb;
}

function compare(expected, actual) {
  let differingPixels = 0;
  let maxChannelError = 0;
  const colors = new Set();
  for (let offset = 0; offset < expected.length; offset += 3) {
    let different = false;
    let color = '';
    for (let channel = 0; channel < 3; channel += 1) {
      const error = Math.abs(expected[offset + channel] - actual[offset + channel]);
      maxChannelError = Math.max(maxChannelError, error);
      different ||= error !== 0;
      color += actual[offset + channel].toString(16).padStart(2, '0');
    }
    if (different) differingPixels += 1;
    colors.add(color);
  }
  return { differingPixels, maxChannelError, decodedColors: colors.size };
}

const reference = readReferencePng(input);
const temporaryDirectory = mkdtempSync(join(tmpdir(), 'acex-jpeg-'));
const results = [];
function verifyCandidate(jpeg, candidate) {
  const bmp = join(temporaryDirectory, `${candidate.replace(/[^a-z0-9_-]/gi, '_')}.bmp`);
  const header = inspectJpeg(jpeg);
  if (header.width !== reference.width || header.height !== reference.height || header.precision !== 8 || ![1, 3].includes(header.components)) {
    throw new Error(`${candidate} JPEG 的编码参数不符合预期：${JSON.stringify(header)}`);
  }
  execFileSync('sips', ['-s', 'format', 'bmp', jpeg, '--out', bmp], { stdio: 'ignore' });
  const comparison = compare(reference.rgb, readBmp(bmp, reference.width, reference.height));
  results.push({ candidate, bytes: readFileSync(jpeg).length, ...comparison });
}
try {
  if (suppliedJpeg) {
    verifyCandidate(suppliedJpeg, basename(suppliedJpeg));
  } else {
    for (const quality of qualities) {
      const jpeg = join(temporaryDirectory, `q${quality}.jpg`);
      execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(quality), input, '--out', jpeg], { stdio: 'ignore' });
      verifyCandidate(jpeg, `q${quality}`);
    }
  }
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true });
}

const acceptable = results.filter(result => result.differingPixels === 0 && result.decodedColors === 3);
const closest = [...results].sort((left, right) => left.differingPixels - right.differingPixels || left.maxChannelError - right.maxChannelError || left.bytes - right.bytes)[0];
console.table(results);
if (suppliedJpeg) {
  if (acceptable.length === 1) console.log(`${closest.candidate} 通过严格 JPG 验收：逐像素一致且仅有三种颜色。`);
  else {
    console.error(`${closest.candidate} 未通过严格 JPG 验收。`);
    process.exitCode = 1;
  }
} else if (acceptable.length) {
  console.error(`发现 ${acceptable.length} 个可保留 JPEG 候选；请审阅后将最小者加入 assets/。`);
  process.exitCode = 1;
} else {
  console.log(`所有 ${results.length} 个 JPEG 候选均被拒绝：最接近的是 ${closest.candidate}，${closest.bytes} B，${closest.differingPixels} 个像素不同，最大通道误差 ${closest.maxChannelError}，解码后有 ${closest.decodedColors} 种颜色。`);
}
