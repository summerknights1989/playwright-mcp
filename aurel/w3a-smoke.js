#!/usr/bin/env node
// W3a smoke test: the look layers of the five travelling shots (Red, Spark, Plasma, Rainbow, Void),
// read from the real code with a stubbed canvas.
//   node w3a-smoke.js ["AUREL APEX 18.html"]
// Nothing here is a stat: every check is about what is drawn, where, in which colour, at which tier.
const fs = require('fs');
const path = require('path');

const file = path.resolve(process.argv[2] || path.join(__dirname, 'AUREL APEX 18.html'));
const html = fs.readFileSync(file, 'utf8');
const src = html.split(/<script[^>]*>/).slice(1).map(s => s.split('</script>')[0]).sort((a, b) => b.length - a.length)[0];
if (!src.includes('W3a')) { console.log('this build has no W3a code'); process.exit(1); }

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
  const open = src.indexOf(') {', m.index); // the body starts after the parameter list (W3c gave hitFlavour a default argument)
  return src.slice(m.index + 1, bodyBrace(src, open)[1] + 1);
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
const finite = (...v) => v.every(n => typeof n === 'number' && Number.isFinite(n));
const RAINBOW = ['#ff5a64', '#ffb23c', '#ffe95a', '#5fe36b', '#4aa8ff', '#b07cff'];
const PAL = { danger: '#ef746f', warm: '#ffb23c' };

// ---- real constants and helpers ------------------------------------------------
const curveSrc = extractBlock('      const CURVE = {', '\n      };') + '\n' + extractLine('      const curveAmp = ') + '\n' +
  extractFunction('gateFade') + '\n' + extractFunction('curveEnv') + '\n' + extractFunction('curveOffset');
const { CURVE, curveAmp, curveOffset } = new Function('POWER_LIVE', 'game', `${curveSrc}\nreturn { CURVE, curveAmp, curveOffset };`)(15, { floor: null, gate: null });
const THICK = new Function(`${extractLine('      const POWER_LIVE = ')}\n${extractLine('      const PROJ_THICK = ')}\n${extractLine('      const projThick = ')}\n${extractLine('      const powerTier = ')}\nreturn { projThick, powerTier };`)();
const { projThick, powerTier } = THICK;
ok(JSON.stringify([0, 1, 2, 3].map(t => projThick(t))) === '[4,5,7,9]', 'the thickness ladder is still 4 / 5 / 7 / 9');

// ---- a canvas that records every primitive --------------------------------------
function recorder() {
  const calls = [];
  const g = { save() {}, restore() {}, translate() {}, rotate() {}, globalCompositeOperation: 'source-over', imageSmoothingEnabled: false, globalAlpha: 1, fillStyle: '',
    drawImage: (sprite, x, y, w, h) => calls.push({ type: 'glow', a: [sprite, x, y, w, h], alpha: g.globalAlpha, comp: g.globalCompositeOperation }) };
  const rec = (type, map) => (...a) => { calls.push({ type, a, alpha: g.globalAlpha, ...(map ? { out: map(a) } : {}) }); };
  const deps = { g, fillPoly: rec('poly', a => a[0]), rect: rec('rect'), pixelLine: rec('line'), sunRows: rec('sun'), pixelCircle: rec('circle'),
    lightSprite: c => c, RAINBOW, PAL, scene: { width: 800 }, MOBS_CLASSIC: false, ELDRITCH: {}, visualTime: 1.234, clamp };
  return { calls, deps };
}
function draw(bullets, cam = 0, enemyPass = false) {
  const { calls, deps } = recorder();
  const drawBullets = make('drawBullets', { game: { bullets }, curveOffset, layerOn: () => true, ...deps }); // W3c: the Acid glob's look layer
  drawBullets(cam, enemyPass);
  return calls;
}
const of = (calls, type, color) => calls.filter(c => c.type === type && (color === undefined || c.a[c.a.length - (type === 'poly' ? 1 : type === 'line' ? 2 : 1)] === color));
const firstIndex = (calls, type) => calls.findIndex(c => c.type === type);
const distPointSeg = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1);
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
};
const allFinite = calls => calls.every(c => c.a.every(v => typeof v !== 'number' || Number.isFinite(v)) && (!c.out || c.out.flat().every(v => !Number.isFinite(v) || Number.isFinite(v))));

