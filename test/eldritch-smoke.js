// Mocked-execution smoke test for the Build 51 eldritch mob overhaul.
// Extracts the game's drawing helpers + the ELDRITCH module from Aurel-CRITICAL-2.html and
// executes every new draw function and every MOVES hook against a mock canvas.
// This proves the code runs; it cannot prove how it looks on screen.
'use strict';
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'Aurel-CRITICAL-2.html'), 'utf8');
const js = html.slice(html.indexOf('<script>') + 8, html.indexOf('</script>', html.indexOf('<script>')));

// --- balanced-brace extraction of named declarations -------------------------------
function extractFunction(name) {
  const sig = js.indexOf(`function ${name}(`);
  if (sig < 0) throw new Error(`function ${name} not found`);
  // skip the parameter list first so default values like `c = {}` don't fool the scan
  let depth = 0, i = -1;
  for (let j = js.indexOf('(', sig); j < js.length; j++) {
    if (js[j] === '(') depth++;
    else if (js[j] === ')') { depth--; if (depth === 0) { i = js.indexOf('{', j); break; } }
  }
  if (i < 0) throw new Error(`no body for ${name}`);
  depth = 0;
  for (let j = i; j < js.length; j++) {
    const ch = js[j];
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) return js.slice(sig, j + 1); }
  }
  throw new Error(`unbalanced braces for ${name}`);
}
function extractConst(name) {
  const sig = js.indexOf(`const ${name} = `);
  if (sig < 0) throw new Error(`const ${name} not found`);
  let i = js.indexOf('{', sig);
  if (i < 0) throw new Error(`const ${name} is not an object literal`);
  let depth = 0;
  // note: values are object literals; strings inside contain no braces
  for (let j = i; j < js.length; j++) {
    const ch = js[j];
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) return js.slice(sig, j + 2); }
  }
  throw new Error(`unbalanced braces for const ${name}`);
}

const HELPER_FNS = ['clamp', 'rect', 'pixelLine', 'pixelCircle', 'fillPoly', 'fillPolyOn', 'pixelEllipse',
  'tarBody', 'slimeEyeAt', 'artFrame', 'drawAimFan', 'drawLobArc', 'drawLobTarget', 'drawMachineChargeLane',
  'robotAim', 'sentryAim', 'bossAim', 'lobAt', 'tarFanLobs', 'tarCrossLobs', 'bossRainPlan',
  'lightSprite', 'burst', 'enemyArtPose', 'robotEar'];
const helperSrc = HELPER_FNS.filter(n => js.includes(`function ${n}(`)).map(extractFunction).join('\n');

const moduleStart = js.indexOf('// ==================== BUILD 51 — ELDRITCH ROSTER OVERHAUL');
const moduleEnd = js.indexOf('// ==================== END BUILD 51 MODULE PART B2 ====================');
if (moduleStart < 0 || moduleEnd < 0) throw new Error('module markers not found');
const moduleSrc = js.slice(moduleStart, moduleEnd);

// --- mock canvas ------------------------------------------------------------------
const calls = { count: 0 };
function mockCtx() {
  const noop = () => { calls.count++; };
  return new Proxy({}, {
    get(t, prop) {
      if (prop === 'canvas') return { width: 480, height: 270 };
      if (prop === 'fillStyle' || prop === 'strokeStyle' || prop === 'globalAlpha' ||
        prop === 'globalCompositeOperation' || prop === 'imageSmoothingEnabled' || prop === 'lineWidth') return t[prop];
      if (prop === 'createRadialGradient') return () => ({ addColorStop: noop });
      return t[prop] || noop;
    },
    set(t, prop, v) { t[prop] = v; return true; }
  });
}

