// Terraform: a city and a jungle taking turns, in a loop, as a simulation (terraform-sim.js). Three strips
// of it scroll by in parallax under a storm: far (2 px cells), middle (3 px) and near (4 px), each a city of
// greebleworks facades on a street that wraps round. Phase 1: every tap on the near strip sends a spore
// bomb, a moss laser or a swarm of mutant frogs. Moss creeps over the walls and rots them, vines climb and
// roots crack in, seeds sprout into trees and fungus spires; towers crumble into grains, whatever loses its
// footing falls whole and shatters, and the rubble composts into soil the forest grows from. When the last
// of the near city is gone, phase 2: the taps send girders, greeble paint or a swarm of construction
// drones, and the towers of the plan are laid back course by course (raw concrete, then finished facades)
// while the jungle is cut and withers. Then the jungle again. No interface: what a tap sends changes at
// random. The far strips keep pace by themselves: lightning strikes and spore rain while it greens,
// builders while it is built. An autopilot plays it in the feed.
import { Game, W, H } from './engine.js';
import { mulberry32 } from '../util.js';
import { art } from './platformer-look.js';
import { fallbackTex } from './platformer-sand.js';
import { Layer, AIR, SOIL, LITTER, SAND, COMPOST, CITYM, PLANT, GLASS, BLOOM, SEED, SHARD, STEEL, pk, cR, cG, cB, h2 } from './terraform-sim.js';

const TAU = Math.PI * 2;
const SPEED = 22; // px a second the near strip drifts by
// far, middle, near: cell size, loop width and height in cells, parallax, the screen y of the bottom, fog
const LAYERS = [
  { wl: 360, gh: 110, cs: 2, rock: 3, pf: 0.3, base: 326, sizes: { w: [10, 26], h: [18, 98], gap: 8 }, tw: 1, k: 1.6, tipsMax: 90, fog: 0.55 },
  { wl: 280, gh: 92, cs: 3, rock: 3, pf: 0.55, base: 374, sizes: { w: [7, 20], h: [14, 80], gap: 6 }, tw: 1, k: 1.25, tipsMax: 110, fog: 0.3 },
  { wl: 240, gh: 84, cs: 4, rock: 3, pf: 1, base: 420, sizes: { w: [6, 16], h: [14, 72], gap: 5 }, tw: 2, k: 1, tipsMax: 150, fog: 0 }
];
const GREEN = ['sendBomb', 'sendLaser', 'sendFrogs'], BUILD = ['sendGirder', 'sendPaint', 'sendDrones'];
const P_EJ = 0, P_SPORE = 1, P_SPARK = 2, P_PAINT = 3, P_FLY = 4, P_DUST = 5, P_LEAF = 6, P_SEED = 7;
const CORE = [[170, 255, 90], [120, 255, 150], [210, 255, 120]], NEON = [[255, 70, 150], [60, 220, 255], [255, 190, 60], [210, 214, 220]];
const FOG = [[34, 40, 54], [30, 48, 40]]; // the storm's colour over the city, and over the forest
const SKY = [[[8, 10, 16], [36, 42, 56]], [[6, 14, 10], [30, 50, 40]]];
const GRADE = [[110, 150, 190, 0.06], [90, 210, 110, 0.06]];
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

// ---------------------------------------------------------------- the storm: clouds from noise, made once
let CLOUDS = null;
function clouds() {
  if (CLOUDS) return CLOUDS;
  const cw = 256, ch = 96, P = (s) => Math.round(cw / s);
  // tileable value noise and fbm, warped, for billows
  const vn = (x, y, s, k) => { const p = P(s), fx = x / s, fy = y / s, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), w = (q) => ((q % p) + p) % p;
    return (h2(w(ix), iy, k) * (1 - a) + h2(w(ix + 1), iy, k) * a) * (1 - b) + (h2(w(ix), iy + 1, k) * (1 - a) + h2(w(ix + 1), iy + 1, k) * a) * b; };
  const fbm = (x, y, k) => vn(x, y, 32, k) * 0.5 + vn(x, y, 16, k + 1) * 0.27 + vn(x, y, 8, k + 2) * 0.15 + vn(x, y, 4, k + 3) * 0.08;
  CLOUDS = [0, 1, 2].map((n) => [0, 1].map((v) => {
    const cv = mk(cw, ch), x = cv.getContext('2d'), im = x.createImageData(cw, ch), d = im.data, k = n * 10 + v * 50 + 3;
    for (let y = 0; y < ch; y++) for (let xx = 0; xx < cw; xx++) {
      const wx = xx + (fbm(xx, y, k + 7) - 0.5) * 40, wy = y + (fbm(xx + 50, y, k + 9) - 0.5) * 20;
      const band = Math.sin(Math.min(1, Math.max(0, y / ch)) * Math.PI), dens = Math.max(0, (fbm(wx, wy, k) - 0.42 + n * 0.03) * 2.6) * band;
      const lit = Math.max(0, fbm(wx, wy - 4, k) - fbm(wx, wy + 3, k)) * 3 + 0.25 * (1 - y / ch), j = (y * cw + xx) * 4, base = 34 + n * 10;
      d[j] = base + lit * 90; d[j + 1] = base + 4 + lit * 92; d[j + 2] = base + 16 + lit * 100; d[j + 3] = Math.min(235, dens * 255);
    }
    x.putImageData(im, 0, 0); return cv;
  }));
  return CLOUDS;
}

export class Terraform extends Game {
  static noMods = ['lowg', 'heavy', 'giant', 'tiny', 'trails', 'wobble', 'party', 'chaos', 'swarm', 'glass'];
  static ownWarm = true; // draws evening's warm filter itself (engine.js, modes.js)
  setup() {
    this.dprCap = 1.5; this.fq = [];
    this.A = art(); if (!this.A.done) this.A.subs.add(this);
    const seed = this.post.seed || 1;
    this.rr = mulberry32((seed ^ 0x7e44a) >>> 0);
    this.facades = [1, 2, 3, 4].map(fallbackTex); this.texOn = false;
    this.layers = LAYERS.map((o, n) => {
      const L = new Layer({ ...o, seed: (seed * 7 + n * 977 + 13) >>> 0, haze: [58, 66, 72], hazeK: 0, tex: () => this.facades, fx: (...a) => this.fx(n, ...a) });
      L.n = n; L.top = o.base - o.gh * o.cs; L.vw = Math.ceil(W / o.cs) + 2; L.vw2 = (L.vw >> 1) + 1; L.gh2 = o.gh >> 1;
      L.cv = mk(L.vw, o.gh); L.cx = L.cv.getContext('2d'); L.img = L.cx.createImageData(L.vw, o.gh); L.px = new Uint32Array(L.img.data.buffer);
      L.gv = mk(L.vw2, L.gh2); L.gx = L.gv.getContext('2d'); L.gimg = L.gx.createImageData(L.vw2, L.gh2); L.gpx = new Uint32Array(L.gimg.data.buffer);
      L.ar = new Uint16Array(L.vw2 * L.gh2); L.ag = new Uint16Array(L.vw2 * L.gh2); L.ab = new Uint16Array(L.vw2 * L.gh2); L.xs = new Int32Array(L.vw);
      L.prog = 0; L.evT = 1; L.colT = 0.3;
      return L;
    });
    this.near = this.layers[2];
    this.phase = 0; this.cycles = 0;
    this.cam = this.rr() * this.near.wl * this.near.cs;
    this.bombs = []; this.beams = []; this.frogs = []; this.drones = []; this.brushes = []; this.parts = []; this.rings = []; this.glows = []; this.rain = []; this.bolts = [];
    this.abi = Math.floor(this.rr() * 3); this.abT = this.R(3, 6); this.cool = 0; this.aiT = 1.2; this.cele = 0; this.shake = 0; this.flash = 0; this.lit = 0; this.boltT = 3;
    this.progT = 0; this.prog = 0; this.simAcc = 0; this.passT = 0; this.boost = 0; this.lightK = 1; this.tints = new Map();
  }
  R(a = 0, b = 1) { return a + this.rr() * (b - a); }
  hud() { return ''; }
  green() { return this.phase ? 1 - this.prog : this.prog; } // how far the near strip has gone green

