#!/usr/bin/env node
/* headless logic smoke test: cooking, assembly, serving, patience, upgrades.
   Loads the same sources the game ships (no GL/DOM). */
import fs from 'node:fs';
import vm from 'node:vm';

const stubs = {
  Math, console, Float32Array, Array, Object, JSON, String, Number, Date,
  localStorage: { getItem: () => null, setItem: () => { } },
  Snd: new Proxy({}, { get: () => () => { } }),
  UI: { result() { }, setPrompt() { }, update() { } },
  Vfx: { steam() { }, smoke() { }, oil() { }, splash() { }, cash() { }, bubble() { }, dust() { }, update() { } },
  performance: { now: () => 0 }, document: { addEventListener() { } }, addEventListener() { }
};
const ctx = vm.createContext(stubs);
for (const f of ['10_core.js', '15_mats.js', '20_world.js', '50_game.js']) {
  vm.runInContext(fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'), ctx, { filename: f });
}
const Game = vm.runInContext('Game', ctx);
const MATS = vm.runInContext('MATS', ctx);
const MAT = vm.runInContext('MAT', ctx);
const BURGERS = vm.runInContext('BURGERS', ctx);

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; console.log('  ok  ', msg); } else { fail++; console.log('  FAIL', msg); } };
const step = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) Game.update(dt); };
const station = t => ({ type: t });
const act = t => Game.action(station(t));

console.log('\n— world integrity —');
{
  const w = vm.runInContext('buildWorld()', ctx);
  const used = new Set(Object.keys(w.B.batches).map(Number));
  let tris = 0;
  for (const k in w.B.batches) tris += w.B.batches[k].i.length / 3;
  ok(used.size > 10, `world baked ${used.size} material batches, ${tris} triangles`);
  ok(tris > 8000 && tris < 90000, 'triangle count inside a sane budget');
  ok(w.stations.length === 8, 'eight stations exposed');
  ok(w.stations.every(s => Number.isFinite(s.x) && Number.isFinite(s.z) && s.r > 0), 'station coords finite');
  // every batch material exists
  ok([...used].every(i => MATS[i]), 'every batch maps to a real material');
}

console.log('\n— materials referenced by world/source exist —');
{
  const src = fs.readFileSync(new URL('../src/20_world.js', import.meta.url), 'utf8')
    + fs.readFileSync(new URL('../src/70_boot.js', import.meta.url), 'utf8');
  const refs = new Set([...src.matchAll(/\b(?:W|MAT)\.([a-zA-Z0-9_]+)/g)].map(m => m[1]));
  const missing = [...refs].filter(r => !(r in MAT));
  ok(missing.length === 0, 'all MAT.* references defined' + (missing.length ? ' — missing: ' + missing.join(',') : ''));
}

console.log('\n— shift: cook, build, serve —');
{
  Game.start(false);
  const S = Game.S;
  ok(S.dayIdx === 0 && S.money === 0 && S.rep === 5, 'new shift starts at day 1, $0, 5 rep');
  S.spawnLeft = 0;
  S.customers = [];
  const c = Game.makeCustomer();
  c.order = [{ k: 'burger', kind: 'classic', need: BURGERS.classic.need, name: 'Classic', price: 6 }];
  c.delivered = [];
  c.x = 0.5; c.z = 4.05; c.phase = 'queue';
  S.customers.push(c);

  // grill a patty: side down cooks, flip, other side
  act('grill');
  ok(S.grill[0] && S.grill[0].side1 === 0, 'raw patty laid on the grill');
  step(60 * 9);
  ok(S.grill[0].side1 > .95, 'down side reaches perfect in ~9s');
  Game.flip();
  step(60 * 9);
  const p = S.grill[0];
  ok(p.side0 > .9 && p.side1 > .9, 'flipped side also cooks (both sides >0.9)');
  act('grill');
  ok(S.held && S.held.k === 'patty', 'patty picked up');
  const held = S.held.d;
  ok(held > .9 && held < 1.25, `patty quality lands in the perfect band (${held.toFixed(2)})`);

  act('buns'); ok(S.held.k === 'patty', 'bun grab refused while hands are full');
  S.held = null;
  act('buns'); ok(S.held.k === 'bun', 'bun grabbed');
  act('board'); ok(S.board && S.board.patties.length === 0, 'bun placed on board');
  S.held = { k: 'patty', d: held, side0: held, side1: held };
  act('board'); ok(S.board.patties.length === 1, 'patty stacked on the bun');
  Game.topping('lettuce'); ok(S.board.lettuce === 1, 'lettuce added');
  act('board');
  ok(S.held && S.held.k === 'burger', 'burger wrapped');
  ok(S.held.need.patties === 1 && S.held.need.lettuce === 1 && S.held.need.cheese === 0, 'recipe matched Classic');
  const before = S.money;
  act('serve');
  ok(S.held === null, 'burger handed over');
  ok(c.delivered[0] && c.delivered[0].q > .9, 'quality scored high');
  ok(S.money > before, `payment collected (+$${(S.money - before).toFixed(2)})`);
  ok(c.phase === 'eat', 'finished customer leaves to eat');
}

