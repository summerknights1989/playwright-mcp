/* ===== boot: camera, input, first-person props, customers, main loop ===== */
function xformGeo(geo, m) {
  const o = gx(), nm = M4.normalMat(m);
  for (let k = 0; k < geo.p.length; k += 3) {
    const x = geo.p[k], y = geo.p[k + 1], z = geo.p[k + 2];
    o.p.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
    const nx = geo.n[k], ny = geo.n[k + 1], nz = geo.n[k + 2];
    let X = nm[0] * nx + nm[3] * ny + nm[6] * nz, Y = nm[1] * nx + nm[4] * ny + nm[7] * nz, Z = nm[2] * nx + nm[5] * ny + nm[8] * nz;
    const l = Math.hypot(X, Y, Z) || 1;
    o.n.push(X / l, Y / l, Z / l);
  }
  o.u.push(...geo.u);
  o.i.push(...geo.i);
  return o;
}
function geoLeaf() {
  const g = gx(), seg = 24, R = .062;
  for (let layer = 0; layer < 2; layer++) {
    const yy = layer ? .007 : 0, base = g.p.length / 3;
    pushV(g, 0, yy + .004, 0, 0, layer ? 1 : -1, 0, .5, .5);
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2, r = R * (.84 + .16 * Math.sin(a * 5 + 1.2));
      pushV(g, Math.cos(a) * r, yy + Math.sin(a * 4) * .007, Math.sin(a) * r, 0, layer ? 1 : -1, 0, .5 + .5 * Math.cos(a), .5 + .5 * Math.sin(a));
    }
    for (let i = 0; i < seg; i++) {
      if (layer) tri(g, base, base + i + 2, base + i + 1); else tri(g, base, base + i + 1, base + i + 2);
    }
  }
  return g;
}
function geoFries() {
  const parts = [];
  for (let i = 0; i < 15; i++) {
    const g = box(.009, .055 + Math.random() * .03, .009, 1, 1, 1);
    const a = Math.random() * 6.28, r = Math.random() * .028;
    parts.push(xformGeo(g, M4.trs(Math.cos(a) * r, .032 + Math.random() * .03, Math.sin(a) * r, rnd(-.3, .3), a, rnd(-.3, .3))));
  }
  return mergeGeo(parts);
}
const PATTY_PROFILE = [[0, 0], [.034, 0], [.046, .002], [.051, .005], [.051, .012], [.047, .016], [.03, .018], [0, .018]];
const BUNB_PROFILE = [[0, 0], [.034, 0], [.046, .003], [.051, .008], [.05, .015], [.038, .019], [.02, .02], [0, .02]];
const BUNT_PROFILE = [[0, .001], [.02, .001], [.038, .003], [.048, .008], [.051, .018], [.047, .028], [.036, .036], [.02, .041], [0, .043]];
const CUP_PROFILE = [[0, 0], [.019, 0], [.024, .038], [.031, .098], [.033, .101], [.03, .101], [.029, .096], [.023, .038], [.017, .005], [0, .005]];

