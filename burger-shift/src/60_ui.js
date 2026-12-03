/* ===== UI: shared menu system (title / pause / settings / help / result), HUD ===== */
const BUILD = 3;
const UPGRADES = [
  { id: 'grill', name: 'Pro grill', desc: 'Patties cook 25% faster', price: 25 },
  { id: 'fryer', name: 'Turbo fryer', desc: 'Fries cook 25% faster', price: 20 },
  { id: 'lamps', name: 'Warm heat lamps', desc: '+20% customer patience', price: 30 },
  { id: 'neon', name: 'Neon window sign', desc: '+30% tips', price: 18 }
];
const UI = {
  touch: false, menuOpen: true, screen: 'title', tickSig: '', tab: 'main',
  set: { music: .45, sfx: .8, quality: 1, sens: 1, invert: 0, expo: 1, bump: 1 },
  init() {
    const $ = id => document.getElementById(id);
    this.el = {
      hud: $('hud'), menu: $('menu'), tickets: $('tickets'), prompt: $('prompt'), held: $('held'),
      toast: $('toast'), hint: $('hint'), money: $('money'), day: $('dayLabel'), rep: $('rep'),
      tally: $('tally'), dayBar: $('dayBar'), cross: $('cross'), touch: $('touch'), pauseBtn: $('bPause'), heldText: $('heldText'),
      panel: null
    };
    this.touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    if (this.touch) { this.el.touch.classList.add('on'); document.body.classList.add('touch'); }
    let savedSet = null;
    try { savedSet = localStorage.getItem('burgershift_set'); Object.assign(this.set, JSON.parse(savedSet || '{}')); } catch (e) { }
    // phones start on the cheap render path; desktop keeps full quality
    if (this.set.bump == null) this.set.bump = 1;   // older saves predate the relief toggle
    if (this.touch && !savedSet) this.set.quality = 0;
    this.applySettings();
    this.el.menu.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      Snd.click();
      this.act(b.dataset.act, b.dataset.arg);
    });
    this.el.pauseBtn.addEventListener('click', () => { if (Game.S && Game.S.screen === 'play') Boot.pause(true); });
    this.bindTouch();
  },
  bindTouch() {
    const b = id => document.getElementById(id);
    const tap = (id, fn) => { const el = b(id); el.addEventListener('pointerdown', e => { e.preventDefault(); fn(); }, { passive: false }); };
    tap('bE', () => Boot.primary());
    tap('bF', () => Boot.flipAll());
    tap('b1', () => Boot.topping('cheese'));
    tap('b2', () => Boot.topping('lettuce'));
    tap('b3', () => Boot.topping('tomato'));
    tap('bQ', () => Boot.binIt());
    const stick = b('stick'), nub = b('nub');
    let sid = null;
    const move = e => {
      const r = stick.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy), max = r.width / 2;
      if (d > max) { dx *= max / d; dy *= max / d; }
      nub.style.transform = `translate(${dx}px,${dy}px)`;
      Boot.stick.x = dx / max; Boot.stick.y = dy / max;
    };
    stick.addEventListener('pointerdown', e => { sid = e.pointerId; stick.setPointerCapture(sid); move(e); });
    stick.addEventListener('pointermove', e => { if (sid === e.pointerId) move(e); });
    const end = e => { if (sid !== e.pointerId) return; sid = null; nub.style.transform = ''; Boot.stick.x = 0; Boot.stick.y = 0; };
    stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  },
  applySettings() {
    Snd.setMusic(this.set.music); Snd.setSfx(this.set.sfx);
    if (Boot.R) {
      Boot.R.quality = this.set.quality >= 1 ? 1 : .7;
      Boot.R.capDpr = this.touch ? (this.set.quality >= 1 ? 1.4 : 1.0) : 1.75;
      Boot.R.expo = this.set.expo;
      Boot.R.bumpMul = this.set.bump ? 1 : 0;
      Boot.R.resize();
    }
  },
  saveSettings() { try { localStorage.setItem('burgershift_set', JSON.stringify(this.set)); } catch (e) { } },
  openMenu(html) {
    this.menuOpen = true;
    this.el.menu.classList.remove('hidden');
    this.el.menu.innerHTML = `<div class="panel">${html}</div>`;
    this.panel = this.el.menu.firstElementChild;
  },
  closeMenu() {
    this.menuOpen = false; this.tab = 'main';
    this.el.menu.classList.add('hidden');
    this.el.menu.innerHTML = '';
  },
  update(dt) {
    if (!Game.S || this.menuOpen) return;
    const S = Game.S;
    this.el.money.textContent = '$' + S.money.toFixed(2);
    this.el.day.textContent = 'DAY ' + (S.dayIdx + 1);
    const served = S.stats.served + S.stats.failed;
    this.el.tally.textContent = served + '/' + S.day.customers;
    let h = '';
    for (let i = 0; i < 5; i++) h += `<span class="heart${i < Math.ceil(S.rep) ? '' : ' off'}"></span>`;
    if (this.el.rep.dataset.sig !== h) { this.el.rep.innerHTML = h; this.el.rep.dataset.sig = h; }
    let bar = '';
    for (let i = 0; i < S.day.customers; i++) bar += `<i class="${i < served ? 'on' : ''}"></i>`;
    if (this.el.dayBar.dataset.sig !== bar) { this.el.dayBar.innerHTML = bar; this.el.dayBar.dataset.sig = bar; }
    this.drawTickets(S);
    // held
    const ht = Game.heldText();
    if (!ht) { this.el.held.classList.add('hidden'); }
    else {
      this.el.held.classList.remove('hidden');
      this.el.heldText.textContent = ht;
    }
    // toast
    if (S.msgT > 0) { this.el.toast.classList.remove('hidden'); this.el.toast.textContent = S.msg; this.el.toast.style.opacity = Math.min(1, S.msgT * 2); }
    else this.el.toast.classList.add('hidden');
    if (S.hintT > 0 && S.hint) { this.el.hint.classList.remove('hidden'); this.el.hint.textContent = S.hint; }
    else this.el.hint.classList.add('hidden');
  },
  drawTickets(S) {
    const q = S.customers.filter(c => c.phase === 'queue');
    const sig = q.map(c => c.id + ':' + Math.round(c.patience / 3) + ':' + c.delivered.map(d => d ? 1 : 0).join('')).join('|');
    if (sig === this.tickSig) return;
    this.tickSig = sig;
    let html = '';
    for (const c of q) {
      const frac = Math.max(0, c.patience / c.maxPatience);
      const cls = frac < .25 ? 'crit' : frac < .5 ? 'warn' : '';
      html += `<div class="ticket ${cls}"><div class="no"><span>#${String(c.id).padStart(2, '0')}</span><span>${Math.ceil(c.patience)}s</span></div>`;
      c.order.forEach((it, i) => {
        html += `<div class="it ${c.delivered[i] ? 'done' : ''}"><span>${it.k === 'burger' ? '🍔 ' + it.name : it.k === 'fries' ? '🍟 Fries' : '🥤 Soda'}</span><span>$${it.price}</span></div>`;
      });
      html += `<div class="bar"><i class="${frac < .25 ? 'crit' : frac < .5 ? 'warn' : ''}" style="width:${frac * 100}%"></i></div></div>`;
    }
    this.el.tickets.innerHTML = html;
  },
  setPrompt(text) {
    if (!text) { this.el.prompt.classList.add('hidden'); this.el.cross.classList.remove('hot'); return; }
    if (this.el.prompt.dataset.t !== text) {
      this.el.prompt.innerHTML = text;
      this.el.prompt.dataset.t = text;
    }
    this.el.prompt.classList.remove('hidden');
    this.el.cross.classList.add('hot');
  },

  /* ---------- menus ---------- */
  title() {
    this.screen = 'title';
    Game.S && (Game.S.screen = 'menu');
    const save = Game.load();
    const has = save.day > 0 || save.money > 0;
    this.openMenu(`
      <div class="logo">BURGER SHIFT</div>
      <div class="sub">First-person grill</div>
      <div class="col">
        ${has ? `<button class="mb pri" data-act="continue">Continue · Day ${Math.min(DAYS.length, save.day + 1)}</button>` : ''}
        <button class="mb ${has ? '' : 'pri'}" data-act="new">New shift</button>
        <button class="mb" data-act="help">How to play</button>
        <button class="mb" data-act="settings">Settings</button>
      </div>
      <div class="status">${has ? 'Saved shift · $' + save.money.toFixed(2) + ' · best $' + (save.best || 0).toFixed(2) : 'Cook. Serve. Survive the rush.'}<br><span style="opacity:.55;font-size:10.5px;letter-spacing:.14em">BUILD ${BUILD} · WEBGL2 · NO DOWNLOADS</span></div>
    `);
  },
  pause() {
    this.screen = 'pause';
    const S = Game.S;
    this.openMenu(`
      <div class="logo" style="font-size:19px">PAUSED</div>
      <div class="sub">Day ${S ? S.dayIdx + 1 : 1} · $${S ? S.money.toFixed(2) : '0.00'}</div>
      <div class="col">
        <button class="mb pri" data-act="resume">Resume</button>
        <button class="mb" data-act="settings">Settings</button>
        <button class="mb" data-act="help">How to play</button>
        <button class="mb" data-act="restart">Restart shift</button>
        <button class="mb" data-act="quit">Quit to title</button>
      </div>
      <div class="status">${Game.S ? Game.S.stats.served + ' served · ' + Game.S.stats.failed + ' lost · holding: ' + (Game.heldText() || 'nothing') : ''}<br><span style="opacity:.5;font-size:10px">BUILD ${BUILD}</span></div>
    `);
  },
  settings() {
    this.screen = 'settings';
    const s = this.set;
    this.openMenu(`
      <h3>Settings</h3>
      <div class="row"><span>Music</span><input type="range" min="0" max="1" step="0.05" value="${s.music}" data-set="music"></div>
      <div class="row"><span>Effects</span><input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-set="sfx"></div>
      <div class="row"><span>Look speed</span><input type="range" min="0.4" max="2" step="0.05" value="${s.sens}" data-set="sens"></div>
      <div class="row"><span>Invert look</span><button class="toggle ${s.invert ? 'on' : ''}" data-act="invert">${s.invert ? 'ON' : 'OFF'}</button></div>
      <div class="row"><span>Brightness</span><input type="range" min="0.7" max="1.6" step="0.05" value="${s.expo}" data-set="expo"></div>
      <div class="row"><span>Quality</span><button class="toggle ${s.quality >= 1 ? 'on' : ''}" data-act="quality">${s.quality >= 1 ? 'HIGH' : 'FAST'}</button></div>
      <div class="row"><span>Surface relief</span><button class="toggle ${s.bump ? 'on' : ''}" data-act="bump">${s.bump ? 'ON' : 'OFF'}</button></div>
      <div class="col" style="margin-top:16px"><button class="mb" data-act="back">Back</button></div>
      <div class="status">Quality changes resolution and bloom; FAST helps older phones hold 60 fps.<br>Turn <b>Surface relief</b> off if you see shimmering or banding on textured surfaces on this GPU.</div>
    `);
    (this.panel ? this.panel.querySelectorAll('input[data-set]') : []).forEach(inp => {
      inp.addEventListener('input', () => {
        this.set[inp.dataset.set] = +inp.value;
        this.applySettings(); this.saveSettings();
      });
    });
  },
  help() {
    this.screen = 'help';
    this.openMenu(`
      <h3>How to play</h3>
      <div class="hs">
        You work the line at a burger counter. Read each ticket on the right, cook it, and hand it over before the customer walks out.
        <br><br>
        <b>1 · Patty</b> — <span class="k">E</span> at the grill drops a raw patty. <span class="k">F</span> flips every patty. Take it off with <span class="k">E</span>. Perfect is 8–11 seconds a side; after that it burns.
        <br><br>
        <b>2 · Fries</b> — <span class="k">E</span> at the fryer drops the basket, <span class="k">E</span> again pulls it. Golden is ~7–8 seconds. Too long and the batch is ruined.
        <br><br>
        <b>3 · Soda</b> — <span class="k">E</span> takes a cup, <span class="k">E</span> pours, <span class="k">E</span> stops. Aim for 90%: under-filled scores low, overflow spills.
        <br><br>
        <b>4 · Build</b> — bun tray <span class="k">E</span> → board <span class="k">E</span> (places bun) → patty <span class="k">E</span> → toppings <span class="k">1</span><span class="k">2</span><span class="k">3</span> → <span class="k">E</span> wraps it. Match the ticket exactly: lettuce only where it says Classic/Deluxe, cheese only where it says Cheeseburger.
        <br><br>
        <b>5 · Serve</b> — carry it to the counter and <span class="k">E</span> facing the customer. Wrong items are rejected and cost them patience.
        <br><br>
        <b>Keys</b> — <span class="k">WASD</span> move · mouse look · <span class="k">E</span> use · <span class="k">F</span> flip · <span class="k">1/2/3</span> toppings · <span class="k">Q</span> bin held item · <span class="k">Esc</span> pause.
        <br><br>
        <b>Tickets</b> — the bar under each order is their patience. Lose a customer and you lose reputation; at zero you are fired.
      </div>
      <div class="col" style="margin-top:16px"><button class="mb pri" data-act="back">Back</button></div>
    `);
  },
  result(res, fired) {
    this.screen = 'result';
    Boot.mode = 'paused';
    document.exitPointerLock && document.exitPointerLock();
    const stars = Math.max(0, Math.min(3, Math.round(res.earned / Math.max(1, res.target) * 2.4)));
    const up = Game.saveData.upgrades || {};
    let upHtml = '';
    for (const u of UPGRADES) {
      const owned = !!up[u.id];
      upHtml += `<button class="buy ${owned ? 'owned' : ''}" data-act="buy" data-arg="${u.id}" ${owned ? 'disabled' : ''}>
        <span>${u.name}<small>${u.desc}</small></span><span class="price">${owned ? 'OWNED' : '$' + u.price}</span></button>`;
    }
    const finalDay = Game.S.dayIdx >= DAYS.length - 1;
    this.openMenu(`
      <div class="logo" style="font-size:19px">${fired ? 'SHIFT OVER' : finalDay ? 'SHIFT COMPLETE' : 'DAY ' + (Game.S.dayIdx + 1) + ' DONE'}</div>
      <div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <div class="resline"><span>Earned</span><b>$${res.earned.toFixed(2)}</b></div>
      <div class="resline"><span>Target</span><b>$${res.target.toFixed(2)}</b></div>
      <div class="resline"><span>Served / walked out</span><b>${res.served} / ${res.failed}</b></div>
      <div class="resline"><span>Perfect items</span><b>${res.perfect} / ${res.items}</b></div>
      <div class="resline"><span>Wallet</span><b>$${Game.S.money.toFixed(2)}</b></div>
      <h3 style="margin-top:16px">Upgrades</h3>
      <div class="col" style="gap:6px">${upHtml}</div>
      <div class="col" style="margin-top:14px">
        <button class="mb pri" data-act="${fired ? 'retry' : 'next'}">${fired ? 'Try again' : finalDay ? 'Play again' : 'Next shift'}</button>
        <button class="mb" data-act="settings">Settings</button>
        <button class="mb" data-act="quit">Title screen</button>
      </div>
      ${fired ? '<div class="status">Reputation hit zero. Your save keeps the wallet and upgrades for the retry.</div>' : ''}
    `);
  },
  act(act, arg) {
    const B = Boot;
    if (act === 'resume') B.pause(false);
    else if (act === 'new') { Game.start(false); B.beginShift(); }
    else if (act === 'continue') { Game.start(true); B.beginShift(); }
    else if (act === 'settings') { if (this.screen !== 'settings' && this.screen !== 'help') this.origin = this.screen; this.settings(); }
    else if (act === 'help') { if (this.screen !== 'settings' && this.screen !== 'help') this.origin = this.screen; this.help(); }
    else if (act === 'back') {
      const o = this.origin || 'title';
      if ((this.screen === 'settings' || this.screen === 'help') && o === 'pause') this.pause();
      else if ((this.screen === 'settings' || this.screen === 'help') && o === 'result') this.result(Game.S.result, Game.S.result.reason === 'fired');
      else if (this.screen === 'pause') this.pause();
      else if (this.screen === 'result') this.result(Game.S.result, Game.S.result.reason === 'fired');
      else this.title();
    }
    else if (act === 'invert') { this.set.invert = this.set.invert ? 0 : 1; this.saveSettings(); this.settings(); }
    else if (act === 'quality') { this.set.quality = this.set.quality >= 1 ? 0 : 1; this.applySettings(); this.saveSettings(); this.settings(); }
    else if (act === 'bump') { this.set.bump = this.set.bump ? 0 : 1; this.applySettings(); this.saveSettings(); this.settings(); }
    else if (act === 'restart') { Game.startDay(Game.S.dayIdx, Game.saveData.money, Game.saveData.rep, Game.saveData.upgrades); B.beginShift(); }
    else if (act === 'quit') { B.toTitle(); }
    else if (act === 'next') {
      const next = Math.min(DAYS.length - 1, Game.S.dayIdx + 1);
      const wasFinal = Game.S.dayIdx >= DAYS.length - 1;
      const idx = wasFinal ? 0 : next;
      Game.saveData.day = idx; Game.save();
      Game.startDay(idx, Game.S.money, Game.S.rep, Game.saveData.upgrades);
      B.beginShift();
    }
    else if (act === 'retry') {
      Game.startDay(Game.S.dayIdx, Game.saveData.money, 4, Game.saveData.upgrades);
      B.beginShift();
    }
    else if (act === 'buy') {
      const u = UPGRADES.find(x => x.id === arg);
      if (!u || Game.saveData.upgrades[u.id]) return;
      if (Game.S.money < u.price) { Snd.buzz(); return; }
      Game.S.money -= u.price;
      Game.saveData.money = Game.S.money;
      Game.saveData.upgrades[u.id] = 1;
      Game.S.upgrades[u.id] = 1;
      Game.save();
      Snd.coin();
      this.result(Game.S.result, Game.S.result.reason === 'fired');
    }
  }
};
