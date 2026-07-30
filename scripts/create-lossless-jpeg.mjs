import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

const inputPath = fileURLToPath(new URL('../assets/acex.png', import.meta.url));
const outputPath = fileURLToPath(new URL('../assets/acex.jpg', import.meta.url));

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
  const pixels = Buffer.alloc(width * height);
  const used = new Set();
  for (let y = 0; y < height; y += 1) {
    if (raw[y * (stride + 1)] !== 0) throw new Error('输入 PNG 必须使用 None 滤波器。');
    for (let x = 0; x < width; x += 1) {
      const packed = raw[y * (stride + 1) + 1 + Math.floor(x / 2)];
      const index = x % 2 ? packed & 0x0f : packed >> 4;
      const color = colors[index];
      if (!color || color[0] !== color[1] || color[1] !== color[2]) throw new Error('输入必须是灰阶图。');
      pixels[y * width + x] = color[0];
      used.add(index);
    }
  }
  if (used.size !== 3) throw new Error('输入 PNG 必须实际使用三种颜色。');
  return { width, height, pixels };
}

function predictor(selection, x, y, pixels, width, precision) {
  if (!x && !y) return 2 ** (precision - 1);
  if (!y) return pixels[y * width + x - 1];
  if (!x) return pixels[(y - 1) * width + x];
  const left = pixels[y * width + x - 1];
  const above = pixels[(y - 1) * width + x];
  const upperLeft = pixels[(y - 1) * width + x - 1];
  if (selection === 1) return left;
  if (selection === 2) return above;
  if (selection === 3) return upperLeft;
  if (selection === 4) return left + above - upperLeft;
  if (selection === 5) return left + ((above - upperLeft) >> 1);
  if (selection === 6) return above + ((left - upperLeft) >> 1);
  if (selection === 7) return (left + above) >> 1;
  throw new Error(`不支持的 Lossless JPEG predictor：${selection}`);
}

function category(value) {
  return value ? Math.floor(Math.log2(Math.abs(value))) + 1 : 0;
}

function amplitude(value, size) {
  return value < 0 ? value + (2 ** size - 1) : value;
}

function huffmanTable(values) {
  if (values.length > 16) throw new Error('Lossless JPEG Huffman 表的码长不能超过 16。');
  const counts = Array(16).fill(0);
  const table = new Map();
  let code = 0;
  for (let index = 0; index < values.length; index += 1) {
    const length = index + 1;
    counts[index] = 1;
    table.set(values[index], { code, length });
    code = (code + 1) << 1;
  }
  return { counts, values, table };
}

function segment(marker, data) {
  const length = Buffer.alloc(2);
  length.writeUInt16BE(data.length + 2);
  return Buffer.concat([Buffer.from([0xff, marker]), length, data]);
}

function header(width, height, predictorSelection, huffman) {
  const frame = Buffer.alloc(9);
  frame[0] = 8;
  frame.writeUInt16BE(height, 1);
  frame.writeUInt16BE(width, 3);
  frame[5] = 1;
  frame[6] = 1;
  frame[7] = 0x11;
  frame[8] = 0;
  const dht = Buffer.from([0, ...huffman.counts, ...huffman.values]);
  const scan = Buffer.from([1, 1, 0, predictorSelection, 0, 0]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), segment(0xc4, dht), segment(0xc3, frame), segment(0xda, scan)]);
}

function entropy(residuals, table) {
  const output = [];
  let buffer = 0;
  let bitCount = 0;
  const writeBits = (value, length) => {
    buffer = (buffer << length) | value;
    bitCount += length;
    while (bitCount >= 8) {
      const byte = (buffer >>> (bitCount - 8)) & 0xff;
      output.push(byte);
      if (byte === 0xff) output.push(0);
      bitCount -= 8;
      buffer &= (1 << bitCount) - 1;
    }
  };
  for (const residual of residuals) {
    const size = category(residual);
    const code = table.get(size);
    if (!code) throw new Error(`Huffman 表中缺少差值类别 ${size}。`);
    writeBits(code.code, code.length);
    if (size) writeBits(amplitude(residual, size), size);
  }
  if (bitCount) writeBits((1 << (8 - bitCount)) - 1, 8 - bitCount);
  return Buffer.from(output);
}

function encode(source, predictorSelection) {
  const residuals = Buffer.allocUnsafe(source.pixels.length);
  const categories = new Set();
  for (let y = 0; y < source.height; y += 1) {
    for (let x = 0; x < source.width; x += 1) {
      const offset = y * source.width + x;
      const residual = source.pixels[offset] - predictor(predictorSelection, x, y, source.pixels, source.width, 8);
      residuals[offset] = residual + 128;
      categories.add(category(residual));
    }
  }
  const huffman = huffmanTable([...categories].sort((left, right) => left - right));
  const signedResiduals = Array.from(residuals, value => value - 128);
  return Buffer.concat([header(source.width, source.height, predictorSelection, huffman), entropy(signedResiduals, huffman.table), Buffer.from([0xff, 0xd9])]);
}

