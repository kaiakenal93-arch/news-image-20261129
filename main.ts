// main.ts — news-image-20261129 v2 "EDISI HASIL".
// Sunday 29 November 2026, the COMPLETE day: results edition (Spain
// results, OPEC+ decision, F1 Qatar GP, Davis Cup final, Cygnus launch,
// Swiss results). 30 stories in 10 regions, big readable type, UTC strip,
// simple world map with 13 pins, date-check box, numbers panel.
// Single Node program (stdlib only): draws a 1024x1024 newspaper page
// with real anti-aliased type from ./font.ts and writes /output/entry.png.
// No network, no clock, no randomness — two runs are byte-identical.

import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { measure, wrap, drawText } from "./font.ts";
import type { Face, RGB } from "./font.ts";

const W = 1024;
const H = 1024;

// ---- palette ----
const PAPER: RGB = [251, 250, 244];
const INK: RGB = [17, 17, 17];
const WHITE: RGB = [255, 255, 255];
const RED: RGB = [179, 32, 44];
const NAVY: RGB = [20, 38, 74];
const GREY: RGB = [110, 110, 108];
const LIGHTGREY: RGB = [205, 203, 196];
const BLACK: RGB = [0, 0, 0];
const PALE: RGB = [207, 207, 207];
const OCEAN: RGB = [214, 228, 236];
const LAND: RGB = [216, 210, 192];
const LANDLINE: RGB = [138, 133, 120];

// ---- framebuffer ----
const fb = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  fb[i * 3] = PAPER[0]; fb[i * 3 + 1] = PAPER[1]; fb[i * 3 + 2] = PAPER[2];
}
let truncations = 0;

function dot(x: number, y: number, c: RGB): void {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const o = (y * W + x) * 3;
  fb[o] = c[0]; fb[o + 1] = c[1]; fb[o + 2] = c[2];
}
function block(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(W, Math.round(x + w)), y1 = Math.min(H, Math.round(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const o = (yy * W + xx) * 3;
      fb[o] = c[0]; fb[o + 1] = c[1]; fb[o + 2] = c[2];
    }
  }
}
function frame(x: number, y: number, w: number, h: number, t: number, c: RGB): void {
  block(x, y, w, t, c); block(x, y + h - t, w, t, c);
  block(x, y, t, h, c); block(x + w - t, y, t, h, c);
}
function hline(x0: number, x1: number, y: number, c: RGB): void {
  block(Math.min(x0, x1), y, Math.abs(x1 - x0), 1, c);
}
function vline(x: number, y0: number, y1: number, c: RGB): void {
  block(x, Math.min(y0, y1), 1, Math.abs(y1 - y0), c);
}
// Bresenham segment.
function seg(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  let ax = Math.round(x0), ay = Math.round(y0);
  const bx = Math.round(x1), by = Math.round(y1);
  const dx = Math.abs(bx - ax), dy = -Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
  let e = dx + dy;
  for (;;) {
    dot(ax, ay, c);
    if (ax === bx && ay === by) break;
    const e2 = 2 * e;
    if (e2 >= dy) { e += dy; ax += sx; }
    if (e2 <= dx) { e += dx; ay += sy; }
  }
}
function disc(cx: number, cy: number, r: number, c: RGB): void {
  const rr = Math.round(r);
  for (let yy = -rr; yy <= rr; yy++) {
    for (let xx = -rr; xx <= rr; xx++) {
      if (xx * xx + yy * yy <= rr * rr) dot(Math.round(cx) + xx, Math.round(cy) + yy, c);
    }
  }
}
function ring(cx: number, cy: number, r: number, c: RGB): void {
  const rr = Math.round(r);
  for (let a = 0; a < 360; a += 2) {
    const t = (a * Math.PI) / 180;
    dot(Math.round(cx + rr * Math.cos(t)), Math.round(cy + rr * Math.sin(t)), c);
  }
}
// Scanline polygon fill (vertices as [x, y] pairs, integer screen coords).
function polyfill(pts: [number, number][], c: RGB): void {
  let ymin = H, ymax = 0;
  for (const [, y] of pts) { ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); }
  for (let y = Math.max(0, ymin); y <= Math.min(H - 1, ymax); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.max(0, Math.ceil(xs[k])), b = Math.min(W - 1, Math.floor(xs[k + 1]));
      for (let x = a; x <= b; x++) dot(x, y, c);
    }
  }
}
function polyline(pts: [number, number][], c: RGB): void {
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    seg(x0, y0, x1, y1, c);
  }
}

