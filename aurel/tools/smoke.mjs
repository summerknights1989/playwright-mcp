// AUREL smoke harness (HEII: cheapest verification path; no browser install).
// Runs the full game IIFE in Node against a recording DOM/Audio stub, then drives every species
// through spawn -> update -> render -> death and asserts behaviour, not tuning.
//   node tools/smoke.mjs            # eldritch roster (default)
//   node tools/smoke.mjs --classic  # Build 50 baseline path (?mobs=classic)
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const CLASSIC = process.argv.includes('--classic');
const html = readFileSync(new URL('../AUREL.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

// ---------- recording 2D context ----------
let drawCalls = 0;
function makeCtx() {
  const grad = { addColorStop() {} };
  const ctx = {
    canvas: null, fillStyle: '', strokeStyle: '', globalAlpha: 1, globalCompositeOperation: 'source-over',
    imageSmoothingEnabled: false, font: '', textAlign: '', textBaseline: '', lineWidth: 1, lineCap: '', lineJoin: '',
    shadowBlur: 0, shadowColor: '', filter: '',
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, transform() {}, setTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, rect() {},
    quadraticCurveTo() {}, bezierCurveTo() {}, clip() {}, fill() { drawCalls++; }, stroke() { drawCalls++; },
    fillRect() { drawCalls++; }, strokeRect() { drawCalls++; }, clearRect() {},
    fillText() { drawCalls++; }, strokeText() { drawCalls++; }, measureText() { return { width: 0 }; },
    drawImage() { drawCalls++; }, createLinearGradient() { return grad; }, createRadialGradient() { return grad; },
    createPattern() { return {}; }, getImageData() { return { data: new Uint8ClampedArray(4) }; },
    putImageData() {}, createImageData() { return { data: new Uint8ClampedArray(4) }; },
    setLineDash() {}, getLineDash() { return []; }, isPointInPath() { return false; }
  };
  return ctx;
}
function makeCanvas() {
  const c = makeElement('canvas');
  c.width = 300; c.height = 150;
  c.getContext = () => { const x = makeCtx(); x.canvas = c; return x; };
  c.toDataURL = () => 'data:image/png;base64,';
  return c;
}
// ---------- generic element ----------
function makeElement(tag = 'div') {
  const el = {
    tagName: tag.toUpperCase(), children: [], style: new Proxy({}, { get: (t, k) => k === 'setProperty' ? () => {} : (t[k] ?? ''), set: (t, k, v) => { t[k] = v; return true; } }),
    dataset: {}, classList: { _s: new Set(), add(...c) { c.forEach(x => this._s.add(x)); }, remove(...c) { c.forEach(x => this._s.delete(x)); }, toggle(c, f) { const on = f === undefined ? !this._s.has(c) : f; on ? this._s.add(c) : this._s.delete(c); return on; }, contains(c) { return this._s.has(c); } },
    hidden: false, textContent: '', innerHTML: '', value: '', offsetWidth: 0, offsetHeight: 0, parentNode: null, firstElementChild: null,
    addEventListener() {}, removeEventListener() {}, setAttribute() {}, getAttribute() { return null; }, removeAttribute() {},
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; }, removeChild(c) { return c; }, insertBefore(c) { return c; },
    querySelectorAll() { return []; }, querySelector() { return makeElement(); }, contains() { return false; },
    getBoundingClientRect() { return { x: 0, y: 0, width: 960, height: 540, top: 0, left: 0, right: 960, bottom: 540 }; },
    click() {}, focus() {}, blur() {}, remove() {}, requestFullscreen() { return Promise.resolve(); },
    setPointerCapture() {}, releasePointerCapture() {}, animate() { return { finished: Promise.resolve() }; },
    getContext: null, toDataURL: null
  };
  return el;
}
const elements = new Map();
const CANVAS_IDS = new Set(['game', 'worldText', 'hpCanvas', 'powerMeter', 'titleLogo', 'pauseLogo', 'bootCanvas']);
const documentStub = {
  body: makeElement('body'), documentElement: makeElement('html'), activeElement: null, hidden: false,
  fullscreenElement: null, fullscreenEnabled: false, readyState: 'complete',
  getElementById(id) { if (!elements.has(id)) elements.set(id, CANVAS_IDS.has(id) ? makeCanvas() : makeElement()); return elements.get(id); },
  createElement(tag) { return tag === 'canvas' ? makeCanvas() : makeElement(tag); },
  querySelectorAll() { return []; }, querySelector() { return makeElement(); },
  addEventListener() {}, removeEventListener() {}, exitFullscreen() { return Promise.resolve(); },
  createTextNode() { return makeElement('text'); }
};
// ---------- mock AudioContext (records node creation so SFX can be asserted) ----------
let audioNodes = 0;
function audioParam() { return { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} }; }
function audioNode(extra = {}) { audioNodes++; return { connect(n) { return n; }, disconnect() {}, start() {}, stop() {}, gain: audioParam(), frequency: audioParam(), detune: audioParam(), Q: audioParam(), pan: audioParam(), delayTime: audioParam(), threshold: audioParam(), ratio: audioParam(), attack: audioParam(), release: audioParam(), type: '', buffer: null, ...extra }; }
class MockAudioContext {
  constructor() { this.state = 'running'; this.currentTime = 0; this.sampleRate = 44100; this.destination = audioNode(); }
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  createGain() { return audioNode(); }
  createOscillator() { return audioNode(); }
  createBufferSource() { return audioNode(); }
  createBiquadFilter() { return audioNode(); }
  createDynamicsCompressor() { return audioNode(); }
  createDelay() { return audioNode(); }
  createStereoPanner() { return audioNode(); }
  createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len), length: len }; }
}
// ---------- window / globals ----------
let rafCb = null; let now = 0;
const store = new Map();
const localStorageStub = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const search = '?harness=1&dev=1&boot=0' + (CLASSIC ? '&mobs=classic' : '');
const windowStub = {
  innerWidth: 960, innerHeight: 540, devicePixelRatio: 1, visualViewport: null,
  screen: { orientation: { type: 'landscape-primary', lock: () => Promise.reject(new Error('no lock')), unlock() {}, addEventListener() {} }, width: 960, height: 540 },
  location: { search, href: 'http://localhost/' + search, origin: 'http://localhost', hash: '' },
  navigator: { maxTouchPoints: 0, getGamepads: () => [], userAgent: 'node-harness', platform: 'node' },
  addEventListener() {}, removeEventListener() {},
  requestAnimationFrame(cb) { rafCb = cb; return 1; }, cancelAnimationFrame() {},
  matchMedia() { return { matches: false, media: '', addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }; },
  getComputedStyle() { return { getPropertyValue: () => '', fontFamily: 'monospace' }; },
  close() {}, setTimeout, clearTimeout, setInterval, clearInterval,
  AudioContext: MockAudioContext, webkitAudioContext: MockAudioContext,
  localStorage: localStorageStub, performance: { now: () => now },
  URLSearchParams, Image: class { set src(v) {} addEventListener() {} },
  devicePixelRatio: 1
};
windowStub.window = windowStub;
const sandbox = {
  window: windowStub, document: documentStub, navigator: windowStub.navigator, localStorage: localStorageStub,
  location: windowStub.location, performance: windowStub.performance, screen: windowStub.screen,
  requestAnimationFrame: windowStub.requestAnimationFrame, cancelAnimationFrame: windowStub.cancelAnimationFrame,
  matchMedia: windowStub.matchMedia, URLSearchParams, Math, JSON, console,
  setTimeout, clearTimeout, setInterval, clearInterval, Promise, Set, Map, Array, Object, Number, String, Boolean,
  Float32Array, Uint8ClampedArray, Uint8Array, Int32Array, Date, RegExp, Error, isNaN, isFinite, parseInt, parseFloat,
  AudioContext: MockAudioContext, webkitAudioContext: MockAudioContext, Image: windowStub.Image,
  HTMLElement: class {}, Element: class {}, Node: class {}, Event: class {}, CustomEvent: class {},
  getComputedStyle: windowStub.getComputedStyle, devicePixelRatio: 1, innerWidth: 960, innerHeight: 540
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

// ---------- run ----------
let failures = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { failures++; console.error('  FAIL:', msg); } }
function section(t) { console.log('\n== ' + t + ' =='); }
try {
  vm.runInContext(script, sandbox, { filename: 'AUREL.js' });
} catch (e) {
  console.error('LOAD CRASH:', e.stack);
  process.exit(1);
}
const A = windowStub.__AUREL__;
ok(!!A, 'harness hook exposed');
if (!A) process.exit(1);
section('load');
ok(A.BUILD >= 51, 'BUILD >= 51 (got ' + A.BUILD + ')');
ok(Object.keys(A.SPECIES).length === 27, '27 species (got ' + Object.keys(A.SPECIES).length + ')');
ok(A.mobsClassic === CLASSIC, 'mobsClassic flag matches query (' + A.mobsClassic + ')');

