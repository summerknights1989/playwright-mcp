#!/usr/bin/env node
// W2b smoke test: curves for Acid and Arc, read from the real code with stubbed game state.
//   node w2b-smoke.js ["AUREL APEX 16.html"]
// Acid: the glob's box rides the spiral, the spiral widens with distance and straightens before the floor
// or the ceiling, so it lands (and leaves its puddle) where the plain arc would have.
// Arc: the bolt is a zigzag whose ends sit exactly on the nodes it damages, with teeth under 8px.
const fs = require('fs');
const path = require('path');

const file = path.resolve(process.argv[2] || path.join(__dirname, 'AUREL APEX 16.html'));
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

// ---- real constants and helpers ------------------------------------------------
const w2cHelpers = src.includes('      function curveEnv(') ? extractFunction('gateFade') + '\n' + extractFunction('curveEnv') + '\n' : ''; // W2c split the envelope out of curveOffset
const curveSrc = extractBlock('      const CURVE = {', '\n      };') + '\n' + extractLine('      const curveAmp = ') + '\n' + w2cHelpers + extractFunction('curveOffset');
const compileCurve = (shotTop = SHOT_TOP) => new Function('POWER_LIVE', 'FLOOR', 'SHOT_TOP', 'game', `${curveSrc}\nreturn { CURVE, curveAmp, curveOffset };`)(15, FLOOR, shotTop, { floor: null, gate: null });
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
  return { WEAPONS, SPARK_FAN, laserDamage, gunRange, powerTier, projThick };