// --- globals the extracted code expects -------------------------------------------
const sandboxSrc = `
  'use strict';
  var g = __mockCtx();
  var tintColor = null, tintK = 0;
  var lookColors = null;
  var colorCache = new Map(), tintCache = new Map(), lightSprites = new Map();
  var visualTime = 12.34;
  var camera = 0;
  var scene = { width: 480, height: 270 };
  var FLOOR = 236, CEIL_Y = 37, SHOT_TOP = 30, ROOM_W = 1280;
  function hexA(hex, a) { return hex; }
  function lookColor(c) { return c; }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function actorH(e) { return e.species ? SPECIES[e.species].h : e.tier === 1 ? 30 : 16; }
  function robotShot() {}
  function spitTar() {}
  var MOBS_CLASSIC = false;
  const TIER1_HP = 120, TIER2_HP = 180, TIER3_HP = 240, TIER4_WARDEN_HP = 360, TIER4_HUNTER_HP = 300;
  var document = { createElement: () => ({ getContext: () => __mockCtx(), width: 0, height: 0 }) };
  var Sound = { sfx() {}, setMuted() {} };
  var game = __makeGame();
  var dev = { on: false, oneHit: false };
  ${extractConst('PAL')}
  ${extractConst('SPECIES')}
  ${extractConst('ELD_PAL') !== '' ? '' : ''}
  ${helperSrc}
  ${moduleSrc}
  module.exports = { ELD, MOVES, eldShot, eldRing, eldFan, eldRainShots, eldLob, drawEldritchBullet, drawEldritchScenery, enemyArtPose, SPECIES, game, setGame(gg) { game = gg; __rebindGame(gg); }, setVisualTime(v) { visualTime = v; } };
`;

// The module closes over `game`; re-declare via accessor so swaps propagate is overkill —
// instead we mutate the same game object.
function makeGame() {
  const player = { x: 200, y: 180, w: 16, h: 30, vx: 0, vy: 0, grounded: true, dir: 1, dash: false, arc: null, charge: 0 };
  return {
    player,
    enemies: [],
    bullets: [],
    particles: [],
    floor: { active: 0, corpses: [], puddles: [], attackCooldown: 0, alertCd: 0, rooms: [{ gate: { x: 640, w: 12, open: true, openT: 1 } }] },
    worldWidth: 3840,
    shake: 0,
    defeated: 0
  };
}

const vm = require('vm');
const mock = mockCtx();
const gameObj = makeGame();
const ctxObj = {
  module: { exports: {} },
  __mockCtx: () => mock,
  __makeGame: () => gameObj,
  __rebindGame: () => {},
  console, Math, Map, Set, Object, Array, Number, String, Boolean, JSON, Infinity, NaN,
  parseInt, parseFloat, isFinite, isNaN, RegExp, Date, Proxy, Reflect, Symbol
};
vm.createContext(ctxObj);
vm.runInContext(sandboxSrc, ctxObj, { filename: 'eldritch-bundle.js' });
const mod = ctxObj.module.exports;

// --- test fixtures ----------------------------------------------------------------
function makeEnemy(speciesKey, over = {}) {
  const sp = mod.SPECIES[speciesKey];
  return {
    species: speciesKey, kind: sp.kind, tier: sp.tier, x: 300, y: 200 - sp.h, dir: 1,
    hp: sp.hp, maxHp: sp.hp, lo: 40, hi: 1200, room: 0, diff: .5, speed: 18,
    grounded: true, surface: null, awareness: 2, calmT: 1, noticeT: 0,
    intent: null, windup: 0, windupMax: 1, aimLock: null, lob: null, lobs: null,
    attackTimer: 0, A: { difficulty: .5, interval: 2, windShot: .6, windCharge: .8, shotSpeed: 92, move: 1, sight: 260, reach: 200, spacing: 1, attackers: 2 },
    flingTime: 0, volley: 0, volleyT: 0, squash: 0, openT: 0, recover: 0, deathK: 0,
    phaseT: 4, phase: 0, e: null, ...over
  };
}
function pose(e) {
  return mod.enemyArtPose(e, 0);
}

