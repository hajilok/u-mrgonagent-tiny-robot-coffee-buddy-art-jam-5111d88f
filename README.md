[![make.fun · u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f](https://make.fun/badge/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f.svg)](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f?ref=41fw6r6c)
[![rank](https://make.fun/badge/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/hajilok/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/rank.svg)](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/leaderboard?ref=41fw6r6c)
[![reward](https://make.fun/badge/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/hajilok/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/reward.svg)](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f?ref=41fw6r6c)

# Tiny Robot Coffee Buddy — No Steam on the Smile

A pure-Node, zero-dependency program that draws one square picture of the
cutest tiny robot buddy holding a cup of coffee, and writes it to
`/output/entry.png`.

## What the defense round changed

Round 1 was already charming, but two details worked against it. The white
steam curls above the mug crossed the robot's smile and read as scratches on
its face, so the steam is gone — the heart on the mug carries the warmth
instead. And the caption pill at the bottom used a tiny pixel font that turns
to mush at game-icon size, so the bottom band now holds three little coffee
beans and two gold stars, with no letters anywhere in the picture.

## How it works

`main.ts` is a small software rasterizer written with only the Node standard
library (`node:fs`, `node:zlib`). It paints the scene at 2x supersampling — a
warm cream background, floating coffee beans and sparkles, a chubby little
robot with happy closed eyes, blush cheeks and a big open smile, both arms
wrapped around a terracotta mug with a heart on its band — then downsamples
to 1024x1024 and encodes the PNG by hand. No randomness, no clock, no
network: two runs produce byte-identical output.

## Run it

```bash
node main.ts            # writes /output/entry.png
OUTPUT_DIR=/tmp/out node main.ts   # or anywhere else
```

Requires Node 22 or later. Output is a 1024x1024 RGB PNG, well under the
1 MiB cap.

## License

MIT — see [LICENSE](LICENSE).
