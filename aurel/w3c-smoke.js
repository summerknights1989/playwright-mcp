#!/usr/bin/env node
// W3c smoke test: the look layer of the Acid gun, read from the real code with a stubbed canvas.
//   node w3c-smoke.js ["AUREL APEX 20.html"]
// Nothing here is a stat: every check is about what is drawn, where, in which colour, at which tier.
// Where "patch 19" is named, the same function is built from AUREL APEX 19.html next to the tested
// file and the two recordings are compared call by call.
const fs = require('fs');
const path = require('path');

const file = path.resolve(process.argv[2] || path.join(__dirname, 'AUREL APEX 20.html'));
const html = fs.readFileSync(file, 'utf8');
const big = t => t.split(/<script[^>]*>/).slice(1).map(s => s.split('</script>')[0]).sort((a, b) => b.length - a.length)[0];
const src = big(html);
if (!src.includes('W3c')) { console.log('this build has no W3c code'); process.exit(1); }
const refFile = path.join(path.dirname(file), 'AUREL APEX 19.html');
const ref = fs.existsSync(refFile) ? big(fs.readFileSync(refFile, 'utf8')) : null;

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
function extractFunction(name, from = src) {
  const m = new RegExp(`\\n      function ${name}\\(`).exec(from);
  if (!m) throw new Error(`function ${name} not found`);
  const open = from.indexOf(') {', m.index); // the body starts after the parameter list (hitFlavour has a default argument)
  return from.slice(m.index + 1, bodyBrace(from, open)[1] + 1);
}
function extractLine(prefix, from = src) {
  const at = from.indexOf(prefix);
  if (at < 0) throw new Error(`line not found: ${prefix}`);
  return from.slice(at, from.indexOf('\n', at));
}
function extractBlock(prefix, close, from = src) {
  const at = from.indexOf(prefix);
  if (at < 0) throw new Error(`block not found: ${prefix}`);
  return from.slice(at, from.indexOf(close, at) + close.length);
}
const compiled = new Map();
function compile(from, name, keys) {
  const id = name + '@' + (from === src ? 'src' : 'ref');
  if (!compiled.has(id)) compiled.set(id, new Function(...keys, `${extractFunction(name, from)}\nreturn ${name};`)); // eslint-disable-line no-new-func
  return compiled.get(id);
}
function makeFrom(from, name, deps) {
  const keys = Object.keys(deps);
  return compile(from, name, keys)(...keys.map(k => deps[k]));
}
const make = (name, deps) => makeFrom(src, name, deps);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const RAINBOW = ['#ff5a64', '#ffb23c', '#ffe95a', '#5fe36b', '#4aa8ff', '#b07cff'];
const PAL = { danger: '#ef746f', warm: '#ffb23c', alien: '#a86aff', pulse: '#7ff0e0' };
const FLOOR = 224, SHOT_TOP = 0;

// ---- real constants and helpers ------------------------------------------------
const curveSrc = extractBlock('      const CURVE = {', '\n      };') + '\n' + extractLine('      const curveAmp = ') + '\n' +
  extractFunction('gateFade') + '\n' + extractFunction('curveEnv') + '\n' + extractFunction('curveOffset');
const { CURVE, curveAmp, curveOffset } = new Function('POWER_LIVE', 'game', 'FLOOR', 'SHOT_TOP', `${curveSrc}\nreturn { CURVE, curveAmp, curveOffset };`)(15, { floor: null, gate: null }, FLOOR, SHOT_TOP);
const { projThick, powerTier } = new Function(`${extractLine('      const POWER_LIVE = ')}\n${extractLine('      const PROJ_THICK = ')}\n${extractLine('      const projThick = ')}\n${extractLine('      const powerTier = ')}\nreturn { projThick, powerTier };`)();
ok(CURVE.acid.amp === 0 && CURVE.acid.span === 0 && CURVE.acid.wave === 72 && CURVE.acid.fade === 7, 'the Acid spiral is gone (W7): the glob is drawn on its lobbed arc; wave and landing fade stay in the table');

// ---- a canvas that records every primitive (save/restore keep alpha, as the real one does) ----
function recorder() {
  const calls = [], stack = [];
  const g = { save() { stack.push([g.globalAlpha, g.globalCompositeOperation]); }, restore() { const s = stack.pop(); if (s) { g.globalAlpha = s[0]; g.globalCompositeOperation = s[1]; } },
    translate() {}, rotate() {}, globalCompositeOperation: 'source-over', imageSmoothingEnabled: false, globalAlpha: 1, fillStyle: '',
    drawImage: (sprite, x, y, w, h) => calls.push({ type: 'glow', a: [sprite, x, y, w, h], alpha: g.globalAlpha, comp: g.globalCompositeOperation }) };
  const rec = (type, map) => (...a) => { calls.push({ type, a, alpha: g.globalAlpha, ...(map ? { out: map(a) } : {}) }); };
  const deps = { g, fillPoly: rec('poly', a => a[0]), rect: rec('rect'), pixelLine: rec('line'), sunRows: rec('sun'), pixelCircle: rec('circle'),
    lightSprite: c => c, RAINBOW, PAL, scene: { width: 800 }, MOBS_CLASSIC: false, ELDRITCH: {}, visualTime: 1.234, clamp };
  return { calls, deps };
}
const of = (calls, type, color) => calls.filter(c => c.type === type && (color === undefined || c.a[c.a.length - (type === 'poly' ? 1 : type === 'line' ? 2 : 1)] === color));
const allFinite = calls => calls.every(c => c.a.every(v => typeof v !== 'number' || Number.isFinite(v)) && (!c.out || c.out.flat().every(v => typeof v !== 'number' || Number.isFinite(v))));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const extra = (calls, base) => calls.filter(c => !base.some(d => same(c, d))); // calls that are not in the base recording (multiset)
// The same call within rounding: the plan below works forward from the muzzle, the game backward from the glob.
const close = (r, c) => r.type === c.type && r.a.length === c.a.length && r.a.every((v, i) => typeof v === 'number' ? Math.abs(v - c.a[i]) < 1e-6 : v === c.a[i]) && Math.abs(r.alpha - c.alpha) < 1e-9;
const flick = (a, c) => { const h = Math.sin(a * 12.9898 + c * 78.233) * 43758.5453; return h - Math.floor(h); };
const IMPACT_RING = new Function(`${extractLine('      const IMPACT_RING = ')}\nreturn IMPACT_RING;`)();

