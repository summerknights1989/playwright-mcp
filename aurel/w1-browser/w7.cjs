// W7 checks: a stun no longer locks a body, and four looks, through the real game in headless Chromium
// (?harness=1&dev=1; the stun section also runs with &mobs=classic). No game code is changed.
//   node w7.cjs ["AUREL APEX 30.html"]                 every section
//   W7=stun,spark,heat,acid,red,void node w7.cjs       some of them
//   W7_SHOTS=<dir> node w7.cjs                         also saves w7-<section>-<n>.png (the action area, 2x)
// A check is [condition, message]. The bodies are live (they walk, hop and attack): only the player's
// invulnerability is pinned, so what a body does or does not do while stunned is the real thing.
const fs = require('fs');
const path = require('path');
const { launch, open } = require(process.env.W1_LIB || '/tmp/w1-browser/lib.cjs');

const install = () => {
  const A = window.__AUREL__, STEP = 1 / 60;
  const pad = (fire, more = {}) => ({ left: false, right: false, jump: false, down: false, fire, lb: false, rb: false, pause: false, ...more });
  // a seeded Math.random, re-seeded by fresh(): the same run every time, on every build
  let seed = 0;
  Math.random = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  window.__T = {
    A, STEP, pad, t: 0,
    // a fresh test room: the player at (300,198), 16x26, floor at 224, facing right, no shots, no particles
    fresh({ power = 15, gun = 'red', alt = 'red', hp = 10 } = {}) {
      A.dev.on = true; A.startTestRoom(); A.visualTime = 0; seed = 20240229; window.__T.t = 0;
      const p = A.game.player;
      p.power = power; p.weapon = gun; p.alt = alt; p.hp = p.maxHp = hp; p.invuln = 0; p.dashInv = 0; p.skillCd = 0; p.face = 1;
      p.charge = 0; p.arcOn = false; p.arc = null; p.fireCd = 0; p.voidCd = 0; p.heat = 0; p.overheated = false; p.starN = 0; p.salvoN = 0;
      A.game.bullets.length = 0; A.game.particles.length = 0;
      if (A.game.floor) { A.game.floor.beams.length = 0; A.game.floor.puddles.length = 0; }
      return p;
    },
    // pin: the player's invulnerability is pinned, so only the bodies under test decide what happens
    step(n = 1, fire = false, more = {}, pin = true) {
      const p = A.game.player;
      for (let i = 0; i < n; i++) { if (pin) p.invuln = 1e9; A.update(STEP, pad(fire, more)); A.visualTime += STEP; window.__T.t++; }
    },
    // the DUAL LOADOUT swap, exactly as swapLoadout() does it
    swap() { const p = A.game.player; if (!p.alt || p.alt === p.weapon) return false; [p.weapon, p.alt] = [p.alt, p.weapon]; p.charge = 0; p.arcOn = false; p.arc = null; p.fireCd = Math.max(p.fireCd, .15); return true; },
    // a body whose centre is dx px from where Aurel's shots leave her (the muzzle, x 326 on the ground)
    spawn(key, dx, feet = 224, extra = {}) { const e = A.spawnSpecies(key, 326 + dx, feet, 0, .6, extra); e.hp = 1e6; e.dir = -1; return e; },
    // hold fire until a new bullet of this kind exists; returns the steps it took
    fireUntil(kind, max = 140) { const known = new Set(A.game.bullets); let n = 0; while (n < max) { window.__T.step(1, true); n++; if (A.game.bullets.some(b => b.kind === kind && !known.has(b))) return n; } return null; },
    // Draw one frame from a fixed random seed with no shake and no invulnerability blink, so two pages in
    // the same state draw the same picture.
    still() { const s = seed, p = A.game.player, inv = p.invuln; seed = 4242; A.game.shake = 0; p.invuln = 0; A.drawWorld(); p.invuln = inv; seed = s; },
    // The visible canvas's pixels for a rectangle in world coordinates.
    region(x, y, w, h) {
      const c = document.getElementById('game'), z = Math.max(1, Math.floor(c.height / 240)), sw = Math.ceil(c.width / z), ox = Math.round((c.width - sw * z) / 2);
      const W = Math.round(w * z), H = Math.round(h * z);
      const d = c.getContext('2d').getImageData(Math.round((x - A.camera) * z + ox), Math.round(y * z), W, H).data, px = [];
      for (let i = 0; i < d.length; i += 4) px.push((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      return { w: W, h: H, px, z, x, y };
    },
  };
};

// ---- Node-side pixel helpers --------------------------------------------------------
const channel = (p, i) => (p >> (16 - 8 * i)) & 255;
// The box of the pixels that differ by more than thr in a channel: world coordinates.
const box = (a, b, thr = 24) => {
  if (!a || !b || a.px.length !== b.px.length) return { n: -1, x0: 0, x1: 0, y0: 0, y1: 0 };
  let n = 0, c0 = 1e9, c1 = -1, r0 = 1e9, r1 = -1;
  for (let i = 0; i < a.px.length; i++) {
    const p = a.px[i], q = b.px[i];
    if (Math.abs(channel(p, 0) - channel(q, 0)) > thr || Math.abs(channel(p, 1) - channel(q, 1)) > thr || Math.abs(channel(p, 2) - channel(q, 2)) > thr) {
      n++; const c = i % a.w, r = (i / a.w) | 0;
      if (c < c0) c0 = c; if (c > c1) c1 = c; if (r < r0) r0 = r; if (r > r1) r1 = r;
    }
  }
  return n ? { n, x0: a.x + c0 / a.z, x1: a.x + (c1 + 1) / a.z, y0: a.y + r0 / a.z, y1: a.y + (r1 + 1) / a.z } : { n: 0, x0: 0, x1: 0, y0: 0, y1: 0 };
};
// The columns of a region that differ from the bare frame by more than thr, as runs in world x.
const inkRuns = (a, b, thr = 40) => {
  const cols = [];
  for (let c = 0; c < a.w; c++) {
    let ink = false;
    for (let r = 0; r < a.h && !ink; r++) {
      const i = r * a.w + c, p = a.px[i], q = b.px[i];
      if (Math.abs(channel(p, 0) - channel(q, 0)) > thr || Math.abs(channel(p, 1) - channel(q, 1)) > thr || Math.abs(channel(p, 2) - channel(q, 2)) > thr) ink = true;
    }
    cols.push(ink);
  }
  const runs = [];
  for (let c = 0; c < cols.length; c++) {
    if (cols[c] && (!runs.length || !runs[runs.length - 1].ink)) runs.push({ ink: true, from: c, to: c });
    else if (cols[c]) runs[runs.length - 1].to = c;
    else if (!cols[c] && runs.length && runs[runs.length - 1].ink) runs.push({ ink: false, from: c, to: c });
    else if (!cols[c] && runs.length) runs[runs.length - 1].to = c;
  }
  return runs.map(r => ({ ink: r.ink, x0: a.x + r.from / a.z, x1: a.x + (r.to + 1) / a.z, len: (r.to - r.from + 1) / a.z }));
};
const f1 = v => (Math.round(v * 10) / 10).toString();

// ---- the stun, on both rosters --------------------------------------------------------
const stunScene = classic => page => page.evaluate(isClassic => {
  const { A, fresh, step, spawn } = window.__T, out = { classic: isClassic };
  const zap = () => step(1, true); // one step of the Arc: a lone body is the last target, so it is stunned for 1 s
  const KEYS = isClassic ? ['robot', 'slime', 'sentry', 'ceiling', 'foreman'] : ['husk', 'hunter', 'dirge', 'ceiling', 'vigil', 'foreman'];
  const FEET = { sentry: 150, dirge: 150, vigil: 124 }; // the vigil holds its box at y 72

  // 1. a body that is walking: zapped, it stands still for the stun and walks again afterwards
  {
    const p = fresh({ gun: 'arc' }), e = spawn(KEYS[0], 110), x0 = e.x;
    step(40);
    const walked = +(e.x - x0).toFixed(1);
    for (let i = 0; i < 90 && !e.grounded; i++) step(1);
    const xs = e.x, ys = e.y;
    zap();
    const stun = +e.stun.toFixed(3);
    let moved = 0, air = 0;
    for (let i = 0; i < 50; i++) { step(1); moved = Math.max(moved, Math.abs(e.x - xs), Math.abs(e.y - ys)); if (!e.grounded) air++; }
    const left = +e.stun.toFixed(3);
    let moved2 = 0;
    for (let i = 0; i < 70; i++) { step(1); moved2 = Math.max(moved2, Math.abs(e.x - xs)); }
    out.walk = { walked, stun, moved, air, left, moved2 };
  }
  // 2. its own timers stand still while it is stunned
  {
    const p = fresh({ gun: 'arc' }), e = spawn(KEYS[0], 110);
    e.jumpCd = .3; e.attackTimer = .3;
    zap();
    const s0 = e.stun;
    step(30);
    out.timers = { jumpCd: +e.jumpCd.toFixed(3), attackTimer: +e.attackTimer.toFixed(3), stunLeft: +(s0 - e.stun).toFixed(3) };
    const p2 = fresh({ gun: 'red' }), e2 = spawn(KEYS[0], 110);
    e2.jumpCd = .3; e2.attackTimer = .3;
    step(30);
    out.timersCtl = { jumpCd: +e2.jumpCd.toFixed(3), attackTimer: +e2.attackTimer.toFixed(3) };
  }
  // 3. a flung body zapped in the air keeps falling (no hang); the control is the same throw without the zap
  {
    const p = fresh({ gun: 'arc' }), e = spawn(KEYS[0], 60);
    A.useStitch(); step(13);
    const air0 = !e.grounded, y0 = +e.y.toFixed(1);
    zap();
    const stun = +e.stun.toFixed(3);
    let n = 0; while (!e.grounded && n < 150) { step(1); n++; }
    out.fall = { air0, y0, stun, landedAfter: n, x: +e.x.toFixed(1) };
    const p2 = fresh({ gun: 'arc' }), e2 = spawn(KEYS[0], 60);
    A.useStitch(); step(13);
    let m = 0; while (!e2.grounded && m < 150) { step(1); m++; }
    out.fallCtl = { landedAfter: m };
  }
  // 4. a stunned body is flung at once
  {
    const p = fresh({ gun: 'arc' }), e = spawn(KEYS[0], 60), x0 = e.x;
    zap();
    const stun = +e.stun.toFixed(3);
    A.useStitch();
    let first = null; for (let i = 0; i < 30; i++) { step(1); if (first === null && !e.grounded) first = i + 1; }
    out.fling = { stun, first, thrown: +(e.x - x0).toFixed(1) };
  }
  // 5. every kind: zapped where it is, it does not move for the stun
  out.kinds = {};
  for (const key of KEYS) {
    const p = fresh({ gun: 'arc' }), e = spawn(key, 110, FEET[key] || 224);
    const boss = e.kind === 'boss';
    zap();
    const zapped = e.stun > 0;
    if (!zapped) e.stun = boss ? .15 : 1; // the Arc does not reach a body that high: the stun is set directly
    const stun = +e.stun.toFixed(3);
    const x0 = e.x, y0 = e.y, n = boss ? 8 : 40;
    let moved = 0;
    for (let i = 0; i < n; i++) { step(1); moved = Math.max(moved, Math.abs(e.x - x0), Math.abs(e.y - y0)); }
    out.kinds[key] = { kind: e.kind, zapped, stun, moved, n };
  }
  // 6. a stunned body cannot hurt; the same body, not stunned, can
  {
    const p = fresh(), e = spawn(KEYS[0], 0);
    e.stun = 1;
    step(1, false, {}, false);
    out.hurt = { hp: p.hp };
    const p2 = fresh(), e2 = spawn(KEYS[0], 0);
    step(1, false, {}, false);
    out.hurtCtl = { hp: p2.hp };
  }
  // 7. a body held by an Event Horizon stays put: that hold is the orb's own lock, not a stun
  {
    const p = fresh({ gun: 'void' }), e = spawn(KEYS[0], 60);
    let n = 0; while (p.charge < 1 && n < 240) { step(1, true); n++; }
    step(1);
    let heldAt = null; for (let i = 0; i < 120 && heldAt === null; i++) { step(1); if (e.horizon) heldAt = i + 1; }
    const x0 = e.x;
    A.useStitch();
    let air = 0; for (let i = 0; i < 20; i++) { step(1); if (!e.grounded) air++; }
    out.hold = { heldAt, air, stillHeld: !!e.horizon, moved: +(e.x - x0).toFixed(1) };
  }
  // 8. the climb: a stunned ceiling body that is climbing falls, and lands (the control climbs back up)
  {
    const p = fresh(), e = spawn('ceiling', 110);
    Object.assign(e, { hanging: false, climb: true, grounded: false, surface: null, y: 130, vy: 0 });
    e.stun = 1;
    let fell = false, n = null;
    for (let i = 0; i < 90; i++) { step(1); if (e.falling) fell = true; if (e.grounded) { n = i + 1; break; } }
    out.climb = { fell, landed: e.grounded, after: n, y: +e.y.toFixed(1) };
    const p2 = fresh(), e2 = spawn('ceiling', 110);
    Object.assign(e2, { hanging: false, climb: true, grounded: false, surface: null, y: 130, vy: 0 });
    step(70);
    out.climbCtl = { hanging: e2.hanging, y: +e2.y.toFixed(1) };
  }
  // 9. the thrusters (Eldritch only): a stun cuts a hover, so the body drops; the control keeps hovering
  if (!isClassic) {
    for (const key of ['pyre', 'foreman']) {
      const p = fresh(), e = spawn(key, 110), y0 = e.y;
      Object.assign(e, { hovering: true, hoverT: 1.9, hoverBaseY: y0, grounded: false, surface: null, vy: 0 });
      e.y = y0 - 26; e.stun = 1;
      let n = 0; while (!e.grounded && n < 120) { step(1); n++; }
      out['hover_' + key] = { landed: e.grounded, after: n, y: +e.y.toFixed(1), y0 };
      const p2 = fresh(), e2 = spawn(key, 110);
      Object.assign(e2, { hovering: true, hoverT: 1.9, hoverBaseY: e2.y, grounded: false, surface: null, vy: 0 });
      e2.y -= 26;
      step(40);
      out['hoverCtl_' + key] = { grounded: e2.grounded, y: +e2.y.toFixed(1), y0 };
    }
  }
  return out;
}, classic);

const stunCheck = r => {
  const c = [], tag = r.classic ? 'classic' : 'eldritch', k = r.kinds;
  c.push([r.walk.walked !== 0 && r.walk.stun > .9 && r.walk.moved === 0 && r.walk.air === 0 && r.walk.left > 0 && r.walk.moved2 > 0,
    `${tag}: a walking body is zapped (stun ${r.walk.stun} s) and does not move for 50 steps (moved ${r.walk.moved}px, left in the air ${r.walk.air} steps, ${r.walk.left} s of stun left), then walks again (${f1(r.walk.moved2)}px)`]);
  c.push([r.timers.jumpCd === .3 && r.timers.attackTimer === .3 && r.timers.stunLeft > .45 && (r.timersCtl.jumpCd !== .3 || r.timersCtl.attackTimer !== .3),
    `${tag}: its own timers stand still while stunned (jumpCd ${r.timers.jumpCd}, attackTimer ${r.timers.attackTimer} after 30 steps; without a stun ${r.timersCtl.jumpCd} / ${r.timersCtl.attackTimer})`]);
  c.push([r.fall.air0 && r.fall.stun > .9 && r.fall.landedAfter <= r.fallCtl.landedAfter + 4 && r.fall.landedAfter <= 12,
    `${tag}: a flung body zapped in the air (y ${r.fall.y0}, stun ${r.fall.stun} s) lands ${r.fall.landedAfter} steps later, not when the stun ends (${r.fallCtl.landedAfter} steps without the zap)`]);
  c.push([r.fling.stun > .9 && r.fling.first === 1 && r.fling.thrown > 30,
    `${tag}: a stunned body is flung at once by the Snap (airborne from step ${r.fling.first}, thrown ${f1(r.fling.thrown)}px)`]);
  for (const [key, v] of Object.entries(k)) c.push([v.stun > 0 && v.moved === 0, `${tag}: a zapped ${key} (${v.kind}${v.zapped ? '' : ', the Arc does not reach it: the stun is set directly'}) is stunned ${v.stun} s and does not move for ${v.n} steps (moved ${v.moved}px)`]);
  c.push([r.hurt.hp === 10 && r.hurtCtl.hp === 9, `${tag}: a stunned body on top of Aurel does not hurt her (hp ${r.hurt.hp}); the same body not stunned does (hp ${r.hurtCtl.hp})`]);
  c.push([r.hold.heldAt !== null && r.hold.air === 0 && r.hold.stillHeld, `${tag}: a body held by an Event Horizon is not flung by the Snap (airborne ${r.hold.air} steps, still held, the orb moved it ${f1(r.hold.moved)}px)`]);
  c.push([r.climb.fell && r.climb.landed && r.climb.after !== null && r.climb.after <= 30 && r.climbCtl.hanging,
    `${tag}: a stunned ceiling body that is climbing falls and lands (${r.climb.after} steps, y ${r.climb.y}); not stunned it climbs back up (hanging ${r.climbCtl.hanging}, y ${r.climbCtl.y})`]);
  for (const key of ['pyre', 'foreman']) {
    const h = r['hover_' + key], ctl = r['hoverCtl_' + key];
    if (h) c.push([h.landed && h.after <= 30 && !ctl.grounded, `${tag}: a stun cuts the ${key}'s thrusters, so it drops to the deck (landed after ${h.after} steps, y ${h.y}); not stunned it keeps hovering (y ${ctl.y}, ground ${ctl.y0})`]);
  }
  return c;
};

// ---- Spark: nothing behind Aurel ---------------------------------------------------
const sparkScene = page => page.evaluate(() => {
  const { A, fresh, step, still, region } = window.__T, out = {};
  const p = fresh({ gun: 'spark' });
  step(1, true);
  const pellets = A.game.bullets.filter(b => b.kind === 'spark');
  out.n = pellets.length;
  out.spawn = pellets.map(b => ({ x: +b.x.toFixed(1), y: +b.y.toFixed(1), startX: +b.startX.toFixed(1), startY: +b.startY.toFixed(1), w: b.w }));
  out.player = { x: p.x, y: p.y, muzzleX: p.x + 26, muzzleY: p.y + 8 };
  const X = 250, Y = 178, W = 130, H = 46;
  out.frames = [];
  for (let f = 0; f < 4; f++) {
    if (f) step(1);
    still();
    const a = region(X, Y, W, H);
    const saved = A.game.bullets.filter(b => b.kind === 'spark');
    A.game.bullets = A.game.bullets.filter(b => b.kind !== 'spark');
    still();
    const b = region(X, Y, W, H);
    A.game.bullets.push(...saved);
    out.frames.push({ a, b, x: pellets.map(q => +q.x.toFixed(1)) });
  }
  return out;
});
const sparkCheck = r => {
  const c = [], front = r.player.x + 16, mz = r.player.muzzleX;
  c.push([r.n === 5 && r.spawn.every(s => Math.abs(s.startX + s.w / 2 - mz) < 1e-9 && Math.abs(s.startY + s.w / 2 - r.player.muzzleY) < 1e-9), `five pellets, each starting at the muzzle (x ${r.spawn[0].startX + r.spawn[0].w / 2}, y ${r.spawn[0].startY + r.spawn[0].w / 2})`]);
  r.frames.forEach((f, i) => {
    const d = box(f.a, f.b);
    c.push([d.n > 0 && d.x0 >= front, `frame ${i + 1}: the pellets draw from x ${f1(d.x0)} to ${f1(d.x1)} (${d.n} px); nothing behind Aurel's front edge (x ${front}), the muzzle is at ${mz}`]);
  });
  const d0 = box(r.frames[0].a, r.frames[0].b);
  c.push([d0.x0 >= front && d0.x0 <= mz + 1, `frame 1: the sprite starts at the gun (its back end is ${f1(d0.x0 - mz)}px from the muzzle)`]);
  return c;
};

// ---- Heat: a shimmer, not a snake --------------------------------------------------
const heatScene = page => page.evaluate(() => {
  const { A, fresh, step } = window.__T, out = {};
  const dev = b => { // the centreline's distance from the straight line the beam is fired along
    const len = Math.hypot(b.x1 - b.x0, b.y1 - b.y0) || 1, ux = (b.x1 - b.x0) / len, uy = (b.y1 - b.y0) / len;
    return Math.max(0, ...b.pts.map(q => Math.abs((q[0] - b.x0) * -uy + (q[1] - b.y0) * ux)));
  };
  const last = () => A.game.floor.beams[A.game.floor.beams.length - 1];
  const p = fresh({ gun: 'heat' });
  step(1, true); step(1);
  const tap = last();
  out.tap = { pts: tap.pts.length, w: tap.w, full: !!tap.full };
  let n = 0; while (p.charge < .6 && n < 240) { step(1, true); n++; }
  step(1);
  const half = last();
  out.half = { pts: half.pts.length, dev: +dev(half).toFixed(3), w: half.w, full: !!half.full };
  A.game.floor.beams.length = 0;
  n = 0; while (p.charge < 1 && n < 240) { step(1, true); n++; }
  step(1);
  const full = last();
  out.full = { pts: full.pts.length, dev: +dev(full).toFixed(3), w: full.w, full: !!full.full, lance: !!full.lance, len: +Math.hypot(full.x1 - full.x0, full.y1 - full.y0).toFixed(1) };
  return out;
});
const heatCheck = r => [
  [r.tap.pts === 0 && !r.tap.full, `a tap is straight (${r.tap.pts} centreline points)`],
  [r.half.full === false && r.half.pts > 2 && r.half.dev > .7 && r.half.dev <= .8 + 1e-9, `a 60% charge shimmers ${r.half.dev}px over ${r.half.len || 'the beam'} (half of full)`],
  [r.full.full && r.full.lance && r.full.pts > 2 && r.full.dev > 1.4 && r.full.dev <= 1.6 + 1e-9, `a full charge (the Sweep Lance, ${r.full.len}px) shimmers ${r.full.dev}px at most: 1.6px, not the 5px it used to swing`],
];

// ---- Acid: a lob, not a spiral -----------------------------------------------------
const acidScene = page => page.evaluate(() => {
  const { A, fresh, step } = window.__T, out = {};
  const p = fresh({ gun: 'acid' });
  step(1, true);
  const globs = A.game.bullets.filter(b => b.kind === 'acid');
  out.n = globs.length;
  const t0 = globs.map(g => ({ x: g.x, y: g.y, vx: g.vx, vy: g.vy }));
  const mid = globs[1], path = [];
  let maxOff = 0, maxArc = 0, steps = 0;
  const landed = [];
  while (globs.some(g => A.game.bullets.includes(g)) && steps < 240) {
    step(1); steps++;
    globs.forEach((g, i) => {
      if (!A.game.bullets.includes(g)) return;
      maxOff = Math.max(maxOff, Math.hypot(g.x - g.bx, g.y - g.by));
      const t = steps / 60, ex = t0[i].x + t0[i].vx * t, ey = t0[i].y + t0[i].vy * t + .5 * g.g * t * t;
      maxArc = Math.max(maxArc, Math.hypot(g.x - ex, g.y - ey));
      if (g === mid) path.push([+g.x.toFixed(2), +g.y.toFixed(2)]);
    });
  }
  out.steps = steps; out.maxOff = maxOff; out.maxArc = +maxArc.toFixed(3);
  out.path = path.filter((_, i) => i % 3 === 0);
  out.puddles = A.game.floor.puddles.map(q => +q.x.toFixed(2));
  out.landX = globs.map(g => +(g.x + g.w / 2).toFixed(2));
  out.muzzleX = +p.x.toFixed(1) + 26;
  out.fan = t0.map(q => +(Math.atan2(q.vy, q.vx) * 180 / Math.PI).toFixed(2));
  out.speed = t0.map(q => +Math.hypot(q.vx, q.vy).toFixed(1));
  return out;
});
const acidCheck = r => {
  const c = [];
  c.push([r.n === 3 && r.maxOff === 0, `three globs, and the collision box is the plain arc at every step (largest offset ${r.maxOff}px)`]);
  c.push([r.maxArc < 1.2, `each glob follows the lobbed arc it was thrown on (at most ${r.maxArc}px from the exact parabola over ${r.steps} steps)`]);
  const lands = [...r.landX].sort((a, b) => a - b), pools = [...r.puddles].sort((a, b) => a - b);
  c.push([pools.length === 3 && lands.every((x, i) => Math.abs(x - pools[i]) < 1e-9), `each glob lands where its arc meets the floor and leaves its puddle there (x ${r.puddles.join(' / ')})`]);
  c.push([r.puddles[1] - r.muzzleX > 80 && r.puddles[0] - r.muzzleX > 50 && r.puddles[2] - r.muzzleX > r.puddles[1] - r.muzzleX, `the three globs lob to the ground ${f1(r.puddles[0] - r.muzzleX)} / ${f1(r.puddles[1] - r.muzzleX)} / ${f1(r.puddles[2] - r.muzzleX)}px from the muzzle (speed ${r.speed[1]}, gravity 200): a fan of arcs, not a weave`]);
  return c;
};

// ---- Red: the wake stops short of the bolt behind ----------------------------------
const redScene = page => page.evaluate(() => {
  const { A, fresh, step, still, region } = window.__T, out = {};
  const p = fresh({ gun: 'red' });
  step(45, true);
  const bolts = A.game.bullets.filter(b => b.kind === 'red').sort((a, b) => b.x - a.x); // front first
  out.n = bolts.length;
  const i = Math.floor(bolts.length / 2) - 1, front = bolts[i], rear = bolts[i + 1];
  out.pair = { front: +(front.x + front.w / 2).toFixed(2), rear: +(rear.x + rear.w / 2).toFixed(2), gapField: front.gap === undefined ? null : +front.gap.toFixed(2), trail: front.trail, tier: front.visualTier, speed: +Math.hypot(front.vx, front.vy).toFixed(1), w: front.w };
  const X = Math.floor(rear.x) - 12, W = Math.ceil(front.x - rear.x) + 60, Y = Math.floor(front.y) - 15, H = 30;
  // What the wake really draws: every 1x1 rectangle the frame fills behind the front bolt's tail.
  const proto = CanvasRenderingContext2D.prototype, real = proto.fillRect, rects = [];
  proto.fillRect = function (x, y, w, h) { rects.push([x, y, w, h, this.globalAlpha, this.fillStyle]); return real.apply(this, arguments); };
  still();
  proto.fillRect = real;
  const cam = A.camera; // the camera the frame was drawn with
  const fcx = front.x + front.w / 2, rcx = rear.x + rear.w / 2;
  // the wake is the run of 1x1 pixels in the bolt's two reds behind its tail (the tail's sparks are warm)
  // Only the continuous run immediately behind the tail is the wake; sparse 1px dots further back are old streak particles.
  let cand = rects.filter(q => q[2] === 1 && q[3] === 1 && q[0] < fcx - cam - 20 && q[0] > fcx - cam - 90 && (q[5] === '#9b2f45' || q[5] === '#ef746f' || q[5] === '#ff4d5e'));
  cand.sort((a,b)=>a[0]-b[0]); // left to right
  // group into contiguous runs (gap <=2px and same y band) and pick the run that starts nearest the tail tip
  const runs=[]; let cur=[];
  for (const q of cand) { if (!cur.length || (Math.abs(q[0]-cur[cur.length-1][0])<=2 && Math.abs(q[1]-cur[cur.length-1][1])<6)) cur.push(q); else { runs.push(cur); cur=[q]; } }
  if (cur.length) runs.push(cur);
  let wake = [];
  if (runs.length) {
    const want = front.trail + 2; // expected distance of first wake pixel behind centre
    // score by how close the run's nearest point (max x) is to -want
    let best = runs[0], bestD = Infinity;
    for (const r of runs) { const near = Math.max(...r.map(q=>q[0])) + .5 + cam; const off = Math.abs((fcx - near) - want); if (off < bestD) { bestD = off; best = r; } }
    wake = best;
  }
  out.wake = { n: wake.length, far: wake.length ? Math.min(...wake.map(q => q[0])) + .5 + cam : null, near: wake.length ? Math.max(...wake.map(q => q[0])) + .5 + cam : null, alphas: wake.map(q => +q[4].toFixed(2)), xs: wake.map(q => q[0] + cam - fcx).sort((a, b) => a - b) };
  out.tips = { front: fcx + 5, rear: rcx + 5, tail: fcx - front.trail - 1 };
  const a = region(X, Y, W, H);
  const saved = A.game.bullets.filter(b => b.kind === 'red');
  A.game.bullets = A.game.bullets.filter(b => b.kind !== 'red');
  still();
  const b = region(X, Y, W, H);
  A.game.bullets.push(...saved);
  out.a = a; out.b = b;
  return out;
});
const redCheck = r => {
  const c = [], runs = inkRuns(r.a, r.b), gap = runs.find(q => !q.ink && q.x0 > r.pair.rear && q.x1 < r.pair.front + r.pair.w);
  const first = runs.find(q => q.ink), lastInk = [...runs].reverse().find(q => q.ink);
  c.push([r.n >= 3 && r.pair.gapField !== null && Math.abs(r.pair.gapField - r.pair.speed * .15) < 1e-9, `Power 15: ${r.n} bolts in the air, ${f1(r.pair.front - r.pair.rear)}px apart (the bolt records ${r.pair.gapField}px = its speed ${r.pair.speed} x .15 s; a .15 s cooldown is 10 steps at 60 fps)`]);
  const clear = r.wake.far === null ? -1 : r.wake.far - r.tips.rear;
  c.push([r.wake.n >= 8 && clear >= 20, `the front bolt's wake is ${r.wake.n}px long (x ${f1(r.wake.near)} to ${f1(r.wake.far)}, fading ${r.wake.alphas[0]} -> ${r.wake.alphas[r.wake.alphas.length - 1]}) and ends ${f1(clear)}px before the tip of the bolt behind it (build 29: 12px, inside that bolt's glow)`]);
  c.push([r.wake.n >= 8 && r.wake.n <= 16 && r.wake.far < r.tips.tail, `the wake still starts where the tail ends (tail tip x ${f1(r.tips.tail)}, first wake pixel x ${f1(r.wake.far)}): it is cut short, not removed`]);
  c.push([!!gap && gap.len >= 14, `in the drawn frame the pixels between the two bolts that differ from the bare room leave ${gap ? f1(gap.len) : 0}px of clear air (build 29: 17px, the far end of its wake sat in the glow of the bolt behind)`]);
  return c;
};

// ---- the Void's recharge is its own ------------------------------------------------
const voidScene = page => page.evaluate(() => {
  const { A, fresh, step, swap } = window.__T, out = {};
  const release = () => { const p = A.game.player; let n = 0; while (p.charge < 1 && n < 240) { step(1, true); n++; } step(1); return p; };
  const orbs = () => A.game.bullets.filter(b => b.kind === 'void').length;
  // the earliest step at which the Void itself can fire again: tap every two steps
  const earliest = max => { const known = new Set(A.game.bullets.filter(b => b.kind === 'void')); for (let i = 1; i <= max; i++) { step(1, true); step(1); if (A.game.bullets.some(b => b.kind === 'void' && !known.has(b))) return i * 2; } return null; };
  {
    const p = fresh({ gun: 'void', alt: 'red' });
    release();
    const rel = window.__T.t;
    out.cd = { shared: +p.fireCd.toFixed(3), own: +p.voidCd.toFixed(3) };
    swap();
    out.firstRed = window.__T.fireUntil('red');
    swap();
    const t1 = window.__T.t, at = earliest(80);
    out.voidAgain = at === null ? null : at + t1 - rel; // steps after the release
  }
  {
    const p = fresh({ gun: 'void', alt: 'red' });
    release();
    out.voidAgainAlone = earliest(80);
  }
  return out;
});
const voidCheck = r => [
  [r.cd.shared === .15 && r.cd.own === 1.25, `releasing the orb leaves the shared cooldown at ${r.cd.shared}s and the Void's own recharge at ${r.cd.own}s`],
  [r.firstRed === 10, `after a swap the other gun fires ${r.firstRed} steps after the release (it was 75): inside the hold, which runs from step 17 to 62 on a body 60px away`],
  [r.voidAgain === r.voidAgainAlone && r.voidAgain >= 75 && r.voidAgain <= 78, `the Void itself cannot fire again before step ${r.voidAgain} after the release, with or without a swap in between (${r.voidAgainAlone} alone): its own rate is unchanged`],
];

const SECTIONS = {
  stun: {
    title: 'a stun stops a body from acting; it no longer freezes it',
    variants: [{ name: 'eldritch', query: '' }, { name: 'classic', query: '&mobs=classic' }],
    scene: (page, v) => stunScene(v.name === 'classic')(page),
    check: (r, v) => stunCheck(r),
    frames: [
      page => page.evaluate(() => { // a flung robot zapped in the air: it keeps falling
        const { A, fresh, step, spawn, still } = window.__T;
        const p = fresh({ gun: 'arc' }), e = spawn('husk', 60);
        A.useStitch(); step(13); step(1, true); step(3); still();
      }),
    ],
  },
  spark: {
    title: 'Spark: the sprite starts at the gun',
    scene: sparkScene, check: r => sparkCheck(r),
    frames: [
      page => page.evaluate(() => { const { fresh, step, still } = window.__T; fresh({ gun: 'spark' }); step(1, true); still(); }),
      page => page.evaluate(() => { const { fresh, step, still } = window.__T; fresh({ gun: 'spark' }); step(1, true); step(3); still(); }),
    ],
    clip: { x: 286, y: 176, w: 96, h: 56 },
  },
  heat: {
    title: 'Heat: a shimmer, not a snake',
    scene: heatScene, check: r => heatCheck(r),
    frames: [
      page => page.evaluate(() => { const { A, fresh, step, still } = window.__T; const p = fresh({ gun: 'heat' }); let n = 0; while (p.charge < 1 && n < 240) { step(1, true); n++; } step(1); A.game.particles.length = 0; still(); }),
    ],
    clip: { x: 286, y: 176, w: 190, h: 56 },
  },
  acid: {
    title: 'Acid: a lob, not a spiral',
    scene: acidScene, check: r => acidCheck(r),
    frames: [
      page => page.evaluate(() => { const { A, fresh, step, still } = window.__T; fresh({ gun: 'acid' }); step(1, true); step(11); still(); }),
    ],
    clip: { x: 286, y: 176, w: 190, h: 56 },
  },
  red: {
    title: 'Red: the wake stops short of the bolt behind',
    scene: redScene, check: r => redCheck(r),
    frames: [
      page => page.evaluate(() => { const { fresh, step, still } = window.__T; fresh({ gun: 'red' }); step(45, true); still(); }),
    ],
    clip: { x: 330, y: 176, w: 150, h: 56 },
  },
  void: { title: "the Void's recharge is its own", scene: voidScene, check: r => voidCheck(r) },
};

(async () => {
  const file = path.resolve(process.argv[2] || '/home/user/playwright-mcp/aurel/AUREL APEX 30.html');
  const only = (process.env.W7 || '').split(',').filter(Boolean);
  const shots = process.env.W7_SHOTS ? path.resolve(process.env.W7_SHOTS) : null;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await launch();
  let pass = 0, fail = 0, errors = 0;
  for (const [name, g] of Object.entries(SECTIONS)) {
    if (only.length && !only.includes(name)) continue;
    console.log(g.title);
    for (const v of g.variants || [{ name: '', query: '' }]) {
      const { page, errors: pageErrors } = await open(browser, file, '?harness=1&dev=1' + v.query);
      await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
      await page.evaluate(install);
      let r, checks;
      try { r = await g.scene(page, v); checks = g.check(r, v); }
      catch (e) { checks = [[false, 'threw: ' + String(e.message).split('\n')[0]]]; }
      for (const [ok, msg] of checks) { ok ? pass++ : fail++; console.log(`  ${ok ? 'PASS' : 'FAIL'} ${msg}`); }
      if (shots && g.frames) for (let i = 0; i < g.frames.length; i++) {
        try {
          await g.frames[i](page);
          const cam = await page.evaluate(() => window.__AUREL__.camera), c = g.clip || { x: 280, y: 150, w: 200, h: 90 };
          await page.evaluate(() => { const h = document.getElementById('devHud'); if (h) h.style.visibility = 'hidden'; });
          await page.screenshot({ path: path.join(shots, `w7-${name}${v.name ? '-' + v.name : ''}-${i + 1}.png`), clip: { x: Math.max(0, (c.x - cam) * 2), y: c.y * 2, width: c.w * 2, height: c.h * 2 } });
          await page.evaluate(() => { const h = document.getElementById('devHud'); if (h) h.style.visibility = ''; });
        } catch (e) { pageErrors.push('frame ' + (i + 1) + ': ' + String(e.message).split('\n')[0]); }
      }
      for (const e of pageErrors) { errors++; console.log(`  PAGE ERROR ${name}: ${e}`); }
      await page.close();
    }
  }
  console.log(`${path.basename(file)}: ${pass} passed, ${fail} failed; page errors: ${errors ? errors : 'none'}`);
  await browser.close();
  process.exit(fail || errors ? 1 : 0);
})().catch(e => { console.error('FAILED:', String(e.stack || e.message).split('\n').slice(0, 12).join('\n')); process.exit(1); });
