#!/usr/bin/env node
/* composition preview: runs the REAL boot/draw code against a recording renderer,
   then rasterizes the resulting draw list in software. Approximate lighting + flat
   material colours (no procedural textures/shadows) — a layout check, not a GL frame.
   usage: node tools/scene-preview.mjs out.png [preset] [yawDeg] [pitchDeg] [w] [h] */
import fs from 'node:fs';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { makeEnv } from './fakes.mjs';

const out = process.argv[2] || 'scene.png';
const preset = process.argv[3] || 'kitchen';
const yawOverride = process.argv[4] != null ? +process.argv[4] * Math.PI / 180 : null;
const pitchOverride = process.argv[5] != null ? +process.argv[5] * Math.PI / 180 : null;
const W = +(process.argv[6] ?? 960), H = +(process.argv[7] ?? 540);

const env = makeEnv();
const ctx = vm.createContext({
  Math, console, JSON, Date, Object, Array, String, Number, Boolean, Float32Array, Uint32Array, Int32Array, Uint8Array,
  document: env.document, window: env.window, navigator: env.window.navigator, performance: env.window.performance,
  requestAnimationFrame: () => 0, addEventListener: env.window.addEventListener,
  localStorage: env.window.localStorage, devicePixelRatio: 2, innerWidth: 1280, innerHeight: 720,
  setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {}
});
ctx.globalThis = ctx;
vm.runInContext(`
  class Renderer {
    constructor(canvas){ this.W = 1280; this.H = 720; this.calls = []; this.meshes = {}; this.batches = []; this.cam = null; }
    mesh(name, geo){ return this.meshes[name] || (this.meshes[name] = { name, geo }); }
    uploadWorld(batches){ for (const k in batches) { const m = this.mesh('w'+k, batches[k]); m.mat = +k; this.batches.push(m); } }
    resize(){}
    begin(){ this.calls.length = 0; }
    draw(mesh, mat, M, tint, p0, p1){ this.calls.push({ mesh, mat, M, tint: tint || [1,1,1], p0: p0 || 0, p1: p1 == null ? 1 : p1 }); }
    render(cam){ this.cam = cam; }
  }
`, ctx);
for (const f of ['10_core.js', '15_mats.js', '20_world.js', '40_audio.js', '50_game.js', '60_ui.js', '65_vfx.js', '70_boot.js']) {
  vm.runInContext(fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), ctx, { filename: f });
}
const Boot = vm.runInContext('Boot', ctx);
const Game = vm.runInContext('Game', ctx);
const MATS = vm.runInContext('MATS', ctx);
const MAT = vm.runInContext('MAT', ctx);
vm.runInContext('Boot.init()', ctx);
vm.runInContext('Game.start(false); Boot.beginShift(); Boot.mode = "play";', ctx);

const setup = {
  kitchen() {
    vm.runInContext(`
      const S = Game.S;
      S.spawnLeft = 0; S.customers = [];
      S.grill = [{side0:.55, side1:1.02, up:0, warned:0}, null, {side0:.9, side1:.2, up:1}, null];
      S.fryer = { state: 'frying', t: .9 };
      S.held = null;
      S.board = null;
      S.customers.push(Object.assign(Game.makeCustomer(), {x:.5, z:4.05, phase:'queue', patience:44, maxPatience:60, order:[{k:'burger',kind:'cheese',need:{patties:1,cheese:1,lettuce:0,tomato:0},name:'Cheeseburger',price:7}], delivered:[]}));
      Boot.pos = [0.2, 1.62, 1.0]; Boot.yaw = .06; Boot.pitch = -.14;
    `, ctx);
  },
  board() {
    vm.runInContext(`
      const S = Game.S;
      S.held = { k: 'burger', name: 'Cheeseburger', need: {patties:1, cheese:1, lettuce:0, tomato:0}, d: .98, price: 7 };
      S.board = { patties: [.94], cheese: 1, lettuce: 1, tomato: 0, wrapped: 0 };
      S.grill = [{side0:.3, side1:.75, up:0}];
      Boot.pos = [0.1, 1.6, -1.8]; Boot.yaw = 0; Boot.pitch = -.42;
    `, ctx);
  },
  serve() {
    vm.runInContext(`
      const S = Game.S;
      S.spawnLeft = 0; S.customers = [];
      S.held = { k: 'fries', q: 1 };
      S.grill = [null,null,null,null];
      const mk = (x, order) => Object.assign(Game.makeCustomer(), {x, z:4.05, phase:'queue', patience:30, maxPatience:60, order, delivered:[]});
      S.customers.push(mk(0.5, [{k:'burger',kind:'classic',need:{patties:1,cheese:0,lettuce:1,tomato:0},name:'Classic',price:6},{k:'fries',name:'Fries',price:3}]));
      S.customers.push(mk(1.9, [{k:'cup',name:'Soda',price:2}]));
      S.customers.push(mk(3.3, [{k:'burger',kind:'double',need:{patties:2,cheese:1,lettuce:0,tomato:0},name:'Double',price:10}]));
      Boot.pos = [0.7, 1.6, 1.7]; Boot.yaw = Math.PI; Boot.pitch = -.04;
    `, ctx);
  }
};
(setup[preset] || setup.kitchen)();
vm.runInContext('for (let i=0;i<3;i++) Boot.update(1/60);', ctx);
if (yawOverride != null) Boot.yaw = yawOverride;
if (pitchOverride != null) Boot.pitch = pitchOverride;
vm.runInContext('Boot.draw(2.0)', ctx);
const rec = Boot.R;
const cam = rec.cam;