// ================================================================= Red
section('Red: wake, twin streaks, shock V, needle body');
const redBullet = (tier, over = {}) => {
  const size = projThick(tier), x = 200, y = 100;
  return { kind: 'red', x, y, w: size, h: size, vx: 428, vy: 0, dirX: 1, dirY: 0, trail: 12 + tier * 5, age: .3, startX: 100, startY: y, range: 226,
    bx: x, by: y, amp: curveAmp(CURVE.red, 15), wave: CURVE.red.wave, visualTier: tier, tier, ...over };
};
for (let tier = 0; tier < 4; tier++) {
  const b = redBullet(tier), calls = draw([b]);
  const pre = calls.slice(0, firstIndex(calls, 'glow')); // the wake layers are drawn before the glow
  const wake = pre.filter(c => c.type === 'rect');
  const s = 100, trail = b.trail, half = b.w / 2;
  const P = d => [b.bx + b.w / 2 - d, b.by + b.h / 2 + curveOffset(b, s - d)];
  // W7: the wake stops 20px short of the bolt behind it (that bolt's tip is gap - 5 behind this centre).
  const wakeEnd = Math.min(trail + 1 + 10 + tier * 5, 428 * .15 - 25), wakeLen = Math.max(0, Math.floor(wakeEnd) - (Math.ceil(trail) + 2) + 1);
  ok(wake.length === wakeLen, `tier ${tier}: the wake is ${wakeLen}px long (${wake.length} px drawn; it would be ${10 + tier * 5}px without the W7 limit)`);
  ok(wake.every(c => (b.bx + b.w / 2 - (c.a[0] + .5)) <= 428 * .15 - 25 + 1e-9), `tier ${tier}: no wake pixel is further back than the bolt behind (gap ${(428 * .15).toFixed(1)}px)`);
  ok(wake.every(c => c.type === 'rect' && (c.a[4] === PAL.danger || c.a[4] === '#9b2f45')), `tier ${tier}: the wake is drawn in the bolt's reds only`);
  const worst = Math.max(...wake.map(c => { const cx = c.a[0] + .5, cy = c.a[1] + .5; let m = 1e9; for (let d = Math.ceil(trail) + 2; d <= trail + 2 + 10 + tier * 5; d++) m = Math.min(m, Math.hypot(cx - P(d)[0], cy - P(d)[1])); return m; }));
  ok(worst < 1e-9, `tier ${tier}: every wake pixel sits on the weave (worst ${worst.toExponential(1)}px)`);
  const off = Math.max(...wake.map(c => Math.abs(c.a[1] + .5 - (b.by + b.h / 2))));
  ok(off > 1, `tier ${tier}: the wake leaves the straight line with the weave (${off.toFixed(2)}px)`);
  ok(wake[0].alpha > .75 && wake[wake.length - 1].alpha < .1, `tier ${tier}: the wake fades from ${wake[0].alpha.toFixed(2)} to ${wake[wake.length - 1].alpha.toFixed(2)}`);
  ok(wake.every(c => c.a[2] === 1 && c.a[3] === 1), `tier ${tier}: the wake is one pixel wide`);
  // twin streaks (tier 2+) beside the body
  const streaks = of(pre, 'line', '#ff8f80');
  if (tier >= 2) {
    ok(streaks.length === 2, `tier ${tier}: two twin streaks`);
    ok(streaks.every(c => Math.abs(Math.abs(c.a[1] - (b.by + b.h / 2 + curveOffset(b, s - 2))) - (half + 2)) < 1e-9), `tier ${tier}: the streaks run beside the body, ${half + 2}px off the centreline`);
    ok(streaks.every(c => c.a[0] > c.a[2] && c.alpha === .55), `tier ${tier}: the streaks run backwards from the shoulders`);
    const dark = draw([redBullet(tier, { age: 7 / 12 + .001 })]).slice(0, 4).filter(c => c.type === 'line');
    ok(dark.length === 0, `tier ${tier}: the streaks blink off on every third 1/12s tick`);
  } else ok(streaks.length === 0, `tier ${tier}: no twin streaks`);
  // shock V (tier 3) ahead of the tip
  const vee = of(calls, 'line', '#ffffff');
  if (tier === 3) {
    ok(vee.length === 2, 'tier 3: the shock V is two white hairlines');
    ok(vee.every(c => Math.abs(c.a[0] - (b.bx + b.w / 2 + 7)) < 1e-9 && c.a[2] < c.a[0] && c.alpha === .7), 'tier 3: the V starts 7px ahead of the box centre and sweeps back');
    const sides = vee.map(c => c.a[3] - (b.by + b.h / 2 + curveOffset(b, s)));
    ok(sides[0] * sides[1] < 0 && sides.every(v => Math.abs(Math.abs(v) - (half + 4)) < 1e-9), 'tier 3: the V opens to both sides of the body');
  } else ok(vee.length === 0, `tier ${tier}: no shock V`);
  // body: still the first polygon of the branch, same tip, same tail tip, same width
  const polys = of(calls, 'poly');
  ok(polys[0].a[1] === '#5a1428', `tier ${tier}: the rim is still drawn first`);
  const xs = polys[0].out.map(p => p[0]);
  near(Math.max(...xs), b.bx + b.w / 2 + 5, 1e-9, `tier ${tier}: the tip is still 5px ahead of the box centre`);
  near(Math.min(...xs), b.bx + b.w / 2 - trail - 1, 1e-9, `tier ${tier}: the tail tip is still ${trail + 1}px behind it`);
  const straight = of(draw([redBullet(tier, { amp: 0 })]), 'poly').find(c => c.a[1] === '#ff8f80').out.map(p => p[1]);
  near(Math.max(...straight) - Math.min(...straight), b.w, 1e-9, `tier ${tier}: the hot body is still exactly one hitbox wide`);
  const tip = polys[0].out.reduce((m, p) => (p[0] > m[0] ? p : m), polys[0].out[0]);
  near(tip[1], b.by + b.h / 2 + curveOffset(b, s + 5), 1e-9, `tier ${tier}: the tip rides the weave`);
  // the needle: the tail is widest at the shoulders and thins all the way back
  const widest = Math.max(...polys[0].out.map(p => Math.abs(p[1] - (b.by + b.h / 2 + curveOffset(b, s - 2)))));
  const mid = widest * (trail - 1 - (trail + 1) / 2) / (trail + 1 - 2);
  ok(polys[0].out.filter(p => Math.abs(p[0] - (b.bx + b.w / 2 - (trail + 1) / 2)) < .01).every(p => Math.abs(p[1] - (b.by + b.h / 2)) <= mid + 1e-9), `tier ${tier}: the rim tapers linearly to the tail tip`);
}
{
  const fresh = draw([redBullet(3, { x: 105, bx: 105 })]);
  ok(fresh.slice(0, firstIndex(fresh, 'glow')).filter(c => c.type === 'rect').length === 0, 'a bolt that has just left the muzzle has no wake yet');
  const left = draw([redBullet(3, { dirX: -1, vx: -428, x: 300, bx: 300 })]);
  const wake = left.slice(0, firstIndex(left, 'glow')).filter(c => c.type === 'rect');
  ok(wake.length === 11 && wake.every(c => c.a[0] > 300), 'a leftward bolt leaves its wake to the right (11px, the W7 limit)');
  const up = draw([redBullet(3, { dirX: 0, dirY: -1, vx: 0, vy: -428 })]);
  const uw = up.slice(0, firstIndex(up, 'glow')).filter(c => c.type === 'rect');
  ok(uw.length === 11 && uw.every(c => c.a[1] > 100), 'an upward bolt leaves its wake below it (11px, the W7 limit)');
  // W7: a bolt that knows its own gap (the real one, from the fire rate) is limited by that gap.
  const r15 = redBullet(4, { trail: 28, vx: 456, gap: 456 * .15 }), c15 = r15.bx + r15.w / 2;
  const p15 = draw([r15]), w15 = p15.slice(0, firstIndex(p15, 'glow')).filter(c => c.type === 'rect');
  ok(w15.length === Math.floor(456 * .15 - 25) - 30 + 1 && w15.every(c => c15 - (c.a[0] + .5) <= 456 * .15 - 25 + 1e-9), `Power 15: the wake is ${w15.length}px and ends ${(456 * .15 - 5 - Math.floor(456 * .15 - 25)).toFixed(1)}px before the tip of the bolt behind it`);
}