  // ---------------------------------------------------------------- particles, in each strip's own pixels
  fx(n, kind, L, i, col, dx = 0, dy = 0) {
    const x = (i % L.wl) * L.cs + L.cs / 2, y = Math.floor(i / L.wl) * L.cs + L.cs / 2, c = [cR(col), cG(col), cB(col)];
    if (kind === 'eject') { const a = Math.atan2(dy - 2, dx), v = this.R(50, 140) * (L.cs / 4); this.part(n, x, y, Math.cos(a) * v, Math.sin(a) * v, P_EJ, c, 3); }
    else if (kind === 'dust') { if (this.rr() < 0.5) this.part(n, x, y, this.R(-8, 8), -this.R(4, 18), P_DUST, c, this.R(0.5, 1.1)); }
    else if (kind === 'cut') this.part(n, x, y, this.R(-30, 30), -this.R(0, 40), P_LEAF, c, this.R(0.6, 1.2));
    else if (kind === 'lay' && this.rr() < (n === 2 ? 0.5 : 0.15)) this.part(n, x, y, this.R(-40, 40), -this.R(10, 60), P_SPARK, this.rr() < 0.5 ? [255, 210, 140] : [140, 210, 255], this.R(0.2, 0.5));
  }
  part(n, x, y, vx, vy, k, c, m = 1) { if (this.parts.length < 1600) this.parts.push({ n, x, y, vx, vy, k, c, l: 0, m }); }
  ring(x, y, c, r) { this.rings.push({ x, y, c, r, l: 0 }); }
  sxL(L, x) { const span = L.wl * L.cs; let d = (((x - this.cam * L.pf) % span) + span) % span; if (d > span - 100) d -= span; return d; }

  // ---------------------------------------------------------------- what a tap sends
  down(x, y) { this.fire(x, y); }
  switchAb() { let k; do k = Math.floor(this.rr() * 3); while (k === this.abi); this.abi = k; this.abT = this.R(2.5, 6.5); }
  fire(sx, sy) {
    if (this.cele > 0 || this.cool > 0) return;
    this.cool = 0.22;
    const N = this.near, x = this.wrapN(this.cam + sx), y = Math.max(0, Math.min(N.gh * N.cs - 4, sy - N.top));
    this[(this.phase ? BUILD : GREEN)[this.abi]](x, y);
    if (this.rr() < 0.15) this.switchAb();
  }
  wrapN(x) { const s = this.near.wl * this.near.cs; return ((x % s) + s) % s; }
  cellOf(x, y) { const N = this.near; return [N.wx(Math.floor(x / N.cs)), Math.floor(y / N.cs)]; }
  sendBomb(x, y) { if (this.bombs.length < 6) this.bombs.push({ x0: this.wrapN(x + this.R(-50, 50)), y0: -this.near.top - 16, tx: x, ty: y, x, y: -this.near.top - 16, t: 0, dur: this.R(0.45, 0.6), fall: false, vy: 0 }); }
  sendLaser(x) { if (this.beams.length < 3) this.beams.push({ x0: x, x, dir: this.rr() < 0.5 ? -1 : 1, t: 0, life: 1.5, sweep: this.R(30, 54), y: 0 }); }
  sendFrogs(x, y) {
    const n = 6 + Math.floor(this.R(0, 6));
    for (let k = 0; k < n && this.frogs.length < 36; k++) this.frogs.push({ x, y: y - 4, vx: this.R(-100, 100), vy: -this.R(120, 260), on: false, wait: 0, life: this.R(7, 11), dir: this.rr() < 0.5 ? -1 : 1, s: this.R(1.4, 2.1), eyes: this.rr() < 0.3 ? 3 : 2, hue: k % 3, croak: 0 });
    this.ring(x, y, CORE[1], 16);
  }
  nearestLot(x, need) {
    const N = this.near, cx = N.wx(Math.floor(x / N.cs));
    let best = null, bd = 1e9;
    for (const L of N.lots) { if (!need(L)) continue; const m = L.x0 + L.w / 2, d = Math.min(Math.abs(cx - m), N.wl - Math.abs(cx - m)); if (d < bd) { bd = d; best = L; } }
    return best;
  }
  sendGirder(x) { const L = this.nearestLot(x, (q) => !q.built || q.fin < q.total); if (L) { L.scaf = Math.max(L.scaf, this.R(6, 9)); L.scafH ||= 0; this.ring((L.x0 + L.w / 2) * this.near.cs, this.near.G * this.near.cs, [255, 180, 80], 18); } }
  sendPaint(x, y) { if (this.brushes.length < 3) this.brushes.push({ x0: x, y0: Math.max(10, Math.min(this.near.G * this.near.cs - 20, y)), t: 0, dur: 1.3, amp: this.R(36, 60), c: NEON[Math.floor(this.rr() * 4)], hx: x, hy: y }); }
  sendDrones(x, y) {
    for (let k = 0, n = 5 + Math.floor(this.R(0, 4)); k < n && this.drones.length < 28; k++)
      this.drones.push({ x: this.wrapN(x + this.R(-90, 90)), y: -this.near.top - this.R(10, 40), vx: 0, vy: 0, hx: x, hy: y, lot: null, wt: 0, life: this.R(9, 12), ph: this.R(0, TAU) });
  }

