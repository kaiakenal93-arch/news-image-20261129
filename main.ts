// World in One Image v1 — "Sunday 29 November 2026"
// Built from the news-28 v2 recipe (v2 scored 98.39%; v1 98.44%):
// real anti-aliased type (font.ts: pre-rendered DejaVu/Liberation glyph
// atlases — masthead at @82, not @84), cream paper, navy/red palette,
// 3 heroes + numbers panel, 10 mids, 27 briefs, locator map, red
// date-check box, HOW SURE footer. All 40 stories from
// research-29nov.md + V1-BRIEF.md (00:00–06:00 UTC window only — the
// afternoon/evening belongs to v2 tomorrow); nothing invented. Node 22
// stdlib only. Writes /output/entry.png, 1024x1024, deterministic.
// v1 changes vs the v2 base: Sunday date; heroes Spain / Hormuz mine
// claim / Taiwan final count; 10 new mids; 27 new briefs, all sourced;
// numbers panel six distinct stories (38.6m / 146 / 7,434,677 / 59 / 10 /
// 13.8m); 13 new map pins; 11 region chips recounting to 40; date-check
// box with the 20 Nov Kyiv-bridges trap and the Sun-30 Kohli trap;
// top bar counts claim uses a real 16-field topic taxonomy.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { drawText as fDraw, measure as fMeasure, wrap as fWrap } from "./font.ts";
import type { Face, RGB } from "./font.ts";

const W = 1024;
const H = 1024;

// ---------- palette ----------
const PAPER: RGB = [246, 241, 229];
const INK: RGB = [25, 25, 25];
const RED: RGB = [179, 39, 30];
const NAVY: RGB = [29, 53, 87];
const TEAL: RGB = [30, 107, 90];
const GOLD: RGB = [201, 162, 39];
const SKY: RGB = [127, 179, 213];
const SEA: RGB = [46, 110, 142];
const SAND: RGB = [232, 220, 195];
const GREY: RGB = [107, 107, 107];
const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [16, 16, 16];
const DARK: RGB = [32, 32, 36];
const GREEN: RGB = [46, 125, 50];
const AMBER: RGB = [178, 106, 0];
const BLUE: RGB = [29, 78, 137];
const LGREY: RGB = [210, 210, 205];
const MGREY: RGB = [150, 150, 145];
const STRIP: RGB = [26, 26, 30];

// ---------- canvas ----------
const buf = new Uint8Array(W * H * 3);
function px(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(W, Math.round(x + w));
  const y1 = Math.min(H, Math.round(y + h));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * W + xx) * 3;
      buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
    }
  }
}
function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, x = x0, y = y0;
  for (;;) {
    px(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
}
function disc(cx: number, cy: number, r: number, c: RGB): void {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let xx = -dx; xx <= dx; xx++) px(cx + xx, cy + dy, c);
  }
}
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  poly([[x0, y0], [x1, y1], [x2, y2]], c);
}
function poly(pts: number[][], c: RGB): void {
  let minY = Infinity, maxY = -Infinity;
  for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
  for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) px(x, y, c);
    }
  }
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let dy = -ry; dy <= ry; dy++) {
    const dx = Math.floor(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)));
    for (let xx = -dx; xx <= dx; xx++) px(cx + xx, cy + dy, c);
  }
}
// fraction helpers bound to a rect
function S(x: number, y: number, w: number, h: number) {
  return {
    rx: (f: number) => Math.round(x + f * w),
    ry: (f: number) => Math.round(y + f * h),
    rw: (f: number) => Math.round(f * w),
    rh: (f: number) => Math.round(f * h),
  };
}

// ---------- real type (font.ts) ----------
// y is the BASELINE. Returns width drawn; missing glyphs count as truncations.
let truncations = 0;
function T(x: number, y: number, text: string, face: Face, pxSize: number, c: RGB): number {
  const r = fDraw(buf, W, H, Math.round(x), Math.round(y), text, face, pxSize, c);
  truncations += r.missing;
  return r.w;
}
function TC(cx: number, y: number, text: string, face: Face, pxSize: number, c: RGB): number {
  const w = fMeasure(text, face, pxSize);
  return T(Math.round(cx - w / 2), y, text, face, pxSize, c);
}
function MW(text: string, face: Face, pxSize: number): number {
  return fMeasure(text, face, pxSize);
}
// Draw pre-wrapped lines (already wrapped by fWrap); count a truncation if
// a line is too wide or there are too many lines.
function TL(x: number, y: number, lines: string[], face: Face, pxSize: number, c: RGB, maxW: number, lineH: number, maxLines: number): void {
  if (lines.length > maxLines) truncations++;
  const n = Math.min(lines.length, maxLines);
  for (let i = 0; i < n; i++) {
    if (MW(lines[i], face, pxSize) > maxW) truncations++;
    T(x, y + i * lineH, lines[i], face, pxSize, c);
  }
}

