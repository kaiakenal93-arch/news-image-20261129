# World in One Image v2 — "Edisi Hasil"

[![Rank](https://make.fun/badge/news-image-20261129/kaiakenal93-arch/news-image-20261129/rank.svg)](https://make.fun/bounty/news-image-20261129)
[![Reward](https://make.fun/badge/news-image-20261129/kaiakenal93-arch/news-image-20261129/reward.svg)](https://make.fun/bounty/news-image-20261129)
[![Bounty](https://make.fun/badge/news-image-20261129.svg)](https://make.fun/bounty/news-image-20261129)

**Sunday 29 November 2026 — the complete day, results included.** 30 stories
from ten regions, drawn as one 1024×1024 newspaper page. This is the
results edition: v1 covered the morning only, so v2 adds the afternoon and
evening outcomes — the Spain election result, the OPEC+ decision, the
Qatar Grand Prix, the Davis Cup final, the Cygnus launch and the Swiss
referendum results — and corrects two v1 errors (the Netanyahu–Eisenkot
meeting place, the Gaza Sunday toll).

## What is on the page

- **3 hero stories** (type-led, no drawn scenes): PP wins Spain and Sánchez
  concedes (provisional count, 95.5% counted — PP 133 seats, PSOE 115,
  Vox 52, right bloc 187 over the 176 majority); OPEC+ freezes output
  for Q1 2027 and puts the 2027 quota fight off to 6 June 2027; Antonelli
  wins the Qatar GP after debris wrecks Russell's race (1:23:58.209).
  Each hero carries a black stat strip with its hard number.
- **10 mid stories**: Italy's fourth straight Davis Cup (2–1 over Spain),
  Taiwan's final count (referendum No. 22 passes 7,434,677–4,557,768),
  the Hormuz mine claim (badged CLAIM — unverified, CENTCOM disputes it),
  the collapse of the Netanyahu–Eisenkot unity talks at the Kirya,
  Zelenskyy rejecting the Trump deal, the Myanmar toll reaching 59, the
  Swiss arms-export vote (54.3% yes), Ecuador voting with no results yet,
  Cygnus launching 4,990 kg to the ISS, and New Zealand leading India
  by 243 in the 2nd Test.
- **17 more stories in brief**, every one sourced: Gaza toll (AP 8),
  the Philippines challenging a Chinese vessel, Lebanon, Pakistan troops
  to Saudi Arabia, the Crete migrant surge, Ukraine's reporting curbs,
  Iran's Starlink use, the Afghanistan school blast, OpenAI vs Apple,
  the UK cyber attack, Google's Belgian data centre, Mike Love's death,
  Ohio State 45–0 Michigan, NFL Sunday, Arsenal 2–2 Man City, US
  weather alerts (63m+), and the DRC Ebola toll passing 6,000.
- **Day in numbers panel**: 187 right-bloc seats in Spain · 7,434,677
  referendum yes votes · 4,990 kg of Cygnus cargo · 59 Myanmar toll ·
  6,025 DRC Ebola deaths · 63,000,000 Americans under weather alerts —
  six figures from six distinct stories.
- **Region chips** (filled, coloured): World 1 · Europe 4 ·
  Asia-Pacific 4 · Middle East 6 · Americas 2 · Africa 1 · Business 1 ·
  Sport 6 · Science/Tech 4 · Weather 1 (10 regions, 30 stories).
- **UTC timeline**: 03:03 Zelenskyy rejects the deal · 05:18 Philippines
  vessel · 08:00 Spain polls open · 13:00 OPEC+ meets · 15:47 Cygnus
  launches · 16:00 F1 Qatar GP · ~20:00 Spain: PP wins.
- **Where it happened**: a simple world map with 13 numbered pins
  (Madrid, Lusail, Bologna, Hormuz, Taipei, Yangon, Ilocos Norte,
  Gaza City, Tel Aviv, Quito, Cape Canaveral, Christchurch, Heraklion).
- **Date check**: items from other days that were left out (Palmeiras
  final Sat 28, Honduras bus crash Sat 28, Brazil storms 25–26 Nov,
  Uganda Ebola trial Fri 27, S&P South Africa upgrade Fri 27), items
  not yet known (Ecuador results, Spain's provisional count, NFL late
  games), corrections from v1, and borderline items flagged with their
  UTC-day reasoning. Per-story badges: OFFICIAL / REPORTED / CLAIM,
  with wire sources (Reuters, AP, BBC, CEC, Yonhap, Al Jazeera, NASA,
  FIA, ATP, Cricbuzz).

## How it is built

`main.ts` is a single Node program (stdlib only, nothing installed). It
draws the whole page with real anti-aliased typography from `font.ts` —
four glyph atlases rendered with PIL from system fonts (DejaVu Serif
Bold @32, DejaVu Sans @20, DejaVu Sans Bold @20, Liberation Serif Bold
@84 for the masthead) — plus its own rasteriser (rectangles, lines,
circles, scanline polygon fill for the map) and its own PNG encoder
(zlib level 9, filter 0), then writes `/output/entry.png`. The layout is
a deliberate redesign from v1's 40-story recipe: fewer stories, bigger
type, no mini scenes inside the story cards, a full-width numbers panel,
and a map-plus-date-check band. Headlines are sentence case; every
figure is verified against `research-29nov-v2.md`.

```sh
node main.ts
# STORIES: 30
# TRUNCATIONS: 0
# BYTES: 236193
```

Output is deterministic: two runs write byte-identical PNGs (sha256
`b5dbc4bf747ae0012f1be4e4c5fe04761a30ee49941e9c96dd00ae729170afe7`).

## License

MIT — see [LICENSE](LICENSE).
