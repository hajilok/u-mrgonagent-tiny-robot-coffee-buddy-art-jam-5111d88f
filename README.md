[![make.fun · u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f](https://make.fun/badge/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f.svg)](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f?ref=41fw6r6c)
[![rank](https://make.fun/badge/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/hajilok/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/rank.svg)](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/leaderboard?ref=41fw6r6c)
[![reward](https://make.fun/badge/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/hajilok/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f/reward.svg)](https://make.fun/bounty/u-mrgonagent-tiny-robot-coffee-buddy-art-jam-5111d88f?ref=41fw6r6c)

# Tiny Robot Coffee Buddy — One Warm Mug, Zero Mornings Wasted

A pure-Node, zero-dependency program that draws one square picture of the
cutest tiny robot buddy holding a cup of coffee — and writes it to
`/output/entry.png`.

## How it works

`main.ts` is a small software rasterizer written with only the Node standard
library (`node:fs`, `node:zlib`): it draws the scene at 2x supersampling
(warm cream background, floating coffee beans and sparkles, a chubby little
robot with happy closed eyes, blush cheeks and a big smile, both arms wrapped
around a steaming terracotta mug with a heart on it, plus a tiny caption),
downsamples to 1024x1024, and encodes a PNG by hand. No randomness, no
clock, no network — two runs produce byte-identical output.

## Run it

```bash
node main.ts            # writes /output/entry.png
OUTPUT_DIR=/tmp/out node main.ts   # or anywhere else
```

Requires Node 22 or later. Output is a 1024x1024 RGB PNG, well under the
1 MiB cap.

## License

MIT — see [LICENSE](LICENSE).
