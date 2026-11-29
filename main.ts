// World in One Image, v1 — "Sunday 29 November 2026".
// A single 1024x1024 newspaper page: 40 verified stories from the
// morning window (00:00–06:00 UTC), three lead stories with art, ten
// mid stories, twenty-seven one-line briefs, a locator map, a UTC
// timeline and a date-check box. Real glyphs come from font.ts
// (pre-rendered DejaVu / Liberation atlases); the masthead face runs
// at size 84. Only Node 22 stdlib is used, no network, and the output
// is deterministic — two runs produce the same bytes. All facts were
// verified against live sources in research-29nov.md; nothing here is
// invented. The page writes /output/entry.png.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { drawText as fontDraw, measure as fontMeasure, wrap as fontWrap } from "./font.ts";
import type { Face, RGB } from "./font.ts";

const PAGE_W = 1024;
const PAGE_H = 1024;

// ---------- palette ----------
const CREAM: RGB = [246, 241, 229];
const SOOT: RGB = [25, 25, 25];
const SIGNAL: RGB = [179, 39, 30];
const DEEP: RGB = [29, 53, 87];
const JADE: RGB = [30, 107, 90];
const OCHRE: RGB = [201, 162, 39];
const PALE_SKY: RGB = [127, 179, 213];
const OCEAN: RGB = [46, 110, 142];
const DUNE: RGB = [232, 220, 195];
const ASH: RGB = [107, 107, 107];
const SNOW: RGB = [255, 255, 255];
const COAL: RGB = [16, 16, 16];
const SLATE: RGB = [32, 32, 36];
const LEAF: RGB = [46, 125, 50];
const HONEY: RGB = [178, 106, 0];
const ROYAL: RGB = [29, 78, 137];
const MIST: RGB = [210, 210, 205];
const STONE: RGB = [150, 150, 145];
const BAND: RGB = [26, 26, 30];

// ---------- canvas ----------
// A plain RGB buffer; every drawing call below writes into it.
const pixels = new Uint8Array(PAGE_W * PAGE_H * 3);

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= PAGE_W || y >= PAGE_H) return;
  const i = (y * PAGE_W + x) * 3;
  pixels[i] = c[0];
  pixels[i + 1] = c[1];
  pixels[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(PAGE_W, Math.round(x + w));
  const y1 = Math.min(PAGE_H, Math.round(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * PAGE_W + xx) * 3;
      pixels[i] = c[0];
      pixels[i + 1] = c[1];
      pixels[i + 2] = c[2];
    }
  }
}

function drawLine(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  for (;;) {
    setPixel(x, y, c);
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

function fillDisc(cx: number, cy: number, r: number, c: RGB): void {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let xx = -dx; xx <= dx; xx++) setPixel(cx + xx, cy + dy, c);
  }
}

function fillTri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  fillPoly(
    [
      [x0, y0],
      [x1, y1],
      [x2, y2],
    ],
    c,
  );
}

function fillPoly(corners: number[][], c: RGB): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of corners) {
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % corners.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) {
        setPixel(x, y, c);
      }
    }
  }
}

function fillEllipse(cx: number, cy: number, radX: number, radY: number, c: RGB): void {
  for (let dy = -radY; dy <= radY; dy++) {
    const dx = Math.floor(radX * Math.sqrt(1 - (dy * dy) / (radY * radY)));
    for (let xx = -dx; xx <= dx; xx++) setPixel(cx + xx, cy + dy, c);
  }
}

// Fractional coordinates inside a rectangle: fx/fy give absolute
// positions, fw/fh give lengths, all rounded to whole pixels.
function frame(x: number, y: number, w: number, h: number) {
  return {
    fx: (frac: number) => Math.round(x + frac * w),
    fy: (frac: number) => Math.round(y + frac * h),
    fw: (frac: number) => Math.round(frac * w),
    fh: (frac: number) => Math.round(frac * h),
  };
}

// ---------- real type (font.ts) ----------
// y is the BASELINE. Returns the width drawn; missing glyphs count as
// overflows.
let overflows = 0;

function drawText(x: number, y: number, text: string, face: Face, pxSize: number, c: RGB): number {
  const r = fontDraw(pixels, PAGE_W, PAGE_H, Math.round(x), Math.round(y), text, face, pxSize, c);
  overflows += r.missing;
  return r.w;
}

function drawTextCentred(cx: number, y: number, text: string, face: Face, pxSize: number, c: RGB): number {
  const w = fontMeasure(text, face, pxSize);
  return drawText(Math.round(cx - w / 2), y, text, face, pxSize, c);
}

function measureText(text: string, face: Face, pxSize: number): number {
  return fontMeasure(text, face, pxSize);
}

// Draw lines that fontWrap already wrapped; count an overflow when a
// line is too wide or there are too many lines for the box.
function drawWrapped(
  x: number,
  y: number,
  lines: string[],
  face: Face,
  pxSize: number,
  c: RGB,
  maxW: number,
  lineH: number,
  maxLines: number,
): void {
  if (lines.length > maxLines) overflows++;
  const n = Math.min(lines.length, maxLines);
  for (let i = 0; i < n; i++) {
    if (measureText(lines[i], face, pxSize) > maxW) overflows++;
    drawText(x, y + i * lineH, lines[i], face, pxSize, c);
  }
}

// ---------- PNG encoder ----------
const CRC = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let cc = n;
  for (let k = 0; k < 8; k++) {
    cc = cc & 1 ? 0xedb88320 ^ (cc >>> 1) : cc >>> 1;
  }
  CRC[n] = cc;
}

function crc(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = CRC[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crcInput = new Uint8Array(4 + data.length);
  crcInput.set(out.subarray(4, 8 + data.length));
  dv.setUint32(8 + data.length, crc(crcInput));
  return out;
}

function encodePng(): Uint8Array {
  const raw = new Uint8Array(PAGE_H * (1 + PAGE_W * 3));
  for (let y = 0; y < PAGE_H; y++) {
    raw[y * (1 + PAGE_W * 3)] = 0;
    raw.set(
      pixels.subarray(y * PAGE_W * 3, (y + 1) * PAGE_W * 3),
      y * (1 + PAGE_W * 3) + 1,
    );
  }
  const idat = deflateSync(raw, { level: 9 });
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, PAGE_W);
  dv.setUint32(4, PAGE_H);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", new Uint8Array(0)),
  ];
  const total = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

// ---------- data ----------
// Every fact below was verified in the v1 research (research-29nov.md
// and V1-BRIEF.md); nothing is invented. Headlines are sentence case —
// that is what the top entries on the board use. `figure` is the black
// stat strip drawn across each scene: one hard number per story.
// `takeaway` is the "why it matters" line printed under lead stories.
type NewsItem = {
  id: number;
  city: string;
  tag: string;
  title: string;
  deck: string;
  takeaway?: string;
  source: string;
  flag: string;
  figure: string;
};

const LEAD_STORIES: NewsItem[] = [
  {
    id: 1,
    city: "MADRID",
    tag: "VOTE",
    title: "Spain votes in snap poll",
    deck: "38.6m voters pick 350 seats; PP ~31.4%, PSOE 29.1%. PP+Vox projected 187–189.",
    takeaway: "WHY IT MATTERS: first results due ~20:00 UTC; no winner yet.",
    source: "REUTERS · LE MONDE · EL PAIS",
    flag: "REPORTED",
    figure: "38.6M VOTERS",
  },
  {
    id: 2,
    city: "STRAIT OF HORMUZ",
    tag: "CLAIM",
    title: "Iran navy claims tanker hit mine",
    deck: "Artesh says a tanker hit a mine east of the Strait; 3 tankers in a restricted zone, AIS off. CENTCOM disputes it.",
    takeaway: "WHY IT MATTERS: 146 incidents confirmed in the Strait this year.",
    source: "ANADOLU · ANI",
    flag: "CLAIM",
    figure: "146 INCIDENTS",
  },
  {
    id: 3,
    city: "TAIPEI",
    tag: "VOTE",
    title: "Taiwan count ends, KMT leads",
    deck: "KMT 11 mayors, DPP 10; Chiang holds Taipei (53.72%); referendum passes 7.43m–4.56m.",
    takeaway: "WHY IT MATTERS: Beijing says reunification 'cannot be stopped'.",
    source: "CEC · REUTERS",
    flag: "OFFICIAL",
    figure: "7,434,677 YES",
  },
];

