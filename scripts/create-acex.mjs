import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { encodeAcex, parseAcex, renderAcex } from './acex-format.mjs';
import { compareRgb, readReferencePng } from './acex-reference.mjs';

const inputPath = process.env.ACEX_INPUT ?? fileURLToPath(new URL('../assets/acex.png', import.meta.url));
const outputPath = process.env.ACEX_OUTPUT ?? fileURLToPath(new URL('../assets/acex.acex', import.meta.url));
const reference = readReferencePng(inputPath);
const grayscale = reference.colors.map(color => {
  const red = Number.parseInt(color.slice(0, 2), 16);
  if (color !== color.slice(0, 2).repeat(3)) throw new Error(`ACEX v1 仅支持灰阶，收到 #${color}。`);
  return red;
}).sort((left, right) => left - right);
const configuration = {
  side: reference.side,
  tile: reference.side / 4,
  dark: grayscale[0],
  mid: grayscale[1],
  light: grayscale[2],
};
const output = encodeAcex(configuration);
const decoded = renderAcex(parseAcex(output));
const verification = compareRgb(decoded, reference.rgb);
if (verification.differingPixels !== 0 || verification.colors !== 3) throw new Error(`ACEX v1 未能精确复原输入：diff=${verification.differingPixels}, colors=${verification.colors}`);
writeFileSync(outputPath, output);
console.log(`${outputPath}: ${output.length} B; ${configuration.side}², tile=${configuration.tile}, #${grayscale.map(value => value.toString(16).padStart(2, '0')).join('/#')}; exact RGB verification passed.`);
