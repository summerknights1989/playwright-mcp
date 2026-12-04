// W6 pairing check: the eight gimmicks, two at a time, through the real game in headless Chromium
// (?harness=1&dev=1). No game code is changed. Every pair is set up the way it can happen in play with
// DUAL LOADOUT and checked against what the two rules say; a line that does not hold is a FINDING for
// w6-report.md, a line marked note is a measurement that is reported but not judged.
//   node w6.cjs ["AUREL APEX 29.html"]                 every pair (28) and the two cross-cutting sections
//   W6=snap-stun,void-bomb node w6.cjs                 some of them
//   W6_JSON=<file> node w6.cjs                         also writes every measurement as JSON
// Robots are kept passive (no walking, no attacks) so that only the gimmicks move them. The swap is the
// one swapLoadout() makes (weapon and alt exchanged, charge and arc dropped, the first gun's cooldown
// kept). Fire is held the way a player holds it, so every cooldown is the real one. The Snap pairs run
// with contact damage switched on (dev.life keeps Power at 15): that is what decides where Aurel ends up.
const fs = require('fs');
const path = require('path');
const { launch, open } = require(process.env.W1_LIB || '/tmp/w1-browser/lib.cjs');

// Page-side helpers, installed once per page as window.__T.
const install = () => {
  const A = window.__AUREL__, STEP = 1 / 60;
  const pad = (fire, more = {}) => ({ left: false, right: false, jump: false, down: false, fire, lb: false, rb: false, pause: false, ...more });
  // a seeded Math.random, re-seeded by fresh(): the same run every time
  let seed = 0;
  Math.random = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const T = window.__T = {
    A, STEP, pad, t: 0, hits: 0, watch: [], log: [], raw: false,
    // a fresh test room: the player at (300,198), 16x26, floor at 224, facing right, no shots, no particles.
    // raw: contact damage stays live for the whole scenario (life: the hit costs no HP or PWR, so the
    // damage numbers stay at Power 15); guard: the Dash Guard module is owned.
    fresh({ power = 15, gun = 'red', alt = 'red', hp = 1e6, life = false, guard = false, raw = false } = {}) {
      A.dev.on = true; A.startTestRoom(); A.visualTime = 0; seed = 20240229; T.t = 0; T.hits = 0; T.hitLog = []; T.watch = []; T.log = []; T.raw = raw;
      A.dev.life = life;
      const mods = A.run.modules = A.run.modules || {};
      if (guard) mods.dashGuard = true; else delete mods.dashGuard;
      const p = A.game.player;
      p.power = power; p.weapon = gun; p.alt = alt; p.hp = p.maxHp = hp; p.invuln = 0; p.dashInv = 0; p.skillCd = 0; p.face = 1;
      p.charge = 0; p.arcOn = false; p.arc = null; p.fireCd = 0; p.heat = 0; p.overheated = false; p.starN = 0; p.salvoN = 0;
      A.game.bullets.length = 0; A.game.particles.length = 0;
      if (A.game.floor) { A.game.floor.beams.length = 0; A.game.floor.puddles.length = 0; }
      return p;
    },
    calm() { for (const e of A.game.enemies) { e.speed = 0; e.mvx = 0; e.seekX = null; e.jumpCd = 1e9; e.attackTimer = 1e9; e.intent = null; e.chargeTime = 0; } },
    // raw: contact damage is live (the default pins the player's invulnerability so that only the gimmicks count)
    step(n = 1, fire = false, more = {}, raw = T.raw) {
      const p = A.game.player;
      for (let i = 0; i < n; i++) {
        T.calm();
        if (!raw) p.invuln = 1e9;
        const inv = p.invuln, w0 = T.watch.map(e => e.hp);
        A.update(STEP, pad(fire, more));
        if (raw && p.invuln - inv > 1) { T.hits++; T.hitLog.push(T.t + 1); } // hurt() sets 1.15 s of invulnerability; the dash's own i-frames are .34 s
        T.watch.forEach((e, k) => { if (e.hp !== w0[k]) T.log.push([T.t + 1, k, +(w0[k] - e.hp).toFixed(2)]); });
        A.visualTime += STEP; T.t++;
      }
    },
    // the DUAL LOADOUT swap, exactly as swapLoadout() does it
    swap() { const p = A.game.player; if (!p.alt || p.alt === p.weapon) return false; [p.weapon, p.alt] = [p.alt, p.weapon]; p.charge = 0; p.arcOn = false; p.arc = null; p.fireCd = Math.max(p.fireCd, .15); return true; },
    // a robot whose centre is dx px from where Aurel's shots leave her (the muzzle, x 326 on the ground)
    robot(dx, extra = {}) { const e = A.spawnSpecies('robot', 326 + dx, 224, 0, .6, extra); e.hp = 1e6; e.dir = -1; return e; },
    hurt: e => +(1e6 - e.hp).toFixed(2),
    // distance from the orb's plain centre to a body's box
    orbDist(e, orb) { const b = A.enemyBox(e), cx = (orb.bx ?? orb.x) + orb.w / 2, cy = (orb.by ?? orb.y) + orb.h / 2; return Math.hypot(Math.max(b.x - cx, 0, cx - b.x - b.w), Math.max(b.y - cy, 0, cy - b.y - b.h)); },
    // distance from the muzzle to the body's near edge (what a pellet has to fly)
    muzzleDist(e) { return +(A.enemyBox(e).x - (A.game.player.x + 26)).toFixed(1); },
    shot(x, y, vx = 0, vy = 0, extra = {}) { A.game.bullets.push({ kind: 'enemy', x, y, w: 4, h: 4, vx, vy, life: 5, age: 0, ...extra }); },
    pin(p, y = 198) { p.x = 300; p.y = y; p.vy = 0; },
    orbVoid: () => A.game.bullets.find(b => b.kind === 'void'),
    // hold fire until a new bullet of this kind exists; returns the steps it took
    fireUntil(kind, max = 140, more = {}) { const known = new Set(A.game.bullets); let n = 0; while (n < max) { T.step(1, true, more); n++; if (A.game.bullets.some(b => b.kind === kind && !known.has(b))) return n; } return null; },
    // hold fire until a new Plasma orb has landed; answers whether it merged with the mark
    orb(e, max = 140) {
      const known = new Set(A.game.bullets), before = e.hp; let fired = null, hit = null, merged = false, x = null, box = null, minD = 1e9;
      for (let i = 0; i < max && hit === null; i++) {
        T.step(1, true);
        const o = A.game.bullets.find(b => b.kind === 'plasma' && !known.has(b));
        if (o && fired === null) { fired = T.t; x = +(o.x + o.w / 2).toFixed(1); const b = A.enemyBox(e); box = [+b.x.toFixed(1), +(b.x + b.w).toFixed(1)]; }
        if (o) minD = Math.min(minD, T.orbDist(e, o));
        if (before - e.hp > 9) { hit = T.t; merged = e.plasmaAt === undefined && before - e.hp > 40; } // a puddle tick is .5, an orb 36 or 72
        if (fired !== null && !o) break;
      }
      return { fired, hit, merged, x, box, minD: +minD.toFixed(1) };
    },
    // one Spark volley, grouped: hold fire until it leaves (p.salvoN counts volleys), then let every pellet land
    volley(e, max = 60) {
      const p = A.game.player, n0 = p.salvoN || 0; let fired = null, d = null, stunned = null, held = null, dmg = 0;
      for (let i = 0; i < max && fired === null; i++) { const h = e.hp; T.step(1, true); if ((p.salvoN || 0) > n0) { fired = T.t; d = T.muzzleDist(e); stunned = e.stun > 0; held = !!e.horizon; dmg += h - e.hp; } }
      if (fired === null) return null;
      for (let i = 0; i < 12; i++) { const h = e.hp; T.step(1); if (e.hp < h) dmg += h - e.hp; }
      return { at: fired, d, dmg: +dmg.toFixed(2), stunned, held };
    },
    // hold fire for n steps; Spark damage grouped into volleys, and when a bomb on the body bursts
    sparkRun(e, n) {
      const p = A.game.player, n0 = p.salvoN || 0, volleys = []; let cur = null, burstAt = null, dBurst = null;
      for (let i = 0; i < n; i++) {
        const h = e.hp, had = !!e.latch;
        T.step(1, true);
        if ((p.salvoN || 0) > n0 + volleys.length) { cur = { at: T.t, d: T.muzzleDist(e), stunned: e.stun > 0, dmg: 0 }; volleys.push(cur); }
        if (e.hp < h) { const d = +(h - e.hp).toFixed(2); if (had && !e.latch) { burstAt = T.t; dBurst = d; } else if (cur) cur.dmg = +(cur.dmg + d).toFixed(2); }
      }
      return { volleys, burstAt, dBurst };
    },
    // hold fire until n new Rainbow stars have left; returns the steps of the first and the last
    stars(n, max = 400) {
      const p = A.game.player, n0 = p.starN || 0; let first = null, last = null, steps = 0;
      while ((p.starN || 0) - n0 < n && steps < max) { T.step(1, true); steps++; const k = (p.starN || 0) - n0; if (k > 0 && first === null) first = T.t; if (k >= n) last = T.t; }
      return { first, last, made: (p.starN || 0) - n0 };
    },
    // the most Prism Burst children in the air at once over the next n steps
    children(n = 20) { let most = 0; for (let i = 0; i < n; i++) { T.step(1); most = Math.max(most, A.game.bullets.filter(b => b.kind === 'star' && b.hit).length); } return most; },
    // a full Heat charge, released: the Sweep Lance is lit
    lance(p, y = 198) { let n = 0; while (p.charge < 1 && n < 240) { T.step(1, true); T.pin(p, y); n++; } T.step(1); T.pin(p, y); return n + 1; },
    // a full Void charge, released
    voidShot(p) { let n = 0; while (p.charge < 1 && n < 240) { T.step(1, true); T.pin(p); n++; } T.step(1); T.pin(p); return n + 1; },
    // step until the Void orb is gone; returns the step of the collapse
    collapse(max = 220) { for (let i = 0; i < max; i++) { const had = !!T.orbVoid(); T.step(1); if (had && !T.orbVoid()) return T.t; } return null; },
  };
};