// ================================================================= the glob in flight
section('the glob: slime strings, falling drips, a skin bubble at full power');
const MUZ = [300, 198]; // where a level glob starts (box centre)
const glob = (tier, age, over = {}) => {
  const w = projThick(tier), power = [1, 5, 10, 15][tier], a = over.angle || 0;
  const vx = Math.cos(a) * 260, vy0 = Math.sin(a) * 260;
  const bx = MUZ[0] + vx * age, by = MUZ[1] + vy0 * age + 100 * age * age;
  const b = { kind: 'acid', x: bx, y: by, w, h: w, vx, vy: vy0 + 200 * age, g: 200, dirX: Math.cos(a), dirY: Math.sin(a), age, life: 1.4, tier, angle: a,
    startX: MUZ[0], startY: MUZ[1], bx, by, amp: curveAmp(CURVE.acid, power), wave: CURVE.acid.wave, ramp: 147 * .4, fade: CURVE.acid.fade, phase: 0 };
  const off = curveOffset(b, Math.hypot(bx - MUZ[0], by - MUZ[1]));
  return { ...b, x: bx - b.dirY * off, y: by + b.dirX * off };
};
const drawGlob = (b, cam = 0, on = true, from = src) => {
  const { calls, deps } = recorder();
  makeFrom(from, 'drawBullets', { game: { bullets: [b] }, curveOffset, layerOn: () => on, ...deps })(cam, false);
  return calls;
};
// Where each drip should be, worked forward from the muzzle: the plain arc at the moment the drip let go,
// the spiral offset at that point, then the sag below it.
function dripPlan(b, cam = 0) {
  const sz = b.w * .16, now = Math.floor(b.age * 10), streams = 1 + Math.min(3, b.tier || 0), out = [];
  for (let j = Math.max(0, now - 2); j <= now; j++) {
    const tau = b.age - j / 10, t = b.age - tau;
    const ppx = MUZ[0] + Math.cos(b.angle || 0) * 260 * t, ppy = MUZ[1] + Math.sin(b.angle || 0) * 260 * t + 100 * t * t;
    const off = curveOffset(b, Math.hypot(ppx - b.startX, ppy - b.startY));
    const path = [ppx + b.w / 2 - b.dirY * off, ppy + b.h / 2 + b.dirX * off];
    for (let st = 0; st < streams; st++) {
      out.push({ j, st, tau, path, qx: path[0] - cam + (flick(j, st) - .5) * 2, qy: path[1] + sz * .8 + .5 * (200 + st * 90) * tau * tau, alpha: .9 - tau * 1.5 });
    }
  }
  return out;
}
const dripRects = d => d.tau < .2
  ? [{ type: 'rect', a: [d.qx - 1, d.qy - 1, 2, 2, '#2a8a3a'], alpha: d.alpha }, { type: 'rect', a: [d.qx - 1, d.qy - 1, 1, 1, '#9cff8a'], alpha: d.alpha }]
  : [{ type: 'rect', a: [d.qx, d.qy, 1, 1, '#5fe36b'], alpha: d.alpha }];
