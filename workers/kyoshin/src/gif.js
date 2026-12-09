// GIF decoding and pixel sampling adapted from EQ-Signal cloudflare/src/kyoshinGif.js (160d636).
import { IMAGE_SIZE } from "../../../src/kyoshin/protocol.js";

export const MAX_GIF_BYTES = 512 * 1024;

function readSubBlocks(bytes, offset) {
  const chunks = [];
  let total = 0;
  let cursor = offset;

  while (cursor < bytes.length) {
    const size = bytes[cursor++];
    if (size === 0) {
      const data = new Uint8Array(total);
      let writeOffset = 0;
      for (const chunk of chunks) {
        data.set(chunk, writeOffset);
        writeOffset += chunk.length;
      }
      return { data, offset: cursor };
    }
    if (cursor + size > bytes.length) break;
    chunks.push(bytes.subarray(cursor, cursor + size));
    total += size;
    cursor += size;
  }

  throw new Error("gif_truncated_sub_blocks");
}

function readColorTable(bytes, offset, size) {
  if (offset + size * 3 > bytes.length) throw new Error("gif_truncated_color_table");
  const table = [];
  for (let i = 0; i < size; i += 1) {
    const base = offset + i * 3;
    table.push([bytes[base], bytes[base + 1], bytes[base + 2]]);
  }
  return table;
}

function lzwDecode(minCodeSize, data, expectedLength) {
  if (!(minCodeSize >= 2 && minCodeSize <= 8)) throw new Error("gif_invalid_lzw_size");
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = endCode + 1;
  let bitPos = 0;
  let prev = null;

  const dict = [];
  const resetDict = () => {
    dict.length = 0;
    for (let i = 0; i < clearCode; i += 1) {
      dict[i] = [i];
    }
    dict[clearCode] = null;
    dict[endCode] = null;
    codeSize = minCodeSize + 1;
    nextCode = endCode + 1;
    prev = null;
  };

  const readCode = () => {
    let code = 0;
    for (let i = 0; i < codeSize; i += 1) {
      const byteIndex = bitPos >> 3;
      if (byteIndex >= data.length) {
        return null;
      }
      const bitIndex = bitPos & 7;
      code |= ((data[byteIndex] >> bitIndex) & 1) << i;
      bitPos += 1;
    }
    return code;
  };

  resetDict();
  const output = [];

  while (true) {
    const code = readCode();
    if (code == null) {
      break;
    }
    if (code === clearCode) {
      resetDict();
      continue;
    }
    if (code === endCode) {
      if (output.length !== expectedLength) break;
      return output;
    }

    let entry = dict[code];
    if (!entry && code === nextCode && prev) {
      entry = prev.concat(prev[0]);
    }
    if (!entry || output.length + entry.length > expectedLength) {
      break;
    }

    output.push(...entry);

    if (prev && nextCode < 4096) {
      dict[nextCode] = prev.concat(entry[0]);
      nextCode += 1;
      if (nextCode === (1 << codeSize) && codeSize < 12) {
        codeSize += 1;
      }
    }

    prev = entry;
  }

  throw new Error("gif_invalid_pixel_stream");
}

function deinterlace(indexes, width, height) {
  const output = new Array(width * height);
  const passes = [
    [0, 8],
    [4, 8],
    [2, 4],
    [1, 2]
  ];
  let source = 0;

  for (const [start, step] of passes) {
    for (let y = start; y < height; y += step) {
      for (let x = 0; x < width; x += 1) {
        output[y * width + x] = indexes[source++];
      }
    }
  }

  return output;
}

