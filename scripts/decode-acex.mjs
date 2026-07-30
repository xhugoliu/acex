import { readFileSync, writeFileSync } from 'node:fs';
import { encodeRgbPng, parseAcex, renderAcex } from './acex-format.mjs';

const [inputPath, outputPath] = process.argv.slice(2);
if (!inputPath || !outputPath) throw new Error('用法：node scripts/decode-acex.mjs <input.acex> <output.png>');
const configuration = parseAcex(readFileSync(inputPath));
writeFileSync(outputPath, encodeRgbPng(renderAcex(configuration), configuration.side));
console.log(`${outputPath}: ${configuration.side}² RGB PNG decoded from ${inputPath}.`);
