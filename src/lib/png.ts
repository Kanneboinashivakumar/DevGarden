// Zero-dependency PNG encoder (node:zlib) with nearest-neighbour upscaling for crisp pixel art.
import { crc32, deflateSync } from "node:zlib";
import type { PixelBuffer } from "./render/pixel";

function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td) >>> 0);
  return Buffer.concat([len, td, crc]);
}

export function encodePNG(b: PixelBuffer, scale = 1): Buffer {
  const w = b.w * scale, h = b.h * scale;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    const row = y * (w * 3 + 1);
    raw[row] = 0;
    const sy = Math.floor(y / scale);
    for (let x = 0; x < w; x++) {
      const i = (sy * b.w + Math.floor(x / scale)) * 4;
      const o = row + 1 + x * 3;
      raw[o] = b.data[i];
      raw[o + 1] = b.data[i + 1];
      raw[o + 2] = b.data[i + 2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
