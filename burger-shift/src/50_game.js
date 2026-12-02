/* ===== game: shift simulation, cooking, orders, serving ===== */
const DAYS = [
  { customers: 5, patience: 78, target: 22 },
  { customers: 6, patience: 72, target: 34 },
  { customers: 8, patience: 66, target: 48 },
  { customers: 9, patience: 60, target: 64 },
  { customers: 11, patience: 55, target: 82 },
  { customers: 13, patience: 50, target: 100 }
];
const BURGERS = {
  classic: { name: 'Classic', need: { patties: 1, cheese: 0, lettuce: 1, tomato: 0 }, price: 6 },
  cheese: { name: 'Cheeseburger', need: { patties: 1, cheese: 1, lettuce: 0, tomato: 0 }, price: 7 },
  deluxe: { name: 'Deluxe', need: { patties: 1, cheese: 1, lettuce: 1, tomato: 1 }, price: 9 },
  double: { name: 'Double', need: { patties: 2, cheese: 1, lettuce: 0, tomato: 0 }, price: 10 }
};
const QUEUE_X = [0.5, 1.9, 3.3], QUEUE_Z = 4.05;
const GRILL_RATE = 1 / 8.4, FRY_RATE = 1 / 7.2, FILL_RATE = 0.5;
const COOK_BURN = 1.45;

