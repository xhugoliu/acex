import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';

const inputPath = fileURLToPath(new URL('../assets/acex.png', import.meta.url));
const outputPath = fileURLToPath(new URL('../assets/acex.avif', import.meta.url));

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

function writeGrayscalePng(path, reference) {
  const grayscale = Buffer.alloc(reference.width * reference.height);
  for (let pixel = 0; pixel < grayscale.length; pixel += 1) {
    const offset = pixel * 3;
    if (reference.rgb[offset] !== reference.rgb[offset + 1] || reference.rgb[offset + 1] !== reference.rgb[offset + 2]) throw new Error('不能将非灰阶参考图写为灰阶 PNG。');
    grayscale[pixel] = reference.rgb[offset];
  }
  const raw = Buffer.alloc(reference.height * (reference.width + 1));
  for (let y = 0; y < reference.height; y += 1) grayscale.copy(raw, y * (reference.width + 1) + 1, y * reference.width, (y + 1) * reference.width);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(reference.width, 0);
  header.writeUInt32BE(reference.height, 4);
  header[8] = 8;
  header[9] = 0;
  writeFileSync(path, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]));
}

function readBmp(path, width, height) {
  const input = readFileSync(path);
  if (input.subarray(0, 2).toString('ascii') !== 'BM') throw new Error('解码输出不是 BMP。');
  const offset = input.readUInt32LE(10);
  const bmpWidth = input.readInt32LE(18);
  const bmpHeight = input.readInt32LE(22);
  if (bmpWidth !== width || Math.abs(bmpHeight) !== height || input.readUInt16LE(28) !== 24 || input.readUInt32LE(30) !== 0) throw new Error('解码输出不是预期的 24-bit BMP。');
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
    colors.add(decoded.subarray(offset, offset + 3).toString('hex'));
    if (!decoded.subarray(offset, offset + 3).equals(reference.rgb.subarray(offset, offset + 3))) differingPixels += 1;
  }
  return { differingPixels, decodedColors: colors.size };
}

const reference = readReferencePng(inputPath);
const temporaryDirectory = mkdtempSync(join(tmpdir(), 'acex-avif-'));
const grayscalePngPath = join(temporaryDirectory, 'input-grayscale.png');
writeGrayscalePng(grayscalePngPath, reference);
const colorSignaling = [
  { name: 'encoder default', arguments: [] },
  { name: 'CICP 1/13/0', arguments: ['--cicp', '1/13/0'] },
  { name: 'CICP 1/13/1', arguments: ['--cicp', '1/13/1'] },
  { name: 'CICP unspecified', arguments: ['--cicp', '2/2/2'] },
];
const pixelFormats = [
  { name: 'RGB 4:4:4', input: inputPath, yuv: '444' },
  { name: 'gray 4:0:0', input: grayscalePngPath, yuv: '400' },
];
const configurations = pixelFormats.flatMap(pixelFormat => colorSignaling.flatMap(signaling => Array.from({ length: 11 }, (_, speed) => ({
  name: `${pixelFormat.name} / ${signaling.name} / speed ${speed}`,
  ...pixelFormat,
  signaling,
  speed,
}))));
const candidates = [];
try {
  for (let index = 0; index < configurations.length; index += 1) {
    const configuration = configurations[index];
    const avif = join(temporaryDirectory, `${index}.avif`);
    const png = join(temporaryDirectory, `${index}.png`);
    const avifdecBmp = join(temporaryDirectory, `${index}-avifdec.bmp`);
    const imageIoBmp = join(temporaryDirectory, `${index}-imageio.bmp`);
    try {
      execFileSync('avifenc', ['--lossless', '--depth', '8', '--yuv', configuration.yuv, '--range', 'full', '--speed', String(configuration.speed), '--jobs', '1', '--ignore-exif', '--ignore-xmp', '--ignore-icc', ...configuration.signaling.arguments, configuration.input, avif], { stdio: 'ignore' });
      execFileSync('avifdec', ['--ignore-icc', avif, png], { stdio: 'ignore' });
      execFileSync('sips', ['-s', 'format', 'bmp', png, '--out', avifdecBmp], { stdio: 'ignore' });
      execFileSync('sips', ['-s', 'format', 'bmp', avif, '--out', imageIoBmp], { stdio: 'ignore' });
      candidates.push({
        ...configuration,
        avif,
        bytes: readFileSync(avif).length,
        avifdec: verify(readBmp(avifdecBmp, reference.width, reference.height), reference),
        imageIo: verify(readBmp(imageIoBmp, reference.width, reference.height), reference),
      });
    } catch (error) {
      candidates.push({ ...configuration, error: error.message.split('\n')[0] });
    }
  }
  const valid = candidates.filter(candidate => candidate.avifdec?.differingPixels === 0 && candidate.avifdec.decodedColors === 3 && candidate.imageIo?.differingPixels === 0 && candidate.imageIo.decodedColors === 3);
  if (!valid.length) throw new Error('没有 AVIF 候选同时通过 avifdec 和 macOS ImageIO 的逐像素验证。');
  const best = valid.reduce((bestSoFar, candidate) => candidate.bytes < bestSoFar.bytes ? candidate : bestSoFar);
  copyFileSync(best.avif, outputPath);
  console.table(candidates.map(candidate => ({ configuration: candidate.name, bytes: candidate.bytes, avifdecDiff: candidate.avifdec?.differingPixels, imageIoDiff: candidate.imageIo?.differingPixels, error: candidate.error })));
  console.log(`${outputPath}: ${best.bytes} B; ${best.name}; avifdec and macOS ImageIO exact round trip verified.`);
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true });
}
