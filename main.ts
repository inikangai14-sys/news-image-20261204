// Friday 4 December 2026 — one day's world news, drawn from scratch in code.
// Entry for make.fun bounty news-image-20261204 (@kang-ai).
// Node 22 standard library only. No network, no clock, no random input:
// the same run always writes the same bytes.
//
// The picture is a magazine-cover front page, not a newspaper grid:
// a giant date masthead, one full-width hero scene (the Fujian tunnel fire),
// three drawn lead stories, two wide lead stories, then the world in brief.
// Every letter is drawn with a small bitmap font defined below; every scene
// is drawn with rectangles, circles, lines and polygons on a raw RGB buffer,
// which is then encoded as a PNG with the standard library's zlib.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---------------------------------------------------------------- canvas
const W = 1024;
const H = 1024;
const buf = new Uint8Array(W * H * 3); // RGB, row-major

type RGB = [number, number, number];

// Clipping: scenes draw only inside their own box, so no shape can ever
// bleed over the masthead or a neighbouring card. resetClip restores the
// full canvas.
const clip = { x0: 0, y0: 0, x1: W, y1: H };
function setClip(x: number, y: number, w: number, h: number): void {
  clip.x0 = Math.max(0, Math.floor(x));
  clip.y0 = Math.max(0, Math.floor(y));
  clip.x1 = Math.min(W, Math.ceil(x + w));
  clip.y1 = Math.min(H, Math.ceil(y + h));
}
function resetClip(): void {
  clip.x0 = 0;
  clip.y0 = 0;
  clip.x1 = W;
  clip.y1 = H;
}
const PAPER: RGB = [246, 241, 229];
const INK: RGB = [25, 23, 19];
const CRIMSON: RGB = [178, 39, 30];
const TEAL: RGB = [14, 90, 90];
const AMBER: RGB = [232, 161, 58];
const SLATE: RGB = [88, 84, 76];
const CREAM2: RGB = [255, 252, 244];
const NIGHT: RGB = [16, 22, 34];
const NIGHT2: RGB = [28, 36, 54];

function fill(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    buf[i * 3] = c[0];
    buf[i * 3 + 1] = c[1];
    buf[i * 3 + 2] = c[2];
  }
}

function setPix(x: number, y: number, c: RGB): void {
  if (x < clip.x0 || y < clip.y0 || x >= clip.x1 || y >= clip.y1) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(clip.x0, Math.floor(x));
  const y0 = Math.max(clip.y0, Math.floor(y));
  const x1 = Math.min(clip.x1, Math.ceil(x + w));
  const y1 = Math.min(clip.y1, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) {
    let i = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) {
      buf[i] = c[0];
      buf[i + 1] = c[1];
      buf[i + 2] = c[2];
      i += 3;
    }
  }
}

function frameRect(x: number, y: number, w: number, h: number, c: RGB, t = 1): void {
  fillRect(x, y, w, t, c);
  fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c);
  fillRect(x + w - t, y, t, h, c);
}

function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  const x0 = Math.max(clip.x0, Math.floor(cx - r));
  const x1 = Math.min(clip.x1 - 1, Math.ceil(cx + r));
  const y0 = Math.max(clip.y0, Math.floor(cy - r));
  const y1 = Math.min(clip.y1 - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++) {
    const dy = y - cy;
    const dx = Math.sqrt(Math.max(0, r * r - dy * dy));
    const xa = Math.max(clip.x0, Math.floor(cx - dx));
    const xb = Math.min(clip.x1 - 1, Math.ceil(cx + dx));
    let i = (y * W + xa) * 3;
    for (let x = xa; x <= xb; x++) {
      buf[i] = c[0];
      buf[i + 1] = c[1];
      buf[i + 2] = c[2];
      i += 3;
    }
  }
}

function ringCircle(cx: number, cy: number, r: number, c: RGB, t = 2): void {
  for (let k = 0; k < t; k++) {
    const rr = r - k;
    const steps = Math.max(24, Math.floor(rr * 6));
    for (let s = 0; s < steps; s++) {
      const a = (s / steps) * Math.PI * 2;
      setPix(Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), c);
    }
  }
}

