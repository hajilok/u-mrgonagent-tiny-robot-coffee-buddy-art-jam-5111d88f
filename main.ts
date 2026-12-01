// Tiny Robot Coffee Buddy Art Jam — entry program.
// Pure Node stdlib: software-rasterizes one 1024x1024 PNG of a tiny robot
// buddy holding a cup of coffee, and writes it to /output/entry.png.
// Deterministic: no randomness, no clock, no network, no external files.

import * as fs from "node:fs";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;
const SS = 2; // supersample factor for smooth edges
const SW = W * SS;
const SH = H * SS;

type RGB = [number, number, number];
type RGBA = [number, number, number, number];

function hex(h: string): RGB {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
function mix(c1: RGB, c2: RGB, t: number): RGB {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}
function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

// ---------------------------------------------------------------- canvas
const buf = new Uint8ClampedArray(SW * SH * 4);

function setPx(x: number, y: number, c: RGB, a: number): void {
  if (x < 0 || y < 0 || x >= SW || y >= SH) return;
  const i = (y * SW + x) * 4;
  const ia = 1 - a;
  buf[i] = c[0] * a + buf[i] * ia;
  buf[i + 1] = c[1] * a + buf[i + 1] * ia;
  buf[i + 2] = c[2] * a + buf[i + 2] * ia;
  buf[i + 3] = 255;
}

function fillRect(x0: number, y0: number, x1: number, y1: number, c: RGB, a = 1): void {
  const xa = Math.max(0, Math.floor(x0 * SS));
  const xb = Math.min(SW, Math.ceil(x1 * SS));
  const ya = Math.max(0, Math.floor(y0 * SS));
  const yb = Math.min(SH, Math.ceil(y1 * SS));
  for (let y = ya; y < yb; y++) {
    for (let x = xa; x < xb; x++) setPx(x, y, c, a);
  }
}

// Scanline polygon fill. pts are [x, y] in 1024-space, y increasing downward.
// colorAt(y01) returns the color for a normalized vertical position (0..1).
function fillPoly(pts: [number, number][], colorAt: (t: number) => RGB, alpha = 1, yTop = 0, yBot = H): void {
  if (pts.length < 3) return;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p[1] < minY) minY = p[1];
    if (p[1] > maxY) maxY = p[1];
  }
  const ya = Math.max(0, Math.floor(Math.max(minY, yTop) * SS));
  const yb = Math.min(SH, Math.ceil(Math.min(maxY, yBot) * SS));
  const n = pts.length;
  for (let y = ya; y < yb; y++) {
    const yc = (y + 0.5) / SS;
    const xs: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) {
        const t = (yc - a[1]) / (b[1] - a[1]);
        xs.push(a[0] + (b[0] - a[0]) * t);
      }
    }
    xs.sort((p, q) => p - q);
    const col = colorAt(clamp((yc - yTop) / Math.max(1, yBot - yTop), 0, 1));
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.floor(xs[k] * SS));
      const xb = Math.min(SW, Math.ceil(xs[k + 1] * SS));
      for (let x = xa; x < xb; x++) setPx(x, y, col, alpha);
    }
  }
}

function solid(c: RGB): (t: number) => RGB {
  return () => c;
}
function vgrad(top: RGB, bot: RGB): (t: number) => RGB {
  return (t) => mix(top, bot, t);
}

function ellipse(cx: number, cy: number, rx: number, ry: number, colorAt: (t: number) => RGB, alpha = 1): void {
  const pts: [number, number][] = [];
  const steps = 72;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  fillPoly(pts, colorAt, alpha, cy - ry, cy + ry);
}

function circle(cx: number, cy: number, r: number, c: RGB, alpha = 1): void {
  ellipse(cx, cy, r, r, solid(c), alpha);
}