const globCentre = b => { const sp = Math.hypot(b.vx, b.vy); return [b.x + b.w / 2, b.y + b.h / 2, b.vx / sp, b.vy / sp]; };
// The pale pixels patch 19 already draws on a glob (its highlights and, from tier 2, its orbiting specks).
const isBaseLight = (c, b, cx, cy, ux, uy) => {
  const sz = b.w * .16, P = (d, off) => [cx + ux * d - uy * off, cy + uy * d + ux * off], nx = -uy, ny = ux, [gx, gy] = P(0, -1);
  const known = [[gx, gy, 1, 1, '#c8ffc0'], [gx + nx * 1.5, gy + ny * 1.5, 1, 1, '#9cff8a']];
  if ((b.tier || 0) >= 1) known.push([gx - 1, gy + 2, 1, 1, '#c8ffc0']);
  if ((b.tier || 0) >= 2) for (let i = 0; i < 2; i++) { const a = b.age * 12 + i * Math.PI, [sx, sy] = P((-4 + Math.cos(a) * 2) * sz, Math.sin(a) * 4 * sz); known.push([sx, sy, 1, 1, '#9cff8a']); }
  return known.some(k => same(c.a, k));
};
const bubbleOf = b => { const calls = drawGlob(b), [cx, cy, ux, uy] = globCentre(b), plan = dripPlan(b); return calls.filter(c => c.type === 'rect' && (c.a[4] === '#c8ffc0' || c.a[4] === '#9cff8a') && !isBaseLight(c, b, cx, cy, ux, uy) && !plan.some(d => dripRects(d).some(r => close(r, c)))); };
{
  for (let tier = 0; tier < 4; tier++) {
    const b = glob(tier, .25), calls = drawGlob(b), sz = b.w * .16, [cx, cy, ux, uy] = globCentre(b);
    // slime strings: one from the tail to each bead, drawn before the bead
    const strings = of(calls, 'line', '#2a8a3a');
    const P = (d, off) => [cx + ux * d - uy * off, cy + uy * d + ux * off];
    const beads = [2, 1, 0].map(i => P(-(7 + i * 2.5) * sz, Math.sin(b.age * 15 - i * 2.1) * (1.2 + i * .45)));
    ok(strings.length === 3, `tier ${tier}: three slime strings (${strings.length} drawn)`);
    ok(strings.every((c, i) => same(c.a, [...P(-4 * sz, 0), ...beads[i], '#2a8a3a', 1])), `tier ${tier}: each string runs from the tail to its bead`);
    const dark = of(calls, 'rect', '#0f3a1c');
    ok(strings.every((c, i) => calls.indexOf(c) < calls.indexOf(dark[i]) && dark[i].a[0] === beads[i][0] - 1 && dark[i].a[1] === beads[i][1] - 1), `tier ${tier}: every string is drawn under its bead, not over it`);
    // drips
    const plan = dripPlan(b), streams = 1 + Math.min(3, tier), want = plan.flatMap(dripRects);
    const add = calls.filter(c => c.type === 'rect' && (c.a[4] === '#2a8a3a' || c.a[4] === '#9cff8a' || c.a[4] === '#5fe36b') && plan.some(d => dripRects(d).some(r => close(r, c))));
    ok(plan.length === 3 * streams && add.length === want.length && want.every(r => add.some(c => close(r, c))), `tier ${tier}: ${streams} drip${streams > 1 ? 's' : ''} let go every tenth of a second, three ticks alive, each drawn where the plan says (${plan.length} drips, ${add.length} rects)`);
    ok(add.every(c => calls.indexOf(c) < calls.findIndex(d => d.type === 'poly')), `tier ${tier}: the drips are drawn under the glob, so one that has just let go slides out from behind the tail`);
    ok(plan.every(d => (d.qx - cx) * ux + (d.qy - cy) * uy < 0), `tier ${tier}: every drip is behind the glob`);
    ok(plan.every(d => d.qy > d.path[1] + sz * .8 - 1e-9), `tier ${tier}: every drip sits at or below the path it left`);
    const oldest = plan.filter(d => d.st === 0), behind = d => -((d.qx - cx) * ux + (d.qy - cy) * uy), sag = d => d.qy - d.path[1];
    ok(oldest.every((d, i) => i === 0 || (d.tau < oldest[i - 1].tau && behind(d) < behind(oldest[i - 1]) && sag(d) < sag(oldest[i - 1]))),
      `tier ${tier}: the older a drip, the further behind it hangs and the more it has sagged (${oldest.map(d => behind(d).toFixed(0) + 'px behind, ' + sag(d).toFixed(1) + 'px below the path').join(' / ')})`);
    ok(add.every(c => c.alpha > .4 && c.alpha <= .9), `tier ${tier}: drips are drawn at .9 fading to .45`);
    // the number of ticks alive grows over the first .3s, then stays at three
    const ticks = age => dripPlan(glob(tier, age)).length / streams;
    ok(ticks(.05) === 1 && ticks(.15) === 2 && ticks(.25) === 3 && ticks(.35) === 3 && ticks(1.2) === 3, `tier ${tier}: 1, 2, then 3 drips alive (.05s, .15s, .25s, .35s, 1.2s)`);
    // they move smoothly, and a new one lets go on the next tenth of a second
    const a = dripPlan(glob(tier, .25)), b2 = dripPlan(glob(tier, .25 + 1 / 60)), c3 = dripPlan(glob(tier, .31));
    ok(a.every((d, i) => Math.hypot(b2[i].qx - d.qx, b2[i].qy - d.qy) < 6 && b2[i].j === d.j), `tier ${tier}: one frame later the same drips have moved a few pixels`);
    ok(c3.length === a.length && c3.every((d, i) => d.j === a[i].j + 1) && c3.filter(d => d.j === 3).every(d => d.tau < .11), `tier ${tier}: on the next 1/10 s tick a new drip lets go at the glob and the oldest is gone`);
    // the camera shift reaches them
    const shifted = drawGlob(b, 30).filter(c => c.type === 'rect' && plan.some(d => dripRects(d).some(r => close({ ...r, a: [r.a[0] - 30, r.a[1], r.a[2], r.a[3], r.a[4]] }, c))));
    ok(shifted.length === want.length, `tier ${tier}: the camera shift moves every drip 30px`);
    // the skin bubble at full power
    const bubble = bubbleOf(b);
    if (tier < 3) ok(bubble.length === 0, `tier ${tier}: no skin bubble (${bubble.length} pale rects drawn)`);
    else {
      const onSkin = (gb, c) => Math.hypot(c.a[0] + c.a[2] / 2 - (gb.x + gb.w / 2), c.a[1] + c.a[3] / 2 - (gb.y + gb.h / 2)) < 2.4 * gb.w * .16 + 1.5; // the skin's own half-widths plus the pixel's corner
      const gs = glob(3, .04), gb = glob(3, .16), gp = glob(3, .3), small = bubbleOf(gs), big = bubbleOf(gb), pop = bubbleOf(gp);
      ok(small.length === 1 && small[0].a[4] === '#c8ffc0' && small[0].a[2] === 1 && small[0].a[3] === 1 && onSkin(gs, small[0]), 'tier 3: a 1px bubble sits on the skin');
      ok(big.length === 1 && big[0].a[4] === '#c8ffc0' && big[0].a[2] === 2 && big[0].a[3] === 2 && onSkin(gb, big[0]), 'tier 3: it swells to 2px');
      ok(pop.length === 2 && pop.every(c => c.a[4] === '#9cff8a' && c.a[2] === 1 && c.a[3] === 1 && c.a[1] === pop[0].a[1] && onSkin(gp, c)) && Math.abs(pop[0].a[0] - pop[1].a[0]) === 4, 'tier 3: then it pops into two specks 4px apart');
      ok(bubble.length === 2 && bubble.every(c => c.a[4] === '#9cff8a' && c.a[2] === 1 && c.a[3] === 1 && c.a[1] === bubble[0].a[1] && onSkin(b, c)) && Math.abs(bubble[0].a[0] - bubble[1].a[0]) === 4, 'tier 3: and the same bubble pops again on its next turn (.4s later)');
      ok(!same(small[0].a, big[0].a), 'tier 3: each bubble starts somewhere else on the skin');
    }
    if (ref) {
      const base = drawGlob(b, 0, true, ref);
      ok(same(drawGlob(b, 0, false), base), `tier ${tier}: with the layer off the glob is drawn exactly as in patch 19 (${base.length} calls)`);
      const addAll = extra(calls, base);
      ok(calls.length === base.length + addAll.length && addAll.length === 3 + want.length + (tier === 3 ? bubble.length : 0), `tier ${tier}: with it on it is patch 19 plus the strings, the drips${tier === 3 ? ' and the bubble' : ''}, nothing else (${addAll.length} calls)`);
    }
  }
  // a glob thrown upward: the drips still hang below the path they left
  const up = glob(2, .3, { angle: -.5 }), plan = dripPlan(up), [cx, cy, ux, uy] = globCentre(up);
  ok(plan.every(d => (d.qx - cx) * ux + (d.qy - cy) * uy < 0) && plan.every(d => d.qy > d.path[1]), 'a glob thrown 29 degrees up: every drip is behind it and below the path');
  if (!ref) console.log('  (AUREL APEX 19.html not next to the tested file: the patch 19 comparisons are skipped)');
}