// ================================================================= Spark
section('Spark: a tracer behind every pellet');
const pellet = (tier, over = {}) => ({ kind: 'spark', x: 200, y: 100, w: projThick(tier), h: projThick(tier), vx: 300, vy: 0, dirX: 1, dirY: 0, age: .1, tier, salvo: 0, ...over });
for (let tier = 0; tier < 4; tier++) {
  const b = pellet(tier), calls = draw([b]);
  const s = b.w / 3.4, cx = Math.round(b.x + b.w / 2), tr = 6 + tier * 3;
  const pale = of(calls, 'line', '#ffe95a'), brass = of(calls, 'line', '#b89a1a');
  ok(pale.length === 1 && brass.length === 1, `tier ${tier}: one tracer per pellet, pale then brass`);
  near(pale[0].a[0], cx - 8 * s, 1e-9, `tier ${tier}: the tracer starts where the pellet's own streak ends`);
  near(pale[0].a[2], cx - (8 + tr * .5) * s, 1e-9, `tier ${tier}: the pale half is ${tr * .5 * s}px`);
  near(brass[0].a[2], cx - (8 + tr) * s, 1e-9, `tier ${tier}: the tracer is ${tr * s}px long`);
  ok(pale[0].alpha === .7 && brass[0].alpha === .35, `tier ${tier}: the tracer fades toward its end`);
  ok(of(calls, 'poly')[0].a[1] === '#5a4411' && Math.max(...of(calls, 'poly')[0].out.map(p => p[1])) - Math.min(...of(calls, 'poly')[0].out.map(p => p[1])) === b.w, `tier ${tier}: the jacket is still exactly one hitbox wide`);
}
{
  const a = .6, b = pellet(3, { dirX: Math.cos(a), dirY: Math.sin(a), vx: Math.cos(a) * 300, vy: Math.sin(a) * 300 });
  const calls = draw([b]), cx = Math.round(b.x + b.w / 2), cy = Math.round(b.y + b.h / 2);
  const lines = [...of(calls, 'line', '#ffe95a'), ...of(calls, 'line', '#b89a1a')];
  ok(lines.every(c => Math.abs((c.a[0] - cx) * Math.sin(a) - (c.a[1] - cy) * Math.cos(a)) < 1e-9 && (c.a[0] - cx) * Math.cos(a) + (c.a[1] - cy) * Math.sin(a) < 0), 'a pellet flying down-right trails its tracer on its own line, behind it');
  const fan = draw([0, 1, 2, 3, 4].map(i => pellet(3, { dirX: Math.cos((i - 2) * .057), dirY: Math.sin((i - 2) * .057), y: 100 + i * 6, salvo: i })));
  ok(of(fan, 'line', '#ffe95a').length === 5 && of(fan, 'line', '#b89a1a').length === 5, 'a five-pellet fan draws five tracers');
}
{
  // W7: nothing is drawn behind the gun. The streak and the tracers are only as long as the pellet has flown
  // since the muzzle, so at the muzzle they have no length.
  const sc = 3, s = projThick(sc) / 3.4, sx = 150, sy = 100;
  const at = (d, over = {}) => draw([{ ...pellet(sc), x: sx + d, y: sy, startX: sx, startY: sy, ...over }]);
  const lines = calls => [...of(calls, 'line', '#ffe95a'), ...of(calls, 'line', '#b89a1a'), ...of(calls, 'line', '#d3b53a'), ...of(calls, 'line', '#ffffff')];
  const cx = d => Math.round(sx + d + projThick(sc) / 2);
  ok(lines(at(0)).length === 0, 'a pellet at the muzzle draws no streak and no tracer');
  ok(of(at(0), 'poly').length === 3, 'a pellet at the muzzle still draws its body');
  const muzzle = sx + projThick(sc) / 2; // the pellet's centre where it started
  ok(lines(at(2 * s)).length === 0, 'two pellet-lengths out: still nothing behind the pellet (the streak starts at 4)');
  const one = lines(at(6 * s));
  ok(one.length === 1 && one[0].a[4] === '#d3b53a' && Math.abs(Math.min(one[0].a[0], one[0].a[2]) - muzzle) <= .5, `six pellet-lengths out: only the streak, and it ends at the muzzle (x ${Math.min(one[0].a[0], one[0].a[2]).toFixed(1)}, muzzle ${muzzle}; the pellet centre is rounded to a pixel)`);
  const mid = lines(at(12 * s)), midBack = Math.min(...mid.map(c => Math.min(c.a[0], c.a[2])));
  ok(mid.length === 2 && of(mid, 'line', '#b89a1a').length === 0 && midBack >= muzzle - .5, `12 pellet-lengths out: streak and the pale half of the tracer, cut at the muzzle (x ${midBack.toFixed(1)}, muzzle ${muzzle})`);
  const far = lines(at(60)), back = Math.min(...far.map(c => Math.min(c.a[0], c.a[2])));
  ok(far.length === 3 && back >= cx(60) - (8 + 6 + sc * 3) * s - 1e-9, `60px out: streak and both tracer halves, none reaching back past the muzzle (${(cx(60) - back).toFixed(1)}px behind the pellet)`);
  const pb = at(6, { bx: sx + 6, by: sy }).filter(c => c.type === 'line' && c.a[4] === '#ffffff');
  ok(pb.length === 0, 'the Point Blank white-hot tracer is not drawn while the pellet is still at the muzzle');
}