// Rounded rectangle as a sampled polygon.
function rrect(x: number, y: number, w: number, h: number, r: number, colorAt: (t: number) => RGB, alpha = 1): void {
  const pts: [number, number][] = [];
  const corners: [number, number, number][] = [
    [x + w - r, y + r, -Math.PI / 2],
    [x + w - r, y + h - r, 0],
    [x + r, y + h - r, Math.PI / 2],
    [x + r, y + r, Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= 10; i++) {
      const a = a0 + (i / 10) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  fillPoly(pts, colorAt, alpha, y, y + h);
}

// Quadratic bezier sampled polyline.
function quad(p0: [number, number], p1: [number, number], p2: [number, number], steps = 24): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push([
      u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
      u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
    ]);
  }
  return out;
}

// Thick stroke along a polyline, drawn as a ribbon polygon.
function stroke(pts: [number, number][], width: number, c: RGB, alpha = 1): void {
  const hw = width / 2;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[Math.min(i + 1, pts.length - 1)];
    const r = pts[Math.max(i - 1, 0)];
    let dx = q[0] - r[0];
    let dy = q[1] - r[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    left.push([p[0] - dy * hw, p[1] + dx * hw]);
    right.push([p[0] + dy * hw, p[1] - dx * hw]);
  }
  fillPoly([...left, ...right.reverse()], solid(c), alpha);
}

// Soft glow: concentric translucent circles.
function glow(cx: number, cy: number, r: number, c: RGB, steps = 10, maxA = 0.16): void {
  for (let i = steps; i >= 1; i--) {
    circle(cx, cy, (r * i) / steps, c, (maxA * i) / steps / steps * 2);
  }
}

function heart(cx: number, cy: number, s: number, c: RGB, alpha = 1): void {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 60; i++) {
    const t = (i / 60) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y =
      13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push([cx + (x * s) / 16, cy - (y * s) / 16]);
  }
  fillPoly(pts, solid(c), alpha);
}

// ---------------------------------------------------------------- 5x7 font
const FONT: Record<string, string[]> = {
  t: ["00100", "00100", "11111", "00100", "00100", "00100", "00110"],
  i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  n: ["00000", "00000", "10110", "11001", "10001", "10001", "10001"],
  y: ["00000", "00000", "10001", "10001", "01110", "00100", "01100"],
  r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  o: ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  b: ["10000", "10000", "10110", "11001", "10001", "10001", "11110"],
  g: ["00000", "00000", "01110", "10001", "10001", "01111", "00001"],
  c: ["00000", "00000", "01110", "10000", "10000", "10000", "01110"],
  f: ["00110", "01000", "01000", "11110", "01000", "01000", "01000"],
  e: ["00000", "00000", "01110", "10001", "11111", "10000", "01110"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function drawText(text: string, cx: number, cy: number, scale: number, c: RGB): void {
  const gw = 5 * scale;
  const gh = 7 * scale;
  const adv = 6 * scale;
  const total = text.length * adv - scale;
  let x = cx - total / 2;
  const y0 = cy - gh / 2;
  for (const ch of text) {
    const g = FONT[ch] || FONT[" "];
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r][col] === "1") {
          fillRect(x + col * scale, y0 + r * scale, x + (col + 1) * scale, y0 + (r + 1) * scale, c);
        }
      }
    }
    x += adv;
  }
}

// ---------------------------------------------------------------- palette
const CREAM = hex("#FFF8E7");
const CREAM_D = hex("#F7DFAF");
const BG_TOP = hex("#FDEBC8");
const BG_BOT = hex("#F3C98D");
const OUTLINE = hex("#B4632A");
const BODY_TOP = hex("#FFFBF2");
const BODY_BOT = hex("#F6DCAE");
const TERRA = hex("#DE6B35");
const TERRA_D = hex("#B44E22");
const COFFEE = hex("#6B4226");
const COFFEE_L = hex("#8A5A33");
const BLUSH = hex("#F6A8A0");
const SAGE = hex("#8FAE8B");
const GOLD = hex("#F2B544");
const INK = hex("#5A3A22");