// ================================================================= the muzzle flash
section('the muzzle flash');
{
  const muzzle = (weapon, power = 15, k = 1, from = src, on = true) => {
    const { calls, deps } = recorder();
    const p = { muzzle: .09 * k, face: 1, aimX: 1, aimY: 0, power, weapon, x: 100, y: 100, w: 16, h: 26 };
    const at = from.indexOf('        if (game.floor && p.muzzle > 0) {');
    if (at < 0) throw new Error('muzzle block not found');
    const block = from.slice(at, bodyBrace(from, at)[1] + 1);
    new Function('game', 'clamp', 'projThick', 'powerTier', 'g', 'lightSprite', 'fillPoly', 'pixelLine', 'pixelCircle', 'rect', 'visualTime', 'p', 'x', 'y', 'weaponColor', 'layerOn', block)(
      { floor: {} }, clamp, projThick, powerTier, deps.g, deps.lightSprite, deps.fillPoly, deps.pixelLine, deps.pixelCircle, deps.rect, 1.234, p, 100, 100, '#ef746f', () => on);
    return { calls, r: (2 + Math.round(k * 4)) * projThick(powerTier(power)) / 4, mx: 100 + 8 + 4 + 17, my: 108 };
  };
  for (const power of [1, 15]) for (const k of [1, .7, .4]) {
    const m = muzzle('acid', power, k), out = 1 - k, n = out < .45 ? 3 : 2;
    const base = of(m.calls, 'rect', '#5fe36b').filter(c => c.a[2] === 2 && c.a[3] === 2 && [[1.6, -.6], [2, .3], [1.2, .9], [2.4, -.2]].some(([dx, dy]) => Math.abs(c.a[0] - (m.mx + dx * m.r * .7)) < 1e-9 && Math.abs(c.a[1] - (m.my + dy * m.r * .7)) < 1e-9));
    ok(base.length === 4, `Acid at Power ${power}, flash ${k}: the four globs of the splash are still there`);
    const dark = of(m.calls, 'rect', '#2a8a3a'), light = m.calls.filter(c => c.type === 'rect' && (c.a[4] === '#5fe36b' || c.a[4] === '#c8ffc0') && dark.some(d => d.a[0] === c.a[0] && d.a[1] === c.a[1]));
    const mid = dark.find(d => Math.abs(d.a[1] + 1 - m.my) < 1e-9);
    ok(dark.length === 3 && light.length === 3 && dark.every(d => d.a[2] === n && d.a[3] === n) && light.every(c => c.a[2] === n - 1 && c.a[3] === n - 1 && c.a[4] === (c.a[0] === mid.a[0] && c.a[1] === mid.a[1] ? '#c8ffc0' : '#5fe36b')),
      `Acid at Power ${power}, flash ${k}: three ${n}px globs with a ${n - 1}px lit heart, the middle one pale`);
    ok(dark.every(d => [-1, 0, 1].some(side => Math.abs(d.a[0] + 1 - (m.mx + Math.cos(side * .1) * m.r * (1 + out * 1.8))) < 1e-9 && Math.abs(d.a[1] + 1 - (m.my + Math.sin(side * .1) * m.r * (1 + out * 1.8))) < 1e-9)),
      `Acid at Power ${power}, flash ${k}: they leave along the fan the volley takes (.1 rad either side of the aim), ${(1 + out * 1.8).toFixed(1)} radii out`);
    const drops = of(m.calls, 'rect', '#9cff8a');
    ok(drops.length === 2 && drops.every(d => d.a[2] === 1 && d.a[3] === 2 && Math.abs(Math.abs(d.a[0] - m.mx) - m.r * .5) < 1e-9 && Math.abs(d.a[1] - (m.my + m.r * (.7 + out * out * 2.2))) < 1e-9),
      `Acid at Power ${power}, flash ${k}: two drops fall from the splash, ${(.7 + out * out * 2.2).toFixed(2)} radii below the nozzle`);
    ok(m.calls.filter(c => c.type !== 'glow').every(c => Math.abs(c.alpha - clamp(k * 1.2, 0, 1)) < 1e-9), `Acid at Power ${power}, flash ${k}: everything fades with the flash`);
    if (ref) {
      const r0 = muzzle('acid', power, k, ref);
      ok(same(muzzle('acid', power, k, src, false).calls, r0.calls), `Acid at Power ${power}, flash ${k}: with the layer off the flash is exactly patch 19's`);
      ok(extra(m.calls, r0.calls).length === 8 && m.calls.length === r0.calls.length + 8, `Acid at Power ${power}, flash ${k}: with it on it is patch 19 plus 8 rects, nothing else`);
    }
  }
  const far = muzzle('acid', 15, 1), near = muzzle('acid', 15, .4);
  const reach = m => Math.max(...of(m.calls, 'rect', '#2a8a3a').map(d => Math.hypot(d.a[0] - m.mx, d.a[1] - m.my)));
  ok(reach(near) / near.r > reach(far) / far.r * 1.5, `the three globs fly apart as the flash fades (${(reach(far) / far.r).toFixed(2)} radii out at the start, ${(reach(near) / near.r).toFixed(2)} at 40%, measured in muzzle radii)`);
  if (ref) for (const gun of ['red', 'heat', 'arc', 'spark', 'plasma', 'rainbow', 'void']) ok(same(muzzle(gun).calls, muzzle(gun, 15, 1, ref).calls), `${gun}: muzzle flash unchanged`);
}