console.log('\n— wrong item is rejected —');
{
  const S = Game.S;
  S.spawnLeft = 1; S.screen = 'play';
  S.customers = [];
  const c = Game.makeCustomer();
  c.order = [{ k: 'fries', name: 'Fries', price: 3 }];
  c.delivered = []; c.x = .5; c.z = 4.05; c.phase = 'queue'; c.patience = 60;
  S.customers.push(c);
  S.held = { k: 'cup', fill: 1 };
  const p0 = c.patience;
  act('serve');
  ok(S.held && S.held.k === 'cup', 'wrong item stays in hand');
  ok(c.patience < p0, 'patience penalised');
}

console.log('\n— fryer & soda —');
{
  const S = Game.S;
  S.spawnLeft = 1; S.customers = [];
  S.held = null;
  act('fryer');
  ok(S.fryer.state === 'frying', 'basket dropped');
  step(60 * 8);
  act('fryer');
  ok(S.fryer.state === 'ready', 'basket pulled');
  act('fryer');
  ok(S.held && S.held.k === 'fries' && S.held.q > .7, `fries bagged, quality ${S.held.q.toFixed(2)}`);
  S.held = null;
  act('soda');
  ok(S.held && S.held.k === 'cup', 'cup taken');
  act('soda');
  ok(S.soda.filling, 'pouring');
  step(60 * 2);
  act('soda');
  ok(S.held.fill > .85 && S.held.fill <= 1.1, `fill stops in the good band (${S.held.fill.toFixed(2)})`);
}

console.log('\n— burning & patience failure —');
{
  const S = Game.S;
  S.spawnLeft = 1; S.customers = []; S.screen = 'play'; S.held = null; S.grill = [null, null, null, null];
  act('grill');
  step(60 * 16);
  ok(S.grill[0].side1 > 1.4, 'left too long = burnt');
  const c = Game.makeCustomer();
  c.order = [{ k: 'fries', name: 'Fries', price: 3 }];
  c.delivered = []; c.x = .5; c.z = 4.05; c.phase = 'queue'; c.patience = .3;
  S.screen = 'play';
  S.customers.push(c);
  const rep0 = S.rep;
  step(60);
  ok(S.rep === rep0 - 1, 'walking out costs one reputation point');
}

console.log('\n— customer lifecycle —');
{
  Game.start(false);
  const S = Game.S;
  S.customers = []; S.spawnLeft = 2; S.spawnTimer = 0;
  step(2);
  ok(S.customers.length === 1, 'a customer spawns when the queue is empty');
  let guard = 0;
  while (S.customers[0] && S.customers[0].phase !== 'queue' && guard++ < 1200) step(1);
  ok(S.customers[0] && S.customers[0].phase === 'queue', 'walker joins the queue');
  ok(Math.abs(S.customers[0].x - 0.5) < .3, 'queues at the first counter spot');
  const c = S.customers[0];
  c.order = [{ k: 'fries', name: 'Fries', price: 3 }]; c.delivered = [];
  S.held = { k: 'fries', q: 1 };
  act('serve');
  ok(c.phase === 'eat' && c.seat, 'served customer goes to a seat');
  guard = 0;
  while (S.customers.includes(c) && guard++ < 4000) step(1);
  ok(!S.customers.includes(c), 'customer leaves and is removed');
}

console.log('\n— shift completion —');
{
  Game.start(false);
  const S = Game.S;
  S.spawnLeft = 0; S.customers = [];
  let finished = false;
  try { Game.update(1 / 60); } catch (e) { }
  ok(S.screen === 'result', 'shift ends when the queue is empty');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
