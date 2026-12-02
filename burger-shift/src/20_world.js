/* ===== world: kitchen + dining room, baked into per-material batches ===== */
const ROOM = { x0: -7, x1: 7, z0: -5, z1: 12.5, h: 3.3 };
const PI2 = Math.PI / 2;

function buildWorld() {
  const B = new Builder();
  const W = MAT;
  const A = (geo, m, mat) => B.add(geo, m, mat);
  const P = (x, y, z, rx) => M4.trs(x, y, z, rx || 0, 0, 0);

  /* ---- shell ---- */
  A(plane(14, 8.0, 10, 6), P(0, 0.001, -1.0), W.tile);            // kitchen floor
  A(plane(14, 9.5, 10, 7), P(0, 0.002, 7.75), W.floor);           // dining floor
  A(plane(14, 17.5, 8, 10), P(0, 3.3, 3.75, Math.PI), W.concrete); // ceiling
  A(plane(14, 3.3, 8, 2), P(0, 1.65, -4.99, PI2), W.tile);       // back wall lower
  A(plane(14, 0.9, 8, 1), P(0, 2.85, -4.99, PI2), W.plaster);    // back wall upper
  // side walls: stand the XZ plane up about Z so the normal faces -X (into the room)
  for (const sx of [-6.99, 6.99]) {
    A(plane(3.3, 17.5, 2, 10), M4.trs(sx, 1.65, 3.75, 0, 0, PI2), W.plaster);
    A(plane(1.1, 17.5, 1, 10), M4.trs(sx + (sx < 0 ? 0.02 : -0.02), 1.1, 3.75, 0, 0, PI2), W.wood);
  }
  // ceiling beams over kitchen
  for (const x of [-5, -2.5, 0, 2.5, 5]) B.rbox(0.16, 0.18, 8.2, 0.04, x, 3.2, -0.9, 0, 0, 0, W.steelDark, 2);
  // ceiling tile grid
  for (let x = -6; x <= 6; x += 2) B.box(0.05, 0.02, 9.2, x, 3.28, 7.7, 0, 0, 0, W.steelDark, 1);
  for (let z = 4.5; z <= 12; z += 2) B.box(13.9, 0.02, 0.05, 0, 3.28, z, 0, 0, 0, W.steelDark, 1);

  /* ---- front window wall (z=12.5) with mullions + entrance door ---- */
  const zW = 12.48;
  A(plane(14, 1.0, 8, 1), P(0, 0.5, zW, -PI2), W.wood);      // knee wall
  A(plane(14, 0.55, 8, 1), P(0, 2.98, zW, -PI2), W.plaster); // header
  for (let x = -6.9; x <= 6.9; x += 1.35) B.box(0.07, 2.5, 0.1, x, 1.75, zW, 0, 0, 0, W.steelDark, 1);
  B.box(13.9, 0.1, 0.14, 0, 1.02, zW, 0, 0, 0, W.steelDark, 1);
  B.box(13.9, 0.1, 0.14, 0, 2.5, zW, 0, 0, 0, W.steelDark, 1);
  // door frame + glass door
  B.box(0.12, 2.5, 0.24, -5.2, 1.75, zW, 0, 0, 0, W.chrome, 1);
  B.box(0.12, 2.5, 0.24, -3.7, 1.75, zW, 0, 0, 0, W.chrome, 1);
  B.box(1.5, 0.12, 0.24, -4.45, 2.94, zW, 0, 0, 0, W.chrome, 1);
  B.rbox(1.44, 1.85, 0.05, 0.03, -4.45, 1.05, zW - 0.02, 0, 0, 0, W.glass, 2);
  B.box(0.05, 0.7, 0.05, -3.86, 1.1, zW - 0.09, 0, 0, 0, W.chrome, 1);
  // door mat
  B.box(1.5, 0.02, 1.0, -4.45, 0.012, 11.9, 0, 0, 0, W.black, 1);

  /* ---- exterior backdrop: dusk street ---- */
  A(plane(46, 18, 1, 1), M4.trs(0, 7, 19.5, -PI2, 0, 0), W.sky);

  /* ---- kitchen back line: cabinets, worktop, shelf ---- */
  B.rbox(11.4, 0.86, 0.92, 0.02, 0, 0.45, -4.06, 0, 0, 0, W.steel, 2);
  B.box(11.4, 0.07, 1.0, 0, 0.91, -4.02, 0, 0, 0, W.steel, 1);
  B.box(11.4, 0.1, 0.1, 0, 0.98, -3.56, 0, 0, 0, W.chrome, 1);   // front lip
  B.box(11.2, 0.05, 0.06, 0, 0.12, -3.6, 0, 0, 0, W.steelDark, 1); // kick
  for (let i = 0; i < 12; i++) B.box(0.9, 0.62, 0.04, -5.2 + i * 0.95, 0.5, -3.59, 0, 0, 0, W.steelDark, 1);
  // wall shelf + plates
  B.box(11.2, 0.05, 0.34, 0, 1.92, -4.82, 0, 0, 0, W.steel, 1);
  for (let i = 0; i < 9; i++) {
    A(lathe([[0, 0], [0.11, 0.005], [0.12, 0.02], [0.1, 0.03], [0.03, 0.028], [0, 0.026]], 18), M4.trs(-5 + i * 0.28, 1.95, -4.82), W.ceramic);
  }
  // bun tray
  B.box(0.6, 0.05, 0.42, -4.7, 0.96, -3.62, 0, 0, 0, W.steel, 1);
  for (let i = 0; i < 5; i++) A(sph(0.075, 0.05, 0.075, 14, 8), M4.trs(-4.86 + (i % 3) * 0.15, 1.0, -3.7 + Math.floor(i / 3) * 0.13), W.bread);

  /* ---- grill station ---- */
  const gx0 = -3.3;
  B.rbox(1.5, 0.26, 0.78, 0.02, gx0, 1.05, -3.72, 0, 0, 0, W.steelDark, 2);
  B.box(1.36, 0.03, 0.6, gx0, 1.18, -3.72, 0, 0, 0, W.black, 1);
  for (let i = 0; i < 9; i++) B.box(0.02, 0.02, 0.6, gx0 - 0.64 + i * 0.16, 1.2, -3.72, 0, 0, 0, W.steelDark, 1);
  B.box(0.9, 0.1, 0.14, gx0, 1.28, -3.96, 0, 0, 0, W.steel, 1);   // back ledge
  for (let i = 0; i < 3; i++) A(sph(0.032, 0.032, 0.032, 10, 6), M4.trs(gx0 - 0.4 + i * 0.4, 1.08, -3.36), W.chrome);
  // hood + filters + heat lamp
  B.rbox(1.9, 0.62, 1.0, 0.03, gx0, 2.55, -3.85, 0, 0, 0, W.steel, 2);
  for (let i = 0; i < 3; i++) B.box(0.5, 0.34, 0.03, gx0 - 0.55 + i * 0.55, 2.5, -3.37, 0, 0, 0, W.steelDark, 1);
  B.box(1.7, 0.03, 0.16, gx0, 1.86, -3.55, 0, 0, 0, W.led, 1);
  B.box(0.05, 0.7, 0.05, gx0, 2.2, -3.5, 0, 0, 0, W.steel, 1);

  /* ---- fryer ---- */
  const fx = -1.55;
  B.rbox(1.1, 0.42, 0.8, 0.02, fx, 1.12, -3.72, 0, 0, 0, W.steel, 2);
  B.box(0.9, 0.06, 0.54, fx, 1.34, -3.72, 0, 0, 0, W.grease, 1);
  B.box(0.96, 0.03, 0.6, fx, 1.31, -3.72, 0, 0, 0, W.steel, 1);
  for (const s of [-0.24, 0.24]) {
    B.box(0.34, 0.02, 0.3, fx + s, 1.37, -3.72, 0, 0, 0, W.black, 1);
    B.box(0.03, 0.5, 0.03, fx + s, 1.6, -3.42, 0, 0, 0, W.steelDark, 1);
    B.box(0.16, 0.04, 0.05, fx + s, 1.87, -3.4, 0, 0, 0, W.black, 1);
  }
  B.box(0.9, 0.1, 0.12, fx, 0.99, -3.4, 0, 0, 0, W.steel, 1);
  B.box(0.22, 0.16, 0.1, fx + 0.38, 1.2, -3.3, 0, 0, 0, W.black, 1);
  // heat lamp bar over fryer
  B.box(1.0, 0.04, 0.12, fx, 1.95, -3.6, 0, 0, 0, W.led, 1);

  /* ---- assembly board + toppings ---- */
  const bx = 0.1;
  B.box(1.0, 0.05, 0.62, bx, 0.97, -3.7, 0, 0, 0, W.wood, 1);
  B.box(0.94, 0.012, 0.56, bx, 1.0, -3.7, 0, 0, 0, W.paper, 1);
  B.box(0.5, 0.14, 0.2, bx + 0.62, 1.0, -3.72, 0, 0, 0, W.steel, 1); // topping rail
  for (let i = 0; i < 3; i++) {
    const tx = bx + 0.42 + i * 0.17;
    B.box(0.15, 0.1, 0.16, tx, 1.08, -3.72, 0, 0, 0, W.steel, 1);
    const c = [W.cheese, W.lettuce, W.tomato][i];
    B.box(0.13, 0.04, 0.14, tx, 1.13, -3.72, 0, 0, 0, c, 1);
  }
  // ketchup / mustard squeeze bottles + towel
  A(lathe([[0, 0], [0.035, 0], [0.037, 0.16], [0.02, 0.22], [0.012, 0.24], [0, 0.24]], 14), M4.trs(bx - 0.5, 1.0, -3.85), W.tomato);
  A(lathe([[0, 0], [0.035, 0], [0.037, 0.16], [0.02, 0.22], [0.012, 0.24], [0, 0.24]], 14), M4.trs(bx - 0.38, 1.0, -3.85), W.fries);
  B.box(0.26, 0.03, 0.2, bx - 0.62, 1.0, -3.66, 0, 0.3, 0, W.towel, 1);

  /* ---- drink tower ---- */
  const dx = 2.55;
  B.rbox(0.78, 0.2, 0.6, 0.03, dx, 1.0, -3.72, 0, 0, 0, W.steel, 2);
  B.rbox(0.46, 0.9, 0.42, 0.05, dx, 1.5, -3.9, 0, 0, 0, W.black, 2);
  for (let i = 0; i < 3; i++) {
    const tx = dx - 0.15 + i * 0.15;
    B.box(0.07, 0.3, 0.08, tx, 1.55, -3.68, 0, 0, 0, W.chrome, 1);
    B.box(0.05, 0.06, 0.05, tx, 1.36, -3.66, 0, 0, 0, W.black, 1);
    B.box(0.06, 0.06, 0.02, tx, 1.78, -3.6, 0, 0, 0, i == 0 ? W.neon : W.led, 1);
  }
  B.box(0.62, 0.06, 0.4, dx, 1.02, -3.62, 0, 0, 0, W.steelDark, 1); // drip tray
  // illuminated menu header on wall
  B.box(1.9, 0.7, 0.06, dx, 2.25, -4.9, 0, 0, 0, W.black, 1);
  B.box(1.76, 0.56, 0.02, dx, 2.25, -4.86, 0, 0, 0, W.sign, 1);

  /* ---- stainless splash panel behind the line ---- */
  B.box(9.4, 0.9, 0.03, -1.2, 1.4, -4.94, 0, 0, 0, W.steel, 2);
  B.box(9.4, 0.04, 0.05, -1.2, 1.86, -4.92, 0, 0, 0, W.chrome, 1);
  for (let i = 0; i < 5; i++) B.box(0.9, 0.86, 0.012, -5.0 + i * 1.95, 1.4, -4.97, 0, 0, 0, W.steelDark, 1);
  // pass-through shelf with stacked takeaway boxes
  for (let i = 0; i < 6; i++) B.box(0.22, 0.05, 0.16, -4.9, 1.19 + i * 0.052, -3.95, 0, 0.2 * i, 0, W.paper, 1);
  B.box(0.3, 0.18, 0.2, -4.6, 1.06, -3.9, 0, -.1, 0, W.paper, 1);
  // grease tray + tools under the grill
  B.box(0.6, 0.12, 0.3, gx0 + 0.35, 0.94, -3.55, 0, 0, 0, W.grease, 1);
  B.box(0.04, 0.34, 0.04, gx0 - 0.5, 1.26, -3.5, 0, 0, 0, W.chrome, 1);

  /* ---- back wall dressing: ticket rail, clock, knife strip, boxes ---- */
  B.box(3.0, 0.035, 0.035, -0.5, 1.74, -4.6, 0, 0, 0, W.chrome, 1);
  for (let i = 0; i < 4; i++) {
    const tx2 = -1.7 + i * 0.52, rw = (i % 2 ? 0.12 : -0.09);
    B.box(0.0001, 0.0001, 0.0001, 0, 0, 0, 0, 0, 0, W.black, 1);
    A(box(0.2, 0.26, 0.004, 2, 2, 1), M4.trs(tx2, 1.57, -4.56, 0, 0, rw), W.paper);
    B.box(0.05, 0.05, 0.02, tx2, 1.72, -4.57, 0, 0, 0, W.steelDark, 1);
  }
  // wall clock
  A(lathe([[0, 0], [0.16, 0], [0.17, 0.02], [0.17, 0.05], [0.14, 0.06], [0, 0.06]], 26), M4.trs(-5.6, 2.28, -4.86, PI2, 0, 0), W.chrome);
  B.box(0.2, 0.015, 0.02, -5.6, 2.32, -4.79, 0, 0, 0.4, W.black, 1);
  B.box(0.13, 0.015, 0.02, -5.6, 2.36, -4.79, 0, 0, -1.2, W.black, 1);
  // knife strip + chef knives
  B.box(1.0, 0.05, 0.05, 3.9, 1.55, -4.86, 0, 0, 0, W.steelDark, 1);
  for (let i = 0; i < 4; i++) {
    B.box(0.03, 0.26, 0.012, 3.55 + i * 0.22, 1.4, -4.85, 0, 0, 0.05, W.chrome, 1);
    B.box(0.035, 0.1, 0.02, 3.55 + i * 0.22, 1.6, -4.85, 0, 0, 0.05, W.black, 1);
  }
  // storage shelf boxes + jugs over the line, right end
  B.box(2.0, 0.05, 0.36, 4.6, 2.0, -4.8, 0, 0, 0, W.steel, 1);
  B.rbox(0.34, 0.26, 0.24, 0.02, 3.9, 2.16, -4.8, 0, 0.1, 0, W.paper, 2);
  B.rbox(0.34, 0.26, 0.24, 0.02, 4.3, 2.16, -4.8, 0, -0.15, 0, W.paper, 2);
  A(lathe([[0, 0], [0.1, 0], [0.11, 0.3], [0.06, 0.34], [0.05, 0.36], [0, 0.36]], 16), M4.trs(4.9, 2.03, -4.8), W.oil);
  A(lathe([[0, 0], [0.1, 0], [0.11, 0.3], [0.06, 0.34], [0.05, 0.36], [0, 0.36]], 16), M4.trs(5.15, 2.03, -4.8), W.oil);
  // sanitizer bucket + mop handle behind the line
  A(lathe([[0, 0], [0.16, 0], [0.17, 0.3], [0.15, 0.31], [0, 0.29]], 16), M4.trs(-5.9, 0, -3.2), W.paper);
  B.box(0.04, 1.4, 0.04, -5.9, 0.7, -3.05, 0.12, 0, 0, W.wood, 1);

  /* ---- expo: cups, lids, bags, register on front counter ---- */
  for (let i = 0; i < 5; i++) A(lathe([[0, 0], [0.032, 0], [0.042, 0.11], [0.044, 0.115]], 14), M4.trs(1.7 + (i % 3) * 0.1, 1.12, -2.7 + Math.floor(i / 3) * 0.12), W.paper);
  for (let i = 0; i < 4; i++) A(lathe([[0, 0], [0.04, 0], [0.043, 0.02], [0, 0.02]], 12), M4.trs(2.2 + (i % 2) * 0.1, 1.12, -2.7 + Math.floor(i / 2) * 0.1), W.chrome);

  /* ---- front service counter ---- */
  B.rbox(11.4, 1.02, 0.9, 0.03, 0, 0.53, 2.9, 0, 0, 0, W.steel, 2);
  B.box(11.6, 0.09, 1.04, 0, 1.08, 2.9, 0, 0, 0, W.wood, 1);
  B.box(11.5, 0.12, 0.12, 0, 0.14, 2.5, 0, 0, 0, W.steelDark, 1);
  for (let i = 0; i < 11; i++) B.box(1.0, 0.7, 0.03, -5 + i * 1.02, 0.62, 3.35, 0, 0, 0, W.steelDark, 1);
  // point-of-sale terminal
  B.rbox(0.42, 0.3, 0.36, 0.03, 3.4, 1.28, 2.95, 0, 0.2, 0, W.black, 2);
  B.box(0.34, 0.22, 0.02, 3.4, 1.32, 2.76, -0.3, 0.2, 0, W.led, 1);
  B.box(0.34, 0.03, 0.24, 3.4, 1.14, 2.98, 0.1, 0.2, 0, W.steelDark, 1);
  // tray stack + napkins
  for (let i = 0; i < 5; i++) B.box(0.5, 0.02, 0.36, 1.9, 1.14 + i * 0.022, 3.1, 0, 0.25, 0, W.wood, 1);
  B.box(0.16, 0.16, 0.14, 0.9, 1.2, 2.9, 0, 0.2, 0, W.black, 1);
  // counter dressing: napkins, sauces, menu cards, bell, tip jar
  A(lathe([[0, 0], [0.045, 0], [0.048, 0.11], [0.044, 0.115], [0, 0.113]], 16), M4.trs(-0.2, 1.13, 2.62), W.chrome);
  A(lathe([[0, 0], [0.042, 0], [0.044, 0.09], [0.04, 0.092], [0, 0.09]], 16), M4.trs(-0.34, 1.13, 2.62), W.tomato);
  B.rbox(0.13, 0.14, 0.13, 0.015, 2.05, 1.2, 2.62, 0, 0.15, 0, W.steel, 2);
  B.box(0.12, 0.03, 0.12, 2.05, 1.275, 2.62, 0, 0.15, 0, W.paper, 1);
  for (let i = 0; i < 3; i++) B.box(0.15, 0.21, 0.005, -1.7 + i * 0.2, 1.22, 2.62, -0.25, 0.1, 0, W.paper, 1);
  A(lathe([[0, 0], [0.06, 0], [0.065, 0.12], [0.058, 0.13], [0.03, 0.12], [0.025, 0.1], [0, 0.1]], 18), M4.trs(2.3, 1.13, 2.66), W.glass);
  B.box(0.05, 0.02, 0.05, 2.3, 1.11, 2.66, 0, 0, 0, W.chrome, 1);
  A(lathe([[0, 0], [0.05, 0], [0.055, 0.02], [0.03, 0.045], [0, 0.046]], 16), M4.trs(0.1, 1.13, 2.66), W.chrome);
  B.box(0.04, 0.03, 0.04, 0.1, 1.17, 2.66, 0, 0, 0, W.chrome, 1);
  // sneeze guard posts
  for (const px of [-1.4, 1.6]) B.box(0.05, 0.5, 0.05, px, 1.5, 3.2, 0, 0, 0, W.chrome, 1);
  A(box(3.0, 0.02, 0.06, 4, 1, 1), M4.trs(-0.1, 1.75, 3.2), W.glass);

  /* ---- dining: tables, chairs, booths, pendants ---- */
  function chair(x, z, ry) {
    const m = (px, py, pz, rx, s) => M4.trs(x, 0, z, 0, ry, 0);
    const C = (w, h, d, ox, oy, oz, mat, rx) => B.add(box(w, h, d, 2, 2, 2), M4.mul(M4.trs(x, 0, z, 0, ry, 0), M4.trs(ox, oy, oz, rx || 0, 0, 0)), mat);
    C(0.44, 0.06, 0.44, 0, 0.46, 0, W.vinyl);
    C(0.42, 0.5, 0.06, 0, 0.72, -0.2, W.vinyl, -0.08);
    for (const sx of [-0.17, 0.17]) for (const sz of [-0.17, 0.17]) C(0.035, 0.46, 0.035, sx, 0.23, sz, W.steelDark);
  }
  function table(x, z, r, h) {
    A(lathe([[0, 0], [0.06, 0], [0.05, 0.02], [0.045, h - 0.03], [r, h - 0.03], [r, h], [r - 0.02, h + 0.02], [0, h + 0.02]], 26), M4.trs(x, 0, z), W.wood);
    B.box(0.4, 0.04, 0.4, x, 0.02, z, 0, 0, 0, W.steelDark, 1);
  }
  const tables = [[-4.3, 6.2], [-4.3, 8.9], [4.3, 6.2], [4.3, 8.9], [0, 7.4]];
  for (const [tx, tz] of tables) {
    table(tx, tz, 0.42, 0.76);
    chair(tx - 0.75, tz, PI2); chair(tx + 0.75, tz, -PI2);
    if (Math.abs(tx) > 2) { chair(tx, tz - 0.75, Math.PI); chair(tx, tz + 0.75, 0); }
    // pendant lamp
    B.box(0.02, 0.75, 0.02, tx, 2.8, tz, 0, 0, 0, W.steelDark, 1);
    A(lathe([[0.03, 0.24], [0.16, 0.16], [0.24, 0.02], [0.24, 0]], 22), M4.trs(tx, 2.42, tz), W.steelDark);
    A(lathe([[0.02, 0.2], [0.1, 0.14], [0.16, 0.03], [0.16, 0.01], [0, 0.01]], 20), M4.trs(tx, 2.42, tz), W.lamp);
    // table props
    B.box(0.1, 0.16, 0.1, tx + 0.12, 0.85, tz + 0.06, 0, 0, 0, W.tomato, 1);
    A(lathe([[0, 0], [0.075, 0.005], [0.08, 0.015], [0.06, 0.02]], 16), M4.trs(tx - 0.14, 0.78, tz - 0.1), W.ceramic);
  }
  // booths along walls
  for (const side of [-1, 1]) {
    for (const tz of [6.2, 8.9]) {
      const bx2 = side * 6.3;
      B.rbox(0.55, 0.45, 1.9, 0.05, bx2 - side * 0.35, 0.23, tz, 0, 0, 0, W.bench, 2);
      B.rbox(0.18, 0.75, 1.9, 0.06, bx2 + side * 0.1, 0.75, tz, 0, 0, 0, W.vinyl, 2);
      B.rbox(0.55, 0.45, 1.9, 0.05, bx2 - side * 1.55, 0.23, tz, 0, 0, 0, W.bench, 2);
      B.rbox(0.18, 0.75, 1.9, 0.06, bx2 - side * 1.85, 0.75, tz, 0, 0, 0, W.vinyl, 2);
      B.box(1.1, 0.06, 0.9, bx2 - side * 0.95, 0.75, tz, 0, 0, 0, W.wood, 1);
    }
  }
  // neon sign on side wall
  const nM = M4.trs(-6.9, 2.2, 6.2, 0, PI2, 0);
  A(torus(0.36, 0.025, 26, 8), nM, W.neon);
  A(box(1.3, 0.05, 0.05, 1, 1, 1), M4.mul(nM, M4.trs(0, -0.18, 0)), W.neon);
  A(box(0.05, 0.5, 0.05, 1, 1, 1), M4.mul(nM, M4.trs(-0.3, -0.35, 0)), W.neon);
  // plant in corner
  A(lathe([[0, 0], [0.16, 0], [0.2, 0.3], [0.19, 0.32], [0.16, 0.3], [0, 0.28]], 16), M4.trs(5.9, 0, 11.4), W.wood);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, rr = 0.15 + (i % 3) * 0.12;
    A(sph(0.16, 0.22, 0.16, 10, 7), M4.trs(5.9 + Math.cos(a) * rr, 0.55 + (i % 4) * 0.2, 11.4 + Math.sin(a) * rr), W.green);
  }
  // trash bin behind player + floor mat
  A(lathe([[0, 0], [0.24, 0], [0.26, 0.72], [0.24, 0.74], [0, 0.72]], 18), M4.trs(4.8, 0, -2.9), W.steelDark);
  B.box(1.6, 0.02, 0.9, 0, 0.012, 0.4, 0, 0, 0, W.rubber, 1);
  // wall art
  for (let i = 0; i < 3; i++) {
    B.box(0.9, 1.1, 0.04, -6.94, 1.9, 4.6 + i * 2.2, 0, PI2, 0, W.steelDark, 1);
    B.box(0.78, 0.98, 0.02, -6.9, 1.9, 4.6 + i * 2.2, 0, PI2, 0, i % 2 ? W.wood : W.plaster, 1);
  }

  /* ---- window bench + jukebox in the dining room ---- */
  B.rbox(6.0, 0.44, 0.5, 0.05, 1.6, 0.22, 11.9, 0, 0, 0, W.bench, 2);
  B.rbox(6.0, 0.5, 0.16, 0.06, 1.6, 0.72, 12.2, 0, 0, 0, W.vinyl, 2);
  for (const tx of [-0.4, 1.6, 3.6]) {
    A(lathe([[0, 0], [0.05, 0], [0.045, 0.02], [0.045, 0.68], [0.36, 0.68], [0.36, 0.72], [0.34, 0.745], [0, 0.745]], 22), M4.trs(tx, 0, 11.4), W.wood);
    B.box(0.34, 0.035, 0.34, tx, 0.02, 11.4, 0, 0, 0, W.steelDark, 1);
    B.box(0.1, 0.16, 0.1, tx + 0.1, 0.82, 11.4, 0, 0, 0, W.tomato, 1);
    A(lathe([[0, 0], [0.07, 0.004], [0.075, 0.012], [0.05, 0.016]], 14), M4.trs(tx - 0.1, 0.75, 11.35), W.ceramic);
  }
  // jukebox
  B.rbox(0.9, 1.5, 0.5, 0.14, 6.1, 0.75, 10.2, 0, -0.5, 0, W.wood, 3);
  B.box(0.72, 0.5, 0.03, 6.0, 1.05, 9.96, 0, -0.5, 0, W.sign, 1);
  for (let i = 0; i < 5; i++) B.box(0.08, 0.4, 0.02, 5.75 + i * 0.12, 1.1, 9.94, 0, -0.5, 0.1, i % 2 ? W.neon : W.led, 1);
  B.box(0.9, 0.06, 0.52, 6.1, 1.52, 10.2, 0, -0.5, 0, W.chrome, 1);
  B.box(0.84, 0.12, 0.03, 6.05, 1.32, 9.95, 0, -0.5, 0, W.chrome, 1);

  const stations = [
    { id: 'grill', type: 'grill', x: gx0, y: 1.2, z: -3.72, r: 0.95, name: 'Grill' },
    { id: 'fryer', type: 'fryer', x: fx, y: 1.35, z: -3.72, r: 0.8, name: 'Fryer' },
    { id: 'board', type: 'board', x: bx, y: 1.05, z: -3.7, r: 0.72, name: 'Assembly board' },
    { id: 'toppings', type: 'toppings', x: bx + 0.55, y: 1.1, z: -3.7, r: 0.6, name: 'Toppings' },
    { id: 'buns', type: 'buns', x: -4.7, y: 1.0, z: -3.62, r: 0.6, name: 'Bun tray' },
    { id: 'soda', type: 'soda', x: dx, y: 1.45, z: -3.6, r: 0.8, name: 'Soda tower' },
    { id: 'trash', type: 'trash', x: 4.8, y: 0.6, z: -2.9, r: 0.75, name: 'Waste bin' },
    { id: 'serve', type: 'serve', x: 0.8, y: 1.2, z: 3.0, r: 1.7, name: 'Service counter' }
  ];
  return { B, stations };
}
