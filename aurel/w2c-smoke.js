#!/usr/bin/env node
// W2c smoke test: curves for Plasma, Rainbow and Void, read from the real code with stubbed game state.
//   node w2c-smoke.js ["AUREL APEX 17.html"]
// Every weaving shot keeps a plain path (bx/by: the path it would have taken in patch 16) and is drawn
// around it. The tests compare each weaving shot with the plain shot in the same stubbed world:
//   Plasma   the swing is purely sideways, under 8px, and the first contact with any enemy is the plain one
//            (the swing is gone 4px before the orb can touch); floor, ceiling and gates end it on the plain step
//   Rainbow  no weave below Power 10; from Power 10 chevrons with straight legs; bounces and gates happen on
//            the plain path and the weave never jumps or pokes through a surface
//   Void     the corkscrew is under 8px, the anchor is the plain one, and the collapse lands on the plain point
const fs = require('fs');
const path = require('path');

const file = path.resolve(process.argv[2] || path.join(__dirname, 'AUREL APEX 17.html'));
const html = fs.readFileSync(file, 'utf8');
const src = html.split(/<script[^>]*>/).slice(1).map(s => s.split('</script>')[0]).sort((a, b) => b.length - a.length)[0];

let pass = 0, fail = 0;
const ok = (cond, msg) => { cond ? pass++ : (fail++, console.log('  FAIL ' + msg)); };
const near = (a, b, eps, msg) => ok(Math.abs(a - b) <= eps, `${msg} (got ${a}, want ${b} +/- ${eps})`);
const section = name => console.log('  -- ' + name);