// ---- text helpers (every draw counts missing glyphs as truncations) ----
function put(x: number, baseline: number, s: string, face: Face, size: number, c: RGB): number {
  const r = drawText(fb, W, H, Math.round(x), Math.round(baseline), s, face, size, c);
  truncations += r.missing;
  return r.w;
}
function putCentred(cx: number, baseline: number, s: string, face: Face, size: number, c: RGB): void {
  put(cx - measure(s, face, size) / 2, baseline, s, face, size, c);
}
function putRight(x1: number, baseline: number, s: string, face: Face, size: number, c: RGB): void {
  put(x1 - measure(s, face, size), baseline, s, face, size, c);
}
// Wrapped paragraph; lines beyond maxLines count as truncations and are cut.
function para(x: number, firstBase: number, lh: number, s: string, face: Face, size: number, maxW: number, maxLines: number, c: RGB): void {
  const lines = wrap(s, face, size, maxW);
  if (lines.length > maxLines) truncations += lines.length - maxLines;
  for (let i = 0; i < Math.min(lines.length, maxLines); i++) {
    put(x, firstBase + i * lh, lines[i], face, size, c);
  }
}

// ---- PNG encoder (filter 0, zlib level 9; deterministic) ----
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(fb.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- content (all figures verified against research-29nov-v2.md) ----
type Hero = { n: number; place: string; head: string; body: string; stat: string; src: string; band: RGB };
const HEROES: Hero[] = [
  { n: 1, place: "MADRID · SPAIN DECIDES", head: "PP wins Spain, Sanchez concedes",
    body: "Provisional, 95.5% counted: PP 133 seats (32.5%), PSOE 115, Vox 52. Right bloc 187 beats the 176 majority; turnout 79.44%.",
    stat: "PP 133 · PSOE 115 · VOX 52 — BLOC 187", src: "REUTERS · INTERIOR MINISTRY · PROVISIONAL", band: RED },
  { n: 2, place: "VIENNA · OIL", head: "OPEC+ freezes output, quotas put off to June",
    body: "Q1 2027 targets unchanged; capacity review delayed after Iraq challenge (assessed 4.9m b/d, claims 5.2m). No 2027 quotas published.",
    stat: "Q1 2027 UNCHANGED · DECISION 6 JUNE 2027", src: "REUTERS · OPEC STATEMENT", band: NAVY },
  { n: 3, place: "LUSAIL · QATAR GP", head: "Antonelli wins Qatar as debris ruins Russell",
    body: "Antonelli (Mercedes) 1:23:58.209, 57 laps, his 10th win of the season. Russell 2nd, +31.476, after ~10s lost clearing debris at his 2nd stop.",
    stat: "ANTONELLI 1:23:58.209 · RUSSELL +31.476", src: "REUTERS · FIA", band: [15, 122, 61] },
];

type Mid = { place: string; head: string; body: string; stat: string; src: string };
const MIDS: Mid[] = [
  { place: "BOLOGNA", head: "Italy win Davis Cup, fourth straight", body: "Musetti wins two points; Italy beat Spain 2–1 in the final.", stat: "ITALY 2–1 SPAIN", src: "REUTERS · ATP" },
  { place: "TAIPEI", head: "Taiwan count ends, referendum passes", body: "Yes wins 7,434,677–4,557,768; KMT 11 mayors, DPP 10.", stat: "7,434,677 YES", src: "CEC · REUTERS" },
  { place: "STRAIT OF HORMUZ", head: "Iran navy claims tanker hit a mine", body: "Artesh says a tanker hit a mine; CENTCOM disputes it.", stat: "CLAIM — UNVERIFIED", src: "ANADOLU · ANI" },
  { place: "TEL AVIV", head: "Netanyahu–Eisenkot unity talks collapse", body: "Kirya meeting ends with no deal and no more talks.", stat: "BLOCS 53 VS 48", src: "CNN · REUTERS" },
  { place: "KYIV", head: "Zelenskyy rejects Trump deal", body: "No deal that makes Ukraine pay for Russia's war.", stat: "TALKS RESUME DEC", src: "AL JAZEERA · BBC" },
  { place: "YANGON", head: "Myanmar toll reaches 59", body: "Tally: 21 at a wedding, 9 at a market, 29 at schools.", stat: "59 KILLED", src: "YONHAP · BBC" },
  { place: "BERN", head: "Swiss ease arms exports, 54.3%", body: "1,439,715 yes, 1,212,223 no; exports to 36 partners at war.", stat: "54.3% YES", src: "REUTERS · FSO" },
  { place: "QUITO", head: "Ecuador votes, no results yet", body: "13.8m pick 222 mayors; CNE runs no quick count.", stat: "13.8M VOTERS", src: "REUTERS · AP" },
  { place: "CAPE CANAVERAL", head: "Cygnus launches 4,990 kg to the ISS", body: "Falcon 9 lifts off 15:47 UTC; booster lands; arrival Dec 1.", stat: "4,990 KG CARGO", src: "NASA SPACEFLIGHT" },
  { place: "CHRISTCHURCH", head: "New Zealand lead India by 243", body: "Jurel 88 saves India; Conway 51, Ravindra 46*.", stat: "NZ 356 & 133/3", src: "CRICBUZZ" },
];

type Brief = { text: string; src: string };
const BRIEFS: Brief[] = [
  { text: "Gaza toll: 8 killed Sunday — 5 in Khan Younis, 3 in Gaza City", src: "AP" },
  { text: "Philippines challenges Chinese research vessel off Ilocos Norte", src: "Reuters" },
  { text: "Lebanon: 1 killed, 7 injured in Israeli strikes Sunday", src: "Health Min" },
  { text: "Pakistan sends troops to Saudi Arabia, announced Sunday", src: "Reuters" },
  { text: "Crete migrant surge: 1,000+ rescued Sat, 190 Sun", src: "Reuters" },
  { text: "Ukraine restricts reporting on Russian strike damage", src: "ANI" },
  { text: "Iran used Starlink in attacks on US forces, report says", src: "WaPo" },
  { text: "Afghanistan school blast: 10 students killed, 100+ injured in Kunar", src: "BBC" },
  { text: "OpenAI counter-sues Apple over trade secrets", src: "BBC" },
  { text: "UK government confirms cyber attack; pension systems offline", src: "BBC" },
  { text: "Google halts 'illegal construction' of Belgian AI data centre", src: "BBC" },
  { text: "Mike Love, Beach Boys co-founder, dies aged 85", src: "AP" },
  { text: "Ohio State 45–0 Michigan — record shutout, first since 1962", src: "USA Today" },
  { text: "NFL Sunday: Giants 34–30 Colts; Texans 26–23 Ravens in OT", src: "Sportradar" },
  { text: "Arsenal 2–2 Man City: Timber 83' rescues leaders, 6 pts clear", src: "Reuters" },
  { text: "US weather: 63m+ under alerts Sunday; 1,600+ flights delayed", src: "CBS" },
  { text: "DRC Ebola toll passes 6,000: 6,025 dead, 12,254 cases", src: "Reuters" },
];

const NUMBERS: [string, string][] = [
  ["187", "RIGHT-BLOC SEATS, SPAIN"],
  ["7,434,677", "REFERENDUM YES, TAIWAN"],
  ["4,990", "KG CARGO, CYGNUS"],
  ["59", "MYANMAR TOLL"],
  ["6,025", "DRC EBOLA DEATHS"],
  ["63,000,000", "AMERICANS UNDER ALERTS"],
];

const CHIPS: [string, number, RGB][] = [
  ["WORLD", 1, NAVY], ["EUROPE", 4, [31, 95, 168]], ["ASIA-PACIFIC", 4, [14, 122, 95]],
  ["MIDDLE EAST", 6, RED], ["AMERICAS", 2, [122, 74, 158]], ["AFRICA", 1, [199, 127, 26]],
  ["BUSINESS", 1, [68, 68, 68]], ["SPORT", 6, [15, 122, 61]], ["SCIENCE/TECH", 4, [91, 106, 191]],
  ["WEATHER", 1, [42, 157, 143]],
];

const UTC_LINES = [
  "03:03  ZELENSKYY REJECTS DEAL   ·   05:18  PHILIPPINES VESSEL   ·   08:00  SPAIN POLLS OPEN   ·   13:00  OPEC+ MEETS",
  "15:47  CYGNUS LAUNCHES   ·   16:00  F1 QATAR GP   ·   ~20:00  SPAIN: PP WINS, SANCHEZ CONCEDES",
];

const DATECHECK: string[] = [
  "NOT 29 NOV: Palmeiras 1–0 Estudiantes (Sat 28) · Honduras bus crash (Sat 28)",
  "Brazil storms, 8 dead (25–26 Nov) · Uganda Ebola trial (Fri 27) · S&P SA upgrade (Fri 27)",
  "NOT YET: Ecuador results (no quick count) · Spain count provisional, 95.5%",
  "NFL late games + NBA/NHL Sunday finals not yet final at 22:30 UTC cutoff",
  "CORRECTED: Netanyahu–Eisenkot met at the Kirya, Tel Aviv — not Dan Accadia, Herzliya",
  "Gaza Sunday toll is AP 8, not TRT 10 · Davis Cup: Italy won 2–1, not Spain",
  "BORDERLINE: Mike Love died Sat evening US (~01:16 UTC Sun) · Hormuz Sat 19:30 UTC",
];

// ---- top bar, masthead, chips, UTC strip ----
function drawTop(): void {
  block(0, 0, W, 24, BLACK);
  put(12, 17, "30 STORIES · 10 REGIONS · RESULTS EDITION", "sansbold", 12, WHITE);
  putRight(1012, 17, "SUNDAY 29 NOVEMBER 2026 · ALL TIMES UTC", "sansbold", 12, WHITE);
  block(12, 30, 1000, 3, RED);
  putCentred(512, 104, "Sunday 29 November 2026", "masthead", 76, INK);
  putCentred(512, 132, "Spain decides, OPEC+ freezes, Antonelli wins in Qatar — the complete day, results included", "serif", 16, INK);
  block(12, 140, 1000, 2, INK);
}
function drawChips(): void {
  let total = 0;
  for (const [name, n] of CHIPS) total += measure(name + "  " + n, "sansbold", 11) + 16;
  total += (CHIPS.length - 1) * 6;
  let x = Math.round((W - total) / 2);
  for (const [name, n, col] of CHIPS) {
    const w = Math.round(measure(name + "  " + n, "sansbold", 11)) + 16;
    block(x, 144, w, 24, col);
    putCentred(x + w / 2, 160, name + "  " + n, "sansbold", 11, WHITE);
    x += w + 6;
  }
}
function drawUtc(): void {
  block(12, 174, 1000, 38, BLACK);
  putCentred(512, 190, UTC_LINES[0], "sansbold", 12, WHITE);
  putCentred(512, 208, UTC_LINES[1], "sansbold", 12, WHITE);
}

// ---- heroes (3 columns, no drawn scenes — type-led) ----
function drawHeroes(): void {
  const cols = [12, 350, 688];
  for (let i = 0; i < HEROES.length; i++) {
    const h = HEROES[i], x = cols[i];
    block(x, 220, 324, 6, h.band);
    put(x, 246, h.place, "sansbold", 11, RED);
    disc(x + 310, 240, 13, BLACK);
    putCentred(x + 310, 246, String(h.n), "serif", 18, WHITE);
    para(x, 276, 28, h.head, "serif", 25, 324, 2, INK);
    para(x, 330, 18, h.body, "sans", 13, 324, 3, INK);
    block(x, 378, 324, 22, BLACK);
    putCentred(x + 162, 394, h.stat, "sansbold", 11, WHITE);
    put(x, 414, h.src, "sans", 10, GREY);
    if (i < 2) vline(cols[i] + 332, 220, 420, LIGHTGREY);
  }
}

// ---- numbers panel (6 figures, 6 distinct stories) ----
function drawNumbers(): void {
  block(12, 428, 1000, 56, BLACK);
  const cw = 1000 / 6;
  for (let i = 0; i < NUMBERS.length; i++) {
    const cx = 12 + cw * i + cw / 2;
    putCentred(cx, 462, NUMBERS[i][0], "serif", 24, WHITE);
    putCentred(cx, 478, NUMBERS[i][1], "sans", 10, PALE);
    if (i > 0) vline(Math.round(12 + cw * i), 436, 476, [90, 90, 90]);
  }
}

// ---- mids (5 columns x 2 rows; stat strip carries figure + source) ----
function drawMids(): void {
  const rows = [492, 598];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 5; c++) {
      const m = MIDS[r * 5 + c];
      const x = 12 + c * 200, y0 = rows[r];
      put(x, y0 + 12, m.place, "sansbold", 10, RED);
      para(x, y0 + 31, 20, m.head, "serif", 16, 192, 2, INK);
      para(x, y0 + 67, 14, m.body, "sans", 12, 192, 2, INK);
      block(x, y0 + 86, 192, 13, BLACK);
      put(x + 4, y0 + 96, m.stat, "sansbold", 9, WHITE);
      putRight(x + 188, y0 + 96, m.src, "sans", 8, PALE);
      if (c < 4) vline(x + 196, y0 + 4, y0 + 99, LIGHTGREY);
    }
    if (r === 0) hline(12, 1012, 594, LIGHTGREY);
  }
}

