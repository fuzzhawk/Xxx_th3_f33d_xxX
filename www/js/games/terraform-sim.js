// Terraform's simulation: one layer of it, a strip of cells that loops round. Nothing is painted in from a
// picture: the city is concrete, glass and steel standing on the street (greebleworks facades, a texel to a
// cell); the jungle grows. Moss creeps over every surface and rots the concrete it touches, vines climb the
// walls, roots crack into them, seeds sprout into trees (a trunk, branches, a leafy crown), fungus spires,
// vines or moss. A cell rotted through crumbles into grains that fall and pile; whatever is left with no
// support from the ground falls whole and shatters; the rubble and litter compost into soil, which new
// plants root in. Rebuilding is the other way round: each tower of the plan is laid course by course,
// raw concrete first, then finished in its facade; the jungle in the way is cut and cleared, the rest
// withers, the soil is carted off.
import { mulberry32 } from '../util.js';

export const AIR = 0, BED = 1, SOIL = 2, CONC = 3, GLASS = 4, STEEL = 5, MOSS = 6, VINE = 7, WOOD = 8, LEAF = 9, SPIRE = 10, BLOOM = 11, ROOT = 12,
  SAND = 13, RUBBLE = 14, SHARD = 15, LITTER = 16, COMPOST = 17, SEED = 18, FALL = 19;
const tab = (ks) => { const a = new Uint8Array(32); for (const k of ks) a[k] = 1; return a; };
export const CITYM = tab([CONC, GLASS, STEEL]), PLANT = tab([MOSS, VINE, WOOD, LEAF, SPIRE, BLOOM, ROOT]);
const STRUCT = tab([CONC, GLASS, STEEL, MOSS, VINE, WOOD, LEAF, SPIRE, BLOOM, ROOT]);
const DEBRIS = tab([SAND, RUBBLE, SHARD]), LOOSE = tab([SAND, RUBBLE, SHARD, LITTER, COMPOST, SEED, FALL]);
const SURFACE = tab([BED, SOIL, CONC, GLASS, STEEL, WOOD, ROOT, SPIRE]); // what moss and vines can creep over

const cb = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
export const pk = (r, g, b) => ((255 << 24) | (cb(b) << 16) | (cb(g) << 8) | cb(r)) >>> 0;
export const cR = (c) => c & 255, cG = (c) => (c >>> 8) & 255, cB = (c) => (c >>> 16) & 255;
const scl = (c, k) => pk(cR(c) * k, cG(c) * k, cB(c) * k);
export const h2 = (x, y, k = 0) => { let q = (x * 374761393 + y * 668265263 + k * 1442695041) | 0; q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; };
const pick = (a, r) => { const v = a[Math.floor(r * a.length) % a.length]; return pk(v[0], v[1], v[2]); };

const SOILC = [[46, 34, 22], [56, 42, 26], [40, 31, 20]], COMPC = [[62, 48, 30], [72, 56, 34]];
const MOSSC = [[38, 82, 34], [52, 110, 40], [70, 130, 52], [96, 156, 60]];
const VINEC = [[34, 120, 50], [56, 150, 54], [80, 170, 56]];
const BARK = [[50, 40, 26], [62, 50, 32], [74, 60, 38]];
const LEAFC = [[22, 70, 32], [34, 98, 40], [54, 128, 48], [84, 160, 60], [120, 190, 80]];
const SPIREC = [[120, 160, 96], [100, 150, 90], [140, 172, 108]];
const BLOOMC = [[210, 255, 140], [170, 255, 170], [230, 255, 190], [255, 240, 140]];
const ROOTC = [[150, 128, 92], [128, 110, 80]];
const RAWC = [[118, 118, 114], [104, 106, 104], [134, 132, 126]];