// ================================================================= hit flavours
section('hit flavours (inside the Acid VFX layer)');
{
  const flavour = (on, from = src) => {
    const game = { particles: [] };
    const hitFlavour = makeFrom(from, 'hitFlavour', { game, ringFx() {}, IMPACT_RING, layerOn: () => on, emitSmoke() {}, enemyBox: () => ({ x: 40, y: 50, w: 20, h: 26 }), RAINBOW });
    return { game, hitFlavour };
  };
  const realRandom = Math.random;
  let draws = 0;
  Math.random = () => { draws++; return .5; };
  try {
    const e = { hitDir: 1 };
    let f = flavour(true); f.hitFlavour('acid', 10, 20, e);
    const drips = f.game.particles.filter(p => p.type === 'drip'), crown = f.game.particles.filter(p => p.type === 'splat'), fumes = f.game.particles.filter(p => p.type === 'smoke');
    ok(drips.length === 4 && crown.length === 5 && fumes.length === 2 && f.game.particles.length === 11, 'Acid: four drips, a crown of five drops and two wisps of fume');
    ok(crown.every(p => p.x === 10 && p.y === 20 && p.life === .42 && p.maxLife === .42 && p.vy < 0 && Math.hypot(p.vx, p.vy) >= 70 && Math.hypot(p.vx, p.vy) <= 115) && crown.map(p => p.color).join() === '#5fe36b,#9cff8a,#5fe36b,#9cff8a,#5fe36b',
      'every drop leaves the hit point upward at 70 to 115 px/s and lives .42s');
    const ang = crown.map(p => Math.atan2(p.vy, p.vx)).sort((a, b) => a - b);
    ok(ang.every((a, i) => i === 0 || Math.abs(a - ang[i - 1] - .45) < 1e-9) && Math.abs((ang[0] + ang[4]) / 2 + Math.PI / 2 + .25) < 1e-9, 'the crown is a fan .45 rad apart, centred 14 degrees back toward the muzzle (the shot came from the left)');
    ok(fumes.every(p => p.color === '#174c24' && p.inner === '#5fe36b' && p.size === 2 && p.grow === 5 && p.life === .4 && p.y === 18 && p.vy < -14 && Math.abs(p.vx) < 5 && Math.abs(p.x - 10) <= 5), 'the fumes are small green wisps rising off the hit');
    const g = flavour(true); g.hitFlavour('acid', 10, 20, { hitDir: -1 });
    const gv = g.game.particles.filter(p => p.type === 'splat'), ang2 = gv.map(p => Math.atan2(p.vy, p.vx)).sort((a, b) => a - b);
    ok(ang2.every((a, i) => Math.abs(a + Math.PI + ang[4 - i]) < 1e-9) && Math.abs((ang2[0] + ang2[4]) / 2 + Math.PI / 2 - .25) < 1e-9 && gv.every(p => p.vy < 0 && Math.hypot(p.vx, p.vy) >= 70 && Math.hypot(p.vx, p.vy) <= 115),
      'and the crown is the mirror image when the shot came from the right (centred 14 degrees the other way)');
    f = flavour(true); f.hitFlavour('acid', 10, 20, e, { burn: true });
    ok(f.game.particles.length === 5 && f.game.particles.filter(p => p.type === 'splat').length === 0 && f.game.particles.filter(p => p.type === 'smoke').length === 1 && f.game.particles.at(-1).y === 14, 'a puddle\'s burn tick only fumes: four drips and one wisp, no crown');
    draws = 0; f = flavour(true); f.hitFlavour('acid', 10, 20, e); const on = draws;
    draws = 0; f = flavour(false); f.hitFlavour('acid', 10, 20, e); const off = draws;
    ok(on === off && on === 20, 'Acid: the crown and the fumes never call Math.random (20 calls, the four drips\' own)');
    draws = 0; f = flavour(true); f.hitFlavour('acid', 10, 20, e, { burn: true }); const onB = draws;
    ok(onB === 20, 'and neither does the burn tick\'s wisp');
    const h1 = flavour(true), h2 = flavour(true);
    h1.hitFlavour('acid', 10, 20, e); h2.hitFlavour('acid', 10, 20, e);
    ok(same(h1.game.particles, h2.game.particles), 'the same hit gives the same crown (its generator is seeded by where the hit landed)');
    if (ref) {
      for (const gun of ['heat', 'arc', 'acid', 'spark', 'plasma', 'star', 'void', 'red']) {
        const a = flavour(true), b = flavour(false), c = flavour(true, ref), d = flavour(true), off19 = flavour(false, ref), burn19 = flavour(true, ref);
        a.hitFlavour(gun, 10, 20, e); b.hitFlavour(gun, 10, 20, e); c.hitFlavour(gun, 10, 20, e); d.hitFlavour(gun, 10, 20, e, { burn: true });
        off19.hitFlavour(gun, 10, 20, e); burn19.hitFlavour(gun, 10, 20, e, { burn: true });
        ok(same(b.game.particles, off19.game.particles), `${gun}: with the layer off the hit particles are exactly patch 19's`);
        if (gun === 'acid') {
          const wisps = a.game.particles.filter(p => p.type === 'smoke');
          ok(extra(a.game.particles, c.game.particles).length === 7 && a.game.particles.length === 11 && same(a.game.particles.slice(0, 4), c.game.particles), 'Acid: with it on, patch 19\'s four drips plus the five drops and two wisps');
          ok(d.game.particles.length === 5 && same(d.game.particles.slice(0, 4), c.game.particles) && d.game.particles[4].type === 'smoke' && d.game.particles[4].y === 14 && same(burn19.game.particles, c.game.particles), 'Acid: the burn flag replaces the crown and the second wisp with one wisp six pixels higher (patch 19 ignores the flag)');
        } else ok(same(a.game.particles, c.game.particles) && same(d.game.particles, c.game.particles) && same(burn19.game.particles, c.game.particles), `${gun}: with it on they are still exactly patch 19's (the new argument changes nothing)`);
      }
    }
  } finally { Math.random = realRandom; }
}

