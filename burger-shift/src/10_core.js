/* ===== core math + procedural geometry (pure JS, shared with tools/softpreview) ===== */
const M4 = {
  mul(a, b) {
    const o = new Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      o[i * 4 + j] = a[j] * b[i * 4] + a[4 + j] * b[i * 4 + 1] + a[8 + j] * b[i * 4 + 2] + a[12 + j] * b[i * 4 + 3];
    }
    return o;
  },
  trs(px, py, pz, rx, ry, rz, sx, sy, sz) {
    sx = sx == null ? 1 : sx; sy = sy == null ? sx : sy; sz = sz == null ? sx : sz;
    const cx = Math.cos(rx || 0), sxn = Math.sin(rx || 0), cy = Math.cos(ry || 0), syn = Math.sin(ry || 0), cz = Math.cos(rz || 0), szn = Math.sin(rz || 0);
    // R = Ry * Rx * Rz
    const r00 = cy * cz + syn * sxn * szn, r01 = -cy * szn + syn * sxn * cz, r02 = syn * cx;
    const r10 = cx * szn, r11 = cx * cz, r12 = -sxn;
    const r20 = -syn * cz + cy * sxn * szn, r21 = syn * szn + cy * sxn * cz, r22 = cy * cx;
    return [r00 * sx, r10 * sx, r20 * sx, 0, r01 * sy, r11 * sy, r21 * sy, 0, r02 * sz, r12 * sz, r22 * sz, 0, px, py, pz, 1];
  },
  persp(f, a, n, fa) {
    const t = 1 / Math.tan(f / 2);
    return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0];
  },
  ortho(l, r, b, t, n, f) {
    return [2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1];
  },
  look(e, c, up) {
    let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
    let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
  },
  inv(m) {
    const a = m, o = new Array(16);
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7],
      a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11,
      b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30,
      b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return null; det = 1 / det;
    o[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; o[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    o[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; o[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    o[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; o[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    o[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; o[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    o[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; o[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    o[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; o[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    o[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; o[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    o[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; o[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return o;
  },
  tp(m) {
    return [m[0], m[4], m[8], m[12], m[1], m[5], m[9], m[13], m[2], m[6], m[10], m[14], m[3], m[7], m[11], m[15]];
  },
  normalMat(m) {
    // inverse-transpose upper 3x3
    const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
    const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g;
    let det = a * A + b * B + c * C; det = det ? 1 / det : 0;
    return [A * det, B * det, C * det, (c * h - b * i) * det, (a * i - c * g) * det, (b * g - a * h) * det, (b * f - c * e) * det, (c * d - a * f) * det, (a * e - b * d) * det];
  }
};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, t) => { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];

/* ---------- geometry: each fn returns {p,n,u,i} in local space ---------- */
function gx() { return { p: [], n: [], u: [], i: [] }; }
function pushV(g, x, y, z, nx, ny, nz, u, v) { g.p.push(x, y, z); g.n.push(nx, ny, nz); g.u.push(u, v); return g.p.length / 3 - 1; }
function tri(g, a, b, c) { g.i.push(a, b, c); }
function quad(g, a, b, c, d) { g.i.push(a, b, c, a, c, d); }

function plane(w, d, sx, sz) {
  sx = sx || 1; sz = sz || sx;
  const g = gx();
  for (let j = 0; j <= sz; j++) for (let i = 0; i <= sx; i++) {
    const u = i / sx, v = j / sz;
    pushV(g, (u - .5) * w, 0, (v - .5) * d, 0, 1, 0, u * w, v * d);
  }
  for (let j = 0; j < sz; j++) for (let i = 0; i < sx; i++) {
    const a = j * (sx + 1) + i, b = a + 1, c = a + sx + 2, e = a + sx + 1;
    quad(g, a, e, c, b);
  }
  return g;
}
function box(w, h, d, sx, sy, sz) {
  const g = gx(); sx = sx || 1; sy = sy || sx; sz = sz || sx;
  const hw = w / 2, hh = h / 2, hd = d / 2;
  const faces = [
    [0, 0, 1, 1, 0, 0, 0, 1, 0], [0, 0, -1, -1, 0, 0, 0, 1, 0],
    [1, 0, 0, 0, 0, -1, 0, 1, 0], [-1, 0, 0, 0, 0, 1, 0, 1, 0],
    [0, 1, 0, 1, 0, 0, 0, 0, -1], [0, -1, 0, 1, 0, 0, 0, 0, 1]
  ];
  for (const f of faces) {
    const n = [f[0], f[1], f[2]], U = [f[3], f[4], f[5]], V = [f[6], f[7], f[8]];
    const su = Math.abs(U[0]) * hw + Math.abs(U[1]) * hh + Math.abs(U[2]) * hd;
    const sv = Math.abs(V[0]) * hw + Math.abs(V[1]) * hh + Math.abs(V[2]) * hd;
    const base = g.p.length / 3;
    for (let j = 0; j <= sy; j++) for (let i = 0; i <= sx; i++) {
      const u = i / sx, v = j / sz;
      const px = n[0] * hw + U[0] * (u - .5) * 2 * su + V[0] * (v - .5) * 2 * sv;
      const py = n[1] * hh + U[1] * (u - .5) * 2 * su + V[1] * (v - .5) * 2 * sv;
      const pz = n[2] * hd + U[2] * (u - .5) * 2 * su + V[2] * (v - .5) * 2 * sv;
      pushV(g, px, py, pz, n[0], n[1], n[2], u * 2 * su, v * 2 * sv);
    }
    for (let j = 0; j < sz; j++) for (let i = 0; i < sx; i++) {
      const a = base + j * (sx + 1) + i, b = a + 1, c = a + sx + 2, e = a + sx + 1;
      quad(g, a, b, c, e);
    }
  }
  return g;
}
function rbox(w, h, d, r, n) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4); n = n || 3;
  const hw = w / 2, hh = h / 2, hd = d / 2, ix = hw - r, iy = hh - r, iz = hd - r;
  const g = gx();
  const faces = [
    [0, 0, 1, 1, 0, 0, 0, 1, 0], [0, 0, -1, -1, 0, 0, 0, 1, 0],
    [1, 0, 0, 0, 0, -1, 0, 1, 0], [-1, 0, 0, 0, 0, 1, 0, 1, 0],
    [0, 1, 0, 1, 0, 0, 0, 0, -1], [0, -1, 0, 1, 0, 0, 0, 0, 1]
  ];
  for (const f of faces) {
    const nx = f[0], ny = f[1], nz = f[2], U = [f[3], f[4], f[5]], V = [f[6], f[7], f[8]];
    const eu = nx * hw + ny * hh + nz * hd;
    const su = Math.abs(U[0]) * hw + Math.abs(U[1]) * hh + Math.abs(U[2]) * hd;
    const sv = Math.abs(V[0]) * hw + Math.abs(V[1]) * hh + Math.abs(V[2]) * hd;
    const base = g.p.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const u = i / n, v = j / n;
      const px = nx * eu + U[0] * (u - .5) * 2 * su + V[0] * (v - .5) * 2 * sv;
      const py = ny * eu + U[1] * (u - .5) * 2 * su + V[1] * (v - .5) * 2 * sv;
      const pz = nz * eu + U[2] * (u - .5) * 2 * su + V[2] * (v - .5) * 2 * sv;
      const cx = clamp(px, -ix, ix), cy = clamp(py, -iy, iy), cz = clamp(pz, -iz, iz);
      let dx = px - cx, dy = py - cy, dz = pz - cz;
      let l = Math.hypot(dx, dy, dz) || 1;
      pushV(g, cx + dx / l * r, cy + dy / l * r, cz + dz / l * r, dx / l, dy / l, dz / l, u * 2 * su, v * 2 * sv);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = base + j * (n + 1) + i, b = a + 1, c = a + n + 2, e = a + n + 1;
      quad(g, a, b, c, e);
    }
  }
  return g;
}
function sph(rx, ry, rz, seg, rings) {
  const g = gx(); ry = ry == null ? rx : ry; rz = rz == null ? rx : rz;
  seg = seg || 24; rings = rings || seg >> 1;
  for (let j = 0; j <= rings; j++) {
    const v = j / rings, ph = v * Math.PI;
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, th = u * Math.PI * 2;
      const x = Math.sin(ph) * Math.cos(th), y = Math.cos(ph), z = Math.sin(ph) * Math.sin(th);
      const nx = x / rx, ny = y / ry, nz = z / rz, l = Math.hypot(nx, ny, nz) || 1;
      pushV(g, x * rx, y * ry, z * rz, nx / l, ny / l, nz / l, u, v);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 2, e = a + seg + 1;
    quad(g, a, b, c, e);
  }
  return g;
}
/* revolve profile [[radius,y],...] around Y. smooth normals from profile tangents */
function lathe(prof, seg, noCap) {
  const g = gx(); seg = seg || 24;
  const np = prof.length;
  for (let k = 0; k < np; k++) {
    const p = prof[k], a = prof[Math.max(0, k - 1)], b = prof[Math.min(np - 1, k + 1)];
    let dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1;
    const nr = dy / l, ny = -dr / l;
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, th = u * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
      pushV(g, p[0] * c, p[1], p[0] * s, nr * c, ny, nr * s, u, k / (np - 1));
    }
  }
  for (let k = 0; k < np - 1; k++) for (let i = 0; i < seg; i++) {
    const a = k * (seg + 1) + i, b = a + 1, c = a + seg + 2, e = a + seg + 1;
    quad(g, a, e, c, b);
  }
  if (!noCap) {
    const addCap = (idx, up) => {
      const p = prof[idx]; if (p[0] < 1e-3) return;
      const ctr = pushV(g, 0, p[1], 0, 0, up, 0, .5, .5);
      const base = g.p.length / 3;
      for (let i = 0; i <= seg; i++) {
        const th = i / seg * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
        pushV(g, p[0] * c, p[1], p[0] * s, 0, up, 0, .5 + .5 * c, .5 + .5 * s);
      }
      for (let i = 0; i < seg; i++) {
        if (up > 0) tri(g, ctr, base + i + 1, base + i); else tri(g, ctr, base + i, base + i + 1);
      }
    };
    addCap(0, -1); addCap(np - 1, 1);
  }
  return g;
}
function torus(R, r, seg, rseg) {
  const g = gx(); seg = seg || 24; rseg = rseg || 10;
  for (let j = 0; j <= rseg; j++) {
    const v = j / rseg, ph = v * Math.PI * 2, cp = Math.cos(ph), sp = Math.sin(ph);
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, th = u * Math.PI * 2, ct = Math.cos(th), st = Math.sin(th);
      const nx = cp * ct, ny = sp, nz = cp * st;
      pushV(g, (R + r * cp) * ct, r * sp, (R + r * cp) * st, nx, ny, nz, u, v);
    }
  }
  for (let j = 0; j < rseg; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 2, e = a + seg + 1;
    quad(g, a, e, c, b);
  }
  return g;
}
/* merge geometry arrays */
function mergeGeo(list) {
  let o = gx();
  for (const g of list) {
    const off = o.p.length / 3;
    o.p.push(...g.p); o.n.push(...g.n); o.u.push(...g.u);
    for (const i of g.i) o.i.push(i + off);
  }
  return o;
}

/* ---------- builder: bake transformed geometry into one batch per material ---------- */
function Builder() { this.batches = {}; }
Builder.prototype.add = function (geo, m, mat) {
  const b = this.batches[mat] || (this.batches[mat] = { p: [], n: [], u: [], i: [] });
  const off = b.p.length / 3;
  const nm = m ? M4.normalMat(m) : null;
  for (let k = 0; k < geo.p.length; k += 3) {
    let x = geo.p[k], y = geo.p[k + 1], z = geo.p[k + 2];
    if (m) {
      const X = m[0] * x + m[4] * y + m[8] * z + m[12];
      const Y = m[1] * x + m[5] * y + m[9] * z + m[13];
      const Z = m[2] * x + m[6] * y + m[10] * z + m[14];
      x = X; y = Y; z = Z;
    }
    b.p.push(x, y, z);
    let nx = geo.n[k], ny = geo.n[k + 1], nz = geo.n[k + 2];
    if (nm) {
      const X = nm[0] * nx + nm[3] * ny + nm[6] * nz;
      const Y = nm[1] * nx + nm[4] * ny + nm[7] * nz;
      const Z = nm[2] * nx + nm[5] * ny + nm[8] * nz;
      nx = X; ny = Y; nz = Z;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    }
    b.n.push(nx, ny, nz);
    b.u.push(geo.u[k / 3 * 2], geo.u[k / 3 * 2 + 1]);
  }
  for (const i of geo.i) b.i.push(i + off);
  return this;
};
Builder.prototype.box = function (w, h, d, x, y, z, rx, ry, rz, mat, seg) {
  return this.add(box(w, h, d, seg, seg, seg), M4.trs(x, y, z, rx, ry, rz), mat);
};
Builder.prototype.rbox = function (w, h, d, r, x, y, z, rx, ry, rz, mat, n) {
  return this.add(rbox(w, h, d, r, n), M4.trs(x, y, z, rx, ry, rz), mat);
};