export class Layer {
  // o: { wl, gh, cs, rock, seed, sizes: { w: [a, b], h: [a, b], gap }, tw (trunk width), k (length scale),
  //      haze: [r, g, b], hazeK, tex (() => facades), fx (kind, layer, i, colour) for the game's particles }
  constructor(o) {
    Object.assign(this, o);
    const N = (this.N = o.wl * o.gh);
    this.G = o.gh - o.rock; this.CW = Math.ceil(o.wl / 16); this.CH = Math.ceil(o.gh / 16);
    this.t = new Uint8Array(N); this.c = new Uint32Array(N); this.hp = new Uint8Array(N); this.ax = new Uint8Array(N); this.gl = new Uint8Array(N); this.st = new Uint8Array(N);
    this.act = new Uint8Array(this.CW * this.CH); this.vis = new Uint16Array(N); this.gen = 0; this.q = new Int32Array(N);
    this.rr = mulberry32(o.seed >>> 0);
    this.tips = []; this.mossF = []; this.tick = 0; this.decayX = 0; this.dirty = false;
    this.plan(); this.street(); this.buildAll();
    this.mass0 = this.cityMass();
  }
  R(a = 0, b = 1) { return a + this.rr() * (b - a); }
  wx(x) { const w = this.wl; return ((x % w) + w) % w; }

  // ---------------------------------------------------------------- the plan of the city, and building it
  plan() {
    const S = this.sizes, G = this.G;
    this.lots = []; this.lotOf = new Int16Array(this.wl).fill(-1);
    let x = 2;
    for (;;) {
      x += 1 + Math.floor(this.R(0, S.gap * 0.5)) + (this.rr() < 0.3 ? 2 + Math.floor(this.R(0, S.gap)) : 0);
      const w = S.w[0] + Math.floor(this.R(0, S.w[1] - S.w[0]));
      if (x + w > this.wl - 2) break;
      const hgt = Math.floor(S.h[0] + Math.pow(this.rr(), 1.1) * (S.h[1] - S.h[0]));
      const L = { i: this.lots.length, x0: x, w, top: G - hgt, steps: [], ant: -1, antH: 0, tex: Math.floor(this.R(0, 64)), ox: Math.floor(this.R(0, 64)), oy: Math.floor(this.R(0, 64)), dark: this.R(0.8, 1.15), seed: Math.floor(this.R(0, 1e6)) };
      for (let s = 0, n = this.rr() < 0.6 ? 1 + Math.floor(this.R(0, 2)) : 0, y = L.top; s < n; s++) { y += Math.floor(hgt * this.R(0.12, 0.32)); const ins = 1 + Math.floor(this.R(0, w / 5)); if (w - ins * 2 > 3) L.steps.push([y, ins * (s + 1)]); }
      if (this.rr() < 0.55) { L.ant = 1 + Math.floor(this.R(0, w - 2)); L.antH = 2 + Math.floor(this.R(0, 6 * this.k)); }
      L.minTop = L.top - (L.ant >= 0 ? L.antH : 0);
      let total = 0; for (let lx = 0; lx < w; lx++) for (let y = L.minTop; y < G; y++) if (this.lotCell(L, x + lx, y)) total++;
      L.total = total;
      for (let lx = 0; lx < w; lx++) this.lotOf[x + lx] = L.i;
      this.lots.push(L); x += w;
    }
  }
  // what the plan puts at (x, y): fills this.cl = { t, c, g, f } and returns true, or false for nothing
  lotCell(L, x, y) {
    const lx = x - L.x0, G = this.G;
    if (lx < 0 || lx >= L.w || y >= G) return false;
    let top = L.top; for (const [sy, ins] of L.steps) if (lx < ins || lx >= L.w - ins) top = Math.max(top, sy);
    const cl = (this.cl ||= {});
    if (y < top) {
      if (lx !== L.ant || y < top - L.antH) return false;
      cl.t = STEEL; cl.c = pk(44, 44, 48); cl.g = 0; cl.f = 0;
      if (y === top - L.antH) { cl.c = pk(255, 40, 30); cl.g = 255; cl.f = 2; }
      return true;
    }
    const T = this.tex()[L.tex % this.tex().length], ti = ((G - 1 - y + L.oy) % T.h) * T.w + ((lx + L.ox) % T.w), c = T.data[ti], g = T.glow[ti], hz = this.haze, hk = this.hazeK;
    const k = L.dark * (lx === 0 || lx === L.w - 1 ? 0.55 : y === top ? 1.25 : 1) * (1 - hk * 0.35);
    const tone = (v, h) => (v + (h - v) * (0.25 + hk * 0.5)) * 0.8 * k;
    if (g > 40) { cl.t = GLASS; cl.c = pk(cR(c) * 1.1, cG(c) * 1.05, cB(c)); cl.g = Math.min(255, g * 1.2) * (1 - hk * 0.5); cl.f = h2(x, y, L.seed) < 0.05 ? 3 : 0; }
    else { cl.t = CONC; cl.c = pk(tone(cR(c), hz[0]), tone(cG(c), hz[1]), tone(cB(c), hz[2])); cl.g = 0; cl.f = 0; }
    return true;
  }
  street() {
    const G = this.G;
    for (let x = 0; x < this.wl; x++) for (let y = G; y < this.gh; y++) {
      const i = y * this.wl + x, v = (y === G ? 46 : 22) + h2(x, y, 5) * 10, hz = this.hazeK;
      this.t[i] = BED; this.c[i] = pk(v + (this.haze[0] - v) * hz * 0.5, v * 0.97 + (this.haze[1] - v) * hz * 0.5, v * 0.95 + (this.haze[2] - v) * hz * 0.5);
    }
  }
  // the whole city standing and finished
  buildAll() {
    for (const L of this.lots) {
      for (let lx = 0; lx < L.w; lx++) for (let y = L.minTop; y < this.G; y++) { const x = L.x0 + lx; if (this.lotCell(L, x, y)) this.setCity(y * this.wl + x, false); }
      L.placed = L.fin = L.total; L.cx = 0; L.cy = this.G - 1; L.built = true; L.scaf = 0;
    }
  }
  setCity(i, raw) {
    const cl = this.cl;
    this.t[i] = cl.t; this.hp[i] = 255;
    if (raw && cl.t !== STEEL) { this.c[i] = pick(RAWC, h2(i, 3)); this.gl[i] = 0; this.ax[i] = 1; }
    else { this.c[i] = cl.c; this.gl[i] = cl.g; this.ax[i] = cl.f; }
  }
  // greebleworks' facades have arrived: the standing, finished city takes them on
  repaint() {
    for (const L of this.lots) for (let lx = 0; lx < L.w; lx++) for (let y = L.minTop; y < this.G; y++) {
      const x = L.x0 + lx, i = y * this.wl + x;
      if (CITYM[this.t[i]] && this.ax[i] !== 1 && this.lotCell(L, x, y)) this.setCity(i, false);
    }
  }
  cityMass() { let n = 0; const t = this.t; for (let i = 0; i < this.N; i++) { const v = t[i]; if (CITYM[v] || DEBRIS[v] || (v === FALL && this.ax[i] <= STEEL)) n++; } return n; }
  buildProgress() { let a = 0, b = 0; for (const L of this.lots) { a += L.placed + L.fin; b += L.total * 2; } return b ? a / b : 1; }
  greenMass() { let n = 0; for (let i = 0; i < this.N; i++) if (PLANT[this.t[i]]) n++; return n; }