// ================================================================= the floor splash
section('the floor splash (a crown that falls back into the new puddle)');
{
  const bulletEnv = (on, bullet, from = src) => {
    const calls = [];
    const game = { player: { x: 0, y: 0, w: 10, h: 16, dash: null, face: 1 }, gate: { open: true, x: 900, w: 10 }, floor: { rooms: [] }, bullets: [bullet], enemies: [], particles: [], worldWidth: 1000, circuit: null };
    const env = {
      game, emitBulletTrail() {}, updateVoid: () => false, steerPlasma() {}, MOBS_CLASSIC: false, ELDRITCH: {},
      spawnPuddle: x => calls.push(['puddle', x]), overlap: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
      owns: () => false, hurt() {}, hitGate() {}, enemyBox: e => e, damageEnemy() {}, knockBack() {},
      burst: (...a) => calls.push(['burst', ...a]), impactFx: (...a) => calls.push(['impactFx', ...a]), emitSmoke: (...a) => calls.push(['smoke', ...a]),
      Sound: { sfx: (...a) => calls.push(['sfx', ...a]) }, PAL, RAINBOW, clamp, SHOT_TOP: 20, FLOOR: 120, layerOn: () => on, ringFx() {}, IMPACT_RING: {}, curveOffset,
    };
    return { calls, game, updateBullets: makeFrom(from, 'updateBullets', env) };
  };
  const acid = (over = {}) => ({ kind: 'acid', x: 100, y: 119, w: 4, h: 4, vx: 260, vy: 0, g: 200, life: 1.4, age: 0, range: 200, tier: 2, ...over });
  const realRandom = Math.random;
  Math.random = () => .5;
  try {
    const land = bulletEnv(true, acid());
    land.updateBullets(1 / 60);
    const crown = land.game.particles.filter(p => p.type === 'splat'), bx = 100 + 260 / 60 + 2; // where the glob's centre is when it lands
    ok(land.game.bullets.length === 0 && land.calls.some(c => c[0] === 'puddle' && Math.abs(c[1] - bx) < 1e-9) && land.calls.some(c => c[0] === 'sfx' && c[1] === 'acidSplat'), `the glob lands: it is removed, makes its puddle at x = ${bx.toFixed(2)} and plays the splat`);
    ok(crown.length === 6 && crown.map(p => -p.vy).join() === '70,110,150,90,130,70', 'six drops are thrown up at 70 to 150 px/s');
    ok(crown.every(p => p.y === 119 && p.life === .75 && p.maxLife === .75 && (p.color === '#9cff8a') === (crown.indexOf(p) % 2 === 1)), 'they start on the floor, live .75s and alternate in colour');
    const air = bulletEnv(true, acid({ y: 60, travel: 199.9 }));
    air.updateBullets(1 / 60);
    ok(air.game.bullets.length === 0 && !air.calls.some(c => c[0] === 'puddle') && air.game.particles.filter(p => p.type === 'splat').length === 0 && air.game.particles.length === 4,
      'a glob that runs out of range in the air makes no puddle and throws no crown (patch 19\'s four drips only)');
    const off = bulletEnv(false, acid());
    off.updateBullets(1 / 60);
    ok(off.game.particles.length === 0 && off.calls.some(c => c[0] === 'puddle'), 'with the layer off: no splash at all, the puddle still forms');
    if (ref) {
      const r0 = bulletEnv(true, acid(), ref); r0.updateBullets(1 / 60);
      const r1 = bulletEnv(true, acid({ y: 60, travel: 199.9 }), ref); r1.updateBullets(1 / 60);
      ok(same(land.game.particles.filter(p => p.type !== 'splat'), r0.game.particles) && same(land.calls, r0.calls) && land.game.particles.length === r0.game.particles.length + 6, 'the landing is patch 19 plus the six drops, nothing else');
      ok(same(air.game.particles, r1.game.particles) && same(air.calls, r1.calls), 'the mid-air fizzle is exactly patch 19');
    }
  } finally { Math.random = realRandom; }
}

