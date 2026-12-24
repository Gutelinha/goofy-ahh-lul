// Desenha a logo uma vez so e gera public/logo.svg e lancador/logo.ico. Para mudar: edite as formas e rode "node lancador/logo.mjs".
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const AQUI = import.meta.dirname, CANTO = 60, FUNDO = '#3DDC84';
// Dois olhos esbugalhados, cada um olhando para um lado, num quadro de 256: [x, y, raio, cor].
const OLHOS = [[89, 136, 53, '#FFFFFF'], [184, 118, 38, '#FFFFFF'], [105, 152, 25, '#0E0F11'], [173, 103, 18, '#0E0F11']];

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" rx="${CANTO}" fill="${FUNDO}"/>${OLHOS.map(([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('')}</svg>\n`;

const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
function cor(x, y) {
  const dx = Math.max(CANTO - x, x - 256 + CANTO, 0), dy = Math.max(CANTO - y, y - 256 + CANTO, 0);
  if (dx * dx + dy * dy > CANTO * CANTO) return null;
  return rgb(OLHOS.findLast(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 <= r * r)?.[3] ?? FUNDO);
}
// Media de 8x8 pontos por pixel, para a borda sair lisa. Devolve RGBA de cima para baixo.
function pixels(n) {
  const out = Buffer.alloc(n * n * 4), k = 8, passo = 256 / n / k;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const s = [0, 0, 0]; let q = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const c = cor((x * k + i + 0.5) * passo, (y * k + j + 0.5) * passo); if (c) { q++; c.forEach((v, t) => s[t] += v); } }
    if (q) out.set([...s.map(v => Math.round(v / q)), Math.round(255 * q / k / k)], (y * n + x) * 4);
  }
  return out;
}
function png(n) {
  const p = pixels(n), linhas = Buffer.concat(Array.from({ length: n }, (_, y) => Buffer.concat([Buffer.from([0]), p.subarray(y * n * 4, (y + 1) * n * 4)])));
  const parte = (t, d) => { const c = Buffer.concat([Buffer.from(t), d]), a = Buffer.alloc(4), z = Buffer.alloc(4); a.writeUInt32BE(d.length); z.writeUInt32BE(zlib.crc32(c)); return Buffer.concat([a, c, z]); };
  const h = Buffer.alloc(13); h.writeUInt32BE(n, 0); h.writeUInt32BE(n, 4); h.set([8, 6], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), parte('IHDR', h), parte('IDAT', zlib.deflateSync(linhas, { level: 9 })), parte('IEND', Buffer.alloc(0))]);
}
// Tamanhos pequenos em BMP: o .NET do icone perto do relogio nao le PNG neles.
function bmp(n) {
  const p = pixels(n), h = Buffer.alloc(40), corpo = Buffer.alloc(n * n * 4), mascara = Buffer.alloc(Math.ceil(n / 32) * 4 * n);
  h.writeUInt32LE(40, 0); h.writeInt32LE(n, 4); h.writeInt32LE(n * 2, 8); h.writeUInt16LE(1, 12); h.writeUInt16LE(32, 14);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = (y * n + x) * 4, b = ((n - 1 - y) * n + x) * 4; corpo.set([p[a + 2], p[a + 1], p[a], p[a + 3]], b); }
  return Buffer.concat([h, corpo, mascara]);
}
const lista = [16, 20, 24, 32, 40, 48, 64, 256].map(n => [n, n === 256 ? png(n) : bmp(n)]), cab = Buffer.alloc(6 + 16 * lista.length);
cab.writeUInt16LE(1, 2); cab.writeUInt16LE(lista.length, 4);
let pos = cab.length;
lista.forEach(([n, d], i) => { const o = 6 + 16 * i; cab.set([n % 256, n % 256], o); cab.writeUInt16LE(1, o + 4); cab.writeUInt16LE(32, o + 6); cab.writeUInt32LE(d.length, o + 8); cab.writeUInt32LE(pos, o + 12); pos += d.length; });
fs.writeFileSync(path.join(AQUI, 'logo.ico'), Buffer.concat([cab, ...lista.map(l => l[1])]));
fs.writeFileSync(path.join(AQUI, '..', 'public', 'logo.svg'), svg);
