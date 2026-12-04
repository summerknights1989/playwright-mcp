#!/usr/bin/env node
// W1 smoke test: gun stats and Index values, read from the real code with stubbed game state.
//   node w1-smoke.js ["AUREL APEX 14.html"]
// No browser and no real game loop: fireGun / fireHeat / updateArc / shoot / weaponStats are compiled
// out of the file and run against stubs.
const fs = require('fs');
const path = require('path');

const file = path.resolve(process.argv[2] || path.join(__dirname, 'AUREL APEX 14.html'));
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
const seededMath = r => { const m = Object.create(Math); m.random = () => r; return m; };

// ---- real constants and helpers ------------------------------------------------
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
  ${extractFunction('laserRange')}
  return { WEAPONS, SPARK_FAN, STAR_SPREAD, laserDamage, gunRange, POWER_LIVE, powerTier, projThick, laserRange };
`)();
const { WEAPONS, SPARK_FAN, STAR_SPREAD, laserDamage, gunRange, powerTier, projThick, laserRange } = REAL;

// W2a: the game's own curve helpers (none on builds before patch 15).
const w2cHelpers = src.includes('      function curveEnv(') ? extractFunction('gateFade') + '\n' + extractFunction('curveEnv') + '\n' : ''; // W2c split the envelope out of curveOffset
const curveSrc = src.includes('      const CURVE = {')
  ? src.slice(src.indexOf('      const CURVE = {'), src.indexOf('\n      };', src.indexOf('      const CURVE = {')) + 9)
    + '\n' + extractLine('      const curveAmp = ') + '\n' + w2cHelpers + extractFunction('curveOffset')
  : 'const CURVE = {}; const curveAmp = () => 0; function curveOffset() { return 0; }';
const { CURVE, curveAmp, curveOffset } = new Function('POWER_LIVE', 'game', `${curveSrc}\nreturn { CURVE, curveAmp, curveOffset };`)(15, { floor: null, gate: null });

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const RED15 = laserDamage(15), RED1 = laserDamage(1);
const deg = r => r * 180 / Math.PI;

ok(RED1 === 10 && RED15 === 20, `Red's hit is 10 at Power 1 and 20 at Power 15 (got ${RED1}, ${RED15})`);
ok(Math.abs(gunRange(15) - 225.75) < 1e-9, `Red's reach at Power 15 is 225.75 px (got ${gunRange(15)})`);
const R15 = gunRange(15);

// ---- fireGun: spawn one volley and read the bullets -------------------------------
function volley(gun, power = 15, rand = .5, extra = {}) {
  const game = { player: { x: 100, y: 40, w: 10, h: 16, face: 1, power, fireCd: 0, muzzle: 0, aim: 0, recoil: 0, voidCh: 1 }, bullets: [], particles: [], shake: 0 };
  const heat = [];
  const fireGun = make('fireGun', {
    game, Math: seededMath(rand), CURVE, curveAmp, explicitAim: () => null, trackAim: () => {}, WEAPONS, SPARK_FAN, STAR_SPREAD,
    laserDamage, gunRange, powerTier, projThick, Sound: { sfx() {} },
    awakeEnemies: () => [], enemyBox: e => e, boxDistance: () => 999, // W5: the Point Blank blast
 addHeat: a => heat.push(a), burst() {},
  });
  fireGun(gun);
  return { bullets: game.bullets, heat: heat.reduce((a, b) => a + b, 0), cd: game.player.fireCd, voidCd: game.player.voidCd, ...extra };
}
const mult = (gun, b) => b.damage / laserDamage(15);

section('Red');
ok((src.match(/p\.fireCd = \.15;/g) || []).length === 2 && /p\.fireCd = \.15;/.test(extractFunction('shoot')),
  'Red fires every .15 s (the Void also leaves the shared cooldown at the swap\'s .15 s, W7)');