const MID_STORIES: NewsItem[] = [
  {
    id: 4,
    city: "KYIV",
    tag: "WAR",
    title: "Zelenskyy rejects Trump deal",
    deck: "Rejects a deal making Ukraine pay for Russia's war.",
    source: "AL JAZEERA · BBC",
    flag: "REPORTED",
    figure: "TALKS RESUME DEC",
  },
  {
    id: 5,
    city: "MOE BYE",
    tag: "STRIKE",
    title: "Myanmar toll reaches 59",
    deck: "Tally: 21 at a wedding, 9 at a market, 29 in school strikes.",
    source: "YONHAP · BBC",
    flag: "REPORTED",
    figure: "59 KILLED",
  },
  {
    id: 6,
    city: "ILOCOS NORTE",
    tag: "SEA",
    title: "Manila challenges Chinese vessel",
    deck: "Coast Guard challenges research vessel in EEZ.",
    source: "REUTERS",
    flag: "REPORTED",
    figure: "IN THE EEZ",
  },
  {
    id: 7,
    city: "GAZA CITY",
    tag: "TOLL",
    title: "Gaza toll: 10 killed Sunday",
    deck: "4 at Palestine Square, 5 in Khan Younis, 1 at sea.",
    source: "TRT",
    flag: "REPORTED",
    figure: "10 KILLED",
  },
  {
    id: 8,
    city: "HERZLIYA",
    tag: "POLITICS",
    title: "Netanyahu, Eisenkot to meet",
    deck: "Meet Sunday after the rotation offer; Likud 27, Yashar 21.",
    source: "REUTERS · BBC",
    flag: "REPORTED",
    figure: "MEETING SUNDAY",
  },
  {
    id: 9,
    city: "QUITO",
    tag: "VOTE",
    title: "Ecuador votes for mayors",
    deck: "13.8m pick 222 mayors, 23 prefects; results tonight.",
    source: "REUTERS · AP",
    flag: "REPORTED",
    figure: "13.8M VOTERS",
  },
  {
    id: 10,
    city: "CHRISTCHURCH",
    tag: "CRICKET",
    title: "India 206/8 at lunch, day 3",
    deck: "India reply to New Zealand's 356 in the 2nd Test.",
    source: "REUTERS",
    flag: "REPORTED",
    figure: "206/8 AT LUNCH",
  },
  {
    id: 11,
    city: "COLUMBUS, OHIO",
    tag: "FOOTBALL",
    title: "Ohio State shut out Michigan",
    deck: "45–0, first shutout since 1962; Smith 3 TDs, Jackson 170 yds.",
    source: "USA TODAY",
    flag: "OFFICIAL",
    figure: "45–0 SHUTOUT",
  },
  {
    id: 12,
    city: "WELLINGTON",
    tag: "POLITICS",
    title: "Luxon opens coalition talks",
    deck: "Opportunity's Wong in talks; National 40, ACT 13.",
    source: "REUTERS",
    flag: "REPORTED",
    figure: "7 SEATS IN PLAY",
  },
  {
    id: 13,
    city: "BERN",
    tag: "VOTE",
    title: "Swiss vote on arms exports",
    deck: "Exports to 36 western states, even those at war.",
    source: "REUTERS",
    flag: "REPORTED",
    figure: "36 COUNTRIES",
  },
];

// One-line briefs, numbered 14–40, each with its source. No accented
// letters anywhere (the glyph set has none): ALAVES, not Alavés. Every
// "line (SOURCE)" was measured at 211px or less at sans 12 + sans 10
// against the 234px column pitch. Auburn's Iron Bowl score is NOT
// verified, so no score is printed. The Iran Starlink brief is
// date-borderline (WaPo Saturday US time / Sunday 04:23 UTC) and the
// drones-UK brief is single-source via a digest; both are flagged in
// research-29nov.md, not on the page.
const BRIEF_ITEMS: { id: number; line: string; source: string }[] = [
  { id: 14, line: "Ukraine curbs strike reporting", source: "ANI" },
  { id: 15, line: "Iran used Starlink in attacks", source: "WaPo" },
  { id: 16, line: "Uber driver dies of assault", source: "Reuters" },
  { id: 17, line: "Lebanon: 1 dead, 7 hurt", source: "Health Min" },
  { id: 18, line: "EU condemns Gaza violations", source: "EU" },
  { id: 19, line: "Taiwan MAC seeks dialogue", source: "MAC" },
  { id: 20, line: "Yunlin decided by 173 votes", source: "CEC" },
  { id: 21, line: "Referendum No. 22 passes", source: "CEC" },
  { id: 22, line: "Chiang holds Taipei 781,312", source: "CEC" },
  { id: 23, line: "Afghan school blast kills 10", source: "BBC" },
  { id: 24, line: "OpenAI countersues Apple", source: "BBC" },
  { id: 25, line: "UK cyberattack hits welfare", source: "BBC" },
  { id: 26, line: "Google halts Belgium AI hub", source: "BBC" },
  { id: 27, line: "MSF: 2 staff killed in Gaza", source: "BBC" },
  { id: 28, line: "WWE star Bronson Reed dies", source: "BBC" },
  { id: 29, line: "Bucks 119–111 Thunder", source: "NBA" },
  { id: 30, line: "Rockets 131–93 76ers", source: "NBA" },
  { id: 31, line: "Bulls 108–107 Pacers", source: "NBA" },
  { id: 32, line: "Avalanche 6–3 Sharks", source: "NHL" },
  { id: 33, line: "Kings 5–4 Ducks", source: "NHL" },
  { id: 34, line: "Oilers 3–2 Kraken (OT)", source: "NHL" },
  { id: 35, line: "Washington 33–27 Oregon", source: "NCAA" },
  { id: 36, line: "Penn State 27–26 Maryland", source: "NCAA" },
  { id: 37, line: "Auburn stun No. 6 Alabama", source: "ESPN" },
  { id: 38, line: "LAFC 4–1 St. Louis City", source: "MLS" },
  { id: 39, line: "Devils 2–1 Jets", source: "NHL" },
  { id: 40, line: "US stops Iran-linked drones", source: "FT" },
];

// The numbers panel: one figure and its label, from six DISTINCT
// stories. (Taiwan's figures still live in lead story 3's deck; the
// referendum yes-votes figure is the panel's Taiwan entry, the count
// itself is story 3's.)
const KEY_FIGURES: { figure: string; label: string }[] = [
  { figure: "38.6m", label: "SPAIN VOTERS" },
  { figure: "146", label: "HORMUZ INCIDENTS" },
  { figure: "7,434,677", label: "REFERENDUM YES" },
  { figure: "59", label: "MYANMAR TOLL" },
  { figure: "10", label: "KILLED IN GAZA" },
  { figure: "13.8m", label: "ECUADOR VOTERS" },
];

// Region chips: a region name and how many of the 40 stories belong to
// it; the counts sum to 40. Recounted from the v1 story list (see
// research-29nov.md): EAST ASIA 5 (Taiwan, Taiwan MAC, Yunlin,
// referendum, Chiang) · MID EAST 7 (Hormuz, Gaza toll, Netanyahu, Iran
// Starlink, Lebanon, MSF Gaza, EU Gaza condemn) · W. EUROPE 5 (Spain,
// Swiss vote, UK cyber, Google Belgium, US drones UK base) · US SPORT
// 12 · SE ASIA 2 (Myanmar, Philippines vessel) · E. EUROPE 2
// (Zelenskyy deal, Ukraine media decree) · OCEANIA 2 (NZ Luxon,
// Bronson Reed) · US 2 (Uber driver, OpenAI v Apple) · SOUTH ASIA 1
// (Afghanistan blast) · AMERICAS 1 (Ecuador) · WORLD SPORT 1 (India–NZ
// Test). Labels are shortened so the strip fits 1000px at sansbold 11:
// "MIDDLE EAST" -> "MID EAST", "WESTERN EUROPE" -> "W. EUROPE",
// "SOUTHEAST ASIA" -> "SE ASIA", "EASTERN EUROPE" -> "E. EUROPE".
// Each chip is filled with its region's colour; the text is white.
const REGION_CHIPS: { name: string; count: number }[] = [
  { name: "EAST ASIA", count: 5 },
  { name: "MID EAST", count: 7 },
  { name: "W. EUROPE", count: 5 },
  { name: "US SPORT", count: 12 },
  { name: "SE ASIA", count: 2 },
  { name: "E. EUROPE", count: 2 },
  { name: "OCEANIA", count: 2 },
  { name: "US", count: 2 },
  { name: "SOUTH ASIA", count: 1 },
  { name: "AMERICAS", count: 1 },
  { name: "WORLD SPORT", count: 1 },
];

const REGION_COLOURS: Record<string, RGB> = {
  "EAST ASIA": [29, 53, 87],
  "MID EAST": [150, 60, 40],
  "W. EUROPE": [40, 90, 120],
  "US SPORT": [160, 110, 15],
  "SE ASIA": [30, 107, 90],
  "E. EUROPE": [96, 60, 140],
  "OCEANIA": [200, 90, 40],
  "US": [29, 78, 137],
  "SOUTH ASIA": [46, 125, 50],
  "AMERICAS": [120, 40, 80],
  "WORLD SPORT": [20, 20, 25],
};

// The UTC timeline: all seven times verified (see research-29nov.md).
// "~" stays on the two approximate times (~01:30 Ohio State final
// whistle, ~05:10 Luxon talks); the other five are logged times.
const TIMELINE = "00:18 INDIA 206/8 · ~01:30 OHIO ST 45–0 · 03:03 ZELENSKYY · 03:58 UBER DRIVER · ~05:10 LUXON · 05:18 PHILIPPINES · 08:00 SPAIN POLLS";