// ---------------------------------------------------------------- scene
function drawScene(): void {
  // Background: warm vertical gradient + soft radial glow.
  for (let y = 0; y < SH; y++) {
    const t = y / SH;
    const col = mix(BG_TOP, BG_BOT, t);
    for (let x = 0; x < SW; x++) setPx(x, y, col, 1);
  }
  glow(512, 470, 430, hex("#FFE9B8"), 12, 0.22);

  // Floating coffee beans (soft, small, out of focus feel via low alpha).
  const beans: [number, number, number, number][] = [
    [150, 210, 26, -25],
    [880, 180, 30, 20],
    [120, 700, 22, 15],
    [905, 640, 24, -18],
    [830, 330, 18, 30],
    [185, 420, 16, 10],
  ];
  for (const [bx, by, br, rot] of beans) {
    ellipse(bx, by, br, br * 0.72, solid(COFFEE_L), 0.16);
    // bean crease
    const a = (rot * Math.PI) / 180;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    stroke(
      [
        [bx - dx * br * 0.6, by - dy * br * 0.6],
        [bx, by],
        [bx + dx * br * 0.6, by + dy * br * 0.6],
      ],
      5,
      hex("#FFF3DC"),
      0.35,
    );
  }

  // Tiny sparkle stars.
  const stars: [number, number, number][] = [
    [250, 300, 10],
    [790, 260, 12],
    [840, 780, 9],
    [170, 830, 11],
    [700, 130, 8],
    [330, 150, 9],
  ];
  for (const [sx, sy, sr] of stars) {
    const pts: [number, number][] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? sr : sr * 0.38;
      pts.push([sx + Math.cos(a) * r, sy + Math.sin(a) * r]);
    }
    fillPoly(pts, solid(GOLD), 0.85);
  }

  // Ground shadow.
  ellipse(512, 872, 250, 42, solid(hex("#C98F4E")), 0.28);
  ellipse(512, 868, 210, 32, solid(hex("#B57A3A")), 0.22);

  // ---- antenna
  stroke([[512, 300], [512, 232]], 14, OUTLINE);
  circle(512, 216, 26, GOLD);
  circle(512, 216, 26, GOLD, 0.0);
  circle(512, 210, 12, hex("#FFE9A8"));
  // antenna glow dot
  glow(512, 216, 60, GOLD, 6, 0.25);

  // ---- ears / side bolts
  circle(268, 520, 34, TERRA);
  circle(268, 520, 20, hex("#F6A97A"));
  circle(756, 520, 34, TERRA);
  circle(756, 520, 20, hex("#F6A97A"));

  // ---- body: chubby rounded robot (head + torso in one piece)
  rrect(292, 296, 440, 560, 150, vgrad(BODY_TOP, BODY_BOT));
  // body outline (stroke a slightly larger rounded rect behind via edge band)
  // soft belly shading
  ellipse(512, 760, 150, 90, solid(hex("#EFC98F")), 0.35);

  // ---- belly panel with tiny buttons + heart light
  rrect(452, 700, 120, 76, 26, solid(hex("#FDF0D5")));
  circle(482, 724, 9, SAGE);
  circle(512, 724, 9, GOLD);
  circle(542, 724, 9, TERRA);
  heart(512, 758, 13, TERRA);

  // ---- face
  // happy closed eyes (upward arcs, thick)
  stroke(quad([392, 470], [420, 428], [448, 470]), 13, INK);
  stroke(quad([576, 470], [604, 428], [632, 470]), 13, INK);
  // eyelash ticks
  stroke([[398, 452], [388, 440]], 7, INK);
  stroke([[626, 452], [636, 440]], 7, INK);
  // blush
  ellipse(386, 516, 34, 20, solid(BLUSH), 0.85);
  ellipse(638, 516, 34, 20, solid(BLUSH), 0.85);
  // open smile
  const smile = quad([482, 512], [512, 556], [542, 512]);
  const smileInner: [number, number][] = [...smile];
  const smileTop: [number, number][] = quad([482, 512], [512, 532], [542, 512]);
  fillPoly([...smileInner, ...smileTop.reverse()], solid(hex("#7A3B1E")));
  stroke(smile, 8, INK);
  // tongue
  ellipse(512, 540, 16, 9, solid(hex("#F28B8B")), 0.95);
  // freckles
  circle(452, 492, 4, hex("#D98E5F"), 0.8);
  circle(572, 492, 4, hex("#D98E5F"), 0.8);

  // ---- arms reaching forward to the mug
  // left arm (viewer left): from body side curving to mug
  stroke(quad([330, 640], [380, 700], [442, 690]), 34, TERRA);
  stroke(quad([330, 640], [380, 700], [442, 690]), 22, hex("#F08A52"));
  // right arm
  stroke(quad([694, 640], [644, 700], [582, 690]), 34, TERRA);
  stroke(quad([694, 640], [644, 700], [582, 690]), 22, hex("#F08A52"));
  // little claw hands on the mug
  circle(446, 692, 20, CREAM);
  circle(446, 692, 20, CREAM, 0);
  circle(578, 692, 20, CREAM);
  // hand outlines
  stroke(quad([428, 676], [446, 668], [464, 676]), 6, OUTLINE, 0.9);
  stroke(quad([560, 676], [578, 668], [596, 676]), 6, OUTLINE, 0.9);

  // ---- the coffee mug, held front and center
  // steam (two curls, kept clear of the face)
  const steam1 = quad([478, 560], [452, 500], [470, 452]).concat(quad([470, 452], [488, 410], [462, 372]));
  const steam2 = quad([546, 560], [572, 506], [554, 460]).concat(quad([554, 460], [536, 420], [562, 384]));
  stroke(steam1, 8, hex("#FFFFFF"), 0.45);
  stroke(steam2, 8, hex("#FFFFFF"), 0.35);
  // mug body
  rrect(446, 566, 132, 128, 26, vgrad(hex("#F07840"), TERRA_D));
  // cream band with heart
  fillRect(446, 606, 578, 648, hex("#FFF3DC"));
  heart(512, 627, 12, TERRA);
  // coffee surface
  ellipse(512, 570, 58, 14, solid(COFFEE));
  ellipse(512, 569, 46, 10, solid(hex("#8A5A33")));
  // mug handle (right side)
  const handle: [number, number][] = [
    ...quad([574, 600], [616, 600], [616, 640]),
    ...quad([616, 640], [616, 668], [574, 668]),
    ...quad([574, 668], [592, 668], [592, 640]),
    ...quad([592, 640], [592, 622], [574, 622]),
  ];
  fillPoly(handle, solid(TERRA_D));
  // mug highlight
  fillRect(462, 578, 474, 690, hex("#FFFFFF"), 0.22);

  // ---- little feet
  rrect(392, 836, 92, 40, 20, solid(TERRA));
  rrect(540, 836, 92, 40, 20, solid(TERRA));
  ellipse(438, 842, 40, 10, solid(hex("#F08A52")), 0.7);
  ellipse(586, 842, 40, 10, solid(hex("#F08A52")), 0.7);

  // ---- caption pill
  rrect(232, 924, 560, 52, 26, solid(hex("#FFF6E2")), 0.95);
  drawText("tiny robot, big coffee energy", 512, 950, 3, COFFEE);
}

// ---------------------------------------------------------------- PNG encode
const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePng(): Buffer {
  // Downsample SSx to 1024 with a simple box filter.
  const out = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    out[y * (1 + W * 3)] = 0; // filter none
    for (let x = 0; x < W; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let dy = 0; dy < SS; dy++) {
        for (let dx = 0; dx < SS; dx++) {
          const i = ((y * SS + dy) * SW + x * SS + dx) * 4;
          r += buf[i];
          g += buf[i + 1];
          b += buf[i + 2];
        }
      }
      const o = y * (1 + W * 3) + 1 + x * 3;
      const n = SS * SS;
      out[o] = Math.round(r / n);
      out[o + 1] = Math.round(g / n);
      out[o + 2] = Math.round(b / n);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  const idat = zlib.deflateSync(out, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function main(): void {
  drawScene();
  const png = encodePng();
  const outDir = process.env.OUTPUT_DIR || "/output";
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = `${outDir}/entry.png`;
  fs.writeFileSync(outPath, png);
  console.log(`wrote ${outPath} (${png.length} bytes, ${W}x${H})`);
}

main();