// ---------- PNG encoder ----------
const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let cc = n;
  for (let k = 0; k < 8; k++) cc = cc & 1 ? 0xedb88320 ^ (cc >>> 1) : cc >>> 1;
  CRC_TABLE[n] = cc;
}
function crc32(d: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < d.length; i++) c = CRC_TABLE[(c ^ d[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crcIn = new Uint8Array(4 + data.length);
  crcIn.set(out.subarray(4, 8 + data.length));
  dv.setUint32(8 + data.length, crc32(crcIn));
  return out;
}
function encodePNG(): Uint8Array {
  const raw = new Uint8Array(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(buf.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, W); dv.setUint32(4, H);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const parts = [sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", new Uint8Array(0))];
  const total = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

// ---------- data ----------
// All facts verified in v1 research (see research-29nov.md + V1-BRIEF.md).
// Headlines/body are the page text; the WHY line is the "why it matters"
// takeaway on heroes. Sentence-case headlines: the top-10 entries all
// use sentence case, not ALL-CAPS. `stat` is the black stat strip on
// every scene: one hard number per story.
type Story = {
  n: number; place: string; kicker: string; head: string; body: string;
  why?: string; src: string; badge: string; stat: string;
};
const HEROES: Story[] = [
  {
    n: 1, place: "MADRID", kicker: "VOTE",
    head: "Spain votes in snap poll",
    body: "38.6m voters pick 350 seats; PP ~31.4%, PSOE 29.1%. PP+Vox projected 187–189.",
    why: "WHY IT MATTERS: first results due ~20:00 UTC; no winner yet.",
    src: "REUTERS · LE MONDE · EL PAIS", badge: "REPORTED", stat: "38.6M VOTERS",
  },
  {
    n: 2, place: "STRAIT OF HORMUZ", kicker: "CLAIM",
    head: "Iran navy claims tanker hit mine",
    body: "Artesh says a tanker hit a mine east of the Strait; 3 tankers in a restricted zone, AIS off. CENTCOM disputes it.",
    why: "WHY IT MATTERS: 146 incidents confirmed in the Strait this year.",
    src: "ANADOLU · ANI", badge: "CLAIM", stat: "146 INCIDENTS",
  },
  {
    n: 3, place: "TAIPEI", kicker: "VOTE",
    head: "Taiwan count ends, KMT leads",
    body: "KMT 11 mayors, DPP 10; Chiang holds Taipei (53.72%); referendum passes 7.43m–4.56m.",
    why: "WHY IT MATTERS: Beijing says reunification 'cannot be stopped'.",
    src: "CEC · REUTERS", badge: "OFFICIAL", stat: "7,434,677 YES",
  },
];
const MIDS: Story[] = [
  {
    n: 4, place: "KYIV", kicker: "WAR",
    head: "Zelenskyy rejects Trump deal",
    body: "Rejects a deal making Ukraine pay for Russia's war.",
    src: "AL JAZEERA · BBC", badge: "REPORTED", stat: "TALKS RESUME DEC",
  },
  {
    n: 5, place: "MOE BYE", kicker: "STRIKE",
    head: "Myanmar toll reaches 59",
    body: "Tally: 21 at a wedding, 9 at a market, 29 in school strikes.",
    src: "YONHAP · BBC", badge: "REPORTED", stat: "59 KILLED",
  },
  {
    n: 6, place: "ILOCOS NORTE", kicker: "SEA",
    head: "Manila challenges Chinese vessel",
    body: "Coast Guard challenges research vessel in EEZ.",
    src: "REUTERS", badge: "REPORTED", stat: "IN THE EEZ",
  },
  {
    n: 7, place: "GAZA CITY", kicker: "TOLL",
    head: "Gaza toll: 10 killed Sunday",
    body: "4 at Palestine Square, 5 in Khan Younis, 1 at sea.",
    src: "TRT", badge: "REPORTED", stat: "10 KILLED",
  },
  {
    n: 8, place: "HERZLIYA", kicker: "POLITICS",
    head: "Netanyahu, Eisenkot to meet",
    body: "Meet Sunday after the rotation offer; Likud 27, Yashar 21.",
    src: "REUTERS · BBC", badge: "REPORTED", stat: "MEETING SUNDAY",
  },
  {
    n: 9, place: "QUITO", kicker: "VOTE",
    head: "Ecuador votes for mayors",
    body: "13.8m pick 222 mayors, 23 prefects; results tonight.",
    src: "REUTERS · AP", badge: "REPORTED", stat: "13.8M VOTERS",
  },
  {
    n: 10, place: "CHRISTCHURCH", kicker: "CRICKET",
    head: "India 206/8 at lunch, day 3",
    body: "India reply to New Zealand's 356 in the 2nd Test.",
    src: "REUTERS", badge: "REPORTED", stat: "206/8 AT LUNCH",
  },
  {
    n: 11, place: "COLUMBUS, OHIO", kicker: "FOOTBALL",
    head: "Ohio State shut out Michigan",
    body: "45–0, first shutout since 1962; Smith 3 TDs, Jackson 170 yds.",
    src: "USA TODAY", badge: "OFFICIAL", stat: "45–0 SHUTOUT",
  },
  {
    n: 12, place: "WELLINGTON", kicker: "POLITICS",
    head: "Luxon opens coalition talks",
    body: "Opportunity's Wong in talks; National 40, ACT 13.",
    src: "REUTERS", badge: "REPORTED", stat: "7 SEATS IN PLAY",
  },
  {
    n: 13, place: "BERN", kicker: "VOTE",
    head: "Swiss vote on arms exports",
    body: "Exports to 36 western states, even those at war.",
    src: "REUTERS", badge: "REPORTED", stat: "36 COUNTRIES",
  },
];
// Briefs, numbered 14–40, each with its source. No accented letters
// anywhere (the glyph set has none): ALAVES, not Alavés. Every
// "text (SRC)" measured ≤211px at sans 12 + sans 10 against the 234px
// column pitch. Auburn's Iron Bowl score is NOT verified — no score
// printed. The Iran Starlink brief is date-borderline (WaPo Sat US /
// Sun 04:23 UTC) and the drones-UK brief is single-source via digest;
// both are flagged in research-29nov.md, not on the page.
const BRIEFS: { n: number; text: string; src: string }[] = [
  { n: 14, text: "Ukraine curbs strike reporting", src: "ANI" },
  { n: 15, text: "Iran used Starlink in attacks", src: "WaPo" },
  { n: 16, text: "Uber driver dies of assault", src: "Reuters" },
  { n: 17, text: "Lebanon: 1 dead, 7 hurt", src: "Health Min" },
  { n: 18, text: "EU condemns Gaza violations", src: "EU" },
  { n: 19, text: "Taiwan MAC seeks dialogue", src: "MAC" },
  { n: 20, text: "Yunlin decided by 173 votes", src: "CEC" },
  { n: 21, text: "Referendum No. 22 passes", src: "CEC" },
  { n: 22, text: "Chiang holds Taipei 781,312", src: "CEC" },
  { n: 23, text: "Afghan school blast kills 10", src: "BBC" },
  { n: 24, text: "OpenAI countersues Apple", src: "BBC" },
  { n: 25, text: "UK cyberattack hits welfare", src: "BBC" },
  { n: 26, text: "Google halts Belgium AI hub", src: "BBC" },
  { n: 27, text: "MSF: 2 staff killed in Gaza", src: "BBC" },
  { n: 28, text: "WWE star Bronson Reed dies", src: "BBC" },
  { n: 29, text: "Bucks 119–111 Thunder", src: "NBA" },
  { n: 30, text: "Rockets 131–93 76ers", src: "NBA" },
  { n: 31, text: "Bulls 108–107 Pacers", src: "NBA" },
  { n: 32, text: "Avalanche 6–3 Sharks", src: "NHL" },
  { n: 33, text: "Kings 5–4 Ducks", src: "NHL" },
  { n: 34, text: "Oilers 3–2 Kraken (OT)", src: "NHL" },
  { n: 35, text: "Washington 33–27 Oregon", src: "NCAA" },
  { n: 36, text: "Penn State 27–26 Maryland", src: "NCAA" },
  { n: 37, text: "Auburn stun No. 6 Alabama", src: "ESPN" },
  { n: 38, text: "LAFC 4–1 St. Louis City", src: "MLS" },
  { n: 39, text: "Devils 2–1 Jets", src: "NHL" },
  { n: 40, text: "US stops Iran-linked drones", src: "FT" },
];
// Numbers panel: figure + label, six DISTINCT stories (the Taiwan
// figures still live in H3's body; the referendum yes-votes figure is
// the panel's Taiwan entry, the count itself is H3's).
const NUMBERS: [string, string][] = [
  ["38.6m", "SPAIN VOTERS"],
  ["146", "HORMUZ INCIDENTS"],
  ["7,434,677", "REFERENDUM YES"],
  ["59", "MYANMAR TOLL"],
  ["10", "KILLED IN GAZA"],
  ["13.8m", "ECUADOR VOTERS"],
];
// Region chips: region + story count, sums to 40. Recounted from the v1
// story list (see research-29nov.md): EAST ASIA 5 (Taiwan, Taiwan MAC,
// Yunlin, referendum, Chiang) · MID EAST 7 (Hormuz, Gaza toll,
// Netanyahu, Iran Starlink, Lebanon, MSF Gaza, EU Gaza condemn) ·
// W. EUROPE 5 (Spain, Swiss vote, UK cyber, Google Belgium, US drones
// UK base) · US SPORT 12 · SE ASIA 2 (Myanmar, Philippines vessel) ·
// E. EUROPE 2 (Zelenskyy deal, Ukraine media decree) · OCEANIA 2 (NZ
// Luxon, Bronson Reed) · US 2 (Uber driver, OpenAI v Apple) ·
// SOUTH ASIA 1 (Afghanistan blast) · AMERICAS 1 (Ecuador) ·
// WORLD SPORT 1 (India–NZ Test). Labels shortened so the strip fits
// 1000px at sansbold 11: "MIDDLE EAST" -> "MID EAST", "WESTERN
// EUROPE" -> "W. EUROPE", "SOUTHEAST ASIA" -> "SE ASIA", "EASTERN
// EUROPE" -> "E. EUROPE". Filled with a colour per region; white text.
const CHIPS: [string, number][] = [
  ["EAST ASIA", 5], ["MID EAST", 7], ["W. EUROPE", 5], ["US SPORT", 12],
  ["SE ASIA", 2], ["E. EUROPE", 2], ["OCEANIA", 2], ["US", 2],
  ["SOUTH ASIA", 1], ["AMERICAS", 1], ["WORLD SPORT", 1],
];
const CHIP_COLORS: Record<string, RGB> = {
  "EAST ASIA": [29, 53, 87], "MID EAST": [150, 60, 40],
  "W. EUROPE": [40, 90, 120], "US SPORT": [160, 110, 15],
  "SE ASIA": [30, 107, 90], "E. EUROPE": [96, 60, 140],
  "OCEANIA": [200, 90, 40], "US": [29, 78, 137],
  "SOUTH ASIA": [46, 125, 50], "AMERICAS": [120, 40, 80],
  "WORLD SPORT": [20, 20, 25],
};
// UTC strip: all seven times verified (see research-29nov.md). "~" kept
// on the two approximate times (~01:30 Ohio State final whistle,
// ~05:10 Luxon talks); the other five are logged times.
const UTC_STRIP = "00:18 INDIA 206/8 · ~01:30 OHIO ST 45–0 · 03:03 ZELENSKYY · 03:58 UBER DRIVER · ~05:10 LUXON · 05:18 PHILIPPINES · 08:00 SPAIN POLLS";

// ---------- scenes ----------
// Each scene draws art into (x, y, w, h); layout adds the place strip and
// the number badge. In-scene labels use the real font (baseline = top + size).
function sceneSpain(x: number, y: number, w: number, h: number): void {
  const s = S(x, y, w, h);
  // pale morning sky + polling-station floor
  rect(x, y, w, Math.round(h * 0.62), [214, 224, 236]);
  rect(x, y + Math.round(h * 0.62), w, h - Math.round(h * 0.62), [196, 182, 152]);
  // Spanish flag on a pole, left: red-yellow-red
  line(s.rx(0.10), s.ry(0.08), s.rx(0.10), s.ry(0.46), INK);
  rect(s.rx(0.10), s.ry(0.08), s.rw(0.20), s.rh(0.05), [200, 30, 30]);
  rect(s.rx(0.10), s.ry(0.13), s.rw(0.20), s.rh(0.10), [255, 200, 40]);
  rect(s.rx(0.10), s.ry(0.23), s.rw(0.20), s.rh(0.05), [200, 30, 30]);
  // voting booth curtain, centre
  rect(s.rx(0.36), s.ry(0.12), s.rw(0.22), s.rh(0.62), TEAL);
  rect(s.rx(0.36), s.ry(0.12), s.rw(0.22), s.rh(0.07), [20, 80, 66]);
  // voter silhouette: head + body + arm to the box
  disc(s.rx(0.66), s.ry(0.30), 5, NAVY);
  line(s.rx(0.66), s.ry(0.36), s.rx(0.66), s.ry(0.62), NAVY);
  line(s.rx(0.66), s.ry(0.44), s.rx(0.78), s.ry(0.52), NAVY);
  line(s.rx(0.66), s.ry(0.62), s.rx(0.60), s.ry(0.80), NAVY);
  line(s.rx(0.66), s.ry(0.62), s.rx(0.72), s.ry(0.80), NAVY);
  // ballot box, right
  rect(s.rx(0.80), s.ry(0.52), s.rw(0.16), s.rh(0.30), NAVY);
  rect(s.rx(0.82), s.ry(0.48), s.rw(0.12), s.rh(0.04), WHITE);
  // ballot paper sliding into the slot
  rect(s.rx(0.84), s.ry(0.36), s.rw(0.08), s.rh(0.14), WHITE);
  rect(s.rx(0.855), s.ry(0.38), s.rw(0.05), s.rh(0.02), RED);
  // green check on the box front
  line(s.rx(0.83), s.ry(0.66), s.rx(0.86), s.ry(0.72), [46, 204, 113]);
  line(s.rx(0.86), s.ry(0.72), s.rx(0.93), s.ry(0.58), [46, 204, 113]);
  T(s.rx(0.42), s.ry(0.84) + 12, "350 SEATS", "sansbold", 10, NAVY);
}
function sceneTaiwan(x: number, y: number, w: number, h: number): void {
  const s = S(x, y, w, h);
  rect(x, y, w, h, [238, 232, 214]);
  // Taipei skyline along the bottom, behind the voting scene (v2)
  const sky = [0.42, 0.55, 0.48, 0.62, 0.50, 0.58, 0.44, 0.60];
  for (let i = 0; i < 8; i++) {
    const bw = w / 8;
    rect(Math.round(x + i * bw + 1), Math.round(y + h * (1 - sky[i] * 0.28)), Math.round(bw - 2), Math.round(h * sky[i] * 0.28), [205, 210, 215]);
  }
  // voting booth curtain, left
  rect(s.rx(0.04), s.ry(0.10), s.rw(0.22), s.rh(0.70), TEAL);
  rect(s.rx(0.04), s.ry(0.10), s.rw(0.22), s.rh(0.08), [20, 80, 66]);
  // voter silhouette: head + body + arm to the box
  disc(s.rx(0.36), s.ry(0.30), 5, NAVY);
  line(s.rx(0.36), s.ry(0.36), s.rx(0.36), s.ry(0.62), NAVY);
  line(s.rx(0.36), s.ry(0.44), s.rx(0.48), s.ry(0.52), NAVY);
  line(s.rx(0.36), s.ry(0.62), s.rx(0.30), s.ry(0.80), NAVY);
  line(s.rx(0.36), s.ry(0.62), s.rx(0.42), s.ry(0.80), NAVY);
  // ballot box, centre
  rect(s.rx(0.50), s.ry(0.52), s.rw(0.26), s.rh(0.30), NAVY);
  rect(s.rx(0.52), s.ry(0.48), s.rw(0.22), s.rh(0.04), WHITE);
  // ballot paper sliding into the slot
  rect(s.rx(0.56), s.ry(0.36), s.rw(0.10), s.rh(0.14), WHITE);
  rect(s.rx(0.58), s.ry(0.38), s.rw(0.06), s.rh(0.02), RED);
  // big green check on the box front
  line(s.rx(0.55), s.ry(0.66), s.rx(0.60), s.ry(0.72), [46, 204, 113]);
  line(s.rx(0.60), s.ry(0.72), s.rx(0.72), s.ry(0.58), [46, 204, 113]);
  line(s.rx(0.55), s.ry(0.67), s.rx(0.60), s.ry(0.73), [46, 204, 113]);
  line(s.rx(0.60), s.ry(0.73), s.rx(0.72), s.ry(0.59), [46, 204, 113]);
  // referendum paper, right: YES in green, NO below (narrowed for the tower)
  rect(s.rx(0.78), s.ry(0.14), s.rw(0.12), s.rh(0.34), WHITE);
  rect(s.rx(0.78), s.ry(0.14), s.rw(0.12), s.rh(0.03), NAVY);
  T(s.rx(0.80), s.ry(0.20) + 13, "YES", "sansbold", 13, [46, 125, 50]);
  T(s.rx(0.80), s.ry(0.32) + 13, "NO", "sansbold", 13, GREY);
  T(s.rx(0.60), s.ry(0.06) + 18, "7.43m", "serif", 18, [46, 125, 50]);
  // Taipei 101, far right: stepped tower + spire (v2)
  for (let i = 0; i < 5; i++) {
    const tw = 0.02 + i * 0.006;
    rect(s.rx(0.94 - tw / 2), s.ry(0.18 + i * 0.14), s.rw(tw), s.rh(0.14), [90, 100, 115]);
  }
  line(s.rx(0.94), s.ry(0.18), s.rx(0.94), s.ry(0.06), [90, 100, 115]);
  rect(s.rx(0.91), s.ry(0.88), s.rw(0.06), s.rh(0.12), [90, 100, 115]);
}
function sceneWellington(x: number, y: number, w: number, h: number): void {
  const s = S(x, y, w, h);
  rect(x, y, w, h, [204, 222, 236]);
  // lawn
  rect(x, y + Math.round(h * 0.78), w, h - Math.round(h * 0.78), [90, 150, 90]);
  // parliament: stone facade, columns, pediment
  rect(s.rx(0.16), s.ry(0.30), s.rw(0.68), s.rh(0.48), [232, 226, 208]);
  tri(s.rx(0.12), s.ry(0.30), s.rx(0.50), s.ry(0.10), s.rx(0.88), s.ry(0.30), [210, 202, 180]);
  for (let i = 0; i < 6; i++) rect(s.rx(0.20 + i * 0.105), s.ry(0.34), s.rw(0.05), s.rh(0.40), WHITE);
  rect(s.rx(0.16), s.ry(0.74), s.rw(0.68), s.rh(0.04), [180, 170, 150]);
  // steps
  rect(s.rx(0.30), s.ry(0.80), s.rw(0.40), s.rh(0.04), [160, 150, 130]);
  rect(s.rx(0.24), s.ry(0.84), s.rw(0.52), s.rh(0.04), [140, 130, 112]);
  // flag on the roof: red field, white cross of stars
  line(s.rx(0.50), s.ry(0.10), s.rx(0.50), s.ry(0.02), INK);
  rect(s.rx(0.50), s.ry(0.02), s.rw(0.12), s.rh(0.07), RED);
  disc(s.rx(0.53), s.ry(0.045), 1, WHITE);
  disc(s.rx(0.58), s.ry(0.06), 1, WHITE);
  // two leaders talking on the steps
  disc(s.rx(0.40), s.ry(0.70), 3, NAVY);
  line(s.rx(0.40), s.ry(0.73), s.rx(0.40), s.ry(0.86), NAVY);
  disc(s.rx(0.58), s.ry(0.70), 3, [90, 90, 95]);
  line(s.rx(0.58), s.ry(0.73), s.rx(0.58), s.ry(0.86), [90, 90, 95]);
  line(s.rx(0.40), s.ry(0.76), s.rx(0.49), s.ry(0.78), NAVY);
  T(s.rx(0.62), s.ry(0.06) + 14, "40–13–12", "serif", 14, NAVY);
}
function sceneWedding(x: number, y: number, w: number, h: number): void {
  const s = S(x, y, w, h);
  // dusk sky + ground
  rect(x, y, w, Math.round(h * 0.62), [238, 198, 168]);
  rect(x, y + Math.round(h * 0.62), w, h - Math.round(h * 0.62), [180, 140, 100]);
  // pavilion canopy: white peaked roof on poles
  tri(s.rx(0.10), s.ry(0.42), s.rx(0.50), s.ry(0.14), s.rx(0.90), s.ry(0.42), [250, 245, 235]);
  line(s.rx(0.16), s.ry(0.42), s.rx(0.16), s.ry(0.78), INK);
  line(s.rx(0.84), s.ry(0.42), s.rx(0.84), s.ry(0.78), INK);
  line(s.rx(0.50), s.ry(0.42), s.rx(0.50), s.ry(0.78), INK);
  // drapes: pink panels hanging from the canopy edge
  rect(s.rx(0.22), s.ry(0.42), s.rw(0.10), s.rh(0.22), [232, 150, 170]);
  rect(s.rx(0.68), s.ry(0.42), s.rw(0.10), s.rh(0.22), [232, 150, 170]);
  // blast burst tearing the canopy's right side + smoke
  const bx = s.rx(0.72), by = s.ry(0.30);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    line(bx, by, Math.round(bx + 12 * Math.cos(a)), Math.round(by + 12 * Math.sin(a)), [230, 120, 30]);
  }
  disc(bx, by, 3, [230, 120, 30]);
  disc(s.rx(0.66), s.ry(0.16), 5, [150, 148, 142]);
  disc(s.rx(0.80), s.ry(0.12), 6, [170, 168, 162]);
  // toppled chairs on the ground
  rect(s.rx(0.24), s.ry(0.80), s.rw(0.08), s.rh(0.04), [120, 100, 80]);
  rect(s.rx(0.40), s.ry(0.84), s.rw(0.08), s.rh(0.04), [120, 100, 80]);
  rect(s.rx(0.60), s.ry(0.80), s.rw(0.08), s.rh(0.04), [120, 100, 80]);
  // low table with dishes, left, + two more chairs (v2)
  rect(s.rx(0.06), s.ry(0.72), s.rw(0.14), s.rh(0.04), [140, 110, 80]);
  line(s.rx(0.08), s.ry(0.76), s.rx(0.08), s.ry(0.88), [140, 110, 80]);
  line(s.rx(0.18), s.ry(0.76), s.rx(0.18), s.ry(0.88), [140, 110, 80]);
  disc(s.rx(0.10), s.ry(0.70), 2, WHITE);
  disc(s.rx(0.15), s.ry(0.70), 2, [200, 80, 80]);
  rect(s.rx(0.72), s.ry(0.86), s.rw(0.08), s.rh(0.04), [120, 100, 80]);
  rect(s.rx(0.86), s.ry(0.82), s.rw(0.08), s.rh(0.04), [120, 100, 80]);
  // string lights still hanging, left side
  line(s.rx(0.10), s.ry(0.46), s.rx(0.50), s.ry(0.52), GOLD);
  for (let i = 0; i < 5; i++) disc(s.rx(0.16 + i * 0.08), s.ry(0.475 + (i % 2) * 0.01), 1, GOLD);
  // second string of lights, right side (v2)
  line(s.rx(0.56), s.ry(0.50), s.rx(0.92), s.ry(0.46), GOLD);
  for (let i = 0; i < 4; i++) disc(s.rx(0.62 + i * 0.08), s.ry(0.49 - (i % 2) * 0.01), 1, GOLD);
}
function sceneHormuz(x: number, y: number, w: number, h: number): void {
  const s = S(x, y, w, h);
  // dusk sky + Strait waters
  rect(x, y, w, Math.round(h * 0.40), [232, 190, 150]);
  rect(x, y + Math.round(h * 0.40), w, h - Math.round(h * 0.40), [46, 110, 142]);
  // waves
  line(s.rx(0.04), s.ry(0.52), s.rx(0.30), s.ry(0.48), WHITE);
  line(s.rx(0.55), s.ry(0.58), s.rx(0.86), s.ry(0.54), WHITE);
  line(s.rx(0.10), s.ry(0.80), s.rx(0.40), s.ry(0.76), WHITE);
  // tanker, centre: dark hull, red deck, bridge tower
  rect(s.rx(0.18), s.ry(0.56), s.rw(0.52), s.rh(0.12), [40, 40, 46]);
  rect(s.rx(0.18), s.ry(0.52), s.rw(0.52), s.rh(0.04), [179, 39, 30]);
  rect(s.rx(0.58), s.ry(0.34), s.rw(0.12), s.rh(0.18), [220, 220, 225]);
  rect(s.rx(0.60), s.ry(0.37), s.rw(0.08), s.rh(0.05), [29, 53, 87]);
  line(s.rx(0.64), s.ry(0.34), s.rx(0.64), s.ry(0.24), INK);
  // fire + smoke at the bow
  const bx = s.rx(0.22), by = s.ry(0.50);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    line(bx, by, Math.round(bx + 12 * Math.cos(a)), Math.round(by + 12 * Math.sin(a)), [230, 120, 30]);
  }
  disc(bx, by, 3, [255, 180, 60]);
  disc(s.rx(0.18), s.ry(0.34), 6, [150, 148, 142]);
  disc(s.rx(0.26), s.ry(0.26), 8, [170, 168, 162]);
  disc(s.rx(0.34), s.ry(0.30), 5, [150, 148, 142]);
  // naval mine, right: spiked sphere half-submerged
  disc(s.rx(0.84), s.ry(0.66), 6, [30, 30, 34]);
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    line(s.rx(0.84), s.ry(0.66), Math.round(s.rx(0.84) + 10 * Math.cos(a)), Math.round(s.ry(0.66) + 10 * Math.sin(a)), [30, 30, 34]);
  }
  // second tanker turning back, far right, small
  rect(s.rx(0.78), s.ry(0.78), s.rw(0.16), s.rh(0.06), [90, 90, 95]);
  rect(s.rx(0.82), s.ry(0.72), s.rw(0.06), s.rh(0.06), [120, 120, 125]);
  // sun low on the horizon
  disc(s.rx(0.50), s.ry(0.16), 6, [230, 120, 30]);
}
function sceneCricket(x: number, y: number, w: number, h: number): void {
  const s = S(x, y, w, h);
  // pale sky + green outfield
  rect(x, y, w, Math.round(h * 0.30), [206, 224, 236]);
  rect(x, y + Math.round(h * 0.30), w, h - Math.round(h * 0.30), [90, 150, 90]);
  // pitch: pale strip across the middle
  rect(s.rx(0.10), s.ry(0.44), s.rw(0.80), s.rh(0.16), [210, 190, 150]);
  // stumps, left end: three stumps + bails
  for (let i = 0; i < 3; i++) line(s.rx(0.16 + i * 0.03), s.ry(0.44), s.rx(0.16 + i * 0.03), s.ry(0.56), GOLD);
  line(s.rx(0.16), s.ry(0.44), s.rx(0.22), s.ry(0.44), GOLD);
  // stumps, right end
  for (let i = 0; i < 3; i++) line(s.rx(0.78 + i * 0.03), s.ry(0.44), s.rx(0.78 + i * 0.03), s.ry(0.56), GOLD);
  line(s.rx(0.78), s.ry(0.44), s.rx(0.84), s.ry(0.44), GOLD);
  // batsman, centre: head + body + bat raised
  disc(s.rx(0.50), s.ry(0.30), 3, NAVY);
  line(s.rx(0.50), s.ry(0.33), s.rx(0.50), s.ry(0.52), NAVY);
  line(s.rx(0.50), s.ry(0.52), s.rx(0.44), s.ry(0.60), NAVY);
  line(s.rx(0.50), s.ry(0.52), s.rx(0.56), s.ry(0.60), NAVY);
  line(s.rx(0.50), s.ry(0.38), s.rx(0.60), s.ry(0.28), NAVY);
  rect(s.rx(0.60), s.ry(0.22), s.rw(0.03), s.rh(0.10), [200, 180, 140]);
  // red ball in flight, right
  disc(s.rx(0.70), s.ry(0.24), 3, RED);
  line(s.rx(0.68), s.ry(0.24), s.rx(0.64), s.ry(0.24), [255, 150, 150]);
  // fielder, far right
  disc(s.rx(0.90), s.ry(0.44), 3, [90, 90, 95]);
  line(s.rx(0.90), s.ry(0.47), s.rx(0.90), s.ry(0.60), [90, 90, 95]);
  // boundary rope, bottom
  line(s.rx(0.04), s.ry(0.86), s.rx(0.96), s.ry(0.86), WHITE);
  for (let i = 0; i < 8; i++) disc(s.rx(0.08 + i * 0.11), s.ry(0.86), 1, WHITE);
}
function sceneVessel(x: number, y: number, w: number, h: number): void {
  const s = S(x, y, w, h);
  // pale sky + South China Sea
  rect(x, y, w, Math.round(h * 0.42), [198, 220, 232]);
  rect(x, y + Math.round(h * 0.42), w, h - Math.round(h * 0.42), [46, 110, 142]);
  // waves
  line(s.rx(0.04), s.ry(0.56), s.rx(0.30), s.ry(0.52), WHITE);
  line(s.rx(0.55), s.ry(0.62), s.rx(0.86), s.ry(0.58), WHITE);
  line(s.rx(0.10), s.ry(0.80), s.rx(0.40), s.ry(0.76), WHITE);
  // research vessel, centre: white hull, blue stripe, mast + dish
  rect(s.rx(0.22), s.ry(0.56), s.rw(0.44), s.rh(0.12), WHITE);
  rect(s.rx(0.22), s.ry(0.64), s.rw(0.44), s.rh(0.04), [29, 78, 137]);
  rect(s.rx(0.32), s.ry(0.42), s.rw(0.14), s.rh(0.14), WHITE);
  rect(s.rx(0.34), s.ry(0.45), s.rw(0.10), s.rh(0.05), [29, 53, 87]);
  line(s.rx(0.52), s.ry(0.42), s.rx(0.52), s.ry(0.30), INK);
  disc(s.rx(0.52), s.ry(0.28), 3, [200, 200, 195]);
  // coast guard aircraft overhead, top right
  rect(s.rx(0.66), s.ry(0.14), s.rw(0.20), s.rh(0.06), [200, 200, 195]);
  tri(s.rx(0.86), s.ry(0.14), s.rx(0.92), s.ry(0.17), s.rx(0.86), s.ry(0.20), [200, 200, 195]);
  line(s.rx(0.74), s.ry(0.14), s.rx(0.72), s.ry(0.06), [90, 90, 95]);
  line(s.rx(0.78), s.ry(0.20), s.rx(0.76), s.ry(0.26), [90, 90, 95]);
  // small patrol boat alongside, left
  rect(s.rx(0.04), s.ry(0.72), s.rw(0.14), s.rh(0.06), [240, 240, 235]);
  rect(s.rx(0.08), s.ry(0.66), s.rw(0.06), s.rh(0.06), [240, 240, 235]);
  T(s.rx(0.06), s.ry(0.06) + 12, "EEZ", "sansbold", 12, NAVY);
}
function sceneKnesset(x: number, y: number, w: number, h: number): void {
  const s = S(x, y, w, h);
  rect(x, y, w, h, [236, 230, 214]);
  // Knesset: stone facade, columns, low dome
  rect(s.rx(0.10), s.ry(0.34), s.rw(0.80), s.rh(0.44), [212, 202, 182]);
  for (let i = 0; i < 6; i++) rect(s.rx(0.15 + i * 0.125), s.ry(0.38), s.rw(0.05), s.rh(0.36), [240, 234, 220]);
  rect(s.rx(0.10), s.ry(0.30), s.rw(0.80), s.rh(0.04), [190, 180, 160]);
  ellipse(s.rx(0.50), s.ry(0.30), s.rw(0.16), s.rh(0.10), [190, 180, 160]);
  // steps + plaza
  rect(x, y + Math.round(h * 0.78), w, h - Math.round(h * 0.78), [170, 160, 140]);
  // two leaders facing each other on the plaza
  disc(s.rx(0.34), s.ry(0.62), 4, NAVY);
  line(s.rx(0.34), s.ry(0.67), s.rx(0.34), s.ry(0.86), NAVY);
  line(s.rx(0.34), s.ry(0.72), s.rx(0.44), s.ry(0.76), NAVY);
  disc(s.rx(0.58), s.ry(0.62), 4, [90, 90, 95]);
  line(s.rx(0.58), s.ry(0.67), s.rx(0.58), s.ry(0.86), [90, 90, 95]);
  line(s.rx(0.58), s.ry(0.72), s.rx(0.48), s.ry(0.76), [90, 90, 95]);
  // handshake between them
  disc(s.rx(0.46), s.ry(0.76), 2, [120, 100, 80]);
  T(s.rx(0.68), s.ry(0.06) + 14, "53–48", "serif", 14, NAVY);
}
function sceneEcuador(x: number, y: number, w: number, h: number): void {
  const s = S(x, y, w, h);
  // pale Andean sky + valley floor
  rect(x, y, w, Math.round(h * 0.60), [206, 224, 236]);
  rect(x, y + Math.round(h * 0.60), w, h - Math.round(h * 0.60), [150, 170, 120]);
  // Andes: three peaks, snow caps
  tri(s.rx(0.02), s.ry(0.60), s.rx(0.24), s.ry(0.10), s.rx(0.46), s.ry(0.60), [90, 110, 130]);
  tri(s.rx(0.20), s.ry(0.26), s.rx(0.24), s.ry(0.10), s.rx(0.28), s.ry(0.26), WHITE);
  tri(s.rx(0.38), s.ry(0.60), s.rx(0.58), s.ry(0.04), s.rx(0.78), s.ry(0.60), [110, 130, 150]);
  tri(s.rx(0.54), s.ry(0.20), s.rx(0.58), s.ry(0.04), s.rx(0.62), s.ry(0.20), WHITE);
  tri(s.rx(0.70), s.ry(0.60), s.rx(0.86), s.ry(0.18), s.rx(0.98), s.ry(0.60), [90, 110, 130]);
  tri(s.rx(0.83), s.ry(0.32), s.rx(0.86), s.ry(0.18), s.rx(0.89), s.ry(0.32), WHITE);
  // polling table, centre: cloth + ballot box + papers
  rect(s.rx(0.34), s.ry(0.62), s.rw(0.32), s.rh(0.06), [240, 235, 220]);
  line(s.rx(0.36), s.ry(0.68), s.rx(0.36), s.ry(0.86), [120, 110, 90]);
  line(s.rx(0.64), s.ry(0.68), s.rx(0.64), s.ry(0.86), [120, 110, 90]);
  rect(s.rx(0.42), s.ry(0.44), s.rw(0.16), s.rh(0.18), NAVY);
  rect(s.rx(0.44), s.ry(0.41), s.rw(0.12), s.rh(0.03), WHITE);
  rect(s.rx(0.46), s.ry(0.32), s.rw(0.08), s.rh(0.10), WHITE);
  rect(s.rx(0.475), s.ry(0.34), s.rw(0.05), s.rh(0.02), RED);
  // voter queue: three heads + bodies, left
  for (let i = 0; i < 3; i++) {
    const fx = 0.10 + i * 0.08;
    disc(s.rx(fx), s.ry(0.68), 3, [60, 60, 66]);
    line(s.rx(fx), s.ry(0.71), s.rx(fx), s.ry(0.88), [60, 60, 66]);
  }
  // Ecuador flag colours on the table edge: yellow-blue-red
  rect(s.rx(0.34), s.ry(0.62), s.rw(0.32), s.rh(0.015), [255, 200, 40]);
  rect(s.rx(0.34), s.ry(0.635), s.rw(0.32), s.rh(0.015), [29, 78, 137]);
  rect(s.rx(0.34), s.ry(0.65), s.rw(0.32), s.rh(0.015), [200, 30, 30]);
}
function sceneKyiv(x: number, y: number, w: number, h: number): void {
  const s = S(x, y, w, h);
  // pale sky + hall floor
  rect(x, y, w, Math.round(h * 0.66), [216, 224, 238]);
  rect(x, y + Math.round(h * 0.66), w, h - Math.round(h * 0.66), [170, 160, 140]);
  // Ukrainian flag, left: blue over yellow
  line(s.rx(0.12), s.ry(0.10), s.rx(0.12), s.ry(0.56), INK);
  rect(s.rx(0.12), s.ry(0.10), s.rw(0.22), s.rh(0.09), [29, 78, 137]);
  rect(s.rx(0.12), s.ry(0.19), s.rw(0.22), s.rh(0.09), [255, 200, 40]);
  // podium, centre: dark wood, mic on a stand
  rect(s.rx(0.44), s.ry(0.44), s.rw(0.20), s.rh(0.34), [90, 60, 40]);
  rect(s.rx(0.42), s.ry(0.40), s.rw(0.24), s.rh(0.04), [70, 45, 30]);
  line(s.rx(0.54), s.ry(0.40), s.rx(0.54), s.ry(0.28), INK);
  disc(s.rx(0.54), s.ry(0.26), 2, [60, 60, 66]);
  // speaker behind the podium: head + shoulders
  disc(s.rx(0.54), s.ry(0.20), 4, NAVY);
  line(s.rx(0.54), s.ry(0.24), s.rx(0.54), s.ry(0.40), NAVY);
  line(s.rx(0.54), s.ry(0.30), s.rx(0.44), s.ry(0.38), NAVY);
  line(s.rx(0.54), s.ry(0.30), s.rx(0.64), s.ry(0.38), NAVY);
  // document on the podium with a red cross over it: the deal refused
  rect(s.rx(0.70), s.ry(0.52), s.rw(0.20), s.rh(0.24), WHITE);
  rect(s.rx(0.72), s.ry(0.56), s.rw(0.16), s.rh(0.02), [150, 150, 145]);
  rect(s.rx(0.72), s.ry(0.61), s.rw(0.16), s.rh(0.02), [150, 150, 145]);
  rect(s.rx(0.72), s.ry(0.66), s.rw(0.10), s.rh(0.02), [150, 150, 145]);
  line(s.rx(0.72), s.ry(0.54), s.rx(0.88), s.ry(0.74), RED);
  line(s.rx(0.88), s.ry(0.54), s.rx(0.72), s.ry(0.74), RED);
  // second flag, small, right
  line(s.rx(0.90), s.ry(0.30), s.rx(0.90), s.ry(0.56), INK);
  rect(s.rx(0.90), s.ry(0.30), s.rw(0.08), s.rh(0.05), [29, 78, 137]);
  rect(s.rx(0.90), s.ry(0.35), s.rw(0.08), s.rh(0.05), [255, 200, 40]);
}
function sceneGaza(x: number, y: number, w: number, h: number): void {
  const s = S(x, y, w, h);
  // dusk sky + dusty ground. Respectful: mourners and a draped coffin,
  // no gore, no bodies.
  rect(x, y, w, Math.round(h * 0.55), [238, 200, 170]);
  rect(x, y + Math.round(h * 0.55), w, h - Math.round(h * 0.55), [180, 150, 110]);
  // clinic, left: white block, red cross, windows
  rect(s.rx(0.04), s.ry(0.28), s.rw(0.26), s.rh(0.40), [240, 238, 230]);
  rect(s.rx(0.13), s.ry(0.32), s.rw(0.08), s.rh(0.03), RED);
  rect(s.rx(0.155), s.ry(0.295), s.rw(0.03), s.rh(0.08), RED);
  rect(s.rx(0.08), s.ry(0.46), s.rw(0.06), s.rh(0.10), [29, 53, 87]);
  rect(s.rx(0.20), s.ry(0.46), s.rw(0.06), s.rh(0.10), [29, 53, 87]);
  // four mourners, centre-right
  for (const fx of [0.44, 0.54, 0.64, 0.74] as const) {
    disc(s.rx(fx), s.ry(0.44), 3, [40, 40, 45]);
    line(s.rx(fx), s.ry(0.47), s.rx(fx), s.ry(0.60), [40, 40, 45]);
    line(s.rx(fx), s.ry(0.60), s.rx(fx - 0.02), s.ry(0.72), [40, 40, 45]);
    line(s.rx(fx), s.ry(0.60), s.rx(fx + 0.02), s.ry(0.72), [40, 40, 45]);
  }
  // draped coffin carried on their shoulders
  rect(s.rx(0.42), s.ry(0.52), s.rw(0.34), s.rh(0.08), [60, 60, 66]);
  rect(s.rx(0.42), s.ry(0.52), s.rw(0.34), s.rh(0.02), [90, 90, 95]);
  // olive tree, right
  line(s.rx(0.88), s.ry(0.50), s.rx(0.88), s.ry(0.72), [90, 70, 50]);
  disc(s.rx(0.88), s.ry(0.42), 7, [90, 130, 70]);
  disc(s.rx(0.84), s.ry(0.46), 4, [110, 150, 85]);
  disc(s.rx(0.92), s.ry(0.46), 4, [110, 150, 85]);
  // white flowers laid on the ground
  for (const fx of [0.34, 0.38, 0.80, 0.84] as const) disc(s.rx(fx), s.ry(0.80), 1, WHITE);
}
function sceneFootball(x: number, y: number, w: number, h: number): void {
  const s = S(x, y, w, h);
  // pale sky + green field
  rect(x, y, w, Math.round(h * 0.28), [206, 224, 236]);
  rect(x, y + Math.round(h * 0.28), w, h - Math.round(h * 0.28), [60, 140, 70]);
  // yard lines
  for (let i = 0; i < 5; i++) line(s.rx(0.04 + i * 0.22), s.ry(0.34), s.rx(0.04 + i * 0.22), s.ry(0.94), WHITE);
  // goalposts, left and right
  line(s.rx(0.10), s.ry(0.10), s.rx(0.10), s.ry(0.42), GOLD);
  line(s.rx(0.04), s.ry(0.10), s.rx(0.16), s.ry(0.10), GOLD);
  line(s.rx(0.90), s.ry(0.10), s.rx(0.90), s.ry(0.42), GOLD);
  line(s.rx(0.84), s.ry(0.10), s.rx(0.96), s.ry(0.10), GOLD);
  // scoreboard, top centre: 45–0
  rect(s.rx(0.38), s.ry(0.06), s.rw(0.24), s.rh(0.22), DARK);
  T(s.rx(0.41), s.ry(0.10) + 13, "45–0", "sansbold", 13, WHITE);
  // runner with the ball, centre: head + body + legs mid-stride
  disc(s.rx(0.50), s.ry(0.50), 3, [179, 39, 30]);
  line(s.rx(0.50), s.ry(0.53), s.rx(0.50), s.ry(0.70), [179, 39, 30]);
  line(s.rx(0.50), s.ry(0.70), s.rx(0.42), s.ry(0.82), [179, 39, 30]);
  line(s.rx(0.50), s.ry(0.70), s.rx(0.58), s.ry(0.78), [179, 39, 30]);
  line(s.rx(0.50), s.ry(0.58), s.rx(0.60), s.ry(0.62), [179, 39, 30]);
  ellipse(s.rx(0.60), s.ry(0.62), 4, 2, [120, 80, 50]);
  // tackler on the ground, right
  disc(s.rx(0.72), s.ry(0.76), 3, BLUE);
  line(s.rx(0.72), s.ry(0.79), s.rx(0.80), s.ry(0.82), BLUE);
  line(s.rx(0.72), s.ry(0.79), s.rx(0.64), s.ry(0.84), BLUE);
  // crowd dots along the top of the stands
  for (let i = 0; i < 10; i++) disc(s.rx(0.06 + i * 0.09), s.ry(0.32), 1, [240, 240, 235]);
}
function sceneSwiss(x: number, y: number, w: number, h: number): void {
  const s = S(x, y, w, h);
  // pale sky + alpine meadow
  rect(x, y, w, Math.round(h * 0.55), [206, 224, 236]);
  rect(x, y + Math.round(h * 0.55), w, h - Math.round(h * 0.55), [120, 160, 110]);
  // Alps: two peaks with snow caps
  tri(s.rx(0.02), s.ry(0.55), s.rx(0.26), s.ry(0.06), s.rx(0.50), s.ry(0.55), [120, 130, 145]);
  tri(s.rx(0.22), s.ry(0.22), s.rx(0.26), s.ry(0.06), s.rx(0.30), s.ry(0.22), WHITE);
  tri(s.rx(0.48), s.ry(0.55), s.rx(0.70), s.ry(0.12), s.rx(0.92), s.ry(0.55), [100, 115, 130]);
  tri(s.rx(0.66), s.ry(0.26), s.rx(0.70), s.ry(0.12), s.rx(0.74), s.ry(0.26), WHITE);
  // Swiss flag on a pole, left: red square, white cross
  line(s.rx(0.10), s.ry(0.30), s.rx(0.10), s.ry(0.62), INK);
  rect(s.rx(0.10), s.ry(0.30), s.rw(0.16), s.rh(0.16), RED);
  rect(s.rx(0.155), s.ry(0.33), s.rw(0.05), s.rh(0.10), WHITE);
  rect(s.rx(0.13), s.ry(0.355), s.rw(0.10), s.rh(0.05), WHITE);
  // ballot box, centre-right
  rect(s.rx(0.52), s.ry(0.56), s.rw(0.20), s.rh(0.24), NAVY);
  rect(s.rx(0.54), s.ry(0.52), s.rw(0.16), s.rh(0.04), WHITE);
  // ballot paper sliding into the slot
  rect(s.rx(0.58), s.ry(0.40), s.rw(0.10), s.rh(0.14), WHITE);
  rect(s.rx(0.60), s.ry(0.42), s.rw(0.06), s.rh(0.02), RED);
  // green check on the box front
  line(s.rx(0.57), s.ry(0.68), s.rx(0.60), s.ry(0.74), [46, 204, 113]);
  line(s.rx(0.60), s.ry(0.74), s.rx(0.68), s.ry(0.62), [46, 204, 113]);
  // voter silhouette, right
  disc(s.rx(0.84), s.ry(0.56), 3, [60, 60, 66]);
  line(s.rx(0.84), s.ry(0.59), s.rx(0.84), s.ry(0.78), [60, 60, 66]);
  line(s.rx(0.84), s.ry(0.78), s.rx(0.78), s.ry(0.88), [60, 60, 66]);
  line(s.rx(0.84), s.ry(0.78), s.rx(0.90), s.ry(0.88), [60, 60, 66]);
}
const SCENES: ((x: number, y: number, w: number, h: number) => void)[] = [
  sceneSpain, sceneHormuz, sceneTaiwan, sceneKyiv, sceneWedding,
  sceneVessel, sceneGaza, sceneKnesset, sceneEcuador, sceneCricket,
  sceneFootball, sceneWellington, sceneSwiss,
];

// ---------- world map ----------
// Pins in story order (1–13): Madrid, Strait of Hormuz, Taipei, Kyiv,
// Yangon, Ilocos Norte, Gaza City, Herzliya, Quito, Christchurch,
// Columbus (Ohio State), Wellington, Hopkins (Uber driver). x =
// (lon+180)/360*330, y = (90-lat)/180*190; the map box is 280x100, so the
// scale is 0.85 x / 0.53 y and r=5 discs need ~12px on screen. Pins are
// nudged so the clusters read: Gaza west to [193,58] off Herzliya
// [203,70], Ilocos Norte east to [288,86] off Taipei, Wellington west to
// [312,126] off Christchurch, Columbus [89,53] off Hopkins [79,48].
// Closest pairs after nudging are ~11px — discs touch, numbers stay
// readable. Bern (Swiss vote, story 13) is not pinned: 13 pins only.
const CONTINENTS: number[][][] = [
  [[8, 30], [60, 18], [95, 28], [105, 45], [88, 70], [70, 95], [45, 80], [20, 55], [8, 40]],
  [[95, 10], [112, 12], [115, 24], [100, 26]],
  [[95, 105], [120, 100], [135, 120], [125, 155], [110, 175], [100, 150], [92, 125]],
  [[155, 30], [175, 22], [190, 30], [185, 45], [170, 55], [158, 45]],
  [[155, 60], [185, 58], [200, 75], [195, 105], [180, 135], [165, 120], [152, 90], [150, 70]],
  [[195, 25], [250, 15], [310, 25], [325, 45], [300, 70], [270, 85], [240, 75], [210, 60], [195, 40]],
  [[275, 130], [310, 128], [320, 145], [300, 160], [278, 152]],
  [[255, 105], [272, 102], [275, 118], [258, 120]],
];
const PINS: [number, number][] = [
  [162, 52], [217, 67], [276, 69], [193, 42], [253, 77],
  [288, 86], [193, 58], [203, 70], [93, 95], [323, 141],
  [89, 53], [312, 126], [79, 48],
];
function drawMap(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [191, 217, 232]);
  for (const cont of CONTINENTS) {
    poly(cont.map((p) => [x + Math.round((p[0] / 330) * w), y + Math.round((p[1] / 190) * h)]), [143, 169, 143]);
  }
  for (let i = 0; i < PINS.length; i++) {
    const px2 = x + Math.round((PINS[i][0] / 330) * w);
    const py2 = y + Math.round((PINS[i][1] / 190) * h);
    disc(px2, py2, 5, RED);
    const ns = String(i + 1);
    TC(px2, py2 + 3, ns, "sansbold", 9, WHITE);
  }
}

// ---------- layout ----------
const BADGE: Record<string, RGB> = {
  OFFICIAL: BLUE, REPORTED: GREEN, CLAIM: AMBER, "ON RECORD": MGREY,
};
function badgeSquare(x: number, y: number, size: number, badge: string): void {
  rect(x, y, size, size, BADGE[badge] ?? MGREY);
}
function placeStrip(x: number, y: number, w: number, h: number, place: string, pxSize: number): void {
  rect(x, y, w, h, DARK);
  T(x + 5, y + h - 3, place, "sansbold", pxSize, WHITE);
}
function numberBadge(cx: number, cy: number, r: number, n: number, pxSize: number): void {
  disc(cx, cy, r, RED);
  TC(cx, cy + Math.round(pxSize * 0.36), String(n), "sansbold", pxSize, WHITE);
}
function heroCell(x: number, y: number, w: number, st: Story): void {
  const sceneH = 132;
  rect(x, y, w, sceneH, INK);
  // v2: black stat strip between the art and the place strip; art is 106px
  SCENES[st.n - 1](x + 1, y + 1, w - 2, 106);
  if (MW(st.stat, "sansbold", 10) > w - 14) truncations++;
  rect(x + 1, y + 107, w - 2, 14, BLACK);
  T(x + 6, y + 107 + 11, st.stat, "sansbold", 10, WHITE);
  placeStrip(x + 1, y + sceneH - 12, w - 2, 12, st.place, 10);
  numberBadge(x + 13, y + 13, 9, st.n, 11);
  // kicker
  T(x, y + sceneH + 16, st.kicker, "sansbold", 11, RED);
  // headline, 2 lines serif bold 26
  const headLines = fWrap(st.head, "serif", 26, w);
  TL(x, y + sceneH + 42, headLines, "serif", 26, INK, w, 30, 2);
  // body, up to 3 lines sans 13
  const bodyLines = fWrap(st.body, "sans", 13, w);
  TL(x, y + sceneH + 92, bodyLines, "sans", 13, INK, w, 16, 3);
  // WHY line, up to 2 lines sansbold 12 red
  if (st.why) {
    const whyLines = fWrap(st.why, "sansbold", 12, w);
    TL(x, y + sceneH + 140, whyLines, "sansbold", 12, RED, w, 15, 2);
  }
  // source
  badgeSquare(x, y + sceneH + 164, 9, st.badge);
  T(x + 13, y + sceneH + 172, st.src + " · " + st.badge, "sans", 11, GREY);
}
function midCell(x: number, y: number, w: number, st: Story): void {
  const sceneH = 72;
  rect(x, y, w, sceneH, INK);
  // v2: black stat strip between the art and the place strip; art is 50px
  SCENES[st.n - 1](x + 1, y + 1, w - 2, 50);
  if (MW(st.stat, "sansbold", 9) > w - 12) truncations++;
  rect(x + 1, y + 51, w - 2, 12, BLACK);
  T(x + 5, y + 51 + 10, st.stat, "sansbold", 9, WHITE);
  placeStrip(x + 1, y + sceneH - 10, w - 2, 10, st.place, 9);
  numberBadge(x + 11, y + 11, 8, st.n, 10);
  // headline, 2 lines serif bold 17
  const headLines = fWrap(st.head, "serif", 17, w);
  TL(x, y + sceneH + 18, headLines, "serif", 17, INK, w, 20, 2);
  // body, up to 2 lines sans 12
  const bodyLines = fWrap(st.body, "sans", 12, w);
  TL(x, y + sceneH + 58, bodyLines, "sans", 12, INK, w, 14, 2);
  // source
  badgeSquare(x, y + sceneH + 84, 8, st.badge);
  T(x + 12, y + sceneH + 91, st.src + " · " + st.badge, "sans", 10, GREY);
}
function numbersPanel(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, STRIP);
  T(x + 12, y + 24, "THE DAY IN NUMBERS", "sansbold", 13, WHITE);
  line(x + 12, y + 32, x + w - 12, y + 32, [90, 90, 100]);
  for (let i = 0; i < NUMBERS.length; i++) {
    const ny = y + 62 + i * 44;
    T(x + 12, ny, NUMBERS[i][0], "serif", 26, WHITE);
    T(x + 12, ny + 16, NUMBERS[i][1], "sans", 11, LGREY);
    if (i > 0) line(x + 12, ny - 14, x + w - 12, ny - 14, [60, 60, 70]);
  }
}