// ---------- scenes ----------
// Each scene paints its art into (x, y, w, h); the layout code adds the
// place bar and the number disc on top. Labels inside a scene use the
// real font, with the baseline at top + size.
function paintSpain(x: number, y: number, w: number, h: number): void {
  const f = frame(x, y, w, h);
  // pale morning sky above the polling-station floor
  fillRect(x, y, w, Math.round(h * 0.62), [214, 224, 236]);
  fillRect(x, y + Math.round(h * 0.62), w, h - Math.round(h * 0.62), [196, 182, 152]);
  // Spanish flag on a pole, left: red-yellow-red
  drawLine(f.fx(0.10), f.fy(0.08), f.fx(0.10), f.fy(0.46), SOOT);
  fillRect(f.fx(0.10), f.fy(0.08), f.fw(0.20), f.fh(0.05), [200, 30, 30]);
  fillRect(f.fx(0.10), f.fy(0.13), f.fw(0.20), f.fh(0.10), [255, 200, 40]);
  fillRect(f.fx(0.10), f.fy(0.23), f.fw(0.20), f.fh(0.05), [200, 30, 30]);
  // voting booth curtain, centre
  fillRect(f.fx(0.36), f.fy(0.12), f.fw(0.22), f.fh(0.62), JADE);
  fillRect(f.fx(0.36), f.fy(0.12), f.fw(0.22), f.fh(0.07), [20, 80, 66]);
  // voter silhouette: head, body and an arm reaching for the box
  fillDisc(f.fx(0.66), f.fy(0.30), 5, DEEP);
  drawLine(f.fx(0.66), f.fy(0.36), f.fx(0.66), f.fy(0.62), DEEP);
  drawLine(f.fx(0.66), f.fy(0.44), f.fx(0.78), f.fy(0.52), DEEP);
  drawLine(f.fx(0.66), f.fy(0.62), f.fx(0.60), f.fy(0.80), DEEP);
  drawLine(f.fx(0.66), f.fy(0.62), f.fx(0.72), f.fy(0.80), DEEP);
  // ballot box, right
  fillRect(f.fx(0.80), f.fy(0.52), f.fw(0.16), f.fh(0.30), DEEP);
  fillRect(f.fx(0.82), f.fy(0.48), f.fw(0.12), f.fh(0.04), SNOW);
  // ballot paper sliding into the slot
  fillRect(f.fx(0.84), f.fy(0.36), f.fw(0.08), f.fh(0.14), SNOW);
  fillRect(f.fx(0.855), f.fy(0.38), f.fw(0.05), f.fh(0.02), SIGNAL);
  // green check on the box front
  drawLine(f.fx(0.83), f.fy(0.66), f.fx(0.86), f.fy(0.72), [46, 204, 113]);
  drawLine(f.fx(0.86), f.fy(0.72), f.fx(0.93), f.fy(0.58), [46, 204, 113]);
  drawText(f.fx(0.42), f.fy(0.84) + 12, "350 SEATS", "sansbold", 10, DEEP);
}

function paintTaiwan(x: number, y: number, w: number, h: number): void {
  const f = frame(x, y, w, h);
  fillRect(x, y, w, h, [238, 232, 214]);
  // Taipei skyline along the bottom, behind the voting scene
  const sky = [0.42, 0.55, 0.48, 0.62, 0.50, 0.58, 0.44, 0.60];
  for (let i = 0; i < 8; i++) {
    const bw = w / 8;
    fillRect(Math.round(x + i * bw + 1), Math.round(y + h * (1 - sky[i] * 0.28)), Math.round(bw - 2), Math.round(h * sky[i] * 0.28), [205, 210, 215]);
  }
  // voting booth curtain, left
  fillRect(f.fx(0.04), f.fy(0.10), f.fw(0.22), f.fh(0.70), JADE);
  fillRect(f.fx(0.04), f.fy(0.10), f.fw(0.22), f.fh(0.08), [20, 80, 66]);
  // voter silhouette: head, body and an arm reaching for the box
  fillDisc(f.fx(0.36), f.fy(0.30), 5, DEEP);
  drawLine(f.fx(0.36), f.fy(0.36), f.fx(0.36), f.fy(0.62), DEEP);
  drawLine(f.fx(0.36), f.fy(0.44), f.fx(0.48), f.fy(0.52), DEEP);
  drawLine(f.fx(0.36), f.fy(0.62), f.fx(0.30), f.fy(0.80), DEEP);
  drawLine(f.fx(0.36), f.fy(0.62), f.fx(0.42), f.fy(0.80), DEEP);
  // ballot box, centre
  fillRect(f.fx(0.50), f.fy(0.52), f.fw(0.26), f.fh(0.30), DEEP);
  fillRect(f.fx(0.52), f.fy(0.48), f.fw(0.22), f.fh(0.04), SNOW);
  // ballot paper sliding into the slot
  fillRect(f.fx(0.56), f.fy(0.36), f.fw(0.10), f.fh(0.14), SNOW);
  fillRect(f.fx(0.58), f.fy(0.38), f.fw(0.06), f.fh(0.02), SIGNAL);
  // big green check on the box front
  drawLine(f.fx(0.55), f.fy(0.66), f.fx(0.60), f.fy(0.72), [46, 204, 113]);
  drawLine(f.fx(0.60), f.fy(0.72), f.fx(0.72), f.fy(0.58), [46, 204, 113]);
  drawLine(f.fx(0.55), f.fy(0.67), f.fx(0.60), f.fy(0.73), [46, 204, 113]);
  drawLine(f.fx(0.60), f.fy(0.73), f.fx(0.72), f.fy(0.59), [46, 204, 113]);
  // referendum paper, right: YES in green, NO below (narrowed for the tower)
  fillRect(f.fx(0.78), f.fy(0.14), f.fw(0.12), f.fh(0.34), SNOW);
  fillRect(f.fx(0.78), f.fy(0.14), f.fw(0.12), f.fh(0.03), DEEP);
  drawText(f.fx(0.80), f.fy(0.20) + 13, "YES", "sansbold", 13, [46, 125, 50]);
  drawText(f.fx(0.80), f.fy(0.32) + 13, "NO", "sansbold", 13, ASH);
  drawText(f.fx(0.60), f.fy(0.06) + 18, "7.43m", "serif", 18, [46, 125, 50]);
  // Taipei 101, far right: stepped tower and spire
  for (let i = 0; i < 5; i++) {
    const tw = 0.02 + i * 0.006;
    fillRect(f.fx(0.94 - tw / 2), f.fy(0.18 + i * 0.14), f.fw(tw), f.fh(0.14), [90, 100, 115]);
  }
  drawLine(f.fx(0.94), f.fy(0.18), f.fx(0.94), f.fy(0.06), [90, 100, 115]);
  fillRect(f.fx(0.91), f.fy(0.88), f.fw(0.06), f.fh(0.12), [90, 100, 115]);
}

function paintWellington(x: number, y: number, w: number, h: number): void {
  const f = frame(x, y, w, h);
  fillRect(x, y, w, h, [204, 222, 236]);
  // lawn
  fillRect(x, y + Math.round(h * 0.78), w, h - Math.round(h * 0.78), [90, 150, 90]);
  // parliament: stone facade, columns, pediment
  fillRect(f.fx(0.16), f.fy(0.30), f.fw(0.68), f.fh(0.48), [232, 226, 208]);
  fillTri(f.fx(0.12), f.fy(0.30), f.fx(0.50), f.fy(0.10), f.fx(0.88), f.fy(0.30), [210, 202, 180]);
  for (let i = 0; i < 6; i++) {
    fillRect(f.fx(0.20 + i * 0.105), f.fy(0.34), f.fw(0.05), f.fh(0.40), SNOW);
  }
  fillRect(f.fx(0.16), f.fy(0.74), f.fw(0.68), f.fh(0.04), [180, 170, 150]);
  // steps
  fillRect(f.fx(0.30), f.fy(0.80), f.fw(0.40), f.fh(0.04), [160, 150, 130]);
  fillRect(f.fx(0.24), f.fy(0.84), f.fw(0.52), f.fh(0.04), [140, 130, 112]);
  // flag on the roof: red field, white cross of stars
  drawLine(f.fx(0.50), f.fy(0.10), f.fx(0.50), f.fy(0.02), SOOT);
  fillRect(f.fx(0.50), f.fy(0.02), f.fw(0.12), f.fh(0.07), SIGNAL);
  fillDisc(f.fx(0.53), f.fy(0.045), 1, SNOW);
  fillDisc(f.fx(0.58), f.fy(0.06), 1, SNOW);
  // two leaders talking on the steps
  fillDisc(f.fx(0.40), f.fy(0.70), 3, DEEP);
  drawLine(f.fx(0.40), f.fy(0.73), f.fx(0.40), f.fy(0.86), DEEP);
  fillDisc(f.fx(0.58), f.fy(0.70), 3, [90, 90, 95]);
  drawLine(f.fx(0.58), f.fy(0.73), f.fx(0.58), f.fy(0.86), [90, 90, 95]);
  drawLine(f.fx(0.40), f.fy(0.76), f.fx(0.49), f.fy(0.78), DEEP);
  drawText(f.fx(0.62), f.fy(0.06) + 14, "40–13–12", "serif", 14, DEEP);
}

