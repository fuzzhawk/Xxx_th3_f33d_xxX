// Terraform: a city and a jungle taking turns, in a loop. A strip of greebleworks city (the platformer's
// facades, skies and far layers) scrolls by and wraps around. Phase 1: every tap sends a spore bomb, a
// moss laser or a swarm of mutant frogs, and the city turns into a verdant jungle; when the last of it is
// green, phase 2: the taps send girders, greeble paint or a swarm of construction drones, and the city is
// built back; then the jungle again. No interface: which ability a tap sends changes at random.
//
// The world is two complete pictures of the same strip, cell by cell (3 px): the city as it was and the
// jungle it becomes (overgrown stumps of the towers, giant trees, fungus spires, vines, a mossy floor).
// Each cell shows one or the other, so a phase ends exactly when every cell that differs has turned.
// On top runs a falling-sand simulation: where a cell turns into open air its material crumbles into
// grains that fall and pile (sand and rubble from the city, leaf litter from the jungle); any part of a
// tower (or later, of the jungle) left without support from the ground falls whole and shatters; bombs
// throw grains that land and settle; frogs dig through roofs. Resting grains compost into moss (or
// crumble to dust) and fade, so the picture comes clean in the end.
import { Game, W, H } from './engine.js';
import { mulberry32 } from '../util.js';
import { art } from './platformer-look.js';
import { fallbackTex } from './platformer-sand.js';

const TAU = Math.PI * 2;
const CS = 3, WL = 420, GH = 120, ROCK = 4, G = GH - ROCK, N = WL * GH, LPX = WL * CS;
const SY = H - GH * CS - 6;               // the screen y of the world's top row
const VW = Math.ceil(W / CS) + 2, VW2 = (VW >> 1) + 1, GH2 = GH >> 1;
const CW = Math.ceil(WL / 16), CH = Math.ceil(GH / 16);
const SPEED = 24;                           // px a second the strip drifts by
const LF = [0.05, 0.11, 0.17, 0.24];
// loose grains (the falling-sand layer)
const SAND = 1, RUBBLE = 2, LEAF = 3, MOSSG = 4, FALL = 5;
// particles
const P_EJ = 0, P_SPORE = 1, P_SPARK = 2, P_PAINT = 3, P_FLY = 4, P_DUST = 5;
// what a tap sends, by phase (the names of the methods that send it)
const GREEN = ['sendBomb', 'sendLaser', 'sendFrogs'], BUILD = ['sendGirder', 'sendPaint', 'sendDrones'];

const cb = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
const pk = (r, g, b) => ((255 << 24) | (cb(b) << 16) | (cb(g) << 8) | cb(r)) >>> 0;
const cR = (c) => c & 255, cG = (c) => (c >>> 8) & 255, cB = (c) => (c >>> 16) & 255;
const scl = (c, k) => pk(cR(c) * k, cG(c) * k, cB(c) * k);
const mixc = (c, r, g, b, k) => pk(cR(c) + (r - cR(c)) * k, cG(c) + (g - cG(c)) * k, cB(c) + (b - cB(c)) * k);
const h2 = (x, y, k = 0) => { let q = (x * 374761393 + y * 668265263 + k * 1442695041) | 0; q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; };
const wrapX = (x) => ((x % WL) + WL) % WL;
// value noise that repeats every WL cells (s must divide 420), so the strip has no seam
const vp1 = (x, s, k) => { const P = WL / s, f = x / s, i = Math.floor(f), u = f - i, w = u * u * (3 - 2 * u); return h2(((i % P) + P) % P, 7, k) * (1 - w) + h2((((i + 1) % P) + P) % P, 7, k) * w; };
const vn2 = (x, y, s, k) => {
  const fx = x / s, fy = y / s, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (h2(ix, iy, k) * (1 - a) + h2(ix + 1, iy, k) * a) * (1 - b) + (h2(ix, iy + 1, k) * (1 - a) + h2(ix + 1, iy + 1, k) * a) * b;
};
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

const MOSS = [[20, 40, 18], [38, 82, 34], [70, 130, 52], [130, 186, 90]];
const LEAVES = [[16, 46, 24], [26, 76, 34], [44, 110, 44], [76, 150, 58], [120, 190, 80]];
const BARK = [[42, 36, 24], [56, 48, 30], [72, 62, 38]];
const SPIRES = [[120, 160, 96], [96, 150, 90], [140, 170, 104], [110, 150, 120]];
const VINES = [[34, 140, 64], [56, 170, 60], [96, 196, 54], [40, 120, 48]];
const BUD = [[210, 255, 140], [170, 255, 170], [230, 255, 190]];
const CORE = [[170, 255, 90], [120, 255, 150], [210, 255, 120]];
const NEON = [[255, 70, 150], [60, 220, 255], [255, 190, 60], [210, 214, 220]];
const HAZE = [58, 66, 72];
const GRADE = [[110, 150, 190, 0.06], [90, 210, 110, 0.06]];

export class Terraform extends Game {
  static noMods = ['lowg', 'heavy', 'giant', 'tiny', 'trails', 'wobble', 'party', 'chaos', 'swarm', 'glass'];
  static ownWarm = true; // draws evening's warm filter itself (engine.js, modes.js)
  setup() {
    this.dprCap = 1.5; this.fq = [];
    this.A = art(); if (!this.A.done) this.A.subs.add(this);
    this.rr = mulberry32(((this.post.seed || 1) ^ 0x7e44a) >>> 0);
    const U8 = () => new Uint8Array(N), U32 = () => new Uint32Array(N);
    this.cityC = U32(); this.cityG = U8(); this.cityF = U8(); this.jungC = U32(); this.jungG = U8();
    this.own = U8(); this.fresh = U8(); this.diff = U8();
    this.lt = U8(); this.lc = U32(); this.ll = U8(); this.stamp = U8(); this.act = new Uint8Array(CW * CH);
    this.vis = new Uint16Array(N); this.gen = 0; this.queue = new Int32Array(N);
    this.cv = mk(VW, GH); this.cx = this.cv.getContext('2d'); this.img = this.cx.createImageData(VW, GH); this.px = new Uint32Array(this.img.data.buffer);
    this.gv = mk(VW2, GH2); this.gx = this.gv.getContext('2d'); this.gimg = this.gx.createImageData(VW2, GH2); this.gpx = new Uint32Array(this.gimg.data.buffer);
    this.ar = new Uint16Array(VW2 * GH2); this.ag = new Uint16Array(VW2 * GH2); this.ab = new Uint16Array(VW2 * GH2); this.xs = new Int32Array(VW);
    this.tex = [1, 2, 3, 4].map(fallbackTex); this.texOn = false;
    this.makeCity(); this.makeJungle(); this.paintCity(); this.count();
    this.phase = 0; this.target = 1; this.cycles = 0;
    this.cam = this.rr() * LPX;
    this.freshL = []; this.glows = []; this.front = []; this.fronts = []; this.beams = []; this.bombs = []; this.frogs = []; this.drones = []; this.girders = []; this.brushes = []; this.parts = []; this.rings = []; this.wx = [];
    this.abi = Math.floor(this.rr() * 3); this.abT = this.R(3, 6); this.cool = 0; this.aiT = 1.2; this.sweep = null; this.cele = 0; this.shake = 0; this.flash = 0; this.colT = 0.5; this.decayX = 0; this.tick = 0; this.boost = 0; this.lightK = 1; this.flk = 9;
    this.tints = new Map(); this.pats = new Map();
  }
  R(a = 0, b = 1) { return a + this.rr() * (b - a); }
  hud() { return ''; }