// ---------- table invariants vs Build 50 baseline ----------
// Build 57 STEEL LEGION geometry: uninfected robot family one-per-tier, T1 RIVET as tall as the MC (26),
// scaling up to the T5 MARSHAL boss. Slime family unchanged (Build 53/54). CHOIR OF ONE retired in eld.
const BASE = {
  robot: ['walker', 1, 120, 20, 26], enforcer: ['walker', 2, 180, 26, 32], slime: ['slime', 1, 120, 26, 18], sentry: ['sentry', 1, 120, 30, 26],
  sentry2: ['sentry', 2, 180, 34, 30], sentry3: ['sentry', 3, 240, 38, 34], sentry4: ['sentry', 4, 300, 42, 38], sentryBoss: ['boss', 5, 820, 62, 56],
  ceiling: ['ceiling', 2, 180, 24, 16], infected: ['walker', 2, 180, 26, 32], infectedSentry: ['sentry', 2, 180, 34, 30],
  husk: ['walker', 1, 120, 20, 26], ossuary: ['walker', 3, 240, 32, 40], pyre: ['walker', 4, 360, 36, 46],
  dirge: ['sentry', 1, 120, 30, 26], threnody: ['sentry', 3, 240, 38, 34], requiem: ['sentry', 4, 300, 42, 38], vigil: ['sentry', 5, 420, 58, 52],
  hunter: ['slime', 2, 180, 32, 24], bigslime: ['slime', 3, 240, 40, 30], warden: ['walker', 3, 240, 32, 40],
  wardenPrime: ['walker', 4, 360, 36, 46], alphaHunter: ['slime', 4, 300, 50, 36],
  foreman: ['boss', 5, 900, 56, 64], tarmother: ['boss', 5, 1000, 144, 92], amalgam: ['boss', 5, 1200, 60, 62], nullCantor: ['boss', 5, 780, 48, 58]
};
section('geometry / HP (Build 57 robot ladder + Build 53 slime tables)');
for (const [k, [kind, tier, hp, w, h]] of Object.entries(BASE)) {
  const sp = A.SPECIES[k];
  ok(sp && sp.kind === kind && sp.tier === tier && sp.hp === hp && sp.w === w && sp.h === h,
    `${k} keeps kind/tier/hp/w/h (${sp && [sp.kind, sp.tier, sp.hp, sp.w, sp.h].join(',')})`);
}
// Build 53: ceiling retirement + goo ceiling-drop flags
ok(CLASSIC ? !A.SPECIES.ceiling.retired : (A.SPECIES.ceiling.retired === true && !A.SPECIES.ceiling.eld),
  'CHOIR OF ONE retired in eld / active in classic');
for (const k of ['hunter', 'bigslime', 'alphaHunter']) ok(A.SPECIES[k].ceilDrop === true, `${k} can hang from the ceiling`);
ok(!A.SPECIES.slime.ceilDrop && !A.SPECIES.tarmother.ceilDrop, 'T1 / T5 goo stay ground-bound');