function paintWedding(x: number, y: number, w: number, h: number): void {
  const f = frame(x, y, w, h);
  // dusk sky above the ground
  fillRect(x, y, w, Math.round(h * 0.62), [238, 198, 168]);
  fillRect(x, y + Math.round(h * 0.62), w, h - Math.round(h * 0.62), [180, 140, 100]);
  // pavilion canopy: white peaked roof on poles
  fillTri(f.fx(0.10), f.fy(0.42), f.fx(0.50), f.fy(0.14), f.fx(0.90), f.fy(0.42), [250, 245, 235]);
  drawLine(f.fx(0.16), f.fy(0.42), f.fx(0.16), f.fy(0.78), SOOT);
  drawLine(f.fx(0.84), f.fy(0.42), f.fx(0.84), f.fy(0.78), SOOT);
  drawLine(f.fx(0.50), f.fy(0.42), f.fx(0.50), f.fy(0.78), SOOT);
  // drapes: pink panels hanging from the canopy edge
  fillRect(f.fx(0.22), f.fy(0.42), f.fw(0.10), f.fh(0.22), [232, 150, 170]);
  fillRect(f.fx(0.68), f.fy(0.42), f.fw(0.10), f.fh(0.22), [232, 150, 170]);
  // blast burst tearing the canopy's right side, plus smoke
  const bx = f.fx(0.72);
  const by = f.fy(0.30);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    drawLine(bx, by, Math.round(bx + 12 * Math.cos(a)), Math.round(by + 12 * Math.sin(a)), [230, 120, 30]);
  }
  fillDisc(bx, by, 3, [230, 120, 30]);
  fillDisc(f.fx(0.66), f.fy(0.16), 5, [150, 148, 142]);
  fillDisc(f.fx(0.80), f.fy(0.12), 6, [170, 168, 162]);
  // toppled chairs on the ground
  fillRect(f.fx(0.24), f.fy(0.80), f.fw(0.08), f.fh(0.04), [120, 100, 80]);
  fillRect(f.fx(0.40), f.fy(0.84), f.fw(0.08), f.fh(0.04), [120, 100, 80]);
  fillRect(f.fx(0.60), f.fy(0.80), f.fw(0.08), f.fh(0.04), [120, 100, 80]);
  // low table with dishes, left, plus two more chairs
  fillRect(f.fx(0.06), f.fy(0.72), f.fw(0.14), f.fh(0.04), [140, 110, 80]);
  drawLine(f.fx(0.08), f.fy(0.76), f.fx(0.08), f.fy(0.88), [140, 110, 80]);
  drawLine(f.fx(0.18), f.fy(0.76), f.fx(0.18), f.fy(0.88), [140, 110, 80]);
  fillDisc(f.fx(0.10), f.fy(0.70), 2, SNOW);
  fillDisc(f.fx(0.15), f.fy(0.70), 2, [200, 80, 80]);
  fillRect(f.fx(0.72), f.fy(0.86), f.fw(0.08), f.fh(0.04), [120, 100, 80]);
  fillRect(f.fx(0.86), f.fy(0.82), f.fw(0.08), f.fh(0.04), [120, 100, 80]);
  // string lights still hanging, left side
  drawLine(f.fx(0.10), f.fy(0.46), f.fx(0.50), f.fy(0.52), OCHRE);
  for (let i = 0; i < 5; i++) {
    fillDisc(f.fx(0.16 + i * 0.08), f.fy(0.475 + (i % 2) * 0.01), 1, OCHRE);
  }
  // second string of lights, right side
  drawLine(f.fx(0.56), f.fy(0.50), f.fx(0.92), f.fy(0.46), OCHRE);
  for (let i = 0; i < 4; i++) {
    fillDisc(f.fx(0.62 + i * 0.08), f.fy(0.49 - (i % 2) * 0.01), 1, OCHRE);
  }
}

function paintHormuz(x: number, y: number, w: number, h: number): void {
  const f = frame(x, y, w, h);
  // dusk sky above the Strait waters
  fillRect(x, y, w, Math.round(h * 0.40), [232, 190, 150]);
  fillRect(x, y + Math.round(h * 0.40), w, h - Math.round(h * 0.40), [46, 110, 142]);
  // waves
  drawLine(f.fx(0.04), f.fy(0.52), f.fx(0.30), f.fy(0.48), SNOW);
  drawLine(f.fx(0.55), f.fy(0.58), f.fx(0.86), f.fy(0.54), SNOW);
  drawLine(f.fx(0.10), f.fy(0.80), f.fx(0.40), f.fy(0.76), SNOW);
  // tanker, centre: dark hull, red deck, bridge tower
  fillRect(f.fx(0.18), f.fy(0.56), f.fw(0.52), f.fh(0.12), [40, 40, 46]);
  fillRect(f.fx(0.18), f.fy(0.52), f.fw(0.52), f.fh(0.04), [179, 39, 30]);
  fillRect(f.fx(0.58), f.fy(0.34), f.fw(0.12), f.fh(0.18), [220, 220, 225]);
  fillRect(f.fx(0.60), f.fy(0.37), f.fw(0.08), f.fh(0.05), [29, 53, 87]);
  drawLine(f.fx(0.64), f.fy(0.34), f.fx(0.64), f.fy(0.24), SOOT);
  // fire and smoke at the bow
  const bx = f.fx(0.22);
  const by = f.fy(0.50);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    drawLine(bx, by, Math.round(bx + 12 * Math.cos(a)), Math.round(by + 12 * Math.sin(a)), [230, 120, 30]);
  }
  fillDisc(bx, by, 3, [255, 180, 60]);
  fillDisc(f.fx(0.18), f.fy(0.34), 6, [150, 148, 142]);
  fillDisc(f.fx(0.26), f.fy(0.26), 8, [170, 168, 162]);
  fillDisc(f.fx(0.34), f.fy(0.30), 5, [150, 148, 142]);
  // naval mine, right: spiked sphere half-submerged
  fillDisc(f.fx(0.84), f.fy(0.66), 6, [30, 30, 34]);
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    drawLine(f.fx(0.84), f.fy(0.66), Math.round(f.fx(0.84) + 10 * Math.cos(a)), Math.round(f.fy(0.66) + 10 * Math.sin(a)), [30, 30, 34]);
  }
  // second tanker turning back, far right, small
  fillRect(f.fx(0.78), f.fy(0.78), f.fw(0.16), f.fh(0.06), [90, 90, 95]);
  fillRect(f.fx(0.82), f.fy(0.72), f.fw(0.06), f.fh(0.06), [120, 120, 125]);
  // sun low on the horizon
  fillDisc(f.fx(0.50), f.fy(0.16), 6, [230, 120, 30]);
}

function paintCricket(x: number, y: number, w: number, h: number): void {
  const f = frame(x, y, w, h);
  // pale sky above the green outfield
  fillRect(x, y, w, Math.round(h * 0.30), [206, 224, 236]);
  fillRect(x, y + Math.round(h * 0.30), w, h - Math.round(h * 0.30), [90, 150, 90]);
  // pitch: pale strip across the middle
  fillRect(f.fx(0.10), f.fy(0.44), f.fw(0.80), f.fh(0.16), [210, 190, 150]);
  // stumps, left end: three stumps and bails
  for (let i = 0; i < 3; i++) {
    drawLine(f.fx(0.16 + i * 0.03), f.fy(0.44), f.fx(0.16 + i * 0.03), f.fy(0.56), OCHRE);
  }
  drawLine(f.fx(0.16), f.fy(0.44), f.fx(0.22), f.fy(0.44), OCHRE);
  // stumps, right end
  for (let i = 0; i < 3; i++) {
    drawLine(f.fx(0.78 + i * 0.03), f.fy(0.44), f.fx(0.78 + i * 0.03), f.fy(0.56), OCHRE);
  }
  drawLine(f.fx(0.78), f.fy(0.44), f.fx(0.84), f.fy(0.44), OCHRE);
  // batsman, centre: head, body and bat raised
  fillDisc(f.fx(0.50), f.fy(0.30), 3, DEEP);
  drawLine(f.fx(0.50), f.fy(0.33), f.fx(0.50), f.fy(0.52), DEEP);
  drawLine(f.fx(0.50), f.fy(0.52), f.fx(0.44), f.fy(0.60), DEEP);
  drawLine(f.fx(0.50), f.fy(0.52), f.fx(0.56), f.fy(0.60), DEEP);
  drawLine(f.fx(0.50), f.fy(0.38), f.fx(0.60), f.fy(0.28), DEEP);
  fillRect(f.fx(0.60), f.fy(0.22), f.fw(0.03), f.fh(0.10), [200, 180, 140]);
  // red ball in flight, right
  fillDisc(f.fx(0.70), f.fy(0.24), 3, SIGNAL);
  drawLine(f.fx(0.68), f.fy(0.24), f.fx(0.64), f.fy(0.24), [255, 150, 150]);
  // fielder, far right
  fillDisc(f.fx(0.90), f.fy(0.44), 3, [90, 90, 95]);
  drawLine(f.fx(0.90), f.fy(0.47), f.fx(0.90), f.fy(0.60), [90, 90, 95]);
  // boundary rope, bottom
  drawLine(f.fx(0.04), f.fy(0.86), f.fx(0.96), f.fy(0.86), SNOW);
  for (let i = 0; i < 8; i++) {
    fillDisc(f.fx(0.08 + i * 0.11), f.fy(0.86), 1, SNOW);
  }
}

