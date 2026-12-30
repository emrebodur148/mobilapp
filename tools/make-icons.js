// Bağımlılık gerektirmeden "O3" yazılı basit PNG ikonlar üretir.
// Kullanım: node tools/make-icons.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const GLYPHS = {
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
};

function crc32(buf) {
  if (zlib.crc32) return zlib.crc32(buf);
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size) {
  const px = Buffer.alloc(size * size * 3);
  // arka plan: dikey mavi degrade
  for (let y = 0; y < size; y++) {
    const t = y / (size - 1);
    const r = Math.round(37 + (29 - 37) * t);
    const g = Math.round(99 + (78 - 99) * t);
    const b = Math.round(235 + (216 - 235) * t);
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 3;
      px[i] = r; px[i + 1] = g; px[i + 2] = b;
    }
  }
  // "O3" yazısı (5x7 piksel font, 11 sütun genişliğinde)
  const cell = Math.floor((size * 0.62) / 11);
  const w = cell * 11, h = cell * 7;
  const ox = Math.floor((size - w) / 2), oy = Math.floor((size - h) / 2);
  const text = ['O', '3'];
  text.forEach((ch, gi) => {
    GLYPHS[ch].forEach((row, ry) => {
      [...row].forEach((v, rx) => {
        if (v !== '1') return;
        const x0 = ox + (gi * 6 + rx) * cell, y0 = oy + ry * cell;
        for (let y = y0; y < y0 + cell; y++) {
          for (let x = x0; x < x0 + cell; x++) {
            const i = (y * size + x) * 3;
            px[i] = px[i + 1] = px[i + 2] = 255;
          }
        }
      });
    });
  });

  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    px.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8 bit, RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = path.join(__dirname, '..', 'icons');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'icon-192.png'), png(192));
fs.writeFileSync(path.join(out, 'icon-512.png'), png(512));
fs.writeFileSync(path.join(out, 'apple-touch-icon.png'), png(180));
console.log('Ikonlar olusturuldu:', out);