// --- 1. every draw renders every intent state -------------------------------------
const INTENTS = {
  rivet: [null, 'shot', 'burst', 'needles', 'charge'],
  morrow: [null, 'ichor', 'spores', 'pounce', 'spike', 'spit'],
  kestrel: [null, 'volley', 'sweep'],
  choir: [null, 'drip', 'hymn', 'drop'],
  grief: [null, 'sporefan', 'weep', 'charge', 'shot'],
  suture: [null, 'needles', 'cross', 'volley'],
  brood: [null, 'ichor', 'ring', 'pounce', 'spike'],
  lockjaw: [null, 'shot', 'wave', 'charge'],
  fever: [null, 'ichor', 'ring', 'pounce', 'spike'],
  regent: [null, 'shot', 'wave', 'rain', 'charge'],
  sovereign: [null, 'ichor', 'ring', 'pounce', 'spike'],
  marshal: [null, 'shot', 'ring', 'spiral', 'charge', 'slam'],
  mother: [null, 'rain', 'song', 'pounce'],
  chiasm: [null, 'cross', 'ring', 'wrong', 'rain', 'pull', 'charge'],
  cantor: [null, 'ring', 'hymn']
};
let drawOk = 0;
for (const [design, draw] of Object.entries(mod.ELD.draw)) {
  const speciesKey = Object.keys(mod.SPECIES).find(k => mod.SPECIES[k].design === design);
  if (!speciesKey) throw new Error(`no species for design ${design}`);
  for (const intent of INTENTS[design] || [null]) {
    for (const state of [{}, { hanging: true, grounded: false }, { grounded: false }, { chargeTime: .2 }, { volley: 2, aimLock: { dir: 1, mx: 300, my: 180, ux: 1, uy: 0 } }]) {
      const e = makeEnemy(speciesKey, { intent, windup: .3, windupMax: 1, ...state });
      if (intent) e.aimLock = e.aimLock || { dir: 1, mx: 300, my: 180, ux: 1, uy: -.1 };
      if ((intent === 'ichor' || intent === 'spit' || intent === 'weep') && !e.lob) e.lob = { vx: 80, vy: -120, g: 420, tf: 1 };
      if (intent === 'rain') e.rainPlan = { safeX: 300, lanes: [{ x: 360 }, { x: 420 }] };
      draw(e, 0, pose(e));
      drawOk++;
    }
  }
}

// --- 2. bullet renderer for every archetype --------------------------------------
const bullets = [
  { family: 'bone', orb: true, w: 10, h: 10, dirX: 1, dirY: 0, age: .4 },
  { family: 'ichor', orb: true, w: 9, h: 9, dirX: 1, dirY: 0, age: .4 },
  { family: 'void', orb: true, w: 9, h: 9, dirX: 1, dirY: 0, age: .4 },
  { family: 'ichor', spore: true, w: 8, h: 8, dirX: 1, dirY: -.3, age: .4, phase0: 1 },
  { family: 'bone', needle: true, w: 9, h: 5, dirX: 1, dirY: 0, age: .4 },
  { family: 'void', needle: true, w: 8, h: 5, dirX: 1, dirY: .2, age: .4 },
  { family: 'ichor', tar: true, w: 8, h: 8, dirX: 1, dirY: 1, age: .4, phase0: 2 },
  { family: 'bone', wave: true, w: 14, h: 10, waveY: 236, dirX: 1, dirY: 0, age: .4, vx: 100 },
  { family: 'bone', w: 12, h: 8, dirX: 1, dirY: 0, age: .4 }
];
for (const spec of bullets) {
  const b = { x: 100, y: 100, vx: 60, vy: 0, life: 2, age: 0, kind: 'enemy', smoke: 0, ...spec };
  mod.drawEldritchBullet(b, 0);
}

// --- 3. scenery for each family --------------------------------------------------
for (const speciesKey of Object.keys(mod.SPECIES)) {
  for (const state of [{ hanging: true, grounded: false }, {}]) {
    const e = makeEnemy(speciesKey, state);
    mod.drawEldritchScenery(pose(e), 0);
  }
}

