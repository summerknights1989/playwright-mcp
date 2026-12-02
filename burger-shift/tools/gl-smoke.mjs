#!/usr/bin/env node
/* runs the real shipped script against a validating fake DOM/WebGL2, drives the game,
   and reports GL call stats + any JS exception. Not a pixel test. */
import fs from 'node:fs';
import vm from 'node:vm';
import { makeEnv } from './fakes.mjs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
const env = makeEnv();
const ctx = vm.createContext({
  Math, console, JSON, Date, Object, Array, String, Number, Boolean, Float32Array, Uint32Array, Uint16Array, Uint8Array, Int32Array, isNaN,
  document: env.document, window: env.window, navigator: env.window.navigator, performance: env.window.performance,
  requestAnimationFrame: env.window.requestAnimationFrame, addEventListener: env.window.addEventListener,
  localStorage: env.window.localStorage, setTimeout, clearTimeout, devicePixelRatio: 2, innerWidth: 1280, innerHeight: 720,
  AudioContext: undefined, webkitAudioContext: undefined
});
ctx.globalThis = ctx;
let err = null;
try {
  vm.runInContext(js, ctx, { filename: 'game.js' });
  vm.runInContext('Boot.init()', ctx);
  const Boot = vm.runInContext('Boot', ctx);
  const Game = vm.runInContext('Game', ctx);
  // start a shift and drive real frames
  vm.runInContext('Game.start(false); Boot.beginShift();', ctx);
  const S = Game.S;
  S.spawnLeft = 3; S.spawnTimer = 0;
  const stepFrame = () => vm.runInContext('Boot.update(1/60); Boot.draw(Boot.time);', ctx);
  for (let i = 0; i < 120; i++) stepFrame();
  const queue = S.customers.filter(c => c.phase === 'queue');
  console.log('customers spawned:', S.customers.length, 'queue:', queue.length);
  // drive every station + item path with real draw calls
  vm.runInContext(`
    Game.S.held = null;
    Game.action({type:'grill'});
    Game.action({type:'grill'});
    Game.flip();
    Game.action({type:'grill'});
    Game.action({type:'buns'});
    Game.action({type:'board'});
    Game.S.held = {k:'patty', d: .95, side0:.95, side1:.95};
    Game.action({type:'board'});
    Game.action({type:'board'});
    Game.S.held = {k:'fries', q: 1};
    Game.S.held = {k:'cup', fill: .9};
    Game.S.board = {patties:[.95], cheese:1, lettuce:1, tomato:1, wrapped:0};
    Game.action({type:'soda'});
    Game.action({type:'soda'});
    for (let i=0;i<40;i++){ Boot.update(1/60); Boot.draw(Boot.time); }
    Game.action({type:'serve'});
    for (let i=0;i<40;i++){ Boot.update(1/60); Boot.draw(Boot.time); }
  `, ctx);
  // menus
  vm.runInContext(`
    Boot.pause(true); UI.settings(); UI.help(); UI.title();
    Boot.mode='paused'; UI.act('settings'); UI.act('back');
  `, ctx);
  for (let i = 0; i < 10; i++) stepFrame();
  const st = env.gl.__stats;
  console.log('draw calls:', st.draws, 'uniform sets:', st.uniforms, 'programs:', st.programs, 'textures:', st.textures);
  if (st.draws < 500) throw new Error('suspiciously few draw calls');
  console.log('window.__probe', vm.runInContext('Boot.R.worldTris', ctx), 'world triangles');
} catch (e) {
  err = e;
  console.error('FAILED:', e && e.stack || e);
}
if (err) process.exit(1);
console.log('GL SMOKE OK');