  // ---------------------------------------------------------------- the autopilot: aim where most is left to do
  autopilot(dt) {
    this.aiT -= dt;
    if (this.aiT > 0 || this.cele > 0) return;
    this.aiT = this.R(0.7, 1.4);
    const N = this.near, c0 = Math.floor(this.cam / N.cs);
    if (!this.phase) {
      let best = -1, bk = 0, by = 0;
      for (let k = 6; k < N.vw - 6; k += 2) {
        const x = N.wx(c0 + k); let n = 0, top = -1;
        for (let y = 0; y < N.G; y++) if (CITYM[N.t[y * N.wl + x]]) { n++; if (top < 0) top = y; }
        const v = n + this.rr() * 8;
        if (n > 0 && v > best) { best = v; bk = k; by = top; }
      }
      if (best >= 0) this.fire(bk * N.cs - (this.cam - c0 * N.cs) + 2, N.top + by * N.cs + 2);
    } else {
      const L = this.nearestLot(this.cam + W / 2 + this.R(-120, 120), (q) => !q.built || q.fin < q.total);
      if (L) { const sx = this.sxL(N, (L.x0 + L.w / 2) * N.cs); if (sx > 10 && sx < W - 10) this.fire(sx, N.top + Math.max(L.cy, L.minTop) * N.cs + 6); }
    }
  }

  // ---------------------------------------------------------------- the step
  step(dt) {
    const N = this.near;
    this.cam += SPEED * dt; if (this.cam > 1e7) this.cam -= N.wl * N.cs * 1000;
    this.cool -= dt; this.shake = Math.max(0, this.shake - dt); this.flash = Math.max(0, this.flash - dt * 2); this.lit = Math.max(0, this.lit - dt * 5);
    if ((this.abT -= dt) <= 0) this.switchAb();
    if (!this.phase) { this.stepBombs(dt); this.stepBeams(dt); for (const f of this.frogs) this.stepFrog(f, dt); this.frogs = this.frogs.filter((f) => !f.done); }
    else { this.stepBrushes(dt); for (const d of this.drones) this.stepDrone(d, dt); this.drones = this.drones.filter((d) => !d.done); }
    this.stepParts(dt);
    for (const r of this.rings) r.l += dt; this.rings = this.rings.filter((r) => r.l < 0.5);
    for (const q of this.glows) q.l += dt; this.glows = this.glows.filter((q) => q.l < 0.6);
    for (const b of this.bolts) b.l += dt; this.bolts = this.bolts.filter((b) => b.l < 0.22);
    // the simulation at 60 a second
    this.simAcc += dt;
    while (this.simAcc >= 1 / 60) { this.simAcc -= 1 / 60; this.simTick(1 / 60); }
    // lightning, every few seconds; while it greens it strikes the far strips (and now and then the near)
    if ((this.boltT -= dt) <= 0) { this.boltT = this.R(2.5, 7); this.strike(this.phase ? -1 : this.rr() < 0.15 ? 2 : this.rr() < 0.5 ? 0 : 1); }
    if ((this.progT -= dt) <= 0) { this.progT = 0.5; this.measure(); }
    if (this.cele > 0 && (this.cele -= dt) <= 0) { this.cele = 0; this.nextPhase(); }
    this.score = this.cycles * 2 + this.phase;
  }
  simTick(dt) {
    const green = !this.phase, pr = this.prog, N = this.near;
    for (const L of this.layers) {
      L.step();
      if (green) {
        L.grow(L.n === 2 ? 0.34 : 0.28);
        L.creep(L.n === 2 ? 5 : 4, 6 + pr * 12);
        L.decay(L.n === 0 ? 3 : 2, true, 0);
        if (this.rr() < (L.n === 2 ? 0.012 : 0.008)) L.sow(Math.floor(this.rr() * L.wl), 0); // spore rain
      } else L.decay(L.n === 0 ? 3 : 2, false, this.cele > 0 ? 0.3 : 0.012);
      if ((L.colT -= dt) <= 0 && L.dirty) { L.colT = L.n === 2 ? 0.25 : 0.6; const c0 = Math.floor((this.cam * L.pf) / L.cs) - 30; L.collapse(c0, L.vw + 60); }
    }
    this.direct(dt);
    if (green && pr >= 0.85 && this.cele <= 0) this.rot(N, 8 + Math.floor((pr - 0.85) * 120));
    if (!green && this.cele <= 0) this.passive(dt);
  }
  // the far strips keep pace with the near one by themselves
  direct(dt) {
    const target = this.prog;
    for (const L of this.layers) {
      if (L.n === 2) continue;
      const lag = target - L.prog;
      if (!this.phase) {
        if ((L.evT -= dt) <= 0) { L.evT = 1 / (0.2 + Math.max(0, lag) * 5); if (lag > -0.05) this.strike(L.n, true); }
        if (lag > 0.1) this.rot(L, Math.floor(lag * 20));
      } else if (lag > 0) {
        const k = Math.ceil(lag * 12);
        for (const q of L.lots) { if (!q.built) { L.lay(q, k); break; } }
        for (const q of L.lots) { if (q.fin < q.total && q.placed > q.fin) { L.finishLot(q, k); break; } }
      }
    }
  }
  // the end of the city: the last of it rots fast, top down
  rot(L, n) {
    for (let k = 0; k < n; k++) {
      const x = Math.floor(this.rr() * L.wl);
      for (let y = 0; y < L.G; y++) { const i = y * L.wl + x; if (CITYM[L.t[i]]) { L.hit(i, 120); if (this.rr() < 0.3 && y > 0) L.mossAt(i - L.wl); break; } }
    }
  }
  // the builders on their own: slowly everywhere, fast where there is scaffolding, very fast near the end
  passive(dt) {
    const N = this.near, fast = this.prog >= 0.85;
    for (const L of N.lots) {
      if (L.scaf > 0) { L.scaf -= dt; L.scafH = Math.min(1, (L.scafH || 0) + dt * 0.8); N.lay(L, 2); N.finishLot(L, 1); }
      else if (L.scafH > 0) L.scafH = Math.max(0, L.scafH - dt * 0.8);
      if (fast) { N.lay(L, 2); N.finishLot(L, 2); }
    }
    if ((this.passT -= dt) <= 0) { this.passT = 0.4; const L = N.lots[Math.floor(this.rr() * N.lots.length)]; N.lay(L, 2); N.finishLot(L, 1); }
  }
  // lightning: a bolt from the clouds to a strip; while it greens it cracks the city there and seeds it
  strike(n, quiet = false) {
    const L = n >= 0 ? this.layers[n] : this.layers[Math.floor(this.rr() * 2)], vis = this.rr() < 0.6 || !quiet;
    const span = L.wl * L.cs, x = vis ? this.cam * L.pf + this.R(20, W - 20) : this.R(0, span), cx = L.wx(Math.floor(x / L.cs));
    let y = 0; while (y < L.G && L.t[y * L.wl + cx] === AIR) y++;
    if (!this.phase && n >= 0) {
      L.blast(cx, y, Math.round(this.R(3, 5)), 255, 0.4);
      for (let k = 0; k < 4 + L.n * 2; k++) L.sow(cx + Math.round(this.R(-6, 6)), Math.max(0, y - 2 - Math.floor(this.R(0, 6))));
      for (let k = 0; k < 10; k++) L.mossAt(Math.max(0, Math.min(L.G - 1, y - 1 + Math.round(this.R(-2, 2)))) * L.wl + L.wx(cx + Math.round(this.R(-5, 5))));
    }
    const sx = this.sxL(L, cx * L.cs);
    if (sx > -20 && sx < W + 20) { this.bolts.push({ x: sx, y: L.top + y * L.cs, l: 0, sd: Math.floor(this.R(0, 1e5)) }); this.lit = 1; if (n === 2) this.shake = Math.max(this.shake, 0.2); }
  }
  measure() {
    for (const L of this.layers) L.prog = this.phase ? L.buildProgress() : 1 - L.cityMass() / Math.max(1, L.mass0);
    this.prog = this.near.prog;
    if (this.cele > 0) return;
    if (!this.phase && this.near.cityMass() === 0) this.finishGreen();
    else if (this.phase && this.near.buildProgress() >= 1) this.finishBuild();
  }
  // the near city is gone: the far ones go too, and the forest gets a last spore rain
  finishGreen() {
    this.cele = 3.2; this.flash = 0.6;
    for (const L of this.layers) {
      if (L.n !== 2) for (let i = 0; i < L.N; i++) if (CITYM[L.t[i]]) L.hit(i, 255);
      L.dirty = true;
      for (let k = 0; k < 30 + L.n * 10; k++) L.sow(Math.floor(this.rr() * L.wl), Math.floor(this.R(0, 10)));
    }
    for (let k = 0; k < 110; k++) this.part(2, this.cam + this.R(0, W), this.R(0, 300), this.R(-10, 10), -this.R(10, 40), P_FLY, CORE[k % 3], this.R(2, 4));
  }
  // the near city is built: the far ones are finished too, the last of the jungle withers, the soil is carted off
  finishBuild() {
    this.cele = 3.2; this.boost = 1.6;
    for (const L of this.layers) {
      for (const q of L.lots) { let g = 0; while (!q.built && g++ < 500) L.lay(q, 200); L.finishLot(q, 1e5); }
      for (let i = 0; i < L.G * L.wl; i++) { const v = L.t[i]; if (PLANT[v] || v === SEED) { L.t[i] = LITTER; L.wake(i); } else if (v === SOIL) { L.fx('dust', L, i, L.c[i]); L.clear(i); } }
      L.tips.length = 0; L.mossF.length = 0; L.dirty = true;
    }
    for (let n = 0; n < 4; n++) { const x = this.cam + this.R(40, W - 40), y = this.R(40, 200) - this.near.top; for (let k = 0; k < 40; k++) { const a = this.R(0, TAU), v = this.R(40, 140); this.part(2, x, y, Math.cos(a) * v, Math.sin(a) * v, P_SPARK, NEON[n % 4], this.R(0.8, 1.6)); } }
  }
  nextPhase() {
    for (const f of this.frogs) for (let k = 0; k < 6; k++) this.part(2, f.x, f.y - 3, this.R(-40, 40), -this.R(20, 70), P_SPORE, CORE[k % 3], this.R(0.4, 0.9));
    for (const d of this.drones) d.life = Math.min(d.life, 0);
    this.frogs.length = 0; this.bombs.length = 0; this.beams.length = 0; this.brushes.length = 0;
    this.phase ^= 1;
    if (this.phase) for (const L of this.layers) { L.unbuild(); L.tips.length = 0; L.mossF.length = 0; L.prog = 0; }
    else {
      this.cycles++;
      for (const L of this.layers) { for (let i = 0; i < L.G * L.wl; i++) if (L.t[i] === LITTER || L.t[i] === SAND || L.t[i] === COMPOST) L.clear(i); L.mass0 = L.cityMass(); L.prog = 0; }
    }
    this.prog = 0; this.switchAb();
  }

