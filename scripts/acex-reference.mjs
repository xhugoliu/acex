import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

export function readReferencePng(path) {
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
    const end = offset + length + 12;
    if (end > input.length) throw new Error('PNG chunk 长度非法。');
    const type = input.subarray(offset + 4, offset + 8).toString('ascii');
    const data = input.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') header = data;
    else if (type === 'PLTE') palette = data;
    else if (type === 'IDAT') idat.push(data);
    offset = end;
  }
  if (!header || !palette || header.length !== 13) throw new Error('参考 PNG 缺少 IHDR 或 PLTE。');
  const side = header.readUInt32BE(0);
  if (side !== header.readUInt32BE(4) || header[8] !== 4 || header[9] !== 3 || header[12] !== 0) throw new Error('参考 PNG 必须是非隔行、4-bit 索引色正方形。');
  if (palette.length !== 9) throw new Error('参考 PNG 必须恰有三种调色板颜色。');
  const raw = inflateSync(Buffer.concat(idat));
  const stride = side / 2;
  if (raw.length !== side * (stride + 1)) throw new Error('PNG 解压后的扫描线长度不正确。');
  const rgb = Buffer.alloc(side * side * 3);
  const colors = new Set();
  for (let y = 0; y < side; y += 1) {
    if (raw[y * (stride + 1)] !== 0) throw new Error('参考 PNG 必须使用 None 滤波器。');
    for (let x = 0; x < side; x += 1) {
      const packed = raw[y * (stride + 1) + 1 + Math.floor(x / 2)];
      const index = x % 2 ? packed & 0x0f : packed >> 4;
      if (index >= 3) throw new Error(`参考 PNG 使用了无效调色板索引：${index}`);
      const color = palette.subarray(index * 3, index * 3 + 3);
      color.copy(rgb, (y * side + x) * 3);
      colors.add(color.toString('hex'));
    }
  }
  if (colors.size !== 3) throw new Error('参考 PNG 必须实际使用三种颜色。');
  return { side, rgb, colors: [...colors].sort() };
}

export function compareRgb(actual, expected) {
  if (actual.length !== expected.length) throw new Error('比对 RGB 缓冲区长度不一致。');
  let differingPixels = 0;
  const colors = new Set();
  for (let offset = 0; offset < expected.length; offset += 3) {
    if (!actual.subarray(offset, offset + 3).equals(expected.subarray(offset, offset + 3))) differingPixels += 1;
    colors.add(actual.subarray(offset, offset + 3).toString('hex'));
  }
  return { differingPixels, colors: colors.size };
}