ok(Math.abs(1 / .15 - 6.7) < .05, `Red rate is 6.7 shots/s (${(1 / .15).toFixed(2)})`);
ok(/addHeat\(1\);/.test(extractFunction('shoot')), 'Red adds 1 heat per shot');
{
  const game = { floor: { beams: [] }, player: { weapon: 'red', x: 100, y: 40, w: 10, h: 16, face: 1, power: 15, fireCd: 0, muzzle: 0, aim: 0, recoil: 0, dash: null }, bullets: [], particles: [], shake: 0 };
  const heat = [];
  const shoot = make('shoot', {
    game, scripted: () => false, POWER_LIVE: 15, CURVE, curveAmp, WEAPONS, explicitAim: () => null, trackAim: () => {}, projThick, powerTier, laserRange, laserDamage,
    addHeat: a => heat.push(a), burst() {}, PAL: { danger: '#ff4d5e' }, Sound: { sfx() {} },
    fireRateMul: () => 1, // W7: the bolt records the gap to the bolt behind it
  });
  shoot();
  const b = game.bullets[0];
  ok(game.bullets.length === 1 && b.kind === 'red' && b.damage === RED15, 'Red bolt does 1.0 x Red at Power 15');
  ok(b.range === R15, `Red range at Power 15 is ${R15.toFixed(2)} px`);
  ok(game.player.fireCd === .15 && heat[0] === 1, 'Red: interval .15 s, heat 1');
}

section('Heat');
{
  const fire = charge => {
    const e = { x: 300, y: 40, w: 30, h: 40, alive: true };
    const hits = [], heat = [];
    const game = { floor: { beams: [] }, player: { x: 100, y: 40, w: 10, h: 16, face: 1, power: 15, fireCd: 0, muzzle: 0, aim: 0, recoil: 0, heatAim: null }, shake: 0 };
    const fireHeat = make('fireHeat', {
      game, CURVE, explicitAim: () => null, trackAim: () => {}, projThick, powerTier, beamEnd: (ox, oy, dir, range) => ({ range, x: ox + dir.x * range, y: oy + dir.y * range }),
      laserRange, laserDamage, awakeEnemies: () => [e], segmentHitsBox: () => [e.x + 5, e.y + 5], enemyBox: en => en, damageEnemy: (en, amount) => hits.push(amount),
      impactFx() {}, clamp, emitSmoke() {}, knockBack() {}, addHeat: a => heat.push(a), burst() {}, Sound: { sfx() {} }, SHOT_TOP: 30, FLOOR: 240,
    });
    fireHeat(charge);
    return { hits, heat: heat.reduce((a, b) => a + b, 0), cd: game.player.fireCd };
  };
  const tap = fire(.1), full = fire(1);
  near(tap.hits[0] / RED15, 1.2, 1e-9, 'Heat tap: 1.2 x Red');
  near(full.hits[0] / RED15, 4.0, 1e-9, 'Heat full charge: 4.0 x Red');
  near(tap.heat, 1.4, 1e-9, 'Heat tap: 1.4 heat');
  near(full.heat, 5, 1e-9, 'Heat full charge: 5 heat');
  ok(tap.cd === .3 && Math.abs(1 / .3 - 3.3) < .05, 'Heat tap rate is 3.3 shots/s');
  ok(WEAPONS.heat.rangeMul === undefined, 'Heat uses Red\'s range (226 px at Power 15)');
}

section('Spark');
{
  const v = volley('spark');
  ok(v.bullets.length === 5, `Spark fires 5 pellets (got ${v.bullets.length})`);
  near(v.bullets.reduce((s, b) => s + mult('spark', b), 0), 2.5, 1e-9, 'Spark volley is 2.5 x Red');
  ok(v.bullets.every(b => near0(mult('spark', b), .5)), 'each pellet is 0.5 x Red');
  const ang = v.bullets.map(b => Math.atan2(b.vy, b.vx)).sort((a, b) => a - b);
  near(deg(ang[4] - ang[0]), 13, 1e-9, 'Spark fan is 13 degrees');
  ok(ang.every((a, i) => i === 0 || near0(deg(a - ang[i - 1]), 3.25)), 'pellets sit 3.25 degrees apart');
  for (const r of [0, 1]) {
    const j = volley('spark', 15, r).bullets.map(b => Math.atan2(b.vy, b.vx));
    ok(j.every(a => Math.abs(deg(a)) <= 6.5 + .58), `jitter stays inside the fan (random ${r})`);
  }
  ok(v.heat === 2 && v.cd === .5, 'Spark: heat 2, interval .5 s (2.0 shots/s)');
  near(v.bullets[0].range, 136, .01, 'Spark range is 136 px at Power 15');
  ok(WEAPONS.spark.dmgMul === undefined, 'Spark has no extra damage multiplier');
}