  // ---------------------------------------------------------------- the tools at work
  stepBombs(dt) {
    const N = this.near, span = N.wl * N.cs;
    for (const b of this.bombs) {
      if (!b.fall) { b.t += dt; const u = Math.min(1, b.t / b.dur); b.x = this.wrapN(b.x0 + (((b.tx - b.x0 + span * 1.5) % span) - span / 2) * u); b.y = b.y0 + (b.ty - b.y0) * u - Math.sin(u * Math.PI) * 30; if (u >= 1) { b.fall = true; b.vy = 220; } }
      else { b.vy += 700 * dt; b.y += b.vy * dt; }
      if (this.rr() < 0.7) this.part(2, b.x, b.y, this.R(-15, 15), this.R(-20, 5), P_SPORE, CORE[Math.floor(this.rr() * 3)], this.R(0.3, 0.7));
      const [cx, cy] = this.cellOf(b.x, b.y);
      if (cy >= N.G || (cy >= 0 && N.t[cy * N.wl + cx] !== AIR)) this.blastNear(b, cx, Math.min(cy, N.G - 1));
    }
    this.bombs = this.bombs.filter((b) => !b.done);
  }
  // a spore bomb bursts: the crater thrown out, seeds flung round, moss on every surface near
  blastNear(b, cx, cy) {
    const N = this.near; b.done = true;
    N.blast(cx, cy, Math.round(this.R(4, 6)), 255, 0.55);
    for (let k = 0; k < 10; k++) { const a = -Math.PI * this.R(0.1, 0.9), v = this.R(60, 170); this.part(2, b.x, cy * N.cs, Math.cos(a) * v, Math.sin(a) * v, P_SEED, [200, 255, 120], 4); }
    for (let k = 0; k < 40; k++) N.mossAt(Math.max(0, Math.min(N.G - 1, cy + Math.round(this.R(-7, 7)))) * N.wl + N.wx(cx + Math.round(this.R(-8, 8))));
    for (let k = 0; k < 30; k++) { const a = -Math.PI * this.R(0.05, 0.95), v = this.R(30, 150); this.part(2, b.x, cy * N.cs, Math.cos(a) * v, Math.sin(a) * v, P_SPORE, CORE[k % 3], this.R(0.6, 1.4)); }
    this.ring(b.x, cy * N.cs, CORE[0], 26); this.ring(b.x, cy * N.cs, [255, 200, 120], 40); this.glows.push({ x: b.x, y: cy * N.cs, l: 0 });
    this.shake = Math.max(this.shake, 0.25); N.colT = Math.min(N.colT, 0.08);
  }
  // a moss laser: a beam from the sky drilling down through whatever city is under it, mossing the walls
  stepBeams(dt) {
    const N = this.near;
    for (const b of this.beams) {
      b.t += dt; const u = b.t / b.life;
      b.x = this.wrapN(b.x0 + b.dir * b.sweep * (u - 0.5));
      const c = N.wx(Math.floor(b.x / N.cs)); let deep = 0;
      for (let dc = -1; dc <= 1; dc++) {
        const x = N.wx(c + dc);
        for (let y = 0; y < N.G; y++) {
          const i = y * N.wl + x;
          if (CITYM[N.t[i]]) { if (N.hit(i, 60)) { if (this.rr() < 0.3) N.mossAt(y * N.wl + N.wx(x + (this.rr() < 0.5 ? -1 : 1))); if (this.rr() < 0.04) N.sow(x, y - 1); } deep = Math.max(deep, y); break; }
          if (y === N.G - 1) deep = Math.max(deep, y);
        }
      }
      b.y = deep * N.cs;
      if (this.rr() < 0.8) this.part(2, b.x + this.R(-4, 4), b.y, this.R(-40, 40), -this.R(20, 80), this.rr() < 0.6 ? P_SPORE : P_EJ, this.rr() < 0.6 ? CORE[0] : [90, 96, 100], this.R(0.4, 0.9));
      if (u >= 1) b.done = true;
    }
    this.beams = this.beams.filter((b) => !b.done);
  }
  stepFrog(f, dt) {
    const N = this.near;
    f.life -= dt; f.croak = Math.max(0, f.croak - dt);
    if (f.life <= 0) { f.done = true; for (let k = 0; k < 8; k++) this.part(2, f.x, f.y - 3, this.R(-50, 50), -this.R(20, 80), P_SPORE, CORE[k % 3], this.R(0.5, 1)); return; }
    const solid = (cx, cy) => cy >= N.G || (cy >= 0 && N.t[cy * N.wl + N.wx(cx)] !== AIR);
    if (!f.on) {
      f.vy += 520 * dt; f.x = this.wrapN(f.x + f.vx * dt); f.y += f.vy * dt;
      if (f.y < -N.top) f.vy = Math.max(f.vy, 0);
      const [cx, cy] = this.cellOf(f.x, f.y);
      if (f.vy > 0 && solid(cx, cy)) {
        let y = Math.min(cy, N.G), climb = 0;
        while (y > 0 && solid(cx, y - 1) && climb < 4) { y--; climb++; }
        if (climb >= 4) { f.vx = -f.vx * 0.6; f.dir = -f.dir; f.x = this.wrapN(f.x - Math.sign(f.vx || 1) * 3); return; }
        f.y = y * N.cs; f.on = true; f.vx = 0; f.wait = this.R(0.2, 0.6); f.croak = 0.35;
        // it lands: eats into the roof under it, leaves moss, sometimes an egg that sprouts
        for (let dx = -1; dx <= 1; dx++) for (let dy = 0; dy <= 1; dy++) if (y + dy < N.G) N.hit((y + dy) * N.wl + N.wx(cx + dx), 110);
        for (let k = 0; k < 4; k++) N.mossAt(Math.max(0, y - 1) * N.wl + N.wx(cx + Math.round(this.R(-3, 3))));
        if (this.rr() < 0.3) N.sow(cx, y - 1);
        for (let k = 0; k < 3; k++) this.part(2, f.x, f.y - 2, this.R(-40, 40), -this.R(30, 90), P_SPORE, CORE[k % 3], this.R(0.4, 1));
      }
    } else {
      f.wait -= dt;
      const [cx, cy] = this.cellOf(f.x, f.y + 1);
      if (!solid(cx, cy)) { f.on = false; f.vy = 0; }
      else if (f.wait <= 0) { if (this.rr() < 0.25) f.dir = -f.dir; f.vx = f.dir * this.R(50, 120); f.vy = -this.R(150, 250); f.on = false; }
    }
  }
  // greeble paint: a spray head zigzagging; the jungle under it is cut, raw concrete gets its facade
  stepBrushes(dt) {
    const N = this.near;
    for (const b of this.brushes) {
      b.t += dt; const u = Math.min(1, b.t / b.dur);
      b.hx = this.wrapN(b.x0 + b.amp * Math.sin(u * TAU * 2)); b.hy = b.y0 - 16 + u * 32;
      const [cx, cy] = this.cellOf(b.hx, b.hy);
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        if (dx * dx + dy * dy > 18) continue;
        const y = cy + dy; if (y < 0 || y >= N.G) continue;
        const i = y * N.wl + N.wx(cx + dx);
        if (!N.finish(i)) { const v = N.t[i]; if (PLANT[v] || v === SEED || (v >= SAND && v <= COMPOST)) N.clearFor(i); }
      }
      for (let k = 0; k < 3; k++) this.part(2, b.hx + this.R(-4, 4), b.hy - 10, this.R(-30, 30), this.R(20, 90), P_PAINT, this.rr() < 0.6 ? b.c : NEON[Math.floor(this.rr() * 4)], this.R(0.3, 0.6));
      if (u >= 1) b.done = true;
    }
    this.brushes = this.brushes.filter((b) => !b.done);
  }
  // a construction drone: to the lot with work nearest its call, lay a block of the next course, again
  stepDrone(d, dt) {
    const N = this.near, span = N.wl * N.cs;
    d.life -= dt; d.ph += dt * 30;
    if (d.life <= 0) { d.vy -= 300 * dt; d.y += d.vy * dt; if (d.y < -N.top - 40) d.done = true; return; }
    if (!d.lot || (d.lot.built && d.lot.fin >= d.lot.total)) { d.lot = this.nearestLot(d.hx, (q) => !q.built || q.fin < q.total); d.wt = 0; }
    let tx = d.hx, ty = d.hy - 40;
    if (d.lot) { const L = d.lot, row = L.built ? Math.max(L.minTop, L.cy) + 2 : L.cy; tx = (L.x0 + (L.built ? L.w / 2 : Math.min(L.cx, L.w - 1))) * N.cs + 2; ty = row * N.cs - 10; }
    const dx = ((tx - d.x + span * 1.5) % span) - span / 2, dy = ty - d.y, dist = Math.hypot(dx, dy), sp = Math.min(160, dist * 3 + 10);
    d.vx += ((dx / (dist || 1)) * sp - d.vx) * Math.min(1, 5 * dt); d.vy += ((dy / (dist || 1)) * sp - d.vy) * Math.min(1, 5 * dt);
    d.x = this.wrapN(d.x + d.vx * dt); d.y += d.vy * dt;
    if (d.lot && dist < 8) {
      d.wt += dt;
      if (this.rr() < 0.6) this.part(2, tx, ty + 10, this.R(-50, 50), -this.R(10, 70), P_SPARK, this.rr() < 0.5 ? [255, 230, 160] : [120, 200, 255], this.R(0.2, 0.5));
      if (d.wt > 0.28) { d.wt = 0; if (!d.lot.built) N.lay(d.lot, 3); else N.finishLot(d.lot, 4); }
    }
  }
  stepParts(dt) {
    for (const p of this.parts) {
      p.l += dt;
      const g = p.k === P_EJ || p.k === P_SEED ? 420 : p.k === P_SPARK ? 300 : p.k === P_PAINT ? 160 : p.k === P_DUST ? -15 : p.k === P_FLY ? 0 : p.k === P_LEAF ? 60 : 25;
      if (p.k === P_FLY) { p.vx += Math.sin(p.l * 3 + p.c[0]) * 30 * dt; p.vy += Math.cos(p.l * 2.3 + p.c[1]) * 30 * dt; }
      if (p.k === P_LEAF) p.vx += Math.sin(p.l * 5 + p.c[1]) * 40 * dt;
      p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if ((p.k === P_EJ || p.k === P_SEED) && p.vy > 0) { // a flying grain or seed lands, and settles into its strip
        const L = this.layers[p.n], cx = L.wx(Math.floor(p.x / L.cs)), cy = Math.floor(p.y / L.cs);
        if (cy >= 0 && (cy >= L.G || L.t[cy * L.wl + cx] !== AIR)) {
          let y = Math.min(cy, L.G) - 1; while (y > 0 && L.t[y * L.wl + cx] !== AIR) y--;
          if (y >= 0) { const i = y * L.wl + cx; if (L.t[i] === AIR) { if (p.k === P_SEED) L.sow(cx, y); else L.set(i, SAND, pk(p.c[0], p.c[1], p.c[2])); } }
          p.l = p.m;
        }
      }
    }
    this.parts = this.parts.filter((p) => p.l < p.m && p.y < 500);
  }

  // ---------------------------------------------------------------- drawing
  pace() {
    const now = performance.now(), q = this.fq;
    if (this.lastDraw) q.push(now - this.lastDraw);
    this.lastDraw = now;
    if (q.length < 90) return;
    q.sort((a, b) => a - b);
    const med = q[q.length >> 1]; q.length = 0;
    if (med > 24 && med < 200 && this.dprCap > 1) { this.dprCap = this.dprCap > 1.3 ? 1.25 : 1; this.resize(); }
  }
  tint(c, col, x, y, r) {
    const key = (col[0] | 0) * 65536 + (col[1] | 0) * 256 + (col[2] | 0);
    let s = this.tints.get(key);
    if (!s) { s = mk(64, 64); const x2 = s.getContext('2d'); x2.drawImage(this.A.glow, 0, 0); x2.globalCompositeOperation = 'source-in'; x2.fillStyle = rgba(col); x2.fillRect(0, 0, 64, 64); this.tints.set(key, s); }
    c.drawImage(s, x - r, y - r, r * 2, r * 2);
  }
  // one strip into its pixels: fogged with distance; lit windows, blooms, seeds and shards glow
  // (the far strips move slowly: they are redrawn when they scroll a column, or every few frames)
  renderLayer(L, fog, t) {
    const cam = this.cam * L.pf, c0 = Math.floor(cam / L.cs), xs = L.xs, px = L.px, ar = L.ar, ag = L.ag, ab = L.ab, W2 = L.vw2;
    if (L.n < 2 && c0 === L.lastC0 && ++L.skip < (L.n === 0 ? 4 : 2)) return c0 * L.cs - cam;
    L.lastC0 = c0; L.skip = 0;
    for (let k = 0; k < L.vw; k++) xs[k] = L.wx(c0 + k);
    ar.fill(0); ag.fill(0); ab.fill(0);
    const fk = L.fog, fr = fog[0] * fk, fgc = fog[1] * fk, fb = fog[2] * fk, ik = 1 - fk, blink = Math.sin(t * 3) > 0.6 ? 1 : 0.15, pulse = 0.75 + 0.25 * Math.sin(t * 2.6), lk = this.lightK * (1 + this.boost);
    const T = L.t, C = L.c, G = L.gl, AX = L.ax;
    for (let y = 0; y < L.gh; y++) {
      const row = y * L.wl, prow = y * L.vw, grow = (y >> 1) * W2;
      for (let k = 0; k < L.vw; k++) {
        const i = row + xs[k], v = T[i];
        if (!v) { px[prow + k] = 0; continue; }
        let c = C[i], g = G[i];
        if (g) {
          if (v === GLASS) g *= AX[i] === 3 ? (h2(i, (t * 9) | 0) < 0.4 ? 0.1 : 1) : lk;
          else if (v === STEEL) g *= blink;
          else if (v === BLOOM || v === SEED) g *= pulse;
          else if (v === SHARD) g *= h2(i, (t * 4) | 0) < 0.15 ? 1 : 0;
        }
        if (fk) c = pk(cR(c) * ik + fr, cG(c) * ik + fgc, cB(c) * ik + fb);
        px[prow + k] = c;
        if (g > 8) { const gi = grow + (k >> 1), q = g / 255; ar[gi] += cR(c) * q; ag[gi] += cG(c) * q; ab[gi] += cB(c) * q; }
      }
    }
    const gpx = L.gpx;
    for (let i = 0; i < gpx.length; i++) { const r = ar[i] >> 1, g = ag[i] >> 1, b = ab[i] >> 1; gpx[i] = r | g | b ? pk(r, g, b) : 0; }
    L.cx.putImageData(L.img, 0, 0); L.gx.putImageData(L.gimg, 0, 0);
    return c0 * L.cs - cam;
  }
  draw(c) {
    if (this.running && !document.hidden) this.pace(); else this.lastDraw = 0;
    const A = this.A, t = this.t;
    A.pump(4);
    if (A.sandDone && !this.texOn) { this.texOn = true; this.facades = A.sandTex; for (const L of this.layers) L.repaint(); }
    this.flk = (this.flk ?? 9) - 1 / 60;
    if (this.flk <= 0) { this.flkN = 1 + Math.floor(this.R(0, 3)); this.flk = this.R(8, 16); this.flkT = 0; }
    if (this.flkN > 0) { this.flkT += 1 / 60; this.lightK = Math.floor(this.flkT / 0.07) % 2 === 0 ? 0.15 : 1; if (this.flkT > this.flkN * 0.14) { this.flkN = 0; this.lightK = 1; } }
    this.boost = Math.max(0, this.boost - 1 / 90);
    const g = this.green(), fog = mix3(FOG[0], FOG[1], g);
    c.imageSmoothingEnabled = false;
    this.storm(c, g, t);
    const sh = this.shake > 0 ? (this.rr() - 0.5) * 6 * this.shake : 0;
    for (const L of this.layers) {
      const ox = Math.round(this.renderLayer(L, fog, t) + (L.n === 2 ? sh : 0));
      c.drawImage(L.cv, ox, L.top, L.vw * L.cs, L.gh * L.cs);
      if (L.n > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.imageSmoothingEnabled = true; c.globalAlpha = L.n === 2 ? 0.85 : 0.6; c.drawImage(L.gv, ox, L.top, L.vw2 * 2 * L.cs, L.gh2 * 2 * L.cs); c.restore(); }
      this.drawParts(c, L, t, false);
      if (L.n === 1) this.haze(c, fog);
    }
    this.drawNear(c, t);
    this.drawParts(c, this.near, t, true);
    this.drawRain(c, g);
    const ws = [1 - g, g], ga = GRADE[0][3] * ws[0] + GRADE[1][3] * ws[1], gc = [0, 1, 2].map((k) => (GRADE[0][k] * GRADE[0][3] * ws[0] + GRADE[1][k] * GRADE[1][3] * ws[1]) / ga);
    c.fillStyle = rgba(gc, ga); c.fillRect(0, 0, W, H);
    if (this.flash > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = this.phase ? `rgba(255,220,170,${this.flash * 0.3})` : `rgba(170,255,140,${this.flash * 0.3})`; c.fillRect(0, 0, W, H); c.restore(); }
    if (A.vigs) { this.vf = ((this.vf || 0) + 1) % 9; c.drawImage(A.vigs[(this.vf / 3) | 0], 0, 0); }
  }
  // the storm: a dark sky, three decks of cloud from noise drifting and churning, lightning
  storm(c, g, t) {
    const sk = [mix3(SKY[0][0], SKY[1][0], g), mix3(SKY[0][1], SKY[1][1], g)], gr = c.createLinearGradient(0, 0, 0, 330);
    gr.addColorStop(0, rgba(sk[0])); gr.addColorStop(1, rgba(sk[1])); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    const C = clouds();
    c.save(); c.imageSmoothingEnabled = true;
    const deck = (n, v) => { const off = t * (5 + n * 7) + this.cam * (0.04 + n * 0.05), w = 512, x0 = -(((off % w) + w) % w); for (let x = x0; x < W; x += w) c.drawImage(C[n][v], Math.round(x), -14 + n * 34, w, 192); };
    for (let n = 0; n < 3; n++) {
      const mixv = 0.5 + 0.5 * Math.sin(t * 0.13 + n * 2);
      for (let v = 0; v < 2; v++) { c.globalAlpha = (v ? mixv : 1 - mixv) * (0.75 + n * 0.08); deck(n, v); }
    }
    // lightning lights the clouds from inside
    if (this.lit > 0) {
      c.globalCompositeOperation = 'lighter';
      for (let n = 0; n < 3; n++) { c.globalAlpha = this.lit * 0.45; deck(n, 0); }
      c.globalAlpha = this.lit * 0.12; c.fillStyle = '#c8d8ff'; c.fillRect(0, 0, W, H);
    }
    c.restore();
    for (const b of this.bolts) {
      const k = 1 - b.l / 0.22; let x = b.x + h2(b.sd, 1) * 60 - 30, y = 30;
      c.save(); c.globalCompositeOperation = 'lighter';
      const pts = [[x, y]]; for (let s = 1; s <= 10; s++) { y = 30 + ((b.y - 30) * s) / 10; x += (h2(b.sd, s) - 0.5) * 22 + (b.x - x) * 0.25; pts.push([x, y]); }
      for (const [w, a, col] of [[5, 0.25, '#9fb8ff'], [2, 0.9, '#f4f8ff']]) { c.globalAlpha = k * a; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach(([px, py], j) => (j ? c.lineTo(px, py) : c.moveTo(px, py))); c.stroke(); }
      c.globalAlpha = k; this.tint(c, [200, 220, 255], b.x, b.y, 18);
      c.restore();
    }
  }
  haze(c, fog) { // a low mist between the middle strip and the near one
    const gr = c.createLinearGradient(0, 230, 0, 380); gr.addColorStop(0, rgba(fog, 0)); gr.addColorStop(1, rgba(fog, 0.55));
    c.fillStyle = gr; c.fillRect(0, 230, W, 150);
  }
  // the near strip's tools: scaffolding, lasers, spray heads, bombs, frogs, drones
  drawNear(c, t) {
    const N = this.near, oy = N.top;
    for (const L of N.lots) {
      if (!(L.scafH > 0)) continue;
      const x0 = this.sxL(N, L.x0 * N.cs) - 2, x1 = x0 + L.w * N.cs + 4, yb = oy + N.G * N.cs, yt = yb - (N.G - L.minTop) * N.cs * L.scafH;
      if (x1 < -10 || x0 > W + 10) continue;
      c.strokeStyle = '#d07a24'; c.lineWidth = 1.5; c.beginPath();
      c.moveTo(x0, yb); c.lineTo(x0, yt); c.moveTo(x1, yb); c.lineTo(x1, yt);
      for (let y = yb; y > yt; y -= 10) { c.moveTo(x0, y); c.lineTo(x1, Math.max(yt, y - 10)); c.moveTo(x0, y); c.lineTo(x1, y); }
      c.stroke();
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.sin(t * 12) > 0 ? 0.9 : 0.4; this.tint(c, [255, 180, 80], (x0 + x1) / 2, yt, 12); c.restore();
    }
    for (const b of this.beams) {
      const x = this.sxL(N, b.x), k = Math.min(1, b.t * 6, (b.life - b.t) * 6), yb = oy + b.y;
      if (x < -20 || x > W + 20) continue;
      c.save(); c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.35 * k; c.fillStyle = '#5aff7a'; c.fillRect(x - 7, 0, 14, yb);
      c.globalAlpha = 0.9 * k; c.fillStyle = '#d8ffd0'; c.fillRect(x - 1.5, 0, 3, yb);
      c.globalAlpha = k; this.tint(c, [150, 255, 120], x, yb, 20);
      c.restore();
    }
    for (const b of this.brushes) {
      const x = this.sxL(N, b.hx), y = oy + b.hy; if (x < -20 || x > W + 20) continue;
      c.fillStyle = '#2a2c30'; c.fillRect(x - 3, y - 17, 6, 7); c.fillStyle = rgba(b.c); c.fillRect(x - 3, y - 12, 6, 2);
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.25; c.fillStyle = rgba(b.c); c.beginPath(); c.moveTo(x - 1, y - 10); c.lineTo(x - 8, y + 5); c.lineTo(x + 8, y + 5); c.fill(); c.restore();
    }
    for (const b of this.bombs) { const x = this.sxL(N, b.x); if (x < -20 || x > W + 20) continue; c.save(); c.globalCompositeOperation = 'lighter'; this.tint(c, [255, 150, 60], x, oy + b.y, 9); this.tint(c, CORE[0], x, oy + b.y, 5); this.tint(c, [255, 255, 230], x, oy + b.y, 2.4); c.restore(); }
    for (const f of this.frogs) this.drawFrog(c, f, t);
    for (const d of this.drones) this.drawDrone(c, d, t);
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const q of this.glows) { const k = q.l / 0.6, x = this.sxL(N, q.x); c.globalAlpha = 1 - k; this.tint(c, [255, 220, 140], x, oy + q.y, 26 + k * 30); this.tint(c, CORE[0], x, oy + q.y, 12 + k * 40); }
    for (const r of this.rings) { const x = this.sxL(N, r.x), k = r.l / 0.5; c.globalAlpha = 1 - k; c.strokeStyle = rgba(r.c); c.lineWidth = 2; c.beginPath(); c.arc(x, oy + r.y, r.r * (0.3 + k), 0, TAU); c.stroke(); }
    c.restore(); c.globalAlpha = 1;
  }
  // the particles of strip L: grains, paint, dust and leaves as they are; spores, sparks and fireflies added
  drawParts(c, L, t, light) {
    if (!light) {
      for (const p of this.parts) {
        if (p.n !== L.n || !(p.k === P_EJ || p.k === P_PAINT || p.k === P_DUST || p.k === P_LEAF || p.k === P_SEED)) continue;
        const x = this.sxL(L, p.x); if (x < -4 || x > W + 4) continue;
        c.globalAlpha = p.k === P_DUST || p.k === P_LEAF ? Math.max(0, 1 - p.l / p.m) * (p.k === P_DUST ? 0.6 : 1) : 1;
        c.fillStyle = rgba(p.c); const s = L.cs * 0.6; c.fillRect(x - s / 2, L.top + p.y - s / 2, s, s);
      }
      c.globalAlpha = 1; return;
    }
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const p of this.parts) {
      if (!(p.k === P_SPORE || p.k === P_SPARK || p.k === P_FLY)) continue;
      const P = this.layers[p.n], x = this.sxL(P, p.x); if (x < -6 || x > W + 6) continue;
      const k = 1 - p.l / p.m; c.globalAlpha = p.k === P_FLY ? Math.min(1, k * 2) * (0.6 + 0.4 * Math.sin(t * 6 + p.c[0])) : k;
      c.fillStyle = rgba(p.c); c.fillRect(x - 1, P.top + p.y - 1, p.k === P_SPARK ? 1.6 : 2, p.k === P_SPARK ? 1.6 : 2);
      if (p.k === P_FLY) this.tint(c, p.c, x, P.top + p.y, 5);
    }
    c.restore(); c.globalAlpha = 1;
  }
  drawFrog(c, f, t) {
    const N = this.near, x = this.sxL(N, f.x); if (x < -14 || x > W + 14) return;
    const s = f.s, y = N.top + f.y, d = f.dir, body = ['#3f9a46', '#58b03a', '#2f8a6a'][f.hue], air = !f.on;
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.35; this.tint(c, [120, 255, 120], x, y - 3 * s, 9 * s); c.restore();
    c.save(); c.translate(x, y); c.scale(d, 1);
    c.fillStyle = '#245a2a';
    if (air) { c.fillRect(-6 * s, -2 * s, 4 * s, 1.4 * s); c.fillRect(-8 * s, -1 * s, 3 * s, 1.4 * s); } else { c.beginPath(); c.ellipse(-3.5 * s, -1.2 * s, 2.6 * s, 1.4 * s, 0, 0, TAU); c.fill(); }
    c.fillStyle = body; c.beginPath(); c.ellipse(0, -3 * s, 4.6 * s, 3 * s, air ? -0.3 : 0, 0, TAU); c.fill();
    c.fillStyle = '#1d4a22'; c.fillRect(-2 * s, -4.5 * s, 1.2 * s, 1.2 * s); c.fillRect(0.5 * s, -3.2 * s, 1 * s, 1 * s);
    if (f.croak > 0) { c.save(); c.globalCompositeOperation = 'lighter'; this.tint(c, [190, 255, 120], 3 * s, -1.5 * s, 4 + f.croak * 10); c.restore(); }
    c.fillStyle = '#c8f070'; c.beginPath(); c.ellipse(3 * s, -1.4 * s, 1.8 * s, 1.2 * s * (1 + (f.croak > 0 ? 0.6 : 0)), 0, 0, TAU); c.fill();
    for (let e = 0; e < f.eyes; e++) { const ex = (1.4 + e * 1.8) * s, ey = -5.6 * s - (e === 1 && f.eyes === 3 ? 1.2 * s : 0); c.fillStyle = '#f4e870'; c.beginPath(); c.arc(ex, ey, 1.3 * s, 0, TAU); c.fill(); c.fillStyle = '#0a0a06'; c.fillRect(ex - 0.3 * s, ey - 0.9 * s, 0.7 * s, 1.6 * s); }
    c.restore();
  }
  drawDrone(c, d, t) {
    const N = this.near, x = this.sxL(N, d.x), y = N.top + d.y; if (x < -14 || x > W + 14) return;
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.12; c.fillStyle = '#fff4d0'; c.beginPath(); c.moveTo(x - 2, y + 2); c.lineTo(x - 8, y + 18); c.lineTo(x + 8, y + 18); c.lineTo(x + 2, y + 2); c.fill(); c.restore();
    c.fillStyle = '#1c1e22'; c.fillRect(x - 6, y - 2, 12, 5); c.fillStyle = '#d8a020'; c.fillRect(x - 5, y, 10, 1.2);
    c.fillStyle = '#5a5e66'; c.fillRect(x - 3, y + 3, 6, 3); // the block it carries
    c.fillStyle = '#2c2f34'; c.fillRect(x - 11, y - 3.5, 22, 1.3);
    const sp = Math.abs(Math.sin(d.ph)) * 5 + 1;
    c.fillStyle = 'rgba(200,210,220,0.45)'; c.fillRect(x - 11 - sp / 2, y - 4.6, sp, 1); c.fillRect(x + 11 - sp / 2, y - 4.6, sp, 1);
    c.save(); c.globalCompositeOperation = 'lighter';
    if (Math.sin(t * 8 + d.ph) > 0) { this.tint(c, [255, 40, 40], x - 11, y - 3, 3); this.tint(c, [40, 255, 90], x + 11, y - 3, 3); }
    c.restore();
  }
  // rain slanting through the storm (it thins as the forest takes over)
  drawRain(c, g) {
    while (this.rain.length < 90) this.rain.push({ x: this.R(0, W + 60), y: this.R(-H, H), z: this.R(0.5, 1.4), ph: this.R(0, TAU) });
    c.save(); c.strokeStyle = '#a8b8c8'; c.lineWidth = 0.8;
    for (const p of this.rain) {
      p.x += (-90 - SPEED) * p.z / 60; p.y += 420 * p.z / 60;
      if (p.y > H + 10 || p.x < -20) { p.x = this.R(0, W + 60); p.y = -10; }
      if (h2(Math.floor(p.ph * 1000), 3) < g * 0.6) continue;
      c.globalAlpha = 0.22 * p.z; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - 3 * p.z, p.y + 12 * p.z); c.stroke();
    }
    c.restore();
  }
}
