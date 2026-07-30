import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

const inputPath = fileURLToPath(new URL('../assets/acex.png', import.meta.url));
const outputPath = fileURLToPath(new URL('../assets/acex.webp', import.meta.url));

function readReferencePng(path) {
  const input = readFileSync(path);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!input.subarray(0, 8).equals(signature)) throw new Error('输入不是 PNG。');
  let offset = 8;
  let header;
  let palette;
  const idat = [];
  while (offset < input.length) {
    const length = input.readUInt32BE(offset);
    const end = offset + length + 12;
    if (end > input.length) throw new Error('PNG chunk 被截断。');
    const type = input.subarray(offset + 4, offset + 8).toString('ascii');
    const data = input.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') header = data;
    else if (type === 'PLTE') palette = data;
    else if (type === 'IDAT') idat.push(data);
    offset = end;
  }
  if (!header || !palette || header.length !== 13) throw new Error('PNG 缺少 IHDR 或 PLTE。');
  const width = header.readUInt32BE(0);
  const height = header.readUInt32BE(4);
  if (width !== 1024 || height !== 1024 || header[8] !== 4 || header[9] !== 3 || header[12] !== 0) {
    throw new Error('输入必须是 1024²、非隔行的 4-bit 索引色 PNG。');
  }
  const colors = Array.from({ length: palette.length / 3 }, (_, index) => palette.subarray(index * 3, index * 3 + 3));
  if (colors.length !== 3 || !['aaaaaa', 'cccccc', 'eeeeee'].every(color => colors.some(value => value.toString('hex') === color))) {
    throw new Error('输入调色板必须包含且仅包含 ace 三种灰阶。');
  }
  const stride = width / 2;
  const raw = inflateSync(Buffer.concat(idat));
  if (raw.length !== height * (stride + 1)) throw new Error('PNG 解压扫描线长度不正确。');
  const rgb = Buffer.alloc(width * height * 3);
  const used = new Set();
  for (let y = 0; y < height; y += 1) {
    if (raw[y * (stride + 1)] !== 0) throw new Error('输入 PNG 必须使用 None 滤波器。');
    for (let x = 0; x < width; x += 1) {
      const packed = raw[y * (stride + 1) + 1 + Math.floor(x / 2)];
      const index = x % 2 ? packed & 0x0f : packed >> 4;
      const color = colors[index];
      if (!color) throw new Error(`输入 PNG 使用了调色板外索引：${index}`);
      color.copy(rgb, (y * width + x) * 3);
      used.add(index);
    }
  }
  if (used.size !== 3) throw new Error('输入 PNG 必须实际使用三种颜色。');
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 3;
      const horizontalMirror = (y * width + width - 1 - x) * 3;
      const verticalMirror = ((height - 1 - y) * width + x) * 3;
      if (!rgb.subarray(offset, offset + 3).equals(rgb.subarray(horizontalMirror, horizontalMirror + 3)) || !rgb.subarray(offset, offset + 3).equals(rgb.subarray(verticalMirror, verticalMirror + 3))) {
        throw new Error(`输入 PNG 不满足镜像对称：(${x}, ${y})`);
      }
    }
  }
  return { width, height, rgb };
}

