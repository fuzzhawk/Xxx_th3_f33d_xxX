// Bladeview with the skylines of GREEBLEWORKS · Cityscape Foundry (cityscape.js, extracted from the tool page):
// for every open view the Foundry forges a city to match it (its mood from the view's, its architecture from
// the view's facade styles), and instead of greebleworks' flat sky with its far city the view stands inside
// the Foundry's sky and four layers of skyline, megastructures, far towers, the middle district and a street
// front, each on its own cylinder a little nearer than the last and following the camera a little less, so
// the distance moves in parallax as the camera dollies, cranes and drifts. The layers' lights glow on top,
// breathing, and flare with the lightning. Everything else is Bladeview as it is.
import * as THREE from '../../www/js/vendor/three.module.min.js';
import { BladeView } from '../../www/js/bladeview.js';
import * as A from '../../www/js/bladeview-art.js';
import { forgeCity, MOODS } from './cityscape.js';

// a mood the Foundry lacks, for Bladeview's commonest night: cold rain, blue-grey, sodium windows
MOODS['Cold Rain'] ||= { sky: ['#04060a', '#0c1520', '#1a2a38', '#40566a'], cloud: '#0a1018', cloudLit: '#3a4e62', fog: '#283644', ambient: '#222a32', light: ['#ffc070', '#ffd9a0', '#ffb050', '#cfe6ff'], cool: ['#9fd6ff', '#c8ecff'], neon: ['#ff2d6f', '#29f0ff', '#ffe600', '#c04dff'], sun: '#9ab8d8' };
// the view's sky mood (greebleworks' names) to the Foundry's
const MOOD = { voidnight: 'Violet Storm', eclipse: 'Violet Storm', magnetar: 'Violet Storm', coldrain: 'Cold Rain', monsoon: 'Cold Rain', bloodrise: 'Blood Moon', smog: 'Sodium Dusk', emberstorm: 'Sodium Dusk', toxicdusk: 'Acid Haze', acidmist: 'Acid Haze', ashfall: 'Ash Dawn', dustveil: 'Ash Dawn', nuclearwinter: 'Ash Dawn' };
// the view's facade styles to the Foundry's architecture, so the distance looks like the place
const STY = {
  slum: { sprawl: 1, stack: 0.4 }, market: { sprawl: 1, capsule: 0.4 }, kowloon: { sprawl: 0.8, stack: 1, capsule: 0.5 }, undercity: { sprawl: 0.8, indus: 0.4 },
  hab: { stack: 1, brutal: 0.4 }, residential: { stack: 0.6, capsule: 0.6, brutal: 0.4 }, brutalist: { brutal: 1, stack: 0.4 },
  megacorp: { corp: 1, para: 0.5, deco: 0.3 }, arcology: { para: 1, corp: 0.6 }, industrial: { indus: 1, brutal: 0.3 }, refinery: { indus: 1 }, reactor: { indus: 1 }, boiler: { indus: 1 }
};
// each layer: its cylinder's radius (the sky's is 500) and how much it lags the camera (parallax)
const RING = { mega: [482, 0.05], far: [458, 0.14], mid: [430, 0.3], near: [400, 0.5] };
const LW = 320, LH = 180; // the frame the Foundry draws for (the strip is 2.25 of these round)
const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export class CityView extends BladeView {
  // as Bladeview's own, with the Foundry's city in place of greebleworks' sky
  go(seed) {
    const v = this.plan(seed), { GW, MF, CF } = this.G;
    v.walls = v.styles.flatMap((s, k) => [A.facade(GW, s, v.pal, (seed + k * 7919) >>> 0), A.facade(GW, s, v.pal, (seed + k * 7919 + 31) >>> 0)]);
    v.plat = A.platform(GW, v.styles[0], v.pal, (seed ^ 0x51) >>> 0);
    v.skyJob = v.L.under ? null : this.cityJob(v);
    v.people = Array.from({ length: 8 }, (_, k) => A.citizen(MF, ((seed % 997) * 13 + k * 101) % 4000 + 1));
    v.aboms = Array.from({ length: v.abom }, (_, k) => A.abomination(CF, ((seed % 389) * 7 + k * 313) % 600 + 1));
    this.pending = v; this.state = this.view ? 'out' : 'load';
  }
  cityJob(v) {
    const styles = { sprawl: 0.15, brutal: 0.15, corp: 0.15, deco: 0.1, para: 0.1, stack: 0.15, capsule: 0.1, indus: 0.1 };
    for (const s of v.styles) for (const [k, w] of Object.entries(STY[s] || {})) styles[k] += w;
    const R = rng((v.seed ^ 0xc17e) >>> 0), mood = MOOD[v.mood] || 'Violet Storm';
    // each forge is its own job (and only the last few cities are kept: each is several megabytes)
    const job = A.want(`city|${v.seed}|${(this.cityN = (this.cityN || 0) + 1)}`, () => forgeCity({
      seed: `BV-${v.seed}`, mood, lw: LW, H: LH, S: 2, styles,
      ruin: v.L.kind === 'roof' ? 0.25 : 0.3 + R() * 0.45, signs: 0.55 + R() * 0.4, density: 0.9 + R() * 0.4, mega: 1 + Math.floor(R() * 3),
      fog: v.wk === 'fog' || v.wk === 'smog' ? 1.5 : 1, eye: 0.4 + R() * 0.15
    }));
    job.finish ||= (r) => { const c = r.sky; c.city = r; return c; };
    (this.cityJobs ||= []).push(job);
    while (this.cityJobs.length > 3) { const old = this.cityJobs.shift(); const c = old.out?.city; if (c) { for (const l of c.layers) for (const k of ['base', 'glow', 'dark']) l[k].width = 0; } if (old.out) old.out.width = 0; old.out = null; }
    return job;
  }
  build(v) {
    super.build(v);
    const gl = this.gl, city = v.skyJob?.out?.city;
    if (!gl || !gl.sky || !city) return;
    // the Foundry's sky twice round (mirrored back, as the cylinder is seen from inside)
    const st = gl.sky.material.map; st.repeat.set(-2, 1); st.needsUpdate = true;
    // the air takes the haze the Foundry baked into its layers (dimmed as Bladeview dims its sky's), so the
    // fogged near buildings fade into the same colour as the far city
    const [fr, fg, fb] = city.fog, lu = (fr * 0.3 + fg * 0.59 + fb * 0.11) / 255, kf = Math.min(0.5, 0.2 / Math.max(0.05, lu));
    gl.fogCol.setRGB((fr / 255) * kf, (fg / 255) * kf, (fb / 255) * kf); gl.scene.fog.color.copy(gl.fogCol); gl.scene.background.copy(gl.fogCol);
    gl.city = []; gl.cityBase = gl.sky.position.y; gl.cityAnchor = { x: gl.cam.x, y: gl.cam.y, z: gl.cam.z };
    const n = city.layers.length, ring = (id) => RING[id] || [440, 0.1], geo = (r) => new THREE.CylinderGeometry(r, r, (420 * r) / 500, 48, 1, true);
    const mk = (g, cv, order, blend, opacity = 1) => {
      const t = this.tex(gl, cv); t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(-2, 1);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, transparent: true, depthWrite: false, blending: blend, opacity }));
      m.renderOrder = order; gl.scene.add(m); return m;
    };
    // the layers far to near, then a haze in the colour of the air (as thick as the weather's fog, so
    // the city sits behind the fogged near buildings rather than shining through them), then the lights
    city.layers.forEach((l, k) => { const [r, lag] = ring(l.id); gl.city.push({ base: mk(geo(r), l.base, -1.9 + k * 0.02, THREE.NormalBlending), r, lag, ph: k * 1.7, cv: l.glow }); });
    const thick = Math.min(0.55, Math.max(0.06, (v.W.fog - 0.008) * 14)), [hr, hlag] = ring('near');
    const hz = document.createElement('canvas'); hz.width = 2; hz.height = 64;
    const hx = hz.getContext('2d'), gr = hx.createLinearGradient(0, 0, 0, 64), fc = gl.fogCol, rgba = (a) => `rgba(${Math.round(fc.r * 255)},${Math.round(fc.g * 255)},${Math.round(fc.b * 255)},${a})`, gy = city.groundY / city.H;
    gr.addColorStop(0, rgba(thick * 0.3)); gr.addColorStop(gy * 0.65, rgba(thick * 0.7)); gr.addColorStop(gy, rgba(thick)); gr.addColorStop(1, rgba(Math.min(1, thick * 1.6)));
    hx.fillStyle = gr; hx.fillRect(0, 0, 2, 64);
    gl.cityHaze = { base: mk(geo(hr - 4), hz, -1.9 + n * 0.02, THREE.NormalBlending), r: hr - 4, lag: hlag };
    gl.city.push(gl.cityHaze);
    for (const L of gl.city) if (L.cv) { L.glow = mk(L.base.geometry, L.cv, -1.5 + (500 - L.r) * 1e-4, THREE.AdditiveBlending); delete L.cv; }
    this.placeCity();
  }
  // the sky goes with the camera (it is at infinity); each layer goes with it less, by its lag, so the
  // nearer layers slide past the farther as the camera dollies, drifts or cranes. Where the camera
  // started, every layer's rows line up with the sky's.
  placeCity() {
    const gl = this.gl, c = gl.cam, a = gl.cityAnchor, dy = c.y - a.y;
    gl.sky.position.y = gl.cityBase + dy;
    for (const L of gl.city) {
      const k = 1 - L.lag, x = a.x + (c.x - a.x) * k, z = a.z + (c.z - a.z) * k, y = a.y + ((gl.cityBase - a.y) * L.r) / 500 + dy * k;
      L.base.position.set(x, y, z); L.glow?.position.set(x, y, z);
    }
  }
  step(dt) {
    super.step(dt);
    const gl = this.gl;
    if (!gl?.city) return;
    this.placeCity();
    // the far city's lights breathe, and flare with the lightning
    const t = this.t, flash = gl.lightning > 0 ? gl.lightning : 0;
    for (const L of gl.city) if (L.glow) L.glow.material.opacity = Math.min(1, 0.82 + 0.12 * Math.sin(t * 0.6 + L.ph) + flash * 0.5);
  }
}