// Bresenham line with square-ish thickness. Coordinates are rounded up
// front: callers pass fractional scene geometry, and Bresenham only ever
// terminates on integer endpoints.
function line(x0: number, y0: number, x1: number, y1: number, c: RGB, t = 1): void {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  const half = Math.floor(t / 2);
  for (let steps = 0; steps <= dx + dy + 2; steps++) {
    fillRect(x - half, y - half, t, t, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
}

// Scanline fill of a simple polygon (even-odd).
function poly(points: Array<[number, number]>, c: RGB): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of points) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const y0 = Math.max(clip.y0, Math.floor(minY));
  const y1 = Math.min(clip.y1 - 1, Math.ceil(maxY));
  for (let y = y0; y <= y1; y++) {
    const xs: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i]!;
      const [bx, by] = points[(i + 1) % points.length]!;
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(clip.x0, Math.ceil(xs[k]!));
      const xb = Math.min(clip.x1 - 1, Math.floor(xs[k + 1]!));
      for (let x = xa; x <= xb; x++) setPix(x, y, c);
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  const y0 = Math.max(clip.y0, Math.floor(cy - ry));
  const y1 = Math.min(clip.y1 - 1, Math.ceil(cy + ry));
  for (let y = y0; y <= y1; y++) {
    const t = (y - cy) / ry;
    const dx = rx * Math.sqrt(Math.max(0, 1 - t * t));
    const xa = Math.max(clip.x0, Math.ceil(cx - dx));
    const xb = Math.min(clip.x1 - 1, Math.floor(cx + dx));
    for (let x = xa; x <= xb; x++) setPix(x, y, c);
  }
}

// ---------------------------------------------------------------- PNG out
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crcData = new Uint8Array(4 + data.length);
  crcData.set(out.subarray(4, 8 + data.length));
  view.setUint32(8 + data.length, crc32(crcData));
  return out;
}