// ================================================================= the splat particle
section('the splat particle (falls hard, flattens where it lands)');
{
  const at = src.indexOf('        for (let i = game.particles.length - 1; i >= 0; i--) {\n          const particle = game.particles[i];');
  if (at < 0) throw new Error('particle loop not found');
  const loop = src.slice(at, bodyBrace(src, at)[1] + 1);
  const bursts = [];
  const run = (particles, steps, ground = 120) => {
    const game = { particles };
    for (let i = 0; i < steps; i++) new Function('game', 'dt', 'surfaceBelow', 'burst', loop)(game, 1 / 60, () => ({ y: ground }), (...a) => bursts.push(a));
    return game.particles;
  };
  const drop = { type: 'splat', x: 100, y: 119, vx: 20, vy: -150, life: .75, maxLife: .75, color: '#5fe36b' };
  const p1 = run([{ ...drop }], 1);
  ok(p1.length === 1 && p1[0].vy === -150 + 420 / 60 && Math.abs(p1[0].y - (119 - 150 / 60)) < 1e-9 && !p1[0].landed, 'a drop in the air falls under 420 px/s^2 (a drip gets 60)');
  let n = 0, landedAt = null;
  const p = { ...drop };
  while (n < 90 && !p.landed) { run([p], 1); n++; if (p.landed) landedAt = n; }
  ok(landedAt >= 40 && landedAt <= 44, `a drop thrown up at 150 px/s lands after ${landedAt} frames (.7s)`);
  ok(p.landed && p.y === 119 && p.vx === 0 && p.vy === 0 && Math.abs(p.x - (100 + 20 * landedAt / 60)) < 1e-9, 'and stays where it landed, flat and still');
  ok(p.life > 0 && p.life < .1, `it has .0${Math.round(p.life * 100)}s left when it lands, so it is still there as a speck`);
  const gone = run([{ ...drop, life: .02 }], 2);
  ok(gone.length === 0, 'a drop whose life runs out is removed');
  const other = run([{ type: 'drip', x: 0, y: 0, vx: 0, vy: 0, life: 1, maxLife: 1, color: '#5fe36b', size: 1 }, { type: 'smoke', x: 0, y: 0, vx: 10, vy: -10, life: 1, maxLife: 1, color: '#5d5459', size: 2, grow: 4 }, { x: 0, y: 0, vx: 0, vy: 0, life: 1, maxLife: 1, color: '#fff', size: 1 }], 1);
  ok(other[0].vy === 1 && other[1].vx < 10 && other[2].vy === 105 / 60 && other.every(q => !q.landed), 'drips, smoke and plain flecks are untouched');
  // drawing
  const { calls, deps } = recorder();
  const drawParticles = make('drawParticles', { game: { particles: [
    { type: 'splat', x: 50, y: 60, vx: 0, vy: -50, life: .42, maxLife: .42, color: '#5fe36b' },
    { type: 'splat', x: 70, y: 119, vx: 0, vy: 0, life: .3, maxLife: .75, color: '#9cff8a', landed: true },
    { type: 'splat', x: 90, y: 80, vx: 0, vy: 30, life: .1, maxLife: .42, color: '#5fe36b' },
  ] }, scene: { width: 800 }, ...deps });
  drawParticles(0, false);
  const rects = of(calls, 'rect');
  ok(rects.length === 5 && same(rects[0].a, [49, 59, 2, 2, '#5fe36b']) && same(rects[1].a, [49, 59, 1, 1, '#c8ffc0']) && rects[0].alpha === 1 && rects[1].alpha === 1, 'a drop in the air is a 2px bead with a bright head');
  ok(same(rects[2].a, [69, 119, 3, 1, '#9cff8a']) && rects[2].alpha > .999, 'a landed drop is a flat 3px speck');
  ok(same(rects[3].a, [89, 79, 2, 2, '#5fe36b']) && Math.abs(rects[3].alpha - .1 / .42 * 2.5) < 1e-9, 'and it fades only in the last 40% of its life');
  const back = recorder();
  make('drawParticles', { game: { particles: [{ type: 'splat', x: 50, y: 60, vx: 0, vy: -50, life: .42, maxLife: .42, color: '#5fe36b' }] }, scene: { width: 800 }, ...back.deps })(0, true);
  ok(back.calls.length === 0, 'drops are drawn in front of the player, not behind');
}

// ================================================================= the puddle
section('the puddle (gloss, swelling bubbles, fume)');
{
  const puddle = (q, t, on = true, from = src) => {
    const { calls, deps } = recorder();
    makeFrom(from, 'drawPuddles', { ...deps, game: { floor: { puddles: [q] } }, FLOOR, layerOn: () => on, visualTime: t })(0);
    return calls;
  };
  const q = { x: 100, w: 26, life: 2.5, maxLife: 2.5 };
  for (const [label, life] of [['fresh', 2.5], ['settled', 1.5], ['fading', .3]]) {
    const p = { ...q, life }, t = 1.234, calls = puddle(p, t), w = Math.round(26 * (.6 + .4 * Math.min(1, (2.5 - life) / .15))), fade = Math.min(1, life / .6);
    const gloss = calls.filter(c => c.type === 'rect' && c.a[4] === '#c8ffc0' && c.a[2] === 3 && c.a[3] === 1 && c.a[1] === FLOOR - 2);
    const fume = of(calls, 'circle', '#5fe36b');
    ok(gloss.length === 1 && gloss[0].a[0] >= 100 - w / 2 + 3 && gloss[0].a[0] + 3 <= 100 + w / 2 + 1e-9, `${label}: one 3px gloss slides along the surface, inside the pool`);
    ok(fume.length === 2 && fume.every(c => c.a[2] >= 2 && c.a[2] <= 4 && c.a[1] < FLOOR - 4 && c.a[1] >= FLOOR - 13 && Math.abs(c.a[0] - 100) + c.a[2] <= w / 2 + 1e-9 && c.alpha <= .28 * fade + 1e-9 && c.alpha > 0),
      `${label}: two faint puffs of fume lift off, no wider than the pool (alpha ${fume.map(c => c.alpha.toFixed(2)).join(', ')})`);
    const add = ref ? extra(calls, puddle(p, t, true, ref)) : calls;
    const inside = add.filter(c => c.type === 'rect').every(c => c.a[0] >= 100 - w / 2 - 1 && c.a[0] + c.a[2] <= 100 + w / 2 + 1);
    ok(inside, `${label}: every new pixel stays inside the ${w}px the pool is drawn`);
    ok(calls.every(c => c.alpha <= fade + 1e-9 && c.alpha > 0), `${label}: everything is drawn at or under the pool's own fade (${fade})`);
    if (ref) ok(same(puddle(p, t, false), puddle(p, t, true, ref)), `${label}: with the layer off the pool is drawn exactly as in patch 19`);
  }
  const settled = { ...q, life: 1.5 };
  const g0 = puddle(settled, 1.234).find(c => c.type === 'rect' && c.a[4] === '#c8ffc0' && c.a[2] === 3), g1 = puddle(settled, 1.334).find(c => c.type === 'rect' && c.a[4] === '#c8ffc0' && c.a[2] === 3);
  ok(g1.a[0] !== g0.a[0] && Math.abs(g1.a[0] - g0.a[0]) <= 2, 'the gloss slides along the surface (18 px/s)');
  const states = { swell1: 0, swell2: 0, pop: 0 };
  for (let i = 0; i < 60; i++) {
    const calls = puddle(settled, i * .05), add = ref ? extra(calls, puddle(settled, i * .05, true, ref)) : calls;
    const big = add.filter(c => c.type === 'rect' && c.a[4] === '#9cff8a' && c.a[2] === 2 && c.a[3] === 2);
    const small = add.filter(c => c.type === 'rect' && c.a[4] === '#9cff8a' && c.a[2] === 1 && c.a[3] === 1 && c.a[1] >= FLOOR - 3);
    const pops = add.filter(c => c.type === 'rect' && c.a[4] === '#c8ffc0' && c.a[2] === 1 && c.a[3] === 1 && c.a[1] === FLOOR - 3);
    if (big.length === 1) states.swell2++;
    if (small.length >= 1) states.swell1++;
    if (pops.length === 2 && pops[0].a[1] === pops[1].a[1] && Math.abs(pops[0].a[0] - pops[1].a[0]) === 4) states.pop++;
  }
  ok(states.swell1 > 0 && states.swell2 > 0 && states.pop > 0, `over 3s the pool's bubbles swell from 1px to 2px and pop (${states.swell1} frames with a 1px bubble, ${states.swell2} with a 2px one, ${states.pop} with a pop)`);
  const q2 = { ...q, x: 517.4, life: 1.5 };
  ok(of(puddle(q2, 1.234), 'circle', '#5fe36b').every(c => Math.abs(c.a[0] - 517.4) + c.a[2] <= 13 + 1e-9), 'a pool somewhere else in the room: its fume stays over it');
}