// ================================================================= Plasma
section('Plasma: a filament through the wake, a crackle at tier 2+');
const orb = (tier, over = {}) => {
  const size = Math.max(5, projThick(tier)), x = 200, y = 100;
  const hist = Array.from({ length: 10 }, (_, i) => [x + size / 2 - (9 - i) * 2.2, y + size / 2 + Math.sin(i * .9) * 2]);
  return { kind: 'plasma', x, y, w: size, h: size, vx: 130, vy: 0, dirX: 1, dirY: 0, age: .3, tier, hist, ...over };
};
for (let tier = 0; tier < 4; tier++) {
  const b = orb(tier), calls = draw([b]);
  const pre = calls.slice(0, firstIndex(calls, 'glow')); // the wake layers are drawn before the glow; the rays come after it
  const fil = pre.filter(c => c.type === 'line' && c.a[4] === '#e2ccff' && c.alpha < .7);
  ok(fil.length === 6, `tier ${tier}: the filament joins the last six wake points (${fil.length} pieces)`);
  ok(fil.every((c, i) => { const k = b.hist.length - 7 + i; return Math.abs(c.a[0] - b.hist[k][0]) < 1e-9 && Math.abs(c.a[1] - b.hist[k][1]) < 1e-9 && Math.abs(c.a[2] - b.hist[k + 1][0]) < 1e-9 && Math.abs(c.a[3] - b.hist[k + 1][1]) < 1e-9; }), `tier ${tier}: every piece joins two neighbouring wake points`);
  ok(fil.every((c, i) => i === 0 || c.alpha > fil[i - 1].alpha) && fil[0].alpha < .35 && fil[5].alpha > .5, `tier ${tier}: the filament brightens toward the orb (${fil[0].alpha.toFixed(2)} -> ${fil[5].alpha.toFixed(2)})`);
  const crackle = pre.filter(c => c.type === 'line' && c.a[4] === '#ffffff');
  const coreR = b.w / 2 - 1, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  if (tier >= 2) {
    ok(crackle.length === 1, `tier ${tier}: one crackle`);
    const far = Math.hypot(crackle[0].a[2] - cx, crackle[0].a[3] - cy), nearR = Math.hypot(crackle[0].a[0] - cx, crackle[0].a[1] - cy);
    ok(nearR >= coreR && far >= coreR + 4 && far <= coreR + 7.01, `tier ${tier}: the crackle starts on the rim and jumps ${far.toFixed(1)}px out`);
    const later = draw([orb(tier, { age: .3 + 1 / 12 })]), other = later.slice(0, firstIndex(later, 'glow')).filter(c => c.type === 'line' && c.a[4] === '#ffffff')[0];
    ok(Math.hypot(other.a[2] - cx, other.a[3] - cy) !== far, `tier ${tier}: the crackle is re-rolled`);
  } else ok(crackle.length === 0, `tier ${tier}: no crackle`);
  ok(of(calls, 'sun', '#160a2e').length === 1 && of(calls, 'sun', '#160a2e')[0].a[2] === coreR + 1, `tier ${tier}: the dark rim is still exactly the collision box`);
  const bare = draw([orb(tier, { hist: [] })]), barePre = bare.slice(0, firstIndex(bare, 'glow'));
  ok(barePre.filter(c => c.type === 'line').length === (tier >= 2 ? 2 : 0), `tier ${tier}: no filament without a wake (${barePre.filter(c => c.type === 'line').length} lines before the glow)`);
}