const ramp = d => (d <= 40 ? 100 : d >= 80 ? 50 : 100 - (d - 40) / 40 * 50); // what a full Spark volley does at d px
const f1 = v => (Math.round(v * 10) / 10).toString();

const PAIRS = {
  // ---- cross-cutting: how long each thing lasts, and what a swap leaves on the other gun
  timing: {
    title: 'timing and the swap (what can meet what)',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, pin, fireUntil, voidShot, lance, collapse } = window.__T, out = {};
      // the lock a swap leaves: fire one shot, swap, hold fire until the other gun fires
      out.lock = {};
      for (const gun of ['red', 'heat', 'arc', 'rainbow', 'acid', 'spark', 'plasma', 'void']) {
        const other = gun === 'red' ? 'spark' : 'red';
        const p = fresh({ gun, alt: other }), e = robot(200);
        if (gun === 'heat') lance(p); else if (gun === 'void') voidShot(p); else step(1, true);
        const cd = +p.fireCd.toFixed(3);
        swap();
        out.lock[gun] = { cd, steps: fireUntil(other) };
      }
      // the Arc is a held beam: it ignores the cooldown
      { const p = fresh({ gun: 'void', alt: 'arc' }), e = robot(60); voidShot(p); swap(); step(1, true);
        out.arcAfterVoid = { chain: p.arc ? p.arc.chain.length : 0, stun: +e.stun.toFixed(3) }; }
      // the Horizon on a body 60 px away
      { const p = fresh({ gun: 'void' }), e = robot(60); voidShot(p); const rel = window.__T.t;
        let anchor = null, held = null, collapse = null;
        for (let i = 0; i < 200 && collapse === null; i++) { const had = !!window.__T.orbVoid(); step(1); const o = window.__T.orbVoid(); if (o && o.phase !== 'fly' && anchor === null) anchor = window.__T.t - rel; if (o && e.horizon === o && held === null) held = window.__T.t - rel; if (had && !o) collapse = window.__T.t - rel; }
        out.void = { anchor, held, collapse, hurt: hurt(e) }; }
      const flight = (gun, dx, until) => { const p = fresh({ gun }), e = robot(dx); step(1, true); pin(p); let n = 1; while (!until(e) && n < 90) { step(1); pin(p); n++; } return n; };
      out.acid = { to40: flight('acid', 40, e => !!e.latch), to100: flight('acid', 100, e => !!e.latch) };
      out.plasma = { to40: flight('plasma', 40, e => e.hp < 1e6), to100: flight('plasma', 100, e => e.hp < 1e6) };
      out.spark = { to40: flight('spark', 40, e => e.hp < 1e6), to100: flight('spark', 100, e => e.hp < 1e6) };
      out.rainbow = { to40: flight('rainbow', 40, e => e.hp < 1e6), to100: flight('rainbow', 100, e => e.hp < 1e6) };
      const rate = gun => { const p = fresh({ gun }), e = robot(100); const at = []; for (let i = 0; i < 120; i++) { const n0 = A.game.bullets.length; step(1, true); pin(p); if (A.game.bullets.length > n0) at.push(i + 1); } return at; };
      out.spark.shots = rate('spark'); out.plasma.shots = rate('plasma'); out.rainbow.shots = rate('rainbow'); out.acid.shots = rate('acid');
      { const p = fresh({ gun: 'acid' }), e = robot(60); step(1, true); pin(p); while (!e.latch) { step(1); pin(p); } let n = 0; while (e.latch) { step(1); pin(p); n++; } out.acid.fuse = n; }
      { const p = fresh({ gun: 'arc' }), e = robot(60); step(1, true); let n = 1; while (e.stun > 0 && n < 100) { step(1); n++; } out.arc = { stunSteps: n }; }
      { const p = fresh({ gun: 'red' }); A.useStitch(); let n = 0; while (p.dash && n < 40) { step(1); n++; } out.snap = { dashSteps: n, x: +p.x.toFixed(1) }; }
      // a Plasma mark: the second orb merges when it lands within 60 steps of the first
      out.mark = [];
      for (const wait of [40, 52, 56, 60]) {
        const p = fresh({ gun: 'plasma' }), e = robot(40); step(1, true); pin(p); while (hurt(e) === 0) { step(1); pin(p); }
        const markAt = window.__T.t; for (let i = 0; i < wait; i++) { step(1); pin(p); }
        const r = window.__T.orb(e);
        out.mark.push({ wait, ageAtHit: r.hit - markAt, merged: r.merged });
      }
      out.w7 = /W7: the Void's own recharge/.test(document.documentElement.innerHTML); // build 30: the Void's recharge is its own
      return out;
    }),
    check: r => {
      const L = r.lock, lock = g => L[g].steps, w7 = !!r.w7;
      return [
        [(w7 ? lock('void') <= 10 : lock('void') >= 70) && lock('plasma') >= 33 && lock('spark') >= 30 && lock('acid') >= 19 && lock('rainbow') <= 12 && lock('heat') <= 10 && lock('arc') <= 10 && lock('red') <= 10,
          `a swap keeps the first gun's cooldown${w7 ? ', the Void excepted (W7)' : ''}: after a shot the other gun can fire ${['red', 'heat', 'arc', 'rainbow', 'acid', 'spark', 'plasma', 'void'].map(g => `${g} ${lock(g)}`).join(', ')} steps later (cooldowns ${['red', 'heat', 'arc', 'rainbow', 'acid', 'spark', 'plasma', 'void'].map(g => L[g].cd).join(' / ')} s)`],
        [r.arcAfterVoid.chain >= 1 && r.arcAfterVoid.stun > .9, `the Arc is the exception: it is a held beam and ignores the cooldown, so it zaps on the step after the swap even after a Horizon shot (chain ${r.arcAfterVoid.chain}, stun ${r.arcAfterVoid.stun} s)`],
        [w7 ? lock('void') < r.void.held : lock('void') < r.void.collapse, w7
          ? `the other gun can act inside the Horizon's hold (W7): on a body 60 px away the orb anchors at step ${r.void.anchor}, holds it from step ${r.void.held} and collapses at step ${r.void.collapse}, and another gun may fire from step ${lock('void')}`
          : `the Horizon's cooldown outlasts its hold: on a body 60 px away the orb anchors at step ${r.void.anchor}, holds it from step ${r.void.held} and collapses at step ${r.void.collapse}, while another gun may not fire before step ${lock('void')}`],
        [r.acid.fuse >= 46 && r.acid.fuse <= 50 && r.arc.stunSteps >= 58 && r.arc.stunSteps <= 61 && r.mark.every(m => m.merged === (m.ageAtHit <= 60)), `a bomb's fuse is ${r.acid.fuse} steps, an Arc stun ${r.arc.stunSteps}, a Plasma mark 60 (a second orb ${r.mark.map(m => `${m.ageAtHit} steps after the first: ${m.merged ? 'merges' : 'does not'}`).join('; ')})`],
        [true, `flight to a body 40 / 100 px away: Acid ${r.acid.to40} / ${r.acid.to100}, Plasma ${r.plasma.to40} / ${r.plasma.to100}, Spark ${r.spark.to40} / ${r.spark.to100}, Rainbow ${r.rainbow.to40} / ${r.rainbow.to100} steps; shots every ${r.spark.shots[1]}, ${r.plasma.shots[1]}, ${r.rainbow.shots[1]}, ${r.acid.shots[1]} steps (Spark, Plasma, Rainbow, Acid); the Snap's dash takes ${r.snap.dashSteps} steps (x 300 -> ${r.snap.x})`],
      ];
    },
  },

  // ---- cross-cutting: what a Snap through a body costs, and where Aurel and the body end
  'snap-contact': {
    title: 'the Snap through a body: what it costs and where Aurel ends (cross-cutting)',
    run: page => page.evaluate(() => {
      const { A, fresh, step, robot } = window.__T, out = {};
      for (const guard of [false, true]) {
        out[guard ? 'guard' : 'plain'] = [40, 60, 70, 80, 90].map(dx => {
          const p = fresh({ gun: 'red', hp: 10, guard, raw: true }), e = robot(dx);
          A.useStitch();
          for (let i = 0; i < 90; i++) step(1);
          return { dx, hits: window.__T.hits, hitLog: window.__T.hitLog.slice(), hp: p.hp, power: p.power, px: +p.x.toFixed(1), ex: +e.x.toFixed(1) };
        });
      }
      return out;
    }),
    check: r => {
      const p = r.plain, g = r.guard, by = (rows, k) => rows.map(x => `${x.dx}px ${x[k]}`).join(', ');
      const at = rows => rows.map(x => x.hitLog.length ? x.hitLog[0] : '-').join(' / ');
      return [
        [p.every(x => x.hits === 0), `a Snap through a body costs ${by(p, 'hits')} contact hit(s) in 1.5 s if Aurel stays put (the first at step ${at(p)} after the Snap, during the dash; at 40 px a second 69 steps later, still inside the body): HP 10 -> ${p.map(x => x.hp).join(' / ')}, PWR 15 -> ${p.map(x => x.power).join(' / ')}`],
        [g.every(x => x.hits === 0), `with Dash Guard it costs ${by(g, 'hits')} (at step ${at(g)} after the Snap: its i-frames last a full second, and at 40 and 60 px Aurel is still inside the body when they end)`],
        [null, `note: Aurel ends at x ${p.map(x => x.px).join(' / ')} and the body at x ${p.map(x => x.ex).join(' / ')} for a body 40 / 60 / 70 / 80 / 90 px away; with Dash Guard she ends at x ${g.map(x => x.px).join(' / ')} (her muzzle is her x + 26; the body's box is its x - 10 .. x + 10)`],
        [null, `note: the Snap passes through bodies, it does not protect Aurel: the dash itself has no i-frames, and a hit during it leaves her about 10 px short of the full reach (x 413.8)`],
      ];
    },
  },

  // ---- Counter Snap x Stun Link
  'snap-stun': {
    title: 'Counter Snap x Stun Link',
    run: page => page.evaluate(() => {
      const { A, fresh, step, robot } = window.__T, out = {};
      // Arc first: zap three robots, then Snap through them
      { const p = fresh({ gun: 'arc', life: true, raw: true }), es = [40, 70, 100].map(dx => robot(dx));
        step(1, true);
        const stun0 = es.map(e => +e.stun.toFixed(3)), x0 = es.map(e => e.x);
        A.useStitch();
        const firstAir = es.map(() => null), stunSteps = es.map(() => 0), air = es.map(() => 0);
        for (let i = 0; i < 120; i++) {
          step(1);
          es.forEach((e, k) => { if (e.stun > 0) stunSteps[k]++; if (!e.grounded) { air[k]++; if (firstAir[k] === null) firstAir[k] = i + 1; } });
        }
        out.zapped = { stun0, firstAir, stunSteps, air, dx: es.map((e, k) => +(e.x - x0[k]).toFixed(1)), hits: window.__T.hits, hitLog: window.__T.hitLog.slice(), px: +p.x.toFixed(1), ex: es.map(e => +e.x.toFixed(1)) };
      }
      // Snap first, then the Arc on the flung robot
      { const p = fresh({ gun: 'arc', life: true, raw: true }), e = robot(60);
        A.useStitch(); for (let i = 0; i < 13; i++) step(1);
        const y0 = +e.y.toFixed(1), air0 = !e.grounded, px0 = +p.x.toFixed(1), ex0 = +e.x.toFixed(1);
        step(1, true);
        const chain = p.arc ? p.arc.chain.length : 0, stun = +e.stun.toFixed(3), yZap = +e.y.toFixed(2);
        let landedAt = null; for (let i = 0; i < 100; i++) { step(1); if (landedAt === null && e.grounded) landedAt = i + 1; }
        out.flung = { y0, air0, px0, ex0, chain, stun, yZap, landedAt, hits: window.__T.hits, hitLog: window.__T.hitLog.slice(), ex: +e.x.toFixed(1), px: +p.x.toFixed(1) };
      }
      return out;
    }),
    check: r => {
      const z = r.zapped, f = r.flung;
      return [
        [z.firstAir.every(v => v !== null && v <= 3), `the three zapped robots (stunned ${z.stun0.join(' / ')} s) are airborne from step ${z.firstAir.join(' / ')} after the Snap`],
        [z.hits === 0, `Aurel takes ${z.hits} contact hit(s) in 2 s (at step ${z.hitLog.join(' and ')} after the Snap)`],
        [z.dx.every(d => d > 30), `all three end up thrown along the dash (${z.dx.join(' / ')} px)`],
        [z.stunSteps[2] >= 58 && z.stunSteps[2] <= 61 && z.stunSteps[0] >= 16 && z.stunSteps[0] <= 19, `the stun is untouched: the far end ${z.stunSteps[2]} steps, the two before it ${z.stunSteps[0]} / ${z.stunSteps[1]}`],
        [f.chain === 1 && f.stun > .9, `the Arc catches a flung robot in the air (chain ${f.chain}, stun ${f.stun} s, it was at y ${f.y0} with Aurel at x ${f.px0} and the robot at x ${f.ex0})`],
        [f.landedAt !== null && f.landedAt <= 30, `the flung robot lands ${f.landedAt} steps after the zap (at x ${f.ex}); it was ${f.air0 ? 'in the air' : 'on the ground'} when the Arc caught it`],
        [null, `note: the Snap through stunned robots costs ${z.hits} hit(s) if Aurel stays put${z.hitLog.length ? ` (the first at step ${z.hitLog[0]}, ${z.firstAir[0] <= 3 ? `when the robot thrown at once lands on Aurel at x ${z.px}` : `when the first stun ends and the robot is thrown through Aurel at x ${z.px}`}` : ''}${z.hitLog.length > 1 ? `; the second at step ${z.hitLog[1]}, when the 1.15 s of invulnerability is over and Aurel is still inside the robot that landed at x ${z.ex[0]})` : z.hitLog.length ? ')' : ''}; the Snap then the Arc costs ${f.hits}`],
      ];
    },
  },

  // ---- Counter Snap x Event Horizon
  'snap-horizon': {
    title: 'Counter Snap x Event Horizon',
    run: page => page.evaluate(() => {
      const { A, fresh, step, robot, hurt, orbDist, voidShot } = window.__T, out = {};
      const run = snap => {
        const p = fresh({ gun: 'void', life: true, raw: true }), e = robot(60);
        voidShot(p);
        let heldAt = -1, collapse = -1, snapped = false, xSnap = 0, dSnap = 0, dMax = 0, airHold = 0, movedHold = 0, heldThrough = true;
        for (let s = 0; s < 200 && collapse < 0; s++) {
          const had = !!window.__T.orbVoid();
          step(1);
          const orb = window.__T.orbVoid();
          if (had && !orb) { collapse = s + 1; break; }
          if (orb && e.horizon === orb) {
            if (heldAt < 0) heldAt = s + 1;
            if (snap && !snapped && s + 1 - heldAt === 6) { snapped = true; xSnap = e.x; dSnap = orbDist(e, orb); A.useStitch(); }
            if (snapped) { if (!e.grounded) airHold++; movedHold = Math.max(movedHold, Math.abs(e.x - xSnap)); }
            dMax = Math.max(dMax, orbDist(e, orb));
          } else if (snapped && orb) heldThrough = false;
        }
        const xc = e.x, flingC = e.flingTime, hitsHold = window.__T.hits;
        let late = 0, air = 0, lateAt = null;
        for (let i = 0; i < 80; i++) { step(1); late = Math.max(late, Math.abs(e.x - xc)); if (!e.grounded) { air++; if (lateAt === null) lateAt = i + 1; } }
        return { heldAt, collapse, dSnap: +dSnap.toFixed(1), dMax: +dMax.toFixed(1), airHold, movedHold: +movedHold.toFixed(1), heldThrough, total: hurt(e), flingAtCollapse: +flingC.toFixed(2), late: +late.toFixed(1), airAfter: air, lateAt, hitsHold, hits: window.__T.hits, px: +p.x.toFixed(1), ex: +e.x.toFixed(1) };
      };
      out.plain = run(false); out.snap = run(true);
      return out;
    }),
    check: r => {
      const s = r.snap, p = r.plain;
      return [
        [s.movedHold > 20 && s.airHold > 0, `the Snap does not fling the held robot in the hold: the orb drags it ${s.movedHold} px back to its edge and it is airborne ${s.airHold} steps (the hold began at step ${s.heldAt}, the Snap 6 steps later)`],
        [s.dMax <= 24.5 && s.heldThrough && s.total === p.total, `the hold keeps it and the collapse still counts it (never further than ${s.dMax} px from the orb; collapse ${s.total}, ${p.total} without the Snap)`],
        [s.late < 5 && s.airAfter === 0, `after the collapse the robot is thrown ${s.late} px (airborne ${s.airAfter} steps from step ${s.lateAt}; its fling timer was still ${s.flingAtCollapse} s at the collapse)`],
        [null, `note: with contact damage live the Snap through a held robot costs ${s.hitsHold} hit(s) in the hold and ${s.hits - s.hitsHold} after it; Aurel ends at x ${s.px}, the robot at x ${s.ex}`],
      ];
    },
  },

  // ---- Counter Snap x Latch Bomb
  'snap-bomb': {
    title: 'Counter Snap x Latch Bomb',
    run: page => page.evaluate(() => {
      const { A, fresh, step, robot, hurt } = window.__T, out = {};
      const run = snap => {
        const p = fresh({ gun: 'acid', life: true, raw: true }), es = [60, 100].map(dx => robot(dx));
        step(1, true); let stuck = 1; while (!es[0].latch && stuck < 60) { step(1); stuck++; }
        const stuckAt = window.__T.t, x0 = es.map(e => e.x);
        if (snap) A.useStitch();
        let burst = null, gap = 0, monotone = true, tPrev = es[0].latch.t, air = 0, dBurst = null, hBurst = null;
        for (let i = 0; i < 80; i++) {
          const h = es.map(e => e.hp);
          step(1);
          const l = es[0].latch;
          if (l) { gap = Math.max(gap, Math.abs(es[0].x + l.ox - l.x) + Math.abs(es[0].y + l.oy - l.y)); if (l.t > tPrev + 1e-9) monotone = false; tPrev = l.t; if (!es[0].grounded) air++; }
          else if (burst === null) { burst = window.__T.t; dBurst = es.map((e, k) => +(h[k] - e.hp).toFixed(2)); hBurst = es.map(hurt); }
        }
        return { stuck, stuckAt, burst, gap: +gap.toFixed(2), monotone, air, dBurst, hBurst, late: es.map((e, k) => +(hurt(e) - hBurst[k]).toFixed(2)), dx: es.map((e, k) => +(e.x - x0[k]).toFixed(1)), puddles: A.game.floor.puddles.length, hits: window.__T.hits, px: +p.x.toFixed(1) };
      };
      out.plain = run(false); out.snap = run(true);
      return out;
    }),
    check: r => {
      const s = r.snap, p = r.plain;
      return [
        [s.gap < 5 && s.monotone, `the bomb stays on its carrier while it is flung (at most ${s.gap} px behind, one step of the throw; fuse still running; carrier airborne ${s.air} steps)`],
        [s.burst === p.burst && s.puddles === 1, `it still bursts once, on time (${s.burst - s.stuckAt} steps after it stuck, ${p.burst - p.stuckAt} without the Snap; ${s.puddles} puddle)`],
        [s.dBurst.join() === p.dBurst.join() && s.dBurst[0] === 20 && s.dBurst[1] === 0, `the burst lands as before: ${s.dBurst[0]} on the carrier, ${s.dBurst[1]} on the robot 40 px away (both thrown ${s.dx.join(' / ')} px)`],
        [null, `note: the puddle then burns the carrier for ${s.late[0]} (${p.late[0]} without the Snap); the Snap through the carrier costs ${s.hits} contact hit(s)`],
      ];
    },
  },

  // ---- Counter Snap x Merge
  'snap-merge': {
    title: 'Counter Snap x Merge',
    run: page => page.evaluate(() => {
      const { A, fresh, step, robot, hurt, orb } = window.__T, out = {};
      const run = (dx, snap, guard = false) => {
        const p = fresh({ gun: 'plasma', life: true, guard, raw: true }), e = robot(dx, { lo: 0, hi: 1000 });
        step(1, true); while (hurt(e) === 0) step(1);
        const markAt = window.__T.t, marked = e.plasmaAt !== undefined;
        if (snap) { A.useStitch(); for (let i = 0; i < 13; i++) step(1); }
        const markedAfter = e.plasmaAt !== undefined, air = !e.grounded, x1 = +e.x.toFixed(1), px = +p.x.toFixed(1);
        const r = orb(e);
        return { dx, markAt, marked, markedAfter, air, x1, ex: +e.x.toFixed(1), px, hits: window.__T.hits, fired: r.fired, hit: r.hit, age: r.hit === null ? null : r.hit - markAt, merged: r.merged, total: hurt(e), orbX: r.x, box: r.box, minD: r.minD };
      };
      out.far = run(70, true); out.near = run(40, true); out.none = run(40, false);
      out.sweep = [40, 46, 50, 54, 60].map(dx => { const a = run(dx, true), b = run(dx, true, true); return { dx, plain: a.merged, guard: b.merged }; });
      return out;
    }),
    check: r => {
      const f = r.far, n = r.near, o = r.none;
      return [
        [f.marked && f.markedAfter && f.merged && f.total === 108, `with the body 70 px away the mark survives the fling and the next orb merges with it (lands ${f.age} steps after the mark; ${f.total} in all)`],
        [n.marked && n.markedAfter && n.merged && n.total === 108, `with the body 40 px away the next orb ${n.merged ? 'merges' : 'never lands: it starts at x ' + n.orbX + ', past the body at x ' + (n.box ? n.box.join(' .. ') : '?') + ', and comes no closer than ' + n.minD + ' px'}`],
        [null, `note: without the Snap the second orb lands ${o.age} steps after the mark and merges (${o.total}); with it the body is at x ${n.x1} when the dash ends and lands at x ${n.ex}, Aurel is at x ${n.px} (muzzle x ${n.px + 26}), so the orb starts ${n.orbX && n.box ? f1(n.orbX - n.box[1]) : '?'} px past the body's far edge and comes no closer than ${n.minD} px (a homing orb turns in a 31 px radius)`],
        [null, `note: the orb merges at ${r.sweep.filter(s => s.plain).map(s => s.dx).join(' / ') || 'no'} px without Dash Guard and at ${r.sweep.filter(s => s.guard).map(s => s.dx).join(' / ') || 'no'} px with it (bodies at 40 / 46 / 50 / 54 / 60 px)`],
      ];
    },
  },

  // ---- Counter Snap x Point Blank
  'snap-point': {
    title: 'Counter Snap x Point Blank',
    run: page => page.evaluate(() => {
      const { A, fresh, step, robot, volley } = window.__T, out = {};
      const run = snap => {
        const p = fresh({ gun: 'spark', life: true, raw: true }), e = robot(60);
        const d0 = window.__T.muzzleDist(e);
        if (snap) { A.useStitch(); for (let i = 0; i < 13; i++) step(1); }
        let n = 0; while (!e.grounded && n < 60) { step(1); n++; }
        const d1 = window.__T.muzzleDist(e), ex = +e.x.toFixed(1), px = +p.x.toFixed(1);
        const v = volley(e);
        return { d0, d1, ex, px, hits: window.__T.hits, volley: v };
      };
      out.plain = run(false); out.snap = run(true);
      return out;
    }),
    check: r => {
      const s = r.snap, p = r.plain;
      return [
        [s.volley !== null && Math.abs(s.volley.dmg - ramp(s.volley.d)) <= 12, `the volley obeys the ramp for the distance it finds: after the Snap the body is ${s.volley && s.volley.d} px from the muzzle (was ${s.d0}), the volley does ${s.volley && s.volley.dmg} (ramp ${s.volley && ramp(s.volley.d)}; ${p.volley.dmg} at ${p.volley.d} px without the Snap)`],
        [null, `note: the Snap carries Aurel to x ${s.px} and the body to x ${s.ex} (it lands ${s.d1} px from the muzzle); with contact damage live the dash costs ${s.hits} hit(s)`],
      ];
    },
  },

  // ---- Counter Snap x Sweep Lance
  'snap-lance': {
    title: 'Counter Snap x Sweep Lance',
    run: page => page.evaluate(() => {
      const { A, fresh, step, robot, hurt, lance } = window.__T, out = {};
      const p = fresh({ gun: 'heat', life: true, raw: true }), es = [60, 120, 180].map(dx => robot(dx));
      lance(p);
      const b0 = A.game.floor.beams[0], o0 = [+b0.x0.toFixed(1), +b0.y0.toFixed(1)], d0 = es.map(hurt), k0 = es.map(e => +e.stun.toFixed(2)), x0 = es.map(e => e.x);
      A.useStitch();
      const origins = []; let lit = 0; const firstAir = es.map(() => null);
      for (let i = 0; i < 40; i++) {
        step(1);
        const b = A.game.floor.beams[0];
        if (b && b.lance && b.t < b.dur) { lit++; if (i === 5 || i === 11 || i === 20) origins.push(+b.x0.toFixed(1)); }
        es.forEach((e, k) => { if (!e.grounded && firstAir[k] === null) firstAir[k] = i + 1; });
      }
      out.snap = { o0, d0, k0, origins, lit, firstAir, end: es.map(hurt), dx: es.map((e, k) => +(e.x - x0[k]).toFixed(1)), px: +p.x.toFixed(1), hits: window.__T.hits };
      return out;
    }),
    check: r => {
      const s = r.snap;
      return [
        [s.origins[0] > s.o0[0] + 20 && s.lit >= 22, `the lit lance follows Aurel through the Snap (origin x ${s.o0[0]} -> ${s.origins.join(' -> ')}; lit ${s.lit} steps)`],
        [s.end.join() === s.d0.join() && s.end.join() === '80,56,40', `each body on its line is still hit once (${s.end.join(' / ')})`],
        [s.firstAir[0] !== null && s.firstAir[0] <= 3, `the near robot is airborne from step ${s.firstAir[0]} after the Snap (the lance's knock-back had stunned it ${s.k0[0]} s)`],
        [null, `note: the near robot ends ${s.dx[0]} px further on; with contact damage live the Snap costs ${s.hits} hit(s)`],
      ];
    },
  },

  // ---- Counter Snap x Prism Burst
  'snap-prism': {
    title: 'Counter Snap x Prism Burst',
    run: page => page.evaluate(() => {
      const { A, fresh, step, shot } = window.__T, out = {};
      const p = fresh({ gun: 'rainbow' });
      A.game.bullets.push({ x: 335, y: 205, w: 10, h: 10, vx: 20, vy: 0, dirX: 1, dirY: 0, life: 2, age: 0, kind: 'star', damage: 14, bounces: 1, hue: 2, range: 300, tier: 3, travel: 0 });
      shot(370, 205);
      A.useStitch(); step(8);
      out.snap = { stars: A.game.bullets.filter(b => b.kind === 'star').length, enemy: A.game.bullets.filter(b => b.kind === 'enemy').length, cd: +p.skillCd.toFixed(2) };
      return out;
    }),
    check: r => [
      [r.snap.enemy === 0 && r.snap.stars === 1 && r.snap.cd === 0, `the Snap cuts the enemy shot and leaves Aurel's own star alone (${r.snap.enemy} enemy shots, ${r.snap.stars} star, cooldown ${r.snap.cd})`],
    ],
  },

  // ---- Sweep Lance x Stun Link (the lance is lit above the floor; the Arc zaps a body the sweep then reaches)
  'lance-stun': {
    title: 'Sweep Lance x Stun Link',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, pin, lance } = window.__T, out = {};
      const p = fresh({ gun: 'heat', alt: 'arc' }), es = [60, 130].map(dx => robot(dx));
      lance(p, 150);
      const d0 = es.map(hurt), lit0 = !!(A.game.floor.beams[0] && A.game.floor.beams[0].lance);
      swap(); step(1, true); pin(p, 150);
      const chain = p.arc ? p.arc.chain.map(e => es.indexOf(e)) : [], s0 = es.map(e => +e.stun.toFixed(3)), z = es.map(hurt);
      swap();
      let hitAt = null, s1 = null, dx1 = null; const x1 = es[1].x, h1 = hurt(es[1]);
      for (let i = 0; i < 24; i++) { step(1, false, { down: true }); pin(p, 150); if (hitAt === null && hurt(es[1]) > h1) { hitAt = i + 1; s1 = +es[1].stun.toFixed(3); dx1 = +(es[1].x - x1).toFixed(1); } }
      let left = 0; while (es[1].stun > 0 && left < 120) { step(1); pin(p, 150); left++; }
      out.sweep = { lit0, d0, chain, s0, z, hitAt, s1, dx1, left, lance: +(hurt(es[1]) - h1).toFixed(2), total: es.map(hurt) };
      return out;
    }),
    check: r => {
      const s = r.sweep, expected = +(1 - s.hitAt / 60).toFixed(2);
      return [
        [s.lit0 && s.d0.join() === '0,0' && s.chain.join() === '0,1' && s.s0[1] > .9, `the lance is lit above the floor (nothing hit yet: ${s.d0.join(' / ')}); the Arc zaps both robots while it is lit (chain ${s.chain.join(',')}; the far end stunned ${s.s0[1]} s)`],
        [s.hitAt !== null && s.dx1 === 22 && s.lance === 80, `the sweep reaches the far end ${s.hitAt} steps later for ${s.lance} (the first body on the lance) and knocks it back ${s.dx1} px`],
        [s.s1 > expected - .05, `after the hit the far end is stunned for ${s.s1} s, not the ${expected} s it had left of its second (${s.left} steps left after the sweep)`],
      ];
    },
  },

  // ---- Sweep Lance x Point Blank (the knock-back moves the body before the Spark volley)
  'lance-point': {
    title: 'Sweep Lance x Point Blank',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, pin, lance, volley } = window.__T, out = {};
      const run = lanceOn => {
        const p = fresh({ gun: lanceOn ? 'heat' : 'spark', alt: lanceOn ? 'spark' : 'heat' }), e = robot(30);
        const d0 = window.__T.muzzleDist(e);
        if (lanceOn) lance(p);
        const d1 = window.__T.muzzleDist(e), h0 = hurt(e);
        if (lanceOn) swap();
        const v = volley(e);
        return { d0, d1, h0, d: v.d, at: v.at, dmg: v.dmg, volley: +(hurt(e) - h0).toFixed(2), stunned: v.stunned };
      };
      out.plain = run(false); out.lance = run(true);
      return out;
    }),
    check: r => {
      const l = r.lance, p = r.plain;
      return [
        [l.d1 - l.d0 === 22 && Math.abs(l.volley - ramp(l.d)) <= 12 && l.volley < p.volley, `the lance's knock-back moves the body from ${l.d0} to ${l.d1} px before the Spark fires (still stunned: ${l.stunned}); the volley does ${l.volley} (ramp ${ramp(l.d)}), ${p.volley} without the lance`],
      ];
    },
  },

  // ---- Sweep Lance x Merge (two orbs on a body the lance has knocked back)
  'lance-merge': {
    title: 'Sweep Lance x Merge',
    run: page => page.evaluate(() => {
      const { A, fresh, swap, robot, hurt, lance, orb } = window.__T, out = {};
      const p = fresh({ gun: 'heat', alt: 'plasma' }), e = robot(60, { lo: 0, hi: 1000 });
      const x0 = +e.x.toFixed(1);
      lance(p);
      const h0 = hurt(e), x1 = +e.x.toFixed(1), s0 = +e.stun.toFixed(2);
      swap();
      const a = orb(e), b = orb(e);
      out.pair = { h0, x0, x1, s0, first: a, second: b, age: b.hit - a.hit, total: hurt(e) };
      return out;
    }),
    check: r => {
      const s = r.pair;
      return [
        [s.x1 - s.x0 === 22 && s.second.merged && s.age <= 60 && s.total === 188, `the lance knocks the body back ${s.x1 - s.x0} px and stuns it ${s.s0} s; both homing orbs still find it and the second merges with the first (lands ${s.age} steps after it): ${s.total} in all (80 lance + 36 + 72)`],
      ];
    },
  },

  // ---- Sweep Lance x Prism Burst (stars on bodies the lance has knocked back)
  'lance-prism': {
    title: 'Sweep Lance x Prism Burst',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, lance, stars } = window.__T, out = {};
      const p = fresh({ gun: 'heat', alt: 'rainbow' }), es = [60, 76].map(dx => robot(dx));
      const x0 = es.map(e => +e.x.toFixed(1));
      lance(p);
      const h0 = es.map(hurt), lit = !!(A.game.floor.beams[0] && A.game.floor.beams[0].lance);
      swap();
      stars(5); for (let i = 0; i < 30; i++) step(1);
      const h5 = es.map(hurt);
      stars(1); for (let i = 0; i < 30; i++) step(1);
      out.pair = { h0, x0, x1: es.map(e => +e.x.toFixed(1)), lit, five: es.map((e, k) => +(h5[k] - h0[k]).toFixed(2)), burst: es.map((e, k) => +(hurt(e) - h5[k]).toFixed(2)), total: es.map(hurt) };
      return out;
    }),
    check: r => {
      const s = r.pair;
      return [
        [s.x1[0] - s.x0[0] === 22 && s.five.join() === '70,0' && s.burst[0] === 14 && s.burst[1] > 0 && s.burst[1] % 14 === 0, `the lance knocks both bodies back 22 px; five ordinary stars then hit the first for ${s.five[0]}, and the sixth bursts on it for ${s.burst[0]} once while its six pass through it: ${s.burst[1] / 14} of them reach the second (${s.burst[1]})`],
      ];
    },
  },

  // ---- Sweep Lance x Latch Bomb
  'lance-bomb': {
    title: 'Sweep Lance x Latch Bomb',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, pin, lance } = window.__T, out = {};
      // lance first, then the bomb on the knocked-back body
      { const p = fresh({ gun: 'heat', alt: 'acid' }), e = robot(50);
        const x0 = +e.x.toFixed(1);
        lance(p);
        const h0 = hurt(e), x1 = +e.x.toFixed(1), globs0 = hurt(e);
        swap(); window.__T.fireUntil('acid');
        let stuck = 1; while (!e.latch && stuck < 80) { step(1); stuck++; }
        const stuckAt = window.__T.t, gap = Math.abs(e.x + e.latch.ox - e.latch.x), globs = hurt(e) - globs0;
        let burst = null, dBurst = null;
        for (let i = 0; i < 80 && burst === null; i++) { const h = e.hp, had = !!e.latch; step(1); if (had && !e.latch) { burst = window.__T.t; dBurst = +(h - e.hp).toFixed(2); } }
        out.lanceFirst = { h0, x0, x1, stuck, stuckAt, gap: +gap.toFixed(2), globs, burst, fuse: burst - stuckAt, dBurst, puddle: A.game.floor.puddles[0] ? +A.game.floor.puddles[0].x.toFixed(1) : null, puddles: A.game.floor.puddles.length, total: hurt(e) };
      }
      // bomb first: when does the lance fire?
      { const p = fresh({ gun: 'acid', alt: 'heat' }), e = robot(60);
        step(1, true); let stuck = 1; while (!e.latch && stuck < 60) { step(1); stuck++; }
        const stuckAt = window.__T.t; swap();
        let burst = null, beam = null, n = 0;
        while (beam === null && n < 240) { const had = !!e.latch; step(1, true); pin(p); n++; if (had && !e.latch && burst === null) burst = window.__T.t; if (p.charge >= 1) { step(1); pin(p); beam = window.__T.t; } }
        out.bombFirst = { stuckAt, burst, beam, lanceAfterBurst: beam - burst };
      }
      return out;
    }),
    check: r => {
      const l = r.lanceFirst, b = r.bombFirst;
      return [
        [l.x1 - l.x0 === 22 && l.gap < 1 && l.globs === 30 && l.fuse >= 46 && l.fuse <= 50 && l.dBurst === 20 && l.puddles === 1, `the lance knocks the body back ${l.x1 - l.x0} px; the three globs then hit it for ${l.globs}, the first sticks (${l.gap} px off its carrier) and bursts ${l.fuse} steps later for ${l.dBurst}; the puddle is left under the new position (x ${l.puddle}, the body is at x ${l.x1})`],
        [b.beam < b.burst, `bomb first: the lance's charge cannot start until the Acid's cooldown is over and then takes 60 steps, so the beam comes at step ${b.beam}, ${b.lanceAfterBurst} steps ${b.lanceAfterBurst > 0 ? 'after' : 'before'} the bomb has burst (step ${b.burst})`],
      ];
    },
  },

  // ---- Sweep Lance x Event Horizon
  'lance-horizon': {
    title: 'Sweep Lance x Event Horizon',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, pin, lance, voidShot, orbVoid } = window.__T, out = {};
      // lance first, then the Horizon on the knocked-back body
      { const p = fresh({ gun: 'heat', alt: 'void' }), e = robot(60);
        const x0 = +e.x.toFixed(1);
        lance(p);
        const h0 = hurt(e), x1 = +e.x.toFixed(1); swap();
        voidShot(p);
        let held = null, collapse = null;
        for (let i = 0; i < 220 && collapse === null; i++) { const had = !!orbVoid(); step(1); const o = orbVoid(); if (o && e.horizon === o && held === null) held = window.__T.t; if (had && !o) collapse = window.__T.t; }
        out.lanceFirst = { h0, x0, x1, held, collapse, collapseDmg: +(hurt(e) - h0).toFixed(2) };
      }
      // Horizon first: when does the lance fire?
      { const p = fresh({ gun: 'void', alt: 'heat' }), e = robot(60);
        voidShot(p); const rel = window.__T.t; swap();
        let collapse = null, beam = null, n = 0;
        while (beam === null && n < 240) { const had = !!orbVoid(); step(1, true); pin(p); n++; if (had && !orbVoid() && collapse === null) collapse = window.__T.t; if (p.charge >= 1) { step(1); pin(p); beam = window.__T.t; } }
        out.voidFirst = { rel, collapse, beam, after: beam - collapse };
      }
      return out;
    }),
    check: r => {
      const l = r.lanceFirst, v = r.voidFirst;
      return [
        [l.x1 - l.x0 === 22 && l.held !== null && l.collapseDmg === 100, `the lance knocks the body back ${l.x1 - l.x0} px; the Horizon then pulls it in, holds it (from step ${l.held}) and collapses for ${l.collapseDmg}`],
        [v.beam < v.collapse, `Horizon first: the lance's charge cannot start until the Horizon's cooldown is over, so the beam comes at step ${v.beam - v.rel} after the shot, ${v.after} steps ${v.after > 0 ? 'after' : 'before'} the collapse (step ${v.collapse - v.rel})`],
      ];
    },
  },

  // ---- Event Horizon x Stun Link
  'void-stun': {
    title: 'Event Horizon x Stun Link',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, voidShot, orbVoid } = window.__T, out = {};
      const p = fresh({ gun: 'void', alt: 'arc' }), es = [60, 90].map(dx => robot(dx));
      voidShot(p); const rel = window.__T.t;
      let heldAt = null; for (let s = 0; s < 90 && heldAt === null; s++) { step(1); if (es.every(e => e.horizon)) heldAt = window.__T.t - rel; }
      swap(); step(1, true);
      const chain = p.arc ? p.arc.chain.map(e => es.indexOf(e)) : [], stun = es.map(e => +e.stun.toFixed(3)), heldNow = es.map(e => !!e.horizon), hZap = es.map(hurt), zapAt = window.__T.t - rel;
      let collapse = null, stunAtCollapse = null;
      for (let s = 0; s < 120 && collapse === null; s++) { const had = !!orbVoid(); step(1); if (had && !orbVoid()) { collapse = window.__T.t - rel; stunAtCollapse = es.map(e => +e.stun.toFixed(3)); } }
      out.zapped = { heldAt, zapAt, chain, stun, heldNow, collapse, hZap, stunAtCollapse, collapseDmg: es.map((e, k) => +(hurt(e) - hZap[k]).toFixed(2)) };
      return out;
    }),
    check: r => {
      const s = r.zapped;
      return [
        [s.heldAt !== null && s.chain.length === 2 && s.heldNow.every(Boolean), `the Arc chains through both held robots (held from step ${s.heldAt}; zapped at step ${s.zapAt}, chain ${s.chain.join(',')})`],
        [s.stun[1] > .9 && s.collapseDmg.join() === '120,120', `the far end is stunned ${s.stun[1]} s and the collapse still counts both (${s.collapseDmg.join(' / ')} from the collapse)`],
        [s.stunAtCollapse[1] > .3 && s.stunAtCollapse[1] < .9, `the hold's own short stuns do not cut the Stun Link's: the far end still has ${s.stunAtCollapse[1]} s at the collapse (step ${s.collapse})`],
      ];
    },
  },

  // ---- Event Horizon x Point Blank
  'void-point': {
    title: 'Event Horizon x Point Blank',
    run: page => page.evaluate(() => {
      const { A, fresh, swap, robot, hurt, voidShot, collapse, sparkRun } = window.__T, out = {};
      const p = fresh({ gun: 'void', alt: 'spark' }), e = robot(60);
      voidShot(p); const rel = window.__T.t;
      const col = collapse(); swap();
      const r = sparkRun(e, 80);
      out.spark = { rel, collapse: col, volleys: r.volleys, total: hurt(e) };
      return out;
    }),
    check: r => {
      const s = r.spark, v = s.volleys, first = v[0] ? v[0].at - s.rel : null;
      return [
        [v.length > 0 && v.every(x => Math.abs(x.dmg - ramp(x.d)) <= 12), `every volley obeys the ramp for its distance (${v.map(x => `${x.d} px: ${x.dmg}`).join(', ')})`],
        [v.some(x => x.at - s.rel < s.collapse - s.rel), `the first volley is at step ${first} after the Horizon shot and the collapse at step ${s.collapse - s.rel}`],
      ];
    },
  },

  // ---- Event Horizon x Prism Burst
  'void-prism': {
    title: 'Event Horizon x Prism Burst',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, voidShot, collapse, stars } = window.__T, out = {};
      // what can happen in play: the stars arrive after the collapse
      { const p = fresh({ gun: 'void', alt: 'rainbow' }), es = [60, 76].map(dx => robot(dx));
        voidShot(p); const rel = window.__T.t;
        const col = collapse(); swap();
        const s5 = stars(5); for (let i = 0; i < 30; i++) step(1);
        const h5 = es.map(hurt), d5 = es.map((e, k) => +(h5[k] - 120).toFixed(2));
        stars(1); for (let i = 0; i < 30; i++) step(1);
        out.play = { rel, collapse: col, firstStar: s5.first - rel, five: d5, burst: es.map((e, k) => +(hurt(e) - h5[k]).toFixed(2)), totals: es.map(hurt) };
      }
      // what the rules say if a burst star did land inside the hold (it cannot be fired there: see the check)
      { const p = fresh({ gun: 'void' }), es = [60, 76].map(dx => robot(dx));
        voidShot(p);
        let heldAt = null; for (let s = 0; s < 90 && heldAt === null; s++) { step(1); if (es.every(e => e.horizon)) heldAt = window.__T.t; }
        const b = A.enemyBox(es[0]);
        A.game.bullets.push({ x: b.x - 30, y: b.y + 8, w: 10, h: 10, vx: 280, vy: 0, dirX: 1, dirY: 0, life: 2, age: 0, kind: 'star', damage: 14, bounces: 1, hue: 2, range: 300, tier: 3, travel: 0, burst: true });
        let splitAt = null; const hits = es.map(() => 0);
        for (let s = 0; s < 120; s++) {
          const had = !!window.__T.orbVoid(), hp0 = es.map(e => e.hp);
          step(1);
          if (had && !window.__T.orbVoid()) break;
          es.forEach((e, k) => { hits[k] += hp0[k] - e.hp; });
          if (splitAt === null && A.game.bullets.filter(q => q.kind === 'star').length === 6) splitAt = window.__T.t;
        }
        out.injected = { heldAt, splitAt, hits: hits.map(v => +v.toFixed(2)), totals: es.map(hurt) };
      }
      return out;
    }),
    check: r => {
      const s = r.play, j = r.injected;
      return [
        [s.five.join() === '70,0' && s.burst[0] === 14 && s.burst[1] > 0 && s.burst[1] % 14 === 0 && s.totals.every(t => t >= 120), `after the collapse five ordinary stars hit the first body for ${s.five[0]} and the sixth bursts on it for ${s.burst[0]} once; ${s.burst[1] / 14} of its six reach the second (${s.burst[1]}); the collapse still counted both (${s.totals.join(' / ')} in all)`],
        [s.firstStar < s.collapse - s.rel, `the first star is at step ${s.firstStar} after the Horizon shot and the collapse at step ${s.collapse - s.rel}`],
        [null, `note: a burst star put inside the hold by hand (not reachable by firing) deals ${j.hits[0]} once to the held body it bursts on, ${j.hits[1]} to the other held body through its six, and the collapse still counts both (${j.totals.join(' / ')} in all)`],
      ];
    },
  },

  // ---- Event Horizon x Latch Bomb
  'void-bomb': {
    title: 'Event Horizon x Latch Bomb',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, pin, voidShot, orbVoid } = window.__T, out = {};
      // Horizon first, then the bomb
      { const p = fresh({ gun: 'void', alt: 'acid' }), es = [60, 76].map(dx => robot(dx));
        voidShot(p); const rel = window.__T.t;
        let collapse = null; for (let i = 0; i < 200 && collapse === null; i++) { const had = !!orbVoid(); step(1); if (had && !orbVoid()) collapse = window.__T.t - rel; }
        swap(); window.__T.fireUntil('acid'); const globAt = window.__T.t - rel;
        let stuck = 0; while (!es.some(e => e.latch) && stuck < 60) { step(1); stuck++; }
        const stuckAt = window.__T.t - rel, which = es.findIndex(e => e.latch), hStuck = es.map(hurt);
        let burst = null, dBurst = null;
        for (let i = 0; i < 80 && burst === null; i++) { const h = es.map(e => e.hp), had = es.some(e => e.latch); step(1); if (had && !es.some(e => e.latch)) { burst = window.__T.t - rel; dBurst = es.map((e, k) => +(h[k] - e.hp).toFixed(2)); } }
        out.voidFirst = { rel, collapse, globAt, stuckAt, which, hStuck, burst, dBurst, totals: es.map(hurt), puddles: A.game.floor.puddles.length };
      }
      // bomb first, then the Horizon
      { const p = fresh({ gun: 'acid', alt: 'void' }), es = [60, 76].map(dx => robot(dx));
        step(1, true); let stuck = 1; while (!es[0].latch && stuck < 60) { step(1); stuck++; }
        const stuckAt = window.__T.t; swap();
        let burst = null, rel = null, n = 0, dBurst = null;
        while (rel === null && n < 240) {
          const h = es.map(e => e.hp), had = es.some(e => e.latch);
          step(1, true); pin(p); n++;
          if (had && !es.some(e => e.latch) && burst === null) { burst = window.__T.t; dBurst = es.map((e, k) => +(h[k] - e.hp).toFixed(2)); }
          if (p.charge >= 1) { step(1); pin(p); rel = window.__T.t; }
        }
        let collapse = null, dC = null;
        for (let i = 0; i < 200 && collapse === null; i++) { const h = es.map(e => e.hp), had = !!orbVoid(); step(1); if (had && !orbVoid()) { collapse = window.__T.t; dC = es.map((e, k) => +(h[k] - e.hp).toFixed(2)); } }
        out.bombFirst = { stuckAt, burst, dBurst, rel, collapse, dC, totals: es.map(hurt) };
      }
      return out;
    }),
    check: r => {
      const v = r.voidFirst, b = r.bombFirst;
      return [
        [v.stuckAt < v.collapse, `the first glob leaves at step ${v.globAt} after the Horizon shot and the collapse is at step ${v.collapse}; it sticks at step ${v.stuckAt}`],
        [v.which === 0 && v.dBurst.join() === '20,20' && v.puddles === 1, `after the collapse the bomb works as usual: it sticks to the first body at step ${v.stuckAt} and bursts at step ${v.burst} for ${v.dBurst.join(' / ')} on the two bodies 16 px apart, ${v.puddles} puddle`],
        [b.burst > b.rel, `bomb first: the bomb bursts at step ${b.burst} and the orb is released at step ${b.rel}`],
        [b.dC.join() === '120,120', `the collapse is unaffected by the earlier burst (${b.dC.join(' / ')}; the bomb had done ${b.dBurst.join(' / ')} at step ${b.burst})`],
      ];
    },
  },

  // ---- Event Horizon x Merge
  'void-merge': {
    title: 'Event Horizon x Merge',
    run: page => page.evaluate(() => {
      const { A, fresh, swap, robot, hurt, voidShot, collapse, orb } = window.__T, out = {};
      const p = fresh({ gun: 'void', alt: 'plasma' }), e = robot(40, { lo: 0, hi: 1000 });
      voidShot(p); const rel = window.__T.t;
      const col = collapse(); swap();
      const a = orb(e), b = orb(e);
      out.pair = { rel, collapse: col, a, b, age: b.hit - a.hit, total: hurt(e) };
      return out;
    }),
    check: r => {
      const s = r.pair;
      return [
        [s.a.hit - s.rel < s.collapse - s.rel, `the first orb lands at step ${s.a.hit - s.rel} after the Horizon shot and the collapse is at step ${s.collapse - s.rel}`],
        [s.b.merged && s.age <= 60 && s.total === 208, `after the collapse the two orbs merge as usual (the second lands ${s.age} steps after the first): ${s.total} in all (100 collapse + 36 + 72)`],
      ];
    },
  },

  // ---- Latch Bomb x Merge
  'bomb-merge': {
    title: 'Latch Bomb x Merge',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, orb } = window.__T, out = {};
      const p = fresh({ gun: 'acid', alt: 'plasma' }), e = robot(40, { lo: 0, hi: 1000 }), o = robot(70, { lo: 0, hi: 1000 });
      window.__T.watch.push(o);
      step(1, true); let stuck = 1; while (!e.latch && stuck < 60) { step(1); stuck++; }
      const stuckAt = window.__T.t, hGlobs = hurt(e); swap();
      const a = orb(e);
      let burst = null, dBurst = null, dOther = null, markedAtBurst = null;
      for (let i = 0; i < 80 && burst === null; i++) { const h = e.hp, ho = o.hp, had = !!e.latch; step(1, true); if (had && !e.latch) { burst = window.__T.t; dBurst = +(h - e.hp).toFixed(2); dOther = +(ho - o.hp).toFixed(2); markedAtBurst = e.plasmaAt !== undefined; } }
      const hBurst = hurt(e);
      const b = orb(e);
      out.pair = { stuckAt, hGlobs, a, burst, dBurst, dOther, markedAtBurst, hBurst, b, age: b.hit - a.hit, total: hurt(e), merged: +(hurt(e) - hBurst).toFixed(2), other: hurt(o), otherLog: window.__T.log.filter(r => r[1] === 0).map(r => [r[0], r[2]]) };
      return out;
    }),
    check: r => {
      const s = r.pair;
      return [
        [s.a.hit < s.burst && s.markedAtBurst, `the first orb marks the carrier while the bomb is on it (lands at step ${s.a.hit}, the bomb bursts at step ${s.burst}; still marked at the burst: ${s.markedAtBurst})`],
        [s.dBurst === 20 && s.burst - s.stuckAt >= 46 && s.burst - s.stuckAt <= 50, `the bomb bursts ${s.burst - s.stuckAt} steps after it stuck, for ${s.dBurst}, and leaves the mark alone`],
        [s.b.merged && s.age <= 60 && s.hBurst === 86 && s.merged >= 72 && s.merged <= 74 && (s.merged - 72) % .5 === 0 && s.other >= 36 && (s.other - 36) % 18 === 0,
          `the next orb still merges (lands ${s.age} steps after the mark): ${s.hBurst} on the carrier up to the burst (30 globs + 36 mark + 20 bomb) and ${s.merged} from the merged orb on (72) plus ${f1(s.merged - 72)} from the puddle; the robot 30 px away takes ${s.other} (${s.otherLog.map(x => `${x[1]} at step ${x[0]}`).join(', ')}: a split half of 18 and the 36 blast)`],
      ];
    },
  },

  // ---- Latch Bomb x Stun Link
  'bomb-stun': {
    title: 'Latch Bomb x Stun Link',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt } = window.__T, out = {};
      const p = fresh({ gun: 'acid', alt: 'arc' }), e = robot(60);
      step(1, true); let stuck = 1; while (!e.latch && stuck < 60) { step(1); stuck++; }
      const stuckAt = window.__T.t, hGlobs = hurt(e); swap(); step(1, true);
      const stun = +e.stun.toFixed(3), hZap = hurt(e);
      let burst = null, monotone = true, tPrev = e.latch.t, dBurst = null, stunAtBurst = null;
      for (let i = 0; i < 80 && burst === null; i++) { const h = e.hp, had = !!e.latch; step(1); if (e.latch) { if (e.latch.t > tPrev + 1e-9) monotone = false; tPrev = e.latch.t; } else if (had) { burst = window.__T.t; dBurst = +(h - e.hp).toFixed(2); stunAtBurst = +e.stun.toFixed(3); } }
      out.pair = { stuckAt, hGlobs, stun, hZap, burst, fuse: burst - stuckAt, monotone, dBurst, stunAtBurst, total: hurt(e) };
      return out;
    }),
    check: r => {
      const s = r.pair;
      return [
        [s.stun > .9 && s.monotone, `the Arc stuns the carrier for ${s.stun} s and the fuse keeps burning through it (fuse never paused: ${s.monotone})`],
        [s.fuse >= 46 && s.fuse <= 50 && s.dBurst === 20 && s.total >= 56.4 && (s.total - 56.4) % .5 === 0, `the bomb bursts on time (${s.fuse} steps after it stuck, carrier still stunned ${s.stunAtBurst} s) for ${s.dBurst}: ${s.total} in all (30 globs + 6.4 Arc + 20 bomb + ${s.total - 56.4} puddle)`],
      ];
    },
  },

  // ---- Latch Bomb x Prism Burst: stars on a carrier
  'bomb-prism': {
    title: 'Latch Bomb x Prism Burst',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt } = window.__T, out = {};
      const p = fresh({ gun: 'acid', alt: 'rainbow' }), e = robot(60);
      step(1, true); let stuck = 1; while (!e.latch && stuck < 60) { step(1); stuck++; }
      const stuckAt = window.__T.t, hGlobs = hurt(e); swap();
      let bursts = 0, was = true, burstAt = null, dBurst = null;
      for (let i = 0; i < 110; i++) { const h = e.hp; step(1, true); if (was && !e.latch) { bursts++; burstAt = window.__T.t; dBurst = +(h - e.hp).toFixed(2); } was = !!e.latch; }
      for (let i = 0; i < 30; i++) step(1);
      out.prism = { stuckAt, hGlobs, bursts, burstAt, fuse: burstAt - stuckAt, dBurst, stars: p.starN, total: hurt(e), puddles: A.game.floor.puddles.length };
      return out;
    }),
    check: r => {
      const s = r.prism;
      return [
        [s.bursts === 1 && s.fuse >= 46 && s.fuse <= 50 && s.dBurst === 20 && s.puddles === 1, `stars on a carrier neither add a bomb nor set one off early: ${s.bursts} burst ${s.fuse} steps after it stuck, for ${s.dBurst}, ${s.puddles} puddle; ${s.stars} stars in all, ${s.total} damage (30 globs + ${s.stars} x 14 + 20 + ${f1(s.total - 30 - s.stars * 14 - 20)} puddle)`],
      ];
    },
  },

  // ---- Latch Bomb x Point Blank: Spark volleys on a carrier
  'bomb-point': {
    title: 'Latch Bomb x Point Blank',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, sparkRun } = window.__T, out = {};
      const p = fresh({ gun: 'acid', alt: 'spark' }), e = robot(60);
      step(1, true); let stuck = 1; while (!e.latch && stuck < 60) { step(1); stuck++; }
      const stuckAt = window.__T.t, hGlobs = hurt(e); swap();
      const r = sparkRun(e, 100);
      out.spark = { stuckAt, hGlobs, volleys: r.volleys, burstAt: r.burstAt, fuse: r.burstAt - stuckAt, dBurst: r.dBurst, total: hurt(e), puddles: A.game.floor.puddles.length };
      return out;
    }),
    check: r => {
      const s = r.spark;
      return [
        [s.volleys.length >= 2 && s.volleys.every(v => Math.abs(v.dmg - ramp(v.d)) <= 12), `every volley on the carrier obeys the ramp (${s.volleys.map(v => `${v.d} px: ${v.dmg}`).join(', ')})`],
        [s.fuse >= 46 && s.fuse <= 50 && s.dBurst === 20 && s.puddles === 1, `the volleys neither add a bomb nor set one off early: it bursts ${s.fuse} steps after it stuck, for ${s.dBurst}, ${s.puddles} puddle`],
      ];
    },
  },

  // ---- Stun Link x Point Blank
  'stun-point': {
    title: 'Stun Link x Point Blank',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, sparkRun } = window.__T, out = {};
      const p = fresh({ gun: 'arc', alt: 'spark' }), e = robot(20);
      step(1, true);
      const stun = +e.stun.toFixed(3), h0 = hurt(e), t0 = window.__T.t; swap();
      const r = sparkRun(e, 80);
      out.spark = { stun, h0, t0, volleys: r.volleys, total: hurt(e) };
      return out;
    }),
    check: r => {
      const s = r.spark, inside = s.volleys.filter(v => v.at - s.t0 <= 60);
      return [
        [s.volleys.length >= 2 && s.volleys.every(v => v.d <= 40 && v.dmg === 100), `every volley lands at point-blank range and does 100 (${s.volleys.map(v => `${v.d} px: ${v.dmg}`).join(', ')})`],
        [inside.length >= 2, `${inside.length} of the ${s.volleys.length} volleys land inside the one second of stun (at steps ${inside.map(v => v.at - s.t0).join(', ')} after the zap): ${inside.reduce((a, v) => a + v.dmg, 0)} damage from ${s.h0} on`],
      ];
    },
  },

  // ---- Stun Link x Merge
  'stun-merge': {
    title: 'Stun Link x Merge',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, orb } = window.__T, out = {};
      const p = fresh({ gun: 'plasma', alt: 'arc' }), e = robot(40, { lo: 0, hi: 1000 });
      step(1, true); while (hurt(e) === 0) step(1);
      const markAt = window.__T.t, h0 = hurt(e); swap(); step(1, true);
      const stun = +e.stun.toFixed(3), marked = e.plasmaAt !== undefined, h1 = hurt(e); swap();
      const r = orb(e);
      out.pair = { markAt, h0, stun, marked, h1, r, age: r.hit - markAt, total: hurt(e) };
      return out;
    }),
    check: r => {
      const s = r.pair;
      return [
        [s.marked && s.r.merged && s.age <= 60 && s.total === 114.4, `the Arc stuns the marked robot (${s.stun} s, still marked ${s.marked}) and the next orb merges with the mark (lands ${s.age} steps after it): ${s.total} in all (36 mark + 6.4 Arc + 72 merge)`],
      ];
    },
  },

  // ---- Stun Link x Prism Burst (the sixth star bursts on a robot the Arc has just stunned)
  'stun-prism': {
    title: 'Stun Link x Prism Burst',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, stars } = window.__T, out = {};
      const p = fresh({ gun: 'rainbow', alt: 'arc' }), es = [44, 60].map(dx => robot(dx));
      stars(5); for (let i = 0; i < 30; i++) step(1);
      const h5 = es.map(hurt);
      swap(); step(1, true);
      const chain = p.arc ? p.arc.chain.map(e => es.indexOf(e)) : [], s0 = es.map(e => +e.stun.toFixed(3)), z = es.map(hurt), zapAt = window.__T.t;
      swap();
      const s6 = stars(1); for (let i = 0; i < 30; i++) step(1);
      out.pair = { five: h5, chain, s0, z, zapAt, starAt: s6.first, burst: es.map((e, k) => +(hurt(e) - z[k]).toFixed(2)), stunAfter: es.map(e => +e.stun.toFixed(3)), total: es.map(hurt) };
      return out;
    }),
    check: r => {
      const s = r.pair;
      return [
        [s.chain.join() === '0,1' && s.s0[1] > .9 && s.starAt - s.zapAt <= 50, `the Arc stuns the far end (chain ${s.chain.join(',')}, ${s.s0[1]} s) and the sixth star leaves ${s.starAt - s.zapAt} steps later, so it lands inside that second`],
        [s.five.join() === '70,0' && s.burst[0] === 14 && s.burst[1] > 0 && s.burst[1] % 14 === 0 && s.stunAfter[1] > 0, `the burst star deals ${s.burst[0]} once to the body it bursts on and its six pass through it: ${s.burst[1] / 14} of them hit the stunned far end (${s.burst[1]}), which keeps its stun (${s.stunAfter[1]} s left)`],
      ];
    },
  },

  // ---- Merge x Prism Burst: a star on a marked body
  'merge-prism': {
    title: 'Merge x Prism Burst',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, orb, stars } = window.__T, out = {};
      const p = fresh({ gun: 'plasma', alt: 'rainbow' }), e = robot(40, { lo: 0, hi: 1000 });
      step(1, true); while (hurt(e) === 0) step(1);
      const markAt = window.__T.t, h0 = hurt(e); swap();
      const s = stars(1); for (let i = 0; i < 6; i++) step(1);
      const h1 = hurt(e), marked = e.plasmaAt !== undefined; swap();
      const r = orb(e);
      out.pair = { markAt, h0, starAt: s.first, h1, marked, r, age: r.hit - markAt, total: hurt(e) };
      return out;
    }),
    check: r => {
      const s = r.pair;
      return [
        [s.marked && s.r.merged && s.age <= 60 && s.total === 122, `a star on a marked robot is an ordinary hit (${s.h1 - s.h0}) and leaves the mark (${s.marked}); the next orb merges with it (lands ${s.age} steps after the mark): ${s.total} in all (36 + 14 + 72)`],
        [null, `note: only one star fits: the mark lasts 60 steps, the Rainbow may fire again 11 steps after its first star, and the Plasma 34 steps after its own shot`],
      ];
    },
  },

  // ---- Merge x Point Blank: a Spark volley on a marked body
  'merge-point': {
    title: 'Merge x Point Blank',
    run: page => page.evaluate(() => {
      const { A, fresh, step, swap, robot, hurt, orb, volley } = window.__T, out = {};
      const p = fresh({ gun: 'plasma', alt: 'spark' }), e = robot(40, { lo: 0, hi: 1000 });
      step(1, true); while (hurt(e) === 0) step(1);
      const markAt = window.__T.t, h0 = hurt(e); swap();
      const v = volley(e); const h1 = hurt(e), marked = e.plasmaAt !== undefined; swap();
      const r = orb(e);
      out.pair = { markAt, h0, v, h1, marked, r, age: r.hit - markAt, total: hurt(e) };
      return out;
    }),
    check: r => {
      const s = r.pair;
      return [
        [s.v.dmg === 100 && s.marked && s.h1 - s.h0 === 100, `a Spark volley on a marked robot is an ordinary hit (${s.h1 - s.h0} at ${s.v.d} px) and leaves the mark (${s.marked})`],
        [s.r.merged && s.age <= 60, `the next orb ${s.r.merged ? 'still merges' : 'no longer merges'}: it lands ${s.age} steps after the mark, ${s.age === null ? '?' : s.age - 60} steps after the mark has expired: ${s.total} in all (36 mark + 100 volley + 36 orb)`],
        [null, `note: ${s.age} steps is the earliest possible: the Plasma may fire again 34 steps after its own shot, the Spark 30 steps after its volley, and the orb needs 12 steps to fly, while the mark was made 12 steps after the first shot; a Rainbow star between the two orbs fits (50 steps, see Merge x Prism Burst)`],
      ];
    },
  },

  // ---- Point Blank x Prism Burst: the ramp is Spark-only
  'point-prism': {
    title: 'Point Blank x Prism Burst',
    run: page => page.evaluate(() => {
      const { A, fresh, step, robot, hurt, stars, volley } = window.__T, out = {};
      { const p = fresh({ gun: 'rainbow' }), e = robot(40);
        stars(5); for (let i = 0; i < 20; i++) step(1);
        const h5 = hurt(e), d = window.__T.muzzleDist(e);
        stars(1); const kids = window.__T.children(20);
        out.star = { d, five: h5, burst: +(hurt(e) - h5).toFixed(2), kids, total: hurt(e) }; }
      { const p = fresh({ gun: 'spark' }), e = robot(40); out.spark = volley(e); }
      return out;
    }),
    check: r => {
      const s = r.star, v = r.spark;
      return [
        [s.five === 70 && s.burst === 14 && s.kids === 6 && v.dmg === 100, `the two do not touch: at ${s.d} px a burst star does ${s.burst} (not doubled) and its ${s.kids} children pass through the body they came from; a Spark volley at ${v.d} px does ${v.dmg}`],
      ];
    },
  },
};

