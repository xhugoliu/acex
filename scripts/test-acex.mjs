import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAcex, renderAcex } from './acex-format.mjs';
import { compareRgb, readReferencePng } from './acex-reference.mjs';

const inputPath = process.env.ACEX_INPUT ?? fileURLToPath(new URL('../assets/acex.acex', import.meta.url));
const referencePath = process.env.ACEX_REFERENCE ?? fileURLToPath(new URL('../assets/acex.png', import.meta.url));
const decoderPath = fileURLToPath(new URL('./decode-acex.mjs', import.meta.url));

function readBmp(path, side) {
  const input = readFileSync(path);
  if (input.subarray(0, 2).toString('ascii') !== 'BM') throw new Error('解码输出不是 BMP。');
  const offset = input.readUInt32LE(10);
  const width = input.readInt32LE(18);
  const height = input.readInt32LE(22);
  if (width !== side || Math.abs(height) !== side || input.readUInt16LE(28) !== 24 || input.readUInt32LE(30) !== 0) throw new Error('解码 BMP 不是预期的 24-bit 正方形。');
  const stride = Math.ceil(side * 3 / 4) * 4;
  const rgb = Buffer.alloc(side * side * 3);
  for (let y = 0; y < side; y += 1) {
    const sourceY = height < 0 ? y : side - 1 - y;
    for (let x = 0; x < side; x += 1) {
      const from = offset + sourceY * stride + x * 3;
      const to = (y * side + x) * 3;
      rgb[to] = input[from + 2];
      rgb[to + 1] = input[from + 1];
      rgb[to + 2] = input[from];
    }
  }
  return rgb;
}

const configuration = parseAcex(readFileSync(inputPath));
const reference = readReferencePng(referencePath);
if (configuration.side !== reference.side) throw new Error(`尺寸不一致：ACEX=${configuration.side}，参考=${reference.side}。`);
const direct = compareRgb(renderAcex(configuration), reference.rgb);
if (direct.differingPixels !== 0 || direct.colors !== 3) throw new Error(`格式解码验证失败：diff=${direct.differingPixels}, colors=${direct.colors}`);

const temporaryDirectory = mkdtempSync(join(tmpdir(), 'acex-test-'));
try {
  const decodedPng = join(temporaryDirectory, 'decoded.png');
  const decodedBmp = join(temporaryDirectory, 'decoded.bmp');
  execFileSync(process.execPath, [decoderPath, inputPath, decodedPng], { stdio: 'ignore' });
  execFileSync('sips', ['-s', 'format', 'bmp', decodedPng, '--out', decodedBmp], { stdio: 'ignore' });
  const imageIo = compareRgb(readBmp(decodedBmp, configuration.side), reference.rgb);
  if (imageIo.differingPixels !== 0 || imageIo.colors !== 3) throw new Error(`PNG 解码链验证失败：diff=${imageIo.differingPixels}, colors=${imageIo.colors}`);
  console.log(`${inputPath}: ${readFileSync(inputPath).length} B; direct and Node decoder → macOS ImageIO exact RGB verification passed.`);
} finally {
  rmSync(temporaryDirectory, { recursive: true, force: true });
}