// ================================================================= Rainbow
section('Rainbow: coloured halo, prismatic ribbon, glint, motes');
const star = (tier, over = {}) => {
  const size = projThick(tier), x = 200, y = 100;
  const hist = Array.from({ length: 10 }, (_, i) => [x + size / 2 - (9 - i) * 8.7, y + size / 2 + (i % 2 ? 3 : -3)]);
  return { kind: 'star', x, y, w: size, h: size, vx: 520, vy: 0, dirX: 1, dirY: 0, age: .2, tier, hue: 2, hist, ...over };
};
for (let tier = 0; tier < 4; tier++) {
  const b = star(tier), calls = draw([b]), s = b.w / 4.4, headX = b.x + b.w / 2, headY = b.y + b.h / 2;
  const glows = of(calls, 'glow');
  ok(glows.length === 2 && glows[0].a[0] === RAINBOW[2] && Math.abs(glows[0].a[3] - 16 * s) < 1e-9 && glows[1].a[0] === '#ffffff' && Math.abs(glows[1].a[3] - 8 * s) < 1e-9,
    `tier ${tier}: the halo is the star's own colour (${RAINBOW[2]}, 16x) with a small white heart (8x)`);
  ok(glows.every(c => c.comp === 'lighter' && c.a[1] === headX - c.a[3] / 2 && c.a[2] === headY - c.a[3] / 2), `tier ${tier}: both halos sit on the head`);
  const hue = star(tier, { hue: 4 }), hg = of(draw([hue]), 'glow');
  ok(hg[0].a[0] === RAINBOW[4], `tier ${tier}: a star of another hue carries that hue's halo`);
  // ribbon
  const isMote = c => c.a[2] === 1 && c.a[3] === 1 && Math.abs(Math.hypot(c.a[0] + .5 - headX, c.a[1] + .5 - headY) - 6 * s) < 1.5;
  const ribbon = calls.filter(c => c.type === 'rect' && RAINBOW.includes(c.a[4]) && !isMote(c));
  const edge = of(calls, 'rect', '#29143d');
  ok(RAINBOW.every(col => ribbon.some(c => c.a[4] === col)), `tier ${tier}: the ribbon runs through all six colours`);
  ok(edge.length > 0 && edge.every(c => c.a[3] === 3), `tier ${tier}: every ribbon piece has a dark edge under it (${edge.length} pieces)`);
  const worst = Math.max(...ribbon.map(c => { const px = c.a[0] + c.a[2] / 2, py = c.a[1] + .5; let m = 1e9; for (let i = 0; i < b.hist.length - 1; i++) m = Math.min(m, distPointSeg(px, py, b.hist[i][0], b.hist[i][1], b.hist[i + 1][0], b.hist[i + 1][1])); return m; }));
  ok(worst < 1e-9, `tier ${tier}: the ribbon lies on the path the star flew (worst ${worst.toExponential(1)}px)`);
  const reach = Math.max(...ribbon.map(c => c.a[0] + c.a[2] / 2)) - Math.min(...ribbon.map(c => c.a[0] + c.a[2] / 2));
  ok(reach > 60, `tier ${tier}: the ribbon is ${reach.toFixed(0)}px long`);
  const along = ribbon.map(c => ({ x: c.a[0] + c.a[2] / 2, w: c.a[2], alpha: c.alpha })).sort((p, q) => p.x - q.x);
  ok(along[0].w === 1 && along[along.length - 1].w === 3 && along.every((c, i) => i === 0 || (c.w >= along[i - 1].w && c.alpha >= along[i - 1].alpha)), `tier ${tier}: the ribbon thins from 3px at the head to 1px at the tail and fades as it goes`);
  ok(along[0].alpha < .4 && along[along.length - 1].alpha > .7, `tier ${tier}: tail alpha ${along[0].alpha.toFixed(2)}, head alpha ${along[along.length - 1].alpha.toFixed(2)}`);
  // glint
  const glint = calls.filter(c => c.type === 'rect' && c.a[4] === '#ffffff' && c.a[2] + c.a[3] > 4);
  if (tier >= 1) {
    ok(glint.length === 2, `tier ${tier}: a four-point glint over the head`);
    const [h, v] = glint;
    ok(h.a[1] === headY && v.a[0] === headX && h.a[2] === v.a[3] && h.a[2] % 2 === 1 && Math.abs((h.a[0] + h.a[2] / 2) - headX) < 1, `tier ${tier}: the glint is a cross centred on the head`);
    const next = draw([star(tier, { age: .2 + 1 / 12 })]).filter(c => c.type === 'rect' && c.a[4] === '#ffffff' && c.a[2] + c.a[3] > 4);
    ok(next[0].a[2] !== h.a[2], `tier ${tier}: the glint changes length on the next 1/12s tick`);
  } else ok(glint.length === 0, `tier ${tier}: no glint`);
  // motes (tier 3)
  const motes = calls.filter(c => c.type === 'rect' && RAINBOW.includes(c.a[4]) && isMote(c));
  if (tier === 3) ok(motes.length === 6 && new Set(motes.map(c => c.a[4])).size === 6, 'tier 3: six motes, one per colour, circling the head');
  else ok(motes.length === 0, `tier ${tier}: no motes`);
  // body unchanged
  const jacket = of(calls, 'poly', '#38234f')[0].out.map(p => p[1]);
  ok(Math.max(...jacket) - Math.min(...jacket) === b.w && Math.abs((Math.max(...jacket) + Math.min(...jacket)) / 2 - headY) < 1e-9, `tier ${tier}: the jacket is still one hitbox wide and centred`);
  ok(draw([star(tier, { hist: [] })]).filter(c => c.type === 'rect' && RAINBOW.includes(c.a[4])).length === (tier === 3 ? 6 : 0) && of(draw([star(tier, { hist: [] })]), 'rect', '#29143d').length === 0, `tier ${tier}: no ribbon without a wake`);
}

