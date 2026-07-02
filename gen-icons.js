// مولّد أيقونات PNG بسيط (هلال أبيض على خلفية خضرا) بلا أي مكتبة خارجية
const fs = require("fs");
const zlib = require("zlib");
const path = require("path");

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function makePng(size) {
  const bg = [25, 135, 84];     // أخضر
  const fg = [255, 255, 255];   // أبيض
  const cx = size * 0.56, cy = size * 0.5, r = size * 0.34;
  const cx2 = size * 0.68, r2 = size * 0.28; // دائرة القص ديال الهلال

  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0; // filter byte
    for (let x = 0; x < size; x++) {
      const inMain = (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
      const inCut = (x - cx2) ** 2 + (y - cy) ** 2 <= r2 * r2;
      const isCrescent = inMain && !inCut;
      const c = isCrescent ? fg : bg;
      const off = y * (size * 3 + 1) + 1 + x * 3;
      raw[off] = c[0];
      raw[off + 1] = c[1];
      raw[off + 2] = c[2];
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 2;  // color type RGB
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0))
  ]);
  return png;
}

const dir = path.join(__dirname, "icons");
fs.mkdirSync(dir, { recursive: true });
[16, 32, 48, 128].forEach((s) => {
  fs.writeFileSync(path.join(dir, `icon${s}.png`), makePng(s));
  console.log("✔ icon" + s + ".png");
});