/* ---------- software raster ---------- */
const depth = new Float32Array(W * H).fill(1e9);
const idbuf = new Int16Array(W * H).fill(-1);
const pix = new Float32Array(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const t = y / H, o = (y * W + x) * 3;
  pix[o] = .04 + t * .09; pix[o + 1] = .04 + t * .05; pix[o + 2] = .07 + t * .03;
}
const view = cam.view, proj = cam.proj;
const vp = vm.runInContext('M4.mul', ctx)(proj, view);
const mult = (m, v) => [
  m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12],
  m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13],
  m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14],
  m[3] * v[0] + m[7] * v[1] + m[11] * v[2] + m[15]];
const L = [cam.light.dir[0], cam.light.dir[1], cam.light.dir[2]];
const lights = cam.lights.map(l => ({ p: l.pos, c: l.col }));

let drawn = 0;
let tri0mat = -1;
function rasterize(tri) {
  const S = tri.map(v => { const c = mult(vp, v.p); return [ (c[0] / c[3] * .5 + .5) * W, (1 - (c[1] / c[3] * .5 + .5)) * H, 1 / c[3], c[3] ]; });
  if (S.some(s => s[3] <= .03)) return;
  const [A, B, C] = S;
  const matId = tri0mat;
  const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
  if (area >= 0) return;
  const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
  const y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
  if (x1 < x0 || y1 < y0) return;
  const inv = 1 / area;
  for (let y = y0; y <= y1; y++) {
    const py = y + .5;
    for (let x = x0; x <= x1; x++) {
      const px = x + .5;
      const w0 = ((B[0] - A[0]) * (py - A[1]) - (px - A[0]) * (B[1] - A[1])) * inv;
      const w1 = ((px - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (py - A[1])) * inv;
      if (w0 < 0 || w1 < 0 || w0 + w1 > 1) continue;
      const o = y * W + x;
      const z = 1 / (A[2] + (B[2] - A[2]) * w1 + (C[2] - A[2]) * w0);
      if (z >= depth[o]) continue;
      depth[o] = z; idbuf[o] = tri.matId;
      const s = tri[0].s + (tri[1].s - tri[0].s) * w1 + (tri[2].s - tri[0].s) * w0;
      const t = tri[0].t;
      pix[o * 3] = t[0] * s; pix[o * 3 + 1] = t[1] * s; pix[o * 3 + 2] = t[2] * s;
    }
  }
  drawn++;
}

function shadeTri(wp, wn, matId, tint, p0) {
  const m = MATS[matId] || MATS[0];
  let col = [m.c[0] * tint[0], m.c[1] * tint[1], m.c[2] * tint[2]];
  if (matId === MAT.patty) {
    const t = p0;
    const raw = [.62, .29, .27], cooked = [.42, .22, .12], burnt = [.09, .07, .06];
    const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    const meat = t < .7 ? mix(raw, cooked, Math.max(0, Math.min(1, t / .7))) : mix(cooked, burnt, Math.max(0, Math.min(1, (t - .7) / .7)));
    col = meat;
  }
  if (matId === MAT.fries) {
    col = p0 > 1.1 ? [.25, .16, .08] : [.96, .72, .28];
  }
  const lit = Math.max(0, wn[0] * L[0] + wn[1] * L[1] + wn[2] * L[2]);
  let warm = 0;
  for (const l of lights) {
    const dx = l.p[0] - wp[0], dy = l.p[1] - wp[1], dz = l.p[2] - wp[2];
    const d2 = dx * dx + dy * dy + dz * dz + .4, d = Math.sqrt(d2);
    const ndl = Math.max(0, (wn[0] * dx + wn[1] * dy + wn[2] * dz) / d);
    warm += ndl * (l.c[3] || 1) / d2 * (l.c[0] + l.c[1] + l.c[2]) / 3;
  }
  const sky = .05 + .03 * (wn[1] * .5 + .5);
  const em = (m.em[0] + m.em[1] + m.em[2]) > .02;
  const s = em ? 1.5 : (sky + lit * .75 + Math.min(warm, 1.0));
  return { col: em && matId !== MAT.patty ? [m.em[0], m.em[1], m.em[2]] : col, s };
}

function emit(mesh, M, matId, tint, p0, p1) {
  const g = mesh.geo || mesh;
  const P = g.p, N = g.n, I = g.i;
  const isSky = matId === MAT.sky;
  for (let t = 0; t < I.length; t += 3) {
    const vs = [];
    for (let k = 0; k < 3; k++) {
      const i = I[t + k] * 3;
      const wp = M ? mult(M, [P[i], P[i + 1], P[i + 2]]) : [P[i], P[i + 1], P[i + 2]];
      const nm = M ? vm.runInContext('M4.normalMat', ctx)(M) : null;
      let wn = [N[i], N[i + 1], N[i + 2]];
      if (nm) {
        const x = nm[0] * wn[0] + nm[3] * wn[1] + nm[6] * wn[2];
        const y = nm[1] * wn[0] + nm[4] * wn[1] + nm[7] * wn[2];
        const z = nm[2] * wn[0] + nm[5] * wn[1] + nm[8] * wn[2];
        const l = Math.hypot(x, y, z) || 1;
        wn = [x / l, y / l, z / l];
      }
      const sh = isSky ? { s: 1, col: [.3, .22, .3] } : shadeTri(wp, wn, matId, tint || [1, 1, 1], p0 || 0);
      vs.push({ p: wp, s: sh.s, t: sh.col });
    }
    tri0mat = matId; rasterize(vs);
  }
}

const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
for (const b of rec.batches) { if (only && !only.includes(b.mat)) continue; emit(b, null, b.mat, [1, 1, 1], 0, 1); }
if (only) { console.log('ONLY mode'); process.exit(afterOnly()); }
if (!only) for (const c of rec.calls) emit(c.mesh, c.M, c.mat, c.tint, c.p0, c.p1);
afterOnly();

function afterOnly(){
const raw = Buffer.alloc(H * (W * 3 + 1));
for (let y = 0; y < H; y++) {
  raw[y * (W * 3 + 1)] = 0;
  for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
    let v = pix[(y * W + x) * 3 + c];
    v = v / (1 + v * .8);
    v = Math.pow(Math.max(0, v), 1 / 2.2);
    const dx = (x / W - .5) * 1.3, dy = (y / H - .5) * 1.3;
    v *= 1 - Math.min(1, (dx * dx + dy * dy) * .45);
    raw[y * (W * 3 + 1) + 1 + x * 3 + c] = Math.max(0, Math.min(255, Math.round(v * 255)));
  }
}
const crcTable = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
const crc32 = buf => { let c = -1; for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
fs.writeFileSync(out, png);
if (process.env.PROBE) { const px = [[450,270],[700,300],[300,320],[600,250],[450,220]]; console.log('probe mats', px.map(([x,y])=>x+','+y+'='+idbuf[y*W+x])); }
console.log('wrote', out, '| static', rec.batches.length, 'batches | dynamic', rec.calls.length, 'calls |', drawn, 'tris rasterized');
return 0;
}