const Game = {
  S: null,
  newSave() { return { day: 0, money: 0, rep: 5, upgrades: {}, best: 0 }; },
  load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem('burgershift_v1') || 'null'); } catch (e) { }
    return s && typeof s.day === 'number' ? s : this.newSave();
  },
  save() {
    try { localStorage.setItem('burgershift_v1', JSON.stringify(this.saveData)); } catch (e) { }
  },
  start(cont) {
    this.saveData = cont ? this.load() : this.newSave();
    this.startDay(this.saveData.day, cont ? this.saveData.money : 0, cont ? this.saveData.rep : 5, cont ? this.saveData.upgrades : {});
  },
  startDay(dayIdx, money, rep, upgrades) {
    const def = DAYS[Math.min(dayIdx, DAYS.length - 1)];
    this.S = {
      screen: 'play', dayIdx, day: def, money: money || 0, rep: rep == null ? 5 : rep,
      upgrades: upgrades || {},
      elapsed: 0,
      customers: [], spawnLeft: def.customers, spawnTimer: 1.2, nextId: 1,
      grill: [null, null, null, null],
      fryer: { state: 'idle', t: 0 },
      soda: { filling: false },
      board: null,
      held: null,
      stats: { served: 0, failed: 0, earned: 0, items: 0, perfect: 0, burnt: 0 },
      msg: '', msgT: 0,
      hint: '', hintT: 0,
      shake: 0,
      targets: { done: 0, total: def.customers }
    };
    this.S.msg = dayIdx === 0 ? 'Read the tickets on the right — E at the grill starts a patty' : 'Shift ' + (dayIdx + 1) + ' — new day, new rush';
    this.S.msgT = 5;
    this.S.screen = 'play';
    return this.S;
  },
  /** cooking speed factor from upgrades */
  mul() {
    const u = this.S.upgrades;
    return { grill: u.grill ? 1.25 : 1, fryer: u.fryer ? 1.25 : 1, patience: u.lamps ? 1.2 : 1, tip: u.neon ? 1.3 : 1 };
  },
  toast(msg, kind) {
    this.S.msg = msg; this.S.msgT = 2.4;
    if (kind === 'bad') this.S.shake = .5;
  },
  hint(msg) { this.S.hint = msg; this.S.hintT = 1.2; },

  /* ---------- customers ---------- */
  makeCustomer() {
    const pool = ['classic', 'cheese', 'deluxe', 'double'];
    const nItems = Math.random() < .45 ? 1 : Math.random() < .85 ? 2 : 3;
    const order = [];
    for (let i = 0; i < nItems; i++) {
      const r = Math.random();
      if (r < .5) {
        const kind = pick(pool.filter(k => k !== 'double' || this.S.dayIdx >= 1));
        const b = BURGERS[kind];
        order.push({ k: 'burger', kind, need: b.need, name: b.name, price: b.price });
      } else if (r < .78) order.push({ k: 'fries', name: 'Fries', price: 3 });
      else order.push({ k: 'cup', name: 'Soda', price: 2 });
    }
    if (!order.length) order.push({ k: 'fries', name: 'Fries', price: 3 });
    const def = this.S.day;
    const base = def.patience * this.mul().patience;
    return {
      id: this.S.nextId++, order, delivered: [],
      x: -4.45, z: 12.1, tx: -4.45, tz: 12.1, path: [], rot: Math.PI,
      phase: 'walk', patience: base + (order.length - 1) * 22, maxPatience: base + (order.length - 1) * 22,
      walkT: Math.random() * 6, seat: null, eat: 0,
      shirt: pick([[.24, .3, .46], [.5, .18, .2], [.16, .34, .26], [.42, .36, .2], [.3, .26, .38], [.55, .5, .42]]),
      pants: pick([[.12, .13, .16], [.16, .16, .2], [.22, .18, .14]]),
      skin: pick([[.72, .54, .42], [.55, .38, .27], [.86, .68, .55], [.38, .25, .18]]),
      hair: pick([[.08, .06, .05], [.2, .13, .07], [.35, .24, .12], [.02, .02, .02]]),
      build: .9 + Math.random() * .3,
      height: .95 + Math.random() * .12,
      happy: 0, angry: 0
    };
  },
  assignSeat(c) {
    const spots = [[-3.0, 6.2], [-5.6, 6.2], [-3.0, 8.9], [-5.6, 8.9], [3.0, 6.2], [5.6, 6.2], [3.0, 8.9], [5.6, 8.9], [-1.0, 7.4], [1.0, 7.4]];
    const used = this.S.customers.filter(o => o.seat).map(o => o.seat.join(','));
    const free = spots.filter(s => !used.includes(s.join(',')));
    return pick(free.length ? free : spots);
  },
  queueIndex(c) { return this.S.customers.filter(o => o.phase === 'queue').indexOf(c); },
  updateCustomer(c, dt) {
    if (c.phase === 'queue') {
      const i = this.queueIndex(c);
      const tx = QUEUE_X[Math.min(i, 2)] || QUEUE_X[2], tz = QUEUE_Z;
      const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
      if (d > .05) {
        const sp = Math.min(1.15, d * 3);
        c.x += dx / d * sp * dt; c.z += dz / d * sp * dt;
        c.rot = Math.atan2(dx, dz);
        c.walkT += dt * 6;
      } else { c.rot += (Math.PI - c.rot) * Math.min(1, dt * 4); c.walkT += dt * 1.2; }
      if (this.S.screen === 'play') c.patience -= dt;
      if (c.patience <= 0 && c.phase === 'queue') {
        c.phase = 'leave'; c.angry = 1;
        this.S.rep = Math.max(0, this.S.rep - 1);
        this.S.stats.failed++;
        Snd.angry();
        this.toast('Customer walked out! -1 rep', 'bad');
        this.setLeavePath(c);
        if (this.S.rep <= 0) this.endShift('fired');
      }
    } else if (c.phase === 'eat') {
      c.eat -= dt;
      if (c.seat && !c.atSeat) {
        const dx = c.seat[0] - c.x, dz = c.seat[1] - c.z, d = Math.hypot(dx, dz);
        if (d > .1) { c.x += dx / d * dt * .9; c.z += dz / d * dt * .9; c.rot = Math.atan2(dx, dz); c.walkT += dt * 6; }
        else c.atSeat = true;
      } else if (c.eat <= 0) {
        c.phase = 'leave'; this.setLeavePath(c);
      }
    } else if (c.phase === 'leave' || c.phase === 'walk') {
      if (c.path && c.path.length) {
        const [tx, tz] = c.path[0];
        const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
        if (d < .12) c.path.shift();
        else { c.x += dx / d * dt * 1.2; c.z += dz / d * dt * 1.2; c.rot = Math.atan2(dx, dz); c.walkT += dt * 6.4; }
      } else if (c.phase === 'walk') {
        c.phase = 'queue'; c.tapping = false;
      } else if (c.phase === 'leave') {
        c.dead = true;
      }
    }
    c.happy = Math.max(0, c.happy - dt * .6);
    if (c.phase === 'queue' && c.patience / c.maxPatience < .22 && !c.tapping) {
      c.tapping = true; Snd.tone(340, .12, { type: 'square', gain: .04 });
    }
  },
  setLeavePath(c) {
    c.path = [[-4.45, 11.4]];
    c.phase = 'leave';
  },

  /* ---------- interaction ---------- */
  heldText() {
    const h = this.S.held;
    if (!h) return '';
    if (h.k === 'bun') return 'Bun';
    if (h.k === 'patty') return 'Patty · ' + donenessName(h.d);
    if (h.k === 'fries') return 'Fries · ' + friesName(h.q);
    if (h.k === 'cup') return 'Soda · ' + (h.fill < .6 ? 'half full' : h.fill > 1.02 ? 'overflowing' : Math.round(h.fill * 100) + '%');
    if (h.k === 'burger') return (h.name || 'Burger') + ' · ' + donenessName(h.d);
    return '';
  },
  action(st) {
    const S = this.S;
    if (!S || S.screen !== 'play') return;
    if (st.type === 'grill') return this.grillAction();
    if (st.type === 'fryer') return this.fryerAction();
    if (st.type === 'soda') return this.sodaAction();
    if (st.type === 'board') return this.boardAction();
    if (st.type === 'toppings') return this.toast('Use 1 / 2 / 3 for cheese, lettuce, tomato');
    if (st.type === 'buns') {
      if (S.held) return this.toast('Hands full');
      S.held = { k: 'bun' }; Snd.click(); this.hint('Take the bun to the board');
      return;
    }
    if (st.type === 'trash') {
      if (S.held) { S.held = null; Snd.splash(); this.toast('Trashed'); }
      else if (S.board) { S.board = null; Snd.splash(); this.toast('Board cleared'); }
      else this.toast('Nothing to throw away');
      return;
    }
    if (st.type === 'serve') return this.serve();
  },
  grillAction() {
    const S = this.S, H = S.held;
    if (H && H.k === 'patty') {
      const slot = S.grill.indexOf(null);
      if (slot < 0) return this.toast('Grill is full', 'bad');
      S.grill[slot] = { side0: H.side0 == null ? H.d : H.side0, side1: H.side1 == null ? H.d : H.side1, up: 0 };
      S.held = null; Snd.thud(); Snd.sizzleSpike();
      this.hint('Flip with F when the top is brown');
      return;
    }
    if (H) return this.toast('Hands full');
    let best = -1, bestT = -1;
    S.grill.forEach((p, i) => { if (p && (p.up ? p.side0 : p.side1) > bestT) { bestT = p.up ? p.side0 : p.side1; best = i; } });
    if (best >= 0) {
      const p = S.grill[best];
      S.held = { k: 'patty', d: (p.side0 + p.side1) / 2, side0: p.side0, side1: p.side1 };
      S.grill[best] = null; Snd.sizzleSpike();
      return;
    }
    // empty grill: put a raw patty from the tray
    S.grill[0] = { t: 0, side0: 0, side1: 0, up: 0 };
    Snd.thud(); Snd.sizzleSpike();
    this.hint('F flips · E takes it off');
  },
  flip() {
    const S = this.S;
    if (!S || S.screen !== 'play') return;
    let any = false;
    for (const p of S.grill) {
      if (!p) continue;
      any = true;
      const upT = p.up ? p.side0 : p.side1;
      if (upT > .18) { p.up ^= 1; }
    }
    if (!any) return this.toast('Nothing on the grill');
    Snd.sizzleSpike();
    this.toast('Flipped');
    for (let i = 0; i < 5; i++) Vfx.steam(-3.4 + Math.random() * 1.4, 1.32, -3.72, .5);
  },
  fryerAction() {
    const S = this.S, F = S.fryer;
    if (F.state === 'idle') {
      F.state = 'frying'; F.t = 0; Snd.splash(); Snd.fizz(1.0, .1);
      this.hint('Pull with E at golden brown');
      return;
    }
    if (F.state === 'frying') {
      F.state = 'ready'; Snd.sizzleSpike();
      this.toast('Basket up · ' + friesName(F.t));
      return;
    }
    if (F.state === 'ready') {
      if (S.held) return this.toast('Hands full');
      S.held = { k: 'fries', q: F.t };
      F.state = 'idle'; F.t = 0; Snd.crinkle();
      return;
    }
    if (F.state === 'burnt') {
      F.state = 'idle'; F.t = 0; Snd.splash(); this.toast('Burnt batch dumped');
    }
  },
  sodaAction() {
    const S = this.S, h = S.held;
    if (h && h.k === 'cup') {
      S.soda.filling = !S.soda.filling;
      if (S.soda.filling) Snd.fizz(1.4, .12); else Snd.fizz(.4, .06);
      return;
    }
    if (h) return this.toast('Hands full');
    S.held = { k: 'cup', fill: 0, flavor: 'cola' }; Snd.click();
    this.hint('E to pour · E again to stop at 90%');
  },
  boardAction() {
    const S = this.S, H = S.held;
    if (H && H.k === 'bun') {
      if (S.board) return this.toast('Board already has a bun');
      S.board = { patties: [], cheese: 0, lettuce: 0, tomato: 0, wrapped: 0 };
      S.held = null; Snd.click();
      this.hint('Add a patty, toppings (1/2/3), then E to wrap');
      return;
    }
    if (H && H.k === 'patty') {
      if (!S.board) return this.toast('Start with a bun');
      S.board.patties.push(H.d);
      S.held = null; Snd.thud();
      return;
    }
    if (H) return this.toast('Hands full');
    const b = S.board;
    if (!b) return this.toast('Put a bun down first');
    if (!b.patties.length) return this.toast('Needs a patty');
    b.wrapped = 1;
    const need = { patties: b.patties.length, cheese: b.cheese, lettuce: b.lettuce, tomato: b.tomato };
    let match = null;
    for (const k in BURGERS) {
      const n = BURGERS[k].need;
      if (n.patties === need.patties && n.cheese === need.cheese && n.lettuce === need.lettuce && n.tomato === need.tomato) match = BURGERS[k];
    }
    const d = b.patties.reduce((a, c) => a + c, 0) / b.patties.length;
    S.held = { k: 'burger', name: match ? match.name : 'Burger', need, d, price: match ? match.price : 5, custom: !match };
    S.board = null; Snd.crinkle();
  },
  topping(kind) {
    const S = this.S, b = S.board;
    if (!S || S.screen !== 'play') return;
    if (!b) return this.toast('Put a bun on the board first');
    if (b.patties.length === 0) return this.toast('Add a patty first');
    if (b[kind]) { b[kind] = 0; Snd.click(); return; }
    b[kind] = 1; Snd.crinkle();
  },
  serve(cid) {
    const S = this.S, H = S.held;
    if (!H) return this.toast('Nothing to serve');
    if (H.k === 'bun' || H.k === 'patty') return this.toast('That is not ready to serve');
    if (H.k === 'cup' && H.fill < .3) return this.toast('That cup is nearly empty');
    let c = null;
    if (cid != null) c = S.customers.find(o => o.id === cid && o.phase === 'queue');
    if (!c) c = S.customers.filter(o => o.phase === 'queue').sort((a, b) => Math.abs(a.x - 0.9) - Math.abs(b.x - 0.9))[0];
    if (!c) return this.toast('No customer at the counter');
    // find matching undelivered item
    let idx = -1;
    for (let i = 0; i < c.order.length; i++) {
      if (c.delivered[i]) continue;
      const it = c.order[i];
      if (it.k === 'burger' && H.k === 'burger') {
        if (it.need.patties === H.need.patties && it.need.cheese === H.need.cheese && it.need.lettuce === H.need.lettuce && it.need.tomato === H.need.tomato) { idx = i; break; }
      } else if (it.k === 'fries' && H.k === 'fries') { idx = i; break; }
      else if (it.k === 'cup' && H.k === 'cup') { idx = i; break; }
    }
    if (idx < 0) {
      Snd.buzz(); c.patience = Math.max(1, c.patience - 4);
      this.toast('Not what they ordered — check the ticket', 'bad');
      return;
    }
    const it = c.order[idx];
    let q = 1;
    if (H.k === 'burger') q = donenessQ(H.d);
    else if (H.k === 'fries') q = friesQ(H.q);
    else if (H.k === 'cup') q = fillQ(H.fill);
    const pay = Math.round(it.price * (0.62 + 0.42 * q) * 100) / 100;
    const moodBonus = 0.4 + 0.6 * (c.patience / c.maxPatience);
    const tip = Math.round(it.price * 0.45 * q * moodBonus * this.mul().tip * 100) / 100;
    c.delivered[idx] = { q, pay, tip, name: it.name };
    c.happy = 1;
    S.held = null;
    Snd.ding();
    S.stats.items++;
    if (q > .92) S.stats.perfect++;
    if (q < .45) S.stats.burnt++;
    Vfx.cash(c.x, 1.5, c.z);
    const doneCount = c.delivered.filter(Boolean).length;
    if (doneCount >= c.order.length) {
      let total = 0, tips = 0;
      for (const d of c.delivered) { total += d.pay; tips += d.tip; }
      S.money += total + tips;
      S.stats.served++; S.stats.earned += total + tips;
      Snd.cash();
      c.phase = 'eat'; c.eat = 4.2; c.atSeat = false;
      const seat = this.assignSeat(c); c.seat = [seat[0] + rnd(-.4, .4), seat[1] + rnd(-.4, .4)];
      this.toast('+' + (total + tips).toFixed(2) + '  (tip ' + tips.toFixed(2) + ')');
    } else {
      this.toast(it.name + ' delivered');
    }
  },
  endShift(reason) {
    const S = this.S;
    if (S.screen !== 'play') return;
    S.screen = 'result';
    S.result = {
      reason: reason || 'done',
      earned: S.stats.earned, served: S.stats.served, failed: S.stats.failed,
      target: S.day.target, items: S.stats.items, perfect: S.stats.perfect, burnt: S.stats.burnt
    };
    const passed = S.stats.earned >= S.day.target;
    S.result.passed = passed;
    this.saveData.money = S.money;
    this.saveData.rep = S.rep;
    this.saveData.day = reason === 'fired' ? S.dayIdx : Math.min(DAYS.length - 1, S.dayIdx + 1);
    this.saveData.upgrades = S.upgrades;
    this.saveData.best = Math.max(this.saveData.best || 0, S.stats.earned);
    this.save();
    Snd.dayEnd();
    UI.result(S.result, reason === 'fired');
  },

  /* ---------- main update ---------- */
  update(dt) {
    const S = this.S;
    if (!S || S.screen !== 'play') return;
    S.elapsed += dt;
    const m = this.mul();
    // grill
    let sizzle = 0;
    for (const p of S.grill) {
      if (!p) continue;
      const rate = GRILL_RATE * m.grill * dt;
      if (p.up) p.side0 += rate; else p.side1 += rate;
      const upT = p.up ? p.side0 : p.side1;
      if (upT < COOK_BURN) sizzle++;
      if ((p.side0 > COOK_BURN || p.side1 > COOK_BURN) && !p.warned) { p.warned = 1; Snd.burn(); this.toast('Something is burning!', 'bad'); }
    }
    S.grillSizzle = sizzle;
    // fryer
    const F = S.fryer;
    S.frying = F.state === 'frying' && F.t < 1.6;
    if (F.state === 'frying') {
      F.t += dt * m.fryer * FRY_RATE;
      if (F.t > 1.32) { F.state = 'burnt'; Snd.burn(); this.toast('Fries burnt — dump them', 'bad'); }
    }
    // soda fill
    if (S.soda.filling) {
      const h = S.held;
      if (!h || h.k !== 'cup') S.soda.filling = false;
      else {
        h.fill += FILL_RATE * dt;
        if (h.fill > 1.02 && !S.soda.spilled) { S.soda.spilled = 1; Snd.splash(); this.toast('Overflow!', 'bad'); Vfx.splash(2.55, 1.35, -3.5); }
        if (h.fill > 1.35) { h.fill = 1.35; }
      }
    } else S.soda.spilled = 0;
    // customers
    for (const c of S.customers) this.updateCustomer(c, dt);
    S.customers = S.customers.filter(c => !c.dead);
    // spawn
    if (S.spawnLeft > 0) {
      S.spawnTimer -= dt;
      const qn = S.customers.filter(c => c.phase === 'queue').length;
      if (S.spawnTimer <= 0 && qn < 3) {
        const c = this.makeCustomer();
        c.path = [[-3.1, 10.6], [-3.1, 5.6], [c.x = QUEUE_X[qn], c.z = QUEUE_Z]];
        c.x = -4.45; c.z = 11.6;
        c.phase = 'walk';
        S.customers.push(c);
        S.spawnLeft--;
        S.spawnTimer = rnd(4.5, 8) - Math.min(2, S.dayIdx * .4);
        Snd.chime();
      }
    }
    // end of shift
    if (S.spawnLeft === 0 && !S.customers.length && S.screen === 'play') this.endShift('done');
    // messages
    if (S.msgT > 0) S.msgT -= dt;
    if (S.hintT > 0) S.hintT -= dt;
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 1.6);
    // vfx hookups
    if (S.grillSizzle > 0) for (const p of S.grill) {
      if (!p) continue;
      const upT = p.up ? p.side0 : p.side1;
      if (upT > .25 && Math.random() < dt * 7) Vfx.steam(-3.75 + Math.random() * 1.3, 1.3, -3.72, .40);
      if (upT > 1.2 && Math.random() < dt * 9) Vfx.smoke(-3.75 + Math.random() * 1.3, 1.35, -3.72);
    }
    if (S.fryer.state === 'frying' && Math.random() < dt * 6) Vfx.oil(-1.55 + rnd(-.3, .3), 1.4, -6);
    if (S.fryer.state === 'burnt' && Math.random() < dt * 7) Vfx.smoke(-1.55, 1.5, -3.7, 1.4);
  }
};

function donenessName(d) {
  if (d < .45) return 'raw';
  if (d < .78) return 'rare';
  if (d <= 1.12) return 'perfect';
  if (d <= 1.38) return 'well done';
  return 'burnt';
}
function donenessQ(d) {
  if (d < .45) return .25;
  if (d < .78) return .62;
  if (d <= 1.12) return 1;
  if (d <= 1.38) return .7;
  return .12;
}
function friesName(q) {
  if (q < .45) return 'pale';
  if (q < .72) return 'light';
  if (q <= 1.12) return 'golden';
  if (q <= 1.32) return 'dark';
  return 'burnt';
}
function friesQ(q) {
  if (q < .45) return .3;
  if (q < .72) return .7;
  if (q <= 1.12) return 1;
  if (q <= 1.32) return .6;
  return .1;
}
function fillQ(f) {
  if (f > 1.06) return .5;
  if (f >= .85) return 1;
  if (f >= .6) return .72;
  if (f >= .35) return .45;
  return .2;
}