section('Arc');
{
  const foes = [0, 1, 2, 3].map(i => ({ x: 180 + i * 40, y: 40, w: 20, h: 30, alive: true, room: 0 }));
  const game = { floor: { active: 0 }, player: { x: 100, y: 40, w: 10, h: 16, face: 1, power: 15, fireCd: 0, muzzle: 0, aim: 0, recoil: 0, arcOn: true, arc: null }, enemies: foes };
  const hits = [], heat = [];
  const updateArc = make('updateArc', {
    game, explicitAim: () => null, trackAim: () => {}, clamp, enemyDarkness: () => 0, gunRange, WEAPONS, laserDamage,
    enemyBox: e => ({ x: e.x, y: e.y, w: e.w, h: e.h }), enemyCenter: e => [e.x + e.w / 2, e.y + e.h / 2],
    addHeat: a => heat.push(a), damageEnemy: (e, amount) => hits.push({ e, amount }), Sound: { sfx() {} },
  });
  const dt = 1 / 240, secs = 20;
  for (let i = 0; i < secs / dt; i++) updateArc(dt);
  const ticks = hits.length / 3;
  ok(game.player.arc.chain.length === 3, `Arc chains to 3 targets (got ${game.player.arc.chain.length})`);
  near(ticks / secs, 4.5, .06, 'Arc ticks 4.5 times a second');
  near(hits[0].amount / RED15, .32, 1e-9, 'Arc tick is .32 x Red');
  ok(hits.every(h => near0(h.amount / RED15, .32)), 'every hop takes the same .32');
  near(heat.reduce((a, b) => a + b, 0) / secs, 4, .01, 'Arc adds 4 heat per second while held');
  near(gunRange(15) * WEAPONS.arc.rangeMul, 158, .01, 'Arc range is 158 px at Power 15');
  ok(!/ARC_CHAIN_DAMAGE/.test(src), 'the old chain falloff is gone');
}

section('Acid');
{
  const v = volley('acid');
  ok(v.bullets.length === 3, `Acid lobs 3 globs (got ${v.bullets.length})`);
  near(v.bullets.reduce((s, b) => s + mult('acid', b), 0), 1.5, 1e-9, 'Acid volley is 1.5 x Red');
  const ang = v.bullets.map(b => Math.atan2(b.vy, b.vx)).sort((a, b) => a - b);
  near(deg(ang[2] - ang[0]), 11.46, .01, 'Acid fan is about 11 degrees');
  ok(v.heat === 1.5 && v.cd === .33, 'Acid: heat 1.5, interval .33 s (3.0 shots/s)');
  near(v.bullets[0].range, 147, .01, 'Acid range is 147 px at Power 15');
}

section('Plasma');
{
  const v = volley('plasma');
  ok(v.bullets.length === 1 && near0(mult('plasma', v.bullets[0]), 1.8), 'Plasma orb is 1.8 x Red');
  ok(v.bullets[0].damage === 36, `Plasma damage is 36 at Power 15 (got ${v.bullets[0].damage})`);
  ok(v.cd === .55 && Math.abs(1 / .55 - 1.8) < .05, 'Plasma interval .55 s (1.8 shots/s)');
  ok(v.heat === 2, 'Plasma heat 2');
  near(v.bullets[0].range, 203, .01, 'Plasma range is 203 px at Power 15');
}