// ---- simple world map (equirectangular, lon/lat blobs) + 13 pins ----
const MAP_X = 12, MAP_W = 448, MAP_Y = 718, MAP_H = 54;
const LON0 = -170, LON1 = 190, LAT0 = 75, LAT1 = -58;
function mx(lon: number): number { return MAP_X + ((lon - LON0) / (LON1 - LON0)) * MAP_W; }
function my(lat: number): number { return MAP_Y + ((LAT0 - lat) / (LAT0 - LAT1)) * MAP_H; }
type LonLat = [number, number];
const LANDMASSES: LonLat[][] = [
  // North America
  [[-168, 66], [-150, 70], [-135, 69], [-125, 71], [-115, 68], [-105, 69], [-95, 69], [-85, 66], [-78, 62], [-70, 58], [-60, 55], [-55, 52], [-60, 47], [-65, 44], [-70, 42], [-75, 38], [-76, 35], [-80, 32], [-81, 26], [-84, 30], [-87, 30], [-90, 21], [-92, 15], [-95, 16], [-97, 20], [-100, 23], [-105, 23], [-110, 24], [-114, 29], [-120, 34], [-124, 40], [-124, 48], [-130, 54], [-135, 58], [-145, 60], [-155, 58], [-162, 55], [-168, 60]],
  // South America
  [[-79, 9], [-72, 12], [-64, 10], [-58, 6], [-52, 4], [-48, 0], [-42, -3], [-38, -8], [-40, -15], [-42, -22], [-48, -27], [-52, -32], [-58, -35], [-62, -38], [-66, -40], [-68, -45], [-70, -50], [-73, -48], [-73, -40], [-72, -32], [-71, -25], [-70, -18], [-75, -15], [-79, -8], [-80, -3], [-80, 3]],
  // Africa
  [[-17, 15], [-16, 20], [-11, 27], [-6, 33], [-1, 35], [5, 37], [10, 37], [15, 32], [20, 32], [25, 31], [30, 31], [32, 30], [35, 28], [38, 22], [40, 15], [43, 12], [48, 11], [51, 11], [50, 5], [46, 0], [42, -5], [40, -12], [36, -18], [33, -25], [30, -30], [26, -33], [20, -35], [17, -32], [14, -28], [12, -22], [13, -15], [12, -8], [9, -2], [9, 4], [6, 4], [0, 6], [-7, 4], [-12, 7], [-16, 10]],
  // Eurasia (perimeter traced clockwise from Iberia)
  [[-10, 36], [-2, 44], [-4, 48], [0, 51], [5, 53], [8, 57], [10, 59], [18, 56], [21, 55], [24, 59], [28, 60], [30, 62], [25, 65], [20, 70], [30, 70], [40, 67], [50, 69], [60, 70], [70, 72], [80, 73], [90, 75], [100, 76], [110, 76], [120, 73], [130, 72], [140, 72], [150, 70], [160, 68], [170, 66], [178, 65], [170, 62], [162, 60], [158, 53], [152, 49], [146, 44], [142, 40], [138, 37], [133, 35], [129, 34], [127, 36], [126, 39], [122, 38], [120, 34], [118, 31], [115, 27], [112, 22], [109, 18], [106, 13], [104, 9], [101, 7], [100, 10], [98, 14], [96, 16], [93, 19], [91, 22], [88, 22], [86, 20], [84, 18], [82, 16], [80, 13], [77, 10], [75, 13], [73, 18], [71, 21], [68, 23], [66, 25], [62, 25], [59, 25], [57, 26], [56, 27], [54, 27], [52, 28], [50, 29], [48, 30], [46, 29], [44, 29], [42, 28], [40, 30], [38, 32], [36, 36], [33, 36], [30, 36], [27, 37], [24, 38], [22, 38], [20, 40], [18, 40], [16, 41], [14, 42], [12, 44], [10, 44], [8, 44], [5, 43], [3, 42], [0, 40], [-2, 37], [-6, 36], [-9, 36]],
  // Australia
  [[113, -22], [114, -28], [115, -34], [118, -35], [124, -33], [129, -32], [132, -32], [135, -35], [138, -35], [140, -38], [144, -38], [147, -39], [150, -37], [153, -32], [153, -27], [151, -24], [148, -20], [146, -19], [144, -15], [142, -11], [140, -17], [139, -17], [136, -15], [135, -12], [132, -12], [130, -13], [127, -14], [124, -16], [121, -18], [118, -20], [115, -21]],
  // UK, Japan, New Zealand, Madagascar, Sumatra, Borneo, New Guinea
  [[-5, 50], [-3, 53], [-5, 56], [-3, 58], [-1, 57], [0, 53], [1, 51], [-2, 50]],
  [[130, 31], [132, 33], [135, 34], [138, 35], [140, 38], [141, 41], [143, 43], [145, 44], [142, 44], [140, 40], [139, 37], [136, 35], [133, 34], [131, 32]],
  [[167, -45], [170, -43], [173, -41], [175, -38], [177, -38], [175, -40], [172, -43], [168, -46]],
  [[44, -16], [47, -15], [50, -16], [49, -20], [46, -24], [44, -25], [43, -21]],
  [[95, 5], [98, 2], [101, -1], [104, -4], [106, -6], [103, -3], [100, 1], [97, 4]],
  [[109, 1], [111, 3], [114, 4], [117, 2], [119, -1], [117, -3], [114, -3], [111, -2], [109, 0]],
  [[131, -1], [134, -3], [137, -4], [141, -5], [145, -6], [148, -8], [150, -9], [147, -9], [144, -8], [141, -6], [138, -4], [135, -2], [132, -1]],
];
// [lon, lat, vertical nudge] — nudges keep adjacent pins legible.
const PINS: [number, number, number][] = [
  [-3.7, 40.4, 0], [51.5, 25.5, -12], [11.3, 44.5, 0], [56.5, 26.5, 12],
  [121.6, 25.0, -12], [96.2, 16.8, 0], [120.6, 18.2, 12], [34.5, 31.5, 8],
  [34.8, 32.1, -8], [-78.5, -0.2, 6], [-80.6, 28.4, -6], [172.6, -43.5, -3], [25.1, 35.3, -10],
];
function drawMap(): void {
  put(12, 714, "WHERE IT HAPPENED — 13 PLACES", "sansbold", 10, INK);
  block(12, MAP_Y, MAP_W, MAP_H, OCEAN);
  for (const mass of LANDMASSES) {
    const pts: [number, number][] = mass.map(([lo, la]) => [Math.round(mx(lo)), Math.round(my(la))]);
    polyfill(pts, LAND);
    polyline(pts, LANDLINE);
  }
  frame(12, MAP_Y, MAP_W, MAP_H, 1, GREY);
  PINS.forEach(([lo, la, dy], i) => {
    const cx = mx(lo), cy = my(la) + dy;
    disc(cx, cy, 6, RED);
    ring(cx, cy, 6, WHITE);
    putCentred(cx, cy + 3, String(i + 1), "sansbold", 8, WHITE);
  });
  put(12, 788, "1 Madrid · 2 Lusail · 3 Bologna · 4 Hormuz · 5 Taipei · 6 Yangon · 7 Ilocos Norte", "sans", 10, INK);
  put(12, 800, "8 Gaza City · 9 Tel Aviv · 10 Quito · 11 Cape Canaveral · 12 Christchurch · 13 Heraklion", "sans", 10, INK);
}