function paintVessel(x: number, y: number, w: number, h: number): void {
  const f = frame(x, y, w, h);
  // pale sky above the South China Sea
  fillRect(x, y, w, Math.round(h * 0.42), [198, 220, 232]);
  fillRect(x, y + Math.round(h * 0.42), w, h - Math.round(h * 0.42), [46, 110, 142]);
  // waves
  drawLine(f.fx(0.04), f.fy(0.56), f.fx(0.30), f.fy(0.52), SNOW);
  drawLine(f.fx(0.55), f.fy(0.62), f.fx(0.86), f.fy(0.58), SNOW);
  drawLine(f.fx(0.10), f.fy(0.80), f.fx(0.40), f.fy(0.76), SNOW);
  // research vessel, centre: white hull, blue stripe, mast and dish
  fillRect(f.fx(0.22), f.fy(0.56), f.fw(0.44), f.fh(0.12), SNOW);
  fillRect(f.fx(0.22), f.fy(0.64), f.fw(0.44), f.fh(0.04), [29, 78, 137]);
  fillRect(f.fx(0.32), f.fy(0.42), f.fw(0.14), f.fh(0.14), SNOW);
  fillRect(f.fx(0.34), f.fy(0.45), f.fw(0.10), f.fh(0.05), [29, 53, 87]);
  drawLine(f.fx(0.52), f.fy(0.42), f.fx(0.52), f.fy(0.30), SOOT);
  fillDisc(f.fx(0.52), f.fy(0.28), 3, [200, 200, 195]);
  // coast guard aircraft overhead, top right
  fillRect(f.fx(0.66), f.fy(0.14), f.fw(0.20), f.fh(0.06), [200, 200, 195]);
  fillTri(f.fx(0.86), f.fy(0.14), f.fx(0.92), f.fy(0.17), f.fx(0.86), f.fy(0.20), [200, 200, 195]);
  drawLine(f.fx(0.74), f.fy(0.14), f.fx(0.72), f.fy(0.06), [90, 90, 95]);
  drawLine(f.fx(0.78), f.fy(0.20), f.fx(0.76), f.fy(0.26), [90, 90, 95]);
  // small patrol boat alongside, left
  fillRect(f.fx(0.04), f.fy(0.72), f.fw(0.14), f.fh(0.06), [240, 240, 235]);
  fillRect(f.fx(0.08), f.fy(0.66), f.fw(0.06), f.fh(0.06), [240, 240, 235]);
  drawText(f.fx(0.06), f.fy(0.06) + 12, "EEZ", "sansbold", 12, DEEP);
}

function paintKnesset(x: number, y: number, w: number, h: number): void {
  const f = frame(x, y, w, h);
  fillRect(x, y, w, h, [236, 230, 214]);
  // Knesset: stone facade, columns, low dome
  fillRect(f.fx(0.10), f.fy(0.34), f.fw(0.80), f.fh(0.44), [212, 202, 182]);
  for (let i = 0; i < 6; i++) {
    fillRect(f.fx(0.15 + i * 0.125), f.fy(0.38), f.fw(0.05), f.fh(0.36), [240, 234, 220]);
  }
  fillRect(f.fx(0.10), f.fy(0.30), f.fw(0.80), f.fh(0.04), [190, 180, 160]);
  fillEllipse(f.fx(0.50), f.fy(0.30), f.fw(0.16), f.fh(0.10), [190, 180, 160]);
  // steps and plaza
  fillRect(x, y + Math.round(h * 0.78), w, h - Math.round(h * 0.78), [170, 160, 140]);
  // two leaders facing each other on the plaza
  fillDisc(f.fx(0.34), f.fy(0.62), 4, DEEP);
  drawLine(f.fx(0.34), f.fy(0.67), f.fx(0.34), f.fy(0.86), DEEP);
  drawLine(f.fx(0.34), f.fy(0.72), f.fx(0.44), f.fy(0.76), DEEP);
  fillDisc(f.fx(0.58), f.fy(0.62), 4, [90, 90, 95]);
  drawLine(f.fx(0.58), f.fy(0.67), f.fx(0.58), f.fy(0.86), [90, 90, 95]);
  drawLine(f.fx(0.58), f.fy(0.72), f.fx(0.48), f.fy(0.76), [90, 90, 95]);
  // handshake between them
  fillDisc(f.fx(0.46), f.fy(0.76), 2, [120, 100, 80]);
  drawText(f.fx(0.68), f.fy(0.06) + 14, "53–48", "serif", 14, DEEP);
}

function paintEcuador(x: number, y: number, w: number, h: number): void {
  const f = frame(x, y, w, h);
  // pale Andean sky above the valley floor
  fillRect(x, y, w, Math.round(h * 0.60), [206, 224, 236]);
  fillRect(x, y + Math.round(h * 0.60), w, h - Math.round(h * 0.60), [150, 170, 120]);
  // Andes: three peaks, snow caps
  fillTri(f.fx(0.02), f.fy(0.60), f.fx(0.24), f.fy(0.10), f.fx(0.46), f.fy(0.60), [90, 110, 130]);
  fillTri(f.fx(0.20), f.fy(0.26), f.fx(0.24), f.fy(0.10), f.fx(0.28), f.fy(0.26), SNOW);
  fillTri(f.fx(0.38), f.fy(0.60), f.fx(0.58), f.fy(0.04), f.fx(0.78), f.fy(0.60), [110, 130, 150]);
  fillTri(f.fx(0.54), f.fy(0.20), f.fx(0.58), f.fy(0.04), f.fx(0.62), f.fy(0.20), SNOW);
  fillTri(f.fx(0.70), f.fy(0.60), f.fx(0.86), f.fy(0.18), f.fx(0.98), f.fy(0.60), [90, 110, 130]);
  fillTri(f.fx(0.83), f.fy(0.32), f.fx(0.86), f.fy(0.18), f.fx(0.89), f.fy(0.32), SNOW);
  // polling table, centre: cloth, ballot box and papers
  fillRect(f.fx(0.34), f.fy(0.62), f.fw(0.32), f.fh(0.06), [240, 235, 220]);
  drawLine(f.fx(0.36), f.fy(0.68), f.fx(0.36), f.fy(0.86), [120, 110, 90]);
  drawLine(f.fx(0.64), f.fy(0.68), f.fx(0.64), f.fy(0.86), [120, 110, 90]);
  fillRect(f.fx(0.42), f.fy(0.44), f.fw(0.16), f.fh(0.18), DEEP);
  fillRect(f.fx(0.44), f.fy(0.41), f.fw(0.12), f.fh(0.03), SNOW);
  fillRect(f.fx(0.46), f.fy(0.32), f.fw(0.08), f.fh(0.10), SNOW);
  fillRect(f.fx(0.475), f.fy(0.34), f.fw(0.05), f.fh(0.02), SIGNAL);
  // voter queue: three heads and bodies, left
  for (let i = 0; i < 3; i++) {
    const qx = 0.10 + i * 0.08;
    fillDisc(f.fx(qx), f.fy(0.68), 3, [60, 60, 66]);
    drawLine(f.fx(qx), f.fy(0.71), f.fx(qx), f.fy(0.88), [60, 60, 66]);
  }
  // Ecuador flag colours on the table edge: yellow-blue-red
  fillRect(f.fx(0.34), f.fy(0.62), f.fw(0.32), f.fh(0.015), [255, 200, 40]);
  fillRect(f.fx(0.34), f.fy(0.635), f.fw(0.32), f.fh(0.015), [29, 78, 137]);
  fillRect(f.fx(0.34), f.fy(0.65), f.fw(0.32), f.fh(0.015), [200, 30, 30]);
}

