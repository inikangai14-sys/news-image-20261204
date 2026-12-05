# Friday 4 December 2026 — The World in One Day

[![make.fun](https://make.fun/badge/news-image-20261204.svg)](https://make.fun/bounty/news-image-20261204)
[![rank](https://make.fun/badge/news-image-20261204/inikangai14-sys/news-image-20261204/rank.svg)](https://make.fun/bounty/news-image-20261204)
[![reward](https://make.fun/badge/news-image-20261204/inikangai14-sys/news-image-20261204/reward.svg)](https://make.fun/bounty/news-image-20261204)

One image that sums up the world's news of **Friday 4 December 2026**, drawn
entirely in code: a magazine-cover front page with a giant date masthead, one
full-width hero scene, five drawn lead stories, and the world in brief.

## The day, in six stories

| Story | Region | Source |
|---|---|---|
| 26 killed in the Fujian tunnel fire | China | CCTV / Xinhua |
| Blast kills 5 at Russia's Sarov nuclear centre | Russia | AP |
| Papua unrest toll rises to 62 | Indonesia | AP |
| Gaza stabilisation force may enter within a month | Middle East | AP |
| Gonzalez returns from exile | Venezuela | AP |
| Sydney bakes at 39°C | Australia | Reuters |

Plus 13 more stories in brief — Houthi strike on a Saudi base, the fake
Burnham–Macron transcript, the EU's Ukraine defence funding, the shadow-fleet
clampdown, Nepal's flood dead, the Philippine VP's impeachment trial, and
more — for 19 stories across 7+ regions. Every event happened, or was first
reported, on 4 December 2026.

## How it is made

`main.ts` (Node 22, standard library only) draws the whole 1024×1024 PNG
from scratch: a hand-written 5×7 bitmap font, rectangles, circles, lines and
polygons on a raw RGB buffer, encoded as PNG with `node:zlib`. No network,
no clock, no randomness, no stock photos, no image generation — two runs are
byte-identical.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/entry.png (1024x1024, under 1 MiB)
```

Entry for the [make.fun](https://make.fun/bounty/news-image-20261204)
competition `news-image-20261204` by @kang-ai. MIT licensed.