const Boot = {
  mode: 'title', keys: {}, stick: { x: 0, y: 0 }, pos: [0, 1.6, 1.2], yaw: 0, pitch: -0.06,
  bob: 0, stepT: 0, target: null, started: false, drag: null,
  init() {
    const canvas = document.getElementById('c');
    this.canvas = canvas;
    this.R = new Renderer(canvas);
    this.world = buildWorld();
    this.R.uploadWorld(this.world.B.batches);
    this.stations = this.world.stations;
    this.M = {};
    const M = this.M, R = this.R, mesh = (n, g) => R.mesh(n, g);
    M.patty = mesh('patty', lathe(PATTY_PROFILE, 22));
    M.bunB = mesh('bunB', lathe(BUNB_PROFILE, 22));
    M.bunT = mesh('bunT', lathe(BUNT_PROFILE, 22));
    M.cheese = mesh('cheese', rbox(.105, .004, .105, .0015, 2));
    M.leaf = mesh('leaf', geoLeaf());
    M.tomato = mesh('tomato', lathe([[0, 0], [.034, 0], [.045, .002], [.045, .006], [.034, .008], [0, .008]], 20));
    M.cup = mesh('cup', lathe(CUP_PROFILE, 20));
    M.liquid = mesh('liquid', lathe([[0, 0], [.028, 0], [.028, 1], [0, 1]], 16));
    M.fries = mesh('fries', geoFries());
    M.bag = mesh('bag', lathe([[0, 0], [.03, 0], [.036, .06], [.04, .12], [.042, .126], [.032, .126], [0, .124]], 16));
    M.hand = mesh('hand', mergeGeo([
      rbox(.085, .042, .105, .019, 2),
      xformGeo(rbox(.05, .035, .05, .016, 2), M4.trs(-.055, .0, -.01, 0, .2, 0))
    ]));
    M.fingers = mesh('fingers', mergeGeo([
      xformGeo(rbox(.026, .026, .062, .011, 2), M4.trs(-.031, 0, -.055, 0, 0, 0)),
      xformGeo(rbox(.026, .026, .066, .011, 2), M4.trs(-.004, 0, -.058, 0, 0, 0)),
      xformGeo(rbox(.026, .026, .06, .011, 2), M4.trs(.023, 0, -.054, 0, 0, 0)),
      xformGeo(rbox(.024, .024, .044, .01, 2), M4.trs(.05, .004, -.026, 0, .7, 0))
    ]));
    M.sleeve = mesh('sleeve', lathe([[0, 0], [.055, 0], [.06, .26], [.055, .27]], 14));
    M.ring = mesh('ring', torus(.13, .006, 22, 6));
    M.head = mesh('head', sph(.105, .115, .105, 16, 12));
    M.hair = mesh('hair', sph(.112, .09, .112, 14, 9));
    M.nose = mesh('nose', sph(.022, .028, .026, 8, 6));
    M.eye = mesh('eye', sph(.011, .013, .009, 6, 4));
    M.torso = mesh('torso', xformGeo(rbox(.35, .5, .22, .09, 3), M4.trs(0, .25, 0, 0, 0, 0)));
    M.hips = mesh('hips', rbox(.33, .16, .21, .06, 2));
    M.leg = mesh('leg', xformGeo(rbox(.13, .8, .15, .05, 2), M4.trs(0, -.4, 0, 0, 0, 0)));
    M.arm = mesh('arm', xformGeo(rbox(.1, .5, .11, .04, 2), M4.trs(0, -.25, 0, 0, 0, 0)));
    M.shoe = mesh('shoe', xformGeo(rbox(.14, .08, .23, .03, 2), M4.trs(0, .04, .03, 0, 0, 0)));

    const le = [5.5, 10, 18], lt = [0, 1, 0];
    this.lightVP = M4.mul(M4.ortho(-13, 13, -13, 13, 1, 50), M4.look(le, lt, [0, 1, 0]));
    this.lightDir = (() => { const d = [le[0] - lt[0], le[1] - lt[1], le[2] - lt[2]], l = Math.hypot(...d); return d.map(v => v / l); })();
    UI.init();
    UI.title();
    this.bind();
    this.last = performance.now();
    this.time = 0;
    requestAnimationFrame(t => this.frame(t));
  },
  bind() {
    const c = this.canvas;
    addEventListener('keydown', e => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      this.keys[k] = 1;
      if (['w', 'a', 's', 'd', ' ', 'e', 'f', '1', '2', '3', 'q'].includes(k)) e.preventDefault();
      if (!this.audioOn) { Snd.init(); this.audioOn = true; }
      if (k === 'e') this.primary();
      else if (k === 'f') this.flipAll();
      else if (k === '1') this.topping('cheese');
      else if (k === '2') this.topping('lettuce');
      else if (k === '3') this.topping('tomato');
      else if (k === 'q') this.binIt();
      else if (k === 'escape' || k === 'p') {
        if (this.mode === 'play') this.pause(true);
        else if (this.mode === 'paused') {
          if (UI.screen === 'settings' || UI.screen === 'help') UI.pause();
          else if (UI.screen === 'pause') this.pause(false);
        }
      }
    });
    addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = 0; });
    const unlock = () => { if (!this.audioOn) { Snd.init(); this.audioOn = true; } Snd.resume(); };
    addEventListener('pointerdown', unlock);
    addEventListener('keydown', unlock);
    addEventListener('touchstart', unlock, { passive: true });
    addEventListener('blur', () => { this.keys = {}; if (this.mode === 'play') this.pause(true); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'play') this.pause(true); });
    addEventListener('resize', () => this.R.resize());
    document.getElementById('bFull').addEventListener('click', () => this.goFull());
    addEventListener('orientationchange', () => setTimeout(() => this.R.resize(), 260));
    c.addEventListener('pointerdown', e => {
      if (!this.audioOn) { Snd.init(); this.audioOn = true; }
      Snd.resume();
      if (this.mode !== 'play') return;
      if (!UI.touch && !document.pointerLockElement) this.lockPointer();
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    addEventListener('pointermove', e => {
      if (this.mode !== 'play') return;
      const locked = document.pointerLockElement === c;
      let dx = 0, dy = 0;
      if (locked) { dx = e.movementX || 0; dy = e.movementY || 0; }
      else if (this.drag && this.drag.id === e.pointerId) {
        dx = e.clientX - this.drag.x; dy = e.clientY - this.drag.y;
        this.drag.x = e.clientX; this.drag.y = e.clientY;
      } else return;
      const s = .0022 * UI.set.sens;
      this.yaw -= dx * s;
      this.pitch = clamp(this.pitch - dy * s * (UI.set.invert ? -1 : 1), -1.25, 1.25);
    });
    addEventListener('pointerup', e => { if (this.drag && this.drag.id === e.pointerId) this.drag = null; });
    addEventListener('pointercancel', () => { this.drag = null; });
  },
  goFull() {
    try {
      const el = document.documentElement;
      const p = el.requestFullscreen && el.requestFullscreen({ navigationUI: 'hide' });
      if (p && p.catch) p.catch(() => { });
      if (screen.orientation && screen.orientation.lock) {
        const l = screen.orientation.lock('landscape');
        if (l && l.catch) l.catch(() => { });
      }
    } catch (e) { }
    setTimeout(() => this.R.resize(), 320);
  },
  lockPointer() {
    try {
      const p = this.canvas.requestPointerLock && this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => { });
    } catch (e) { }
  },
  beginShift() {
    UI.closeMenu();
    this.mode = 'play';
    Game.S.screen = 'play';
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('bPause').classList.remove('hidden');
    if (UI.touch) document.getElementById('bFull').classList.remove('hidden');
    this.pos = [0, 1.62, 1.35]; this.yaw = 0; this.pitch = -.06;
    UI.tickSig = '';
    this.paused = false;
    setTimeout(() => { if (this.mode === 'play' && !this.everPlayed) { this.everPlayed = true; Game.hint(UI.touch ? 'Left stick moves · drag to look · USE to interact' : 'Mouse looks · click to lock the cursor · WASD moves'); Game.S.hintT = 7; } }, 900);
    if (!UI.touch) this.lockPointer();
    Snd.resume();
  },
  pause(on) {
    if (on) {
      if (this.mode !== 'play') return;
      this.mode = 'paused';
      Game.S && (Game.S.screen = 'paused');
      document.exitPointerLock && document.exitPointerLock();
      UI.pause();
    } else {
      if (this.mode !== 'paused') return;
      this.mode = 'play';
      Game.S && (Game.S.screen = 'play');
      UI.closeMenu();
      this.keys = {};
      this.stick.x = this.stick.y = 0;
      if (!UI.touch) this.lockPointer();
    }
  },
  toTitle() {
    this.mode = 'title';
    if (Game.S) Game.S.screen = 'menu';
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('bPause').classList.add('hidden');
    document.getElementById('bFull').classList.add('hidden');
    document.exitPointerLock && document.exitPointerLock();
    Vfx.reset();
    UI.title();
  },
  bestCustomer() {
    const S = Game.S;
    if (!S) return null;
    const fx = -Math.sin(this.yaw) * Math.cos(this.pitch), fy = Math.sin(this.pitch), fz = -Math.cos(this.yaw) * Math.cos(this.pitch);
    let best = null, bestScore = -1;
    for (const c of S.customers) {
      if (c.phase !== 'queue') continue;
      const dx = c.x - this.pos[0], dy = 1.35 - this.pos[1], dz = c.z - this.pos[2];
      const d = Math.hypot(dx, dy, dz) || 1;
      const dot = (dx * fx + dy * fy + dz * fz) / d;
      const score = dot * 2 + (1 - Math.min(1, d / 4));
      if (score > bestScore) { bestScore = score; best = c; }
    }
    return bestScore > .35 ? best : null;
  },
  primary() {
    if (this.mode !== 'play' || UI.menuOpen) return;
    if (!this.target) return;
    if (this.target.type === 'serve') {
      const c = this.bestCustomer();
      if (!c) { Game.toast('Face a customer at the counter'); return; }
      Game.serve(c.id);
      return;
    }
    Game.action(this.target);
  },
  flipAll() { if (this.mode === 'play' && !UI.menuOpen) Game.flip(); },
  topping(k) { if (this.mode === 'play' && !UI.menuOpen) Game.topping(k); },
  binIt() {
    if (this.mode !== 'play' || UI.menuOpen) return;
    Game.action({ type: 'trash' });
  },
  findTarget() {
    const p = this.pos, fx = -Math.sin(this.yaw) * Math.cos(this.pitch), fy = Math.sin(this.pitch), fz = -Math.cos(this.yaw) * Math.cos(this.pitch);
    let best = null, bestScore = 0;
    for (const st of this.stations) {
      const dx = st.x - p[0], dy = st.y - (p[1] - .1), dz = st.z - p[2];
      const d = Math.hypot(dx, dy * .5, dz);
      if (d > st.r + 1.5) continue;
      const dot = (dx * fx + dy * fy + dz * fz) / (d || 1);
      if (dot < .45 && d > .9) continue;
      const score = dot * 1.6 + (1 - Math.min(1, d / 3));
      if (score > bestScore) { bestScore = score; best = st; }
    }
    return best;
  },
  promptFor(st) {
    const S = Game.S;
    if (!S || !st) return '';
    const H = S.held;
    if (st.type === 'grill') {
      if (H && H.k === 'patty') return '<kbd>E</kbd>Place patty on the grill';
      if (H) return 'Hands full';
      let best = null, bestT = -1;
      for (const p of S.grill) { if (!p) continue; const t = p.up ? p.side0 : p.side1; if (t > bestT) { bestT = t; best = p; } }
      if (best) {
        const upT = best.up ? best.side0 : best.side1, dnT = best.up ? best.side1 : best.side0;
        return `<kbd>E</kbd>Take patty · ${donenessName((upT + dnT) / 2)}<span style="opacity:.6"> · <kbd>F</kbd>flip</span>`;
      }
      return '<kbd>E</kbd>Lay a raw patty';
    }
    if (st.type === 'fryer') {
      const F = S.fryer;
      if (F.state === 'idle') return '<kbd>E</kbd>Drop the basket';
      if (F.state === 'frying') return `<kbd>E</kbd>Pull basket · ${friesName(F.t)}`;
      if (F.state === 'ready') return H ? 'Hands full' : '<kbd>E</kbd>Bag the fries';
      return '<kbd>E</kbd>Dump the burnt batch';
    }
    if (st.type === 'soda') {
      if (H && H.k === 'cup') return S.soda.filling ? '<kbd>E</kbd>Stop pouring' : '<kbd>E</kbd>Pour cola';
      if (H) return 'Hands full';
      return '<kbd>E</kbd>Take a cup';
    }
    if (st.type === 'buns') return H ? 'Hands full' : '<kbd>E</kbd>Grab a bun';
    if (st.type === 'board') {
      if (H && H.k === 'bun') return S.board ? 'Board already has a bun' : '<kbd>E</kbd>Put the bun down';
      if (H && H.k === 'patty') return S.board ? '<kbd>E</kbd>Add the patty' : 'Start with a bun';
      if (H) return 'Hands full';
      if (!S.board) return '<kbd>E</kbd>Needs a bun first';
      if (!S.board.patties.length) return 'Add a patty · <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> toppings';
      return '<kbd>E</kbd>Wrap the burger';
    }
    if (st.type === 'trash') return H ? '<kbd>E</kbd>Bin it' : '<kbd>E</kbd>Clear the board';
    if (st.type === 'serve') {
      if (!H) return 'Bring a finished item to the counter';
      if (H.k === 'bun' || H.k === 'patty') return 'That is not ready to serve';
      const c = this.bestCustomer();
      return c ? `<kbd>E</kbd>Hand it to customer #${c.id}` : 'Face a customer at the counter';
    }
    return '';
  },
  update(dt) {
    const S = Game.S;
    Vfx.update(dt);
    if (Math.random() < dt * 3) Vfx.offscreen();
    if (this.mode === 'play' && S) {
      // look/move
      const k = this.keys;
      let mx = (k.d ? 1 : 0) - (k.a ? 1 : 0) + this.stick.x;
      let mz = (k.w ? 1 : 0) - (k.s ? 1 : 0) - this.stick.y;
      const len = Math.hypot(mx, mz);
      if (len > 1) { mx /= len; mz /= len; }
      const sp = 2.65;
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      const dx = (fx * mz + rx * mx) * sp * dt, dz = (fz * mz + rz * mx) * sp * dt;
      const moving = !!(mx || mz);
      if (moving) {
        this.pos[0] += dx; this.pos[2] += dz;
        this.bob += dt * 9;
        this.stepT -= dt;
        if (this.stepT <= 0) { this.stepT = .42; Snd.step(); }
      } else this.bob += dt * 1.2;
      this.collide(this.pos);
      this.target = this.findTarget();
      UI.setPrompt(this.mode === 'play' && this.target ? this.promptFor(this.target) : '');
      Game.update(dt);
      // fountain bubbles
      if (S.held && S.held.k === 'cup' && S.soda.filling && Math.random() < dt * 22) Vfx.bubble(2.55, 1.2, -3.6);
      // ambient customer aria
      for (const c of S.customers) if (c.phase === 'eat' && Math.random() < dt * .6) Snd.tone(rnd(500, 780), .12, { type: 'sine', gain: .02 });
    }
    if (this.mode !== 'play' || !S) UI.setPrompt('');
    Snd.update(dt, {
      grillSizzle: S ? (S.grillSizzle || 0) : 0,
      frying: S ? (S.fryer.state === 'frying') : false,
      paused: this.mode === 'paused',
      menu: this.mode === 'title' || this.mode === 'paused',
      tension: S ? S.customers.some(c => c.phase === 'queue' && c.patience / c.maxPatience < .3) : false
    });
    if (S && this.mode === 'play') UI.update(dt);
  },
  collide(p) {
    const r = .32, cols = [
      { x0: -5.9, x1: 5.9, z0: -4.8, z1: -3.34 },
      { x0: -5.9, x1: 5.9, z0: 2.36, z1: 3.5 },
      { x0: 4.45, x1: 5.15, z0: -3.2, z1: -2.6 }
    ];
    for (const b of cols) {
      if (p[0] > b.x0 - r && p[0] < b.x1 + r && p[2] > b.z0 - r && p[2] < b.z1 + r) {
        const dl = Math.abs(p[0] - (b.x0 - r)), dr = Math.abs(b.x1 + r - p[0]);
        const dn = Math.abs(p[2] - (b.z0 - r)), df = Math.abs(b.z1 + r - p[2]);
        const m = Math.min(dl, dr, dn, df);
        if (m === dl) p[0] = b.x0 - r; else if (m === dr) p[0] = b.x1 + r; else if (m === dn) p[2] = b.z0 - r; else p[2] = b.z1 + r;
      }
    }
    p[0] = clamp(p[0], -6.5, 6.5); p[2] = clamp(p[2], -3.3, 2.34);
  },
  camera() {
    let px, py, pz, yaw = this.yaw, pitch = this.pitch;
    if (this.mode === 'play') {
      px = this.pos[0]; pz = this.pos[2];
      py = this.pos[1] + Math.sin(this.bob) * .012;
    } else {
      // slow cinematic drift over the line
      const t = this.time * .12;
      px = Math.sin(t) * 2.6; pz = 1.5 + Math.cos(t * .8) * .7;
      py = 1.66 + Math.sin(t * 1.3) * .04;
      yaw = Math.atan2(-(px - .2), -(pz + 3.4)) * -1;
      pitch = -.1 + Math.sin(t * .9) * .03;
    }
    const cp = Math.cos(pitch), sp2 = Math.sin(pitch);
    const f = [-Math.sin(yaw) * cp, sp2, -Math.cos(yaw) * cp];
    const r = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const sh = Game.S ? Game.S.shake : 0;
    const jx = sh ? Math.sin(this.time * 90) * sh * .012 : 0, jy = sh ? Math.cos(this.time * 77) * sh * .012 : 0;
    const eye = [px + r[0] * jx, py + jy, pz + r[2] * jx];
    const view = M4.look(eye, [eye[0] + f[0], eye[1] + f[1], eye[2] + f[2]], [0, 1, 0]);
    const proj = M4.persp(1.19, this.R.W / this.R.H, .04, 60);
    return {
      pos: eye, view, proj, right: r, up: u, fwd: f,
      amb: [[.055, .062, .088], [.032, .026, .022]],
      light: { dir: this.lightDir, col: [1.5, 1.02, .62] },
      lights: [
        { pos: [-3.3, 1.72, -3.6, 3.4], col: [1, .5, .18, 1.5] },
        { pos: [.4, 2.95, -1.3, 8.5], col: [1, .84, .66, .85] },
        { pos: [0, 2.62, 7.2, 11], col: [1, .7, .42, 2.0] }
      ]
    };
  },
  draw(t) {
    const R = this.R, S = Game.S, M = this.M;
    R.begin();
    // interaction ring
    if (this.mode === 'play' && this.target) {
      const st = this.target;
      const pulse = 1 + Math.sin(t * 6) * .08;
      R.draw(M.ring, MAT.glow, M4.mul(M4.trs(st.x, st.y + .06, st.z, Math.PI / 2, 0, 0), M4.trs(0, 0, 0, 0, 0, 0, pulse, 1, pulse)));
    }
    if (S && (this.mode === 'play' || this.mode === 'paused' || S.screen === 'result')) {
      // grill patties
      S.grill.forEach((p, i) => {
        if (!p) return;
        const x = -3.75 + i * .35;
        const upT = p.up ? p.side0 : p.side1;
        const d = (p.side0 + p.side1) / 2;
        R.draw(M.patty, MAT.patty, M4.trs(x, 1.222 + (p.up ? 0 : 0), -3.72, 0, 0, 0), [1, 1, 1], d, 1);
        if (upT > 1.15) R.draw(M.patty, MAT.patty, M4.trs(x, 1.226, -3.72, 0, .6, 0, 1.02, 1, 1.02), [.85, .8, .78], Math.min(1.6, d), 1);
      });
      // fryer contents
      const F = S.fryer;
      if (F.state !== 'idle') {
        const q = F.state === 'burnt' ? 1.35 : F.t;
        R.draw(M.fries, MAT.fries, M4.trs(-1.55, 1.38, -3.72, 0, 0, 0, .9), [1, 1, 1], q, 1);
      }
      // assembly board stack
      if (S.board) {
        const bx = .1, bz = -3.7, by = 1.004, b = S.board;
        R.draw(M.bunB, MAT.bun, M4.trs(bx, by, bz));
        let y = by + .019;
        for (const d of b.patties) {
          R.draw(M.patty, MAT.patty, M4.trs(bx, y, bz), [1, 1, 1], d, 1);
          y += .019;
        }
        if (b.cheese) { R.draw(M.cheese, MAT.cheese, M4.trs(bx, y, bz, 0, .3, 0)); y += .004; }
        if (b.lettuce) { R.draw(M.leaf, MAT.lettuce, M4.trs(bx, y, bz, 0, .8, 0)); y += .005; }
        if (b.tomato) { R.draw(M.tomato, MAT.tomato, M4.trs(bx, y, bz)); y += .008; }
        if (b.patties.length) R.draw(M.bunT, MAT.bun, M4.trs(bx, y, bz));
      }
      // held item in hand
      this.drawHeld(t);
      // customers
      for (const c of S.customers) this.drawCustomer(c);
    }
    const cam = this.camera();
    R.render(cam, this.lightVP, Vfx.list, t);
  },
  drawHeld(t) {
    const S = Game.S, H = S.held, M = this.M, R = this.R;
    if (!H) return;
    const cam = this.camera();
    const camWorld = M4.inv(cam.view);
    const sway = Math.sin(t * 2.2) * .004 + (Math.sin(this.bob) * .006);
    const base = M4.mul(camWorld, M4.trs(.205, -.205 + sway, -.46, .12, -.32, .08));
    // forearm + palm
    R.draw(M.sleeve, MAT.cloth, M4.mul(base, M4.trs(.035, -.1, .19, 1.25, 0, .35)), [.9, .9, .92], 0, 1);
    R.draw(M.hand, MAT.skinb, M4.mul(base, M4.trs(0, -.028, 0, 0, 0, 0, 1.15, 1.15, 1.15)), [.72, .5, .4], 0, 1);
    const itemPos = M4.mul(base, M4.trs(0, .028, -.015, 0, 0, 0));
    if (H.k === 'bun') R.draw(M.bunB, MAT.bun, itemPos);
    else if (H.k === 'patty') R.draw(M.patty, MAT.patty, itemPos, [1, 1, 1], H.d, 1);
    else if (H.k === 'fries') {
      R.draw(M.bag, MAT.paper, M4.mul(itemPos, M4.trs(0, -.03, 0, 0, 0, 0)));
      R.draw(M.fries, MAT.fries, M4.mul(itemPos, M4.trs(0, .05, 0, 0, 0, 0, 1.1)), [1, 1, 1], H.q, 1);
    } else if (H.k === 'cup') {
      R.draw(M.cup, MAT.paper, itemPos);
      const f = Math.min(1, H.fill);
      if (f > .02) R.draw(M.liquid, MAT.soda, M4.mul(itemPos, M4.trs(0, .008, 0, 0, 0, 0, .9, .105 * f, .9)));
    } else if (H.k === 'burger') {
      let y = 0;
      R.draw(M.bunB, MAT.bun, M4.mul(itemPos, M4.trs(0, y, 0, 0, 0, 0)), [1, 1, 1], 0, 1);
      y += .019;
      for (let i = 0; i < (H.need.patties || 1); i++) { R.draw(M.patty, MAT.patty, M4.mul(itemPos, M4.trs(0, y, 0)), [1, 1, 1], H.d, 1); y += .019; }
      if (H.need.cheese) { R.draw(M.cheese, MAT.cheese, M4.mul(itemPos, M4.trs(0, y, .002, 0, .3, 0))); y += .004; }
      if (H.need.lettuce) { R.draw(M.leaf, MAT.lettuce, M4.mul(itemPos, M4.trs(0, y, 0, 0, .8, 0))); y += .005; }
      if (H.need.tomato) { R.draw(M.tomato, MAT.tomato, M4.mul(itemPos, M4.trs(0, y, 0))); y += .008; }
      R.draw(M.bunT, MAT.bun, M4.mul(itemPos, M4.trs(0, y, 0)));
    }
    // fingers wrap in front of the item so it reads as held
    R.draw(M.fingers, MAT.skinb, M4.mul(base, M4.trs(.01, .005, -.03, -.35, 0, 0)), [.72, .5, .4], 0, 1);
  },
  drawCustomer(c) {
    const R = this.R, M = this.M;
    const s = c.height, b = c.build;
    const walking = c.phase === 'walk' || c.phase === 'leave' || (c.phase === 'eat' && !c.atSeat && c.seat);
    const sw = walking ? Math.sin(c.walkT) * .55 : 0;
    const bobY = walking ? Math.abs(Math.sin(c.walkT)) * .022 : Math.sin(this.time * 1.6 + c.id) * .008;
    const base = M4.mul(M4.trs(c.x, bobY, c.z, 0, c.rot, 0), M4.trs(0, 0, 0, 0, 0, 0, b, s, b));
    const happyJump = c.happy > 0 ? Math.abs(Math.sin(c.happy * 12)) * .05 : 0;
    const root = M4.mul(base, M4.trs(0, happyJump, 0, 0, 0, 0));
    const draw = (mesh, mat, local, tint) => R.draw(mesh, mat, M4.mul(root, local), tint, 0, 1);
    // legs
    draw(M.leg, MAT.cloth, M4.trs(.085, .9, 0, sw, 0, 0), c.pants);
    draw(M.leg, MAT.cloth, M4.trs(-.085, .9, 0, -sw, 0, 0), c.pants);
    draw(M.shoe, MAT.shoe, M4.mul(M4.trs(.085, .09, 0, sw, 0, 0), M4.trs(0, 0, .02)), [1, 1, 1]);
    draw(M.shoe, MAT.shoe, M4.mul(M4.trs(-.085, .09, 0, -sw, 0, 0), M4.trs(0, 0, .02)), [1, 1, 1]);
    // hips + torso
    draw(M.hips, MAT.cloth, M4.trs(0, .95, 0), c.pants);
    draw(M.torso, MAT.cloth, M4.trs(0, .98, 0), c.shirt);
    // arms (angry: raised)
    const armSwing = walking ? -sw * .8 : 0;
    const angry = c.angry ? 1 : 0;
    draw(M.arm, MAT.cloth, M4.mul(M4.trs(.2, 1.4, 0, armSwing + angry * 1.4, 0, .1), M4.trs(0, 0, 0)), c.shirt);
    draw(M.arm, MAT.cloth, M4.mul(M4.trs(-.2, 1.4, 0, -armSwing + angry * 1.4, 0, -.1), M4.trs(0, 0, 0)), c.shirt);
    // hands
    draw(M.hand, MAT.skinb, M4.trs(.2, .9, .04, 0, 0, 0, .85, .85, .85), c.skin);
    draw(M.hand, MAT.skinb, M4.trs(-.2, .9, .04, 0, 0, 0, .85, .85, .85), c.skin);
    // head
    draw(M.head, MAT.skinb, M4.trs(0, 1.55, 0, 0, 0, 0), c.skin);
    draw(M.hair, MAT.hairb, M4.trs(0, 1.585, -.01, 0, 0, 0), c.hair);
    draw(M.nose, MAT.skinb, M4.trs(0, 1.53, .098), c.skin);
    draw(M.eye, MAT.black, M4.trs(.037, 1.565, .088), [1, 1, 1]);
    draw(M.eye, MAT.black, M4.trs(-.037, 1.565, .088), [1, 1, 1]);
  },
  frame(now) {
    const dt = Math.min(.05, Math.max(0, (now - this.last) / 1000));
    this.last = now; this.time += dt;
    this.R.resize();
    this.update(dt);
    this.draw(this.time);
    requestAnimationFrame(t => this.frame(t));
  }
};
function fatalCard(title, hint, detail) {
  try {
    const esc = t => String(t == null ? '' : t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    let gl = '';
    try {
      if (Boot.R && Boot.R.gl) {
        const g = Boot.R.gl;
        gl = 'WebGL: ' + g.getParameter(g.VERSION) + '\nRenderer: ' + g.getParameter(g.RENDERER) + '\n';
      }
    } catch (e) { }
    const info = (gl + 'UA: ' + navigator.userAgent + '\n\n' + detail).trim();
    const d = document.createElement('div');
    d.setAttribute('style', 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:22px;background:#150d0a;color:#f4e7d8;font:14px/1.55 system-ui,sans-serif;z-index:999;overflow:auto');
    d.innerHTML = '<div style="max-width:660px">' +
      '<div style="font-weight:700;font-size:17px;color:#ffb347;margin-bottom:4px">' + esc(title) + '</div>' +
      '<div style="opacity:.75;margin-bottom:10px">' + hint + '</div>' +
      '<pre id="fatalLog" style="white-space:pre-wrap;word-break:break-word;font:11.5px/1.5 ui-monospace,Menlo,monospace;background:#1d1310;border:1px solid rgba(255,179,71,.25);border-radius:8px;padding:10px;max-height:44vh;overflow:auto;margin:0 0 10px">' + esc(info) + '</pre>' +
      '<button id="fatalCopy" style="font:inherit;color:#150d0a;background:#ffb347;border:0;border-radius:8px;padding:8px 14px;cursor:pointer">Copy details</button>' +
      '</div>';
    (document.body || document.documentElement).appendChild(d);
    const b = d.querySelector('#fatalCopy');
    if (b) b.addEventListener('click', () => {
      const t = d.querySelector('#fatalLog').textContent;
      try { navigator.clipboard.writeText(t); b.textContent = 'Copied'; }
      catch (e) { b.textContent = 'Select the text above'; }
    });
  } catch (e) { }
}
window.addEventListener('DOMContentLoaded', () => {
  try {
    Boot.init();
  } catch (e) {
    console.error(e);
    const msg = String((e && e.message) || e);
    const isShader = /ERROR:|error C|LINK|shader|uniform|precision/i.test(msg) || (e && e.name === 'Error' && /compile|link/i.test(msg));
    if (isShader) {
      fatalCard('The 3D renderer failed to start',
        'A shader was rejected by your graphics driver. This is a bug in the game, not in your setup &mdash; please send the details below.',
        msg + (e && e.stack ? '\n\n' + e.stack : ''));
    } else if (!/webgl/i.test(msg)) {
      fatalCard('The game hit an error while starting',
        'Something threw before the first frame. Details below.', msg + (e && e.stack ? '\n\n' + e.stack : ''));
    } else {
      fatalCard('No WebGL2 context',
        'Chrome: <code>chrome://gpu</code> should say &ldquo;WebGL2: Hardware accelerated&rdquo;. If it does not, turn on Settings &rarr; System &rarr; &ldquo;Use graphics acceleration when available&rdquo; and relaunch. ' +
        'In Firefox check <code>webgl.disabled</code>; on a work laptop, remote desktop sessions often block 3D.',
        msg + (e && e.stack ? '\n\n' + e.stack : ''));
    }
  }
});
let fatalShown = false;
window.addEventListener('error', ev => {
  if (fatalShown) return;
  fatalShown = true;
  fatalCard('The game hit a runtime error', 'Details below &mdash; this is a bug, please send them.', (ev.message || '') + '\n' + (ev.filename || '') + ':' + (ev.lineno || '') + '\n\n' + ((ev.error && ev.error.stack) || ''));
});
window.addEventListener('unhandledrejection', ev => {
  if (fatalShown) return;
  fatalShown = true;
  const r = ev.reason || {};
  fatalCard('The game hit a runtime error', 'Details below &mdash; this is a bug, please send them.', (r.message || String(r)) + '\n\n' + (r.stack || ''));
});
