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
  AudioContext: env.window.AudioContext, webkitAudioContext: undefined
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
  // every public method must still be a function after init (catches name collisions
  // like the sequencer counter that used to overwrite Snd.step)
  vm.runInContext(`
    const expect = {
      Snd: ['init','resume','update','tone','noise','step','click','bell','ding','buzz','thud','splash','fizz','crinkle','cash','chime','angry','coin','burn','dayEnd','setMusic','setSfx'],
      UI: ['init','applySettings','saveSettings','openMenu','closeMenu','update','drawTickets','setPrompt','title','pause','settings','help','result','act'],
      Boot: ['init','update','draw','primary','flipAll','topping','binIt','pause','toTitle','collide','camera','findTarget','promptFor','beginShift','bestCustomer','goFull'],
      Game: ['start','startDay','load','save','mul','action','serve','update','endShift','toast','hint','makeCustomer']
    };
    for (const objName in expect) {
      const o = eval(objName);
      for (const f of expect[objName]) if (typeof o[f] !== 'function') throw new Error(objName + '.' + f + ' is not a function');
    }
  `, ctx);
  // walking: audio init must not clobber Snd.step(), and movement must not throw
  vm.runInContext(`
    Snd.init(); Snd.resume();
    if (typeof Snd.step !== 'function') throw new Error('Snd.step was overwritten by the sequencer counter');
    Boot.mode = 'play';
    Boot.pos = [0, 1.62, 1.35];
    Boot.keys = { w: 1 };
  `, ctx);
  const z0 = vm.runInContext('Boot.pos[2]', ctx);
  for (let i = 0; i < 90; i++) stepFrame();
  const z1 = vm.runInContext('Boot.pos[2]', ctx);
  if (Math.abs(z1 - z0) < 0.05) throw new Error('player did not move: z ' + z0 + ' -> ' + z1);
  vm.runInContext(`Boot.keys = { w:0, a:1, d:1, s:1 }; Snd.update(0.05, {paused:false, menu:false, tension:false});`, ctx);
  for (let i = 0; i < 30; i++) stepFrame();
  vm.runInContext('Boot.keys = {};', ctx);
  console.log('walk ok: z', z0.toFixed(2), '->', z1.toFixed(2));
  // settings toggles reach the renderer
  vm.runInContext(`
    UI.screen = 'pause';
    const b0 = Boot.R.bumpMul;
    UI.act('bump');
    if (Boot.R.bumpMul === b0) throw new Error('surface-relief toggle did not reach the renderer');
    UI.act('bump');
    if (Boot.R.bumpMul !== b0) throw new Error('surface-relief toggle did not restore');
    UI.act('quality');
    UI.act('quality');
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