`)();
const { WEAPONS, SPARK_FAN, STAR_SPREAD, laserDamage, gunRange, powerTier, projThick } = REAL;
const enemyBox = make('enemyBox', { SPECIES: undefined });
const enemyCenter = make('enemyCenter', { enemyBox });

if (!CURVE.acid || !CURVE.arc) { console.log(`${file}: this build has no W2b code (CURVE.acid / CURVE.arc missing)`); process.exit(1); }
section('curve helpers');
ok(CURVE.acid.amp === 0 && CURVE.acid.span === 0 && CURVE.acid.wave === 72 && CURVE.acid.fade === 7, 'Acid: no spiral (W7): the glob flies its lobbed arc; wave and landing fade stay in the table');
ok(CURVE.acid.fade > CURVE.acid.amp + CURVE.acid.span, 'Acid: the landing fade is longer than the deepest spiral, so the box can never touch down early');
ok(CURVE.arc.lo === 1.5 && CURVE.arc.span === 4 && CURVE.arc.third === 3 && CURVE.arc.thirdWave === 1.5, 'Arc: teeth 1.5 to 5.5px, third strand 1.5 to 4.5px plus a 1.5px wave');
for (const power of [1, 2, 5, 10, 14, 15, 20]) {
  ok(curveAmp(CURVE.acid, power) < 8 && CURVE.arc.lo + CURVE.arc.span < 8 && CURVE.arc.lo + CURVE.arc.third + CURVE.arc.thirdWave < 8,
    `amplitude stays under 8px at power ${power} (acid ${curveAmp(CURVE.acid, power)}, arc ${CURVE.arc.lo + CURVE.arc.span} / ${CURVE.arc.lo + CURVE.arc.third + CURVE.arc.thirdWave})`);
}
near(curveAmp(CURVE.acid, 1), 0, 1e-12, 'Acid amplitude at Power 1 (W7: no spiral)');
near(curveAmp(CURVE.acid, 15), 0, 1e-12, 'Acid amplitude at Power 15 (W7: no spiral)');
near(curveAmp(CURVE.acid, 20), 0, 1e-12, 'Acid amplitude is 0 past Power 15');
{
  const g = { amp: 6.5, wave: 72, ramp: 58.8, fade: 7, by: 150, h: 9 }; // mid-air: 65px above the floor
  const peak = (s, over = {}) => Math.abs(curveOffset({ ...g, phase: Math.PI / 2 - s * 2 * Math.PI / 72, ...over }, s));
  ok(curveOffset({ ...g, phase: 0 }, 0) === 0, 'the glob leaves the muzzle on its line (offset 0 at s = 0)');
  near(peak(30), 6.5 * 30 / 58.8, 1e-9, 'the spiral is still shallow 30px out');
  near(peak(58.8), 6.5, 1e-9, 'the spiral reaches full depth at 40% of the range');
  near(peak(300), 6.5, 1e-9, 'it stays at full depth past that');
  ok(curveOffset({ ...g, by: FLOOR - 9 }, 60) === 0, 'zero offset when the box bottom is on the floor');
  near(peak(60, { by: FLOOR - 9 - 3.5 }), 6.5 * .5, 1e-9, 'half depth 3.5px above the floor');
  near(peak(60, { by: FLOOR - 9 - 7 }), 6.5, 1e-9, 'full depth 7px above the floor');
  ok(curveOffset({ ...g, by: SHOT_TOP }, 60) === 0, 'zero offset when the box top is on the ceiling');
  near(peak(60, { by: SHOT_TOP + 3.5 }), 6.5 * .5, 1e-9, 'half depth 3.5px below the ceiling');
  near(peak(60, { by: SHOT_TOP + 7 }), 6.5, 1e-9, 'full depth 7px below the ceiling');
  const red = { amp: 6.5, wave: 80, by: 150, h: 9 };
  near(curveOffset(red, 20), 6.5, 1e-9, 'Red (no fade) is unaffected by the floor and ceiling rule');
  ok(curveOffset({ ...red, by: FLOOR - 9 }, 20) !== 0, 'a bullet without a fade keeps its curve right down to the floor');
}

// ---- spawn ----------------------------------------------------------------------
section('acid spawn');
function fireAcid(power) {
  const game = { player: { x: 100, y: 40, w: 10, h: 16, face: 1, power, fireCd: 0, muzzle: 0, aim: 0, recoil: 0, voidCh: 1 }, bullets: [], particles: [], shake: 0 };
  const fireGun = make('fireGun', {
    game, Math: seededMath(.5), explicitAim: () => null, trackAim: () => {}, WEAPONS, SPARK_FAN, STAR_SPREAD, CURVE, curveAmp,
    laserDamage, gunRange, powerTier, projThick, Sound: { sfx() {} },
    awakeEnemies: () => [], enemyBox: e => e, boxDistance: () => 999, // W5: the Point Blank blast
 addHeat() {}, burst() {},
  });
  fireGun('acid');
  return game.bullets;
}
for (const power of [1, 15]) {
  const p = fireAcid(power), R = gunRange(power) * WEAPONS.acid.rangeMul;
  ok(p.length === 3, `Acid power ${power}: three globs`);
  ok(p.every(b => b.bx === b.x && b.by === b.y && b.startX === b.x && b.startY === b.y), `Acid power ${power}: each glob has its own base line from its spawn box`);
  ok(p.every(b => b.amp === curveAmp(CURVE.acid, power) && b.wave === 72 && b.fade === 7 && Math.abs(b.ramp - R * .4) < 1e-9), `Acid power ${power}: amplitude, wave, fade and ramp on every glob`);
  ok(p.every((b, i) => Math.abs(b.phase - i * Math.PI * 2 / 3) < 1e-12), `Acid power ${power}: the three globs are 120 degrees apart`);
  ok(p.every(b => Math.abs(b.damage - laserDamage(power) * .5) < 1e-12 && b.range === R && b.g === 200 && Math.abs(Math.hypot(b.vx, b.vy) - 260) < 1e-9), `Acid power ${power}: damage, range, gravity and speed unchanged`);
  ok(p.map(b => +(Math.atan2(b.vy, b.vx)).toFixed(6)).join() === '-0.1,0,0.1', `Acid power ${power}: the 11.46 degree fan is unchanged`);
}

// ---- flight: the box rides the spiral and lands where the plain arc would -----------------
section('acid flight');
function flight(bullet, { maxSteps = 600, dt = 1 / 240, shotTop = SHOT_TOP } = {}) {
  const curveOffset = compileCurve(shotTop).curveOffset; // the helper closes over the ceiling height
  const puddles = [];
  const game = { player: { x: 0, y: 0, w: 10, h: 16, dash: null, face: 1 }, gate: { open: true, x: 900, w: 10 }, floor: { rooms: [] }, bullets: [bullet], enemies: [], particles: [], worldWidth: 1000, circuit: null };
  const env = {
    game, emitBulletTrail() {}, updateVoid: () => false, steerPlasma() {}, MOBS_CLASSIC: false, ELDRITCH: {},
    spawnPuddle: x => puddles.push(x), overlap: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
    owns: () => false, hurt() {}, hitGate() {}, enemyBox: e => e, damageEnemy() {}, knockBack() {},
    burst() {}, impactFx() {}, emitSmoke() {}, Sound: { sfx() {} }, PAL: { danger: '#ff4d5e', alien: '#a86aff' },
    RAINBOW: ['#ff5a64', '#ffb23c', '#ffe95a', '#5fe36b', '#4aa8ff', '#b07cff'], clamp, SHOT_TOP: shotTop, FLOOR,
    layerOn: () => true, ringFx() {}, IMPACT_RING: {}, curveOffset,
  };
  const updateBullets = make('updateBullets', env);
  let n = 0, maxOff = 0, consistent = true, offAtEnd = null;
  while (game.bullets.length && n < maxSteps) {
    updateBullets(dt); n++;
    if (!game.bullets.length) { offAtEnd = Math.hypot(bullet.x - (bullet.bx ?? bullet.x), bullet.y - (bullet.by ?? bullet.y)); break; }
    if (bullet.bx !== undefined) {
      const s = Math.hypot(bullet.bx - bullet.startX, bullet.by - bullet.startY), off = curveOffset(bullet, s);
      if (Math.abs(bullet.x - (bullet.bx - bullet.dirY * off)) > 1e-9 || Math.abs(bullet.y - (bullet.by + bullet.dirX * off)) > 1e-9) consistent = false;
      maxOff = Math.max(maxOff, Math.abs(off));
    }
  }
  return { n, puddles, maxOff, consistent, offAtEnd, baseX: bullet.bx ?? bullet.x, landed: bullet.y + bullet.h >= FLOOR || bullet.y <= shotTop };
}
const glob = (curve, power = 15, angle = 0, phase = 0) => {
  const thick = projThick(powerTier(power)), R = gunRange(power) * WEAPONS.acid.rangeMul, [ox, oy] = MUZZLE;
  const b = { x: ox - thick / 2, y: oy - thick / 2, w: thick, h: thick, vx: Math.cos(angle) * 260, vy: Math.sin(angle) * 260, g: 200, dirX: Math.cos(angle), dirY: Math.sin(angle),
    life: 1.4, age: 0, kind: 'acid', damage: laserDamage(power) * .5, startX: ox, startY: oy, range: R, tier: powerTier(power) };
  return curve ? { ...b, startX: ox - thick / 2, startY: oy - thick / 2, bx: ox - thick / 2, by: oy - thick / 2, amp: curveAmp(CURVE.acid, power), wave: 72, ramp: R * .4, fade: 7, phase } : b;
};
for (const [label, power, angle] of [['level, Power 15', 15, 0], ['level, Power 1', 1, 0], ['aimed 20 degrees down', 15, .35], ['aimed 30 degrees up', 15, -.52], ['aimed 70 degrees up (ceiling)', 15, -1.22]]) {
  const straight = flight(glob(false, power, angle)), curved = flight(glob(true, power, angle));
  ok(curved.consistent, `Acid ${label}: the collision box is the base arc (no spiral offset) at every step`);
  ok(curved.n === straight.n, `Acid ${label}: curved and plain globs end on the same step (${straight.n})`);
  ok(curved.puddles.length === straight.puddles.length && curved.puddles.every((x, i) => x === straight.puddles[i]), `Acid ${label}: the puddle lands on the same spot (${curved.puddles.map(x => x.toFixed(2)).join()} vs ${straight.puddles.map(x => x.toFixed(2)).join()})`);
  if (curved.landed) ok(curved.offAtEnd === 0, `Acid ${label}: the spiral has fully straightened when the glob lands (offset ${curved.offAtEnd})`);
  else ok(curved.offAtEnd === 0, `Acid ${label}: runs out of range in the air on its plain arc (offset ${curved.offAtEnd})`);
  ok(curved.maxOff <= curveAmp(CURVE.acid, power) + 1e-9, `Acid ${label}: deepest point ${curved.maxOff.toFixed(2)}px (limit ${curveAmp(CURVE.acid, power)})`);
}
{
  const flat = flight(glob(true, 15, 0));
  ok(flat.puddles.length === 1 && flat.maxOff === 0, `Acid level at Power 15: one puddle, no spiral (${flat.maxOff}px off the arc)`);
  const p1 = flight(glob(true, 1, 0));
  ok(p1.puddles.length === 0 && p1.maxOff === 0, `Acid level at Power 1: runs out of range in the air, no spiral (${p1.maxOff}px off the arc)`);
  const up = flight(glob(true, 15, -.9)); // long climb, then the range runs out in the air
  ok(up.puddles.length === 0 && up.n === flight(glob(false, 15, -.9)).n, 'Acid aimed 52 degrees up: runs out of range in the air on the same step as the plain glob');
  // The real ceiling (y = 30) is out of reach from this muzzle, so the ceiling rule is exercised with a lower one.
  const lowCeil = { shotTop: 120 };
  const ceilStraight = flight(glob(false, 15, -1.22), lowCeil), ceilCurved = flight(glob(true, 15, -1.22), lowCeil);
  ok(ceilCurved.puddles.length === 0 && ceilCurved.landed, 'Acid aimed 70 degrees up under a low ceiling: removed by the ceiling, no puddle');
  ok(ceilCurved.n === ceilStraight.n && ceilCurved.offAtEnd === 0, `Acid under a low ceiling: ends on the same step as the plain glob (${ceilStraight.n}) with the spiral straightened`);
  const noFade = flight({ ...glob(true, 15, 0), fade: 0 });
  ok(noFade.puddles.length === 1 && noFade.puddles[0] === flat.puddles[0], `without the fade the puddle lands on the same spot (${Math.abs(noFade.puddles[0] - flat.puddles[0]).toFixed(1)}px away: the fade has nothing left to straighten)`);
}

// ---- Arc: the bolt is a zigzag whose ends are the nodes it damages ------------------------
section('arc art');
function arcArt({ targets = [], power = 15, time = 1.234, dir = { x: 1, y: 0 } }) {
  const lines = [];
  const g = { save() {}, restore() {}, drawImage() {}, globalCompositeOperation: 'source-over', imageSmoothingEnabled: false, globalAlpha: 1 };
  const chain = targets.map(([cx, cy]) => ({ x: cx, y: cy - 15, tier: 1, alive: true })); // box 26 x 30, centred on (cx, cy)
  const game = { player: { arcOn: true, power, arc: { ox: MUZZLE[0], oy: MUZZLE[1], dir, chain, tick: 0 } }, floor: { active: 0 } };
  const drawArc = make('drawArc', { game, visualTime: time, gunRange, WEAPONS, CURVE, FLOOR, SHOT_TOP, powerTier, lightSprite: () => ({}), g, pixelLine: (...a) => lines.push(a), rect() {}, enemyCenter, layerOn: () => true });
  drawArc(0);
  return { lines, chain };
}
function strand(lines, index, hops) {
  // one strand = the runs of '#4aa8ff' / '#8cc8ff' body lines; strand 0 is first, then 1, then 2
  const body = lines.filter(a => (a[4] === '#4aa8ff' || a[4] === '#8cc8ff') && a[5] >= 2);
  const per = hops.map(([a, b]) => Math.max(4, Math.round(Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1])) / 6))); // n points after the start = n segments
  const total = per.reduce((s, n) => s + n, 0);
  return body.slice(index * total, (index + 1) * total);
}
function offsets(seg, a, b) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
  const pts = [[seg[0][0], seg[0][1]], ...seg.map(l => [l[2], l[3]])];
  return pts.map(p => (p[0] - a[0]) * nx + (p[1] - a[1]) * ny);
}
{
  const target = [420, 200], a = MUZZLE;
  const { lines } = arcArt({ targets: [target] });
  const s0 = strand(lines, 0, [[a, target]]), s1 = strand(lines, 1, [[a, target]]), s2 = strand(lines, 2, [[a, target]]);
  ok(s0.length === Math.max(4, Math.round(Math.hypot(target[0] - a[0], target[1] - a[1]) / 6)), `Arc: one strand has ${s0.length} teeth on a ${Math.hypot(target[0] - a[0], target[1] - a[1]).toFixed(0)}px hop`);
  ok(s0[0][0] === a[0] && s0[0][1] === a[1] && s0[s0.length - 1][2] === target[0] && s0[s0.length - 1][3] === target[1], 'Arc: the bolt starts at the muzzle and ends exactly on the target centre (the point it damages)');
  for (const [name, seg, limit] of [['first', s0, 5.5], ['second', s1, 5.5], ['third', s2, 6]]) {
    const off = offsets(seg, a, target), inner = off.slice(1, -1);
    ok(off[0] === 0 && off[off.length - 1] === 0, `Arc ${name} strand: no offset at either end`);
    ok(inner.every((v, i) => Math.sign(v) === (i % 2 ? -1 : 1) * (name === 'second' ? -1 : 1)), `Arc ${name} strand: every tooth swaps sides`);
    ok(Math.max(...inner.map(Math.abs)) <= limit + 1e-9 && Math.max(...inner.map(Math.abs)) > 3, `Arc ${name} strand: deepest tooth ${Math.max(...inner.map(Math.abs)).toFixed(2)}px (limit ${limit})`);
    ok(Math.abs(inner[0]) < 1.2 && Math.abs(inner[inner.length - 1]) < 1.2, `Arc ${name} strand: tapers to nothing at both ends (${Math.abs(inner[0]).toFixed(2)}px, ${Math.abs(inner[inner.length - 1]).toFixed(2)}px)`);
    ok(new Set(inner.map(v => v.toFixed(3))).size > inner.length * .6, `Arc ${name} strand: tooth depth varies from tooth to tooth`);
  }
  const o0 = offsets(s0, a, target), o1 = offsets(s1, a, target);
  ok(o0.slice(1, -1).every((v, i) => Math.sign(v) === -Math.sign(o1[i + 1])), 'Arc: the second strand winds the opposite way');
  const later = arcArt({ targets: [target], time: 1.3 });
  const o0b = offsets(strand(later.lines, 0, [[a, target]]), a, target);
  ok(o0b.length === o0.length && o0b.slice(1, -1).some((v, i) => Math.abs(v - o0[i + 1]) > .2), 'Arc: the teeth are re-rolled over time');
}
{
  const t1 = [420, 200], t2 = [480, 180];
  const { lines } = arcArt({ targets: [t1, t2] });
  const s0 = strand(lines, 0, [[MUZZLE, t1], [t1, t2]]);
  const n1 = Math.max(4, Math.round(Math.hypot(t1[0] - MUZZLE[0], t1[1] - MUZZLE[1]) / 6)); // segments in the first hop
  ok(s0[n1 - 1][2] === t1[0] && s0[n1 - 1][3] === t1[1] && s0[n1][0] === t1[0] && s0[n1][1] === t1[1], 'Arc chain: the first hop ends on target 1 and the second hop starts there');
  ok(s0[s0.length - 1][2] === t2[0] && s0[s0.length - 1][3] === t2[1], 'Arc chain: the last hop ends on target 2');
  const { lines: idle } = arcArt({ targets: [] });
  const reach = gunRange(15) * WEAPONS.arc.rangeMul, end = [MUZZLE[0] + reach, MUZZLE[1]];
  const si = strand(idle, 0, [[MUZZLE, end]]);
  ok(si[si.length - 1][2] === end[0] && si[si.length - 1][3] === end[1], `Arc with no target: the bolt ends at its full reach (${reach.toFixed(2)}px)`);
  const steep = arcArt({ targets: [], dir: { x: .6, y: .8 } });
  const r2 = Math.min(reach, (FLOOR - MUZZLE[1]) / .8);
  const se = strand(steep.lines, 0, [[MUZZLE, [MUZZLE[0] + .6 * r2, MUZZLE[1] + .8 * r2]]]);
  ok(Math.abs(se[se.length - 1][2] - (MUZZLE[0] + .6 * r2)) <= .5 + 1e-9 && Math.abs(se[se.length - 1][3] - FLOOR) <= .5 + 1e-9, `Arc aimed at the floor: the bolt stops on the floor (drawn at ${se[se.length - 1][2]}, ${se[se.length - 1][3]}; pixels are rounded)`);
}

console.log(`${path.basename(file)}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