// ================================================================= Void
section('Void: the pull draws a closing rim and three spiral arms');
const hole = (phase, t, over = {}) => ({ kind: 'void', x: 200, y: 100, w: 9, h: 9, vx: 95, vy: 0, dirX: 1, dirY: 0, age: .5, t, phase, tier: 3, ...over });
{
  const cx = 204.5, cy = 104.5;
  const fly = draw([hole('fly', .4)]);
  ok(fly.filter(c => c.type === 'rect' && c.a[4] === '#ffffff' && c.a[2] === 2).length === 0, 'in flight there is no spiral');
  const pull = draw([hole('pull', .4)]);
  const heads = pull.filter(c => c.type === 'rect' && c.a[4] === '#ffffff' && c.a[2] === 2 && c.a[3] === 1);
  ok(heads.length === 6, `the spiral has three arms of six (${heads.length} bright heads)`);
  const isRim = c => c.type === 'rect' && c.a[2] === 1 && c.a[3] === 1 && (c.a[4] === '#c8c8ff' || c.a[4] === '#8a8ab0') && c.alpha === .8; // the arms use other alphas
  const dots = pull.filter(isRim);
  ok(dots.length === 16, `the closing rim is sixteen dots (${dots.length})`);
  const rr = dots.map(c => Math.hypot(c.a[0] - cx, (c.a[1] - cy) / .8));
  ok(rr.every(r => Math.abs(r - (30 - 20 * .5)) < 1.01), `at t = 0.4s the rim is ${(30 - 10).toFixed(0)}px out`);
  const late = draw([hole('pull', .7)]).filter(isRim);
  const rl = late.map(c => Math.hypot(c.a[0] - cx, (c.a[1] - cy) / .8));
  ok(rl.every(r => Math.abs(r - (30 - 20 * .875)) < 1.01), `at t = 0.7s it has closed to ${(30 - 17.5).toFixed(1)}px`);
  // the arms fall inward: the same dot is nearer the core a moment later (no wrap between these two times)
  const arm = t => draw([hole('pull', t)]).filter(c => c.type === 'rect' && c.a[2] === 1 && c.a[3] === 1 && c.a[4] === '#c8c8ff' && c.alpha !== .8 && Math.hypot(c.a[0] - cx, c.a[1] - cy) > 10)
    .map(c => Math.hypot(c.a[0] - cx, c.a[1] - cy)).sort((a, b) => a - b);
  const a1 = arm(.1), a2 = arm(.15);
  ok(a2[0] < a1[0] && a2[a2.length - 1] < a1[a1.length - 1], `the arms move inward (outer dot ${a1[a1.length - 1].toFixed(1)} -> ${a2[a2.length - 1].toFixed(1)}px)`);
  ok(of(pull, 'circle', '#e8e8ff').length === 1 && of(pull, 'circle', '#e8e8ff')[0].a[2] === 4.5, 'the event horizon is still exactly the collision box');
  ok(of(pull, 'line', '#c8c8ff').length === 8 && of(fly, 'line', '#c8c8ff').length === 0, 'the lensing streaks are unchanged: eight while it pulls, none in flight');
}

// ================================================================= muzzle flashes
section('muzzle flashes');
{
  const at = src.indexOf('        if (game.floor && p.muzzle > 0) {');
  if (at < 0) throw new Error('muzzle block not found');
  const block = src.slice(at, bodyBrace(src, at)[1] + 1);
  const muzzle = (weapon, power = 15, t = 1.234) => {
    const { calls, deps } = recorder();
    const p = { muzzle: .09, face: 1, aimX: 1, aimY: 0, power, weapon, x: 100, y: 100, w: 16, h: 26 };
    const fn = new Function('game', 'clamp', 'projThick', 'powerTier', 'g', 'lightSprite', 'fillPoly', 'pixelLine', 'pixelCircle', 'rect', 'visualTime', 'p', 'x', 'y', 'weaponColor', 'layerOn', block);
    fn({ floor: {} }, clamp, projThick, powerTier, deps.g, deps.lightSprite, deps.fillPoly, deps.pixelLine, deps.pixelCircle, deps.rect, t, p, 100, 100, '#ef746f', () => true); // W3c: the Acid muzzle's look layer
    return { calls, r: (2 + 4) * projThick(powerTier(power)) / 4, mx: 100 + 8 + 4 + 17, my: 100 + 8 };
  };
  const red = muzzle('red');
  const lance = of(red.calls, 'line', '#ffd9c7');
  ok(lance.length === 1 && lance[0].a[0] === red.mx && lance[0].a[1] === red.my && Math.abs(lance[0].a[2] - (red.mx + red.r * 2.6)) < 1e-9, 'Red: a lance along the aim, 2.6 muzzle radii long');
  ok(of(red.calls, 'poly', '#ef746f').length === 1, 'Red: the four-point star is still there');
  const rb = muzzle('rainbow'), spec = ['#ff5a64', '#ffd36c', '#5fe36b', '#4aa8ff', '#b07cff', '#ffffff'];
  ok(spec.every(col => of(rb.calls, 'poly', col).length === 1) && of(rb.calls, 'poly').length === 6, 'Rainbow: a six-point star, one spike per colour');
  ok(of(rb.calls, 'poly').every(c => c.out.length === 4 && c.out.some(q => Math.abs(Math.hypot(q[0] - rb.mx, q[1] - rb.my) - rb.r) < 1e-9)), 'Rainbow: every spike reaches the muzzle radius');
  const rb2 = muzzle('rainbow', 15, 1.234 + 1 / 12);
  ok(of(rb2.calls, 'poly')[0].out[2][0] !== of(rb.calls, 'poly')[0].out[2][0], 'Rainbow: the star turns on a 12 fps clock');
  const vd = muzzle('void'), motes = of(vd.calls, 'rect', '#8a8ab0');
  ok(motes.length === 4 && motes.every(c => { const d = Math.hypot(c.a[0] - vd.mx, c.a[1] - vd.my); return d >= vd.r + 2 && d <= vd.r + 6; }), 'Void: four motes just outside the dark core');
  ok(of(vd.calls, 'circle', '#18181f').length === 1, 'Void: the dark core is still there');
  ok(of(muzzle('spark').calls, 'rect', '#ffe95a').length === 4 && of(muzzle('plasma').calls, 'circle', '#b07cff').length === 1 && of(muzzle('heat').calls, 'poly', '#ff8a2a').some(c => c.out.length === 5) &&
    [4, 6].includes(of(muzzle('acid').calls, 'rect', '#5fe36b').length) && of(muzzle('arc').calls, 'line', '#bfe6ff').length === 1,
    'Spark, Plasma, Heat and Arc muzzle shapes are untouched; Acid keeps its four globs (six with W3c\'s two fan blobs)');
}