// ================================================================= the burn flag
section('the puddle tick reaches hitFlavour as a burn tick');
{
  let got = null;
  const damageEnemy = make('damageEnemy', { game: { floor: null }, enemyDarkness: () => 0, lightRoom() {}, SPECIES: {}, dev: {}, dmgMul: () => 1, layerOn: () => true,
    burst() {}, impactFx() {}, PAL, Sound: { sfx() {} }, layerKey: g => g, hitFlavour: (...a) => { got = a; } });
  const e = { alive: true, species: 'robot', hp: 100, x: 50, y: 60 };
  const res = damageEnemy(e, .5, 48, 60, { color: '#5fe36b', flash: '#c8ffc0', size: .35, sparks: 2, silent: true, pierceArmor: true, gun: 'acid', burn: true });
  ok(res === false && got && got[0] === 'acid' && got[1] === 48 && got[2] === 60 && got[3] === e && got[4].burn === true && got[4].silent === true, 'damageEnemy hands its options to hitFlavour, burn flag included');
  ok(e.hp === 99.5 && e.hitDir === 1 && e.hitT === .5, 'and the damage, the hit direction and the green linger are unchanged');
  const ticks = [];
  const walker = { alive: true, species: 'robot', x: 100, y: 200, w: 20, h: 26 }; // standing in the pool
  const game = { player: { power: 15 }, floor: { puddles: [{ x: 100, w: 26, life: 2.5, maxLife: 2.5, tick: .1 }] }, enemies: [walker] };
  const updatePuddles = make('updatePuddles', { game, laserDamage: () => 20, FLOOR, overlap: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y, enemyBox: x => x, damageEnemy: (...a) => ticks.push(a) });
  const realRandom = Math.random;
  Math.random = () => 1; // never a fume particle: this check is about the tick
  try { for (let i = 0; i < 7; i++) updatePuddles(1 / 60); } finally { Math.random = realRandom; }
  ok(ticks.length === 1 && ticks[0][0] === walker && ticks[0][1] === .5 && ticks[0][2] === 100 && ticks[0][3] === FLOOR - 4 && ticks[0][4].burn === true && ticks[0][4].gun === 'acid' && game.floor.puddles[0].life < 2.5,
    'the puddle still ticks at .1s for 0.025 Red-D, now flagged as a burn tick');
}

// ================================================================= invariants
section('invariants');
{
  const refLines = new Set(ref ? ref.split('\n') : []), added = src.split('\n').filter(l => !refLines.has(l)); // lines W3c adds to patch 19
  // W5: the shared noise helper gained an optional offset, so that the gimmick sounds can pass one and spend
  // none of the game's random numbers. That one line is the only one since patch 19 that names Math.random;
  // it spends exactly what it did before for every sound that passes no offset (w5.cjs checks that in a browser).
  const w5Noise = "          src.start(when, offset === undefined ? Math.random() * .5 : offset);";
  const stray = added.filter(l => l.includes('Math.random') && l !== w5Noise);
  ok(added.length >= 70 && stray.length === 0, `none of the ${added.length} lines W3c adds calls Math.random${stray.length ? ' (stray: ' + stray.map(l => l.trim()).join(' | ') + ')' : ''}`);
  const branch = extractBlock("          } else if (b.kind === 'acid') {", "\n          } else if (b.kind === 'plasma') {");
  ok(!branch.includes('Math.random') && /layerOn\('acid', 'vfx'\)/.test(branch), 'the Acid glob\'s drawing never calls Math.random and sits inside the Acid VFX layer');
  for (const tier of [0, 1, 2, 3]) for (const age of [0, .01, .05, .1, .19, .2, .3, .61, 1.39]) for (const angle of [0, -.5, .35, 1.2]) {
    const calls = drawGlob(glob(tier, age, { angle }));
    ok(allFinite(calls) && calls.every(c => c.alpha >= 0 && c.alpha <= 1) && calls.every(c => c.type !== 'line' || c.a[5] === 1), `tier ${tier}, age ${age}, angle ${angle}: every coordinate is finite, every alpha is in 0..1 (${calls.length} calls)`);
  }
  const game = { particles: [], floor: { beams: [], puddles: [] } };
  make('hitFlavour', { game, ringFx() {}, IMPACT_RING: {}, layerOn: () => true, emitSmoke() {}, enemyBox: () => ({ x: 0, y: 0, w: 10, h: 10 }), RAINBOW })('acid', 10, 20, { hitDir: 1 });
  ok(Object.keys(game).join() === 'particles,floor' && game.floor.puddles.length === 0 && game.particles.length === 11, 'hitFlavour only appends to game.particles');
}

console.log(`${path.basename(file)}: ${pass} passed, ${fail} failed${ref ? '' : ' (patch 19 comparisons skipped)'}`);
process.exit(fail ? 1 : 0);