  // ---------------------------------------------------------------- small things
  wake(i) { const W = this.wl, x = i % W, y = (i / W) | 0, c = (y >> 4) * this.CW + (x >> 4), a = this.act; a[c] = 2; if ((x & 15) === 0) a[(y >> 4) * this.CW + (this.wx(x - 1) >> 4)] = 2; else if ((x & 15) === 15 || x === W - 1) a[(y >> 4) * this.CW + (this.wx(x + 1) >> 4)] = 2; if ((y & 15) === 0 && y > 0) a[c - this.CW] = 2; }
  set(i, ty, col, g = 0) { this.t[i] = ty; this.c[i] = col; this.gl[i] = g; this.hp[i] = ty <= STEEL ? 255 : 0; this.ax[i] = 0; this.wake(i); }
  clear(i) { this.t[i] = AIR; this.c[i] = 0; this.gl[i] = 0; this.hp[i] = 0; this.ax[i] = 0; this.wake(i); }
  // damage to the city: concrete and glass rot, crack and crumble into grains
  hit(i, d) {
    const ty = this.t[i];
    if (!CITYM[ty]) return false;
    const h = this.hp[i] - d;
    if (h > 0) { this.hp[i] = h; return false; }
    // about half of what crumbles goes up as dust; the rest falls as grains
    if (this.rr() < (ty === GLASS ? 0.3 : 0.45)) { this.fx('dust', this, i, this.c[i]); this.clear(i); this.dirty = true; return true; }
    this.t[i] = ty === GLASS ? SHARD : ty === STEEL ? RUBBLE : this.rr() < 0.6 ? SAND : RUBBLE;
    this.c[i] = scl(this.c[i], ty === GLASS ? 1.1 : 0.82); this.hp[i] = 0; this.ax[i] = 0; this.gl[i] = ty === GLASS ? 90 : 0;
    this.wake(i); this.dirty = true;
    return true;
  }
  // a blast: the city within r cracks (the middle thrown out as flying grains), plants are spared
  blast(cx, cy, r, d, throwK = 0.5) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const y = cy + dy; if (y < 0 || y >= this.G) continue;
      const q = Math.sqrt(dx * dx + dy * dy) / r; if (q > 1) continue;
      const i = y * this.wl + this.wx(cx + dx), was = this.c[i];
      if (CITYM[this.t[i]] && this.hit(i, d * (1.2 - q))) { if (q < 0.6 && this.rr() < throwK) { this.fx('eject', this, i, was, dx, dy); this.clear(i); } }
    }
    this.dirty = true;
  }
  // a seed, dropped as a grain at (x, y) if the cell is free
  sow(x, y) { const i = y * this.wl + this.wx(x); if (y >= 0 && y < this.G && this.t[i] === AIR) { this.set(i, SEED, pk(190, 240, 110), 60); return true; } return false; }
  // moss put on a surface cell (an empty cell next to something to cling to)
  mossAt(i) { if (this.t[i] !== AIR || !this.clings(i)) return false; this.set(i, MOSS, pick(MOSSC, this.rr())); if (this.mossF.length < 4000) this.mossF.push(i); return true; }
  clings(i) {
    const W = this.wl, x = i % W, y = (i / W) | 0, t = this.t;
    return (y + 1 < this.gh && SURFACE[t[i + W]]) || (y > 0 && SURFACE[t[i - W]]) || SURFACE[t[x === 0 ? i + W - 1 : i - 1]] || SURFACE[t[x === W - 1 ? i - W + 1 : i + 1]];
  }

  // ---------------------------------------------------------------- growth
  // a seed takes on the ground it lies on: trees and spires from soil, vines and moss on concrete
  sprout(i) {
    const W = this.wl, x = i % W, y = (i / W) | 0, below = this.t[i + W], r = this.rr();
    if (this.tips.length >= this.tipsMax) { this.set(i, COMPOST, pick(COMPC, r)); return; }
    const soil = below === SOIL || below === COMPOST || below === BED || below === SAND || below === RUBBLE;
    let kind = soil ? (r < 0.42 ? 'trunk' : r < 0.62 ? 'spire' : r < 0.85 ? 'vine' : 'moss') : CITYM[below] ? (r < 0.5 ? 'vine' : r < 0.8 ? 'moss' : 'root') : r < 0.6 ? 'vine' : 'moss';
    const k = this.k;
    if (kind === 'moss') { this.clear(i); this.mossAt(i); return; }
    if (kind === 'root') { this.clear(i); this.tips.push({ kd: 'root', x, y: y + 1, e: Math.floor(this.R(6, 18) * k) }); this.mossAt(i); return; }
    if (kind === 'vine') { this.set(i, VINE, pick(VINEC, r)); this.tips.push({ kd: 'vine', x, y, e: Math.floor(this.R(10, 34) * k), lean: r < 0.5 ? -1 : 1 }); return; }
    if (kind === 'spire') { this.clear(i); this.tips.push({ kd: 'spire', x, y, bx: x, by: y, s: 0, h: Math.floor(this.R(8, 30) * k), w0: 1 + Math.floor(this.R(0, 2 + (k > 1 ? 1 : 0))), lean: this.R(-0.3, 0.3), sc: SPIREC[Math.floor(r * 3) % 3] }); return; }
    this.set(i, WOOD, pick(BARK, r));
    this.tips.push({ kd: 'trunk', x, y, e: Math.floor(this.R(9, 24) * k), lean: this.R(-0.2, 0.2), d: 0 });
    if (y + 1 < this.G) this.tips.push({ kd: 'root', x, y: y + 1, e: Math.floor(this.R(3, 8) * k) });
  }
  grow(rate) {
    const t = this.t, W = this.wl, tips = this.tips;
    for (let n = tips.length - 1; n >= 0; n--) {
      const p = tips[n];
      if (this.rr() > rate) continue;
      const done = this.growTip(p, t, W);
      if (done) { tips[n] = tips[tips.length - 1]; tips.pop(); }
    }
  }
  // can a plant grow into cell i? (open air, or loose litter and seeds it pushes aside)
  roomy(i) { const v = this.t[i]; return v === AIR || v === LITTER || v === SEED; }
  growTip(p, t, W) {
    const r = this.rr(), k = this.k;
    if (p.kd === 'trunk') {
      const ny = p.y - 1, nx = this.wx(p.x + (r < Math.abs(p.lean) ? Math.sign(p.lean) : 0));
      let ok = ny > 1;
      for (let w = 0; w < this.tw && ok; w++) ok = this.roomy(ny * W + this.wx(nx + w));
      if (!ok || --p.e <= 0) { // the top: branches, and a crown
        const n = 2 + Math.floor(this.R(0, 3));
        for (let b = 0; b < n; b++) this.tips.push({ kd: 'branch', x: this.wx(p.x + (b % 2 ? this.tw : -1)), y: p.y - Math.floor(this.R(0, 3)), dx: b % 2 ? 1 : -1, e: Math.floor(this.R(2, 6) * k) });
        this.tips.push({ kd: 'crown', x: p.x, y: p.y - 1, r: this.R(2.5, 4.5) * k, cr: 0.5 });
        return true;
      }
      for (let w = 0; w < this.tw; w++) { const i = ny * W + this.wx(nx + w), b = BARK[(w + (ny >> 1)) % 3]; this.set(i, WOOD, pk(b[0] * (w ? 1.1 : 0.9), b[1] * (w ? 1.1 : 0.9), b[2])); }
      p.x = nx; p.y = ny;
      return false;
    }
    if (p.kd === 'branch') {
      const nx = this.wx(p.x + p.dx), ny = p.y - (r < 0.6 ? 1 : 0), i = ny * W + nx;
      if (ny < 1 || !this.roomy(i) || --p.e <= 0) { this.tips.push({ kd: 'crown', x: p.x, y: p.y, r: this.R(2, 3.6) * k, cr: 0.5 }); return true; }
      this.set(i, WOOD, pick(BARK, r)); p.x = nx; p.y = ny;
      return false;
    }
    if (p.kd === 'crown') { // a leafy blob filling out ring by ring, with holes, a fruit or two
      const r0 = p.cr; p.cr = Math.min(p.r, p.cr + 0.6);
      const R = Math.ceil(p.cr * 1.35);
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const q = Math.sqrt((dx / 1.35) ** 2 + dy * dy); if (q > p.cr || q <= r0 - 0.7) continue;
        const y = p.y + dy; if (y < 0 || y >= this.G) continue;
        const x = this.wx(p.x + dx), i = y * W + x; if (t[i] !== AIR) continue;
        if (h2(x, y, 31) < 0.16 + (q / p.r) * 0.2) continue;
        const L = LEAFC[Math.max(0, Math.min(4, Math.floor(2 - dy / (p.r + 1) * 2 + h2(x, y, 32) * 1.6)))];
        if (h2(x, y, 33) < 0.008) this.set(i, BLOOM, pick(BLOOMC, h2(x, y, 34)), 150); else this.set(i, LEAF, pk(L[0], L[1], L[2]));
      }
      return p.cr >= p.r;
    }
    if (p.kd === 'spire') {
      const s = p.s, u = s / p.h, w = Math.max(1, Math.round(p.w0 * Math.pow(1 - u, 0.7))), x0 = p.bx + Math.round(p.lean * s * u) - (w >> 1), y = p.by - s;
      if (y < 1 || s >= p.h) { const i = Math.max(0, y) * W + this.wx(x0 + (w >> 1)); if (t[i] === AIR) this.set(i, BLOOM, pk(220, 255, 150), 255); return true; }
      let laid = 0;
      for (let q = 0; q < w; q++) { const i = y * W + this.wx(x0 + q); if (this.roomy(i)) { const sh = (0.66 + (w > 1 ? q / (w - 1) : 0.5) * 0.5) * (s % 4 === 0 ? 0.76 : 1); this.set(i, SPIRE, pk(p.sc[0] * sh, p.sc[1] * sh, p.sc[2] * sh), w > 1 && h2(x0 + q, y, 77) < 0.05 ? 180 : 0); laid++; } }
      p.s++;
      return !laid;
    }
    if (p.kd === 'vine') { // up along a wall, leaves now and then; it eats into the concrete it holds
      const opts = [[0, -1], [0, -1], [p.lean, -1], [-p.lean, -1], [p.lean, 0], [-p.lean, 0], [0, 1]];
      let ok = -1;
      for (let a = 0; a < 5 && ok < 0; a++) { const o = opts[Math.floor(this.rr() * opts.length)], y = p.y + o[1]; if (y < 1 || y >= this.G) continue; const i = y * W + this.wx(p.x + o[0]); if (this.roomy(i) && this.clings(i)) ok = i; }
      if (ok < 0 || --p.e <= 0) { const i = p.y * W + p.x; if (t[i] === VINE) this.set(i, BLOOM, pick(BLOOMC, r), 220); return true; }
      this.set(ok, VINE, pick(VINEC, r)); p.x = ok % W; p.y = (ok / W) | 0;
      for (const j of [ok - 1, ok + 1, ok + W]) if (j >= 0 && j < this.N && CITYM[t[j]]) this.hit(j, 26);
      if (this.rr() < 0.18) { const j = ok + (this.rr() < 0.5 ? -1 : 1); if (j >= 0 && j < this.N && t[j] === AIR) this.set(j, LEAF, pick(LEAFC.slice(2), this.rr())); }
      if (this.rr() < 0.08) p.lean = -p.lean;
      return false;
    }
    if (p.kd === 'root') { // down and sideways through soil and concrete, cracking it from inside
      const opts = [[0, 1], [0, 1], [-1, 1], [1, 1], [-1, 0], [1, 0]];
      let ok = -1;
      for (let a = 0; a < 5 && ok < 0; a++) { const o = opts[Math.floor(this.rr() * opts.length)], y = p.y + o[1]; if (y < 0 || y >= this.G) continue; const i = y * W + this.wx(p.x + o[0]), v = t[i]; if (v === SOIL || v === COMPOST || CITYM[v]) ok = i; }
      if (ok < 0 || --p.e <= 0) return true;
      const wasCity = CITYM[t[ok]];
      this.set(ok, ROOT, pick(ROOTC, r)); p.x = ok % W; p.y = (ok / W) | 0;
      if (wasCity) { this.dirty = true; for (const j of [ok - 1, ok + 1, ok - W, ok + W]) if (j >= 0 && j < this.N) this.hit(j, 60); }
      return false;
    }
    return true;
  }
  // moss creeps over surfaces and rots the concrete under it
  creep(n, dmg) {
    const F = this.mossF, t = this.t, W = this.wl;
    for (let k = 0; k < n && F.length; k++) {
      const q = Math.floor(this.rr() * F.length), i = F[q];
      if (t[i] !== MOSS) { F[q] = F[F.length - 1]; F.pop(); continue; }
      const x = i % W, d = Math.floor(this.rr() * 8), dx = [1, -1, 0, 0, 1, -1, 1, -1][d], dy = [0, 0, 1, -1, 1, 1, -1, -1][d], y = ((i / W) | 0) + dy;
      if (y >= 0 && y < this.G) {
        const j = y * W + this.wx(x + dx);
        if (CITYM[t[j]]) this.hit(j, dmg);
        else if (t[j] === AIR && this.rr() < 0.5) this.mossAt(j);
      }
      if (this.rr() < 0.12) { F[q] = F[F.length - 1]; F.pop(); }
    }
  }

  // ---------------------------------------------------------------- the falling sand
  step() {
    const t = this.t, c = this.c, hp = this.hp, ax = this.ax, gl = this.gl, st = this.st, act = this.act, W = this.wl, R = this.rr, CW = this.CW;
    const tk = (++this.tick) & 255;
    const empty = (j) => t[j] === AIR;
    const wk = (i) => this.wake(i);
    const mv = (i, j) => { t[j] = t[i]; c[j] = c[i]; hp[j] = hp[i]; ax[j] = ax[i]; gl[j] = gl[i]; t[i] = AIR; c[i] = 0; gl[i] = 0; st[j] = tk; wk(i); wk(j); };
    for (let y = this.G - 1; y >= 0; y--) {
      const ltr = ((y + this.tick) & 1) === 0, row = y * W, crow = (y >> 4) * CW;
      for (let k = 0; k < W; k++) {
        const x = ltr ? k : W - 1 - k, ci = crow + (x >> 4);
        if (!act[ci]) { k += ltr ? 15 - (x & 15) : x & 15; continue; }
        const i = row + x, ty = t[i];
        if (!LOOSE[ty] || st[i] === tk) continue;
        const dn = i + W, xl = x === 0 ? i + W - 1 : i - 1, xr = x === W - 1 ? i - W + 1 : i + 1;
        if (ty === FALL) {
          act[ci] = 2;
          if (empty(dn)) { const l = hp[i]; if (l > 18 && y + 2 < this.G && empty(dn + W)) { mv(i, dn + W); hp[dn + W] = Math.min(255, l + 2); } else { mv(i, dn); hp[dn] = Math.min(255, l + 1); } continue; }
          if (t[dn] === FALL || (LOOSE[t[dn]] && R() > 0.3)) continue;
          const o = ax[i]; // it lands and shatters, into what it was made of
          t[i] = o === GLASS ? SHARD : o <= STEEL ? (R() < 0.55 ? SAND : RUBBLE) : LITTER; c[i] = scl(c[i], 0.85); hp[i] = 0; ax[i] = 0;
          continue;
        }
        if (ty === LITTER) {
          if (!empty(dn)) { const d = R() < 0.5 ? xl : xr; if (R() < 0.3 && empty(d) && empty(d + W)) mv(i, d + W); continue; }
          act[ci] = 2;
          if (this.tick & 1) { const r = R(); mv(i, r < 0.2 && empty(xl + W) ? xl + W : r < 0.4 && empty(xr + W) ? xr + W : dn); }
          continue;
        }
        if (empty(dn)) { mv(i, dn); continue; }
        if (ty === RUBBLE && R() > 0.3) { if ((empty(xl) && empty(xl + W)) || (empty(xr) && empty(xr + W))) act[ci] = 2; continue; }
        const d = R() < 0.5, a = d ? xl : xr, b = d ? xr : xl;
        if (empty(a) && empty(a + W)) mv(i, a + W); else if (empty(b) && empty(b + W)) mv(i, b + W);
      }
    }
    for (let k = 0; k < act.length; k++) if (act[k]) act[k]--;
  }
  // a few columns a step: resting grains age; while it greens they compost into soil (seeds sprout),
  // while it is built they are carted off and the plants wither
  decay(cols, green, wither) {
    const t = this.t, hp = this.hp, W = this.wl;
    for (let n = 0; n < cols; n++) {
      const x = (this.decayX = (this.decayX + 1) % W);
      for (let y = 0; y < this.G; y++) {
        const i = y * W + x, v = t[i];
        if (!green && PLANT[v] && this.rr() < wither) { this.t[i] = LITTER; this.c[i] = scl(this.c[i], 0.7); this.gl[i] = 0; this.wake(i); continue; }
        if (!green && v === SOIL && (y === 0 || t[i - W] === AIR) && this.rr() < wither * 6) { this.fx('dust', this, i, this.c[i]); this.clear(i); continue; }
        if (!LOOSE[v] || v === FALL) continue;
        const b = t[i + W]; if (b === AIR) continue; // still falling
        const age = ++hp[i];
        if (green) { // rubble rots down to compost and compost to soil, shrinking as it goes
          if (v === SEED) { if (this.rr() < 0.55) this.sprout(i); else if (age > 6) this.set(i, COMPOST, pick(COMPC, this.rr())); }
          else if (v === COMPOST) { if ((age > 3 && !LOOSE[b]) || age > 8) { if (this.rr() < 0.5) this.clear(i); else this.set(i, SOIL, pick(SOILC, this.rr())); } }
          else if (age > 2 + h2(x, y, 2) * 3) { if (this.rr() < 0.5) { this.fx('dust', this, i, this.c[i]); this.clear(i); } else this.set(i, COMPOST, pick(COMPC, this.rr())); }
        } else if (age > 1 + h2(x, y, 2) * 3) { this.fx('dust', this, i, this.c[i]); this.clear(i); }
      }
    }
  }
  // whatever stands with no support from the ground falls whole: a flood fill over a window of columns
  collapse(c0, w0) {
    const t = this.t, vis = this.vis, q = this.q, W = this.wl, G = this.G;
    w0 = Math.min(W, w0);
    if (++this.gen > 65000) { vis.fill(0); this.gen = 1; }
    const g = this.gen; let qh = 0, qt = 0;
    const inW = (x) => ((((x - c0) % W) + W) % W) < w0;
    for (let u = 0; u < w0; u++) {
      const x = this.wx(c0 + u), edge = u === 0 || u === w0 - 1;
      for (let y = 0; y < G; y++) { const i = y * W + x; if (STRUCT[t[i]] && (edge || t[i + W] === BED || t[i + W] === SOIL || (y > 0 && t[i - W] === SOIL))) { vis[i] = g; q[qt++] = i; } }
    }
    while (qh < qt) {
      const i = q[qh++], x = i % W, y = (i / W) | 0;
      const l = x === 0 ? i + W - 1 : i - 1, r = x === W - 1 ? i - W + 1 : i + 1;
      if (vis[l] !== g && STRUCT[t[l]] && inW(l % W)) { vis[l] = g; q[qt++] = l; }
      if (vis[r] !== g && STRUCT[t[r]] && inW(r % W)) { vis[r] = g; q[qt++] = r; }
      if (y > 0 && vis[i - W] !== g && STRUCT[t[i - W]]) { vis[i - W] = g; q[qt++] = i - W; }
      if (y < G - 1 && vis[i + W] !== g && STRUCT[t[i + W]]) { vis[i + W] = g; q[qt++] = i + W; }
    }
    let n = 0;
    for (let u = 1; u < w0 - 1; u++) {
      const x = this.wx(c0 + u);
      for (let y = 0; y < G; y++) { const i = y * W + x; if (STRUCT[t[i]] && vis[i] !== g) { this.ax[i] = t[i]; t[i] = FALL; this.hp[i] = 0; this.gl[i] = 0; this.wake(i); n++; } }
    }
    this.dirty = false;
    return n;
  }

  // ---------------------------------------------------------------- building
  // clear a cell for building: what grows there is cut, what lies there is carted off
  clearFor(i) {
    const v = this.t[i];
    if (v === AIR) return;
    if (PLANT[v] || LOOSE[v] || v === SOIL) { this.fx(PLANT[v] ? 'cut' : 'dust', this, i, this.c[i]); this.clear(i); }
  }
  // lay the next n cells of lot L, course by course from the street up (raw concrete; steel for masts)
  lay(L, n) {
    let laid = 0, guard = 0;
    while (laid < n && !L.built && guard++ < 400) {
      const x = L.x0 + L.cx, y = L.cy, i = y * this.wl + x;
      if (this.lotCell(L, x, y) && !CITYM[this.t[i]]) {
        this.clearFor(i);
        if (this.t[i] === AIR) { this.setCity(i, true); this.wake(i); L.placed++; laid++; this.fx('lay', this, i, this.c[i]); if (this.cl.t === STEEL) L.fin++; }
      }
      if (++L.cx >= L.w) { L.cx = 0; if (--L.cy < L.minTop) L.built = true; }
    }
    return laid;
  }
  // finish raw concrete at cell i in its facade (its windows lit)
  finish(i) {
    if (!CITYM[this.t[i]] || this.ax[i] !== 1) return false;
    const x = i % this.wl, y = (i / this.wl) | 0, L = this.lots[this.lotOf[x]];
    if (!L || !this.lotCell(L, x, y)) return false;
    this.setCity(i, false); L.fin++;
    return true;
  }
  // finish the next n raw cells of lot L, from the street up (only what is laid)
  finishLot(L, n) {
    let done = 0;
    for (let y = this.G - 1; y >= Math.max(L.minTop, L.cy) && done < n; y--) for (let lx = 0; lx < L.w && done < n; lx++) { const i = y * this.wl + L.x0 + lx; if (this.ax[i] === 1 && CITYM[this.t[i]] && this.finish(i)) done++; }
    return done;
  }
  // at the start of a rebuild: every lot empty, its cursor at the street
  unbuild() { for (const L of this.lots) { L.placed = 0; L.fin = 0; L.cx = 0; L.cy = this.G - 1; L.built = false; L.scaf = 0; } }
}
