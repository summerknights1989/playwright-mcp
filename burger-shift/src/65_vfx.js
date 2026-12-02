/* ===== particles: steam, smoke, oil, soda, cash sparkle, dust ===== */
const Vfx = {
  list: [], max: 620,
  reset() { this.list.length = 0; },
  add(p) { if (this.list.length < this.max) this.list.push(p); },
  steam(x, y, z, s) {
    s = s || 1;
    this.add({ x, y, z, vx: rnd(-.14, .14), vy: rnd(.34, .62), vz: rnd(-.14, .14), t: 0, life: rnd(1.3, 2.4), s: rnd(.05, .1) * s, grow: 1.9, r: 1, g: .98, b: .95, a: .17, rot: Math.random() * 6, vr: rnd(-1.2, 1.2), grav: -.06, drag: .7 });
  },
  smoke(x, y, z, s) {
    s = s || 1;
    this.add({ x, y, z, vx: rnd(-.1, .1), vy: rnd(.5, .95), vz: rnd(-.1, .1), t: 0, life: rnd(1.8, 3.2), s: rnd(.1, .18) * s, grow: 2.6, r: .17, g: .15, b: .14, a: .3, rot: Math.random() * 6, vr: rnd(-1, 1), grav: -.14, drag: .5 });
  },
  oil(x, y, z) {
    this.add({ x, y, z, vx: rnd(-.35, .35), vy: rnd(.9, 1.7), vz: rnd(-.3, .3), t: 0, life: rnd(.4, .8), s: rnd(.008, .018), grow: 0, r: 1, g: .82, b: .45, a: .7, rot: 0, vr: 0, grav: 5.2, drag: .1 });
  },
  splash(x, y, z) {
    for (let i = 0; i < 22; i++) this.add({ x: x + rnd(-.05, .05), y, z: z + rnd(-.05, .05), vx: rnd(-.9, .9), vy: rnd(.6, 2.2), vz: rnd(-.9, .9), t: 0, life: rnd(.5, 1.1), s: rnd(.01, .028), grow: 0, r: .35, g: .16, b: .06, a: .8, rot: 0, vr: 0, grav: 6, drag: .2 });
  },
  cash(x, y, z) {
    for (let i = 0; i < 16; i++) this.add({ x, y: y + rnd(-.2, .2), z, vx: rnd(-.35, .35), vy: rnd(.5, 1.3), vz: rnd(-.35, .35), t: 0, life: rnd(.7, 1.4), s: rnd(.012, .03), grow: .2, r: 1, g: .84, b: .42, a: .9, rot: Math.random() * 6, vr: rnd(-3, 3), grav: .4, drag: .8 });
  },
  bubble(x, y, z) {
    this.add({ x: x + rnd(-.02, .02), y, z: z + rnd(-.02, .02), vx: 0, vy: rnd(.1, .3), vz: 0, t: 0, life: rnd(.3, .7), s: rnd(.004, .009), grow: 0, r: 1, g: .95, b: .85, a: .35, rot: 0, vr: 0, grav: -.2, drag: 1 });
  },
  dust(x, y, z) {
    this.add({ x, y, z, vx: rnd(-.05, .05), vy: rnd(-.02, .05), vz: rnd(-.05, .05), t: 0, life: rnd(4, 9), s: rnd(.004, .008), grow: 0, r: 1, g: .9, b: .72, a: .3, rot: 0, vr: .2, grav: 0, drag: .2 });
  },
  update(dt) {
    const l = this.list;
    for (let i = l.length - 1; i >= 0; i--) {
      const p = l[i];
      p.t += dt;
      if (p.t >= p.life) { l.splice(i, 1); continue; }
      p.vy -= (p.grav || 0) * dt;
      const d = Math.max(0, 1 - (p.drag || 0) * dt);
      p.vx *= d; p.vz *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rot += (p.vr || 0) * dt;
      p.s += (p.grow || 0) * p.s * dt;
      if (p.y < 0.02) { p.y = 0.02; p.vy = 0; }
    }
  },
  offscreen() {
    if (Math.random() < .35) return;
    Vfx.dust(rnd(-4, 4), rnd(.6, 2.6), rnd(-1, 2));
  }
};