(async () => {
  const file = path.resolve(process.argv[2] || '/home/user/playwright-mcp/aurel/AUREL APEX 29.html');
  const only = (process.env.W6 || '').split(',').filter(Boolean);
  const browser = await launch();
  const { page, errors } = await open(browser, file);
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await page.evaluate(install);
  let held = 0, findings = 0, notes = 0; const all = {}, tally = {};
  for (const [name, g] of Object.entries(PAIRS)) {
    if (only.length && !only.includes(name)) continue;
    let r, checks;
    try { r = await g.run(page); checks = g.check(r); }
    catch (e) { checks = [[false, 'threw: ' + String(e.message).split('\n')[0]]]; }
    all[name] = r;
    let h = 0, f = 0;
    console.log(`${g.title}`);
    for (const [ok, msg] of checks) {
      if (ok === null) { notes++; console.log(`  note    ${msg}`); continue; }
      if (ok) { held++; h++; } else { findings++; f++; }
      console.log(`  ${ok ? 'ok     ' : 'FINDING'} ${msg}`);
    }
    tally[name] = { held: h, findings: f };
  }
  if (process.env.W6_JSON) fs.writeFileSync(process.env.W6_JSON, JSON.stringify(all, null, 1));
  console.log(`${path.basename(file)}: ${held} held, ${findings} findings, ${notes} notes; page errors: ${errors.length ? errors.join(' || ') : 'none'}`);
  console.log('per section: ' + Object.entries(tally).map(([k, v]) => `${k} ${v.held}/${v.findings}`).join(', '));
  await browser.close();
  process.exit(0);
})().catch(e => { console.error('FAILED:', String(e.stack || e.message).split('\n').slice(0, 12).join('\n')); process.exit(1); });