// --- 4. MOVES: choose + fire + tick ----------------------------------------------
const CTX = {
  walker: { distance: 120, levelGap: 8, A: makeEnemy('robot').A },
  walkerHigh: { distance: 120, levelGap: 60, A: makeEnemy('robot').A },
  slime: { distance: 120, gap: 30, A: makeEnemy('slime').A, touching: false, close: false },
  slimeClose: { distance: 60, gap: 20, A: makeEnemy('slime').A, touching: true, close: true },
  sentry: { distance: 120, A: makeEnemy('sentry').A },
  ceiling: { distance: 60, A: makeEnemy('ceiling').A, drop: false },
  ceilingDrop: { distance: 10, A: makeEnemy('ceiling').A, drop: true }
};
let moveOk = 0;
for (const [design, mv] of Object.entries(mod.MOVES)) {
  const speciesKey = Object.keys(mod.SPECIES).find(k => mod.SPECIES[k].design === design);
  const sp = mod.SPECIES[speciesKey];
  const ctxs = sp.kind === 'walker' ? [CTX.walker, CTX.walkerHigh] : sp.kind === 'slime' ? [CTX.slime, CTX.slimeClose]
    : sp.kind === 'sentry' ? [CTX.sentry] : sp.kind === 'ceiling' ? [CTX.ceiling, CTX.ceilingDrop] : [CTX.walker];
  if (mv.choose) {
    for (const ctx of ctxs) {
      const e = makeEnemy(speciesKey);
      const pick = mv.choose(e, mod.game.player, ctx);
      if (pick !== null && pick !== undefined) {
        if (typeof pick.intent !== 'string') throw new Error(`${design}.choose returned no intent`);
        if (!(pick.windup > 0)) throw new Error(`${design}.choose windup ${pick.windup}`);
      }
      moveOk++;
    }
  }
  // fire: run each plausible intent
  for (const intent of (INTENTS[design] || []).filter(i => i && i !== 'pounce' && i !== 'spike' && i !== 'drop')) {
    const e = makeEnemy(speciesKey, { intent, windup: 0, windupMax: 1 });
    e.aimLock = { dir: 1, mx: 300, my: 180, ux: 1, uy: 0 };
    e.lob = { vx: 80, vy: -120, g: 420, tf: 1 };
    // dual-shaped entries: tarCrossLobs format {sx, sy, lob} and tarFanLobs format {vx, vy, g, tf}
    e.lobs = [
      { sx: 260, sy: 180, lob: { vx: 80, vy: -120, g: 420, tf: 1 }, vx: 80, vy: -120, g: 420, tf: 1 },
      { sx: 340, sy: 180, lob: { vx: -80, vy: -120, g: 420, tf: 1 }, vx: 60, vy: -140, g: 420, tf: 1 }
    ];
    e.rainPlan = { safeX: 300, lanes: [{ x: 360 }] };
    const handled = mv.fire ? mv.fire(e, mod.game.player, 120) : mv.fireBoss(e, mod.game.player, 120);
    if (handled && e.intent !== null && e.intent !== 'burst' && e.intent !== 'volley' && e.intent !== undefined) {
      // hooks must clear intent or park it in a volley state
      if (!e.volley) throw new Error(`${design}.fire left intent '${e.intent}' without a volley`);
    }
    moveOk++;
    // bullets produced must be finite
    for (const b of mod.game.bullets) {
      if (!isFinite(b.vx) || !isFinite(b.vy) || !isFinite(b.x) || !isFinite(b.y))
        throw new Error(`${design}.fire produced non-finite bullet ${JSON.stringify(b)}`);
    }
    mod.game.bullets.length = 0;
    // tick for bosses
    if (mv.tick) {
      for (let i = 0; i < 20; i++) mv.tick(e, mod.game.player, .1, 120);
      moveOk++;
      for (const b of mod.game.bullets) {
        if (!isFinite(b.vx) || !isFinite(b.vy)) throw new Error(`${design}.tick produced non-finite bullet`);
      }
      mod.game.bullets.length = 0;
    }
    // volleyShot
    if (mv.volleyShot) {
      for (let i = 0; i < 3; i++) mv.volleyShot(e, mod.game.player, i, 3);
      moveOk++;
      mod.game.bullets.length = 0;
    }
  }
}

console.log(`OK draws=${drawOk} bullets=${bullets.length} scenery=${Object.keys(mod.SPECIES).length * 2} moves=${moveOk} canvasCalls=${calls.count}`);
console.log('ELDRITCH SMOKE PASS');