function paintKyiv(x: number, y: number, w: number, h: number): void {
  const f = frame(x, y, w, h);
  // pale sky above the hall floor
  fillRect(x, y, w, Math.round(h * 0.66), [216, 224, 238]);
  fillRect(x, y + Math.round(h * 0.66), w, h - Math.round(h * 0.66), [170, 160, 140]);
  // Ukrainian flag, left: blue over yellow
  drawLine(f.fx(0.12), f.fy(0.10), f.fx(0.12), f.fy(0.56), SOOT);
  fillRect(f.fx(0.12), f.fy(0.10), f.fw(0.22), f.fh(0.09), [29, 78, 137]);
  fillRect(f.fx(0.12), f.fy(0.19), f.fw(0.22), f.fh(0.09), [255, 200, 40]);
  // podium, centre: dark wood, mic on a stand
  fillRect(f.fx(0.44), f.fy(0.44), f.fw(0.20), f.fh(0.34), [90, 60, 40]);
  fillRect(f.fx(0.42), f.fy(0.40), f.fw(0.24), f.fh(0.04), [70, 45, 30]);
  drawLine(f.fx(0.54), f.fy(0.40), f.fx(0.54), f.fy(0.28), SOOT);
  fillDisc(f.fx(0.54), f.fy(0.26), 2, [60, 60, 66]);
  // speaker behind the podium: head and shoulders
  fillDisc(f.fx(0.54), f.fy(0.20), 4, DEEP);
  drawLine(f.fx(0.54), f.fy(0.24), f.fx(0.54), f.fy(0.40), DEEP);
  drawLine(f.fx(0.54), f.fy(0.30), f.fx(0.44), f.fy(0.38), DEEP);
  drawLine(f.fx(0.54), f.fy(0.30), f.fx(0.64), f.fy(0.38), DEEP);
  // document on the podium with a red cross over it: the deal refused
  fillRect(f.fx(0.70), f.fy(0.52), f.fw(0.20), f.fh(0.24), SNOW);
  fillRect(f.fx(0.72), f.fy(0.56), f.fw(0.16), f.fh(0.02), [150, 150, 145]);
  fillRect(f.fx(0.72), f.fy(0.61), f.fw(0.16), f.fh(0.02), [150, 150, 145]);
  fillRect(f.fx(0.72), f.fy(0.66), f.fw(0.10), f.fh(0.02), [150, 150, 145]);
  drawLine(f.fx(0.72), f.fy(0.54), f.fx(0.88), f.fy(0.74), SIGNAL);
  drawLine(f.fx(0.88), f.fy(0.54), f.fx(0.72), f.fy(0.74), SIGNAL);
  // second flag, small, right
  drawLine(f.fx(0.90), f.fy(0.30), f.fx(0.90), f.fy(0.56), SOOT);
  fillRect(f.fx(0.90), f.fy(0.30), f.fw(0.08), f.fh(0.05), [29, 78, 137]);
  fillRect(f.fx(0.90), f.fy(0.35), f.fw(0.08), f.fh(0.05), [255, 200, 40]);
}

function paintGaza(x: number, y: number, w: number, h: number): void {
  const f = frame(x, y, w, h);
  // dusk sky above the dusty ground. Respectful: mourners and a draped
  // coffin, no gore, no bodies.
  fillRect(x, y, w, Math.round(h * 0.55), [238, 200, 170]);
  fillRect(x, y + Math.round(h * 0.55), w, h - Math.round(h * 0.55), [180, 150, 110]);
  // clinic, left: white block, red cross, windows
  fillRect(f.fx(0.04), f.fy(0.28), f.fw(0.26), f.fh(0.40), [240, 238, 230]);
  fillRect(f.fx(0.13), f.fy(0.32), f.fw(0.08), f.fh(0.03), SIGNAL);
  fillRect(f.fx(0.155), f.fy(0.295), f.fw(0.03), f.fh(0.08), SIGNAL);
  fillRect(f.fx(0.08), f.fy(0.46), f.fw(0.06), f.fh(0.10), [29, 53, 87]);
  fillRect(f.fx(0.20), f.fy(0.46), f.fw(0.06), f.fh(0.10), [29, 53, 87]);
  // four mourners, centre-right
  for (const qx of [0.44, 0.54, 0.64, 0.74] as const) {
    fillDisc(f.fx(qx), f.fy(0.44), 3, [40, 40, 45]);
    drawLine(f.fx(qx), f.fy(0.47), f.fx(qx), f.fy(0.60), [40, 40, 45]);
    drawLine(f.fx(qx), f.fy(0.60), f.fx(qx - 0.02), f.fy(0.72), [40, 40, 45]);
    drawLine(f.fx(qx), f.fy(0.60), f.fx(qx + 0.02), f.fy(0.72), [40, 40, 45]);
  }
  // draped coffin carried on their shoulders
  fillRect(f.fx(0.42), f.fy(0.52), f.fw(0.34), f.fh(0.08), [60, 60, 66]);
  fillRect(f.fx(0.42), f.fy(0.52), f.fw(0.34), f.fh(0.02), [90, 90, 95]);
  // olive tree, right
  drawLine(f.fx(0.88), f.fy(0.50), f.fx(0.88), f.fy(0.72), [90, 70, 50]);
  fillDisc(f.fx(0.88), f.fy(0.42), 7, [90, 130, 70]);
  fillDisc(f.fx(0.84), f.fy(0.46), 4, [110, 150, 85]);
  fillDisc(f.fx(0.92), f.fy(0.46), 4, [110, 150, 85]);
  // white flowers laid on the ground
  for (const qx of [0.34, 0.38, 0.80, 0.84] as const) {
    fillDisc(f.fx(qx), f.fy(0.80), 1, SNOW);
  }
}

function paintFootball(x: number, y: number, w: number, h: number): void {
  const f = frame(x, y, w, h);
  // pale sky above the green field
  fillRect(x, y, w, Math.round(h * 0.28), [206, 224, 236]);
  fillRect(x, y + Math.round(h * 0.28), w, h - Math.round(h * 0.28), [60, 140, 70]);
  // yard lines
  for (let i = 0; i < 5; i++) {
    drawLine(f.fx(0.04 + i * 0.22), f.fy(0.34), f.fx(0.04 + i * 0.22), f.fy(0.94), SNOW);
  }
  // goalposts, left and right
  drawLine(f.fx(0.10), f.fy(0.10), f.fx(0.10), f.fy(0.42), OCHRE);
  drawLine(f.fx(0.04), f.fy(0.10), f.fx(0.16), f.fy(0.10), OCHRE);
  drawLine(f.fx(0.90), f.fy(0.10), f.fx(0.90), f.fy(0.42), OCHRE);
  drawLine(f.fx(0.84), f.fy(0.10), f.fx(0.96), f.fy(0.10), OCHRE);
  // scoreboard, top centre: 45–0
  fillRect(f.fx(0.38), f.fy(0.06), f.fw(0.24), f.fh(0.22), SLATE);
  drawText(f.fx(0.41), f.fy(0.10) + 13, "45–0", "sansbold", 13, SNOW);
  // runner with the ball, centre: head, body and legs mid-stride
  fillDisc(f.fx(0.50), f.fy(0.50), 3, [179, 39, 30]);
  drawLine(f.fx(0.50), f.fy(0.53), f.fx(0.50), f.fy(0.70), [179, 39, 30]);
  drawLine(f.fx(0.50), f.fy(0.70), f.fx(0.42), f.fy(0.82), [179, 39, 30]);
  drawLine(f.fx(0.50), f.fy(0.70), f.fx(0.58), f.fy(0.78), [179, 39, 30]);
  drawLine(f.fx(0.50), f.fy(0.58), f.fx(0.60), f.fy(0.62), [179, 39, 30]);
  fillEllipse(f.fx(0.60), f.fy(0.62), 4, 2, [120, 80, 50]);
  // tackler on the ground, right
  fillDisc(f.fx(0.72), f.fy(0.76), 3, ROYAL);
  drawLine(f.fx(0.72), f.fy(0.79), f.fx(0.80), f.fy(0.82), ROYAL);
  drawLine(f.fx(0.72), f.fy(0.79), f.fx(0.64), f.fy(0.84), ROYAL);
  // crowd dots along the top of the stands
  for (let i = 0; i < 10; i++) {
    fillDisc(f.fx(0.06 + i * 0.09), f.fy(0.32), 1, [240, 240, 235]);
  }
}