function encodePng(): Uint8Array {
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = new Uint8Array(13);
  const iv = new DataView(ihdr.buffer);
  iv.setUint32(0, W);
  iv.setUint32(4, H);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  const raw = new Uint8Array(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(buf.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const parts = [sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', new Uint8Array(0))];
  let total = 0;
  for (const p of parts) total += p.length;
  const png = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    png.set(p, at);
    at += p.length;
  }
  return png;
}

// ---------------------------------------------------------------- font
// A 5x7 bitmap font, drawn by hand for this entry. Each glyph is 7 rows of
// 5 bits ('1' = ink). Lowercase letters sit on the same 7-row grid, with
// descenders using the bottom rows. Only the characters the page uses are
// defined; anything else falls back to a blank.
const FONT: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  a: ['00000', '00000', '01110', '00001', '01111', '10001', '01111'],
  b: ['10000', '10000', '11110', '10001', '10001', '10001', '11110'],
  c: ['00000', '00000', '01110', '10001', '10000', '10001', '01110'],
  d: ['00001', '00001', '01111', '10001', '10001', '10001', '01111'],
  e: ['00000', '00000', '01110', '10001', '11111', '10000', '01110'],
  f: ['00110', '01001', '01000', '11110', '01000', '01000', '01000'],
  g: ['00000', '01111', '10001', '10001', '01111', '00001', '01110'],
  h: ['10000', '10000', '11110', '10001', '10001', '10001', '10001'],
  i: ['00100', '00000', '01100', '00100', '00100', '00100', '01110'],
  j: ['00010', '00000', '00110', '00010', '00010', '10010', '01100'],
  k: ['10000', '10000', '10010', '10100', '11000', '10100', '10010'],
  l: ['01100', '00100', '00100', '00100', '00100', '00100', '01110'],
  m: ['00000', '00000', '11010', '10101', '10101', '10101', '10101'],
  n: ['00000', '00000', '11110', '10001', '10001', '10001', '10001'],
  o: ['00000', '00000', '01110', '10001', '10001', '10001', '01110'],
  p: ['00000', '00000', '11110', '10001', '10001', '11110', '10000'],
  q: ['00000', '00000', '01111', '10001', '10001', '01111', '00001'],
  r: ['00000', '00000', '10110', '11001', '10000', '10000', '10000'],
  s: ['00000', '00000', '01111', '10000', '01110', '00001', '11110'],
  t: ['01000', '01000', '11110', '01000', '01000', '01000', '00110'],
  u: ['00000', '00000', '10001', '10001', '10001', '10011', '01101'],
  v: ['00000', '00000', '10001', '10001', '10001', '01010', '00100'],
  w: ['00000', '00000', '10001', '10101', '10101', '10101', '01010'],
  x: ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
  y: ['00000', '00000', '10001', '10001', '01111', '00001', '01110'],
  z: ['00000', '00000', '11111', '00010', '00100', '01000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  ';': ['00000', '01100', '01100', '00000', '01100', '00100', '01000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  '–': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  '—': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '"': ['01010', '01010', '01010', '00000', '00000', '00000', '00000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '°': ['01100', '10010', '10010', '01100', '00000', '00000', '00000'],
  '•': ['00000', '00000', '01100', '01100', '01100', '00000', '00000'],
  $: ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  '€': ['01111', '10000', '10000', '11110', '10000', '10000', '01111'],
  '£': ['00110', '01001', '01000', '11110', '01000', '01000', '11111'],
  '*': ['00000', '10101', '01110', '11111', '01110', '10101', '00000'],
  '#': ['01010', '01010', '11111', '01010', '11111', '01010', '01010'],
  '@': ['01110', '10001', '10111', '10101', '10110', '10000', '01110'],
  _: ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '[': ['01110', '01000', '01000', '01000', '01000', '01000', '01110'],
  ']': ['01110', '00010', '00010', '00010', '00010', '00010', '01110'],
  '<': ['00010', '00100', '01000', '10000', '01000', '00100', '00010'],
  '>': ['01000', '00100', '00010', '00001', '00010', '00100', '01000'],
};

const GLYPH_W = 5;
const GLYPH_H = 7;

function charWidth(scale: number): number {
  return GLYPH_W * scale + scale; // glyph + one column of tracking
}

function textWidth(s: string, scale: number): number {
  let w = 0;
  for (const ch of s) w += charWidth(scale);
  return w > 0 ? w - scale : 0;
}

// Draw one line of text. `bold` re-strikes the glyphs one pixel to the
// right, which fattens the strokes at the scales used on this page.
function drawText(x: number, y: number, s: string, scale: number, c: RGB, bold = false): void {
  let cx = x;
  for (const ch of s) {
    const g = FONT[ch];
    if (g) {
      for (let r = 0; r < GLYPH_H; r++) {
        const row = g[r]!;
        for (let col = 0; col < GLYPH_W; col++) {
          if (row[col] === '1') {
            fillRect(cx + col * scale, y + r * scale, scale, scale, c);
            if (bold) fillRect(cx + col * scale + 1, y + r * scale, scale, scale, c);
          }
        }
      }
    }
    cx += charWidth(scale);
  }
}

function drawTextCentred(cx: number, y: number, s: string, scale: number, c: RGB, bold = false): void {
  drawText(Math.round(cx - textWidth(s, scale) / 2), y, s, scale, c, bold);
}

function drawTextRight(xRight: number, y: number, s: string, scale: number, c: RGB, bold = false): void {
  drawText(xRight - textWidth(s, scale), y, s, scale, c, bold);
}

// Greedy word wrap: returns lines that fit maxWidth px at the given scale.
function wrapText(s: string, maxWidth: number, scale: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur === '' ? w : cur + ' ' + w;
    if (textWidth(trial, scale) <= maxWidth || cur === '') {
      cur = trial;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

function drawLines(x: number, y: number, lines: string[], scale: number, c: RGB, lh: number, bold = false): void {
  for (let i = 0; i < lines.length; i++) drawText(x, y + i * lh, lines[i]!, scale, c, bold);
}

// ---------------------------------------------------------------- scenes
// Every scene is drawn with the primitives above, inside its own box.
// Nothing here is a photograph or a copied image.

function skyBands(x: number, y: number, w: number, h: number, bands: RGB[]): void {
  const bh = h / bands.length;
  for (let i = 0; i < bands.length; i++) fillRect(x, y + i * bh, w, bh + 1, bands[i]!);
}

// 1. Fujian tunnel fire — night, tunnel mouth, flames, smoke, truck, road.
// The portal is an arch: a circle centred on the spring line plus a
// rectangle below it, in concrete; the same shape smaller, in near-black,
// is the mouth. Everything is clipped to the scene box.
function sceneTunnel(x: number, y: number, w: number, h: number): void {
  setClip(x, y, w, h);
  skyBands(x, y, w, h, [NIGHT, NIGHT2, [40, 50, 72]]);
  // hills
  poly([[x, y + h * 0.55], [x + w * 0.2, y + h * 0.42], [x + w * 0.45, y + h * 0.52], [x, y + h * 0.62]], [24, 30, 46]);
  poly([[x + w, y + h * 0.55], [x + w * 0.8, y + h * 0.4], [x + w * 0.55, y + h * 0.52], [x + w, y + h * 0.62]], [24, 30, 46]);
  // portal frame: a shallow arch — a rectangle with an elliptical top —
  // so the whole arch fits inside the scene and reads as a tunnel mouth.
  const cx = x + w * 0.5;
  const frameTop = y + h * 0.22;
  const frameRx = w * 0.3;
  ellipse(cx, frameTop, frameRx, h * 0.2, [107, 111, 122]);
  fillRect(cx - frameRx, frameTop, frameRx * 2, h, [107, 111, 122]);
  // dark mouth, same arch smaller
  const mouthTop = y + h * 0.3;
  const mouthRx = w * 0.24;
  ellipse(cx, mouthTop, mouthRx, h * 0.16, [5, 7, 12]);
  fillRect(cx - mouthRx, mouthTop, mouthRx * 2, h, [5, 7, 12]);
  // glow + tall flame tongues inside the mouth, rising from the road line
  const roadY = y + h * 0.78;
  ellipse(cx, roadY - h * 0.02, mouthRx * 0.55, h * 0.09, [255, 140, 40]);
  const flame = (fx: number, fh: number, fw: number, c: RGB) => {
    poly([
      [fx - fw, roadY], [fx - fw * 0.7, roadY - fh * 0.55], [fx - fw * 0.25, roadY - fh * 0.8],
      [fx, roadY - fh], [fx + fw * 0.25, roadY - fh * 0.8], [fx + fw * 0.7, roadY - fh * 0.55], [fx + fw, roadY],
    ], c);
  };
  flame(cx - w * 0.08, h * 0.42, w * 0.02, [255, 110, 20]);
  flame(cx, h * 0.58, w * 0.026, [255, 170, 40]);
  flame(cx + w * 0.08, h * 0.36, w * 0.018, [255, 110, 20]);
  flame(cx - w * 0.015, h * 0.3, w * 0.012, [255, 220, 110]);
  flame(cx + w * 0.015, h * 0.24, w * 0.01, [255, 220, 110]);
  // smoke rolling out above the portal
  fillCircle(cx - w * 0.2, y + h * 0.16, h * 0.1, [120, 120, 128]);
  fillCircle(cx - w * 0.29, y + h * 0.07, h * 0.07, [140, 140, 148]);
  fillCircle(cx + w * 0.21, y + h * 0.12, h * 0.08, [110, 110, 118]);
  // road band across the bottom, with centre dashes
  fillRect(x, roadY, w, h * 0.22, [58, 60, 66]);
  line(x, roadY, x + w, roadY, [200, 200, 190], 2);
  for (let i = 0; i < 7; i++) fillRect(x + w * (0.03 + i * 0.14), y + h * 0.88, w * 0.07, 4, [240, 220, 120]);
  // truck silhouette on the road, left of the portal
  const tx = x + w * 0.06;
  const ty = y + h * 0.58;
  fillRect(tx, ty, w * 0.13, h * 0.18, [12, 12, 16]);
  fillRect(tx + w * 0.13, ty + h * 0.05, w * 0.045, h * 0.13, [12, 12, 16]);
  fillRect(tx + w * 0.135, ty + h * 0.07, w * 0.03, h * 0.05, [150, 160, 175]); // cab window
  fillCircle(tx + w * 0.02, ty - 2, 2, [255, 200, 80]); // marker lights
  fillCircle(tx + w * 0.11, ty - 2, 2, [255, 200, 80]);
  fillCircle(tx + w * 0.03, ty + h * 0.19, h * 0.04, [5, 5, 8]);
  fillCircle(tx + w * 0.1, ty + h * 0.19, h * 0.04, [5, 5, 8]);
  fillCircle(tx + w * 0.155, ty + h * 0.19, h * 0.04, [5, 5, 8]);
  fillCircle(tx + w * 0.175, ty + h * 0.1, 3, [255, 220, 120]); // headlight
  // emergency lights
  fillCircle(x + w * 0.03, y + h * 0.86, 5, [255, 60, 50]);
  fillCircle(x + w * 0.97, y + h * 0.86, 5, [60, 120, 255]);
  resetClip();
  frameRect(x, y, w, h, INK, 2);
}

// 2. Sarov blast — research compound, explosion starburst, smoke column.
function sceneSarov(x: number, y: number, w: number, h: number): void {
  setClip(x, y, w, h);
  skyBands(x, y, w, h, [[214, 222, 228], [196, 206, 214], [178, 190, 200]]);
  // ground
  fillRect(x, y + h * 0.72, w, h * 0.28, [120, 128, 120]);
  // compound buildings
  fillRect(x + w * 0.06, y + h * 0.52, w * 0.34, h * 0.2, [150, 156, 162]);
  fillRect(x + w * 0.06, y + h * 0.48, w * 0.34, h * 0.05, [90, 96, 104]);
  fillRect(x + w * 0.56, y + h * 0.56, w * 0.38, h * 0.16, [168, 172, 176]);
  fillRect(x + w * 0.56, y + h * 0.52, w * 0.38, h * 0.05, [100, 106, 112]);
  // chimney stack
  fillRect(x + w * 0.46, y + h * 0.3, w * 0.05, h * 0.42, [130, 136, 142]);
  fillRect(x + w * 0.44, y + h * 0.27, w * 0.09, h * 0.04, [90, 96, 104]);
  // windows
  for (let i = 0; i < 4; i++) fillRect(x + w * (0.1 + i * 0.08), y + h * 0.58, w * 0.035, h * 0.06, [40, 48, 60]);
  for (let i = 0; i < 3; i++) fillRect(x + w * (0.62 + i * 0.1), y + h * 0.6, w * 0.04, h * 0.05, [40, 48, 60]);
  // explosion starburst above the left building
  const bx = x + w * 0.23;
  const by = y + h * 0.32;
  const burst: Array<[number, number]> = [];
  const spikes = 12;
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? h * 0.22 : h * 0.09;
    burst.push([bx + Math.cos(a) * r, by + Math.sin(a) * r]);
  }
  poly(burst, [255, 150, 30]);
  fillCircle(bx, by, h * 0.1, [255, 215, 90]);
  fillCircle(bx, by, h * 0.05, [255, 240, 180]);
  // smoke column rising from the blast
  fillCircle(bx + w * 0.05, y + h * 0.2, h * 0.09, [90, 90, 96]);
  fillCircle(bx + w * 0.1, y + h * 0.12, h * 0.07, [110, 110, 116]);
  // fence
  line(x, y + h * 0.74, x + w, y + h * 0.74, [70, 76, 84], 2);
  for (let i = 0; i <= 10; i++) line(x + (w / 10) * i, y + h * 0.74, x + (w / 10) * i, y + h * 0.82, [70, 76, 84], 1);
  resetClip();
  frameRect(x, y, w, h, INK, 2);
}

// 3. Papua — green island on a teal sea, red markers, death-toll badge.
function scenePapua(x: number, y: number, w: number, h: number): void {
  setClip(x, y, w, h);
  skyBands(x, y, w, h, [[18, 110, 110], [14, 96, 96], [12, 84, 84]]);
  // island (stylised New Guinea: long body, bird-head east)
  poly([
    [x + w * 0.04, y + h * 0.52], [x + w * 0.14, y + h * 0.34], [x + w * 0.3, y + h * 0.3],
    [x + w * 0.48, y + h * 0.36], [x + w * 0.66, y + h * 0.3], [x + w * 0.82, y + h * 0.36],
    [x + w * 0.96, y + h * 0.3], [x + w * 0.9, y + h * 0.48], [x + w * 0.74, y + h * 0.56],
    [x + w * 0.56, y + h * 0.62], [x + w * 0.36, y + h * 0.66], [x + w * 0.16, y + h * 0.62],
  ], [46, 120, 62]);
  poly([
    [x + w * 0.2, y + h * 0.4], [x + w * 0.34, y + h * 0.38], [x + w * 0.44, y + h * 0.44],
    [x + w * 0.3, y + h * 0.52], [x + w * 0.2, y + h * 0.5],
  ], [74, 150, 82]);
  // highland spine
  line(x + w * 0.16, y + h * 0.44, x + w * 0.84, y + h * 0.42, [30, 90, 48], 3);
  // red markers for the unrest towns
  const mark = (mx: number, my: number) => {
    fillCircle(mx, my, 7, CRIMSON);
    ringCircle(mx, my, 10, [255, 255, 255], 2);
  };
  mark(x + w * 0.3, y + h * 0.42);
  mark(x + w * 0.52, y + h * 0.46);
  mark(x + w * 0.74, y + h * 0.42);
  // toll badge: the number alone, big and centred in its disc
  fillCircle(x + w * 0.8, y + h * 0.72, h * 0.2, CREAM2);
  ringCircle(x + w * 0.8, y + h * 0.72, h * 0.2, CRIMSON, 3);
  drawTextCentred(x + w * 0.8, y + h * 0.72 - 14, '62', 4, CRIMSON, true);
  resetClip();
  frameRect(x, y, w, h, INK, 2);
}

// 4. Gaza — tents, blue-helmet figures, UN flag, pale sun.
function sceneGaza(x: number, y: number, w: number, h: number): void {
  setClip(x, y, w, h);
  skyBands(x, y, w, h, [[240, 214, 170], [232, 200, 150], [222, 186, 132]]);
  fillCircle(x + w * 0.82, y + h * 0.2, h * 0.11, [255, 244, 200]);
  // sand ground
  fillRect(x, y + h * 0.62, w, h * 0.38, [206, 178, 128]);
  // tents
  const tent = (tx: number, tw: number, th: number) => {
    poly([[tx, y + h * 0.82], [tx + tw / 2, y + h * 0.82 - th], [tx + tw, y + h * 0.82]], [250, 248, 240]);
    poly([[tx + tw * 0.42, y + h * 0.82], [tx + tw / 2, y + h * 0.82 - th * 0.45], [tx + tw * 0.58, y + h * 0.82]], [90, 96, 104]);
  };
  tent(x + w * 0.06, w * 0.2, h * 0.22);
  tent(x + w * 0.3, w * 0.24, h * 0.28);
  tent(x + w * 0.58, w * 0.2, h * 0.2);
  // flag pole + UN-blue flag
  line(x + w * 0.86, y + h * 0.3, x + w * 0.86, y + h * 0.82, [60, 56, 48], 3);
  fillRect(x + w * 0.86, y + h * 0.3, w * 0.12, h * 0.14, [0, 90, 172]);
  fillCircle(x + w * 0.92, y + h * 0.37, h * 0.035, [255, 255, 255]);
  // blue-helmet figures walking in
  const figure = (fx: number, fy: number) => {
    fillRect(fx - 3, fy, 6, h * 0.12, [70, 68, 60]); // legs
    fillRect(fx - 7, fy - h * 0.14, 14, h * 0.15, [120, 116, 96]); // body
    fillCircle(fx, fy - h * 0.17, h * 0.045, [0, 90, 172]); // blue helmet
  };
  figure(x + w * 0.14, y + h * 0.86);
  figure(x + w * 0.24, y + h * 0.88);
  figure(x + w * 0.36, y + h * 0.86);
  resetClip();
  frameRect(x, y, w, h, INK, 2);
}

// 5. Gonzalez returns — plane descending to a runway, Venezuelan tricolour.
function sceneGonzalez(x: number, y: number, w: number, h: number): void {
  setClip(x, y, w, h);
  skyBands(x, y, w, h, [[168, 206, 230], [140, 190, 220], [112, 172, 208]]);
  // clouds
  ellipse(x + w * 0.2, y + h * 0.16, w * 0.12, h * 0.06, [255, 255, 255]);
  ellipse(x + w * 0.3, y + h * 0.2, w * 0.09, h * 0.05, [255, 255, 255]);
  ellipse(x + w * 0.74, y + h * 0.3, w * 0.1, h * 0.05, [255, 255, 255]);
  // runway
  fillRect(x, y + h * 0.8, w, h * 0.2, [52, 54, 60]);
  for (let i = 0; i < 6; i++) fillRect(x + w * (0.04 + i * 0.16), y + h * 0.88, w * 0.08, 3, [240, 240, 230]);
  // terminal block
  fillRect(x + w * 0.72, y + h * 0.62, w * 0.24, h * 0.18, [200, 204, 208]);
  fillRect(x + w * 0.72, y + h * 0.58, w * 0.24, h * 0.05, [90, 96, 104]);
  for (let i = 0; i < 3; i++) fillRect(x + w * (0.75 + i * 0.07), y + h * 0.66, w * 0.04, h * 0.07, [40, 60, 90]);
  // plane in side profile, nose right, descending toward the runway
  const px = x + w * 0.4;
  const py = y + h * 0.42;
  // swept wing below the fuselage
  poly([[px - w * 0.04, py + h * 0.02], [px + w * 0.02, py + h * 0.02], [px + w * 0.1, py + h * 0.18], [px + w * 0.02, py + h * 0.18]], [200, 204, 208]);
  // fuselage: long ellipse, nose to the right
  ellipse(px, py, w * 0.24, h * 0.075, [248, 248, 250]);
  // tail fin at the back, rising up
  poly([[px - w * 0.2, py - h * 0.02], [px - w * 0.16, py - h * 0.2], [px - w * 0.11, py - h * 0.2], [px - w * 0.13, py - h * 0.02]], [210, 214, 218]);
  // tailplane
  poly([[px - w * 0.2, py], [px - w * 0.14, py - h * 0.06], [px - w * 0.1, py], [px - w * 0.14, py + h * 0.02]], [210, 214, 218]);
  // windows along the fuselage
  for (let i = 0; i < 5; i++) fillCircle(px - w * 0.14 + i * w * 0.06, py - h * 0.01, 3, [40, 80, 120]);
  // Venezuelan tricolour ribbon, top right
  const fx = x + w * 0.6;
  const fy = y + h * 0.06;
  fillRect(fx, fy, w * 0.3, h * 0.07, [252, 204, 0]);
  fillRect(fx, fy + h * 0.07, w * 0.3, h * 0.07, [0, 56, 147]);
  fillRect(fx, fy + h * 0.14, w * 0.3, h * 0.07, [207, 20, 43]);
  resetClip();
  frameRect(x, y, w, h, INK, 2);
}

// 6. Sydney heatwave — blazing sun, Opera House sails, skyline, harbour.
function sceneSydney(x: number, y: number, w: number, h: number): void {
  setClip(x, y, w, h);
  skyBands(x, y, w, h, [[255, 196, 110], [255, 170, 80], [250, 140, 60]]);
  // sun with rays
  const sx = x + w * 0.22;
  const sy = y + h * 0.26;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    line(sx + Math.cos(a) * h * 0.2, sy + Math.sin(a) * h * 0.2, sx + Math.cos(a) * h * 0.32, sy + Math.sin(a) * h * 0.32, [255, 240, 180], 4);
  }
  fillCircle(sx, sy, h * 0.18, [255, 232, 120]);
  fillCircle(sx, sy, h * 0.13, [255, 246, 190]);
  // skyline
  fillRect(x + w * 0.55, y + h * 0.42, w * 0.08, h * 0.3, [70, 52, 44]);
  fillRect(x + w * 0.66, y + h * 0.34, w * 0.07, h * 0.38, [70, 52, 44]);
  fillRect(x + w * 0.76, y + h * 0.48, w * 0.09, h * 0.24, [70, 52, 44]);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 2; c++) fillRect(x + w * (0.57 + c * 0.035), y + h * (0.46 + r * 0.08), 4, 5, AMBER);
  }
  // harbour water
  fillRect(x, y + h * 0.72, w, h * 0.28, [16, 96, 110]);
  line(x, y + h * 0.72, x + w, y + h * 0.72, [255, 255, 255], 2);
  // Opera House sails
  const base = y + h * 0.72;
  fillRect(x + w * 0.08, base - h * 0.04, w * 0.34, h * 0.04, [240, 236, 228]);
  poly([[x + w * 0.1, base], [x + w * 0.16, base - h * 0.26], [x + w * 0.24, base]], [255, 255, 250]);
  poly([[x + w * 0.2, base], [x + w * 0.27, base - h * 0.34], [x + w * 0.34, base]], [245, 244, 238]);
  poly([[x + w * 0.3, base], [x + w * 0.36, base - h * 0.2], [x + w * 0.42, base]], [255, 255, 250]);
  // temperature badge
  fillCircle(x + w * 0.86, y + h * 0.82, h * 0.14, CREAM2);
  ringCircle(x + w * 0.86, y + h * 0.82, h * 0.14, CRIMSON, 3);
  drawTextCentred(x + w * 0.86, y + h * 0.82 - 8, '39°C', 2, CRIMSON, true);
  resetClip();
  frameRect(x, y, w, h, INK, 2);
}

// ---------------------------------------------------------------- layout
// Vertical budget (1024 px total):
//   top rule 6 | masthead 102 | hero 240 | row of 3 leads 240
//   row of 2 wide leads 180 | briefs 186 | footer 40, with 8 px gaps.

const MARGIN = 24;
const COL_W = 320;
const COL_X = [MARGIN, 352, 680];

function kicker(x: number, y: number, rightEdge: number, left: string, right: string): void {
  drawText(x, y, left, 2, CRIMSON, true);
  drawTextRight(rightEdge, y, right, 2, SLATE, true);
}

function leadCard(i: number, scene: (x: number, y: number, w: number, h: number) => void, place: string, source: string, headline: string, summary: string): void {
  const x = COL_X[i]!;
  const y = 362;
  scene(x, y, COL_W, 120);
  kicker(x, y + 128, x + COL_W, place, source);
  const head = wrapText(headline, COL_W, 3).slice(0, 2);
  drawLines(x, y + 146, head, 3, INK, 22, true);
  const sum = wrapText(summary, COL_W, 2).slice(0, 3);
  drawLines(x, y + 194, sum, 2, SLATE, 14);
}

function wideCard(x: number, scene: (x: number, y: number, w: number, h: number) => void, place: string, source: string, headline: string, summary: string): void {
  const y = 610;
  scene(x, y, 180, 180);
  const tx = x + 192;
  drawText(tx, y + 8, place, 2, CRIMSON, true);
  drawTextRight(x + 488 - 8, y + 8, source, 2, SLATE, true);
  const head = wrapText(headline, 288, 3).slice(0, 2);
  drawLines(tx, y + 26, head, 3, INK, 22, true);
  const sum = wrapText(summary, 288, 2).slice(0, 4);
  drawLines(tx, y + 74, sum, 2, SLATE, 14);
}

const BRIEFS: string[] = [
  "Houthi strike kills Syria's navy chief in Saudi Arabia",
  "Kremlin's fake Burnham-Macron transcript denounced",
  "EU said to release 1.8bn euros for Ukraine defence",
  "Europe vows tougher clampdown on Russia's shadow fleet",
  "Nepal declares August flood missing dead",
  "Philippine VP testifies at impeachment trial",
  "Canadian pilot drops leaflets over Havana",
  "Italy holds 24-hour general strike",
  "M5.5 quake hits Corum, Turkey; felt in Ankara",
  "UN: keep human control of nuclear arms amid AI fear",
  "Drone hits UN and aid building in Nyala, Sudan",
  "Gambia votes; Barrow seeks a third term",
  "Senegal asks TikTok to curb deadly boat-crossing posts",
];

function drawBriefs(): void {
  const y0 = 798;
  drawText(MARGIN, y0 + 4, 'AROUND THE WORLD — IN BRIEF', 2, INK, true);
  drawTextRight(1000, y0 + 4, '13 MORE STORIES', 2, CRIMSON, true);
  fillRect(MARGIN, y0 + 26, 976, 2, INK);
  const perCol = [5, 4, 4];
  let idx = 0;
  for (let c = 0; c < 3; c++) {
    const x = COL_X[c]!;
    for (let r = 0; r < perCol[c]!; r++) {
      const text = BRIEFS[idx++]!;
      const lines = wrapText(text, COL_W - 16, 2).slice(0, 2);
      const by = y0 + 38 + r * 30;
      drawText(x, by, '•', 2, CRIMSON, true);
      drawLines(x + 16, by, lines, 2, INK, 14);
    }
  }
}

function drawPage(): void {
  fill(PAPER);

  // Top rule + masthead: the date is the biggest thing on the page.
  fillRect(0, 0, W, 6, CRIMSON);
  drawTextCentred(512, 16, 'THE WORLD IN ONE DAY', 2, CRIMSON, true);
  drawTextCentred(512, 36, 'FRIDAY 4 DECEMBER 2026', 7, INK, true);
  drawTextCentred(512, 90, 'Six stories that defined the day — and the world in brief', 2, SLATE);
  fillRect(MARGIN, 108, 976, 2, INK);

  // Hero: the Fujian tunnel fire, full width.
  sceneTunnel(MARGIN, 114, 976, 150);
  kicker(MARGIN, 272, 1000, 'CHINA • FUJIAN', 'CCTV / XINHUA');
  drawText(MARGIN, 290, '26 KILLED IN FUJIAN TUNNEL FIRE', 4, INK, true);
  drawText(MARGIN, 324, 'A truck caught fire late Friday in the Jikeng Tunnel, trapping cars in smoke.', 2, SLATE);

  // Three leads.
  leadCard(0, sceneSarov, 'RUSSIA • SAROV', 'AP', 'Sarov: blast kills 5', "Blast at Russia's nuclear arms centre; no radiation leaked, officials say.");
  leadCard(1, scenePapua, 'INDONESIA • PAPUA', 'AP', 'Papua toll rises to 62', '39 dead in Wamena as unrest spreads; 11,111 displaced.');
  leadCard(2, sceneGaza, 'GAZA', 'AP', 'Gaza force may enter in a month', 'International force could deploy within 30 days, starting in Rafah.');

  // Two wide leads.
  wideCard(MARGIN, sceneGonzalez, 'VENEZUELA', 'AP', 'Gonzalez returns from exile', 'Opposition leader, widely seen as the election winner, comes home after years abroad.');
  wideCard(512, sceneSydney, 'AUSTRALIA', 'REUTERS', 'Sydney bakes at 39°C', 'First major heatwave of summer; total fire bans as suburbs top 40°C.');

  // The world in brief.
  drawBriefs();

  // Footer: the date rule and the sources, on the record.
  fillRect(MARGIN, 986, 976, 2, INK);
  drawText(MARGIN, 992, 'All events happened or were first reported on Friday 4 December 2026.', 2, INK);
  drawText(MARGIN, 1007, 'Sources: AP, Reuters, CCTV/Xinhua, Just Security. Drawn from reports.', 2, SLATE);
}

function main(): void {
  drawPage();
  const png = encodePng();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'entry.png'), png);
  console.log(`wrote entry.png: ${png.length} bytes, ${W}x${H} (limit 1048576 bytes, 1024x1024)`);
}

main();