  // ---------------------------------------------------------------- the two pictures
  makeCity() {
    this.blds = [];
    let x = 3;
    for (;;) {
      x += 1 + Math.floor(this.R(0, 3)) + (this.rr() < 0.3 ? 3 + Math.floor(this.R(0, 6)) : 0);
      const w = 8 + Math.floor(this.R(0, 20));
      if (x + w > WL - 3) break;
      const hgt = Math.floor(22 + Math.pow(this.rr(), 1.1) * (G - 34));
      const b = { x0: x, w, top: G - hgt, hgt, steps: [], ant: -1, antH: 0, tex: Math.floor(this.R(0, 64)), ox: Math.floor(this.R(0, 64)), oy: Math.floor(this.R(0, 64)), dark: this.R(0.8, 1.15), seed: Math.floor(this.R(0, 1e6)) };
      for (let s = 0, n = this.rr() < 0.6 ? 1 + Math.floor(this.R(0, 2)) : 0, y = b.top; s < n; s++) { y += Math.floor(hgt * this.R(0.12, 0.32)); const ins = 1 + Math.floor(this.R(0, w / 5)); if (w - ins * 2 > 4) b.steps.push([y, ins * (s + 1)]); }
      if (this.rr() < 0.55) { b.ant = 2 + Math.floor(this.R(0, w - 4)); b.antH = 3 + Math.floor(this.R(0, 11)); }
      this.blds.push(b); x += w;
    }
  }
  // the city in its facades (greebleworks' once they are baked): a texel to a cell, lit windows, antennas
  paintCity() {
    const C = this.cityC, Gl = this.cityG, F = this.cityF;
    const tone = (r, g, b, k) => pk((r + (HAZE[0] - r) * 0.25) * 0.8 * k, (g + (HAZE[1] - g) * 0.25) * 0.8 * k, (b + (HAZE[2] - b) * 0.25) * 0.8 * k);
    C.fill(0); Gl.fill(0); F.fill(0);
    for (let x = 0; x < WL; x++) for (let y = G; y < GH; y++) { const v = (y === G ? 48 : 24) + h2(x, y, 5) * 10, i = y * WL + x; C[i] = pk(v, v * 0.97, v * 0.95); if (y === G + 1 && x % 14 < 5) C[i] = pk(96, 88, 58); }
    for (const b of this.blds) {
      const T = this.tex[b.tex % this.tex.length];
      for (let lx = 0; lx < b.w; lx++) {
        let top = b.top; for (const [sy, ins] of b.steps) if (lx < ins || lx >= b.w - ins) top = Math.max(top, sy);
        const x = b.x0 + lx, edge = lx === 0 || lx === b.w - 1;
        for (let y = top; y < G; y++) {
          const ti = ((G - 1 - y + b.oy) % T.h) * T.w + ((lx + b.ox) % T.w), c = T.data[ti], g = T.glow[ti], i = y * WL + x;
          C[i] = tone(cR(c), cG(c), cB(c), b.dark * (edge ? 0.55 : y === top ? 1.25 : 1));
          if (g > 40) { Gl[i] = Math.min(255, g * 1.2); C[i] = pk(cR(c) * 1.1, cG(c) * 1.05, cB(c)); F[i] = h2(x, y, b.seed) < 0.05 ? 2 : 0; }
        }
        if (lx === b.ant) for (let y = top - b.antH; y < top; y++) { const i = y * WL + x; C[i] = tone(40, 40, 44, 1); if (y === top - b.antH) { Gl[i] = 255; C[i] = pk(255, 40, 30); F[i] = 1; } }
      }
    }
  }
  // the jungle: a mossy floor, overgrown stumps where the towers stood, giant trees, spires, vines, ferns
  makeJungle() {
    const J = this.jungC, Jg = this.jungG, R = () => this.rr();
    const put = (x, y, c, g = 0) => { if (y < 0 || y >= GH) return; const i = y * WL + wrapX(x); J[i] = c; Jg[i] = g; };
    const floor = (this.floor = new Int16Array(WL));
    for (let x = 0; x < WL; x++) {
      const f = 2 + Math.floor(vp1(x, 20, 3) * 4 + vp1(x, 6, 4) * 2);
      floor[x] = f;
      for (let y = G; y < GH; y++) { const n = h2(x, y, 7); put(x, y, pk(30 + n * 12, 24 + n * 9, 16 + n * 6)); }
      for (let y = G - f; y < G; y++) { const n = h2(x, y, 8), m = MOSS[y === G - f ? 3 : n < 0.5 ? 1 : 2]; put(x, y, pk(m[0] * (0.85 + n * 0.3), m[1] * (0.85 + n * 0.3), m[2])); }
      if (h2(x, 1, 9) < 0.35) put(x, G - f - 1, pk(60 + h2(x, 2, 9) * 50, 140 + h2(x, 3, 9) * 60, 60));
    }
    for (const b of this.blds) {
      const hs = Math.floor(b.hgt * this.R(0.16, 0.5)), sd = b.seed;
      for (let lx = 0; lx < b.w; lx++) {
        const x = b.x0 + lx, base = G - floor[x], top = base - Math.floor(hs * (0.7 + 0.3 * vn2(x, 0, 3, sd)));
        for (let y = top; y < base; y++) {
          const n = vn2(x, y, 3, sd), vein = Math.abs(vn2(x, y, 5, sd + 1) - 0.5) < 0.03, m = vein ? MOSS[3] : MOSS[n < 0.45 ? 0 : n < 0.75 ? 1 : 2], k = 0.8 + n * 0.35;
          put(x, y, pk(m[0] * k, m[1] * k, m[2] * k), h2(x, y, sd) < 0.006 ? 200 : 0);
        }
        if (h2(x, 4, sd) < 0.12) this.vine(x, top, 3 + Math.floor(R() * 10), put, -1);
      }
    }
    for (let x = Math.floor(R() * 10); x < WL;) { if (R() < 0.7) this.spires(x, G - floor[wrapX(x)], put); x += 12 + Math.floor(R() * 22); }
    for (let x = Math.floor(R() * 20); x < WL - 10;) { this.tree(x, G - floor[wrapX(x)], put); x += 30 + Math.floor(R() * 30); }
    for (let x = 0; x < WL; x += 4 + Math.floor(R() * 8)) { const r = 2 + Math.floor(R() * 3), base = G - floor[wrapX(x)]; for (let dy = -r; dy <= 0; dy++) for (let dx = -r - 1; dx <= r + 1; dx++) if ((dx * dx) / ((r + 1) * (r + 1)) + (dy * dy) / (r * r) <= 1 && h2(x + dx, dy, 11) > 0.2) { const L = LEAVES[2 + Math.floor(h2(x + dx, dy, 12) * 3)]; put(x + dx, base + dy - 1, pk(L[0], L[1], L[2])); } }
  }
  vine(x, y, len, put, dir = 1) {
    const R = () => this.rr(), vc = VINES[Math.floor(R() * VINES.length)];
    for (let s = 0; s < len; s++) {
      put(x, y, pk(vc[0] * (0.8 + R() * 0.4), vc[1] * (0.8 + R() * 0.4), vc[2]));
      if (R() < 0.14) put(x + (R() < 0.5 ? -1 : 1), y, pk(vc[0] * 1.2, vc[1] * 1.25, vc[2] * 1.1));
      y += dir; if (R() < 0.12) x += R() < 0.5 ? -1 : 1;
    }
    const b = BUD[Math.floor(R() * 3)]; put(x, y, pk(b[0], b[1], b[2]), 230);
  }
  spires(x, base, put) {
    const R = () => this.rr();
    this.spire(x, base, 16 + R() * 48, 2 + Math.floor(R() * 3), (R() - 0.5) * 0.5, put);
    for (let k = 0, n = Math.floor(R() * 3); k < n; k++) this.spire(x + (R() < 0.5 ? -1 : 1) * (2 + Math.floor(R() * 4)), base, 8 + R() * 24, 1 + Math.floor(R() * 2), (R() - 0.5) * 0.7, put);
  }
  spire(ax, base, h, w0, lean, put) {
    h = Math.floor(h); const sc = SPIRES[Math.floor(this.rr() * SPIRES.length)];
    for (let s = 0; s < h; s++) {
      const u = s / h, w = Math.max(1, Math.round(w0 * Math.pow(1 - u, 0.7))), x0 = ax + Math.round(lean * s * u) - (w >> 1), ridge = s % 4 === 0 ? 0.76 : 1;
      for (let k = 0; k < w; k++) { const sh = (0.66 + (w > 1 ? k / (w - 1) : 0.5) * 0.5) * ridge, pore = w > 1 && h2(x0 + k, base - s, 77) < 0.05; put(x0 + k, base - s, pore ? pk(200, 255, 120) : pk(sc[0] * sh, sc[1] * sh, sc[2] * sh), pore ? 200 : 0); }
    }
    put(ax + Math.round(lean * h), base - h, pk(220, 255, 150), 255);
  }
  tree(x, base, put) {
    const R = () => this.rr(), th = Math.floor(45 + R() * 50), tw = 3 + Math.floor(R() * 3), lean = (R() - 0.5) * 0.3, sd = Math.floor(R() * 1e5), bk = BARK[Math.floor(R() * 3)];
    for (let s = 0; s < th; s++) {
      const u = s / th, w = Math.max(2, Math.round(tw * (1 - u * 0.4))), cx = x + Math.round(lean * s * u), y = base - s, x0 = cx - (w >> 1);
      for (let k = 0; k < w; k++) { const sh = 0.7 + 0.5 * (w > 1 ? k / (w - 1) : 0.5), st = h2(x0 + k, (y / 3) | 0, sd) < 0.2 ? 0.72 : 1; put(x0 + k, y, pk(bk[0] * sh * st, bk[1] * sh * st, bk[2] * sh * st)); }
      if (s < 4) { put(x0 - (4 - s), y, pk(bk[0] * 0.7, bk[1] * 0.7, bk[2] * 0.7)); put(x0 + w + (3 - s), y, pk(bk[0] * 0.7, bk[1] * 0.7, bk[2] * 0.7)); }
      if (s > th * 0.4 && R() < 0.05) { const d = R() < 0.5 ? -1 : 1; for (let k = 1; k < 7; k++) put(cx + d * (w + k), y - (k >> 1), pk(bk[0], bk[1], bk[2])); this.blob(cx + d * (w + 8), y - 4, 4 + R() * 3, 3, sd + s, put); }
    }
    const tx = x + Math.round(lean * th), ty = base - th;
    for (let k = 0, n = 4 + Math.floor(R() * 4); k < n; k++) { const rx = 8 + R() * 11; this.blob(tx + (R() - 0.5) * 28, ty + (R() - 0.6) * 14, rx, rx * (0.55 + R() * 0.2), sd + k, put); }
    for (let k = 0, n = 2 + Math.floor(R() * 4); k < n; k++) this.vine(tx + Math.round((R() - 0.5) * 30), ty + 4 + Math.floor(R() * 8), 6 + Math.floor(R() * 26), put, 1);
  }
  blob(cx, cy, rx, ry, sd, put) {
    for (let dy = -Math.ceil(ry); dy <= ry; dy++) for (let dx = -Math.ceil(rx); dx <= rx; dx++) {
      const e = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry); if (e > 1) continue;
      const x = Math.round(cx + dx), y = Math.round(cy + dy), n = vn2(x, y, 2.5, sd);
      if (n < 0.2 + e * 0.15) continue; // leafy holes, more of them toward the edge
      const idx = Math.max(0, Math.min(4, Math.floor((1 - (dy / ry + 1) / 2) * 3 + n * 2.2 - (dx < -rx * 0.3 && dy < 0 ? -0.6 : 0)))), L = LEAVES[idx];
      if (h2(x, y, sd + 5) < 0.012) { const b = BUD[(x + y) % 3]; put(x, y, pk(b[0], b[1], b[2]), 220); } else put(x, y, pk(L[0], L[1], L[2]));
    }
  }
  // which cells differ between the pictures, and how many already show the jungle
  count() {
    let D = 0, nJ = 0;
    for (let i = 0; i < N; i++) { const d = this.cityC[i] !== 0 || this.jungC[i] !== 0 ? 1 : 0; this.diff[i] = d; D += d; if (d && this.own[i]) nJ++; }
    this.D = D; this.nJ = nJ;
  }
  progress() { return this.target ? this.nJ / this.D : 1 - this.nJ / this.D; }
  visC(i) { return this.own[i] ? this.jungC[i] : this.cityC[i]; }
  solidAt(cx, cy) { if (cy >= GH) return true; if (cy < 0) return false; const i = cy * WL + wrapX(cx); return this.lt[i] !== 0 || this.visC(i) !== 0; }
  wpx(x) { return ((x % LPX) + LPX) % LPX; }
  sx(wx) { let d = (((wx - this.cam) % LPX) + LPX) % LPX; if (d > LPX - 120) d -= LPX; return d; }
  cellX(wx) { return wrapX(Math.floor(wx / CS)); }
  cellY(sy) { return Math.floor((sy - SY) / CS); }
  wakeI(i) { const x = i % WL, y = (i / WL) | 0, c = (y >> 4) * CW + (x >> 4); this.act[c] = 2; if ((y & 15) === 0 && y > 0) this.act[c - CW] = 2; }

  // ---------------------------------------------------------------- turning a cell
  // to: 1 the jungle, 0 the city. Where it becomes open air its material may crumble into a grain.
  flip(i, to, crumble = 0.25) {
    const own = this.own;
    if (own[i] === to) return;
    own[i] = to;
    if (!this.diff[i]) return;
    this.nJ += to ? 1 : -1;
    const now = to ? this.jungC[i] : this.cityC[i];
    if (now) {
      if (this.freshL.length < 9000) { this.fresh[i] = 255; this.freshL.push(i); }
      if (this.lt[i]) { this.lt[i] = 0; this.wakeI(i); } // a loose grain in the way is taken in
    } else {
      const was = to ? this.cityC[i] : this.jungC[i];
      if (was && !this.lt[i] && this.rr() < crumble) { this.lt[i] = to ? (this.rr() < 0.6 ? SAND : RUBBLE) : LEAF; this.lc[i] = scl(was, to ? 0.8 : 0.92); this.ll[i] = 0; }
      this.wakeI(i);
    }
    if (this.rr() < 0.25 && this.front.length < 3000) this.front.push(i);
  }
  flipDisk(cx, cy, r, to, crumble, sd = 0) {
    for (let dy = -Math.ceil(r); dy <= r; dy++) for (let dx = -Math.ceil(r); dx <= r; dx++) {
      const y = cy + dy; if (y < 0 || y >= GH) continue;
      const x = wrapX(cx + dx), d = Math.sqrt(dx * dx + dy * dy) / (0.8 + 0.4 * h2(x, y, sd));
      if (d <= r) this.flip(y * WL + x, to, crumble);
    }
  }

  // ---------------------------------------------------------------- the falling sand, at 60 a second
  sim() {
    const lt = this.lt, lc = this.lc, ll = this.ll, st = this.stamp, act = this.act, own = this.own, JC = this.jungC, CC = this.cityC, R = this.rr;
    const tk = (++this.tick) & 255;
    const empty = (j) => lt[j] === 0 && (own[j] ? JC[j] : CC[j]) === 0;
    const wk = (i) => { const x = i % WL, y = (i / WL) | 0, c = (y >> 4) * CW + (x >> 4); act[c] = 2; const xm = x & 15; if (xm === 0) act[(y >> 4) * CW + ((x === 0 ? WL - 1 : x - 1) >> 4)] = 2; else if (xm === 15 || x === WL - 1) act[(y >> 4) * CW + ((x === WL - 1 ? 0 : x + 1) >> 4)] = 2; if ((y & 15) === 0 && y > 0) act[c - CW] = 2; };
    const mv = (i, j) => { lt[j] = lt[i]; lc[j] = lc[i]; ll[j] = ll[i]; lt[i] = 0; st[j] = tk; wk(i); wk(j); };
    for (let y = G - 1; y >= 0; y--) {
      const ltr = ((y + this.tick) & 1) === 0, row = y * WL, crow = (y >> 4) * CW;
      for (let k = 0; k < WL; k++) {
        const x = ltr ? k : WL - 1 - k, ci = crow + (x >> 4);
        if (!act[ci]) { k += ltr ? 15 - (x & 15) : x & 15; continue; }
        const i = row + x, ty = lt[i];
        if (!ty || st[i] === tk) continue;
        const dn = i + WL, xl = x === 0 ? i + WL - 1 : i - 1, xr = x === WL - 1 ? i - WL + 1 : i + 1;
        if (ty === FALL) {
          act[ci] = 2;
          if (empty(dn)) { const l = ll[i]; if (l > 20 && y + 2 < G && empty(dn + WL)) { mv(i, dn + WL); ll[dn + WL] = Math.min(255, l + 2); } else { mv(i, dn); ll[dn] = Math.min(255, l + 1); } continue; }
          if (lt[dn] === FALL || (lt[dn] && R() > 0.3)) continue; // resting on the falling part below, or crushing into the debris
          lt[i] = this.phase ? (R() < 0.6 ? LEAF : MOSSG) : R() < 0.55 ? SAND : RUBBLE; lc[i] = scl(lc[i], 0.85); ll[i] = 0; // it lands and shatters
          continue;
        }
        if (ty === LEAF) {
          if (!empty(dn)) { const d = R() < 0.5 ? xl : xr; if (R() < 0.3 && empty(d) && empty(d + WL)) mv(i, d + WL); continue; }
          act[ci] = 2;
          if (this.tick & 1) { const r = R(); mv(i, r < 0.2 && empty(xl + WL) ? xl + WL : r < 0.4 && empty(xr + WL) ? xr + WL : dn); }
          continue;
        }
        if (empty(dn)) { mv(i, dn); continue; }
        if (ty === RUBBLE && R() > 0.3) { if ((empty(xl) && empty(xl + WL)) || (empty(xr) && empty(xr + WL))) act[ci] = 2; continue; }
        const d = R() < 0.5, a = d ? xl : xr, b = d ? xr : xl;
        if (empty(a) && empty(a + WL)) mv(i, a + WL); else if (empty(b) && empty(b + WL)) mv(i, b + WL);
      }
    }
    for (let c = 0; c < act.length; c++) if (act[c]) act[c]--;
  }
  // resting grains compost into moss (or crumble to dust) and fade: two columns a step, round and round
  decay() {
    const lt = this.lt, lc = this.lc, ll = this.ll;
    for (let n = 0; n < 2; n++) {
      const x = (this.decayX = (this.decayX + 1) % WL);
      for (let y = 0; y < G; y++) {
        const i = y * WL + x; if (!lt[i] || lt[i] === FALL) continue;
        const dn = i + WL; if (!lt[dn] && !this.visC(dn)) continue; // still falling
        const l = ++ll[i];
        if (l > 1 && !this.phase) lc[i] = mixc(lc[i], 60, 120, 50, 0.3); // the city's grit turning to moss
        if (l > 3 + h2(x, y, 3) * 4) {
          lt[i] = 0; this.wakeI(i);
          if (this.rr() < 0.15) this.part(x * CS + 1.5, SY + y * CS + 1, this.R(-8, 8), -this.R(5, 20), this.phase ? P_DUST : P_SPORE, this.phase ? [120, 110, 96] : CORE[x % 3], this.R(0.6, 1.4));
        }
      }
    }
  }
  // anything of the old picture left without support from the ground falls whole (it turns, and its
  // material drops as a falling chunk), over the view and a margin; checked twice a second
  collapse() {
    const tgt = this.target, own = this.own, JC = this.jungC, CC = this.cityC, vis = this.vis, q = this.queue;
    const W0 = Math.min(WL, VW + 80), c0 = Math.floor(this.cam / CS) - 40;
    if (++this.gen > 65000) { vis.fill(0); this.gen = 1; }
    const g = this.gen; let qh = 0, qt = 0;
    const solid = (i) => (own[i] ? JC[i] : CC[i]) !== 0, inW = (x) => ((((x - c0) % WL) + WL) % WL) < W0;
    for (let u = 0; u < W0; u++) {
      const x = wrapX(c0 + u), edge = u === 0 || u === W0 - 1;
      for (let y = 0; y < G; y++) { const i = y * WL + x; if (solid(i) && (edge || y === G - 1)) { vis[i] = g; q[qt++] = i; } }
    }
    while (qh < qt) {
      const i = q[qh++], x = i % WL, y = (i / WL) | 0;
      const l = x === 0 ? i + WL - 1 : i - 1, r = x === WL - 1 ? i - WL + 1 : i + 1;
      if (vis[l] !== g && solid(l) && inW(l % WL)) { vis[l] = g; q[qt++] = l; }
      if (vis[r] !== g && solid(r) && inW(r % WL)) { vis[r] = g; q[qt++] = r; }
      if (y > 0 && vis[i - WL] !== g && solid(i - WL)) { vis[i - WL] = g; q[qt++] = i - WL; }
      if (y < G - 1 && vis[i + WL] !== g && solid(i + WL)) { vis[i + WL] = g; q[qt++] = i + WL; }
    }
    for (let u = 1; u < W0 - 1; u++) {
      const x = wrapX(c0 + u);
      for (let y = 0; y < G; y++) {
        const i = y * WL + x;
        if (vis[i] === g || own[i] === tgt || !this.diff[i] || !solid(i)) continue;
        const was = own[i] ? JC[i] : CC[i];
        this.flip(i, tgt, 0);
        if (!this.visC(i) && !this.lt[i]) { this.lt[i] = FALL; this.lc[i] = was; this.ll[i] = 0; this.wakeI(i); }
      }
    }
  }

  // ---------------------------------------------------------------- the abilities
  down(x, y) { this.fire(x, y); }
  switchAb() { let k; do k = Math.floor(this.rr() * 3); while (k === this.abi); this.abi = k; this.abT = this.R(2.5, 6.5); }
  fire(sx, sy) {
    if (this.cele > 0 || this.cool > 0) return;
    this.cool = 0.22;
    const wx = this.wpx(this.cam + sx), kind = (this.phase ? BUILD : GREEN)[this.abi];
    this[kind](wx, Math.max(0, Math.min(H - 8, sy)));
    if (this.rr() < 0.15) this.switchAb();
  }
  sendBomb(wx, sy) {
    if (this.bombs.length > 6) return;
    this.bombs.push({ x0: this.wpx(wx + this.R(-50, 50)), y0: -16, tx: wx, ty: sy, x: wx, y: -16, t: 0, dur: this.R(0.45, 0.6), fall: false, vy: 0, sd: Math.floor(this.R(0, 1e5)) });
  }
  sendLaser(wx) {
    if (this.beams.length > 3) return;
    this.beams.push({ x0: wx, dir: this.rr() < 0.5 ? -1 : 1, t: 0, life: 1.5, sweep: this.R(36, 64), depth: new Map(), x: wx, y: SY });
  }
  sendFrogs(wx, sy) {
    const n = 7 + Math.floor(this.R(0, 6)), y = Math.min(sy, SY + G * CS - 2);
    for (let k = 0; k < n && this.frogs.length < 40; k++) this.frogs.push({ x: wx, y: y - 4, vx: this.R(-100, 100), vy: -this.R(120, 260), on: false, wait: 0, life: this.R(7, 11), dir: this.rr() < 0.5 ? -1 : 1, s: this.R(1.4, 2.1), eyes: this.rr() < 0.3 ? 3 : 2, hue: k % 3, ph: this.R(0, TAU), croak: 0 });
    this.ring(wx, y, CORE[1], 16);
    for (let k = 0; k < 14; k++) this.part(wx, y, this.R(-60, 60), -this.R(20, 90), P_SPORE, CORE[k % 3], this.R(0.5, 1.2));
  }
  sendGirder(wx) {
    if (this.girders.length > 3) return;
    const cx = this.cellX(wx);
    let b = null, bd = 1e9;
    for (const q of this.blds) { const m = q.x0 + q.w / 2, dd = Math.min(Math.abs(cx - m), WL - Math.abs(cx - m)) - q.w / 2; if (dd < bd) { bd = dd; b = q; } }
    const span = b && bd < 18 ? { x0: b.x0 - 1, w: b.w + 2, top: Math.max(0, b.top - b.antH) } : { x0: cx - 6, w: 12, top: G - 1 };
    this.girders.push({ ...span, t: 0, dur: 2.2, row: G });
  }
  sendPaint(wx, sy) {
    if (this.brushes.length > 3) return;
    this.brushes.push({ x0: wx, y0: Math.max(SY + 10, Math.min(SY + G * CS - 20, sy)), t: 0, dur: 1.3, amp: this.R(40, 64), sd: Math.floor(this.R(0, 1e5)), hx: wx, hy: sy });
  }
  sendDrones(wx, sy) {
    for (let k = 0, n = 5 + Math.floor(this.R(0, 4)); k < n && this.drones.length < 30; k++)
      this.drones.push({ x: this.wpx(wx + this.R(-90, 90)), y: -10 - this.R(0, 30), vx: 0, vy: 0, hx: wx, hy: sy, tc: null, wt: 0, life: this.R(9, 12), ph: this.R(0, TAU) });
  }
  // work for a drone near home: a cell still to build, the lowest of a few random ones
  findWork(hx, hy) {
    const cx = this.cellX(hx), cy = this.cellY(hy), tgt = this.target;
    let best = null;
    for (let k = 0; k < 60; k++) {
      const x = wrapX(cx + Math.round(this.R(-26, 26))), y = Math.max(0, Math.min(GH - 1, cy + Math.round(this.R(-26, 26)))), i = y * WL + x;
      if (this.diff[i] && this.own[i] !== tgt && (!best || y > best.cy)) best = { cx: x, cy: y };
    }
    return best;
  }
  part(x, y, vx, vy, k, c, life = 1) { if (this.parts.length < 1400) this.parts.push({ x, y, vx, vy, k, c, l: 0, m: life }); }
  ring(x, y, c, r) { this.rings.push({ x, y, c, r, l: 0 }); }

  // ---------------------------------------------------------------- the step
  autopilot(dt) {
    this.aiT -= dt;
    if (this.aiT > 0 || this.cele > 0) return;
    this.aiT = this.R(0.8, 1.5);
    // where on screen most is still to turn: aim at the top of the busiest column
    const tgt = this.target, c0 = Math.floor(this.cam / CS);
    let best = -1, bk = 0, by = 0;
    for (let k = 8; k < VW - 8; k += 2) {
      const x = wrapX(c0 + k); let n = 0, top = -1;
      for (let y = 0; y < GH; y++) { const i = y * WL + x; if (this.diff[i] && this.own[i] !== tgt) { n++; if (top < 0) top = y; } }
      const v = n + this.rr() * 12;
      if (n > 0 && v > best) { best = v; bk = k; by = top; }
    }
    if (best < 0) return;
    const sx = bk * CS - (this.cam - c0 * CS) + 1, sy = SY + by * CS + (this.phase ? 12 : 2);
    this.fire(sx, sy);
  }
  step(dt) {
    this.cam = this.wpx(this.cam + SPEED * dt);
    this.cool -= dt; this.shake = Math.max(0, this.shake - dt); this.flash = Math.max(0, this.flash - dt * 2); this.boost = Math.max(0, this.boost - dt * 0.6);
    if ((this.abT -= dt) <= 0) this.switchAb();
    const tgt = this.target;
    // the bombs: down to the tap, then on down until they meet something, and burst
    for (const b of this.bombs) {
      if (!b.fall) { b.t += dt; const u = Math.min(1, b.t / b.dur); b.x = this.wpx(b.x0 + (((b.tx - b.x0 + LPX * 1.5) % LPX) - LPX / 2) * u); b.y = b.y0 + (b.ty - b.y0) * u - Math.sin(u * Math.PI) * 30; if (u >= 1) { b.fall = true; b.vy = 220; } }
      else { b.vy += 700 * dt; b.y += b.vy * dt; }
      if (this.rr() < 0.7) this.part(b.x, b.y, this.R(-15, 15), this.R(-20, 5), P_SPORE, CORE[Math.floor(this.rr() * 3)], this.R(0.3, 0.7));
      const cx = this.cellX(b.x), cy = this.cellY(b.y);
      if ((cy >= 0 && this.solidAt(cx, cy)) || cy >= G) this.blast(b, cx, Math.min(cy, G - 1));
    }
    this.bombs = this.bombs.filter((b) => !b.done);
    // growth fronts spreading from the blasts
    for (const f of this.fronts) {
      const r0 = f.r; f.r = Math.min(f.R, f.r + 46 * dt);
      const M = Math.ceil(f.r * 1.3);
      for (let dy = -M; dy <= M; dy++) { const y = f.cy + dy; if (y < 0 || y >= GH) continue; for (let dx = -M; dx <= M; dx++) { const x = wrapX(f.cx + dx), d = Math.sqrt(dx * dx + dy * dy) / (0.75 + 0.5 * h2(x, y, f.sd)); if (d <= f.r && d > r0 - 2) this.flip(y * WL + x, tgt, 0.3); } }
      if (f.r >= f.R) f.done = true;
    }
    this.fronts = this.fronts.filter((f) => !f.done);
    // the moss lasers: a beam from the sky sweeping across, burning each column green from the top down
    for (const b of this.beams) {
      b.t += dt; const u = b.t / b.life;
      b.x = this.wpx(b.x0 + b.dir * b.sweep * (u - 0.5));
      let deep = 0;
      for (let c = this.cellX(b.x - 5), e = c + 4; c <= e; c++) {
        const x = wrapX(c), d0 = b.depth.get(x) || 0, d1 = Math.min(GH, d0 + 420 * dt);
        for (let y = Math.floor(d0); y < Math.floor(d1); y++) this.flip(y * WL + x, tgt, 0.3);
        b.depth.set(x, d1); deep = Math.max(deep, d1);
      }
      b.y = SY + Math.min(G, deep) * CS;
      if (this.rr() < 0.8) this.part(b.x + this.R(-4, 4), b.y, this.R(-40, 40), -this.R(20, 80), this.rr() < 0.5 ? P_SPORE : P_EJ, this.rr() < 0.5 ? CORE[0] : [70, 130, 52], this.R(0.4, 0.9));
      if (u >= 1) b.done = true;
    }
    this.beams = this.beams.filter((b) => !b.done);
    for (const f of this.frogs) this.stepFrog(f, dt);
    this.frogs = this.frogs.filter((f) => !f.done);
    // the girders: a frame rising from the street, the building filling in behind it
    for (const g of this.girders) {
      g.t += dt; const row = Math.max(0, Math.floor(G - (g.t / g.dur) * G));
      for (let y = g.row - 1; y >= row; y--) for (let k = 0; k < g.w; k++) this.flip(y * WL + wrapX(g.x0 + k), tgt, 0.3);
      if (row >= g.top && this.rr() < 0.9) this.part((g.x0 + this.R(0, g.w)) * CS, SY + row * CS, this.R(-50, 50), -this.R(10, 80), P_SPARK, [255, 190, 90], this.R(0.3, 0.7));
      g.row = row; if (g.t >= g.dur) g.done = true;
    }
    this.girders = this.girders.filter((g) => !g.done);
    // greeble paint: a spray head zigzagging over the jungle, the facades coming back under it
    for (const b of this.brushes) {
      b.t += dt; const u = Math.min(1, b.t / b.dur);
      b.hx = this.wpx(b.x0 + b.amp * Math.sin(u * TAU * 2)); b.hy = b.y0 - 18 + u * 36;
      this.flipDisk(this.cellX(b.hx), this.cellY(b.hy), 4.5, tgt, 0.35, b.sd);
      for (let k = 0; k < 3; k++) this.part(b.hx + this.R(-4, 4), b.hy - 10, this.R(-30, 30), this.R(20, 90), P_PAINT, NEON[Math.floor(this.rr() * 4)], this.R(0.3, 0.6));
      if (u >= 1) b.done = true;
    }
    this.brushes = this.brushes.filter((b) => !b.done);
    for (const d of this.drones) this.stepDrone(d, dt);
    this.drones = this.drones.filter((d) => !d.done);
    this.stepParts(dt);
    for (const r of this.rings) r.l += dt;
    for (const q of this.glows) q.l += dt;
    this.glows = this.glows.filter((q) => q.l < 0.6);
    this.rings = this.rings.filter((r) => r.l < 0.5);
    // the slow creep: what has turned spreads to its neighbours (faster near the end)
    const F = this.front, pr = this.progress(), own = this.own;
    for (let k = 0, n = Math.min(F.length, pr > 0.8 ? 24 : 3); k < n && F.length; k++) {
      const q = Math.floor(this.rr() * F.length), i = F[q];
      if (own[i] !== tgt) { F[q] = F[F.length - 1]; F.pop(); continue; }
      const x = i % WL, y = (i / WL) | 0, d = Math.floor(this.rr() * 4);
      const j = d === 0 ? (x === WL - 1 ? i - WL + 1 : i + 1) : d === 1 ? (x === 0 ? i + WL - 1 : i - 1) : d === 2 ? (y < GH - 1 ? i + WL : -1) : y > 0 ? i - WL : -1;
      if (j >= 0 && this.diff[j] && own[j] !== tgt && this.rr() < 0.5) this.flip(j, tgt, 0.15);
      if (this.rr() < 0.3) { F[q] = F[F.length - 1]; F.pop(); }
    }
    // nearly there: a sweep round the loop finishes it
    if (!this.sweep && !this.cele && pr >= 0.94) this.sweep = { x: wrapX(Math.floor(this.cam / CS) - 2), n: 0 };
    if (this.sweep) {
      for (let k = 0; k < 3 && this.sweep.n < WL; k++, this.sweep.n++) { const x = wrapX(this.sweep.x + this.sweep.n); for (let y = 0; y < GH; y++) { const i = y * WL + x; if (this.diff[i] && own[i] !== tgt) this.flip(i, tgt, 0.06); } }
      if (this.sweep.n >= WL) { this.sweep = null; if (this.progress() >= 1) this.celebrate(); }
    }
    if (this.cele > 0 && (this.cele -= dt) <= 0) { this.cele = 0; this.nextPhase(); }
    // the sand, the fading of what has turned, the decay of resting grains, collapses
    if ((this.tickN = (this.tickN || 0) + 1) & 1) this.sim();
    else {
      const fr = this.fresh, L = this.freshL;
      for (let k = L.length - 1; k >= 0; k--) { const i = L[k], v = fr[i] - 6; if (v <= 0) { fr[i] = 0; L[k] = L[L.length - 1]; L.pop(); } else fr[i] = v; }
    }
    this.decay();
    if ((this.colT -= dt) <= 0) { this.colT = 0.5; this.collapse(); }
    this.score = this.cycles * 2 + this.phase;
  }
  blast(b, cx, cy) {
    b.done = true;
    const tgt = this.target, ox = b.x, oy = SY + cy * CS;
    // the crater: what is there is thrown out as grains, then the growth spreads from it
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      if (dx * dx + dy * dy > 10) continue;
      const y = cy + dy; if (y < 0 || y >= G) continue;
      const i = y * WL + wrapX(cx + dx), c = this.visC(i);
      if (c && this.own[i] !== tgt) { const a = Math.atan2(dy - 3, dx), v = this.R(60, 160); this.part(ox + dx * CS, oy + dy * CS, Math.cos(a) * v, Math.sin(a) * v, P_EJ, c, 3); }
      this.flip(i, tgt, 0);
    }
    this.fronts.push({ cx, cy, r: 0, R: this.R(12, 18), sd: b.sd });
    for (let k = 0; k < 36; k++) { const a = -Math.PI * this.R(0.05, 0.95), v = this.R(30, 150); this.part(ox, oy, Math.cos(a) * v, Math.sin(a) * v, P_SPORE, CORE[k % 3], this.R(0.6, 1.5)); }
    this.ring(ox, oy, CORE[0], 26); this.ring(ox, oy, [255, 200, 120], 40); this.glows.push({ x: ox, y: oy, l: 0 }); this.shake = Math.max(this.shake, 0.25); this.flash = Math.max(this.flash, 0.3); this.colT = Math.min(this.colT, 0.15);
  }
  stepFrog(f, dt) {
    f.life -= dt; f.croak = Math.max(0, f.croak - dt);
    if (f.life <= 0) { // it sinks into the moss in a burst of spores
      f.done = true; this.flipDisk(this.cellX(f.x), this.cellY(f.y), 4, this.target, 0.2);
      for (let k = 0; k < 10; k++) this.part(f.x, f.y - 3, this.R(-50, 50), -this.R(20, 80), P_SPORE, CORE[k % 3], this.R(0.5, 1));
      return;
    }
    const cx = this.cellX(f.x);
    if (!f.on) {
      f.vy += 520 * dt; f.x = this.wpx(f.x + f.vx * dt); f.y += f.vy * dt;
      if (f.y < SY - 40) f.vy = Math.max(f.vy, 0);
      const ncx = this.cellX(f.x), cy = this.cellY(f.y);
      if (f.vy > 0 && (cy >= G || (cy >= 0 && this.solidAt(ncx, cy)))) {
        let y = Math.min(cy, G), climb = 0;
        while (y > 0 && this.solidAt(ncx, y - 1) && climb < 4) { y--; climb++; }
        if (climb >= 4) { f.vx = -f.vx * 0.6; f.dir = -f.dir; f.x = this.wpx(f.x - Math.sign(f.vx || 1) * 3); return; } // a wall: bounce back off it
        f.y = SY + y * CS; f.on = true; f.vx = 0; f.wait = this.R(0.2, 0.6); f.croak = 0.35;
        this.flipDisk(ncx, y, 2 + f.s * 1.5, this.target, 0.35, f.hue);
        for (let k = 0; k < 4; k++) this.part(f.x, f.y - 2, this.R(-40, 40), -this.R(30, 90), k < 2 ? P_EJ : P_SPORE, k < 2 ? [70, 130, 52] : CORE[k % 3], this.R(0.4, 1));
      }
    } else {
      f.wait -= dt;
      if (!this.solidAt(cx, this.cellY(f.y + 1))) { f.on = false; f.vy = 0; } // the ground went from under it
      else if (f.wait <= 0) { if (this.rr() < 0.25) f.dir = -f.dir; f.vx = f.dir * this.R(50, 120); f.vy = -this.R(150, 250); f.on = false; }
    }
  }
  stepDrone(d, dt) {
    d.life -= dt; d.ph += dt * 30;
    if (d.life <= 0) { d.vy -= 300 * dt; d.y += d.vy * dt; if (d.y < -40) d.done = true; return; }
    if (!d.tc) { d.tc = this.findWork(d.hx, d.hy) || this.findWork(this.cam + W / 2, SY + G * CS * 0.6); d.wt = 0; }
    let tx = d.hx, ty = d.hy - 30;
    if (d.tc) { tx = d.tc.cx * CS + 1.5; ty = SY + d.tc.cy * CS - 7; }
    let dx = ((tx - d.x + LPX * 1.5) % LPX) - LPX / 2, dy = ty - d.y;
    const dist = Math.hypot(dx, dy), sp = Math.min(150, dist * 3 + 10);
    d.vx += ((dx / (dist || 1)) * sp - d.vx) * Math.min(1, 5 * dt); d.vy += ((dy / (dist || 1)) * sp - d.vy) * Math.min(1, 5 * dt);
    d.x = this.wpx(d.x + d.vx * dt); d.y += d.vy * dt;
    if (d.tc && dist < 5) {
      d.wt += dt;
      if (this.rr() < 0.7) this.part(tx, ty + 7, this.R(-50, 50), -this.R(10, 70), P_SPARK, this.rr() < 0.5 ? [255, 230, 160] : [120, 200, 255], this.R(0.2, 0.5));
      if (d.wt > 0.3) { this.flipDisk(d.tc.cx, d.tc.cy, 2.6, this.target, 0.25); d.tc = null; }
    }
  }
  stepParts(dt) {
    for (const p of this.parts) {
      p.l += dt;
      const g = p.k === P_EJ ? 420 : p.k === P_SPARK ? 300 : p.k === P_PAINT ? 160 : p.k === P_DUST ? -20 : p.k === P_FLY ? 0 : 25;
      if (p.k === P_FLY) { p.vx += Math.sin(p.l * 3 + p.c[0]) * 30 * dt; p.vy += Math.cos(p.l * 2.3 + p.c[1]) * 30 * dt; }
      p.vy += g * dt; p.x = this.wpx(p.x + p.vx * dt); p.y += p.vy * dt;
      if (p.k === P_EJ && p.vy > 0) { // a thrown grain lands and settles into the sand
        const cx = this.cellX(p.x), cy = this.cellY(p.y);
        if (cy >= 0 && (cy >= G || this.solidAt(cx, cy))) {
          let y = Math.min(cy, G) - 1; while (y > 0 && this.solidAt(cx, y)) y--;
          if (y >= 0) { const i = y * WL + cx; if (!this.lt[i] && !this.visC(i)) { this.lt[i] = SAND; this.lc[i] = pk(p.c[0], p.c[1], p.c[2]); this.ll[i] = 0; this.wakeI(i); } }
          p.l = p.m;
        }
      }
    }
    this.parts = this.parts.filter((p) => p.l < p.m && p.y < H + 20);
  }
  celebrate() {
    this.cele = 2.6; this.flash = 0.6;
    if (!this.phase) for (let k = 0; k < 110; k++) this.part(this.cam + this.R(0, W), this.R(SY, H - 20), this.R(-10, 10), -this.R(10, 40), P_FLY, CORE[k % 3], this.R(2, 4));
    else {
      this.boost = 1.6;
      for (let n = 0; n < 4; n++) { const x = this.cam + this.R(40, W - 40), y = this.R(30, 150); for (let k = 0; k < 40; k++) { const a = this.R(0, TAU), v = this.R(40, 140); this.part(x, y, Math.cos(a) * v, Math.sin(a) * v, P_SPARK, NEON[n % 4], this.R(0.8, 1.6)); } }
    }
  }
  nextPhase() {
    // the old phase's tools leave: frogs sink in a puff of spores, drones fly off, the rest is gone
    for (const f of this.frogs) for (let k = 0; k < 6; k++) this.part(f.x, f.y - 3, this.R(-40, 40), -this.R(20, 70), P_SPORE, CORE[k % 3], this.R(0.4, 0.9));
    for (const d of this.drones) d.life = Math.min(d.life, 0);
    this.frogs.length = 0; this.bombs.length = 0; this.fronts.length = 0; this.beams.length = 0; this.girders.length = 0; this.brushes.length = 0;
    this.phase ^= 1; this.target = this.phase ? 0 : 1;
    if (!this.phase) this.cycles++;
    this.front.length = 0; this.sweep = null; this.switchAb();
  }

  // ---------------------------------------------------------------- drawing
  pace() { // as the platformer: if frames come slowly, draw at a lower resolution
    const now = performance.now(), q = this.fq;
    if (this.lastDraw) q.push(now - this.lastDraw);
    this.lastDraw = now;
    if (q.length < 90) return;
    q.sort((a, b) => a - b);
    const med = q[q.length >> 1]; q.length = 0;
    if (med > 24 && med < 200 && this.dprCap > 1) { this.dprCap = this.dprCap > 1.3 ? 1.25 : 1; this.resize(); }
  }
  tint(c, col, x, y, r) {
    const key = col[0] * 65536 + col[1] * 256 + col[2];
    let s = this.tints.get(key);
    if (!s) { s = mk(64, 64); const x2 = s.getContext('2d'); x2.drawImage(this.A.glow, 0, 0); x2.globalCompositeOperation = 'source-in'; x2.fillStyle = rgba(col); x2.fillRect(0, 0, 64, 64); this.tints.set(key, s); }
    c.drawImage(s, x - r, y - r, r * 2, r * 2);
  }
  tile(c, img, off, y) { const w = img.width, x0 = -(((off % w) + w) % w); for (let x = Math.round(x0); x < W; x += w) c.drawImage(img, x, y); }
  renderWorld() {
    const c0 = Math.floor(this.cam / CS), xs = this.xs, px = this.px, ar = this.ar, ag = this.ag, ab = this.ab, t = this.t;
    for (let k = 0; k < VW; k++) xs[k] = wrapX(c0 + k);
    ar.fill(0); ag.fill(0); ab.fill(0);
    const blink = Math.sin(t * 3) > 0.6 ? 1 : 0.15, lk = this.lightK * (1 + this.boost), own = this.own, lt = this.lt, lc = this.lc, JC = this.jungC, CC = this.cityC, JG = this.jungG, CG = this.cityG, CF = this.cityF, fr = this.fresh;
    for (let y = 0; y < GH; y++) {
      const row = y * WL, prow = y * VW, grow = (y >> 1) * VW2;
      for (let k = 0; k < VW; k++) {
        const i = row + xs[k];
        let c, g = 0, gc = 0;
        if (lt[i]) c = lc[i];
        else if (own[i]) { c = JC[i]; g = JG[i]; gc = c; }
        else { c = CC[i]; g = CG[i]; if (g) { gc = c; const f = CF[i]; g *= f === 1 ? blink : f === 2 ? (h2(i, (t * 9) | 0) < 0.4 ? 0.1 : 1) : lk; } }
        const f = fr[i];
        if (f && c && !lt[i]) { const q = f / 400; c = own[i] ? mixc(c, 200, 255, 130, q) : mixc(c, 255, 225, 170, q); gc = c; g = Math.max(g, f * 0.7); }
        px[prow + k] = c;
        if (g) { const gi = grow + (k >> 1), q = g / 255; ar[gi] += cR(gc) * q; ag[gi] += cG(gc) * q; ab[gi] += cB(gc) * q; }
      }
    }
    const gpx = this.gpx;
    for (let i = 0; i < gpx.length; i++) { const r = ar[i] >> 1, g = ag[i] >> 1, b = ab[i] >> 1; gpx[i] = r | g | b ? pk(r, g, b) : 0; }
    this.cx.putImageData(this.img, 0, 0); this.gx.putImageData(this.gimg, 0, 0);
    return c0 * CS - this.cam;
  }
  draw(c) {
    if (this.running && !document.hidden) this.pace(); else this.lastDraw = 0;
    const A = this.A, t = this.t;
    A.pump(4);
    if (A.sandDone && !this.texOn) { this.texOn = true; this.tex = A.sandTex; this.paintCity(); }
    // how green the strip is sets the mood: the city's cold rain, or the green dusk over the forest
    const g = this.nJ / this.D, w = [1 - g, g], cam = this.cam;
    this.flk -= 1 / 60;
    if (this.flk <= 0) { this.flkN = 1 + Math.floor(this.R(0, 3)); this.flk = this.R(8, 16); this.flkT = 0; }
    if (this.flkN > 0) { this.flkT += 1 / 60; this.lightK = Math.floor(this.flkT / 0.07) % 2 === 0 ? 0.15 : 1; if (this.flkT > this.flkN * 0.14) { this.flkN = 0; this.lightK = 1; } }
    const skA = A.skies[0], skG = A.skies[2], skJ = A.skies[3] || skG, sky = -24;
    const low = skA && skG ? skA.low.map((v, k) => v * w[0] + skG.low[k] * w[1]) : [24, 28, 30];
    c.imageSmoothingEnabled = false;
    c.fillStyle = rgba(low);
    if (skA) c.fillRect(0, sky + 298, W, H - sky - 298); else c.fillRect(0, 0, W, H);
    if (skA) this.tile(c, skA.sky, cam * 0.02, sky);
    if (skG && g > 0.01) { c.globalAlpha = g; this.tile(c, skG.sky, cam * 0.02, sky); c.globalAlpha = 1; }
    if (!skA) { const gr = c.createLinearGradient(0, 0, 0, 300); gr.addColorStop(0, '#0e1216'); gr.addColorStop(1, '#3a4650'); c.fillStyle = gr; c.fillRect(0, 0, W, 300); }
    for (let i = 0; i < 4; i++) {
      const off = cam * LF[i];
      if (skA && w[0] > 0.01) { c.globalAlpha = Math.min(1, w[0] * 1.35); this.tile(c, skA.layers[i], off, sky + skA.oys[i] + 20); }
      const sg = i % 2 ? skJ : skG;
      if (sg && w[1] > 0.01) { c.globalAlpha = Math.min(1, w[1] * 1.35); this.tile(c, sg.layers[i], off, sky + sg.oys[i] + 20); }
      c.globalAlpha = 1;
    }
    // haze over the far city
    c.save(); c.imageSmoothingEnabled = true;
    for (let k = 0; k < 2; k++) { if (w[k] < 0.01) continue; c.globalAlpha = 0.5 * w[k]; const f = A.fog[k ? 2 : 0], x0 = -((((cam * 0.3 + t * 6) % 512) + 512) % 512); for (let x = x0; x < W; x += 512) c.drawImage(f, Math.round(x), 200, 512, 130); }
    c.restore();
    // the strip, its glow, then what moves over it
    const sh = this.shake > 0 ? (this.rr() - 0.5) * 6 * this.shake : 0;
    const ox = this.renderWorld();
    c.drawImage(this.cv, Math.round(ox + sh), SY, VW * CS, GH * CS);
    c.save(); c.globalCompositeOperation = 'lighter'; c.imageSmoothingEnabled = true; c.globalAlpha = 0.85;
    c.drawImage(this.gv, Math.round(ox + sh), SY, VW2 * 2 * CS, GH2 * 2 * CS);
    c.restore();
    this.drawThings(c, t);
    // weather: drizzle over the city, fireflies over the jungle
    this.weather(c, w, t);
    // the grade, the flash of a finish, the vignette with its grain
    const ga = GRADE[0][3] * w[0] + GRADE[1][3] * w[1], gc = GRADE[0].slice(0, 3).map((v, k) => (v * GRADE[0][3] * w[0] + GRADE[1][k] * GRADE[1][3] * w[1]) / ga);
    c.fillStyle = rgba(gc, ga); c.fillRect(0, 0, W, H);
    if (this.flash > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = this.phase ? `rgba(255,220,170,${this.flash * 0.35})` : `rgba(170,255,140,${this.flash * 0.35})`; c.fillRect(0, 0, W, H); c.restore(); }
    if (A.vigs) { this.vf = ((this.vf || 0) + 1) % 9; c.drawImage(A.vigs[(this.vf / 3) | 0], 0, 0); }
  }
  drawThings(c, t) {
    // girders: a lattice of orange steel rising from the street, a work light at the top
    for (const g of this.girders) {
      const x0 = this.sx(g.x0 * CS), x1 = x0 + g.w * CS, yb = SY + G * CS, yt = SY + Math.max(g.row, g.top) * CS;
      if (x1 < -10 || x0 > W + 10) continue;
      c.strokeStyle = '#d07a24'; c.lineWidth = 1.6; c.beginPath();
      c.moveTo(x0, yb); c.lineTo(x0, yt); c.moveTo(x1, yb); c.lineTo(x1, yt);
      for (let y = yb; y > yt; y -= 9) { c.moveTo(x0, y); c.lineTo(x1, Math.max(yt, y - 9)); c.moveTo(x1, y); c.lineTo(x0, Math.max(yt, y - 9)); c.moveTo(x0, y); c.lineTo(x1, y); }
      c.stroke();
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.sin(t * 12) > 0 ? 0.9 : 0.4; this.tint(c, [255, 180, 80], (x0 + x1) / 2, yt, 14); c.restore();
    }
    // moss lasers from the sky
    for (const b of this.beams) {
      const x = this.sx(b.x), k = Math.min(1, b.t * 6, (b.life - b.t) * 6);
      if (x < -20 || x > W + 20) continue;
      c.save(); c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.35 * k; c.fillStyle = '#5aff7a'; c.fillRect(x - 6, 0, 12, b.y);
      c.globalAlpha = 0.9 * k; c.fillStyle = '#d8ffd0'; c.fillRect(x - 1.5, 0, 3, b.y);
      c.globalAlpha = k; this.tint(c, [150, 255, 120], x, b.y, 18); this.tint(c, [150, 255, 120], x, 0, 14);
      c.restore();
    }
    // spray heads
    for (const b of this.brushes) {
      const x = this.sx(b.hx), y = b.hy;
      if (x < -20 || x > W + 20) continue;
      c.fillStyle = '#2a2c30'; c.fillRect(x - 3, y - 17, 6, 7); c.fillStyle = rgba(NEON[b.sd % 4]); c.fillRect(x - 3, y - 12, 6, 2);
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.25; c.fillStyle = rgba(NEON[b.sd % 4]); c.beginPath(); c.moveTo(x - 1, y - 10); c.lineTo(x - 7, y + 4); c.lineTo(x + 7, y + 4); c.fill(); c.restore();
    }
    // bombs: a spore-green core in an orange flame
    for (const b of this.bombs) {
      const x = this.sx(b.x); if (x < -20 || x > W + 20) continue;
      c.save(); c.globalCompositeOperation = 'lighter'; this.tint(c, [255, 150, 60], x, b.y, 9); this.tint(c, CORE[0], x, b.y, 5); this.tint(c, [255, 255, 230], x, b.y, 2.4); c.restore();
    }
    for (const f of this.frogs) this.drawFrog(c, f, t);
    for (const d of this.drones) this.drawDrone(c, d, t);
    // particles: grains and paint as they are, light things added
    for (const p of this.parts) {
      if (p.k === P_EJ || p.k === P_PAINT || p.k === P_DUST) { const x = this.sx(p.x); if (x < -4 || x > W + 4) continue; c.globalAlpha = p.k === P_DUST ? Math.max(0, 1 - p.l / p.m) * 0.6 : 1; c.fillStyle = rgba(p.c); c.fillRect(x - 1, p.y - 1, 2, 2); }
    }
    c.globalAlpha = 1;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const p of this.parts) {
      if (p.k !== P_SPORE && p.k !== P_SPARK && p.k !== P_FLY) continue;
      const x = this.sx(p.x); if (x < -6 || x > W + 6) continue;
      const k = 1 - p.l / p.m; c.globalAlpha = p.k === P_FLY ? Math.min(1, k * 2) * (0.6 + 0.4 * Math.sin(t * 6 + p.c[0])) : k;
      c.fillStyle = rgba(p.c); c.fillRect(x - 1, p.y - 1, p.k === P_SPARK ? 1.6 : 2, p.k === P_SPARK ? 1.6 : 2);
      if (p.k === P_FLY) this.tint(c, p.c, x, p.y, 5);
    }
    for (const q of this.glows) { const k = q.l / 0.6; c.globalAlpha = 1 - k; this.tint(c, [255, 220, 140], this.sx(q.x), q.y, 26 + k * 30); this.tint(c, CORE[0], this.sx(q.x), q.y, 12 + k * 40); }
    for (const r of this.rings) { const x = this.sx(r.x), k = r.l / 0.5; c.globalAlpha = 1 - k; c.strokeStyle = rgba(r.c); c.lineWidth = 2; c.beginPath(); c.arc(x, r.y, r.r * (0.3 + k), 0, TAU); c.stroke(); }
    c.restore(); c.globalAlpha = 1;
  }
  // a mutant frog: a mottled green body, two or three bulging eyes, a throat that glows when it croaks
  drawFrog(c, f, t) {
    const x = this.sx(f.x); if (x < -12 || x > W + 12) return;
    const s = f.s, y = f.y, d = f.dir, body = ['#3f9a46', '#58b03a', '#2f8a6a'][f.hue], air = !f.on;
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.35; this.tint(c, [120, 255, 120], x, y - 3 * s, 9 * s); c.restore();
    c.save(); c.translate(x, y); c.scale(d, 1);
    c.fillStyle = '#245a2a';
    if (air) { c.fillRect(-6 * s, -2 * s, 4 * s, 1.4 * s); c.fillRect(-8 * s, -1 * s, 3 * s, 1.4 * s); } else { c.beginPath(); c.ellipse(-3.5 * s, -1.2 * s, 2.6 * s, 1.4 * s, 0, 0, TAU); c.fill(); }
    c.fillStyle = body; c.beginPath(); c.ellipse(0, -3 * s, 4.6 * s, 3 * s, air ? -0.3 : 0, 0, TAU); c.fill();
    c.fillStyle = '#1d4a22'; c.fillRect(-2 * s, -4.5 * s, 1.2 * s, 1.2 * s); c.fillRect(0.5 * s, -3.2 * s, 1 * s, 1 * s);
    if (f.croak > 0) { c.save(); c.globalCompositeOperation = 'lighter'; this.tint(c, [190, 255, 120], 3 * s, -1.5 * s, 4 + f.croak * 10); c.restore(); }
    c.fillStyle = '#c8f070'; c.beginPath(); c.ellipse(3 * s, -1.4 * s, 1.8 * s, 1.2 * s * (1 + (f.croak > 0 ? 0.6 : 0)), 0, 0, TAU); c.fill();
    for (let e = 0; e < f.eyes; e++) {
      const ex = (1.4 + e * 1.8) * s, ey = -5.6 * s - (e === 1 && f.eyes === 3 ? 1.2 * s : 0);
      c.fillStyle = '#f4e870'; c.beginPath(); c.arc(ex, ey, 1.3 * s, 0, TAU); c.fill();
      c.fillStyle = '#0a0a06'; c.fillRect(ex - 0.3 * s, ey - 0.9 * s, 0.7 * s, 1.6 * s);
    }
    c.restore();
  }
  // a construction drone: a dark body with a hazard stripe, spinning rotors, nav lights, a work light below
  drawDrone(c, d, t) {
    const x = this.sx(d.x), y = d.y; if (x < -14 || x > W + 14) return;
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.12; c.fillStyle = '#fff4d0'; c.beginPath(); c.moveTo(x - 2, y + 2); c.lineTo(x - 7, y + 16); c.lineTo(x + 7, y + 16); c.lineTo(x + 2, y + 2); c.fill(); c.restore();
    c.fillStyle = '#1c1e22'; c.fillRect(x - 5, y - 2, 10, 4); c.fillStyle = '#d8a020'; c.fillRect(x - 4, y - 0.5, 8, 1);
    c.fillStyle = '#2c2f34'; c.fillRect(x - 9, y - 3, 18, 1.2);
    const sp = Math.abs(Math.sin(d.ph)) * 4 + 1;
    c.fillStyle = 'rgba(200,210,220,0.45)'; c.fillRect(x - 9 - sp / 2, y - 4, sp, 0.9); c.fillRect(x + 9 - sp / 2, y - 4, sp, 0.9);
    c.save(); c.globalCompositeOperation = 'lighter'; const on = Math.sin(t * 8 + d.ph) > 0;
    if (on) { this.tint(c, [255, 40, 40], x - 9, y - 3, 3); this.tint(c, [40, 255, 90], x + 9, y - 3, 3); }
    if (d.tc && d.wt > 0) { c.strokeStyle = '#bfe6ff'; c.globalAlpha = 0.8; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x + (Math.random() - 0.5) * 2, y + 8); c.stroke(); }
    c.restore();
  }
  weather(c, w, t) {
    while (this.wx.length < 60) this.wx.push({ x: this.R(0, W), y: this.R(0, H), z: this.R(0.6, 1.5), k: 0, l: 0, ph: this.R(0, TAU) });
    c.save();
    for (const p of this.wx) {
      p.l += 1 / 60;
      const fly = h2(Math.floor(p.ph * 1000), 3) < w[1];
      if (!fly) { p.x += (-60 - SPEED) * p.z / 60; p.y += 300 * p.z / 60; c.globalAlpha = 0.2 * p.z; c.strokeStyle = '#a8b8c0'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - 2 * p.z, p.y + 9 * p.z); c.stroke(); }
      else { p.x += (Math.sin(p.l * 1.3 + p.ph) * 12 - SPEED * p.z) / 60; p.y += Math.cos(p.l * 0.9 + p.ph) * 8 / 60; c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5 + 0.4 * Math.sin(p.l * 3 + p.ph); this.tint(c, CORE[Math.floor(p.ph) % 3], p.x, p.y, 3 * p.z); c.globalCompositeOperation = 'source-over'; }
      if (p.x < -20 || p.x > W + 30 || p.y > H + 10 || p.y < -20) { p.x = this.R(0, W + 40); p.y = fly ? this.R(0, H) : -10; }
    }
    c.restore();
  }
}