function decodeFirstGifFrame(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 14 || bytes.length > MAX_GIF_BYTES) throw new Error("gif_invalid_size");
  const signature = String.fromCharCode(...bytes.subarray(0, 6));
  if (signature !== "GIF87a" && signature !== "GIF89a") {
    throw new Error("not_gif");
  }

  const logicalWidth = bytes[6] | (bytes[7] << 8);
  const logicalHeight = bytes[8] | (bytes[9] << 8);
  if (logicalWidth !== IMAGE_SIZE[0] || logicalHeight !== IMAGE_SIZE[1]) throw new Error("gif_unexpected_dimensions");
  const packed = bytes[10];
  const hasGlobalColorTable = (packed & 0x80) !== 0;
  const globalColorTableSize = 1 << ((packed & 0x07) + 1);
  let offset = 13;
  let globalColorTable = null;
  let transparentIndex = -1;
  let frame;

  if (hasGlobalColorTable) {
    globalColorTable = readColorTable(bytes, offset, globalColorTableSize);
    offset += globalColorTableSize * 3;
  }

  while (offset < bytes.length) {
    const blockId = bytes[offset++];

    if (blockId === 0x2c) {
      if (frame) throw new Error("gif_animated_image");
      if (offset + 9 > bytes.length) throw new Error("gif_truncated_image");
      const left = bytes[offset] | (bytes[offset + 1] << 8);
      const top = bytes[offset + 2] | (bytes[offset + 3] << 8);
      offset += 4;
      const width = bytes[offset] | (bytes[offset + 1] << 8);
      const height = bytes[offset + 2] | (bytes[offset + 3] << 8);
      offset += 4;
      if (!width || !height || left + width > logicalWidth || top + height > logicalHeight) {
        throw new Error("gif_frame_outside_canvas");
      }

      const imagePacked = bytes[offset++];
      const hasLocalColorTable = (imagePacked & 0x80) !== 0;
      const interlaced = (imagePacked & 0x40) !== 0;
      const localColorTableSize = 1 << ((imagePacked & 0x07) + 1);
      let colorTable = globalColorTable;

      if (hasLocalColorTable) {
        colorTable = readColorTable(bytes, offset, localColorTableSize);
        offset += localColorTableSize * 3;
      }
      if (!colorTable) {
        throw new Error("gif_color_table_missing");
      }

      const minCodeSize = bytes[offset++];
      const subBlocks = readSubBlocks(bytes, offset);
      offset = subBlocks.offset;
      const indexes = lzwDecode(minCodeSize, subBlocks.data, width * height);
      if (indexes.some(index => index >= colorTable.length)) throw new Error("gif_invalid_palette_index");
      const pixels = interlaced ? deinterlace(indexes, width, height) : indexes;

      frame = { left, top, width, height, colorTable, pixels, transparentIndex };
      continue;
    }

    if (blockId === 0x21) {
      const label = bytes[offset++];
      if (label === 0x01) throw new Error("gif_plain_text");
      if (label === 0xf9) {
        if (bytes[offset] !== 4 || bytes[offset + 5] !== 0) throw new Error("gif_invalid_graphic_control");
        transparentIndex = (bytes[offset + 1] & 1) ? bytes[offset + 4] : -1;
      }
      offset = readSubBlocks(bytes, offset).offset;
      continue;
    }

    if (blockId === 0x3b) {
      if (frame) return frame;
      break;
    }

    throw new Error(`gif_unknown_block_${blockId}`);
  }

  throw new Error("gif_image_missing");
}

function isInvalidColor(r, g, b) {
  if (r < 8 && g < 8 && b < 8) {
    return true;
  }
  if (r > 248 && g > 248 && b > 248) {
    return true;
  }
  return false;
}

export function parseKyoshinGif(buffer, rows) {
  const frame = decodeFirstGifFrame(buffer);
  const { width, height, left, top, pixels, colorTable, transparentIndex } = frame;

  return rows
    .map(([pixelX, pixelY], stationIndex) => {
      const x = pixelX - left;
      const y = pixelY - top;
      if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        x < 0 ||
        y < 0 ||
        x >= width ||
        y >= height
      ) {
        return null;
      }

      const colorIndex = pixels[y * width + x];
      const color = colorTable[colorIndex];
      if (!color || colorIndex === transparentIndex) {
        return null;
      }

      const [r, g, b] = color;
      if (isInvalidColor(r, g, b)) {
        return null;
      }

      return [stationIndex, r, g, b];
    })
    .filter(Boolean);
}
