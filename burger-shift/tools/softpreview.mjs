#!/usr/bin/env node
/* software preview: rasterizes the SAME scene geometry the game builds (near-plane clipped),
   for layout / massing / composition checks. Not a substitute for the real GL frames.
   usage: node tools/softpreview.mjs out.png [x y z yawDeg pitchDeg w h] */
import fs from 'node:fs';
import vm from 'node:vm';
import zlib from 'node:zlib';

const out = process.argv[2] || 'preview.png';
const cx = +(process.argv[3] ?? 0), cy = +(process.argv[4] ?? 1.62), cz = +(process.argv[5] ?? 1.6);
const yaw = (+(process.argv[6] ?? 0)) * Math.PI / 180, pitch = (+(process.argv[7] ?? -6)) * Math.PI / 180;
const W = +(process.argv[8] ?? 900), H = +(process.argv[9] ?? 506);

const ctx = vm.createContext({ Math, console, Float32Array, Array, Object });
for (const f of ['10_core.js', '15_mats.js', '20_world.js']) {
  vm.runInContext(fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), ctx, { filename: f });
}
const scene = vm.runInContext('buildWorld()', ctx);
const MATS = vm.runInContext('MATS', ctx);

const cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
const fwd = [-syw * cp, sp, -cyw * cp];
const right = [cyw, 0, -syw];
const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
const F = 1 / Math.tan(52 * Math.PI / 360);
const depth = new Float32Array(W * H).fill(1e9);
const pix = new Float32Array(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const t = y / H, o = (y * W + x) * 3;
  pix[o] = 0.05 + t * 0.1; pix[o + 1] = 0.05 + t * 0.06; pix[o + 2] = 0.08 + t * 0.03;
}
const L = [0.55, 0.72, -0.42];
(() => { const l = Math.hypot(...L); L[0] /= l; L[1] /= l; L[2] /= l; })();
const lights = [[-3.3, 1.7, -3.7, 2.2], [-4.3, 2.4, 6.2, 2.6], [4.3, 2.4, 8.9, 2.6], [0, 2.4, 7.4, 2.4], [-1.55, 1.5, -3.6, 1.4]];
const view = (px, py, pz) => {
  const dx = px - cx, dy = py - cy, dz = pz - cz;
  return [dx * right[0] + dy * right[1] + dz * right[2], dx * up[0] + dy * up[1] + dz * up[2], dx * fwd[0] + dy * fwd[1] + dz * fwd[2]];
};
const NEAR = 0.05;

let drawn = 0;
function rasterize(vs, ss, r, g, bl) {
  const S = vs.map((v, i) => [W / 2 + v[0] / v[2] * F * H / 2, H / 2 - v[1] / v[2] * F * H / 2, 1 / v[2]]);
  const A = S[0], B = S[1], C = S[2];
  const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
  if (area >= -1e-9) return;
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
      const iz = A[2] + (B[2] - A[2]) * w1 + (C[2] - A[2]) * w0;
      const z = 1 / iz;
      if (z >= depth[o]) continue;
      depth[o] = z;
      const s = ss[0] + (ss[1] - ss[0]) * w1 + (ss[2] - ss[0]) * w0;
      const fog = Math.min(1, z / 46);
      pix[o * 3] = r * s * (1 - fog * .22);
      pix[o * 3 + 1] = g * s * (1 - fog * .22);
      pix[o * 3 + 2] = bl * s * (1 - fog * .22);
    }
  }
  drawn++;
}

const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
for (const key in scene.B.batches) {
  if (only && !only.includes(+key)) continue;
  const b = scene.B.batches[key], m = MATS[+key];
  const [r, g, bl] = m.c;
  const unlit = m.tx === 18;
  const shadeAt = (px, py, pz, nx, ny, nz) => {
    if (unlit) return 1.1;
    const nl = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
    let warm = 0;
    for (const [lx, ly, lz, inten] of lights) {
      const dx = lx - px, dy = ly - py, dz = lz - pz;
      const d2 = dx * dx + dy * dy + dz * dz + 0.5, d = Math.sqrt(d2);
      warm += Math.max(0, (nx * dx + ny * dy + nz * dz) / d) * inten / d2;
    }
    return 0.3 + 0.15 * (ny * .5 + .5) + nl * .8 + Math.min(warm, 1.1);
  };
  for (let t = 0; t < b.i.length; t += 3) {
    const ia = b.i[t] * 3, ib = b.i[t + 1] * 3, ic = b.i[t + 2] * 3;
    const wp = [[b.p[ia], b.p[ia + 1], b.p[ia + 2]], [b.p[ib], b.p[ib + 1], b.p[ib + 2]], [b.p[ic], b.p[ic + 1], b.p[ic + 2]]];
    const nn = [[b.n[ia], b.n[ia + 1], b.n[ia + 2]], [b.n[ib], b.n[ib + 1], b.n[ib + 2]], [b.n[ic], b.n[ic + 1], b.n[ic + 2]]];
    let verts = wp.map((p, i) => ({ w: p, v: view(p[0], p[1], p[2]), s: shadeAt(p[0], p[1], p[2], ...nn[i]) }));
    // clip against near plane
    const inV = [], outV = [];
    for (let i = 0; i < 3; i++) (verts[i].v[2] >= NEAR ? inV : outV).push(i);
    if (inV.length === 0) continue;
    let poly = verts;
    if (outV.length > 0) {
      poly = [];
      for (let i = 0; i < 3; i++) {
        const a = verts[i], bb = verts[(i + 1) % 3];
        const aIn = a.v[2] >= NEAR, bIn = bb.v[2] >= NEAR;
        if (aIn) poly.push(a);
        if (aIn !== bIn) {
          const tt = (NEAR - a.v[2]) / (bb.v[2] - a.v[2]);
          poly.push({
            v: [a.v[0] + (bb.v[0] - a.v[0]) * tt, a.v[1] + (bb.v[1] - a.v[1]) * tt, NEAR],
            s: a.s + (bb.s - a.s) * tt
          });
        }
      }
      if (poly.length < 3) continue;
    }
    for (let i = 1; i + 1 < poly.length; i++) {
      rasterize([poly[0].v, poly[i].v, poly[i + 1].v], [poly[0].s, poly[i].s, poly[i + 1].s], r, g, bl);
    }
  }
}

const raw = Buffer.alloc(H * (W * 3 + 1));
for (let y = 0; y < H; y++) {
  raw[y * (W * 3 + 1)] = 0;
  for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
    let v = pix[(y * W + x) * 3 + c];
    v = v / (1 + v * .65);
    v = Math.pow(Math.max(0, v), 1 / 2.2);
    const dx = (x / W - .5) * 1.3, dy = (y / H - .5) * 1.3;
    v *= 1 - Math.min(1, (dx * dx + dy * dy) * .5);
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
console.log('wrote', out, drawn, 'tris', (png.length / 1024).toFixed(0) + 'KB');