section('Rainbow');
{
  const v = volley('rainbow');
  ok(v.bullets.length === 1 && near0(mult('rainbow', v.bullets[0]), .7), 'Rainbow star is .7 x Red');
  ok(v.cd === .18 && Math.abs(1 / .18 - 5.6) < .05, 'Rainbow interval .18 s (5.6 shots/s)');
  ok(v.heat === 1, 'Rainbow heat 1');
  near(v.bullets[0].range, 271, .01, 'Rainbow range is 271 px at Power 15');
  const lo = volley('rainbow', 15, 0).bullets[0], hi = volley('rainbow', 15, 1).bullets[0];
  near(deg(Math.atan2(lo.vy, lo.vx)), -1.5, 1e-9, 'Rainbow spread low edge is -1.5 degrees');
  near(deg(Math.atan2(hi.vy, hi.vx)), 1.5, 1e-9, 'Rainbow spread high edge is +1.5 degrees');
}

section('Void');
{
  const v = volley('void');
  ok(v.bullets.length === 1 && near0(mult('void', v.bullets[0]), 4), 'Void collapse is 4.0 x Red');
  ok(v.voidCd === 1.25 && Math.abs(1 / 1.25 - .8) < .01, 'Void interval 1.25 s (0.8 shots/s) on the Void alone (W7)');
  ok(v.cd === .15, 'Void leaves the shared cooldown at the swap\'s .15 s, so the other gun can act inside the hold (W7)');
  ok(v.heat === 4.5, 'Void heat 4.5');
  near(v.bullets[0].range, 136, .01, 'Void range is 136 px at Power 15 (full charge)');
}

