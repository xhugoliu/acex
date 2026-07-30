import { deflateSync } from 'node:zlib';

export const ACEX_MAGIC = Buffer.from('ACEX');
export const ACEX_VERSION = 1;
export const ACEX_BYTES = 12;

function assertByte(value, name) {
  if (!Number.isInteger(value) || value < 0 || value > 255) throw new Error(`${name} 必须是 0 至 255 的整数。`);
}

function assertGeometry({ side, tile }) {
  if (!Number.isInteger(side) || side < 4 || side > 4096) throw new Error('画布边长必须是 4 至 4096 的整数。');
  if (!Number.isInteger(tile) || tile < 1 || tile > 65535) throw new Error('方块边长必须是 1 至 65535 的整数。');
  if (tile * 4 !== side) throw new Error('ACEX v1 要求画布边长恰为方块边长的四倍。');
}

export function encodeAcex({ side, tile, dark, mid, light }) {
  assertGeometry({ side, tile });
  for (const [name, value] of Object.entries({ dark, mid, light })) assertByte(value, name);
  if (!(dark < mid && mid < light)) throw new Error('ACEX v1 的三档灰阶必须严格由暗至亮。');
  const output = Buffer.alloc(ACEX_BYTES);
  ACEX_MAGIC.copy(output, 0);
  output[4] = ACEX_VERSION;
  output.writeUInt16BE(side, 5);
  output.writeUInt16BE(tile, 7);
  output[9] = dark;
  output[10] = mid;
  output[11] = light;
  return output;
}

export function parseAcex(input) {
  if (input.length !== ACEX_BYTES) throw new Error(`ACEX v1 文件必须恰为 ${ACEX_BYTES} B。`);
  if (!input.subarray(0, 4).equals(ACEX_MAGIC)) throw new Error('ACEX magic 不匹配。');
  if (input[4] !== ACEX_VERSION) throw new Error(`不支持的 ACEX 版本：${input[4]}。`);
  const configuration = {
    side: input.readUInt16BE(5),
    tile: input.readUInt16BE(7),
    dark: input[9],
    mid: input[10],
    light: input[11],
  };
  assertGeometry(configuration);
  if (!(configuration.dark < configuration.mid && configuration.mid < configuration.light)) throw new Error('ACEX v1 的灰阶字段无效。');
  return configuration;
}

export function renderAcex(configuration) {
  const { side, tile, dark, mid, light } = configuration;
  assertGeometry(configuration);
  const radius = Math.round(tile * Math.SQRT2 / 2);
  const middleUMin = side - 1 - radius;
  const middleUMax = side - 1 + radius;
  const armSpan = radius * 2;
  const output = Buffer.alloc(side * side * 3);
  let offset = 0;
  for (let y = 0; y < side; y += 1) {
    for (let x = 0; x < side; x += 1) {
      const u = x + y;
      const v = x - y;
      const middleU = u >= middleUMin && u <= middleUMax;
      const middleV = v >= -radius && v <= radius;
      const center = middleU && middleV;
      const arm = (u >= middleUMin - armSpan && u <= middleUMin && middleV)
        || (u >= middleUMax && u <= middleUMax + armSpan && middleV)
        || (middleU && v >= -radius - armSpan && v <= -radius)
        || (middleU && v >= radius && v <= radius + armSpan);
      const sample = center ? dark : arm ? mid : light;
      output[offset] = sample;
      output[offset + 1] = sample;
      output[offset + 2] = sample;
      offset += 3;
    }
  }
  return output;
}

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

function pngChunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

export function encodeRgbPng(rgb, side) {
  if (rgb.length !== side * side * 3) throw new Error('RGB 缓冲区长度与画布尺寸不一致。');
  const rows = Buffer.alloc(side * (side * 3 + 1));
  for (let y = 0; y < side; y += 1) rgb.copy(rows, y * (side * 3 + 1) + 1, y * side * 3, (y + 1) * side * 3);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(side, 0);
  header.writeUInt32BE(side, 4);
  header[8] = 8;
  header[9] = 2;
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([signature, pngChunk('IHDR', header), pngChunk('IDAT', deflateSync(rows, { level: 9 })), pngChunk('IEND', Buffer.alloc(0))]);
}