// ---- date-check box ----
function drawDateCheck(): void {
  frame(476, 706, 536, 100, 2, RED);
  put(484, 722, "DATE CHECK — SUNDAY 29 NOVEMBER 2026", "sansbold", 12, RED);
  DATECHECK.forEach((line, i) => put(484, 736 + i * 11, line, "sans", 10.5, INK));
}

// ---- briefs (17, two columns, every one sourced) ----
function drawBriefs(): void {
  put(12, 824, "THE REST OF THE DAY — 17 MORE STORIES", "sansbold", 12, INK);
  block(12, 830, 1000, 2, RED);
  const left = BRIEFS.slice(0, 9), right = BRIEFS.slice(9);
  const cols: [Brief[], number][] = [[left, 12], [right, 524]];
  for (const [list, x] of cols) {
    list.forEach((b, i) => {
      const y = 850 + i * 19;
      disc(x + 3, y - 4, 2, RED);
      const w = put(x + 10, y, b.text, "sans", 13, INK);
      put(x + 10 + w + 4, y, "(" + b.src + ")", "sans", 11, GREY);
    });
  }
}

// ---- footer: how-sure key + sources ----
function drawFooter(): void {
  let x = 12;
  x += put(x, 1014, "HOW SURE:", "sansbold", 9, INK);
  const keys: [string, RGB][] = [["OFFICIAL", [15, 122, 61]], ["REPORTED", [31, 95, 168]], ["CLAIM", RED]];
  for (const [label, col] of keys) {
    block(x + 8, 1006, 8, 8, col);
    x += put(x + 20, 1014, label, "sans", 9, INK) + 20;
  }
  put(x + 8, 1014, "·  Sources: Reuters · AP · BBC · CEC · Yonhap · Al Jazeera · NASA · FIA · ATP · Cricbuzz", "sans", 9, GREY);
}

// ---- build ----
drawTop();
drawChips();
drawUtc();
drawHeroes();
drawNumbers();
drawMids();
drawMap();
drawDateCheck();
drawBriefs();
drawFooter();

const png = encodePNG();
mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.png", png);
console.log(`STORIES: ${HEROES.length + MIDS.length + BRIEFS.length}`);
console.log(`TRUNCATIONS: ${truncations}`);
console.log(`BYTES: ${png.length}`);