section('Index');
{
  const ix = new Function('WEAPONS', 'clamp', `
    ${extractBlock('      const WEAPON_INDEX = {', '};')}
    ${extractLine('      const dmgPips = ')}
    ${extractLine('      const ratePips = ')}
    ${extractLine('      const rangePips = ')}
    ${extractLine('      const heatPips = ')}
    const weaponSecret = w => !!w.secret;
    ${extractFunction('weaponStats')}
    return { dmgPips, ratePips, rangePips, heatPips, weaponStats };
  `)(WEAPONS, clamp);
  const want = {
    red: { d: 2, r: 4, n: 4, h: 1 }, heat: { d: 2, dMax: 5, r: 2, n: 4, h: 1, hMax: 5 }, spark: { d: 5, r: 2, n: 1, h: 2 }, arc: { d: 1, r: 3, n: 2, h: 4 },
    acid: { d: 3, r: 2, n: 1, h: 2 }, plasma: { d: 4, r: 1, n: 3, h: 2 }, rainbow: { d: 1, r: 3, n: 5, h: 1 }, void: { d: 5, r: 1, n: 1, h: 5 },
  };
  const dmg = { red: 1, heat: 1.2, spark: 2.5, arc: .32, acid: 1.5, plasma: 1.8, rainbow: .7, void: 4 };
  const rate = { red: 6.7, heat: 3.3, spark: 2, arc: 4.5, acid: 3, plasma: 1.8, rainbow: 5.6, void: .8 };
  const range = { red: 226, heat: 226, spark: 136, arc: 158, acid: 147, plasma: 203, rainbow: 271, void: 136 };
  const heat = { red: 1, heat: 1.4, spark: 2, arc: 4, acid: 1.5, plasma: 2, rainbow: 1, void: 4.5 };
  for (const gun of Object.keys(want)) {
    const s = ix.weaponStats(gun), w = want[gun];
    const show = (a, b) => a === b ? String(a) : a + '-' + b;
    ok(ix.dmgPips(s.dmg) === w.d && ix.dmgPips(s.dmgMax) === (w.dMax ?? w.d) && ix.ratePips(s.rate) === w.r && ix.rangePips(s.range) === w.n
      && ix.heatPips(s.heat) === w.h && ix.heatPips(s.heatMax) === (w.hMax ?? w.h),
      `${gun}: pips D/R/N/H = ${show(ix.dmgPips(s.dmg), ix.dmgPips(s.dmgMax))}/${ix.ratePips(s.rate)}/${ix.rangePips(s.range)}/${show(ix.heatPips(s.heat), ix.heatPips(s.heatMax))}`
      + ` (want ${show(w.d, w.dMax ?? w.d)}/${w.r}/${w.n}/${show(w.h, w.hMax ?? w.h)})`);
    near(s.dmg, dmg[gun], 1e-9, `${gun}: index damage`);
    near(s.rate, rate[gun], .06, `${gun}: index rate`);
    ok(s.range === range[gun], `${gun}: index range ${s.range} px`);
    near(s.heat, heat[gun], 1e-9, `${gun}: index heat`);
  }
  // The rendered card: run the real updateDetail() for each gun and read the markup it writes.
  const ui = {
    indexDetail: { style: { setProperty() {} } }, indexDetailCanvas: { hidden: false }, indexDetailIcon: { hidden: false, src: '' },
    indexDetailLocked: { hidden: false }, indexDetailName: { textContent: '' }, indexDetailSub: { innerHTML: '' }, indexDetailStats: { innerHTML: '' },
  };
  const pipLine = src.indexOf('const pips = ');
  const pips = new Function(`${src.slice(pipLine, src.indexOf('\n', pipLine))}\nreturn pips;`)();
  const render = gun => {
    make('updateDetail', {
      indexSel: gun, indexTab: 'weapons', ui, indexLocked: () => false, enemyStats: () => ({}), weaponStats: ix.weaponStats, weaponIcon: () => '',
      pips, dmgPips: ix.dmgPips, ratePips: ix.ratePips, rangePips: ix.rangePips, heatPips: ix.heatPips,
    })();
    return ui.indexDetailStats.innerHTML;
  };
  const chips = html => (html.match(/<span class="ds[^"]*">.*?<\/span>/g) || []).map(c => ({
    note: /class="ds note"/.test(c), label: /class="ds note"/.test(c) ? c.replace(/<[^>]*>/g, '') : /^<span class="ds[^"]*">([A-Z]+)/.exec(c)[1],
    lit: (c.match(/class="on"/g) || []).length, dim: (c.match(/class="charge"/g) || []).length, total: (c.match(/<i /g) || []).length,
  }));
  const FULL = 'DIM PIPS = FULL CHARGE \u00b7 HEAT PER SECOND HELD';
  const card = {
    red: [[2, 0], [4, 0], [4, 0], [1, 0], ''], heat: [[2, 3], [4, 0], [2, 0], [1, 4], FULL], spark: [[5, 0], [1, 0], [2, 0], [2, 0], ''], arc: [[1, 0], [2, 0], [3, 0], [4, 0], 'HEAT PER SECOND HELD'],
    acid: [[3, 0], [1, 0], [2, 0], [2, 0], ''], plasma: [[4, 0], [3, 0], [1, 0], [2, 0], ''], rainbow: [[1, 0], [5, 0], [3, 0], [1, 0], ''], void: [[5, 0], [1, 0], [1, 0], [5, 0], ''],
  };
  for (const gun of Object.keys(card)) {
    const got = chips(render(gun)), w = card[gun];
    const stats = got.filter(c => !c.note);
    ok(stats.length === 4 && stats.map(c => c.label).join() === 'DMG,RNG,RATE,HEAT', `${gun}: card has DMG / RNG / RATE / HEAT chips`);
    ok(stats.every((c, i) => c.total === 5 && c.lit === w[i][0] && c.dim === w[i][1]),
      `${gun}: card pips lit/dim = ${stats.map(c => c.lit + '+' + c.dim).join(' ')} (want ${w.slice(0, 4).map(c => c.join('+')).join(' ')})`);
    const notes = got.filter(c => c.note).map(c => c.label);
    ok(notes.length === (w[4] ? 1 : 0) && (!w[4] || notes[0] === w[4]), `${gun}: card note is "${notes.join(' / ')}" (want "${w[4]}")`);
  }
  ok(/#indexDetailStats:has\(> \.ds:nth-child\(4\)\) \.ds\.note \{[^}]*grid-column: 1 \/ -1/.test(html), 'the note chip spans both grid columns');
  ok(/i < top \? 'charge'/.test(src), 'pips can show a charged range');
  ok(/\.index-pips i\.charge \{/.test(html), 'charged pips are styled');
  ok(!/Math\.round\(st\.range \* 5\)/.test(src), 'the old RNG bar formula is gone');
}

function near0(a, b) { return Math.abs(a - b) < 1e-9; }

console.log(`${path.basename(file)}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