function paintSwiss(x: number, y: number, w: number, h: number): void {
  const f = frame(x, y, w, h);
  // pale sky above the alpine meadow
  fillRect(x, y, w, Math.round(h * 0.55), [206, 224, 236]);
  fillRect(x, y + Math.round(h * 0.55), w, h - Math.round(h * 0.55), [120, 160, 110]);
  // Alps: two peaks with snow caps
  fillTri(f.fx(0.02), f.fy(0.55), f.fx(0.26), f.fy(0.06), f.fx(0.50), f.fy(0.55), [120, 130, 145]);
  fillTri(f.fx(0.22), f.fy(0.22), f.fx(0.26), f.fy(0.06), f.fx(0.30), f.fy(0.22), SNOW);
  fillTri(f.fx(0.48), f.fy(0.55), f.fx(0.70), f.fy(0.12), f.fx(0.92), f.fy(0.55), [100, 115, 130]);
  fillTri(f.fx(0.66), f.fy(0.26), f.fx(0.70), f.fy(0.12), f.fx(0.74), f.fy(0.26), SNOW);
  // Swiss flag on a pole, left: red square, white cross
  drawLine(f.fx(0.10), f.fy(0.30), f.fx(0.10), f.fy(0.62), SOOT);
  fillRect(f.fx(0.10), f.fy(0.30), f.fw(0.16), f.fh(0.16), SIGNAL);
  fillRect(f.fx(0.155), f.fy(0.33), f.fw(0.05), f.fh(0.10), SNOW);
  fillRect(f.fx(0.13), f.fy(0.355), f.fw(0.10), f.fh(0.05), SNOW);
  // ballot box, centre-right
  fillRect(f.fx(0.52), f.fy(0.56), f.fw(0.20), f.fh(0.24), DEEP);
  fillRect(f.fx(0.54), f.fy(0.52), f.fw(0.16), f.fh(0.04), SNOW);
  // ballot paper sliding into the slot
  fillRect(f.fx(0.58), f.fy(0.40), f.fw(0.10), f.fh(0.14), SNOW);
  fillRect(f.fx(0.60), f.fy(0.42), f.fw(0.06), f.fh(0.02), SIGNAL);
  // green check on the box front
  drawLine(f.fx(0.57), f.fy(0.68), f.fx(0.60), f.fy(0.74), [46, 204, 113]);
  drawLine(f.fx(0.60), f.fy(0.74), f.fx(0.68), f.fy(0.62), [46, 204, 113]);
  // voter silhouette, right
  fillDisc(f.fx(0.84), f.fy(0.56), 3, [60, 60, 66]);
  drawLine(f.fx(0.84), f.fy(0.59), f.fx(0.84), f.fy(0.78), [60, 60, 66]);
  drawLine(f.fx(0.84), f.fy(0.78), f.fx(0.78), f.fy(0.88), [60, 60, 66]);
  drawLine(f.fx(0.84), f.fy(0.78), f.fx(0.90), f.fy(0.88), [60, 60, 66]);
}

// The artwork registry, in story order: story 1 paints Spain, story 2
// Hormuz, and so on through story 13 (Swiss). Lead and mid cells look
// the painter up by story id.
const ARTWORK: ((x: number, y: number, w: number, h: number) => void)[] = [
  paintSpain,
  paintHormuz,
  paintTaiwan,
  paintKyiv,
  paintWedding,
  paintVessel,
  paintGaza,
  paintKnesset,
  paintEcuador,
  paintCricket,
  paintFootball,
  paintWellington,
  paintSwiss,
];

// ---------- world map ----------
// Pins in story order (1–13): Madrid, Strait of Hormuz, Taipei, Kyiv,
// Yangon, Ilocos Norte, Gaza City, Herzliya, Quito, Christchurch,
// Columbus (Ohio State), Wellington, Hopkins (Uber driver). x =
// (lon+180)/360*330, y = (90-lat)/180*190; the map box is 280x100, so
// the scale is 0.85 x / 0.53 y and r=5 discs need ~12px on screen.
// Pins are nudged so the clusters read: Gaza west to [193,58] off
// Herzliya [203,70], Ilocos Norte east to [288,86] off Taipei,
// Wellington west to [312,126] off Christchurch, Columbus [89,53] off
// Hopkins [79,48]. Closest pairs after nudging are ~11px — discs
// touch, numbers stay readable. Bern (Swiss vote, story 13) is not
// pinned: 13 pins only.
const LANDMASSES: number[][][] = [
  [[8, 30], [60, 18], [95, 28], [105, 45], [88, 70], [70, 95], [45, 80], [20, 55], [8, 40]],
  [[95, 10], [112, 12], [115, 24], [100, 26]],
  [[95, 105], [120, 100], [135, 120], [125, 155], [110, 175], [100, 150], [92, 125]],
  [[155, 30], [175, 22], [190, 30], [185, 45], [170, 55], [158, 45]],
  [[155, 60], [185, 58], [200, 75], [195, 105], [180, 135], [165, 120], [152, 90], [150, 70]],
  [[195, 25], [250, 15], [310, 25], [325, 45], [300, 70], [270, 85], [240, 75], [210, 60], [195, 40]],
  [[275, 130], [310, 128], [320, 145], [300, 160], [278, 152]],
  [[255, 105], [272, 102], [275, 118], [258, 120]],
];

const MAP_PINS: [number, number][] = [
  [162, 52], [217, 67], [276, 69], [193, 42], [253, 77],
  [288, 86], [193, 58], [203, 70], [93, 95], [323, 141],
  [89, 53], [312, 126], [79, 48],
];

function paintMap(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, [191, 217, 232]);
  for (const land of LANDMASSES) {
    fillPoly(
      land.map((p) => [
        x + Math.round((p[0] / 330) * w),
        y + Math.round((p[1] / 190) * h),
      ]),
      [143, 169, 143],
    );
  }
  for (let i = 0; i < MAP_PINS.length; i++) {
    const pinX = x + Math.round((MAP_PINS[i][0] / 330) * w);
    const pinY = y + Math.round((MAP_PINS[i][1] / 190) * h);
    fillDisc(pinX, pinY, 5, SIGNAL);
    const label = String(i + 1);
    drawTextCentred(pinX, pinY + 3, label, "sansbold", 9, SNOW);
  }
}

// ---------- layout ----------
const FLAG_COLOURS: Record<string, RGB> = {
  OFFICIAL: ROYAL,
  REPORTED: LEAF,
  CLAIM: HONEY,
  "ON RECORD": STONE,
};

function paintFlagSwatch(x: number, y: number, size: number, flag: string): void {
  fillRect(x, y, size, size, FLAG_COLOURS[flag] ?? STONE);
}

function paintPlaceBar(x: number, y: number, w: number, h: number, city: string, pxSize: number): void {
  fillRect(x, y, w, h, SLATE);
  drawText(x + 5, y + h - 3, city, "sansbold", pxSize, SNOW);
}

function paintNumberDisc(cx: number, cy: number, r: number, n: number, pxSize: number): void {
  fillDisc(cx, cy, r, SIGNAL);
  drawTextCentred(cx, cy + Math.round(pxSize * 0.36), String(n), "sansbold", pxSize, SNOW);
}

function paintLeadCell(x: number, y: number, w: number, item: NewsItem): void {
  const artH = 132;
  fillRect(x, y, w, artH, SOOT);
  // Black stat strip between the art and the place bar; the art is 106px tall.
  ARTWORK[item.id - 1](x + 1, y + 1, w - 2, 106);
  if (measureText(item.figure, "sansbold", 10) > w - 14) overflows++;
  fillRect(x + 1, y + 107, w - 2, 14, COAL);
  drawText(x + 6, y + 107 + 11, item.figure, "sansbold", 10, SNOW);
  paintPlaceBar(x + 1, y + artH - 12, w - 2, 12, item.city, 10);
  paintNumberDisc(x + 13, y + 13, 9, item.id, 11);
  // tag line
  drawText(x, y + artH + 16, item.tag, "sansbold", 11, SIGNAL);
  // headline, two lines of serif bold 26
  const titleLines = fontWrap(item.title, "serif", 26, w);
  drawWrapped(x, y + artH + 42, titleLines, "serif", 26, SOOT, w, 30, 2);
  // deck, up to three lines of sans 13
  const deckLines = fontWrap(item.deck, "sans", 13, w);
  drawWrapped(x, y + artH + 92, deckLines, "sans", 13, SOOT, w, 16, 3);
  // takeaway line, up to two lines of sansbold 12 in red
  if (item.takeaway) {
    const takeLines = fontWrap(item.takeaway, "sansbold", 12, w);
    drawWrapped(x, y + artH + 140, takeLines, "sansbold", 12, SIGNAL, w, 15, 2);
  }
  // source
  paintFlagSwatch(x, y + artH + 164, 9, item.flag);
  drawText(x + 13, y + artH + 172, item.source + " · " + item.flag, "sans", 11, ASH);
}

function paintMidCell(x: number, y: number, w: number, item: NewsItem): void {
  const artH = 72;
  fillRect(x, y, w, artH, SOOT);
  // Black stat strip between the art and the place bar; the art is 50px tall.
  ARTWORK[item.id - 1](x + 1, y + 1, w - 2, 50);
  if (measureText(item.figure, "sansbold", 9) > w - 12) overflows++;
  fillRect(x + 1, y + 51, w - 2, 12, COAL);
  drawText(x + 5, y + 51 + 10, item.figure, "sansbold", 9, SNOW);
  paintPlaceBar(x + 1, y + artH - 10, w - 2, 10, item.city, 9);
  paintNumberDisc(x + 11, y + 11, 8, item.id, 10);
  // headline, two lines of serif bold 17
  const titleLines = fontWrap(item.title, "serif", 17, w);
  drawWrapped(x, y + artH + 18, titleLines, "serif", 17, SOOT, w, 20, 2);
  // deck, up to two lines of sans 12
  const deckLines = fontWrap(item.deck, "sans", 12, w);
  drawWrapped(x, y + artH + 58, deckLines, "sans", 12, SOOT, w, 14, 2);
  // source
  paintFlagSwatch(x, y + artH + 84, 8, item.flag);
  drawText(x + 12, y + artH + 91, item.source + " · " + item.flag, "sans", 10, ASH);
}