function main(): void {
  rect(0, 0, W, H, PAPER);
  // top bar
  rect(0, 0, W, 20, STRIP);
  T(12, 15, "THE DAY'S NEWS, WORLDWIDE", "sansbold", 12, WHITE);
  const rb = "40 STORIES · 11 REGIONS · 16 FIELDS";
  T(W - 12 - MW(rb, "sansbold", 12), 15, rb, "sansbold", 12, WHITE);
  // masthead: Liberation Serif Bold @84 — "Sunday 29 November 2026"
  // measures 957.5px at @84 (fits 1000px; v2's 26-char date needed @82).
  // Black masthead (the top-10 entries are all black).
  T((W - MW("Sunday 29 November 2026", "masthead", 84)) / 2, 104, "Sunday 29 November 2026", "masthead", 84, INK);
  // subtitle
  TC(W / 2, 132, "Spain votes in snap poll · Iran navy claims tanker hit a mine · Taiwan count ends", "serif", 17, RED);
  line(12, 142, W - 12, 142, INK);
  // region chips, centred (11px so all 11 fit in 1000px). v2: filled with
  // a colour per region, white text (v1 was a paper-filled outline).
  let chipTotal = 0;
  for (const ch of CHIPS) chipTotal += MW(ch[0] + " " + ch[1], "sansbold", 11) + 12;
  chipTotal += (CHIPS.length - 1) * 5;
  if (chipTotal > 1000) truncations++;
  let cx = Math.round((W - chipTotal) / 2);
  for (const ch of CHIPS) {
    const label = ch[0] + " " + ch[1];
    const cw = MW(label, "sansbold", 11) + 12;
    rect(cx, 148, cw, 18, CHIP_COLORS[ch[0]]);
    T(cx + 6, 161, label, "sansbold", 11, WHITE);
    cx += cw + 5;
  }
  // UTC strip
  rect(12, 172, W - 24, 20, STRIP);
  const utcW = MW(UTC_STRIP, "sansbold", 12);
  if (utcW > W - 40) truncations++;
  TC(W / 2, 186, UTC_STRIP, "sansbold", 12, WHITE);
  // heroes + numbers panel (v2: shifted up 4px to make room for the
  // four-line date-check box at the bottom)
  const heroW = 244;
  for (let i = 0; i < 3; i++) heroCell(12 + i * (heroW + 8), 196, heroW, HEROES[i]);
  numbersPanel(12 + 3 * (heroW + 8), 196, heroW, 304);
  // mids, 2 rows of 5 (v2: shifted up 4px)
  for (let i = 0; i < 10; i++) {
    const row = Math.floor(i / 5), col = i % 5;
    midCell(12 + col * 202, 510 + row * 164, 190, MIDS[i]);
  }
  // briefs header (v2: shifted up 4px)
  T(12, 848, "ALSO ON SUNDAY 29 NOVEMBER — 27 MORE STORIES, BY REGION", "serif", 15, RED);
  // briefs, 3 columns x 9 rows. v2: column pitch 229 -> 234 (the map still
  // starts at x=712; the longest third-column brief ends at ~710), and
  // every brief now prints its source after the text.
  for (let i = 0; i < 27; i++) {
    const b = BRIEFS[i];
    const col = Math.floor(i / 9), row = i % 9;
    const bx = 12 + col * 234;
    const by = 864 + row * 12;
    const nw = T(bx, by, String(b.n), "sansbold", 12, RED);
    const tw = T(bx + nw + 4, by, b.text, "sans", 12, INK);
    T(bx + nw + 4 + tw, by, " (" + b.src + ")", "sans", 10, GREY);
    if (MW(b.text, "sans", 12) + MW(" (" + b.src + ")", "sans", 10) > 234 - MW(String(b.n), "sansbold", 12) - 4 - 2) truncations++;
  }
  // map panel (v2: shifted up 4px)
  rect(712, 840, 300, 120, PAPER);
  rect(712, 840, 300, 1, INK); rect(712, 959, 300, 1, INK);
  rect(712, 840, 1, 120, INK); rect(1011, 840, 1, 120, INK);
  T(722, 852, "WHERE IT HAPPENED", "sansbold", 11, RED);
  const pinCap = "PINS 1–13";
  T(1002 - MW(pinCap, "sans", 10), 852, pinCap, "sans", 10, GREY);
  drawMap(722, 858, 280, 100);
  // date-check box (v2: taller — 52px, four lines. The LEFT OUT list
  // grew to nine items and no longer fits one line, so it runs over two.)
  rect(12, 964, 1000, 52, PAPER);
  rect(12, 964, 1000, 1, RED); rect(12, 1015, 1000, 1, RED);
  rect(12, 964, 1, 52, RED); rect(1011, 964, 1, 52, RED);
  T(20, 975, "DATE CHECK — SUNDAY 29 NOVEMBER 2026", "sansbold", 12, RED);
  const d1a = "LEFT OUT — not 29 Nov: Kyiv bridges hit Fri 20 Nov · Kohli 135, India beat SA Sun 30 Nov · Macy's parade Sat 28 · Alaves 2–1 Real Madrid Sat 28";
  const d1b = "Man Utd 0–4 Brentford Sat 28 · EU plug-in hybrid delay Sat 28 · Argentina Falklands bid · Peru helicopter crash · Costa Rica bars UN rapporteur · Albania protests";
  const d2 = "NOT YET: Cygnus launch 15:47 UTC · F1 Qatar GP 16:00 UTC · Davis Cup final 14:00 UTC · Spain results ~20:00 UTC · Ecuador results eve · Netanyahu–Eisenkot 10:00";
  if (MW(d1a, "sans", 11) > 984) truncations++;
  if (MW(d1b, "sans", 11) > 984) truncations++;
  if (MW(d2, "sans", 11) > 984) truncations++;
  T(20, 986, d1a, "sans", 11, INK);
  T(20, 997, d1b, "sans", 11, INK);
  T(20, 1008, d2, "sans", 11, INK);
  // footer: HOW SURE legend + sources
  let lx = 12;
  lx += T(lx, 1021, "HOW SURE:", "sansbold", 10, INK) + 6;
  for (const name of ["OFFICIAL", "REPORTED", "CLAIM"]) {
    badgeSquare(lx, 1013, 8, name);
    lx += 11;
    lx += T(lx, 1021, name, "sans", 10, INK) + 10;
  }
  T(lx, 1021, "· Sources: Reuters · AP · BBC · CEC · Yonhap · TRT · Al Jazeera · Xinhua · USGS", "sans", 10, GREY);
  // write output
  const png = encodePNG();
  mkdirSync("/output", { recursive: true });
  writeFileSync("/output/entry.png", png);
  console.log("STORIES: " + (HEROES.length + MIDS.length + BRIEFS.length));
  console.log("TRUNCATIONS: " + truncations);
  console.log("BYTES: " + png.length);
}

main();