function bodyBrace(text, from) {
  let depth = 0, i = text.indexOf('{', from);
  const start = i;
  for (; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return [start, i];
  }
  throw new Error('unbalanced braces');
}
function extractFunction(name) {
  const m = new RegExp(`\\n      function ${name}\\(`).exec(src);
  if (!m) throw new Error(`function ${name} not found`);
  return src.slice(m.index + 1, bodyBrace(src, m.index + 1)[1] + 1);
}
function extractLine(prefix) {
  const at = src.indexOf(prefix);
  if (at < 0) throw new Error(`line not found: ${prefix}`);
  return src.slice(at, src.indexOf('\n', at));
}
function extractBlock(prefix, close) {
  const at = src.indexOf(prefix);
  if (at < 0) throw new Error(`block not found: ${prefix}`);
  return src.slice(at, src.indexOf(close, at) + close.length);
}
function make(name, deps, extra = '') {
  const keys = Object.keys(deps);
  // eslint-disable-next-line no-new-func
  return new Function(...keys, `${extractFunction(name)}\n${extra}\nreturn ${name};`)(...keys.map(k => deps[k]));
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const seededMath = r => { const m = Object.create(Math); m.random = () => r; return m; };
const FLOOR = 224, SHOT_TOP = 30, MUZZLE = [300, 206];
// W4e Merge: the two helpers updateBullets calls, taken from the real source (absent before patch 25).
const mergeSrc = /const plasmaMark = /.test(src) ? extractBlock('      const plasmaMark = ', '\n      };') + '\n' + extractBlock('      const plasmaBlast = ', '\n      };') : '';

if (!/\n      function gateFade\(/.test(src) || !/\n      function placeVoid\(/.test(src) || !/\n      function placeOnCurve\(/.test(src) || !/\n      function plasmaSwing\(/.test(src) || !/star: \{ amp: 2/.test(src)) {
  console.log(`${file}: this build has no W2c code (gateFade / placeOnCurve / placeVoid / plasmaSwing / CURVE.star missing)`);
  process.exit(1);
}

// ---- real constants and helpers ------------------------------------------------
const curveSrc = extractBlock('      const CURVE = {', '\n      };') + '\n' + extractLine('      const curveAmp = ') + '\n'
  + extractFunction('gateFade') + '\n' + extractFunction('curveEnv') + '\n' + extractFunction('curveOffset');
const compileCurve = (shotTop = SHOT_TOP, game = { floor: null, gate: null }) => new Function('POWER_LIVE', 'FLOOR', 'SHOT_TOP', 'game',
  `${curveSrc}\nreturn { CURVE, curveAmp, curveEnv, curveOffset, gateFade };`)(15, FLOOR, shotTop, game);
const { CURVE, curveAmp, curveOffset } = compileCurve();
const REAL = new Function(`
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const owns = () => false;
  const scene = { width: 960 };
  const SHOT_TOP = 30, FLOOR = 240;
  ${extractLine('      const POWER_LIVE = ')}
  ${extractLine('      const PROJ_THICK = ')}
  ${extractLine('      const powerTier = ')}
  ${extractLine('      const projThick = ')}
  ${extractBlock('      const WEAPONS = {', '};')}
  ${extractLine('      const SPARK_FAN = ')}
  ${extractLine('      const laserDamage = ')}
  ${extractLine('      const gunRange = ')}
  return { WEAPONS, SPARK_FAN, STAR_SPREAD, laserDamage, gunRange, powerTier, projThick };
`)();
const { WEAPONS, SPARK_FAN, STAR_SPREAD, laserDamage, gunRange, powerTier, projThick } = REAL;
const enemyBox = make('enemyBox', { SPECIES: { robot: { w: 20, h: 26 } } });
const enemyCenter = make('enemyCenter', { enemyBox });
const enemy = (cx, cy) => ({ species: 'robot', kind: 'walker', x: cx, y: cy - 13, alive: true, room: 0, lo: 0, hi: 1000 }); // e.x is the centre: a 20 x 26 box centred on (cx, cy)

section('curve helpers');
ok(CURVE.plasma.amp === 3 && CURVE.plasma.span === 4 && CURVE.plasma.wave === 120, 'Plasma: 3px + 4px by power, 120px wave');
ok(CURVE.star.amp === 2 && CURVE.star.span === 4 && CURVE.star.wave === 128, 'Rainbow: 2px + 4px by power, 128px wave');
ok(CURVE.void.amp === 3 && CURVE.void.span === 4 && CURVE.void.wave === 60, 'Void: 3px + 4px by power, 60px wave');
for (const power of [1, 2, 5, 9, 10, 14, 15, 20]) {
  ok(curveAmp(CURVE.plasma, power) < 8 && curveAmp(CURVE.star, power) < 8 && curveAmp(CURVE.void, power) < 8,
    `amplitude stays under 8px at power ${power} (plasma ${curveAmp(CURVE.plasma, power).toFixed(2)}, rainbow ${curveAmp(CURVE.star, power).toFixed(2)}, void ${curveAmp(CURVE.void, power).toFixed(2)})`);
}
near(curveAmp(CURVE.plasma, 1), 3, 1e-12, 'Plasma amplitude at Power 1');
near(curveAmp(CURVE.plasma, 15), 7, 1e-12, 'Plasma amplitude at Power 15');
near(curveAmp(CURVE.plasma, 20), 7, 1e-12, 'Plasma amplitude is capped at Power 15');
near(curveAmp(CURVE.star, 10), 2 + 4 * 9 / 14, 1e-12, 'Rainbow amplitude at Power 10 (where the weave starts)');
near(curveAmp(CURVE.star, 15), 6, 1e-12, 'Rainbow amplitude at Power 15');
near(curveAmp(CURVE.void, 1), 3, 1e-12, 'Void amplitude at Power 1');
near(curveAmp(CURVE.void, 15), 7, 1e-12, 'Void amplitude at Power 15');
{
  const g = { amp: 6, wave: 128, ramp: 40, fade: 8, gates: true, shape: 'chevron', by: 150, h: 5, bx: 300, w: 5, vx: 520, vy: 0 };
  const sine = { ...g, shape: undefined };
  const off = s => curveOffset(g, s);
  ok(off(0) === 0, 'the chevron leaves the muzzle on its line (offset 0 at s = 0)');
  near(off(20), 6 * .5 * (4 * 20 / 128 - 1), 1e-12, 'the 40px ramp: the first leg starts shallow');
  near(off(64), 6, 1e-12, 'chevron: a corner at +6px half a wavelength out');
  near(off(96), 0, 1e-12, 'chevron: crosses its line a quarter wavelength later');
  near(off(128), -6, 1e-12, 'chevron: the next corner is at -6px');
  near(off(192), 6, 1e-12, 'chevron: corners repeat every wavelength');
  near(off(127.999), off(128), 1e-3, 'chevron: no jump where the wave wraps around');
  near((off(100) - off(80)) / 20, -4 * 6 / 128, 1e-12, 'chevron: straight legs (constant slope)');
  ok(Math.abs(off(32) - curveOffset(sine, 32)) > 2 && Math.abs(off(80) - curveOffset(sine, 80)) > 2, 'chevron: not a sine (it differs from a sine of the same size by more than 2px)');
  ok([64, 128, 192].every(s => Math.abs(off(s)) === 6) && [32, 96, 160].every(s => off(s) === 0), 'chevron: sharp corners at the extremes, zero crossings on the line');
}
{
  // the envelope: ramp, floor, ceiling, gates
  const roomGate = { x: 420, w: 20, open: false }, farGate = { x: 800, w: 20, open: false };
  const withGame = (rooms, gate = { open: true, x: 900, w: 10 }, shotTop = SHOT_TOP) => compileCurve(shotTop, { floor: { rooms }, gate });
  const b = { amp: 7, wave: 120, ramp: 20, fade: 8, gates: true, by: 150, h: 9, bx: 300, w: 9, vx: 130, vy: 0 };
  const peak = (c, s, over = {}) => Math.abs(c.curveOffset({ ...b, phase: Math.PI / 2 - s * 2 * Math.PI / 120, ...over }, s));
  const open = withGame([]);
  near(peak(open, 10), 3.5, 1e-9, 'ramp: half depth 10px out');
  near(peak(open, 20), 7, 1e-9, 'ramp: full depth from 20px');
  near(peak(open, 60, { by: FLOOR - 9 - 4 }), 3.5, 1e-9, 'floor: half depth 4px above the floor');
  ok(peak(open, 60, { by: FLOOR - 9 }) === 0, 'floor: zero offset on the floor');
  ok(peak(open, 60, { by: SHOT_TOP }) === 0, 'ceiling: zero offset on the ceiling');
  near(peak(open, 60, { by: SHOT_TOP + 8 }), 7, 1e-9, 'ceiling: full depth 8px below the ceiling');
  const closed = withGame([{ gate: roomGate }, { gate: farGate }]);
  near(peak(withGame([{ gate: { ...farGate, open: true } }]), 60, { bx: 800 - 9 - 4 }), 7, 1e-9, 'gate: an open gate is not faded');
  near(peak(closed, 60, { bx: 420 - 9 - 4 }), 3.5, 1e-9, 'gate: half depth 4px before a closed gate');
  ok(peak(closed, 60, { bx: 420 - 9 }) === 0, 'gate: zero offset at a closed gate');
  near(peak(closed, 60, { bx: 420 - 9 - 8 }), 7, 1e-9, 'gate: full depth 8px before it');
  near(peak(withGame([{ gate: roomGate }], undefined, 8), 60, { bx: 420 - 9 - 4, by: 20 }), 7, 1e-9, 'gate: a shot passing above the gate (box bottom <= 33) is not faded');
  near(peak(closed, 60, { bx: 500 }), 7, 1e-9, 'gate: a gate behind the shot is not faded');
  near(peak(closed, 60, { bx: 300, vx: -130 }), 7, 1e-9, 'gate: a shot flying away from the gate is not faded');
  near(peak(closed, 60, { bx: 800 - 9 - 5 }), 7 * 5 / 8, 1e-9, 'gate: a closed gate ahead on the far side is faded');
  const left = withGame([{ gate: { x: 200, w: 20, open: false } }]);
  near(peak(left, 60, { bx: 220 + 4, vx: -130 }), 3.5, 1e-9, 'gate: half depth 4px before a closed gate on the left');
  ok(peak(left, 60, { bx: 220, vx: -130 }) === 0, 'gate: zero offset at a closed gate on the left');
  near(peak(left, 60, { bx: 300, vx: -130 }), 7, 1e-9, 'gate: a gate behind a leftward shot is not faded');
  near(peak(closed, 60, { bx: 420 - 9 - 4, vy: 130, vx: 0 }), 7, 1e-9, 'gate: a shot moving straight up or down is not faded');
  const exit = withGame([], { x: 700, w: 20, open: false });
  near(peak(exit, 60, { bx: 700 - 9 - 4 }), 3.5, 1e-9, 'exit gate: the closed exit gate is faded too');
  const noGates = compileCurve(SHOT_TOP, { floor: { rooms: [{ gate: roomGate }] }, gate: { open: true, x: 900, w: 10 } });
  near(peak(noGates, 60, { bx: 420 - 9 - 4, gates: false }), 7, 1e-9, 'a shot without b.gates (Acid, Red, Spark) ignores gates');
}

// ---- spawn ----------------------------------------------------------------------
section('spawn');
function fire(gun, power, voidCh = 1) {
  const game = { player: { x: 100, y: 40, w: 10, h: 16, face: 1, power, fireCd: 0, muzzle: 0, aim: 0, recoil: 0, voidCh }, bullets: [], particles: [], shake: 0 };
  const fireGun = make('fireGun', {
    game, Math: seededMath(.5), explicitAim: () => null, trackAim: () => {}, WEAPONS, SPARK_FAN, STAR_SPREAD, CURVE, curveAmp,
    laserDamage, gunRange, powerTier, projThick, Sound: { sfx() {} },
    awakeEnemies: () => [], enemyBox: e => e, boxDistance: () => 999, // W5: the Point Blank blast
 addHeat() {}, burst() {},
  });
  fireGun(gun);
  return game;
}
for (const power of [1, 15]) {
  const g = fire('plasma', power), b = g.bullets[0], orb = Math.max(5, projThick(powerTier(power)));
  ok(g.bullets.length === 1 && b.kind === 'plasma', `Plasma power ${power}: one orb`);
  ok(b.bx === b.x && b.by === b.y && b.w === orb && b.h === orb, `Plasma power ${power}: the plain path starts at the orb's box`);
  ok(b.amp === curveAmp(CURVE.plasma, power) && b.wave === 120 && b.ramp === 20 && b.fade === 8 && b.gates === true && b.close === 1, `Plasma power ${power}: amplitude, wave, ramp, fade and gate rule on the orb`);
  ok(Math.abs(b.damage - laserDamage(power) * WEAPONS.plasma.dmgMul) < 1e-12 && b.range === gunRange(power) * WEAPONS.plasma.rangeMul && b.speed === 130 && Math.abs(Math.hypot(b.vx, b.vy) - 130) < 1e-9, `Plasma power ${power}: damage, range and speed unchanged`);
  ok(Math.abs(g.player.fireCd - .55) < 1e-12, `Plasma power ${power}: fire interval unchanged`);
}
for (const power of [1, 5, 9, 10, 15, 20]) {
  const g = fire('rainbow', power), b = g.bullets[0], tier = powerTier(power);
  ok(g.bullets.length === 1 && b.kind === 'star', `Rainbow power ${power}: one star`);
  ok(Math.abs(b.damage - laserDamage(power) * WEAPONS.rainbow.dmgMul) < 1e-12 && b.range === gunRange(power) * WEAPONS.rainbow.rangeMul && Math.abs(Math.hypot(b.vx, b.vy) - (WEAPONS.rainbow.projectileSpeed || 280)) < 1e-9, `Rainbow power ${power}: damage, range and speed unchanged`);
  ok(b.bounces === (tier >= 2 ? 2 : 1) && Math.abs(g.player.fireCd - .18) < 1e-12, `Rainbow power ${power}: bounces and fire interval unchanged`);
  if (power < 10) ok(b.bx === undefined && b.by === undefined && !b.gates && !b.shape && b.amp === undefined, `Rainbow power ${power}: below Power 10 the star flies straight (no weave fields)`);
  else ok(b.bx === b.x && b.by === b.y && b.amp === curveAmp(CURVE.star, power) && b.wave === 128 && b.ramp === 40 && b.fade === 8 && b.gates === true && b.shape === 'chevron', `Rainbow power ${power}: chevron fields on the star`);
}
for (const power of [1, 15]) {
  const g = fire('void', power), b = g.bullets[0], orb = Math.max(5, projThick(powerTier(power)));
  ok(g.bullets.length === 1 && b.kind === 'void' && b.phase === 'fly', `Void power ${power}: one orb`);
  ok(b.bx === b.x && b.by === b.y && b.w === orb, `Void power ${power}: the plain flight starts at the orb's box`);
  ok(b.amp === curveAmp(CURVE.void, power) && b.wave === 60 && b.ramp === 10 && b.fade === 8 && b.gates === true, `Void power ${power}: amplitude, wave, ramp, fade and gate rule on the orb`);
  ok(b.damage === laserDamage(power) * 4 && b.range === gunRange(power) * WEAPONS.void.rangeMul && Math.abs(Math.hypot(b.vx, b.vy) - 95) < 1e-9 && b.travel === 0, `Void power ${power}: damage, range and speed unchanged`);
  ok(Math.abs(g.player.voidCd - 1.25) < 1e-12 && Math.abs(g.player.fireCd - .15) < 1e-12, `Void power ${power}: its own recharge is unchanged (1.25 s); the shared cooldown is the swap's .15 s (W7)`);
}

// ---- flight harness ---------------------------------------------------------------
// Runs the real updateBullets (with the real steerPlasma / updateVoid / placers) on one bullet in a stubbed world.
function run(bullet, { dt = 1 / 240, maxSteps = 4000, shotTop = SHOT_TOP, enemies = () => [], rooms = [], gate = { open: true, x: 900, w: 10 }, worldWidth = 1000, elapsed = 0 } = {}) {
  const game = { player: { x: 0, y: 0, w: 10, h: 16, dash: null, face: 1 }, gate, floor: { rooms, active: 0 }, bullets: [bullet], enemies: enemies(), particles: [], worldWidth, circuit: null, elapsed };
  const hits = [], fx = [], steps = [], extra = [];
  let n = 0;
  const curve = compileCurve(shotTop, game);
  const boxDistance = (x, y, bx) => Math.hypot(Math.max(bx.x - x, 0, x - bx.x - bx.w), Math.max(bx.y - y, 0, y - bx.y - bx.h));
  const common = {
    game, clamp, boxDistance, awakeEnemies: () => game.enemies.filter(e => e.alive), enemyBox, enemyCenter, Math, Sound: { sfx() {} }, layerOn: () => true,
    damageEnemy: (e, amount, x, y) => hits.push({ n, e, amount, x, y, bx: bullet.bx ?? bullet.x, by: bullet.by ?? bullet.y, ox: bullet.x, oy: bullet.y, close: bullet.close, w: bullet.w, h: bullet.h }), impactFx: (x, y) => fx.push({ n, x, y }), burst() {}, dropCeilingSlime() {}, robotBounds: () => [0, 1000],
  };
  const placeVoid = make('placeVoid', { curveEnv: curve.curveEnv });
  const placeOnCurve = make('placeOnCurve', { curveOffset: curve.curveOffset });
  const plasmaSwing = make('plasmaSwing', { clamp, boxDistance, awakeEnemies: () => game.enemies.filter(e => e.alive), enemyBox });
  const steerPlasma = make('steerPlasma', common);
  const updateVoid = make('updateVoid', { ...common, placeVoid, SHOT_TOP: shotTop, FLOOR });
  const updateBullets = make('updateBullets', {
    ...common, emitBulletTrail() {}, updateVoid, steerPlasma, MOBS_CLASSIC: false, ELDRITCH: {}, spawnPuddle() {},
    overlap: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
    owns: () => false, hurt() {}, hitGate() {}, knockBack() {}, emitSmoke() {}, PAL: { danger: '#ff4d5e', alien: '#a86aff' },
    RAINBOW: ['#ff5a64', '#ffb23c', '#ffe95a', '#5fe36b', '#4aa8ff', '#b07cff'], SHOT_TOP: shotTop, FLOOR, ringFx() {}, IMPACT_RING: {},
    curveOffset: curve.curveOffset, placeOnCurve, plasmaSwing,
  }, mergeSrc);
  while (game.bullets.length && n < maxSteps) {
    game.elapsed += dt; updateBullets(dt); n++;
    if (game.bullets.includes(bullet)) {
      steps.push({ n, x: bullet.x, y: bullet.y, bx: bullet.bx ?? bullet.x, by: bullet.by ?? bullet.y, vx: bullet.vx, vy: bullet.vy, phase: bullet.phase, t: bullet.t,
        close: bullet.close, travel: bullet.travel || 0, bounces: bullet.bounces, w: bullet.w, h: bullet.h });
    }
    extra.push(game.bullets.filter(b => b !== bullet).map(b => ({ x: b.x, y: b.y, bx: b.bx ?? b.x, by: b.by ?? b.y, w: b.w, h: b.h, split: b.split, close: b.close, damage: b.damage, hit: b.hit, travel: b.travel || 0 })));
  }
  return { n, steps, hits, fx, game, extra, curve };
}
const sameBase = (a, b) => a.steps.length === b.steps.length && a.steps.every((s, i) => Math.abs(s.bx - b.steps[i].x) < 1e-9 && Math.abs(s.by - b.steps[i].y) < 1e-9);
const square = r => r.steps.every(s => Math.abs((s.x - s.bx) * s.vx + (s.y - s.by) * s.vy) < 1e-9 * Math.hypot(s.vx, s.vy)); // the offset is at right angles to the heading
const offOf = s => Math.hypot(s.x - s.bx, s.y - s.by);
const straightHit = h => h.close === 0 && Math.hypot(h.ox - h.bx, h.oy - h.by) < 1e-9; // the orb was drawn on its plain path at the moment it touched

// ---- Plasma ------------------------------------------------------------------------
section('plasma flight');
const plasma = (curve, power = 15, angle = 0) => {
  const orb = Math.max(5, projThick(powerTier(power))), R = gunRange(power) * WEAPONS.plasma.rangeMul, [ox, oy] = MUZZLE;
  const b = { x: ox - orb / 2, y: oy - orb / 2, w: orb, h: orb, vx: Math.cos(angle) * 130, vy: Math.sin(angle) * 130, dirX: Math.cos(angle), dirY: Math.sin(angle), speed: 130,
    life: 3, age: 0, kind: 'plasma', damage: laserDamage(power), range: R, tier: powerTier(power) };
  return curve ? { ...b, bx: b.x, by: b.y, amp: curveAmp(CURVE.plasma, power), wave: 120, ramp: 20, fade: 8, gates: true, close: 1 } : b;
};
{
  const plain = run(plasma(false, 15, 0)), w = run(plasma(true, 15, 0));
  ok(w.n === plain.n, `Plasma level, no target: the weave ends on the same step as the plain orb (${plain.n})`);
  ok(sameBase(w, plain), 'Plasma level, no target: the plain path under the weave is the plain orb\'s path, step for step');
  const off = w.steps.map(offOf), max = Math.max(...off);
  ok(max <= 7 + 1e-9 && max > 6.9, `Plasma level, Power 15: the swing reaches ${max.toFixed(3)}px and stays under 8px`);
  ok(w.steps.every(s => Math.abs(s.x - s.bx) < 1e-9), 'Plasma level: the swing is purely sideways on a level shot');
  const first = w.steps.filter(s => s.travel > 1.5 && s.travel < 59).every(s => s.y > s.by), second = w.steps.filter(s => s.travel > 61.5 && s.travel < 119).every(s => s.y < s.by); // the offset uses the distance flown before the step
  ok(first && second, 'Plasma level: one swing down, then one up (120px wavelength)');
  ok(w.steps.every(s => s.y + s.h < FLOOR && s.y > SHOT_TOP), 'Plasma level: the swing never reaches the floor or the ceiling');
  const p1 = run(plasma(true, 1, 0)), max1 = Math.max(...p1.steps.map(offOf));
  ok(p1.n === run(plasma(false, 1, 0)).n && max1 <= 3 + 1e-9 && max1 > 2.9, `Plasma level, Power 1: swing ${max1.toFixed(3)}px`);
  const up = run(plasma(true, 15, -.6)), upPlain = run(plasma(false, 15, -.6));
  ok(up.n === upPlain.n && sameBase(up, upPlain) && Math.max(...up.steps.map(offOf)) <= 7 + 1e-9, 'Plasma aimed 34 degrees up: same path, same end step, swing under 8px');
  ok(square(up) && up.steps.some(s => offOf(s) > 5), 'Plasma aimed 34 degrees up: the swing stays square to the heading');
}
{
  // Auto-aim must not buy a larger hit: for a grid of targets, the first contact is the plain one.
  let same = 0, total = 0, straightAtHit = 0, hitsSeen = 0;
  const rows = [];
  for (const dx of [40, 60, 90, 130]) for (const dy of [-45, -20, -6, 0, 6, 20, 45]) for (const power of [1, 15]) {
    const mk = () => [enemy(MUZZLE[0] + dx, MUZZLE[1] + dy)];
    const plain = run(plasma(false, power, 0), { enemies: mk }), w = run(plasma(true, power, 0), { enemies: mk });
    total++;
    const equal = plain.hits.length === w.hits.length && plain.hits.every((h, i) => h.n === w.hits[i].n && h.amount === w.hits[i].amount && Math.abs(h.x - w.hits[i].x) < 1e-9 && Math.abs(h.y - w.hits[i].y) < 1e-9);
    if (equal && sameBase(w, plain)) same++;
    if (w.hits.length) { hitsSeen++; if (w.hits.every(straightHit)) straightAtHit++; }
    rows.push(`dx ${dx} dy ${dy} P${power}: ${plain.hits.length ? 'hit@' + plain.hits[0].n : 'miss'}`);
  }
  ok(same === total, `Plasma: the weaving orb's contact equals the plain orb's for ${same}/${total} target placements (same step, same damage, same point)`);
  ok(hitsSeen >= 20 && straightAtHit === hitsSeen, `Plasma: the swing is fully gone on every contact (${straightAtHit}/${hitsSeen} hits)`);
  // a target the plain orb clips at the very edge of its box: the weave must not turn a near miss into a hit, or the reverse
  let edgeSame = 0, edgeTotal = 0;
  for (const dt of [1 / 240, 1 / 60, 1 / 30]) for (let dy = -19; dy <= 19; dy += .25) {
    const mk = () => [enemy(MUZZLE[0] + 70, MUZZLE[1] + dy)];
    const plain = run(plasma(false, 15, 0), { enemies: mk, dt }), w = run(plasma(true, 15, 0), { enemies: mk, dt });
    edgeTotal++;
    if (plain.hits.length === w.hits.length && (plain.hits[0]?.n ?? -1) === (w.hits[0]?.n ?? -1)) edgeSame++;
  }
  ok(edgeSame === edgeTotal, `Plasma: grazing targets (-19..19px in 0.25px steps, the box edges at +/-17.5px) at 240, 60 and 30 steps a second: ${edgeSame}/${edgeTotal} same outcome as the plain orb`);
  // at 30 steps a second the orb covers 4.3px a step: the swing must still be gone on the step it touches
  let lowSame = 0, lowTotal = 0, lowStraight = 0, lowHits = 0;
  for (const dx of [40, 60, 90, 130]) for (const dy of [-45, -20, -6, 0, 6, 20, 45]) {
    const mk = () => [enemy(MUZZLE[0] + dx, MUZZLE[1] + dy)];
    const plain = run(plasma(false, 15, 0), { enemies: mk, dt: 1 / 30 }), w = run(plasma(true, 15, 0), { enemies: mk, dt: 1 / 30 });
    lowTotal++;
    if (plain.hits.length === w.hits.length && (plain.hits[0]?.n ?? -1) === (w.hits[0]?.n ?? -1) && plain.hits[0]?.amount === w.hits[0]?.amount) lowSame++;
    if (plain.hits.length) { lowHits++; if (w.hits.every(straightHit)) lowStraight++; }
  }
  // (at 30 steps a second the coarse homing turns some far-off targets into misses on both builds; only the hits are counted for the swing)
  ok(lowHits >= 18 && lowSame === lowTotal && lowStraight === lowHits, `Plasma at 30 steps a second: ${lowSame}/${lowTotal} same outcome as the plain orb, swing gone on ${lowStraight}/${lowHits} hits`);
}
{
  const down = run(plasma(true, 15, .45)), downPlain = run(plasma(false, 15, .45));
  ok(down.n === downPlain.n && sameBase(down, downPlain), `Plasma aimed 26 degrees down: it meets the floor on the plain step (${downPlain.n})`);
  ok(offOf(down.steps[down.steps.length - 1]) < .5, `Plasma aimed 26 degrees down: the swing has straightened when it lands (${offOf(down.steps[down.steps.length - 1]).toFixed(3)}px)`);
  ok(down.steps.every(s => s.y + s.h < FLOOR), 'Plasma aimed 26 degrees down: the drawn box never dips into the floor before the plain box does');
  const rooms = [{ gate: { x: 420, w: 20, open: false } }];
  const gate = run(plasma(true, 15, 0), { rooms }), gatePlain = run(plasma(false, 15, 0), { rooms });
  ok(gate.n === gatePlain.n && sameBase(gate, gatePlain), `Plasma into a closed gate: it ends on the plain step (${gatePlain.n})`);
  ok(gate.steps.every(s => s.x + s.w <= 420 + 1e-9) && offOf(gate.steps[gate.steps.length - 1]) < .5, 'Plasma into a closed gate: the drawn box never overlaps the gate and is straight when it hits');
  const gateDiag = run(plasma(true, 15, -.5), { rooms }), gateDiagPlain = run(plasma(false, 15, -.5), { rooms });
  ok(gateDiag.n === gateDiagPlain.n && gateDiag.steps.every(s => s.x + s.w <= 420 + 1e-9), 'Plasma aimed 29 degrees up into a closed gate: same step, no overlap');
}
{
  // Power 15 (tier 3): the orb splits on contact; each half starts its own swing from where the orb was drawn
  const mk = () => [enemy(MUZZLE[0] + 50, MUZZLE[1])];
  const w = run(plasma(true, 15, 0), { enemies: mk }), plain = run(plasma(false, 15, 0), { enemies: mk });
  const first = w.extra.find(list => list.length);
  ok(w.hits.length === 1 && plain.hits.length === 1 && w.hits[0].n === plain.hits[0].n, 'Plasma split: the weaving orb hits on the plain step');
  ok(first && first.length === 2 && first.every(b => b.split === true && b.bx === b.x && b.by === b.y && b.close === 1 && b.damage === laserDamage(15) / 2 && b.hit && b.hit.size === 1), 'Plasma split: two halves, half damage each, each with its own plain path from the drawn orb');
  const halves = w.extra.filter(list => list.length === 2);
  const halfOff = list => Math.max(...list.map(b => Math.hypot(b.x - b.bx, b.y - b.by)));
  ok(halves.length > 26 && halfOff(halves[1]) < .3 && halfOff(halves[8]) > halfOff(halves[1]) && halfOff(halves[24]) > 1,
    `Plasma split: the swing fades in from nothing (${halfOff(halves[1]).toFixed(3)}px on the first step, ${halfOff(halves[8]).toFixed(2)}px after 8, ${halfOff(halves[24]).toFixed(2)}px after 24): no pop`);
  const maxOff = Math.max(...halves.flatMap(list => list.map(b => Math.hypot(b.x - b.bx, b.y - b.by))));
  ok(halves.length > 10 && maxOff <= 7 + 1e-9 && maxOff > 1, `Plasma split: the halves keep weaving (${maxOff.toFixed(2)}px at most) and never hit the split target again`);
  const hit = w.hits[0];
  ok(hit.close === 0 && Math.abs(hit.x - (hit.bx + hit.w / 2)) < 1e-9 && Math.abs(hit.y - (hit.by + hit.h / 2)) < 1e-9, 'Plasma split: the orb hits on its plain path, so the halves leave from the drawn orb');
}
{
  // the swing scale itself
  const b = plasma(true, 15, 0);
  const one = (dist) => {
    const g = { enemies: [enemy(b.x + b.w / 2 + dist + 10, b.y + b.h / 2)] };
    const r = run({ ...b }, { enemies: () => g.enemies, maxSteps: 1, dt: 0 }); // no move: the distance is the one given
    return r.steps[0].close;
  };
  near(one(b.w / 2 + 4), 0, 1e-12, 'swing scale: 0 when the plain orb is 4px from touching');
  near(one(b.w / 2 + 24), .5, 1e-12, 'swing scale: 0.5 at 24px from touching');
  near(one(b.w / 2 + 44), 1, 1e-12, 'swing scale: 1 from 44px out');
  near(run({ ...b }, { maxSteps: 1 }).steps[0].close, 1, 1e-12, 'swing scale: 1 with no enemy in reach');
}

// ---- Plasma merge (W4e) -------------------------------------------------------------
section('plasma merge');
if (mergeSrc) {
  const D = laserDamage(1);
  const e1 = enemy(MUZZLE[0] + 90, MUZZLE[1]);
  const probe = run(plasma(false, 1, 0), { enemies: () => [e1] });
  const first = probe.hits[0], cx = first.ox + first.w / 2, cy = first.oy + first.h / 2; // where the orb is when it lands
  e1.plasmaAt = undefined; // the probe orb must not count as the first of a pair
  const n39 = enemy(cx + 39 + 10, cy), n41 = enemy(cx + 41 + 10, cy);
  const all = () => [e1, n39, n41];
  const orb = elapsed => run(plasma(false, 1, 0), { enemies: all, elapsed });
  const on = (r, e) => r.hits.filter(h => h.e === e).reduce((s, h) => s + h.amount, 0);
  const a = orb(0), b = orb(a.game.elapsed), c = orb(b.game.elapsed), d = orb(c.game.elapsed), late = orb(1.05);
  ok(probe.hits.length === 1 && on(a, e1) === D && on(a, n39) === 0 && on(a, n41) === 0,
    `first orb: ${on(a, e1)} on the body, ${on(a, n39)} and ${on(a, n41)} on the bodies beside it`);
  ok(on(b, e1) === 2 * D && b.hits.filter(h => h.e === e1).length === 2 && on(b, n39) === D && on(b, n41) === 0,
    `second orb ${(b.game.elapsed - a.game.elapsed).toFixed(2)}s later: ${on(b, e1)} on the body (two hits of ${D}), ${on(b, n39)} on the body 39px away, ${on(b, n41)} on the one 41px away`);
  ok(on(c, e1) === D && on(c, n39) === 0 && on(d, e1) === 2 * D && on(d, n39) === D,
    `the pair is spent: third orb ${on(c, e1)} (${on(c, n39)} around), fourth ${on(d, e1)} (${on(d, n39)} around)`);
  ok(on(late, e1) === D && on(late, n39) === 0, `an orb 1.05s after the first does not merge: ${on(late, e1)} on the body, ${on(late, n39)} around`);
} else console.log('  -- this build has no W4e merge code');

// ---- Rainbow ------------------------------------------------------------------------
section('rainbow flight');
const star = (curve, power = 15, angle = 0, hue = 2) => {
  const thick = projThick(powerTier(power)), R = gunRange(power) * WEAPONS.rainbow.rangeMul, [ox, oy] = MUZZLE, tier = powerTier(power), speed = WEAPONS.rainbow.projectileSpeed || 280;
  const b = { x: ox - thick / 2, y: oy - thick / 2, w: thick, h: thick, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, dirX: Math.cos(angle), dirY: Math.sin(angle),
    life: 2, age: 0, kind: 'star', damage: laserDamage(power) * (WEAPONS.rainbow.dmgMul || 1), bounces: tier >= 2 ? 2 : 1, hue, range: R, tier };
  return curve && tier >= 2 ? { ...b, bx: b.x, by: b.y, amp: curveAmp(CURVE.star, power), wave: 128, ramp: 40, fade: 8, gates: true, shape: 'chevron' } : b;
};
{
  const plain = run(star(false, 15, 0)), w = run(star(true, 15, 0));
  ok(w.n === plain.n && sameBase(w, plain), `Rainbow Power 15, level: the chevron ends on the same step as the plain star (${plain.n})`);
  const off = w.steps.map(s => s.y - s.by), max = Math.max(...off.map(Math.abs));
  ok(max <= 6 + 1e-9 && max > 5.7, `Rainbow Power 15: the chevron reaches ${max.toFixed(3)}px and stays under 8px`);
  ok(w.steps.every(s => Math.abs(s.x - s.bx) < 1e-9), 'Rainbow level: the chevron is purely sideways on a level shot');
  // straight legs: constant slope inside a leg, corners where the sign of the slope flips
  const onLeg = w.steps.filter(s => s.travel > 80 && s.travel < 127.5);
  const onLegSlopes = onLeg.slice(1).map((s, i) => (s.y - s.by - (onLeg[i].y - onLeg[i].by)) / (s.travel - onLeg[i].travel));
  ok(onLeg.length > 10 && onLegSlopes.every(v => Math.abs(v + 4 * 6 / 128) < 1e-9), 'Rainbow: straight legs (every step of a leg has the same slope)');
  // corners: the slope flips sign between two steps, and both sides are the full leg slope
  const legSlope = 4 * 6 / 128;
  const slopes = w.steps.slice(1).map((s, i) => (s.y - s.by - (w.steps[i].y - w.steps[i].by)) / (s.travel - w.steps[i].travel));
  const full = slopes.map((v, i) => ({ v, i })).filter(q => Math.abs(Math.abs(q.v) - legSlope) < 1e-9 && w.steps[q.i].travel > 40);
  const corners = [];
  for (let k = 1; k < full.length; k++) {
    const a = full[k - 1], c = full[k];
    if (a.v * c.v < 0 && c.i - a.i <= 2) corners.push(w.steps[c.i].travel); // one step at most straddles the corner
  }
  const gaps = corners.slice(1).map((t, i) => t - corners[i]);
  ok(corners.length >= 3 && gaps.every(g => Math.abs(g - 64) < 4.4), `Rainbow: a sharp corner every 64px of flight (${corners.map(g => g.toFixed(1)).join(', ')})`);
  const p10 = run(star(true, 10, 0)), p10plain = run(star(false, 10, 0)), max10 = Math.max(...p10.steps.map(offOf));
  ok(p10.n === p10plain.n && sameBase(p10, p10plain) && Math.abs(max10 - (2 + 4 * 9 / 14)) < .06, `Rainbow Power 10: chevron ${max10.toFixed(3)}px deep`);
  const p9 = run(star(true, 9, 0)), p9plain = run(star(false, 9, 0));
  ok(p9.n === p9plain.n && p9.steps.every((s, i) => s.x === p9plain.steps[i].x && s.y === p9plain.steps[i].y), 'Rainbow Power 9: no weave at all (identical to the plain star)');
}
{
  // floor bounces: decided on the plain path; the weave is straight at the bounce and never jumps
  for (const [label, angle] of [['30 degrees down', .52], ['55 degrees down', .96]]) {
    const plain = run(star(false, 15, angle)), w = run(star(true, 15, angle));
    ok(w.n === plain.n && sameBase(w, plain), `Rainbow ${label}: same bounces, same path, same end step as the plain star (${plain.n})`);
    ok(w.steps.every(s => s.y + s.h <= FLOOR + 1e-9 && s.y >= SHOT_TOP - 1e-9), `Rainbow ${label}: the drawn star never pokes through the floor or the ceiling`);
    ok(square(w), `Rainbow ${label}: the chevron stays square to the heading, before and after the bounce`);
    const offs = w.steps.map(s => Math.hypot(s.x - s.bx, s.y - s.by));
    const bound = (4 * 6 / 128 + 6 / 8) * WEAPONS.rainbow.projectileSpeed / 240 + 1e-9; // one step of a leg's slope plus the floor fade's slope
    const jump = Math.max(...offs.slice(1).map((v, i) => Math.abs(v - offs[i])));
    ok(jump <= bound, `Rainbow ${label}: the weave never jumps, through the bounce or after it (largest step-to-step change ${jump.toFixed(3)}px, bound ${bound.toFixed(3)}px)`);
    const atBounce = w.steps.filter(s => s.by + s.h >= FLOOR - 1.01 || s.by <= SHOT_TOP + 1.01);
    ok(atBounce.length > 0 && atBounce.every(s => offOf(s) < .8), `Rainbow ${label}: the weave is pulled in to ${atBounce.map(s => offOf(s).toFixed(2)).join(', ')}px at the bounce`);
    const used = 2 - w.steps[w.steps.length - 1].bounces, usedPlain = 2 - plain.steps[plain.steps.length - 1].bounces;
    ok(used > 0 && used === usedPlain, `Rainbow ${label}: ${used} bounce${used > 1 ? 's' : ''}, as on the plain star`);
    const max = Math.max(...offs);
    ok(max <= 6 + 1e-9 && max > 3, `Rainbow ${label}: the chevron still reaches ${max.toFixed(2)}px between the bounces`);
  }
  const low = { shotTop: 150 };
  const upPlain = run(star(false, 15, -.9), low), up = run(star(true, 15, -.9), low);
  ok(up.n === upPlain.n && sameBase(up, upPlain) && up.steps.every(s => s.y >= 150 - 1e-9), `Rainbow aimed 52 degrees up under a low ceiling: same bounces (${upPlain.n}), never above the ceiling`);
}
{
  // a closed gate: the star straightens, bounces on the plain path, and the weave resumes on the way back
  const rooms = [{ gate: { x: 420, w: 20, open: false } }];
  const plain = run(star(false, 15, 0), { rooms }), w = run(star(true, 15, 0), { rooms });
  ok(w.n === plain.n && sameBase(w, plain), `Rainbow into a closed gate: the bounce happens on the plain step (${plain.n})`);
  const before = w.steps.filter(s => s.vx > 0), after = w.steps.filter(s => s.vx < 0);
  ok(before.length > 5 && after.length > 5 && w.steps.every(s => s.x + s.w <= 420 + 1e-9), 'Rainbow into a closed gate: the drawn star never overlaps the gate, before or after the bounce');
  ok(offOf(before[before.length - 1]) < .5 && Math.max(...after.map(offOf)) > 3, 'Rainbow into a closed gate: straight at the bounce, weaving again on the way back');
  const leftStar = curve => { const b = star(curve, 15, Math.PI); b.x = 600; if (curve) b.bx = 600; return b; };
  const lPlain = run(leftStar(false), { rooms }), l = run(leftStar(true), { rooms });
  ok(l.n === lPlain.n && sameBase(l, lPlain) && l.steps.every(s => s.x >= 440 - 1e-9) && Math.max(...l.steps.map(offOf)) > 3,
    `Rainbow flying left into a closed gate: same bounce on the plain step (${lPlain.n}), weaving on the way back, never overlapping the gate`);
  const exitGate = { open: false, x: 420, w: 20 };
  const ePlain = run(star(false, 15, -.35), { gate: exitGate }), e = run(star(true, 15, -.35), { gate: exitGate });
  ok(e.n === ePlain.n && sameBase(e, ePlain) && e.steps.every(s => s.x + s.w <= 420 + 1e-9), `Rainbow into the closed exit gate: removed on the plain step (${ePlain.n}), never overlapping it`);
  const pePlain = run(plasma(false, 15, -.5), { gate: exitGate }), pe = run(plasma(true, 15, -.5), { gate: exitGate });
  ok(pe.n === pePlain.n && sameBase(pe, pePlain) && pe.steps.every(s => s.x + s.w <= 420 + 1e-9), `Plasma into the closed exit gate: removed on the plain step (${pePlain.n}), never overlapping it`);
  const diag = run(star(true, 15, -.35), { rooms }), diagPlain = run(star(false, 15, -.35), { rooms });
  ok(diag.n === diagPlain.n && sameBase(diag, diagPlain), `Rainbow aimed 20 degrees up into a closed gate: same bounce, same path (${diagPlain.n})`);
  const p9 = run(star(true, 9, 0), { rooms }), p9plain = run(star(false, 9, 0), { rooms });
  ok(p9.n === p9plain.n && p9.steps.every((s, i) => s.x === p9plain.steps[i].x && s.y === p9plain.steps[i].y), 'Rainbow Power 9 into a closed gate: identical to the plain star');
}

// ---- Void ---------------------------------------------------------------------------
section('void flight');
const orb = (curve, power = 15, angle = 0, ch = 1) => {
  const o = Math.max(5, projThick(powerTier(power))), R = gunRange(power) * WEAPONS.void.rangeMul * (.3 + .7 * ch), [ox, oy] = MUZZLE;
  const b = { x: ox - o / 2, y: oy - o / 2, w: o, h: o, vx: Math.cos(angle) * 95, vy: Math.sin(angle) * 95, dirX: Math.cos(angle), dirY: Math.sin(angle),
    life: 4, age: 0, kind: 'void', damage: laserDamage(power) * 4, phase: 'fly', t: 0, range: R, travel: 0, tier: powerTier(power) };
  return curve ? { ...b, bx: b.x, by: b.y, amp: curveAmp(CURVE.void, power), wave: 60, ramp: 10, fade: 8, gates: true } : b;
};
const anchorStep = r => r.steps.find(s => s.phase === 'pull')?.n;
const collapseStep = r => r.fx.find(f => true)?.n;
{
  const plain = run(orb(false, 15, 0)), w = run(orb(true, 15, 0));
  ok(w.n === plain.n && sameBase(w, plain), `Void level, no target: same anchor, same pull, same collapse step as the plain orb (${plain.n})`);
  ok(anchorStep(w) === anchorStep(plain) && collapseStep(w) === collapseStep(plain), 'Void level: it anchors and collapses on the plain steps');
  const fly = w.steps.filter(s => s.phase === 'fly'), off = fly.map(offOf), max = Math.max(...off);
  ok(max <= 7 + 1e-9 && max > 6, `Void Power 15: the corkscrew reaches ${max.toFixed(3)}px and stays under 8px`);
  ok(fly.every(s => s.y + s.h < FLOOR && s.y > SHOT_TOP), 'Void level: the corkscrew never reaches the floor or the ceiling');
  ok(Math.max(...fly.map(s => Math.abs(s.x - s.bx))) > 2 && Math.max(...fly.map(s => Math.abs(s.y - s.by))) > 2, 'Void: a true corkscrew (it swings along the flight line as well as across it)');
  const at = t => off[fly.findIndex(s => s.travel >= t)];
  ok(at(20) > at(60) && at(60) > at(100) && at(100) > 0, `Void: the radius shrinks with the distance flown (${[20, 60, 100].map(t => at(t).toFixed(2)).join(' > ')})`);
  ok(fly[fly.length - 1].travel > 136 - .4 - 1e-9 && offOf(fly[fly.length - 1]) < .05, `Void: the corkscrew has closed to ${offOf(fly[fly.length - 1]).toFixed(4)}px when the orb runs out of range`);
  const pull = w.steps.filter(s => s.phase === 'pull');
  ok(pull.length > 100 && pull.every(s => offOf(s) < 1e-9), 'Void: it sits exactly on its anchor while it pulls');
  ok(w.fx.length === 1 && plain.fx.length === 1 && Math.abs(w.fx[0].x - plain.fx[0].x) < 1e-9 && Math.abs(w.fx[0].y - plain.fx[0].y) < 1e-9, 'Void: the collapse lands on the plain anchor point');
  const p1 = run(orb(true, 1, 0)), max1 = Math.max(...p1.steps.filter(s => s.phase === 'fly').map(offOf));
  ok(p1.n === run(orb(false, 1, 0)).n && max1 <= 3 + 1e-9 && max1 > 2.4, `Void Power 1: corkscrew ${max1.toFixed(3)}px`);
  const tap = run(orb(true, 15, 0, 0)), tapPlain = run(orb(false, 15, 0, 0));
  ok(tap.n === tapPlain.n && sameBase(tap, tapPlain), `Void tap (30% range): same anchor and collapse as the plain orb (${tapPlain.n})`);
}
{
  // a target near the path: the plain flight decides the anchor; the orb falls onto it and collapses there
  const mk = () => [enemy(MUZZLE[0] + 62, MUZZLE[1] - 30)];
  const plain = run(orb(false, 15, 0), { enemies: mk }), w = run(orb(true, 15, 0), { enemies: mk });
  ok(w.n === plain.n && anchorStep(w) === anchorStep(plain) && collapseStep(w) === collapseStep(plain), `Void with a target near its path: same anchor and collapse steps (${anchorStep(plain)})`);
  ok(sameBase(w, plain), 'Void with a target near its path: the plain flight is the plain orb\'s flight, step for step');
  const a = w.steps.find(s => s.phase === 'pull');
  ok(a && offOf(a) > 1, `Void: it anchors with the corkscrew still open (${offOf(a).toFixed(2)}px)`);
  const pull = w.steps.filter(s => s.phase === 'pull'), offs = pull.map(offOf);
  ok(offs[0] > 1 && offs[48] < 1e-9 && offs.every((v, i) => i === 0 || v <= offs[i - 1] + 1e-12), 'Void: the corkscrew closes within .2s of anchoring and never reopens');
  ok(w.fx.length === 1 && Math.abs(w.fx[0].x - plain.fx[0].x) < 1e-9 && Math.abs(w.fx[0].y - plain.fx[0].y) < 1e-9, 'Void: the collapse lands on the plain anchor point');
  ok(w.hits.length === 1 && plain.hits.length === 1 && w.hits[0].amount === plain.hits[0].amount && w.hits[0].n === plain.hits[0].n, 'Void: the collapse damages the same target for the same amount on the same step');
  ok(Math.abs(w.game.enemies[0].x - plain.game.enemies[0].x) < 1e-9, `Void: the target is pulled to the same place (${w.game.enemies[0].x.toFixed(3)})`);
}
{
  const low = { shotTop: 150 };
  const upPlain = run(orb(false, 15, -.9), low), up = run(orb(true, 15, -.9), low);
  ok(up.n === upPlain.n && anchorStep(up) === anchorStep(upPlain) && up.steps.every(s => s.y >= 150 - 1e-9), `Void aimed 52 degrees up under a low ceiling: anchors on the plain step (${anchorStep(upPlain)}), never above the ceiling`);
  const rooms = [{ gate: { x: 380, w: 20, open: false } }];
  const gPlain = run(orb(false, 15, 0), { rooms }), g = run(orb(true, 15, 0), { rooms });
  const reach = r => Math.max(...r.steps.map(s => s.x + s.w));
  ok(g.n === gPlain.n && anchorStep(g) === anchorStep(gPlain) && reach(g) <= reach(gPlain) + 1e-9 && reach(gPlain) < 380.4,
    `Void into a closed gate: anchors on the plain step (${anchorStep(gPlain)}), reaching ${reach(g).toFixed(3)}px, no further than the plain orb (${reach(gPlain).toFixed(3)}px)`);
  const downPlain = run(orb(false, 15, .5)), down = run(orb(true, 15, .5));
  ok(down.n === downPlain.n && anchorStep(down) === anchorStep(downPlain) && down.steps.every(s => s.y + s.h <= FLOOR + 1e-9), `Void aimed 29 degrees down: anchors on the floor on the plain step (${anchorStep(downPlain)})`);
}

console.log(`${path.basename(file)}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