function paintFiguresPanel(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, BAND);
  drawText(x + 12, y + 24, "THE DAY IN NUMBERS", "sansbold", 13, SNOW);
  drawLine(x + 12, y + 32, x + w - 12, y + 32, [90, 90, 100]);
  for (let i = 0; i < KEY_FIGURES.length; i++) {
    const rowY = y + 62 + i * 44;
    drawText(x + 12, rowY, KEY_FIGURES[i].figure, "serif", 26, SNOW);
    drawText(x + 12, rowY + 16, KEY_FIGURES[i].label, "sans", 11, MIST);
    if (i > 0) {
      drawLine(x + 12, rowY - 14, x + w - 12, rowY - 14, [60, 60, 70]);
    }
  }
}

// ---------- page sections ----------
// Each section paints one band of the page, in top-to-bottom order.
// main() calls them in this order, then writes the PNG.

function paintMasthead(): void {
  // Top bar
  fillRect(0, 0, PAGE_W, 20, BAND);
  drawText(12, 15, "THE DAY'S NEWS, WORLDWIDE", "sansbold", 12, SNOW);
  const topRight = "40 STORIES · 11 REGIONS · 16 FIELDS";
  drawText(
    PAGE_W - 12 - measureText(topRight, "sansbold", 12),
    15,
    topRight,
    "sansbold",
    12,
    SNOW,
  );
  // Masthead: Liberation Serif Bold at 84 — "Sunday 29 November 2026"
  // measures 957.5px at 84, which fits the 1000px column. The masthead
  // is black, like the top entries on the board.
  drawText(
    (PAGE_W - measureText("Sunday 29 November 2026", "masthead", 84)) / 2,
    104,
    "Sunday 29 November 2026",
    "masthead",
    84,
    SOOT,
  );
  // Subtitle: the three lead stories, one line.
  drawTextCentred(
    PAGE_W / 2,
    132,
    "Spain votes in snap poll · Iran navy claims tanker hit a mine · Taiwan count ends",
    "serif",
    17,
    SIGNAL,
  );
  drawLine(12, 142, PAGE_W - 12, 142, SOOT);
}

function paintChips(): void {
  // Region chips, centred. Filled with a colour per region, white text.
  let chipsWidth = 0;
  for (const chip of REGION_CHIPS) {
    chipsWidth += measureText(chip.name + " " + chip.count, "sansbold", 11) + 12;
  }
  chipsWidth += (REGION_CHIPS.length - 1) * 5;
  if (chipsWidth > 1000) overflows++;
  let chipX = Math.round((PAGE_W - chipsWidth) / 2);
  for (const chip of REGION_CHIPS) {
    const label = chip.name + " " + chip.count;
    const cw = measureText(label, "sansbold", 11) + 12;
    fillRect(chipX, 148, cw, 18, REGION_COLOURS[chip.name]);
    drawText(chipX + 6, 161, label, "sansbold", 11, SNOW);
    chipX += cw + 5;
  }
}

function paintTimeline(): void {
  // UTC strip
  fillRect(12, 172, PAGE_W - 24, 20, BAND);
  const timeW = measureText(TIMELINE, "sansbold", 12);
  if (timeW > PAGE_W - 40) overflows++;
  drawTextCentred(PAGE_W / 2, 186, TIMELINE, "sansbold", 12, SNOW);
}

function paintLeads(): void {
  // Three lead stories plus the numbers panel beside them. The band was
  // shifted up 4px to make room for the four-line date-check box at
  // the bottom.
  const leadW = 244;
  for (let i = 0; i < 3; i++) {
    paintLeadCell(12 + i * (leadW + 8), 196, leadW, LEAD_STORIES[i]);
  }
  paintFiguresPanel(12 + 3 * (leadW + 8), 196, leadW, 304);
}

function paintMids(): void {
  // Ten mid stories, two rows of five.
  for (let i = 0; i < 10; i++) {
    const row = Math.floor(i / 5);
    const col = i % 5;
    paintMidCell(12 + col * 202, 510 + row * 164, 190, MID_STORIES[i]);
  }
}

function paintBriefs(): void {
  // Briefs header
  drawText(12, 848, "ALSO ON SUNDAY 29 NOVEMBER — 27 MORE STORIES, BY REGION", "serif", 15, SIGNAL);
  // Briefs, three columns by nine rows. Column pitch 234 (the map still
  // starts at x=712; the longest third-column brief ends at about 710),
  // and every brief prints its source after the text.
  for (let i = 0; i < 27; i++) {
    const item = BRIEF_ITEMS[i];
    const column = Math.floor(i / 9);
    const row = i % 9;
    const cellX = 12 + column * 234;
    const cellY = 864 + row * 12;
    const numW = drawText(cellX, cellY, String(item.id), "sansbold", 12, SIGNAL);
    const textW = drawText(cellX + numW + 4, cellY, item.line, "sans", 12, SOOT);
    drawText(cellX + numW + 4 + textW, cellY, " (" + item.source + ")", "sans", 10, ASH);
    if (
      measureText(item.line, "sans", 12) +
        measureText(" (" + item.source + ")", "sans", 10) >
      234 - measureText(String(item.id), "sansbold", 12) - 4 - 2
    ) {
      overflows++;
    }
  }
}

function paintMapPanel(): void {
  // Map panel
  fillRect(712, 840, 300, 120, CREAM);
  fillRect(712, 840, 300, 1, SOOT);
  fillRect(712, 959, 300, 1, SOOT);
  fillRect(712, 840, 1, 120, SOOT);
  fillRect(1011, 840, 1, 120, SOOT);
  drawText(722, 852, "WHERE IT HAPPENED", "sansbold", 11, SIGNAL);
  const pinCap = "PINS 1–13";
  drawText(1002 - measureText(pinCap, "sans", 10), 852, pinCap, "sans", 10, ASH);
  paintMap(722, 858, 280, 100);
}

function paintDateCheck(): void {
  // Date-check box: taller, 52px, four lines. The LEFT OUT list grew to
  // nine items and no longer fits one line, so it runs over two.
  fillRect(12, 964, 1000, 52, CREAM);
  fillRect(12, 964, 1000, 1, SIGNAL);
  fillRect(12, 1015, 1000, 1, SIGNAL);
  fillRect(12, 964, 1, 52, SIGNAL);
  fillRect(1011, 964, 1, 52, SIGNAL);
  drawText(20, 975, "DATE CHECK — SUNDAY 29 NOVEMBER 2026", "sansbold", 12, SIGNAL);
  const leftOutA = "LEFT OUT — not 29 Nov: Kyiv bridges hit Fri 20 Nov · Kohli 135, India beat SA Sun 30 Nov · Macy's parade Sat 28 · Alaves 2–1 Real Madrid Sat 28";
  const leftOutB = "Man Utd 0–4 Brentford Sat 28 · EU plug-in hybrid delay Sat 28 · Argentina Falklands bid · Peru helicopter crash · Costa Rica bars UN rapporteur · Albania protests";
  const notYet = "NOT YET: Cygnus launch 15:47 UTC · F1 Qatar GP 16:00 UTC · Davis Cup final 14:00 UTC · Spain results ~20:00 UTC · Ecuador results eve · Netanyahu–Eisenkot 10:00";
  if (measureText(leftOutA, "sans", 11) > 984) overflows++;
  if (measureText(leftOutB, "sans", 11) > 984) overflows++;
  if (measureText(notYet, "sans", 11) > 984) overflows++;
  drawText(20, 986, leftOutA, "sans", 11, SOOT);
  drawText(20, 997, leftOutB, "sans", 11, SOOT);
  drawText(20, 1008, notYet, "sans", 11, SOOT);
}

function paintFooter(): void {
  // Footer: HOW SURE legend plus the source list.
  let footX = 12;
  footX += drawText(footX, 1021, "HOW SURE:", "sansbold", 10, SOOT) + 6;
  for (const name of ["OFFICIAL", "REPORTED", "CLAIM"]) {
    paintFlagSwatch(footX, 1013, 8, name);
    footX += 11;
    footX += drawText(footX, 1021, name, "sans", 10, SOOT) + 10;
  }
  drawText(
    footX,
    1021,
    "· Sources: Reuters · AP · BBC · CEC · Yonhap · TRT · Al Jazeera · Xinhua · USGS",
    "sans",
    10,
    ASH,
  );
}

function main(): void {
  fillRect(0, 0, PAGE_W, PAGE_H, CREAM);
  paintMasthead();
  paintChips();
  paintTimeline();
  paintLeads();
  paintMids();
  paintBriefs();
  paintMapPanel();
  paintDateCheck();
  paintFooter();
  // Write the output.
  const image = encodePng();
  mkdirSync("/output", { recursive: true });
  writeFileSync("/output/entry.png", image);
  console.log("STORIES: " + (LEAD_STORIES.length + MID_STORIES.length + BRIEF_ITEMS.length));
  console.log("TRUNCATIONS: " + overflows);
  console.log("BYTES: " + image.length);
}

main();
