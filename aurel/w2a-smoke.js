#!/usr/bin/env node
// W2a smoke test: curves for Red, Heat and Spark, read from the real code with stubbed game state.
//   node w2a-smoke.js ["AUREL APEX 15.html"]
// Checks the curve helpers, that the collision box / beam hit test and the art use the same points,
// that reach is still measured on the straight base line, and that every Spark pellet now counts.
const fs = require('fs');
const path = require('path');

const file = path.resolve(process.argv[2] || path.join(__dirname, 'AUREL APEX 15.html'));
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

// ---- real constants and helpers ------------------------------------------------
const w2cHelpers = src.includes('      function curveEnv(') ? extractFunction('gateFade') + '\n' + extractFunction('curveEnv') + '\n' : ''; // W2c split the envelope out of curveOffset
const curveSrc = extractBlock('      const CURVE = {', '\n      };') + '\n' + extractLine('      const curveAmp = ') + '\n' + w2cHelpers + extractFunction('curveOffset');
const { CURVE, curveAmp, curveOffset } = new Function('POWER_LIVE', 'game', `${curveSrc}\nreturn { CURVE, curveAmp, curveOffset };`)(15, { floor: null, gate: null });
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
  return { WEAPONS, SPARK_FAN, laserDamage, gunRange, powerTier, projThick };