// ================================================================= hit flavours
section('hit flavours (inside each gun\'s VFX layer)');
{
  const flavour = on => {
    const game = { particles: [] };
    const hitFlavour = make('hitFlavour', { game, ringFx: (gun, x, y, life) => { if (on) game.particles.push({ type: 'ring', x, y, life, maxLife: life, color: gun, size: 9 }); },
      IMPACT_RING: { spark: { color: '#ffe95a', size: 9, life: .18 }, plasma: { color: '#b07cff', size: 14, life: .22 } }, layerOn: () => on, emitSmoke() {}, enemyBox: () => ({ x: 0, y: 0, w: 10, h: 10 }), RAINBOW });
    return { game, hitFlavour };
  };
  const e = { hitDir: 1 };
  let f = flavour(true); f.hitFlavour('red', 10, 20, e);
  const cut = f.game.particles.find(p => p.type === 'cut');
  ok(f.game.particles.length === 3 && cut && cut.len === 5 && cut.life === .1 && Math.abs(cut.angle - Math.PI / 2) <= .25 && cut.x === 10 && cut.y === 20, 'Red: a slash across the bolt\'s path');
  f = flavour(false); f.hitFlavour('red', 10, 20, e);
  ok(f.game.particles.length === 2 && !f.game.particles.some(p => p.type === 'cut'), 'Red: no slash when its VFX layer is off');
  f = flavour(true); f.hitFlavour('spark', 10, 20, e);
  ok(f.game.particles.filter(p => p.type === 'ring').length === 1 && f.game.particles.length === 4 && f.game.particles.filter(p => p.type !== 'ring').every(p => p.vx < -40 && p.color === '#fff7b0'), 'Spark: three pellets glance back off the target');
  f = flavour(true); f.hitFlavour('plasma', 10, 20, e);
  ok(f.game.particles.filter(p => p.type === 'ring').length === 1 && f.game.particles.filter(p => p.type === 'zig').length === 2, 'Plasma: the ring plus two crackles');
  f = flavour(false); for (const gun of ['spark', 'plasma']) f.hitFlavour(gun, 10, 20, e);
  ok(f.game.particles.length === 0, 'Spark and Plasma: nothing at all when their layer is off');
  f = flavour(true); f.hitFlavour('star', 10, 20, e);
  ok(f.game.particles.length === 9 && f.game.particles.filter(p => p.type === 'ring').length === 1 && RAINBOW.includes(f.game.particles.find(p => p.type === 'ring').color), 'Rainbow: the eight flecks plus a ring in a star colour');
  f = flavour(false); f.hitFlavour('star', 10, 20, e);
  ok(f.game.particles.length === 8, 'Rainbow: no ring when its layer is off');
  f = flavour(true); f.hitFlavour('void', 10, 20, e);
  const rim = f.game.particles.find(p => p.type === 'ringIn');
  ok(f.game.particles.length === 7 && rim && rim.size === 12 && rim.life === .2, 'Void: a rim closing on the hit point');
  f = flavour(false); f.hitFlavour('void', 10, 20, e);
  ok(f.game.particles.length === 6, 'Void: no rim when its layer is off');
  // The extras draw from their own generator: switching a layer on must not change how often the game's Math.random is called.
  const realRandom = Math.random; let draws = 0; Math.random = () => { draws++; return .5; };
  const spend = (gun, on, n) => { const g = flavour(on); g.game.particles.push({ x: 0 }, { x: 0 }); for (let i = 0; i < n; i++) g.hitFlavour(gun, 10 + i * 7, 20 + i, e); return draws; };
  try {
    const same = ['red', 'spark', 'plasma', 'star', 'void', 'heat', 'arc', 'acid'].every(gun => { draws = 0; const on = spend(gun, true, 6); draws = 0; const off = spend(gun, false, 6); return on === off && on > 0 || (gun === 'spark' || gun === 'plasma') && on === 0; });
    ok(same, 'the extras never call Math.random (the game\'s random stream is untouched)');
    draws = 0; const a = flavour(true); a.hitFlavour('red', 10, 20, e); const b = flavour(true); b.hitFlavour('red', 10, 20, e);
    ok(a.game.particles.find(p => p.type === 'cut').angle === b.game.particles.find(p => p.type === 'cut').angle && draws === 4, 'and their generator is deterministic: same hit, same slash (only the two old streaks of each hit draw from Math.random)');
  } finally { Math.random = realRandom; }
}
{
  const { calls, deps } = recorder();
  const drawParticles = make('drawParticles', { game: { particles: [
    { type: 'cut', x: 50, y: 60, angle: Math.PI / 2, len: 5, life: .1, maxLife: .1 },
    { type: 'cut', x: 50, y: 60, angle: 0, len: 5, life: .01, maxLife: .1 },
    { type: 'ringIn', x: 80, y: 60, size: 12, life: .2, maxLife: .2, color: '#c8c8ff' },
    { type: 'ringIn', x: 80, y: 60, size: 12, life: .02, maxLife: .2, color: '#c8c8ff' },
    { type: 'ring', x: 99, y: 60, size: 9, life: .18, maxLife: .18, color: '#ffe95a' },
  ] }, scene: { width: 800 }, ...deps });
  drawParticles(0, false);
  const lines = of(calls, 'line');
  ok(lines.length === 2 && lines[0].a[0] === 50 && lines[0].a[2] === 50 && lines[0].a[1] < 60 && lines[0].a[3] > 60 && lines[0].a[4] === '#ffffff', 'the slash is a vertical line, white while it is young');
  ok(Math.abs((lines[0].a[3] - lines[0].a[1]) - 10) < 1e-9 && Math.abs((lines[1].a[2] - lines[1].a[0]) - 5.5) < 1e-9 && lines[1].a[4] === '#ffb4a2' && lines[1].a[1] === lines[1].a[3], 'it is 10px long, then shrinks to 5.5px and turns pink as it dies (flat when its angle is 0)');
  const dots = calls.filter(c => c.type === 'rect' && c.a[4] === '#c8c8ff');
  const r = d => Math.hypot(d.a[0] - 80, d.a[1] - 60);
  ok(dots.length === 32 && dots.slice(0, 16).every(d => Math.abs(r(d) - 13) < .75) && dots.slice(16).every(d => Math.abs(r(d) - 2.2) < .75), 'the Void rim closes from 13px to 2px');
  ok(calls.filter(c => c.type === 'rect' && c.a[4] === '#ffe95a').length === 16, 'the ordinary ring is untouched');
}