function readBmp(path, width, height) {
  const input = readFileSync(path);
  if (input.subarray(0, 2).toString('ascii') !== 'BM') throw new Error('dwebp 输出不是 BMP。');
  const offset = input.readUInt32LE(10);
  const bmpWidth = input.readInt32LE(18);
  const bmpHeight = input.readInt32LE(22);
  if (bmpWidth !== width || Math.abs(bmpHeight) !== height || input.readUInt16LE(28) !== 24 || input.readUInt32LE(30) !== 0) {
    throw new Error('dwebp 输出不是预期的 24-bit 未压缩 BMP。');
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

function verify(decoded, reference) {
  let differingPixels = 0;
  const colors = new Set();
  for (let offset = 0; offset < reference.rgb.length; offset += 3) {
    const color = decoded.subarray(offset, offset + 3).toString('hex');
    colors.add(color);
    if (!decoded.subarray(offset, offset + 3).equals(reference.rgb.subarray(offset, offset + 3))) differingPixels += 1;
  }
  return { differingPixels, decodedColors: colors.size };
}

function writePgm(path, reference) {
  const grayscale = Buffer.alloc(reference.width * reference.height);
  for (let pixel = 0; pixel < grayscale.length; pixel += 1) {
    const offset = pixel * 3;
    if (reference.rgb[offset] !== reference.rgb[offset + 1] || reference.rgb[offset + 1] !== reference.rgb[offset + 2]) {
      throw new Error('不能将非灰阶参考图编码为 PGM。');
    }
    grayscale[pixel] = reference.rgb[offset];
  }
  writeFileSync(path, Buffer.concat([Buffer.from(`P5\n${reference.width} ${reference.height}\n255\n`), grayscale]));
}

const reference = readReferencePng(inputPath);
const temporaryDirectory = mkdtempSync(join(tmpdir(), 'acex-webp-'));
const pgmPath = join(temporaryDirectory, 'input.pgm');
writePgm(pgmPath, reference);
const compressionConfigurations = [
  ...Array.from({ length: 10 }, (_, level) => ({ name: `lossless preset ${level}`, arguments: ['-z', String(level)] })),
  ...[0, 1, 2, 3, 4, 5, 6].flatMap(method => [0, 25, 50, 75, 100].map(quality => ({
    name: `lossless m${method} q${quality}`,
    arguments: ['-lossless', '-m', String(method), '-q', String(quality)],
  }))),
];
const configurations = [
  ...compressionConfigurations.map(configuration => ({ ...configuration, name: `indexed PNG / ${configuration.name}`, input: inputPath })),
  ...compressionConfigurations.map(configuration => ({ ...configuration, name: `grayscale PGM / ${configuration.name}`, input: pgmPath })),
];
const candidates = [];
try {
  for (let index = 0; index < configurations.length; index += 1) {
    const configuration = configurations[index];
    const webp = join(temporaryDirectory, `${index}.webp`);
    const bmp = join(temporaryDirectory, `${index}.bmp`);
    execFileSync('cwebp', ['-quiet', '-metadata', 'none', ...configuration.arguments, configuration.input, '-o', webp], { stdio: 'ignore' });
    execFileSync('dwebp', [webp, '-bmp', '-o', bmp], { stdio: 'ignore' });
    const verification = verify(readBmp(bmp, reference.width, reference.height), reference);
    candidates.push({ ...configuration, webp, bytes: readFileSync(webp).length, ...verification });
  }
  const valid = candidates.filter(candidate => candidate.differingPixels === 0 && candidate.decodedColors === 3);
  if (!valid.length) throw new Error('没有 WebP 候选通过逐像素验证。');
  const best = valid.reduce((bestSoFar, candidate) => candidate.bytes < bestSoFar.bytes ? candidate : bestSoFar);
  copyFileSync(best.webp, outputPath);
  const imageIoBmp = join(temporaryDirectory, 'image-io.bmp');
  execFileSync('sips', ['-s', 'format', 'bmp', outputPath, '--out', imageIoBmp], { stdio: 'ignore' });
  const imageIoVerification = verify(readBmp(imageIoBmp, reference.width, reference.height), reference);
  if (imageIoVerification.differingPixels || imageIoVerification.decodedColors !== 3) throw new Error('macOS ImageIO 未能无损解码最终 WebP。');
  console.table(candidates.map(candidate => ({ configuration: candidate.name, bytes: candidate.bytes, differingPixels: candidate.differingPixels, decodedColors: candidate.decodedColors })));
  console.log(`${outputPath}: ${best.bytes} B; ${best.name}; dwebp and macOS ImageIO exact round trip verified.`);
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true });
}