// ---------- deterministic RNG ----------
function seedRng(seed) {
  let a = seed >>> 0;
  sandbox.Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const PAD = { left: false, right: false, jump: false, down: false, fire: false, lb: false, rb: false, pause: false };
function freshGame() {
  A.newRun();
  A.game = A.makeGame('floor');
  A.mode = 'playing';
  const f = A.game.floor;
  f.intro = null;
  f.rooms.forEach(r => { r.cleared = true; r.lit = 1; r.litT = 1; r.gate.open = true; r.gate.openT = 1; });
  A.game.enemies.length = 0;
  A.game.bullets.length = 0;
  A.game.particles.length = 0;
  f.corpses.length = 0;
  A.game.testRoom = true;
  const p = A.game.player;
  p.x = 400; p.y = A.game.player.y; p.invuln = 1e9; p.hp = 99; p.maxHp = 99;
  A.camera = 200;
  return A.game;
}
function step(n) { for (let i = 0; i < n; i++) { A.visualTime += 1 / 60; A.update(1 / 60, PAD); } }

// ---------- per-species behaviour ----------
section('per-species: spawn, attack, render, death');
const keys = Object.keys(A.SPECIES);
const report = [];
for (const key of keys) {
  const sp = A.SPECIES[key];
  if (!CLASSIC && sp.retired) { report.push(`${key.padEnd(15)} RETIRED (eld)`); continue; }
  seedRng(1234 + keys.indexOf(key) * 77);
  const g = freshGame();
  const p = g.player;
  const feetY = sp.air ? 110 : sp.ceiling ? 37 : 194; // FLOOR=194
  const ex = p.x + 120;
  const e = A.spawnSpecies(key, ex, feetY, 0, .9);
  e.dir = -1; e.awareness = 2; e.calmT = 99; e.attackTimer = 0;
  const before = g.bullets.length;
  let maxBullets = 0, sawIntent = false;
  for (let i = 0; i < 900; i++) {
    A.visualTime += 1 / 60;
    A.update(1 / 60, PAD);
    maxBullets = Math.max(maxBullets, g.bullets.length);
    if (e.intent || e.volley > 0 || e.chargeTime > 0) sawIntent = true;
    if (!e.alive) break;
  }
  const fired = maxBullets > before;
  // render
  drawCalls = 0;
  A.drawWorld();
  const rendered = drawCalls;
  // death (force both coin-flip branches across two kills)
  let deathOk = true;
  try {
    if (e.alive) A.damageEnemy(e, 1e9, e.x, e.y + 8, { gun: 'red' });
    step(120);
  } catch (err) { deathOk = false; console.error('  death crash', key, err.message); }
  const fireExempt = sp.ceiling || key === 'nullCantor' || (CLASSIC && sp.hunter);
  ok(fired || fireExempt, `${key} produced bullets (max ${maxBullets})`);
  ok(rendered > 40, `${key} rendered (${rendered} draw calls)`);
  ok(deathOk && !e.alive, `${key} died cleanly`);
  report.push(`${key.padEnd(15)} bullets<=${String(maxBullets).padStart(3)} intent=${sawIntent ? 'y' : 'n'} draw=${rendered}`);
}
console.log(report.join('\n'));

// ---------- bullet-hell fairness: telegraphs exist ----------
section('fairness floors');
const agg = A.aggression(1.0);
ok(agg.windShot >= .45, 'min shot telegraph >= .45s (' + agg.windShot.toFixed(2) + ')');
ok(agg.windCharge >= .5, 'min charge telegraph >= .5s (' + agg.windCharge.toFixed(2) + ')');
ok(agg.attackers <= 3, 'attacker cap <= 3');

// ---------- Build 55 goo temperament: T1 basic, T4 aggressive, room to recuperate ----------
section('goo temperament (interval / spacing)');
if (!CLASSIC && A.GOO_TEMPER) {
  const T = A.GOO_TEMPER;
  ok(T.slime.interval[0] > T.alphaHunter.interval[1], 'T1 attack interval floor > T4 ceiling (basic vs aggressive)');
  ok(T.slime.standoff > T.alphaHunter.standoff, 'T1 keeps a larger standoff gap than T4');
  ok(T.slime.chase < T.alphaHunter.chase, 'T1 does not chase across the room; T4 does');
  ok(T.slime.retreat > 0 && T.alphaHunter.retreat === 0, 'T1 retreats after a ranged attack; T4 presses on');
  const order = ['slime', 'hunter', 'bigslime', 'alphaHunter'];
  let monotone = true;
  for (let i = 1; i < order.length; i++) if (T[order[i]].interval[0] > T[order[i - 1]].interval[0]) monotone = false;
  ok(monotone, 'attack interval shortens monotonically T1 -> T4');
  // Behaviour in the real update loop: over 15s a basic T1 must attack fewer times AND keep a larger
  // average distance from the player than an aggressive T4 (interval + spacing nerf, room to recuperate).
  const probe = (key) => {
    seedRng(9000 + key.length);
    const gg = freshGame();
    const pp = gg.player; pp.x = 300; pp.invuln = 1e9;
    const ee = A.spawnSpecies(key, 400, 194, 0, .9);
    ee.awareness = 2; ee.calmT = 99; ee.attackTimer = 0; gg.floor.attackCooldown = 0;
    let n = 0, prev = null, distSum = 0, frames = 0;
    for (let i = 0; i < 900; i++) {
      A.visualTime += 1 / 60; A.update(1 / 60, PAD);
      if (ee.intent && !prev) n++; prev = ee.intent;
      if (ee.alive) { distSum += Math.abs((pp.x + pp.w / 2) - ee.x); frames++; } else break;
    }
    return { n, avg: distSum / Math.max(1, frames) };
  };
  const t1 = probe('slime'), t4 = probe('alphaHunter');
  ok(t4.n >= 1 && t1.n < t4.n, `in-loop over 15s: T1 attacks (${t1.n}) < T4 attacks (${t4.n})`);
  ok(t1.avg > t4.avg, `in-loop: T1 keeps a larger gap (avg ${t1.avg.toFixed(0)}px) than T4 (avg ${t4.avg.toFixed(0)}px)`);
} else {
  console.log('  (classic path: goo temperament not asserted)');
}

// ---------- Build 56 projectile telegraph match: the spit flies the arc it outlines ----------
section('projectile telegraph match');
if (!CLASSIC) {
  seedRng(5150);
  const gg = freshGame();
  const pp = gg.player; pp.x = 300; pp.invuln = 1e9;
  const ee = A.spawnSpecies('slime', 400, 194, 0, .9);
  ee.awareness = 2; ee.calmT = 99; ee.attackTimer = 0; gg.floor.attackCooldown = 0;
  ee.grounded = true; ee.jumpCd = 999; ee.intent = 'spit'; ee.windup = ee.windupMax = .6;
  let lob = null, bullet = null;
  const before = gg.bullets.length;
  for (let i = 0; i < 120 && !bullet; i++) {
    if (ee.lob && !lob) lob = { ...ee.lob };
    A.visualTime += 1 / 60; A.update(1 / 60, PAD);
    if (gg.bullets.length > before) bullet = gg.bullets[gg.bullets.length - 1];
  }
  ok(!!bullet && bullet.g > 0, 'goo spit projectile is ballistic (has gravity), not a straight shot');
  ok(!!bullet && !!lob && Math.abs(bullet.vx - lob.vx) < 1, 'spit horizontal velocity equals the locked lob (flies toward the outlined target)');
  if (bullet && lob) {
    const targetX = pp.x + (pp.w || 14) / 2;
    const landX = bullet.x + bullet.vx * lob.tf;
    ok(Math.abs(landX - targetX) < 20, `spit lands at the telegraphed target (land ${landX.toFixed(0)} vs target ${targetX.toFixed(0)})`);
  } else ok(false, 'spit produced a projectile to check landing');
} else {
  console.log('  (classic path: eld spit telegraph not asserted)');
}

// ---------- Build 57 STEEL LEGION: uninfected robot family (T1–T5), one per tier ----------
section('steel legion (robot family)');
if (!CLASSIC) {
  const ladder = ['robot', 'enforcer', 'warden', 'wardenPrime', 'foreman'];
  ok(ladder.every(k => A.SPECIES[k].family === 'robot' && A.SPECIES[k].mech === true), 'all 5 uninfected robots flagged as the robot family');
  ok(A.SPECIES.robot.h === 26, 'T1 RIVET is as tall as the MC (26px)');
  let asc = true; for (let i = 1; i < ladder.length; i++) if (A.SPECIES[ladder[i]].h <= A.SPECIES[ladder[i - 1]].h) asc = false;
  ok(asc, 'robot size ladder strictly increases T1 -> T5');
  ok(A.SPECIES.wardenPrime.hover === true && A.SPECIES.foreman.hover === true, 'T4 REGENT + T5 MARSHAL have the thruster hover skill');
  ok(!A.SPECIES.robot.hover && !A.SPECIES.enforcer.hover && !A.SPECIES.warden.hover, 'T1–T3 robots are ground units');
  seedRng(5700);
  const g1 = freshGame(); g1.player.x = 300; g1.player.invuln = 1e9;
  const en = A.spawnSpecies('enforcer', 400, 194, 0, .7); en.awareness = 2; en.calmT = 99;
  let enIntent = false;
  for (let i = 0; i < 240; i++) { A.visualTime += 1 / 60; A.update(1 / 60, PAD); if (en.intent === 'burst' || en.intent === 'fan') enIntent = true; }
  ok(enIntent, 'T2 ENFORCER joins the fight and attacks (burst / fan)');
  seedRng(5701);
  const g2 = freshGame(); g2.player.x = 350; g2.player.invuln = 1e9;
  const wp = A.spawnSpecies('wardenPrime', 400, 194, 0, .9); wp.awareness = 2; wp.calmT = 99; wp.hoverCd = 0;
  const groundY = wp.y; let hovered = false, lifted = false;
  for (let i = 0; i < 300; i++) { A.visualTime += 1 / 60; A.update(1 / 60, PAD); if (wp.hovering) hovered = true; if (wp.y < groundY - 12) lifted = true; }
  ok(hovered && lifted, 'T4 REGENT thruster-hover lifts it off the deck');
} else {
  console.log('  (classic path: STEEL LEGION overhaul is eldritch-only)');
}

// ---------- Build 57 sentry family (T1–T5): uninfected air watchers, T5 dev-only secret boss ----------
section('sentry family (air watchers)');
if (!CLASSIC) {
  const ladder = ['sentry', 'sentry2', 'sentry3', 'sentry4', 'sentryBoss'];
  ok(ladder.every(k => A.SPECIES[k].family === 'sentry' && A.SPECIES[k].mech === true), 'all 5 sentries flagged as the sentry family');
  ok(ladder.slice(0, 4).every(k => A.SPECIES[k].air === true), 'T1–T4 sentries are air units');
  let asc = true; for (let i = 1; i < ladder.length; i++) if (A.SPECIES[ladder[i]].h <= A.SPECIES[ladder[i - 1]].h) asc = false;
  ok(asc, 'sentry size ladder strictly increases T1 -> T5');
  ok(A.SPECIES.sentryBoss.testOnly === true, 'T5 PANOPTICON is dev-only (testOnly)');
  let bossLeak = false;
  for (let deck = 0; deck < 3; deck++) for (let floor = 0; floor < 3; floor++) {
    const lvl = A.generateFloor(7000 + deck * 10 + floor, deck, floor);
    if (lvl.enemies.some(e => e.species === 'sentryBoss')) bossLeak = true;
  }
  ok(!bossLeak, 'PANOPTICON never leaks into normal floor generation (secret / dev-only)');
  seedRng(5702);
  const g1 = freshGame(); g1.player.x = 300; g1.player.invuln = 1e9;
  const se = A.spawnSpecies('sentry2', 380, 100, 0, .7); se.awareness = 2; se.calmT = 99;
  let seIntent = false;
  for (let i = 0; i < 240; i++) { A.visualTime += 1 / 60; A.update(1 / 60, PAD); if (se.intent) seIntent = true; }
  ok(seIntent, 'T2 VECTOR joins the fight and attacks');
  seedRng(5703);
  const g2 = freshGame(); g2.player.x = 300; g2.player.invuln = 1e9;
  const pb = A.spawnSpecies('sentryBoss', 380, 138, 0, .9); pb.awareness = 2; pb.introduced = true;
  let floated = false;
  for (let i = 0; i < 180; i++) { A.visualTime += 1 / 60; A.update(1 / 60, PAD); if (pb.y < 120) floated = true; }
  ok(floated, 'T5 PANOPTICON holds altitude (flies, does not fall to the deck)');
} else {
  console.log('  (classic path: sentry overhaul is eldritch-only)');
}

// ---------- Build 61 HOLLOW CHOIR: infected robot + sentry ladders (T1–T5), corruption, uncommon drops ----------
section('hollow choir (infected ladders)');
if (!CLASSIC) {
  const rob = ['husk', 'infected', 'ossuary', 'pyre', 'amalgam'];
  const sen = ['dirge', 'infectedSentry', 'threnody', 'requiem', 'vigil'];
  ok(rob.every(k => A.SPECIES[k].infected === true && A.SPECIES[k].family === 'robot' && A.SPECIES[k].mech === true), 'all 5 infected robots flagged infected/robot/mech');
  ok(sen.every(k => A.SPECIES[k].infected === true && A.SPECIES[k].family === 'sentry' && A.SPECIES[k].mech === true && A.SPECIES[k].air === true), 'all 5 infected sentries flagged infected/sentry/mech/air');
  ok(A.SPECIES.husk.h === 26, 'T1 HOLLOW RIVET is as tall as the MC (26px)');
  let asc = true; for (let i = 1; i < rob.length; i++) if (A.SPECIES[rob[i]].h <= A.SPECIES[rob[i - 1]].h) asc = false;
  ok(asc, 'infected robot size ladder strictly increases T1 -> T5');
  asc = true; for (let i = 1; i < sen.length; i++) if (A.SPECIES[sen[i]].h <= A.SPECIES[sen[i - 1]].h) asc = false;
  ok(asc, 'infected sentry size ladder strictly increases T1 -> T5');
  ok(A.SPECIES.pyre.hover === true, 'T4 PYRE REGENT has the thruster hover skill');
  ok(A.SPECIES.amalgam.boss === 'amalgam' && A.SPECIES.amalgam.kind === 'boss', 'amalgam remains the T5 infected boss (new model)');
  ok(A.SPECIES.husk.glow !== A.SPECIES.robot.glow && A.SPECIES.dirge.glow !== A.SPECIES.sentry.glow, 'infected glow palette differs from the uninfected legion');
  seedRng(6100); const g1 = freshGame(); g1.player.x = 300; g1.player.invuln = 1e9;
  const ir = A.spawnSpecies('infected', 400, 194, 0, .8); ir.awareness = 2; ir.calmT = 99;
  let irIntent = false; for (let i = 0; i < 300; i++) { A.visualTime += 1 / 60; A.update(1 / 60, PAD); if (ir.intent) irIntent = true; }
  ok(irIntent, 'T2 HUSK CANTOR joins the fight and attacks');
  seedRng(6101); const g2 = freshGame(); g2.player.x = 300; g2.player.invuln = 1e9;
  const is = A.spawnSpecies('infectedSentry', 380, 100, 0, .8); is.awareness = 2; is.calmT = 99;
  let isIntent = false; for (let i = 0; i < 300; i++) { A.visualTime += 1 / 60; A.update(1 / 60, PAD); if (is.intent) isIntent = true; }
  ok(isIntent, 'T2 SUTURE SERAPH joins the fight and attacks');
  // Uncommon 1–2 T1 slime drop: some infected burst, most do not.
  seedRng(6102); const g3 = freshGame();
  const donor = A.spawnSpecies('ossuary', 500, 194, 0, .8);
  let drops = 0, maxPer = 0;
  for (let i = 0; i < 60; i++) { const before = g3.enemies.length; A.burstSpawn(donor); const added = g3.enemies.length - before; if (added > 0) { drops++; maxPer = Math.max(maxPer, added); } }
  ok(drops > 0 && drops < 60, 'slime drop is uncommon (some but not all: ' + drops + '/60)');
  ok(maxPer >= 1 && maxPer <= 2, 'slime drop releases 1–2 T1 slimes (max ' + maxPer + ')');
  ok(g3.enemies.slice(1).every(e => e.species === 'slime'), 'the dropped spawn is the T1 slime (GRAVE MILK)');
  // Regression: infected art seed must be STABLE under movement (the frantic-eye glitch came from a
  // position-derived seed teleporting goo-eyes/growths every frame). Clean legion keeps position-seed.
  seedRng(6103); const g4 = freshGame();
  const se = A.spawnSpecies('infected', 400, 194, 0, .8);
  ok(typeof se.artSeed === 'number', 'infected carry a stable per-enemy art seed');
  const seeds = [];
  for (const x of [400, 401, 450, 300, 299]) { se.x = x; seeds.push(A.eldPose(se, 0).seed); }
  ok(seeds.every(s => s === seeds[0]) && seeds[0] === se.artSeed, 'infected art seed is invariant under movement (no frantic eyes)');
  const clean = A.spawnSpecies('robot', 500, 194, 0, .8);
  ok(A.eldPose(clean, 0).seed !== undefined, 'clean legion still resolves an art seed (unchanged path)');
} else {
  console.log('  (classic path: HOLLOW CHOIR overhaul is eldritch-only)');
}

// ---------- Build 62 DASH overhaul: engage, active trail, recovery pop, short cooldown, cancel ----------
section('dash overhaul (Build 62)');
{
  seedRng(6200); const g = freshGame();
  const p = g.player; p.x = 400; p.invuln = 0; p.skillCd = 0; p.grounded = true;
  const x0 = p.x;
  A.useStitch(1, 0);
  ok(!!p.dash, 'dash engages on trigger');
  ok(p.skillCd === A.SNAP_CD, 'dash sets the cooldown');
  ok(A.SNAP_CD <= 1.5, 'dash cooldown is short for core-pillar mobility (' + A.SNAP_CD + 's)');
  ok(p.invuln >= p.dash.dur, 'i-frames cover the whole dash');
  ok(Array.isArray(p.dash.trail), 'dash records an afterimage trail');
  const target = p.dash.tx;
  ok(target > x0, 'dash aims forward toward the reticle');
  let moved = false, maxTrail = 0, ended = false, popSeen = false, landingX = null;
  for (let i = 0; i < 40; i++) {
    A.visualTime += 1 / 60; A.update(1 / 60, PAD);
    if (p.dash) maxTrail = Math.max(maxTrail, p.dash.trail.length);
    else { ended = true; if (landingX === null) landingX = p.x; }
    if (g.floor.dashPop) popSeen = true;
    if (p.x > x0 + 4) moved = true;
  }
  ok(moved, 'dash moves Aurel during the active phase');
  ok(maxTrail >= 2, 'afterimage trail accumulates (>= 2 ghosts)');
  ok(ended, 'dash resolves into recovery');
  ok(popSeen, 'recovery pop spawns on landing');
  ok(landingX !== null && Math.abs(landingX - target) < 3, 'dash lands on the reticle target');
  // Cooldown gates an immediate re-trigger.
  seedRng(6201); const g2 = freshGame(); const p2 = g2.player; p2.invuln = 0; p2.skillCd = 0;
  A.useStitch(1, 0);
  for (let i = 0; i < 14; i++) { A.visualTime += 1 / 60; A.update(1 / 60, PAD); }
  const cdBefore = p2.skillCd; A.useStitch(1, 0);
  ok(cdBefore > 0 && !p2.dash, 'cannot re-dash while on cooldown');
  // Cancel into attack: firing ends the dash early.
  seedRng(6202); const g3 = freshGame(); const p3 = g3.player; p3.invuln = 0; p3.skillCd = 0; p3.weapon = 'red'; p3.fireCd = 0;
  A.useStitch(1, 0); ok(!!p3.dash, 'dash engages before the cancel');
  A.shoot();
  ok(!p3.dash, 'firing cancels the dash (cancel-into-attack)');
}

// ---------- Build 62 layout: the exit door stands clear of the last large gate ----------
section('exit door spacing (Build 62)');
{
  const lastGate = A.GATE_XS[A.GATE_XS.length - 1];
  ok(A.EXIT_X - lastGate >= 150, 'exit door is well clear of the last large gate (' + Math.round(A.EXIT_X - lastGate) + 'px)');
  ok(A.EXIT_X < A.WORLD_W - 60, 'exit door keeps a touch-safe margin from the world edge');
}

// ---------- SFX: every eldritch voice creates audio nodes ----------
section('audio voices');
if (!CLASSIC && A.eldritch && A.eldritch.SFX_KEYS) {
  for (const k of A.eldritch.SFX_KEYS) {
    audioNodes = 0;
    A.Sound.sfx(k, { pan: 0, vol: 1 });
    ok(audioNodes > 0, `sfx '${k}' synthesizes (${audioNodes} nodes)`);
  }
} else {
  console.log('  (classic path: eldritch SFX not asserted)');
}

// ---------- floor generation sweep: every deck x floor builds without error ----------
section('floor generation sweep');
{
  let genOk = true, bosses = 0, ceilMobs = 0, hangMobs = 0;
  try {
    for (let deck = 0; deck < 3; deck++) for (let floor = 0; floor < 3; floor++) {
      const lvl = A.generateFloor(9000 + deck * 100 + floor, deck, floor);
      if (!lvl.enemies.length || !lvl.platforms.length) genOk = false;
      if (lvl.enemies.some(e => e.kind === 'boss')) bosses++;
      ceilMobs += lvl.enemies.filter(e => e.species === 'ceiling').length;
      hangMobs += lvl.enemies.filter(e => e.hang).length;
    }
  } catch (err) { genOk = false; console.error('  gen crash', err.message); }
  ok(genOk, 'all 9 deck/floor layouts generate');
  ok(bosses === 3, 'one boss floor per deck (' + bosses + ')');
  if (!CLASSIC) {
    ok(ceilMobs === 0, 'no CHOIR OF ONE in eld rooms (' + ceilMobs + ')');
    ok(hangMobs > 0, 'ceiling goo spawns in eld rooms (' + hangMobs + ' hanging)');
  } else {
    ok(ceilMobs > 0, 'classic keeps ceiling slimes (' + ceilMobs + ')');
    ok(hangMobs === 0, 'classic has no goo hangs (' + hangMobs + ')');
  }
}

// ---------- Build 53 ceiling goo: hang -> telegraphed drop -> ground; T4 reclimb ----------
section('ceiling goo (hang / drop / reclimb)');
if (!CLASSIC) {
  // hang -> drop: a hanging hunter above the player must telegraph (>= .5s) then fall and land.
  seedRng(777);
  let g = freshGame();
  const p = g.player;
  const def = A.enemyDef('hunter', p.x + 8, 37, 0, .9, 0, 1280); def.hang = true;
  const e = A.initEnemy(def, 0); g.enemies.push(e);
  e.awareness = 2; e.calmT = 99; e.attackTimer = 0; g.floor.attackCooldown = 0;
  p.x = e.x - 8; p.y = 168;
  ok(e.hanging === true && e.grounded === false && e.y === 37, 'hunter spawns hanging at the ceiling');
  let dropWind = 0, bulletsWhileHanging = 0, landed = false;
  for (let i = 0; i < 600; i++) {
    A.visualTime += 1 / 60; A.update(1 / 60, PAD);
    if (e.hanging) { bulletsWhileHanging += g.bullets.length; if (e.intent === 'drop') dropWind = Math.max(dropWind, e.windupMax); }
    if (!e.hanging && e.grounded) { landed = true; break; }
  }
  ok(dropWind >= .5, 'drop telegraph >= .5s (' + dropWind.toFixed(2) + ')');
  ok(bulletsWhileHanging === 0, 'no bullets fired while hanging');
  ok(landed, 'hanging goo dropped and landed grounded');
  // T4 reclimb: a grounded alphaHunter far from the player leaps back to the ceiling and re-hangs.
  seedRng(888);
  g = freshGame();
  const p2 = g.player; p2.x = 300; p2.y = 168;
  const a = A.spawnSpecies('alphaHunter', 480, 194, 0, .9);
  a.awareness = 2; a.calmT = 99; a.attackTimer = 0; a.reclimbCd = 0; a.jumpCd = 99; g.floor.attackCooldown = 0;
  sandbox.Math.random = () => 0; // force the reclimb branch (r < .5) and deterministic winds
  let sawReclimb = false, rehang = false, reclimbWind = 0;
  for (let i = 0; i < 900; i++) {
    A.visualTime += 1 / 60; A.update(1 / 60, PAD);
    if (a.intent === 'reclimb') { sawReclimb = true; reclimbWind = Math.max(reclimbWind, a.windupMax); }
    if (a.hanging) { rehang = true; break; }
  }
  ok(sawReclimb, 'T4 chose the reclimb intent');
  ok(reclimbWind >= .5, 'reclimb telegraph >= .5s (' + reclimbWind.toFixed(2) + ')');
  ok(rehang, 'T4 leapt back up and re-hung on the ceiling');
}

// ---------- soak: a real floor with many mobs, random input, 30s of simulation ----------
section('soak (mixed room, 30s)');
{
  seedRng(424242);
  let soakOk = true;
  try {
    A.newRun();
    A.game = A.makeGame('floor');
    A.mode = 'playing';
    const g = A.game, p = g.player;
    p.hp = 999; p.maxHp = 999; p.invuln = 1e9;
    g.floor.intro = null;
    g.floor.rooms.forEach(r => { r.lit = 1; r.litT = 1; });
    // spawn a mixed crowd in room 0
    const crowd = ['robot', 'slime', 'sentry', 'infected', 'bigslime', 'warden', 'hunter', 'infectedSentry'];
    crowd.forEach((k, i) => { const sp = A.SPECIES[k]; const e = A.spawnSpecies(k, 500 + i * 70, sp.air ? 110 : sp.ceiling ? 37 : 194, 0, .9); e.awareness = 2; e.calmT = 99; });
    let fired = 0;
    for (let i = 0; i < 1800; i++) {
      A.visualTime += 1 / 60;
      const pad = { left: i % 120 < 60, right: i % 120 >= 60, jump: i % 90 === 0, down: false, fire: i % 20 < 10, lb: false, rb: false, pause: false };
      A.update(1 / 60, pad);
      if (i % 30 === 0) { A.drawWorld(); }
      fired = Math.max(fired, g.bullets.length);
    }
    ok(fired > 0, 'soak produced enemy fire (max ' + fired + ')');
    ok(g.bullets.length < 400, 'bullet count bounded (' + g.bullets.length + ')');
  } catch (err) { soakOk = false; console.error('  SOAK CRASH:', err.stack); }
  ok(soakOk, 'soak ran 30s without exception');
}

// ---------- mob catalog renders ----------
section('mob catalog');
if (!CLASSIC && A.eldritch && A.eldritch.catalog) {
  drawCalls = 0;
  A.eldritch.catalog();
  ok(drawCalls > 200, 'catalog renders the active roster (' + drawCalls + ' draw calls)');
}

// ---------- classic baseline still fires ----------
section('baseline reachability');
ok(A.mobsClassic === CLASSIC, 'flag wired');

// ---------- Build 65: flyby drone + reward cases ----------
section('reward cases (Build 65)');
ok(A.rewardMode === 'case', 'default reward mode is case (got ' + A.rewardMode + ')');
ok(A.caseSilverChance > 0 && A.caseSilverChance < 1, 'silver share is a balanced probability (' + A.caseSilverChance + ')');
{
  // Contents tables: bronze 1-3, silver 2-3, gold = FIELD KIT + two distinct non-held weapons.
  seedRng(4242);
  const g = freshGame();
  g.player.weapon = 'red';
  let bOk = true, sOk = true, goldOk = true, uniqOk = true;
  for (let i = 0; i < 24; i++) {
    const b = A.caseContents('bronze'), s = A.caseContents('silver'), gold = A.caseContents('gold');
    if (b.length < 1 || b.length > 3) bOk = false;
    if (s.length < 2 || s.length > 3) sOk = false;
    if (gold.length !== 3 || gold[0] !== 'both') goldOk = false;
    if (gold[1] === gold[2] || gold[1] === 'red' || gold[2] === 'red') goldOk = false;
    if (new Set(b).size !== b.length || new Set(s).size !== s.length) uniqOk = false;
  }
  ok(bOk, 'bronze offers 1-3 items');
  ok(sOk, 'silver offers 2-3 items');
  ok(goldOk, 'gold offers FIELD KIT + 2 distinct weapons, never the held gun');
  ok(uniqOk, 'case offers never repeat an item');
  ok(!!A.casePalette('gold').glow && !!A.casePalette('silver').glow && !!A.casePalette('bronze').glow, 'three tier materials defined');
}
{
  // Flyby lifecycle: drone enters, locks over Aurel, releases a case that lands and auto-opens take-one.
  seedRng(77);
  const g = freshGame();
  const p = g.player;
  p.x = 400; A.camera = 200;
  A.spawnReward('gold');
  ok(g.floor.drones.length === 1 && g.floor.cases.length === 0, 'drone spawns carrying the case (no case on floor yet)');
  const d0 = g.floor.drones[0];
  ok((d0.side === -1 || d0.side === 1) && Math.abs(d0.x - d0.targetX) > 40, 'drone enters from a side, flying toward the lock point');
  let landed = false, opened = false;
  for (let i = 0; i < 600; i++) {
    A.visualTime += 1 / 60; A.update(1 / 60, PAD);
    if (g.floor.cases.some(c => c.state === 'landed' || c.state === 'offer')) landed = true;
    if (A.mode === 'slot') { opened = true; break; }
  }
  ok(landed, 'case lands on the floor');
  ok(opened, 'case auto-opens the take-one panel');
  const c = g.floor.slot;
  ok(c && c.case === true && c.tier === 'gold', 'the offer is a gold case');
  ok(c.reels.length === 3 && c.reels[0] === 'both', 'gold case contents reach the panel');
  ok(Math.abs(c.x - (p.x + p.w / 2)) < 60, 'case dropped at Aurel horizontal center (dx ' + Math.round(c.x - (p.x + p.w / 2)) + ')');
  ok(g.floor.drones.length === 0, 'drone exits after the release');
  // Take ONE: the FIELD KIT applies +2 HP and +1 PWR, then the case departs.
  p.hp = 5; p.maxHp = 10; p.power = 3;
  A.pickSlot('both');
  ok(A.mode === 'playing', 'picking closes the panel');
  ok(g.floor.orbs.length === 1, 'take-one sends a single reward orb');
  for (let i = 0; i < 90; i++) { A.visualTime += 1 / 60; A.update(1 / 60, PAD); }
  ok(p.hp === 7, 'FIELD KIT grants +2 HP (got ' + p.hp + ')');
  ok(p.power === 4, 'FIELD KIT grants +1 PWR (got ' + p.power + ')');
  ok(g.floor.cases.length === 0, 'case departs after the pick');
}
{
  // Weapon equip + discard paths from a case offer.
  seedRng(31);
  const g = freshGame();
  const p = g.player; p.weapon = 'red';
  A.spawnReward('silver');
  for (let i = 0; i < 600 && A.mode !== 'slot'; i++) { A.visualTime += 1 / 60; A.update(1 / 60, PAD); }
  const wk = g.floor.slot.reels.find(k => !['hp', 'pwr', 'both'].includes(k));
  ok(!!wk, 'silver case offers a weapon');
  A.pickSlot(wk);
  for (let i = 0; i < 90; i++) { A.visualTime += 1 / 60; A.update(1 / 60, PAD); }
  ok(p.weapon === wk, 'case weapon equip path works (' + wk + ')');
  // Discard leaves the loadout untouched.
  seedRng(5);
  const g2 = freshGame();
  g2.player.weapon = 'red';
  A.spawnReward('bronze');
  for (let i = 0; i < 600 && A.mode !== 'slot'; i++) { A.visualTime += 1 / 60; A.update(1 / 60, PAD); }
  A.discardSlot();
  ok(A.mode === 'playing', 'discard closes the panel');
  for (let i = 0; i < 90; i++) { A.visualTime += 1 / 60; A.update(1 / 60, PAD); }
  ok(g2.player.weapon === 'red' && g2.floor.cases.length === 0, 'discard keeps the current gun and clears the case');
}
{
  // Room guarantees: Room 3 silver, Room 5 gold.
  for (const [room, tier] of [[2, 'silver'], [4, 'gold']]) {
    seedRng(900 + room);
    const g = freshGame();
    const f = g.floor;
    // f.active derives from player x each frame, so stand inside the target room (ROOM_W = 1280).
    g.player.x = room * 1280 + 200;
    A.camera = g.player.x - 200;
    f.rooms[room].cleared = false; f.rooms[room].lit = 1; f.rooms[room].litT = 1;
    g.enemies.length = 0;
    let saw = false;
    for (let i = 0; i < 240; i++) {
      A.visualTime += 1 / 60; A.update(1 / 60, PAD);
      if (f.drones.some(d => d.tier === tier) || f.cases.some(c => c.tier === tier)) { saw = true; break; }
    }
    ok(saw, `Room ${room + 1} guarantees a ${tier} case`);
  }
}

// ---------- Build 67: Index (enemies + weapons with stats, secret gating) ----------
section('Index (Build 67)');
ok(A.indexEnemyKeys().length >= 20, 'index lists the active roster (' + A.indexEnemyKeys().length + ')');
ok(!A.indexEnemyKeys().some(k => A.SPECIES[k].retired), 'retired species excluded from the index');
ok(A.indexWeaponKeys().includes('red') && A.indexWeaponKeys().includes('void'), 'index lists ready weapons incl. secrets');
ok(A.enemyStats('sentryBoss').secret === true && A.enemyStats('nullCantor').secret === true, 'dev-only bosses flagged secret');
ok(A.enemyStats('robot').secret === false, 'normal enemy not secret');
ok(A.weaponStats('rainbow').secret === true && A.weaponStats('void').secret === true, 'secret guns flagged');
ok(A.weaponStats('red').secret === false, 'red laser not secret');
ok(A.weaponStats('spark').dmg === 1.05 && A.weaponStats('spark').range === 0.6, 'weapon stats grounded in the gun table');
ok(A.enemyStats('robot').hp === A.SPECIES.robot.hp && A.enemyStats('robot').tier === 1, 'enemy stats read the species table');
ok(typeof A.speciesIcon('robot') === 'string' && A.speciesIcon('robot').length > 0, 'species thumbnail bakes to a data URL');
ok(typeof A.guideIcon('move') === 'string' && A.guideIcon('move').length > 0, 'How to Play guide icon bakes');

console.log(`\n${checks - failures}/${checks} checks passed` + (failures ? ` — ${failures} FAILED` : ' — ALL GREEN'));
process.exit(failures ? 1 : 0);