// ================================================================= tail streaks
section('tail streaks');
{
  const emit = (b, game) => make('emitBulletTrail', { game, MOBS_CLASSIC: false, ELDRITCH: {}, PAL, curveOffset })(b, 1 / 60);
  for (let tier = 0; tier < 4; tier++) {
    const game = { particles: [] }, b = redBullet(tier);
    emit(b, game);
    const streak = game.particles.find(p => p.type === 'streak');
    ok(streak.size === (b.w >= 7 ? 2 : 1) && streak.len === 10, `Red tier ${tier}: the tail streak is a ${b.w >= 7 ? 2 : 1}px trace (was ${Math.max(1, b.w - 3)}px wide)`);
    // W7: the trace lives only as long as it stays inside the wake's end (gap - 25 behind the centre): it never reaches the bolt behind
    near(streak.life, Math.min(.14, (428 * .15 - 25 - b.trail - 10) / 428), 1e-12, `Red tier ${tier}: the trace lives ${streak.life.toFixed(4)} s, not .14 s (W7)`);
    const g15 = { particles: [] };
    emit({ ...redBullet(tier), trail: 28, vx: 456, gap: 456 * .15 }, g15);
    const tr15 = g15.particles.find(q => q.type === 'streak');
    near(tr15.life, (456 * .15 - 25 - 28 - 10) / 456, 1e-12, `Red tier ${tier} at Power 15 (trail 28, speed 456): the trace lives ${tr15.life.toFixed(4)} s, under one step: it cannot run into the bolt behind`);
    near(streak.x, b.bx + b.w / 2 - b.trail, 1e-9, `Red tier ${tier}: it still leaves from the tail, on the weave`);
    const sg = { particles: [] }, p = pellet(tier);
    emit(p, sg);
    ok(sg.particles.find(q => q.type === 'streak').size === Math.max(1, Math.round(p.w / 5)), `Spark tier ${tier}: the pellet streak is ${Math.max(1, Math.round(p.w / 5))}px wide`);
  }
}

// ================================================================= invariants
section('invariants');
{
  const kinds = [redBullet(3), pellet(3), orb(3), star(3), hole('pull', .4), hole('fly', .2)];
  for (const b of kinds) {
    for (const age of [0, .013, .1, .5, 1.7, 9.99]) {
      const calls = draw([{ ...b, age }]);
      ok(allFinite(calls), `${b.kind}: every coordinate is finite at age ${age}`);
      ok(calls.every(c => c.alpha === undefined || (c.alpha >= 0 && c.alpha <= 1)), `${b.kind}: every alpha is in 0..1 at age ${age}`);
    }
    const before = JSON.stringify(b), copy = JSON.parse(before);
    draw([copy]);
    ok(JSON.stringify(copy) === before, `${b.kind}: drawing does not change the shot`);
    const calls = draw([b], 10);
    ok(calls.every(c => c.type === 'glow' || c.type === 'poly' || c.type === 'sun' || c.type === 'circle' || c.type === 'rect'
      ? (c.type === 'glow' ? finite(c.a[1], c.a[2], c.a[3], c.a[4]) : c.type === 'poly' ? c.out.flat().every(v => finite(v)) : c.type === 'line' || c.type === 'rect' ? finite(c.a[0], c.a[1]) : finite(c.a[0], c.a[1]))
      : true) && calls.every(c => c.type !== 'rect' || c.a[0] < 204.5 + 60 && c.a[0] > 204.5 - 100), `${b.kind}: the camera shift is applied and nothing is drawn far from the shot`);
  }
  ok(draw([redBullet(3, { x: -60, bx: -60 })]).length === 0 && draw([star(3, { x: 900, hist: [] })]).length === 0, 'a shot off the screen draws nothing');
  const enemy = draw([{ kind: 'enemy', x: 200, y: 100, w: 6, h: 3, vx: -100, vy: 0, dirX: -1, dirY: 0, age: .2 }], 0, true);
  ok(of(enemy, 'poly', '#120306').length === 3 && of(enemy, 'poly').length === 6, 'enemy shots are drawn as before (rim and two fins, six layers)');
  ok(draw([{ kind: 'enemy', x: 200, y: 100, w: 6, h: 3, vx: -100, vy: 0, dirX: -1, dirY: 0, age: .2 }]).length === 0, 'and they stay in their own pass');
}

console.log(`${path.basename(file)}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