`)();
const { WEAPONS, SPARK_FAN, STAR_SPREAD, laserDamage, gunRange, powerTier, projThick } = REAL;
const RED = { 1: laserDamage(1), 15: laserDamage(15) };

section('curve helpers');
ok(CURVE.red.amp === 2.5 && CURVE.red.span === 4 && CURVE.red.wave === 80 && CURVE.red.ramp === 0, 'Red: 2.5px + 4px by power, 80px wave, no ramp');
ok(CURVE.spark.amp === 2 && CURVE.spark.span === 3 && CURVE.spark.wave === 48 && CURVE.spark.ramp === 20, 'Spark: 2px + 3px by power, 48px wave, 20px ramp');
ok(CURVE.heat.amp === 1.6 && CURVE.heat.wave === 96 && CURVE.heat.taper === 16, 'Heat: a shimmer, 1.6px at full charge, 96px wave, 16px taper (W7; was 5px at 56px)');
for (const power of [1, 2, 5, 10, 14, 15, 20]) {
  ok(curveAmp(CURVE.red, power) < 8 && curveAmp(CURVE.spark, power) < 8 && CURVE.heat.amp < 8, `amplitude stays under 8px at power ${power} (red ${curveAmp(CURVE.red, power)}, spark ${curveAmp(CURVE.spark, power)}, heat ${CURVE.heat.amp})`);
}
near(curveAmp(CURVE.red, 1), 2.5, 1e-12, 'Red amplitude at Power 1');
near(curveAmp(CURVE.red, 15), 6.5, 1e-12, 'Red amplitude at Power 15');
near(curveAmp(CURVE.red, 20), 6.5, 1e-12, 'Red amplitude is capped at Power 15');
near(curveAmp(CURVE.spark, 1), 2, 1e-12, 'Spark amplitude at Power 1');
near(curveAmp(CURVE.spark, 15), 5, 1e-12, 'Spark amplitude at Power 15');
{
  const red = { amp: 6.5, wave: 80 }, spark = { amp: 5, wave: 48, ramp: 20, phase: 2 };
  ok(curveOffset(red, 0) === 0 && curveOffset(spark, 0) === 0, 'every shot leaves the muzzle on its line (offset 0 at s = 0)');
  ok(curveOffset({ amp: 0, wave: 80 }, 33) === 0 && curveOffset({}, 33) === 0, 'an uncurved bullet has no offset');
  let maxRed = 0, maxSpark = 0;
  for (let s = 0; s <= 400; s += .25) { maxRed = Math.max(maxRed, Math.abs(curveOffset(red, s))); maxSpark = Math.max(maxSpark, Math.abs(curveOffset(spark, s))); }
  near(maxRed, 6.5, 1e-3, 'Red reaches its full amplitude'); // sampled every .25px, so allow a hair under the peak
  near(maxSpark, 5, 1e-3, 'Spark reaches its full amplitude past the ramp');
  ok(curveOffset(red, -10) !== 0 && Math.abs(curveOffset(red, -10)) <= 6.5, 'the curve is defined behind the head (for the tail) and stays bounded');
  ok(curveOffset({ ...spark, phase: 0 }, 30) !== curveOffset({ ...spark, phase: Math.PI / 3 }, 30), 'phase shifts the ripple from pellet to pellet');
  ok(Math.abs(curveOffset({ ...spark, phase: 0 }, 30)) < 5, 'inside the ramp the ripple is still growing');
}

// ---- spawns ----------------------------------------------------------------------
section('spawns');
function fireRed(power) {
  const game = { floor: { beams: [] }, player: { weapon: 'red', x: 100, y: 40, w: 10, h: 16, face: 1, power, fireCd: 0, muzzle: 0, aim: 0, recoil: 0, dash: null }, bullets: [], particles: [], shake: 0 };
  const shoot = make('shoot', {
    game, scripted: () => false, POWER_LIVE: 15, CURVE, curveAmp, WEAPONS, explicitAim: () => null, trackAim: () => {}, projThick, powerTier, laserRange: () => ({ range: gunRange(power), surface: false }),
    laserDamage, addHeat() {}, burst() {}, PAL: { danger: '#ff4d5e' }, Sound: { sfx() {} },
    fireRateMul: () => 1, // W7: the bolt records the gap to the bolt behind it
  });
  shoot();
  return game.bullets[0];
}
function fireSpark(power) {
  const game = { player: { x: 100, y: 40, w: 10, h: 16, face: 1, power, fireCd: 0, muzzle: 0, aim: 0, recoil: 0, voidCh: 1 }, bullets: [], particles: [], shake: 0 };
  const fireGun = make('fireGun', {
    game, Math: seededMath(.5), explicitAim: () => null, trackAim: () => {}, WEAPONS, SPARK_FAN, STAR_SPREAD, CURVE, curveAmp,
    laserDamage, gunRange, powerTier, projThick, Sound: { sfx() {} },
    awakeEnemies: () => [], enemyBox: e => e, boxDistance: () => 999, // W5: the Point Blank blast
 addHeat() {}, burst() {},
  });
  fireGun('spark');
  return game.bullets;
}
for (const power of [1, 15]) {
  const b = fireRed(power);
  ok(b.bx === b.x && b.by === b.y && b.startX === b.x && b.startY === b.y, `Red power ${power}: base line starts at the spawn box`);
  near(b.amp, curveAmp(CURVE.red, power), 1e-12, `Red power ${power}: amplitude`);
  ok(b.wave === 80 && b.damage === RED[power] && b.range === gunRange(power), `Red power ${power}: wave 80, damage and range unchanged`);
  const p = fireSpark(power);
  ok(p.length === 5 && p.every(b => b.bx === b.x && b.by === b.y && b.startX === b.x && b.startY === b.y), `Spark power ${power}: five pellets, each with its own base line`);
  ok(p.every(b => b.amp === curveAmp(CURVE.spark, power) && b.wave === 48 && b.ramp === 20), `Spark power ${power}: amplitude, wave and ramp on every pellet`);
  ok(p.every((b, i) => Math.abs(b.phase - i * Math.PI / 3) < 1e-12), `Spark power ${power}: ripple phase steps by 60 degrees per pellet`);
  ok(p.every(b => Math.abs(b.damage - RED[power] * .5) < 1e-12 && b.range === gunRange(power) * WEAPONS.spark.rangeMul), `Spark power ${power}: damage and range unchanged`);
}

// ---- the box rides the curve (real updateBullets) -----------------------------------
section('bullets');
function bulletEnv(game, calls) {
  return {
    game, emitBulletTrail() {}, updateVoid: () => false, steerPlasma() {}, MOBS_CLASSIC: false, ELDRITCH: {},
    spawnPuddle() {}, overlap: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
    owns: () => false, hurt() {}, hitGate() {}, enemyBox: e => e, damageEnemy: (...a) => calls.push(['damage', ...a]), knockBack() {},
    burst() {}, impactFx() {}, emitSmoke() {}, Sound: { sfx() {} }, PAL: { danger: '#ff4d5e', alien: '#a86aff' },
    RAINBOW: ['#ff5a64', '#ffb23c', '#ffe95a', '#5fe36b', '#4aa8ff', '#b07cff'], clamp, SHOT_TOP: 20, FLOOR: 120,
    layerOn: () => true, ringFx() {}, IMPACT_RING: {}, curveOffset,
  };
}
function fly(bullet, steps, dt = 1 / 120) {
  const game = { player: { x: 0, y: 0, w: 10, h: 16, dash: null, face: 1 }, gate: { open: true, x: 900, w: 10 }, floor: { rooms: [] }, bullets: [bullet], enemies: [], particles: [], worldWidth: 1000, circuit: null };
  const updateBullets = make('updateBullets', bulletEnv(game, []));
  let n = 0;
  while (game.bullets.length && n < steps) { updateBullets(dt); n++; }
  return { bullet, n, alive: game.bullets.length === 1 };
}
const redBullet = (amp, power = 15) => {
  const speed = 400 + Math.floor((Math.min(15, power) - 1) / 3) * 14, range = gunRange(power), size = projThick(powerTier(power));
  const b = { x: 100, y: 100, w: size, h: size, vx: speed, vy: 0, dirX: 1, dirY: 0, trail: 20, life: range / speed + .05, startX: 100, startY: 100, range, surface: false, age: 0, kind: 'red',
    damage: laserDamage(power), visualTier: powerTier(power), tier: powerTier(power) };
  // amp 0 makes the old-style straight bolt (no base line), exactly what the game built before W2a
  return amp ? { ...b, bx: 100, by: 100, amp, wave: 80 } : b;
};
{
  const b = redBullet(6.5), dt = 1 / 120;
  let maxDev = 0, consistent = true;
  for (let i = 0; i < 40; i++) {
    fly(b, 1, dt);
    if (!b.age) break;
    const s = Math.hypot(b.bx - b.startX, b.by - b.startY), off = curveOffset(b, s);
    if (Math.abs(b.x - b.bx) > 1e-9 || Math.abs(b.y - (b.by + off)) > 1e-9) consistent = false;
    maxDev = Math.max(maxDev, Math.abs(b.y - b.by));
  }
  ok(consistent, 'Red: the collision box is the base line plus the curve offset at every step');
  ok(maxDev > 6 && maxDev <= 6.5 + 1e-9, `Red: the box swings up to ${maxDev.toFixed(2)}px (amplitude 6.5)`);
  const straight = redBullet(0), curved = redBullet(6.5);
  const a = fly(straight, 1000, 1 / 240), c = fly(curved, 1000, 1 / 240);
  ok(!a.alive && !c.alive && a.n === c.n, `Red: curved and straight bolts end on the same step (reach unchanged: ${a.n} steps)`);
  near((c.bullet.bx - c.bullet.startX), gunRange(15), .5, 'Red: the bolt ends at its range on the base line');
  // Reach is judged on the base line, not on the curved position: a slow bolt parked just inside its range
  // keeps flying even though the curve has already carried its box past it.
  const edge = { ...redBullet(6.5), vx: 1, life: 5, range: 180, startX: 0, startY: 60, bx: 179.9, by: 60, x: 179.9, y: 66.5 };
  const e1 = fly(edge, 1, 1 / 240);
  const base = Math.hypot(edge.bx - edge.startX, edge.by - edge.startY), drawn = Math.hypot(edge.x - edge.startX, edge.y - edge.startY);
  ok(base < 180 && drawn > 180, `the boundary case is set up right (base line ${base.toFixed(3)}px, curved box ${drawn.toFixed(3)}px, range 180)`);
  ok(e1.alive, 'Red: a bolt inside its range on the base line keeps flying even though the curve has carried its box past');
}
{
  const pellet = (phase, amp) => ({ x: 100, y: 100, w: 9, h: 9, vx: 300, vy: 0, dirX: 1, dirY: 0, life: 1, age: 0, kind: 'spark', damage: 10, range: 136, tier: 3, salvo: 1,
    bx: 100, by: 100, startX: 100, startY: 100, amp, wave: 48, ramp: 20, phase });
  const b = pellet(Math.PI, 5);
  for (let i = 0; i < 30; i++) fly(b, 1, 1 / 120);
  const s = Math.hypot(b.bx - b.startX, b.by - b.startY);
  ok(b.alive !== false && Math.abs(b.y - (b.by + curveOffset(b, s))) < 1e-9 && Math.abs(b.x - b.bx) < 1e-9, 'Spark: the pellet box follows its own phase of the ripple');
  const straight = pellet(0, 0), curved = pellet(1, 5);
  const a = fly(straight, 1000, 1 / 240), c = fly(curved, 1000, 1 / 240);
  ok(!a.alive && !c.alive && a.n === c.n, `Spark: curved and straight pellets end on the same step (${a.n} steps)`);
  const tilted = { ...pellet(0, 5), vx: 300 * Math.cos(.2), vy: 300 * Math.sin(.2), dirX: Math.cos(.2), dirY: Math.sin(.2) };
  fly(tilted, 30, 1 / 120);
  const ts = Math.hypot(tilted.bx - tilted.startX, tilted.by - tilted.startY), toff = curveOffset(tilted, ts);
  ok(Math.abs(tilted.x - (tilted.bx - tilted.dirY * toff)) < 1e-9 && Math.abs(tilted.y - (tilted.by + tilted.dirX * toff)) < 1e-9, 'Spark: the offset is sideways to the pellet\'s own direction');
}
{
  // Every pellet of a volley counts: five overlapping sparks, one target, five damage calls.
  const target = { alive: true, x: 150, y: 90, w: 20, h: 30 };
  const game = { player: { x: 0, y: 0, w: 10, h: 16, dash: null, face: 1 }, gate: { open: true, x: 900, w: 10 }, floor: { rooms: [] }, bullets: [], enemies: [target], particles: [], worldWidth: 1000, circuit: null };
  for (let i = 0; i < 5; i++) game.bullets.push({ x: 155, y: 100, w: 9, h: 9, vx: 300, vy: 0, dirX: 1, dirY: 0, life: 1, age: 0, kind: 'spark', damage: 10, range: 136, tier: 3, salvo: 7 });
  const calls = [];
  make('updateBullets', bulletEnv(game, calls))(1 / 60);
  ok(calls.filter(c => c[0] === 'damage').length === 5 && game.bullets.length === 0, `Spark: all five pellets damage one target (got ${calls.filter(c => c[0] === 'damage').length})`);
  ok(!/sparkHits/.test(src), 'the old four-pellet cap is gone');
}

// ---- Heat: one centreline for the hit test and the art -------------------------------
section('heat');
const realSegmentHitsBox = make('segmentHitsBox', { clamp });
function heat(charge, power, target) {
  const calls = [];
  const game = { floor: { beams: [], rooms: [{ gate: { open: true } }] }, player: { x: 100, y: 40, w: 16, h: 26, face: 1, power, fireCd: 0, muzzle: 0, aim: 0, recoil: 0, heatAim: null }, shake: 0 };
  const fireHeat = make('fireHeat', {
    game, CURVE, explicitAim: () => null, trackAim: () => {}, projThick, powerTier,
    beamEnd: (ox, oy, dir, range) => ({ range, x: ox + dir.x * range, y: oy + dir.y * range }),
    laserRange: () => ({ range: 120, surface: false }), laserDamage, awakeEnemies: () => (target ? [target] : []), enemyBox: e => e,
    segmentHitsBox: (...a) => { const hit = realSegmentHitsBox(...a); calls.push({ a, hit }); return hit; },
    damageEnemy: (e, amount, hx, hy) => calls.push({ damage: amount, hx, hy }), impactFx() {}, clamp, emitSmoke() {}, knockBack() {}, addHeat() {}, burst() {}, Sound: { sfx() {} }, SHOT_TOP: 30, FLOOR: 240,
  });
  fireHeat(charge);
  return { beam: game.floor.beams[0], calls };
}
{
  const tap = heat(.1, 15, null);
  ok(tap.beam.pts.length === 0 && tap.calls.length === 0, 'a tap is straight: no centreline points');
  const onLine = { x: 180, y: 43, w: 10, h: 10 }; // the muzzle is at (126, 48)
  const tapHit = heat(.1, 15, onLine), tapW = tapHit.beam.w;
  const tapSegs = tapHit.calls.filter(c => c.a);
  ok(tapSegs.length === 1 && tapSegs[0].a[0] === tapHit.beam.x0 && tapSegs[0].a[1] === tapHit.beam.y0 && tapSegs[0].a[2] === tapHit.beam.x1 && tapSegs[0].a[3] === tapHit.beam.y1
    && tapSegs[0].a[5] === tapW / 2 + 1, `a tap still tests one straight segment from the muzzle to the end, with the same pad ${tapW / 2 + 1} (width ${tapW})`);
  ok(tapHit.beam.x0 === 126 && tapHit.beam.y0 === 48 && tapHit.beam.x1 === 246 && tapHit.beam.y1 === 48, 'the tap runs from the muzzle (126, 48) to the end (246, 48)');
  near(tapHit.calls.find(c => c.damage !== undefined).damage / RED[15], 1.2, 1e-12, 'tap damage unchanged');

  const full = heat(1, 15, null), pts = full.beam.pts, beamW = full.beam.w;
  ok(beamW === 9 && pts.length === Math.max(2, Math.ceil(120 / 8)) + 1, `full charge: beam width ${beamW}, ${pts.length} centreline points for a 120px beam`);
  ok(pts[0][0] === 126 && pts[0][1] === 48 && pts[pts.length - 1][0] === 246 && pts[pts.length - 1][1] === 48, 'the centreline starts at the muzzle and ends exactly at the beam end');
  let dev = 0;
  for (const [x, y] of pts) dev = Math.max(dev, Math.abs(y - 48));
  ok(dev > 1.4 && dev <= 1.6 + 1e-9, `the centreline shimmers ${dev.toFixed(2)}px at most (limit 1.6)`);
  ok(full.beam.pts === pts && full.beam.x0 === 126 && full.beam.x1 === 246, 'the beam handed to the renderer carries the same points');
  const half = heat(.6, 15, null);
  let halfDev = 0;
  for (const [x, y] of half.beam.pts) halfDev = Math.max(halfDev, Math.abs(y - 48));
  ok(halfDev > .7 && halfDev <= .8 + 1e-9, `a 60% charge shimmers ${halfDev.toFixed(2)}px (half of full)`);

  // The hit test follows the curve: a box that only the shimmer reaches is hit by the full beam and missed by the straight line.
  const above = { x: 192, y: 31.5, w: 12, h: 10 }; // bottom edge 6.5px above the line; the straight pad is 5.5px, the shimmer's 7.1px at its peak (x = 198)
  const straightMiss = realSegmentHitsBox(122, 48, 242, 48, above, beamW / 2 + 1);
  const wavyHit = heat(1, 15, above);
  ok(straightMiss === null && wavyHit.calls.some(c => c.damage !== undefined), 'a target only the shimmer reaches is missed by the straight line and hit by the charged beam');
  const hitCall = wavyHit.calls.find(c => c.damage !== undefined);
  near(hitCall.damage / RED[15], 4, 1e-12, 'full-charge damage unchanged');
  const miss = heat(1, 15, { x: 500, y: 200, w: 10, h: 10 }); // nothing on the line: every piece gets tested
  ok(miss.calls.length === pts.length - 1 && miss.calls.every(c => c.hit === null), `every one of the ${pts.length - 1} centreline pieces is tested`);
  ok(wavyHit.calls.filter(c => c.a).every(c => c.a[5] === beamW / 2 + 1), `the charged beam uses the same pad rule (${beamW / 2 + 1} for width ${beamW})`);
  const onLineFull = heat(1, 15, onLine);
  ok(onLineFull.calls.some(c => c.damage !== undefined), 'a target on the straight line is still hit by the charged beam');
}

// ---- art uses the same points --------------------------------------------------------
section('art');
{
  const polys = [];
  const g = { save() {}, restore() {}, drawImage() {}, translate() {}, rotate() {}, globalCompositeOperation: 'source-over', imageSmoothingEnabled: false, globalAlpha: 1, fillStyle: '' };
  const b = redBullet(6.5);
  for (let i = 0; i < 24; i++) fly(b, 1, 1 / 120); // s = 24 * 428 / 120 = 85.6px
  const game = { bullets: [b] };
  const drawBullets = make('drawBullets', {
    game, scene: { width: 800 }, curveOffset, MOBS_CLASSIC: false, ELDRITCH: {}, g, lightSprite: () => ({}), PAL: { danger: '#ff4d5e', warm: '#ffb23c' },
    fillPoly: p => polys.push(p), rect() {}, pixelLine() {}, sunRows() {}, pixelCircle() {}, RAINBOW: ['#ff5a64', '#ffb23c', '#ffe95a', '#5fe36b', '#4aa8ff', '#b07cff'], visualTime: 1, clamp,
    layerOn: () => true, // W3c: the Acid glob's look layer
  });
  drawBullets(0, false);
  const s = Math.hypot(b.bx - b.startX, b.by - b.startY), tail = Math.max(4, Math.min(b.trail, s + 3));
  const tailTip = polys[0].reduce((m, p) => (p[0] < m[0] ? p : m), polys[0][0]);
  const wantX = b.bx + b.w / 2 - tail - 1, wantY = b.by + b.h / 2 + curveOffset(b, s - tail - 1);
  ok(Math.abs(tailTip[0] - wantX) < 1e-9 && Math.abs(tailTip[1] - wantY) < 1e-9, 'the spear\'s tail tip is drawn on the curve, not on the straight line');
  ok(Math.abs(tailTip[1] - (b.by + b.h / 2)) > .5, `the tail visibly leaves the straight line (${Math.abs(tailTip[1] - (b.by + b.h / 2)).toFixed(2)}px)`);
  const head = polys[0].reduce((m, p) => (p[0] > m[0] ? p : m), polys[0][0]);
  ok(Math.abs(head[1] - (b.by + b.h / 2 + curveOffset(b, s + 5))) < 1e-9 && Math.abs(head[0] - (b.bx + b.w / 2 + 5)) < 1e-9, 'the spear\'s tip is drawn on the curve 5px ahead of the collision box centre');
}
{
  const game = { particles: [] };
  const emit = make('emitBulletTrail', { game, MOBS_CLASSIC: false, ELDRITCH: {}, PAL: { danger: '#f00', warm: '#fa0' }, curveOffset });
  const b = redBullet(6.5);
  for (let i = 0; i < 24; i++) fly(b, 1, 1 / 120);
  emit(b, 1 / 120);
  const s = Math.hypot(b.bx - b.startX, b.by - b.startY), tail = Math.min(b.trail, s);
  const streak = game.particles.find(p => p.type === 'streak');
  ok(Math.abs(streak.x - (b.bx + b.w / 2 - tail)) < 1e-9 && Math.abs(streak.y - (b.by + b.h / 2 + curveOffset(b, s - tail))) < 1e-9, 'the red tail streak is emitted on the curve');
}
{
  // A charged beam draws its strokes along the centreline; a straight beam draws one piece per stroke.
  const run = (beam, t) => {
    const lines = [], rects = [];
    const g = { save() {}, restore() {}, drawImage() {}, globalCompositeOperation: 'source-over', imageSmoothingEnabled: false, globalAlpha: 1 };
    const drawBeams = make('drawBeams', {
      game: { floor: { beams: [{ ...beam, t }] } }, BEAM_GHOST: .28, clamp, g, lightSprite: () => ({}), visualTime: 0,
      pixelLine: (...a) => lines.push(a), rect: (...a) => rects.push(a), sunRows() {},
      layerOn: () => true, fillPoly() {}, // W3b: the beam's flame tongues
    });
    drawBeams(0);
    return { lines, rects };
  };
  const straight = { x0: 10, y0: 50, x1: 210, y1: 50, t: .05, dur: .36, w: 7, full: true };
  const s1 = run(straight, .05);
  const pts = [];
  for (let i = 0; i <= 25; i++) pts.push([10 + i * 8, 50 + 5 * Math.min(1, i * 8 / 16, (200 - i * 8) / 16) * Math.sin(i * 8 * Math.PI * 2 / 56)]);
  const curved = { ...straight, pts };
  const c1 = run(curved, .05);
  // '#ffb23c' at the body width is drawn twice: the full length, then the last fifth (the flare).
  const body = l => l.filter(a => a[4] === '#ffb23c' && a[5] === 7);
  ok(body(s1.lines).length === 2 && body(c1.lines).length === 25 + 5, `the body stroke is one piece when straight and ${body(c1.lines).length - 5} pieces (plus 5 flare pieces) along the centreline when charged`);
  ok(body(c1.lines).slice(0, 25).every((a, i) => Math.abs(a[0] - pts[i][0]) < 1e-9 && Math.abs(a[1] - pts[i][1]) < 1e-9 && Math.abs(a[2] - pts[i + 1][0]) < 1e-9 && Math.abs(a[3] - pts[i + 1][1]) < 1e-9), 'each piece joins two neighbouring centreline points');
  ok(body(c1.lines).slice(25).every((a, i) => Math.abs(a[0] - pts[i + 20][0]) < 1e-9 && Math.abs(a[2] - pts[i + 21][0]) < 1e-9), 'the flare covers the last fifth of the centreline');
  const flareS = s1.lines.filter(a => a[4] === '#ffb23c' && a[5] === 7);
  ok(flareS.length === 2 && flareS[1][0] === 170 && flareS[1][1] === 50 && flareS[1][2] === 210 && flareS[1][3] === 50, `a straight beam keeps its flare on the last fifth only (x ${flareS[1] && flareS[1][0]} to ${flareS[1] && flareS[1][2]})`);
  const ghostS = run(straight, .5), ghostC = run(curved, .5);
  ok(ghostS.lines.length === 1 && ghostC.lines.length === 25 && ghostC.lines.every((a, i) => a[4] === '#ff7a28' && Math.abs(a[0] - pts[i][0] - 1.5) < 1e-9 && Math.abs(a[1] - pts[i][1] - 1.5) < 1e-9
    && Math.abs(a[2] - pts[i + 1][0] - 1.5) < 1e-9 && Math.abs(a[3] - pts[i + 1][1] - 1.5) < 1e-9),
    `the ghost line follows the same centreline (${ghostS.lines.length} piece straight, ${ghostC.lines.length} curved)`);
}

console.log(`${path.basename(file)}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