function parseLosslessJpeg(path) {
  const input = readFileSync(path);
  if (input[0] !== 0xff || input[1] !== 0xd8) throw new Error('输出不是 JPEG。');
  let offset = 2;
  let frame;
  let huffman;
  let scan;
  while (offset < input.length) {
    if (input[offset] !== 0xff) throw new Error('JPEG marker 丢失。');
    while (input[offset] === 0xff) offset += 1;
    const marker = input[offset++];
    if (marker === 0xd9) break;
    const length = input.readUInt16BE(offset);
    const data = input.subarray(offset + 2, offset + length);
    if (marker === 0xc3) frame = data;
    else if (marker === 0xc4) huffman = data;
    else if (marker === 0xda) {
      scan = data;
      offset += length;
      break;
    }
    offset += length;
  }
  if (!frame || !huffman || !scan || frame[0] !== 8 || frame[5] !== 1 || scan[0] !== 1 || scan[3] < 1 || scan[3] > 7 || scan[5] !== 0) {
    throw new Error('JPEG 不是预期的 8-bit、单分量、point-transform=0 的 Lossless sequential 流。');
  }
  const counts = [...huffman.subarray(1, 17)];
  const values = [...huffman.subarray(17)];
  if (counts.reduce((sum, value) => sum + value, 0) !== values.length) throw new Error('JPEG Huffman 表长度不正确。');
  const codes = new Map();
  let code = 0;
  let valueIndex = 0;
  for (let length = 1; length <= 16; length += 1) {
    for (let count = 0; count < counts[length - 1]; count += 1) codes.set(`${length}:${code++}`, values[valueIndex++]);
    code <<= 1;
  }
  return {
    input,
    entropyOffset: offset,
    width: frame.readUInt16BE(3),
    height: frame.readUInt16BE(1),
    precision: frame[0],
    predictor: scan[3],
    codes,
  };
}

function decode(path) {
  const parsed = parseLosslessJpeg(path);
  const pixels = Buffer.alloc(parsed.width * parsed.height);
  let offset = parsed.entropyOffset;
  let buffer = 0;
  let bitCount = 0;
  const readBit = () => {
    if (!bitCount) {
      const byte = parsed.input[offset++];
      if (byte === undefined) throw new Error('JPEG 熵流过早结束。');
      if (byte === 0xff) {
        if (parsed.input[offset++] !== 0) throw new Error('不支持 restart 或提前的 JPEG marker。');
      }
      buffer = byte;
      bitCount = 8;
    }
    bitCount -= 1;
    return (buffer >>> bitCount) & 1;
  };
  const readBits = length => {
    let value = 0;
    for (let bit = 0; bit < length; bit += 1) value = (value << 1) | readBit();
    return value;
  };
  const readSymbol = () => {
    let code = 0;
    for (let length = 1; length <= 16; length += 1) {
      code = (code << 1) | readBit();
      const value = parsed.codes.get(`${length}:${code}`);
      if (value !== undefined) return value;
    }
    throw new Error('JPEG 熵流包含未知 Huffman 码。');
  };
  for (let y = 0; y < parsed.height; y += 1) {
    for (let x = 0; x < parsed.width; x += 1) {
      const size = readSymbol();
      const value = size ? readBits(size) : 0;
      const residual = size && value < 2 ** (size - 1) ? value - (2 ** size - 1) : value;
      const sample = predictor(parsed.predictor, x, y, pixels, parsed.width, parsed.precision) + residual;
      if (sample < 0 || sample > 255) throw new Error(`JPEG 解码样本越界：${sample}`);
      pixels[y * parsed.width + x] = sample;
    }
  }
  return { ...parsed, pixels };
}

const source = readReferencePng(inputPath);
const candidates = Array.from({ length: 7 }, (_, index) => {
  const predictorSelection = index + 1;
  const data = encode(source, predictorSelection);
  return { predictorSelection, data };
});
const best = candidates.reduce((bestSoFar, candidate) => candidate.data.length < bestSoFar.data.length ? candidate : bestSoFar);
writeFileSync(outputPath, best.data);
const decoded = decode(outputPath);
if (decoded.width !== source.width || decoded.height !== source.height || decoded.precision !== 8 || !decoded.pixels.equals(source.pixels)) {
  throw new Error('Lossless JPEG 逐像素验证失败。');
}
console.table(candidates.map(candidate => ({ predictor: candidate.predictorSelection, bytes: candidate.data.length })));
console.log(`${outputPath}: ${best.data.length} B; SOF3 lossless sequential JPEG, predictor ${best.predictorSelection}, one grayscale component, exact round trip verified.`);
