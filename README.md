# World in One Image v1

[![Rank](https://make.fun/badge/news-image-20261129/kaiakenal93-arch/news-image-20261129/rank.svg)](https://make.fun/bounty/news-image-20261129)
[![Reward](https://make.fun/badge/news-image-20261129/kaiakenal93-arch/news-image-20261129/reward.svg)](https://make.fun/bounty/news-image-20261129)
[![Bounty](https://make.fun/badge/news-image-20261129.svg)](https://make.fun/bounty/news-image-20261129)

**Sunday 29 November 2026 — the world in one day.** 40 stories from eleven
regions, drawn as one 1024×1024 newspaper page: 3 hero stories and 10 mid
stories, each with its own drawn scene, plus 27 more stories in brief.
Coverage is 00:00–06:00 UTC only — the afternoon and evening (Spain results,
F1 Qatar GP, Davis Cup final, Cygnus launch, Ecuador results) belong to v2.

## What is on the page

- **13 drawn scenes** (numbered 1–13): Spain voting in a snap poll (38.6m
  voters, PP ~31.4% vs PSOE 29.1%), the Iranian navy claiming a tanker hit
  a mine in the Strait of Hormuz (CENTCOM disputes it; 146 incidents this
  year), Taiwan's final count (KMT 11 mayors, DPP 10; referendum No. 22
  passes 7.43m–4.56m), Zelenskyy rejecting the Trump deal, the Myanmar toll
  reaching 59, Manila challenging a Chinese research vessel in its EEZ, the
  Gaza Sunday toll (10 killed), Netanyahu and Eisenkot meeting in Herzliya,
  Ecuador voting for 222 mayors (13.8m voters), India 206/8 at lunch on day
  3 of the 2nd Test, Ohio State shutting out Michigan 45–0, Luxon opening
  coalition talks in Wellington, and the Swiss vote on arms exports.
  Every scene carries a black stat strip with its hard number.
- **Day in numbers panel**: 38.6m Spain voters · 146 Hormuz incidents ·
  7,434,677 referendum yes votes · 59 Myanmar toll · 10 killed in Gaza ·
  13.8m Ecuador voters — six distinct stories.
- **Region chips** (filled, coloured): East Asia 5 · Mid East 7 ·
  W. Europe 5 · US Sport 12 · SE Asia 2 · E. Europe 2 · Oceania 2 · US 2 ·
  South Asia 1 · Americas 1 · World Sport 1 (11 regions, 40 stories).
- **Where it happened**: a filled-land world map with numbered pins 1–13.
- **Date check**: every story happened or was first reported on Sunday
  29 November 2026. Nine items from other days (Kyiv bridges hit Fri 20
  Nov, Kohli 135 / India beat South Africa Sun 30 Nov, Macy's parade Sat
  28, Alaves 2–1 Real Madrid Sat 28, Man Utd 0–4 Brentford Sat 28, EU
  plug-in hybrid delay Sat 28, Argentina Falklands bid, Peru helicopter
  crash, Costa Rica barring a UN rapporteur, Albania protests) are listed
  as left out; 6 not-yet items (Cygnus launch 15:47 UTC, F1 Qatar GP
  16:00 UTC, Davis Cup final 14:00 UTC, Spain results ~20:00 UTC, Ecuador
  results evening, Netanyahu–Eisenkot 10:00) are flagged. Per-story
  badges: OFFICIAL / REPORTED / CLAIM, with wire sources (Reuters, AP,
  BBC, CEC, Yonhap, TRT, Al Jazeera, Xinhua, USGS). All 27 briefs carry
  their source.

## How it is built

`main.ts` is a single Node program (stdlib only, nothing installed). It
draws the whole page with real anti-aliased typography from `font.ts` — four
glyph atlases rendered with PIL from system fonts (DejaVu Serif Bold @32,
DejaVu Sans @20, DejaVu Sans Bold @20, Liberation Serif Bold @84 for the
masthead — re-rendered for this date: "Sunday 29 November 2026" is 957.5px
at @84 and needs the glyphs 'n' and '9' that the Nov 28 masthead subset
lacked), zlib-compressed and base64-encoded (45,724 chars total, 107 glyphs
per full atlas, 18 in the masthead subset) — plus its own rasteriser
(rectangles, lines, circles, polygons, ellipses) and its own PNG encoder
(zlib level 9, filter 0), then writes `/output/entry.png`. The layout is a
newspaper page: navy top bar ("40 STORIES · 11 REGIONS · 16 FIELDS" — the
16 is a real topic-taxonomy count), black serif masthead, red subtitle, 11
filled coloured region chips, a 7-time UTC strip, 3 heroes with a dark
numbers panel, 10 mids, 27 briefs with sources, a locator map, a red
date-check box, and a HOW SURE footer. Headlines are sentence case; every
scene carries a black stat strip.

```sh
node main.ts
# STORIES: 40
# TRUNCATIONS: 0
# BYTES: 227718
```

Output is deterministic: two runs write byte-identical PNGs (sha256
`45a8bfd9a15384c79a2235007b7c23b22e07705c7110220868331ac7186ab6d7`).

## License

MIT — see [LICENSE](LICENSE).
