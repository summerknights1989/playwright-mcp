      function drawWalker(e, cam) {
        if (e.species) {
          if (e.x - cam < -60 || e.x - cam > scene.width + 60) return;
          const shotWindup = e.intent === 'shot';
          const chargeWindup = e.intent === 'charge';
          const k = e.intent ? clamp(1 - e.windup / e.windupMax, 0, 1) : 0;
          const face = e.dir >= 0 ? 1 : -1;
          // The body is hand-pixelled at 26x30 and drawn through a scale, anchored at the feet.
          const S = SPECIES[e.species].scale || 1;
          const H = SPECIES[e.species].h;
          const anchorX = Math.round(e.x - cam);
          const anchorY = Math.round(e.y) + H;
          g.save();
          g.translate(anchorX, anchorY);
          g.scale(S, S);
          // Lean into the direction of travel (shear about the feet).
          const lean = clamp((e.mvx || 0) / 60, -1, 1) + (e.chargeTime > 0 ? e.chargeDir * .8 : 0);
          g.transform(1, 0, -lean * .09, 1, 0, 0);
          const ey = -30;
          const toLocalX = wx => (wx - e.x) / S;
          const toLocalY = wy => (wy - anchorY) / S;
          const toWorldY = ly => ly * S + anchorY;
          const x = -13;
          const step = e.intent || e.grounded === false ? 0 : Math.sin(visualTime * (e.chargeTime > 0 ? 22 : 10) + e.x * .08);
          const y = Math.round(ey - Math.abs(step)) + (chargeWindup ? Math.round(1 + k * 2) : 0);
          if (e.grounded !== false) rect(x + 2, Math.round(ey + 31), 22, 2, '#0a1425');
          if (e.chargeTime > 0) {
            g.save();
            g.globalAlpha = .45;
            for (let i = 1; i <= 3; i++)
              rect(face > 0 ? x - i * 6 : x + 26 + (i - 1) * 6, y + 8 + i * 4, 5, 2, i === 1 ? PAL.warm : '#7c5a4e');
            g.restore();
          }
          if (chargeWindup) {
            const cx = face > 0 ? x - 7 : x + 31;
            g.save();
            g.globalAlpha = .3 + k * .55;
            for (const [offset, color] of [[0, PAL.warm], [-4, '#9a6a4c']]) {
              const ox = cx + offset * face;
              rect(ox, y + 12, 2, 2, color);
              rect(ox + face * 2, y + 14, 2, 2, color);
              rect(ox, y + 16, 2, 2, color);
            }
            g.restore();
            rect(x + 4 + (Math.floor(visualTime * 20) * 7) % 18, Math.round(ey + 28), 2, 1, '#8b98a8');
          }
          if (e.grounded === false && !(e.flingTime > 0)) {
            const flame = Math.floor(visualTime * 30) % 2;
            for (const fx of [x + 4, x + 16]) {
              rect(fx + 1, y + 30, 4, 3 + flame, PAL.warm);
              rect(fx + 2, y + 33 + flame, 2, 2, '#fff0de');
            }
          }
          rect(x + 3, y + 25 + Math.max(0, step), 8, 5, '#17253a');
          rect(x + 15, y + 25 + Math.max(0, -step), 8, 5, '#17253a');
          rect(x + 4, y + 27 + Math.max(0, step), 6, 2, '#6d8191');
          rect(x + 16, y + 27 + Math.max(0, -step), 6, 2, '#6d8191');
          rect(x + 1, y + 9, 24, 17, '#111d30');
          rect(x + 3, y + 10, 20, 15, '#526479');
          rect(x + 5, y + 12, 16, 11, '#263d53');
          rect(x, y + 12, 5, 11, '#34475e');
          rect(x + 21, y + 12, 5, 11, '#34475e');
          rect(x + 2, y + 13, 3, 2, '#a5adb1');
          rect(x + 21, y + 13, 3, 2, '#a5adb1');
          rect(x + 4, y + 1, 18, 11, '#1b2d43');
          rect(x + 5, y + 2, 16, 8, '#798a9a');
          rect(x + 7, y + 3, 12, 3, '#b6bab6');
          rect(x + 5, y + 7, 16, 4, '#3c3044');
          // Visor: dim teal scan on patrol, amber once it has seen you, pulsing red when it means to
          // attack; a white blink the moment it notices you, and the bright end looks your way.
          const aware = e.awareness || 0;
          const visor = e.noticeT > .28 ? '#ffffff'
            : shotWindup ? (k > .82 ? (Math.floor(visualTime * 24) % 2 ? '#ffffff' : '#ffd1b8') : Math.floor(visualTime * 18) % 2 ? '#ffd1b8' : PAL.danger)
              : chargeWindup || e.chargeTime > 0 ? PAL.warm
                : aware === 2 ? (Math.sin(visualTime * 18 + e.x) > 0 ? '#ff7a74' : PAL.danger)
                  : aware === 1 ? '#f4b66f' : '#2f6f74';
          rect(x + 7, y + 8, 12, 2, visor);
          if (aware === 0 && !e.intent) rect(x + 7 + Math.floor((visualTime * 6 + e.x * .05) % 12), y + 8, 1, 2, '#7fe0d0');
          else if (!e.intent && e.noticeT <= .28) rect(face > 0 ? x + 16 : x + 7, y + 8, 3, 2, aware === 2 ? '#ffd1b8' : '#ffe6b0');
          const lamp = aware === 2 ? (Math.floor(visualTime * 8 + e.x) % 2 ? '#ff5a64' : '#5a2028') : aware === 1 ? '#f4b66f' : '#1b2d43';
          rect(x + 1, y + 11, 3, 1, lamp);
          rect(x + 22, y + 11, 3, 1, lamp);
          rect(x + 10, y + 15, 6, 7, '#101b2e');
          rect(x + 11, y + 16, 4, 5, '#d37770');
          rect(x + 12, y + 17, 2, 3, '#ffd4ae');
          rect(x + 5, y + 23, 16, 2, '#8e9caa');
          rect(x + 2, y + 20, 2, 4, '#202f45');
          rect(x + 22, y + 20, 2, 4, '#202f45');
          const mx = face > 0 ? x + 25 : x - 3;
          rect(mx, y + 14, 4, 4, '#1b2b40');
          rect(mx + (face > 0 ? 1 : 0), y + 15, 3, 2, '#5c2a3a');
          if (shotWindup) {
            const r = 1 + Math.round(k * 3);
            g.save();
            g.globalAlpha = .3 + k * .5;
            rect(mx + 2 - r, y + 16 - r, r * 2 + 1, r * 2, PAL.danger);
            // Energy gathering into the muzzle.
            for (let i = 0; i < 3; i++) {
              const a = visualTime * 9 + i * 2.1;
              const d = (1 - k) * 11 + 2;
              rect(mx + 2 + Math.cos(a) * d, y + 16 + Math.sin(a) * d * .7, 1, 1, '#ffd1b8');
            }
            // Aim line: dots tighten as the shot nears; locked and flashing white just before it fires.
            const aim = e.aimLock || robotAim(e, game.player, face);
            const locked = !!e.aimLock;
            const spacing = Math.max(3, Math.round(8 - k * 5));
            const len = 120 + k * 40;
            const lx = toLocalX(aim.mx);
            const ly = toLocalY(aim.my);
            for (let d = 10; d < len; d += spacing) {
              const py = ly + aim.uy * d / S;
              const wy = toWorldY(py);
              if (wy > FLOOR || wy < SHOT_TOP) break;
              g.globalAlpha = (.18 + k * .5) * (1 - d / len * .6);
              rect(lx + aim.ux * d / S, py, 1, 1, locked && Math.floor(visualTime * 24) % 2 ? '#ffffff' : '#ff5a64');
            }
            g.restore();
            rect(mx + 1, y + 15, 2, 2, k > .6 ? '#fff0de' : '#ff9d86');
          }
          if (chargeWindup) {
            // Floor chevrons mark the charge lane and its direction; they light up in turn.
            const dir = e.chargeDir || face;
            const fy = Math.round(ey + 30);
            g.save();
            g.globalAlpha = .18 + k * .25;
            rect(dir > 0 ? x + 26 : x - 80, fy - 1, 80, 1, '#ff5a64');
            for (let i = 0; i < 3; i++) {
              const on = k > i * .25;
              if (!on) continue;
              g.globalAlpha = Math.min(1, (k - i * .25) * 3) * (.55 + .45 * Math.sin(visualTime * 14 - i));
              const cx = Math.round(dir * (24 + i * 20));
              for (let j = 0; j < 3; j++) rect(cx + dir * (j < 2 ? j : 0) - (dir < 0 ? 1 : 0), fy - 5 + j * 2, 2, 2, '#ff5a64');
              rect(cx + dir * 2 - (dir < 0 ? 1 : 0), fy - 3, 2, 2, '#ffd1b8');
            }
            g.restore();
            if (Math.floor(visualTime * 20) % 3 === 0) {
              const bx = dir > 0 ? x + 1 : x + 22;
              rect(bx, y + 28, 3, 2, PAL.warm);
              rect(bx + 1, y + 30, 1, 1, '#fff0de');
            }
          }
          const sp = SPECIES[e.species];
          if (sp.infected) {
            // Infection: tar growths over the head and shoulder, a violet eye in the growth, a slow drip.
            rect(x + 3, y + 1, 7, 5, '#0c0a14');
            rect(x + 4, y + 2, 5, 3, '#1d1830');
            rect(x + 19, y + 9, 7, 6, '#0c0a14');
            rect(x + 20, y + 10, 5, 4, '#1d1830');
            rect(x + 22, y + 11, 2, 2, Math.sin(visualTime * 5 + e.x) > 0 ? PAL.alien : '#6a4a9a');
            rect(x + 8, y + 23, 2, 3 + Math.floor((visualTime * 2 + e.x * .1) % 3), '#1d1830');
            rect(x + 5, y + 4, 2, 1, '#6d5486');
          }
          if (sp.armored) {
            // Warden: a riot plate held in front; shots that land on it mostly spark off.
            const sx = face > 0 ? x + 24 : x - 4;
            rect(sx, y + 5, 6, 24, '#0e1828');
            rect(sx + 1, y + 6, 4, 22, '#8a9db1');
            rect(sx + 1, y + 6, 4, 2, '#f4c24f');
            rect(sx + 1, y + 26, 4, 2, '#f4c24f');
            rect(sx + 2, y + 13, 2, 5, '#1b2d43');
            rect(sx + (face > 0 ? 1 : 4), y + 8, 1, 18, '#c9d2dc');
            rect(x + 7, y + 2, 12, 1, '#f4c24f');
          }
          g.restore();
          return;
        }
        const x = Math.round(e.x - 9 - cam);
        const step = Math.sin(visualTime * 11 + e.x * .1);
        const y = Math.round(e.y - Math.abs(step));
        if (x < -24 || x > scene.width + 24) return;
        rect(x + 1, y + 14 + Math.max(0, step), 5, 3, '#25354a');
        rect(x + 12, y + 14 + Math.max(0, -step), 5, 3, '#25354a');
        rect(x + 2, y + 3, 14, 11, '#6c687e');
        rect(x + 4, y + 2, 10, 9, '#ad97a1');
        rect(x + 4, y + 2, 10, 1, '#ded0c7');
        rect(x + 3, y + 7, 13, 4, '#35374f');
        rect(x + 5, y + 5, 3, 2, PAL.danger);
        rect(x + 11, y + 5, 3, 2, Math.sin(visualTime * 4 + e.x) > -.6 ? PAL.danger : '#512f49');
        rect(x + 7, y, 4, 2, '#52546c');
        rect(x + 8, y - 2, 2, 2, '#d0bac2');
        rect(x + (e.dir > 0 ? 15 : 0), y + 8, 3, 4, '#b07c7c');
      }

      // A dome of tar: wide flat bottom, round top. Rows are drawn bottom-up.
      function dome(cx, bottom, w, h, color, up = true) {
        for (let r = 0; r < h; r++) {
          const t = r / h;
          const span = Math.max(1, Math.round(w / 2 * Math.sqrt(1 - t * t)));
          rect(cx - span, up ? bottom - 1 - r : bottom + r, span * 2, 1, color);
        }
      }
      function slimeEye(aware, noticeT, big) {
        if (noticeT > .28) return '#ffffff';
        return aware === 2 ? (Math.sin(visualTime * 14) > 0 ? '#f0e4ff' : PAL.alien) : aware === 1 ? PAL.alien : big ? '#7a58b0' : '#6a4a9a';
      }
      // Liquid tar: a dome built from columns whose heights slosh with three layered waves, a dark rim,
      // an inner sheen, rising bubbles that pop at the surface, and drips hanging off the underside.
      // dir = 1 grows up from `base` (floor slimes); dir = -1 hangs down from it (ceiling slimes).
      function tarBody(cx, base, w, h, t, seed, dir = 1, c = {}) {
        const rim = c.rim || '#05040a';
        const body = c.body || '#12101c';
        const sheen = c.sheen || '#1d1830';
        const gloss = c.gloss || '#3a2f55';
        const half = w / 2;
        const n = Math.ceil(half) + 2;
        const cols = [];
        for (let i = -n; i <= n; i++) {
          const nx = i / half;
          if (Math.abs(nx) > 1.1) { cols.push(0); continue; }
          const dome = Math.sqrt(Math.max(0, 1 - nx * nx * .9));
          const lump = 1 + .17 * Math.sin(nx * 6.5 + t * 2.6 + seed) + .11 * Math.sin(nx * 11 - t * 4.3 + seed * 1.7) + .06 * Math.sin(t * 7.1 + i * 1.3 + seed);
          cols.push(Math.max(1, Math.round(h * dome * lump)));
        }
        const x0 = cx - n;
        const top = ch => (dir > 0 ? base - ch : base);
        cols.forEach((ch, k) => { if (ch) rect(x0 + k - 1, top(ch + 1) - (dir > 0 ? 0 : 0), 3, ch + 1, rim); });
        cols.forEach((ch, k) => { if (ch) rect(x0 + k, top(ch), 1, ch, body); });
        cols.forEach((ch, k) => {
          const nx = (k - n) / half;
          if (ch > 2 && nx < .35 && nx > -.9) rect(x0 + k, dir > 0 ? base - ch + 1 : base + 1, 1, Math.max(1, Math.round(ch * .55)), sheen);
        });
        // Gloss on the lump nearest the light, bubbles inside, drips below.
        let peak = 0;
        for (let k = 0; k < cols.length; k++) if (cols[k] > cols[peak] && (k - n) / half < .2) peak = k;
        rect(x0 + peak - 1, top(cols[peak]) + (dir > 0 ? 1 : cols[peak] - 2), 2, 1, gloss);
        for (let j = 0; j < 3; j++) {
          const k = n + Math.round(Math.sin(seed * 3.1 + j * 2.4) * half * .6);
          const ch = cols[k] || 0;
          if (ch < 4) continue;
          const ph = (t * (.7 + j * .15) + seed * .37 + j * .41) % 1;
          const by = dir > 0 ? base - 1 - Math.round(ph * (ch - 2)) : base + 1 + Math.round(ph * (ch - 2));
          if (ph > .88) {
            rect(x0 + k - 1, by, 3, 1, gloss);
            rect(x0 + k, by - dir, 1, 1, gloss);
          } else rect(x0 + k, by, 1, 1, ph > .5 ? gloss : sheen);
        }
        for (const side of [-.62, .58]) {
          const k = n + Math.round(side * half);
          const len = 1 + Math.round(1.5 + 1.5 * Math.sin(t * 1.9 + seed + side * 4));
          const dy = dir > 0 ? base : base + (cols[k] || 0);
          rect(x0 + k, dir > 0 ? dy : dy, 1, len * (dir > 0 ? 0 : 1) + (dir > 0 ? 0 : 0), sheen);
          if (dir < 0) rect(x0 + k, dy + len - 1, 1, 1, rim);
          if (dir > 0 && len > 2) rect(x0 + k + (side > 0 ? 1 : -1), base - 1, 1, 1, sheen);
        }
        return { cols, x0, n };
      }
      function slimeEyeAt(shape, nx, base, dir, frac) {
        const k = shape.n + Math.round(nx * (shape.cols.length - 2 * shape.n) / 2);
        const ch = shape.cols[Math.max(0, Math.min(shape.cols.length - 1, k))] || 2;
        return [shape.x0 + Math.max(0, Math.min(shape.cols.length - 1, k)), dir > 0 ? base - Math.round(ch * frac) : base + Math.round(ch * frac)];
      }
      function drawSlime(e, cam) {
        const sp = SPECIES[e.species];
        const x = Math.round(e.x - cam);
        if (x < -40 || x > scene.width + 40) return;
        const bottom = Math.round(e.y + sp.h);
        const t = visualTime;
        const seed = e.x * .013 + (e.room || 0);
        const windSpit = e.intent === 'spit' ? clamp(1 - e.windup / e.windupMax, 0, 1) : 0;
        const windPounce = e.intent === 'pounce' ? clamp(1 - e.windup / e.windupMax, 0, 1) : 0;
        const air = !e.grounded;
        const squash = Math.max(e.squash, windPounce * .6);
        const melt = e.deathK || 0;
        const w = Math.round(sp.w * (1 + squash * .35 + windSpit * .15 + melt * .25) * (air ? .86 : 1));
        const h = Math.max(2, Math.round(sp.h * (1 - squash * .4 + windSpit * .15) * (air ? 1.22 : 1) * (1 - melt * .95)));
        const jx = windPounce > .5 && Math.floor(t * 30) % 2 ? 1 : 0;
        const cx = x + jx;
        const eye = slimeEye(e.awareness || 0, e.noticeT || 0, sp.big);
        // Ground contact: a spreading tar pool and its shadow.
        if (e.grounded) {
          rect(x - w / 2 - 2, bottom + 1, w + 4, 2, '#0a1425');
          rect(x - w / 2 - 1 - Math.round(squash * 2), bottom, w + 2 + Math.round(squash * 4), 1, '#05040a');
        }
        const shape = tarBody(cx, bottom, w, h, t, seed, 1);
        const drift = Math.sin(t * .9 + seed) * .12;
        if (sp.hunter) {
          for (let i = 0; i < 4; i++) {
            const [sx, sy] = slimeEyeAt(shape, -.5 + i * .3 - e.dir * .15, bottom, 1, 1);
            rect(sx, sy - 3 + Math.abs(i - 1.5) * .8, 2, 3, i % 2 ? '#6d5486' : '#2a2340');
          }
          const [ex, ey] = slimeEyeAt(shape, e.dir * .25 + drift, bottom, 1, .62);
          rect(ex - 2, ey - 1, 6, 3, '#05040a');
          rect(ex - 1, ey, 4, 1, e.awareness === 2 ? '#ff8ad6' : eye);
        } else if (sp.big) {
          for (const [nx, frac, sz] of [[-.45 + drift, .5, 3], [.1 - drift, .66, 2], [.45, .4, 2]]) {
            const [ex, ey] = slimeEyeAt(shape, nx, bottom, 1, frac);
            rect(ex, ey, sz, sz, eye);
            if (sz === 3) rect(ex + 1, ey + 1, 1, 1, '#1d1830');
          }
        } else {
          // Mismatched eyes that drift across the surface: never quite where they were.
          const [ax, ay] = slimeEyeAt(shape, -.3 * e.dir + drift, bottom, 1, .6);
          const [bx, by] = slimeEyeAt(shape, .25 * e.dir - drift, bottom, 1, .7);
          rect(ax, ay, 2, 2, eye);
          rect(bx, by, 3, 3, eye);
          rect(bx + 1, by + 1, 1, 1, '#1d1830');
        }
        const spikeK = e.intent === 'spike' ? clamp(1 - e.windup / e.windupMax, 0, 1) : e.spikeT > 0 ? 1 : 0;
        if (spikeK > 0) {
          // Spikes grow out of the surface during the windup and stand fully out while they hurt.
          const out = e.spikeT > 0 ? 1 : spikeK * .5;
          for (let i = 0; i < 7; i++) {
            const a = Math.PI + i * Math.PI / 6;
            const bx = cx + Math.cos(a) * w * .42;
            const by = bottom - Math.abs(Math.sin(a)) * h * .85;
            const len = (6 + (i % 2) * 4) * out;
            fillPoly([[bx - 2, by + 1], [bx + 2, by + 1], [bx + Math.cos(a) * len, by + Math.sin(a) * len]], '#05040a');
            fillPoly([[bx - 1, by], [bx + 1, by], [bx + Math.cos(a) * len * .8, by + Math.sin(a) * len * .8]], e.spikeT > 0 ? '#6d5486' : '#1d1830');
          }
        }
        if (e.intent === 'pounce' && windPounce > .5) {
          // Where the pounce lands: a tar-violet chevron on the floor.
          const landX = clamp(e.x + clamp(((game.player.x + 8) - e.x) / .7, -115, 115) * .7, e.lo, e.hi) - cam;
          g.save();
          g.globalAlpha = .6;
          fillPoly([[landX - 6, bottom - 1], [landX + 6, bottom - 1], [landX, bottom - 7]], PAL.alien);
          g.restore();
        }
        if (windSpit > 0) {
          // The mouth tears open on the side facing you and fills with violet light.
          const [mx, my] = slimeEyeAt(shape, e.dir * .5, bottom, 1, .45);
          rect(mx - 2, my, 5, 2 + Math.round(windSpit * 2), '#05040a');
          g.save();
          g.globalAlpha = .4 + windSpit * .6;
          rect(mx - 1, my + 1, 3, 1 + Math.round(windSpit * 2), PAL.alien);
          g.restore();
          if (e.lob && windSpit > .76) {
            g.save();
            g.globalAlpha = .5;
            for (let k = 1; k <= 8; k++) {
              const tt = e.lob.tf * k / 8;
              rect(e.x + e.lob.vx * tt - cam, e.y + 4 + e.lob.vy * tt + .5 * e.lob.g * tt * tt, 1, 1, k === 8 ? '#ffffff' : PAL.alien);
            }
            g.restore();
          }
        }
      }
      function drawSentry(e, cam) {
        const sp = SPECIES[e.species];
        if (e.x - cam < -50 || e.x - cam > scene.width + 50) return;
        const S = sp.scale || 1;
        const anchorX = Math.round(e.x - cam);
        const anchorY = Math.round(e.y) + sp.h;
        g.save();
        g.translate(anchorX, anchorY);
        g.rotate(clamp((e.svx || 0) / 400, -.22, .22));
        g.scale(S, S);
        const x = -13;
        const y = -16;
        const toWorldY = ly => ly * S + anchorY;
        const aware = e.awareness || 0;
        const k = e.intent ? clamp(1 - e.windup / e.windupMax, 0, 1) : 0;
        const spin = Math.floor(visualTime * 28) % 3;
        // Rotor: two blades on a hub, blurred by phase. Hull: a saucer with a lit rim. Below: the gun pod.
        const bladeW = [11, 7, 3][spin];
        rect(x + 13 - bladeW, y, bladeW, 1, '#9fb0bf');
        rect(x + 13, y, bladeW, 1, '#9fb0bf');
        rect(x + 12, y, 2, 3, '#52617d');
        rect(x + 2, y + 3, 22, 10, '#0a1425');
        rect(x + 5, y + 3, 16, 2, '#798a9a');
        rect(x + 3, y + 5, 20, 5, '#34475e');
        rect(x + 4, y + 5, 18, 1, '#8ea0b2');
        rect(x + 5, y + 10, 16, 2, '#1b2d43');
        rect(x, y + 6, 3, 4, '#45546c');
        rect(x + 23, y + 6, 3, 4, '#45546c');
        rect(x + 1, y + 7, 1, 2, '#9fb0bf');
        rect(x + 24, y + 7, 1, 2, '#9fb0bf');
        const visor = e.noticeT > .28 ? '#ffffff' : e.intent ? (k > .76 && Math.floor(visualTime * 24) % 2 ? '#ffffff' : '#ffd1b8')
          : e.volley > 0 ? '#ffffff' : aware === 2 ? (Math.sin(visualTime * 18 + e.x) > 0 ? '#ff7a74' : PAL.danger) : aware === 1 ? '#f4b66f' : '#2f6f74';
        const vx = e.dir > 0 ? x + 14 : x + 4;
        rect(vx - 1, y + 6, 10, 4, '#0a1425');
        rect(vx, y + 7, 8, 2, sp.infected ? (aware ? '#d2b4ff' : '#6a4a9a') : visor);
        if (!aware && !e.intent) rect(vx + Math.floor((visualTime * 6 + e.x * .05) % 8), y + 7, 1, 2, '#7fe0d0');
        else if (!e.intent && e.volley <= 0) rect(e.dir > 0 ? vx + 6 : vx, y + 7, 2, 2, '#fff0de');
        rect(x + 10, y + 12, 6, 4, '#1b2b40');
        rect(x + 11, y + 13, 4, 2, '#5c2a3a');
        rect(x + 12, y + 16, 2, 1, e.volley > 0 && e.volleyT > .08 ? '#fff4d6' : '#3a2230');
        // Thruster flicker under the side pods.
        const flame = Math.floor(visualTime * 30 + e.x) % 2;
        rect(x + 1, y + 10, 1, 1 + flame, '#7fb0c0');
        rect(x + 24, y + 10, 1, 2 - flame, '#7fb0c0');
        rect(x + 1, y + 11 + flame, 1, 1, '#d8f0f4');
        if (sp.infected) {
          rect(x + 16, y + 1, 8, 4, '#0c0a14');
          rect(x + 17, y + 2, 6, 2, '#1d1830');
          rect(x + 20, y + 3, 2, 1, PAL.alien);
          rect(x + 19, y + 13, 1, 3 + Math.floor((visualTime * 2 + e.x * .1) % 4), '#1d1830');
          rect(x + 4, y + 11, 3, 3, '#1d1830');
          rect(x + 6, y + 13, 1, 2 + Math.floor((visualTime * 3) % 2), '#2a2340');
        }
        if (e.intent && !sp.infected) {
          const aim = e.aimLock || sentryAim(e, game.player);
          const locked = !!e.aimLock;
          const spacing = Math.max(3, Math.round(8 - k * 5));
          g.save();
          for (let d = 8; d < 110 + k * 40; d += spacing) {
            const py = (aim.my - anchorY + aim.uy * d) / S;
            const wy = toWorldY(py);
            if (wy > FLOOR || wy < SHOT_TOP) break;
            g.globalAlpha = (.18 + k * .5) * (1 - d / 150 * .6);
            rect((aim.mx - e.x + aim.ux * d) / S, py, 1, 1, locked && Math.floor(visualTime * 24) % 2 ? '#ffffff' : '#ff5a64');
          }
          g.restore();
        } else if (e.intent && e.lob && k > .76) {
          g.save();
          g.globalAlpha = .5;
          for (let n = 1; n <= 8; n++) {
            const tt = e.lob.tf * n / 8;
            rect((e.lob.vx * tt) / S, (e.y + sp.h - 1 + e.lob.vy * tt + .5 * e.lob.g * tt * tt - anchorY) / S, 1, 1, n === 8 ? '#ffffff' : PAL.alien);
          }
          g.restore();
        }
        g.restore();
      }
      function drawCeilingSlime(e, cam) {
        const sp = SPECIES[e.species];
        const x = Math.round(e.x - cam);
        if (x < -30 || x > scene.width + 30) return;
        const y = Math.round(e.y);
        const t = visualTime;
        const seed = e.x * .017 + 3;
        const eye = slimeEye(e.awareness || 0, e.noticeT || 0, false);
        const k = e.intent ? clamp(1 - e.windup / e.windupMax, 0, 1) : 0;
        if (e.hanging) {
          // Glued to the slab: a wide smear on the ceiling, a sagging body, eyes looking down.
          const stretch = e.intent === 'drop' ? Math.round(k * 4) : 0;
          const h = sp.h + stretch;
          const jx = e.intent === 'drop' && k > .5 && Math.floor(t * 30) % 2 ? 1 : 0;
          rect(x - 12, y - 1, 24, 2, '#05040a');
          rect(x - 11, y - 1, 22, 1, '#1d1830');
          rect(x - 14 + Math.round(Math.sin(t * .7 + seed) * 2), y - 1, 2, 1, '#12101c');
          const shape = tarBody(x + jx, y, sp.w, h, t, seed, -1);
          const [ax, ay] = slimeEyeAt(shape, -.3, y, -1, .5);
          const [bx, by] = slimeEyeAt(shape, .3, y, -1, .55);
          rect(ax, ay, 2, 2, eye);
          rect(bx, by, 3, 2, eye);
          if (e.intent === 'drip') {
            const r = 1 + Math.round(k * 2);
            const bottomK = shape.cols[shape.n] || h;
            rect(x - r, y + bottomK - 1, r * 2, r + 1, '#05040a');
            rect(x - r + 1, y + bottomK, r * 2 - 2, r, '#1d1830');
            if (k > .5) rect(x, y + bottomK + 1, 1, 1, PAL.alien);
          }
          return;
        }
        const bottom = Math.round(e.y + sp.h);
        if (e.falling) {
          const shape = tarBody(x, bottom, sp.w - 6, sp.h + 5, t, seed, 1);
          const [ax, ay] = slimeEyeAt(shape, -.3, bottom, 1, .55);
          const [bx, by] = slimeEyeAt(shape, .3, bottom, 1, .55);
          rect(ax, ay, 2, 2, eye);
          rect(bx, by, 2, 2, eye);
          return;
        }
        const flat = e.floorT > 0 ? Math.min(1, e.floorT / 1.3 + .4) : 0;
        const w = Math.round(sp.w * (1 + flat * .6));
        const h = Math.max(5, Math.round(sp.h * (1 - flat * .45)));
        if (e.climb) {
          rect(x, CEIL_Y - 1, 1, bottom - h - CEIL_Y + 1, '#1d1830');
          rect(x + 1, CEIL_Y + Math.floor((t * 40) % Math.max(1, bottom - h - CEIL_Y)), 1, 2, '#3a2f55');
        }
        rect(x - w / 2 - 1, bottom + 1, w + 2, 2, '#0a1425');
        const shape = tarBody(x, bottom, w, h, t, seed, 1);
        const [ax, ay] = slimeEyeAt(shape, -.3, bottom, 1, .5);
        const [bx, by] = slimeEyeAt(shape, .3, bottom, 1, .5);
        rect(ax, ay, 2, 2, flat > 0 ? '#6a4a9a' : eye);
        rect(bx, by, 3, 2, flat > 0 ? '#6a4a9a' : eye);
        if (flat > 0 && Math.floor(t * 6) % 2) rect(x - 1, bottom - h - 3, 2, 1, PAL.alien);
      }
      // ---------- Build 50 clean-sheet enemy art. All bodies below are independent of the retired mob renderer.
      function enemyArtPose(e, cam) {
        const sp = SPECIES[e.species];
        const wind = e.intent ? clamp(1 - e.windup / Math.max(.001, e.windupMax || 1), 0, 1) : 0;
        return { e, sp, x: Math.round(e.x - cam), top: Math.round(e.y), feet: Math.round(e.y + sp.h),
          cy: Math.round(e.y + sp.h * .5), face: e.dir >= 0 ? 1 : -1, t: visualTime, wind,
          air: !e.grounded && !e.hanging, open: Math.max(e.openT || 0, e.recover || 0) };
      }
      function artFrame(p, anchorY, paint) {
        g.save();
        g.translate(p.x, Math.round(anchorY));
        g.scale(p.face, 1);
        paint();
        g.restore();
      }
      function pixelEllipse(cx, cy, rx, ry, color, row = 2) {
        for (let dy = -ry; dy <= ry; dy += row) {
          const q = Math.sqrt(Math.max(0, 1 - dy * dy / (ry * ry || 1)));
          const half = Math.max(1, Math.round(rx * q));
          rect(cx - half, cy + dy, half * 2 + 1, row, color);
        }
      }
      function drawEnemyScenery(p, cam) {
        const { e, sp, x, feet, t } = p;
        const floorY = e.surface?.y ?? FLOOR;
        g.save();
        if (sp.ceiling) {
          // New ceiling growth appears rooted in the ship seams, not pasted onto the old ceiling slime.
          g.globalAlpha = e.hanging ? .52 : .2;
          rect(x - 18, CEIL_Y - 3, 36, 2, '#0a1425');
          rect(x - 15, CEIL_Y - 2, 30, 1, '#526479');
          for (let i = 0; i < 5; i++) rect(x - 12 + i * 6, CEIL_Y - 6, 1, 4, i % 2 ? '#6d5486' : '#3b5267');
          if (e.hanging) for (const dx of [-10, 10]) {
            pixelLine(x + dx, CEIL_Y - 1, x + dx + Math.sin(t * 1.3 + dx) * 2, e.y + 3, '#332944', 1);
          }
        } else if (sp.organic) {
          const shadowY = e.grounded ? floorY - 1 : FLOOR - 1;
          const spread = sp.kind === 'boss' ? sp.w * .75 : sp.w * .68;
          g.globalAlpha = .42;
          pixelEllipse(x, shadowY, Math.round(spread), sp.kind === 'boss' ? 4 : 2, '#080810', 1);
          g.globalAlpha = .32;
          for (let i = -2; i <= 2; i++) {
            const ox = i * Math.round(spread * .31);
            const wave = Math.sin(t * 2.1 + i * 1.8 + e.x * .02);
            rect(x + ox + wave * 2, shadowY - 2 - (i % 2), 2 + (i === 0 ? 3 : 0), 1, i % 2 ? '#4d3760' : '#211a30');
          }
          if (sp.infected) {
            g.globalAlpha = .25;
            for (let i = 0; i < 4; i++) {
              const sx = x + Math.sin(t * .8 + i * 2.1 + e.x) * (sp.w * .55);
              const sy = Math.max(42, e.y - 8 - (i * 7 + Math.floor(t * 5) % 9));
              rect(sx, sy, 1, 2, i % 2 ? PAL.alien : '#ef746f');
            }
          }
        } else if (sp.kind === 'sentry') {
          g.globalAlpha = .27;
          pixelEllipse(x, FLOOR - 1, 15 + Math.round(Math.sin(t * 2 + e.x) * 2), 2, '#07101d', 1);
          g.globalAlpha = .2;
          rect(x - 20, FLOOR - 3, 40, 1, PAL.pulse);
        } else {
          g.globalAlpha = .34;
          pixelEllipse(x, floorY - 1, Math.max(12, Math.round(sp.w * .42)), 2, '#07101d', 1);
          g.globalAlpha = .22;
          for (let i = 0; i < 4; i++) rect(x - 12 + i * 8, floorY - 2, 3, 1, i % 2 ? PAL.warm : '#526479');
        }
        if (sp.kind === 'boss') {
          g.globalAlpha = .23;
          pixelEllipse(x, FLOOR - 2, Math.round(sp.w * .72), 5, sp.design === 'chiasm' ? '#244b5a' : '#261d34', 1);
          g.globalAlpha = .12;
          for (let i = -2; i <= 2; i++) rect(x + i * 12, FLOOR - 6 - (Math.abs(i) % 2) * 2, 1, 4, sp.glow);
        }
        g.restore();
      }
      function drawAimFan(aim, cam, count = 3, spread = .12, color = PAL.danger, alpha = .66, length = 124) {
        if (!aim) return;
        const base = Math.atan2(aim.uy, aim.ux);
        g.save();
        for (let i = 0; i < count; i++) {
          const a = base + (i - (count - 1) / 2) * spread;
          g.globalAlpha = alpha * (i === Math.floor(count / 2) ? 1 : .68);
          for (let d = 10; d < length; d += 5) {
            const xx = aim.mx + Math.cos(a) * d - cam;
            const yy = aim.my + Math.sin(a) * d;
            if (yy < SHOT_TOP || yy > FLOOR - 2) break;
            rect(xx, yy, i === 1 ? 2 : 1, i === 1 ? 2 : 1, color);
          }
        }
        g.restore();
      }
      function drawLobArc(sx, sy, lob, cam, color = PAL.warm, spread = 0) {
        if (!lob) return;
        const base = Math.atan2(lob.vy, lob.vx);
        const speed = Math.hypot(lob.vx, lob.vy);
        g.save();
        for (const aOffset of spread ? [-spread, 0, spread] : [0]) {
          const a = base + aOffset;
          g.globalAlpha = spread && aOffset ? .34 : .55;
          for (let i = 1; i <= 9; i++) {
            const tf = lob.tf * i / 9;
            const xx = sx + Math.cos(a) * speed * tf - cam;
            const yy = sy + Math.sin(a) * speed * tf + .5 * (lob.g || 420) * tf * tf;
            if (yy > FLOOR - 1 || yy < SHOT_TOP) break;
            rect(xx, yy, i === 9 ? 3 : 2, 2, i === 9 ? '#ffffff' : color);
          }
        }
        g.restore();
      }
      function drawLobTarget(sx, sy, lob, cam, color = PAL.warm) {
        if (!lob) return;
        const x = sx + lob.vx * lob.tf - cam;
        const y = sy + lob.vy * lob.tf + .5 * (lob.g || 420) * lob.tf * lob.tf;
        if (y < SHOT_TOP || y > FLOOR - 2) return;
        g.save();
        g.globalAlpha = .7;
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6;
          rect(x + Math.cos(a) * 6, y + Math.sin(a) * 3, 2, 1, color);
        }
        rect(x - 1, y - 1, 3, 3, '#fff4d9');
        g.restore();
      }
      function drawMachineChargeLane(e, cam, color = PAL.danger) {
        // Build 74: the lane is a WINDUP tell only. The instant the charge executes (chargeTime > 0) it must
        // vanish — no indicator may linger while the enemy is actually attacking. Covers every caller.
        if (e.chargeTime > 0) return;
        const dir = e.chargeDir || e.dir || 1;
        const y = Math.min(FLOOR - 3, Math.round(e.y + (SPECIES[e.species]?.h || 30) - 2));
        const ox = e.x;
        g.save();
        g.globalAlpha = .3 + .45 * clamp(1 - e.windup / Math.max(.01, e.windupMax), 0, 1);
        for (let i = 1; i <= 9; i++) {
          const x = ox + dir * i * 13 - cam;
          rect(x, y, 5, 1, i % 3 ? color : '#ffd5ad');
          if (i % 3 === 0) rect(x + dir * 2, y - 3, 1, 5, color);
        }
        g.restore();
      }
      function drawRivetHound(e, cam, p) {
        const { x, feet, face, t, wind } = p;
        const step = e.grounded ? Math.sin(t * 10 + e.x * .08) : 0;
        const crouch = e.intent === 'charge' ? wind * 3 : e.chargeTime > 0 ? 4 : 0;
        artFrame(p, feet, () => {
          // Four articulated feet and a low, four-point chassis; the scan-head and burst rail are one silhouette.
          rect(-17, -6 + Math.max(0, step) - crouch, 8, 5, '#0b1020'); rect(-16, -5 + Math.max(0, step) - crouch, 6, 2, '#647b91');
          rect(-8, -6 + Math.max(0, -step) - crouch, 7, 5, '#0b1020'); rect(-7, -5 + Math.max(0, -step) - crouch, 5, 2, '#92a6b8');
          rect(7, -6 + Math.max(0, step) - crouch, 7, 5, '#0b1020'); rect(8, -5 + Math.max(0, step) - crouch, 5, 2, '#647b91');
          rect(14, -6 + Math.max(0, -step) - crouch, 7, 5, '#0b1020'); rect(15, -5 + Math.max(0, -step) - crouch, 5, 2, '#92a6b8');
          fillPoly([[-19,-12],[-15,-21],[-8,-25],[8,-24],[17,-18],[18,-11],[11,-7],[-14,-7]],'#080d16');
          fillPoly([[-17,-13],[-13,-20],[-7,-23],[7,-22],[14,-17],[15,-12],[9,-9],[-12,-9]],'#293b51');
          fillPoly([[-12,-20],[-6,-22],[6,-21],[10,-18],[-10,-17]],'#61788c');
          // Ribbed vent deck, amber warning chevrons and bright fasteners read cleanly against the ship steel.
          rect(-8,-18,11,5,'#121d2b'); rect(-6,-17,2,3,'#7ff0e0'); rect(-2,-17,2,3,'#a6fff0'); rect(2,-17,2,3,'#7ff0e0');
          for (let i=0;i<3;i++) { rect(-11+i*4,-11,2,1,i===1?PAL.warm:'#869aab'); rect(-11+i*4,-9,2,1,'#172234'); }
          // Raised sensor brow and split scanning lens.
          fillPoly([[3,-23],[8,-30],[17,-29],[21,-24],[18,-17],[9,-16],[4,-19]],'#09111e');
          fillPoly([[5,-22],[9,-28],[16,-27],[18,-23],[16,-19],[9,-18]],'#70879b');
          rect(8,-25,9,3,'#182337');
          const visor=(e.intent==='shot'||e.intent==='burst')?(Math.floor(t*20)%2?'#fff4d9':PAL.danger):e.awareness>=2?PAL.danger:e.awareness?PAL.warm:PAL.pulse;
          rect(9,-24,7,2,visor); rect(10,-24,2,1,'#ffffff'); rect(18,-22,2,2,PAL.warm);
          // Three-round rail and telescoping barrel move forward on the tell.
          rect(15,-17,10+Math.round(wind*5),4,'#0a111e'); rect(17,-16,10+Math.round(wind*5),2,'#526b80');
          rect(25+Math.round(wind*5),-16,3,2,(e.intent==='shot'||e.intent==='burst')?PAL.warm:'#90a4b6');
          rect(-15,-23,3,2,'#a7b9c7'); rect(-14,-26,2,3,e.awareness?PAL.warm:PAL.pulse);
          if(e.intent==='shot'||e.intent==='burst'){const pulse=1+Math.round(wind*2);rect(26+Math.round(wind*5),-16,pulse,pulse,PAL.warm);}
          if(e.openT>0){rect(-4,-20,8,2,PAL.cyan);rect(-3,-18,6,2,'#fff4d9');}
        });
        if(e.intent==='shot') drawAimFan(e.aimLock||robotAim(e,game.player,e.dir),cam,1,.085,PAL.danger,.72,138);
        else if(e.intent==='burst') drawAimFan(e.aimLock||robotAim(e,game.player,e.dir),cam,3,.075,PAL.danger,.56,138);
        if(e.intent==='charge'||e.chargeTime>0) drawMachineChargeLane(e,cam);
      }
      function drawMorrowSlug(e, cam, p) {
        const {x,feet,t,wind}=p;
        const squish=clamp(e.squash||0,0,1)+(e.intent==='pounce'?wind*.32:0);
        const air=!e.grounded;
        const w=Math.round(p.sp.w*(1+squish*.48+(e.intent==='spit'?wind*.2:0))*(air?.9:1));
        const h=Math.max(9,Math.round(p.sp.h*(1-squish*.34)*(air?1.22:1)));
        const shape=tarBody(x,feet,w,h,t,e.x*.013+(e.room||0),1,{rim:'#05040a',body:'#171322',sheen:'#261c38',gloss:'#765d91'});
        const eye= e.awareness>=2?'#ff8ad6':e.awareness?PAL.warm:'#b698de';
        const drift=Math.sin(t*1.3+e.x*.03)*2;
        const [ax,ay]=slimeEyeAt(shape,-.34+drift/50,feet,1,.58);
        const [bx,by]=slimeEyeAt(shape,.24-drift/50,feet,1,.68);
        rect(ax-2,ay-1,6,5,'#080810'); rect(ax-1,ay,4,2,eye); rect(ax,ay,2,1,'#fff4e8');
        rect(bx-2,by-1,7,5,'#080810'); rect(bx-1,by,5,2,eye); rect(bx,by,2,1,'#fff4e8');
        // Jaw cleft and bright inner throat open into a readable three-glob tell.
        const mx=x+e.dir*6;
        if(e.intent==='spit'){
          const mouth=3+Math.round(wind*4);rect(mx-mouth,feet-h*.34,mouth*2,3,'#07070e');
          rect(mx-mouth+1,feet-h*.34+1,mouth*2-2,1,PAL.alien);
          if(e.lob){drawLobArc(e.x,e.y+4,e.lob,cam,PAL.warm);drawLobTarget(e.x,e.y+4,e.lob,cam,PAL.warm);}
        } else {rect(mx-4,feet-h*.32,8,2,'#07070e');rect(mx-2,feet-h*.32+1,4,1,'#57446f');}
        if(e.intent==='pounce'){
          const landX=clamp(e.x+clamp(((game.player.x+8)-e.x)/.7,-115,115)*.7,e.lo,e.hi)-cam;
          const floorY=e.surface?.y??FLOOR;
          g.save();g.globalAlpha=.68;g.beginPath();g.ellipse(landX,floorY-2,7,3,0,0,Math.PI*2);g.strokeStyle=PAL.warm;g.lineWidth=1;g.stroke();
          pixelLine(landX-6,floorY-1,landX+6,floorY-1,PAL.cyan,1);g.restore();
        }
        if(e.intent==='spike'){g.save();g.globalAlpha=.6;pixelEllipse(x,feet-4,p.sp.w*.65,3,PAL.warm,1);g.restore();}
        for(let i=0;i<3;i++){const bx=x-8+i*8,phase=(t*3+i*1.7+e.x*.02)%6.28;rect(bx+Math.sin(phase)*2,feet-h+3+Math.cos(phase)*2,2,1,i===1?PAL.warm:'#76638f');}
      }
      function drawKestrelEye(e, cam, p) {
        const {x,cy,face,t,wind}=p;
        const bank=clamp((e.svx||0)/500,-.22,.22);
        g.save();g.translate(x,cy);g.scale(face,1);g.rotate(bank);
        const flap=Math.sin(t*9+e.x*.02)*3;
        // Narrow hooked winglets flex independently from the rotor spine.
        fillPoly([[-5,-2],[-19,-12-flap],[-26,-10-flap],[-20,-2],[-25,8-flap],[-14,7],[-5,4]],'#090f1b');
        fillPoly([[5,-2],[19,-12+flap],[26,-10+flap],[20,-2],[25,8+flap],[14,7],[5,4]],'#090f1b');
        fillPoly([[-5,-1],[-17,-9-flap],[-21,-8-flap],[-16,-2],[-21,6-flap],[-13,5],[-4,3]],'#41576c');
        fillPoly([[5,-1],[17,-9+flap],[21,-8+flap],[16,-2],[21,6+flap],[13,5],[4,3]],'#6c8194');
        // Rotor with three phase-blurred blades and concentric glass iris.
        const spin=Math.floor(t*30)%3;
        for(let i=0;i<3;i++){const a=t*4.5+i*2.094,dx=Math.cos(a)*9,dy=Math.sin(a)*2;rect(dx-7,dy-1,14,2,i===spin?'#d1e0e7':'#60778d');}
        pixelEllipse(0,0,12,8,'#07101b',1);pixelEllipse(0,0,10,6,'#24374d',1);pixelEllipse(0,0,7,4,'#4f7189',1);
        const eye=e.intent||e.volley?PAL.warm:e.awareness>=2?PAL.danger:e.awareness?PAL.warm:PAL.pulse;
        pixelEllipse(0,1,4,3,'#0a1220',1);rect(-3,0,7,3,eye);rect(-1,0,3,1,'#f7ffff');rect(2,2,2,1,'#192436');
        // Twin side pods and the ventral three-bolt emitter.
        fillPoly([[11,4],[20,6],[22,10],[13,9]],'#0b1220');fillPoly([[-11,4],[-20,6],[-22,10],[-13,9]],'#0b1220');
        rect(12,6,5,2,'#8ca0af');rect(-17,6,5,2,'#8ca0af');rect(14,8,2,2,PAL.warm);rect(-16,8,2,2,PAL.warm);
        rect(-4,7,8,4,'#0b1423');rect(-2,8,4,2,e.volley>0?PAL.warm:'#5b738a');
        g.restore();
        // Build 74: aim fan is a windup tell only — e.volley>0 kept it visible while the sentry was already
        // firing its burst. Gate on intent so it vanishes the instant the attack begins.
        if(e.intent)drawAimFan(e.aimLock||sentryAim(e,game.player),cam,3,.1,PAL.warm,.68,132);
        if(e.intent==='volley'){for(let i=-1;i<=1;i++)rect(x+i*9,cy+18,4,2,PAL.danger);}
      }
      function drawChoirDrip(e, cam, p) {
        const {x,top,feet,t,wind}=p;
        if(e.hanging){
          const stretch=e.intent==='drop'?Math.round(wind*9):e.intent==='drip'?Math.round(wind*4):Math.sin(t*1.5+e.x)*1.5;
          const h=19+stretch;
          // Suction crown bites into the ceiling seam; elastic throat and bell body hang below it.
          artFrame(p,top,()=>{
            fillPoly([[-16,0],[-12,-4],[-7,-2],[0,-5],[7,-2],[13,-4],[16,0],[11,4],[-11,4]],'#090d16');
            rect(-12,-1,24,2,'#52687e');rect(-9,1,18,2,'#243448');
            for(let i=0;i<7;i++){const xx=-9+i*3;rect(xx,3,1,2,i%2?PAL.alien:'#10101b');}
            rect(-2,4,4,h-5,'#0b0914');rect(-1,5,2,h-7,e.intent==='drop'?PAL.warm:'#392846');
            fillPoly([[-11,h-7],[-13,h-2],[-9,h+8],[-4,h+12],[4,h+12],[10,h+8],[13,h-1],[10,h-7],[4,h-4],[-5,h-4]],'#0a0911');
            fillPoly([[-9,h-6],[-11,h-1],[-7,h+6],[-3,h+9],[3,h+9],[8,h+5],[10,h],[8,h-5],[3,h-2],[-4,h-2]],'#241b31');
            rect(-7,h-1,4,2,e.awareness?PAL.warm:'#b698de');rect(3,h-1,4,2,e.awareness?PAL.warm:'#b698de');
            rect(-4,h+3,9,2,'#07070e');rect(-2,h+4,5,1,e.intent==='drop'?PAL.danger:PAL.alien);
          });
          if(e.intent==='drip'||e.intent==='drop'){
            const yy=e.y+h+8;g.save();g.globalAlpha=.5+.3*wind;
            for(let i=-1;i<=1;i++){for(let j=0;j<5;j++)rect(x+i*10,yy+j*4,2,2,j<2?PAL.warm:'#b698de');}
            g.restore();
          }
        } else {
          const base=feet;const shape=tarBody(x,base,p.sp.w+8,p.sp.h+5,t,e.x*.02,1,{rim:'#05040a',body:'#171322',sheen:'#2c203d',gloss:'#705985'});
          for(const nx of [-.32,.3]){const [ex,ey]=slimeEyeAt(shape,nx,base,1,.55);rect(ex-1,ey,4,2,PAL.alien);}
        }
        if(e.intent==='drip'||e.intent==='drop'){
          const laneX=x, floorY=e.surface?.y??FLOOR;g.save();g.globalAlpha=.3+.5*wind;
          for(let yy=Math.max(CEIL_Y+12,top+18);yy<floorY-10;yy+=10)rect(laneX-1,yy,2,3,yy%20?PAL.warm:PAL.danger);
          g.beginPath();g.ellipse(laneX,floorY-3,7,2,0,0,Math.PI*2);g.strokeStyle=PAL.warm;g.lineWidth=1;g.stroke();
          pixelLine(laneX+4,floorY-11,laneX+18,floorY-11,PAL.cyan,1);rect(laneX+16,floorY-13,3,1,PAL.cyan);
          g.restore();
        }
      }
      function drawGriefHusk(e, cam, p) {
        const {feet,t,wind}=p;
        const step=e.grounded?Math.sin(t*8+e.x*.07):0;
        artFrame(p,feet,()=>{
          rect(-13,-6+Math.max(0,step),9,5,'#090e18');rect(-12,-5+Math.max(0,step),6,2,'#667b8f');
          rect(5,-6+Math.max(0,-step),9,5,'#090e18');rect(6,-5+Math.max(0,-step),6,2,'#667b8f');
          fillPoly([[-17,-10],[-14,-25],[-9,-32],[4,-34],[15,-28],[17,-12],[10,-8],[-12,-7]],'#080810');
          fillPoly([[-14,-12],[-12,-25],[-7,-29],[3,-31],[12,-26],[14,-13],[8,-10],[-10,-10]],'#263347');
          // Hollow rib cage with a violet living core, broken servo joints, and a parasite that owns the head.
          rect(-7,-26,2,13,'#8896a0');rect(5,-27,2,14,'#536578');rect(-4,-24,8,2,'#0b0a12');rect(-5,-18,10,2,'#0b0a12');
          pixelEllipse(0,-15,6,5,'#090810',1);pixelEllipse(0,-15,4,3,'#5b3f75',1);rect(-2,-16,5,2,PAL.alien);rect(-1,-16,2,1,'#fff1ff');
          fillPoly([[-12,-29],[-10,-37],[-5,-34],[-1,-41],[4,-34],[11,-36],[15,-29],[8,-25],[-6,-25]],'#090710');
          fillPoly([[-8,-31],[-6,-35],[-2,-34],[1,-38],[5,-33],[9,-34],[11,-29],[5,-27],[-5,-27]],'#34263f');
          rect(-3,-34,5,2,e.intent?PAL.danger:PAL.alien);rect(-1,-34,2,1,'#fff4ff');
          fillPoly([[11,-24],[18,-28],[22,-23],[19,-14],[13,-13]],'#161321');rect(16,-26,4,2,PAL.alien);
          for(let i=0;i<4;i++){const dx=12+i*3;rect(dx,-14+Math.sin(t*5+i)*2,2,2,i%2?PAL.alien:'#5d4670');}
          if(e.intent==='shot'){rect(19,-19,3,2,PAL.warm);rect(22,-18,2,1,PAL.danger);}
          if(e.openT>0){rect(-4,-16,8,2,'#fff1ff');rect(-2,-13,4,2,PAL.cyan);}
        });
        if(e.intent==='shot'&&e.lob){drawLobArc(e.x+e.dir*12,e.y+10,e.lob,cam,PAL.alien);drawLobTarget(e.x+e.dir*12,e.y+10,e.lob,cam,PAL.alien);}
        else if(e.intent==='shot')drawAimFan(robotAim(e,game.player,e.dir),cam,1,.1,PAL.alien,.52,94);
        if(e.intent==='charge'||e.chargeTime>0)drawMachineChargeLane(e,cam,PAL.alien);
      }
      function drawSutureKite(e, cam, p) {
        const {x,cy,face,t,wind}=p;
        const flap=Math.sin(t*7+e.x*.015)*4+(e.intent?wind*2:0);
        g.save();g.translate(x,cy);g.scale(face,1);g.rotate(clamp((e.svx||0)/450,-.16,.16));
        fillPoly([[-5,-5],[-20,-15-flap],[-28,-12-flap],[-23,-3],[-28,9-flap],[-16,11],[-4,5],[0,4]],'#090a13');
        fillPoly([[5,-5],[20,-15+flap],[28,-12+flap],[23,-3],[28,9+flap],[16,11],[4,5],[0,4]],'#090a13');
        fillPoly([[-5,-4],[-18,-13-flap],[-24,-10-flap],[-19,-3],[-24,7-flap],[-14,8],[-3,4]],'#35283f');
        fillPoly([[5,-4],[18,-13+flap],[24,-10+flap],[19,-3],[24,7+flap],[14,8],[3,4]],'#493650');
        for(let i=-3;i<=3;i++){const xx=i*6;pixelLine(xx,0,xx*1.55,-10+(Math.abs(i)%2)*3+flap*.22,i%2?'#876b91':'#635078',1);rect(xx*1.45-1,-10+(Math.abs(i)%2)*3+flap*.22,3,2,i%2?'#d1a4d5':PAL.alien);}
        fillPoly([[-9,-6],[-5,-10],[4,-10],[9,-5],[7,6],[-7,6]],'#090811');
        pixelEllipse(0,-1,7,5,'#211729',1);rect(-5,-2,4,3,e.awareness?PAL.danger:PAL.alien);rect(2,-1,5,3,e.awareness?PAL.danger:'#b698de');rect(-2,-1,4,2,'#08070d');
        rect(-2,1,5,2,'#06060c');rect(-1,2,3,1,e.intent?PAL.warm:'#694b72');
        for(let side of [-1,1]){for(let j=0;j<3;j++){const yy=8+j*4+Math.sin(t*3+j+side)*1.2;rect(side*(17+j*2),yy,1,4,j===2?'#0a0911':'#392842');rect(side*(18+j*2),yy+3,1,2,PAL.alien);}}
        g.restore();
        if(e.intent==='volley'&&e.lobs){
          for(let i=0;i<e.lobs.length;i++){
            const shot=e.lobs[i],color=i?PAL.danger:PAL.alien;
            drawLobArc(shot.sx,shot.sy,shot.lob,cam,color);
            drawLobTarget(shot.sx,shot.sy,shot.lob,cam,color);
          }
          const gapX=game.player.x+game.player.w/2-cam;g.save();g.globalAlpha=.66;pixelLine(gapX-3,FLOOR-18,gapX+3,FLOOR-18,PAL.cyan,1);g.restore();
        }
      }
      function drawBroodwell(e, cam, p) {
        const {x,feet,t,wind}=p;const air=!e.grounded;const squish=clamp(e.squash||0,0,1);
        const w=Math.round(p.sp.w*1.12*(1+squish*.32)*(air?.88:1));const h=Math.round(p.sp.h*(1-squish*.22)*(air?1.17:1));
        const shape=tarBody(x,feet,w,h,t,e.x*.017+(e.room||0),1,{rim:'#05040a',body:'#171321',sheen:'#241b31',gloss:'#5d4b70'});
        const sacs=[[-.68,.71],[-.43,.88],[-.12,.98],[.22,.92],[.52,.84],[.72,.66]];
        for(let i=0;i<sacs.length;i++){
          const [nx,frac]=sacs[i],[sx,sy]=slimeEyeAt(shape,nx,feet,1,frac);
          const wob=Math.sin(t*3.5+i*1.8+e.x*.01)*1.3;
          pixelEllipse(sx,sy-2+wob,4,3,'#0b0811',1);pixelEllipse(sx,sy-2+wob,2,2,i%3===0?PAL.warm:'#9b77b8',1);
          rect(sx,sy-2+wob,1,1,'#fff1ff');
        }
        // Uneven quill crown and the buried jaw cleft move with the liquid crown.
        for(let i=0;i<7;i++){const xx=x-18+i*6,yy=feet-h+4+(i%2)*2;fillPoly([[xx-2,yy+5],[xx+2,yy+4],[xx+Math.sin(t*2+i)*2,yy-4-(e.intent==='spit'?wind*3:0)]],i%2?'#4d3b59':'#33283d');}
        rect(x-8,feet-h*.36,16,3,'#08070d');rect(x-4,feet-h*.36+1,8,1,e.intent==='spit'?PAL.warm:'#826c91');
        if(e.intent==='spit'&&e.lobs){
          for(const lob of e.lobs){drawLobArc(e.x,e.y+4,lob,cam,PAL.warm);drawLobTarget(e.x,e.y+4,lob,cam,PAL.warm);}
        }
        if(e.openT>0)for(let i=0;i<5;i++)rect(x-10+i*5,feet-h*.48,2,2,PAL.cyan);
      }
      function drawLockjawBulwark(e, cam, p) {
        const {feet,t,wind}=p;const step=e.grounded?Math.sin(t*7+e.x*.08):0;const charge=e.chargeTime>0;
        artFrame(p,feet,()=>{
          rect(-14,-6+Math.max(0,step),10,5,'#090e18');rect(-13,-5+Math.max(0,step),7,2,'#687f91');rect(5,-6+Math.max(0,-step),11,5,'#090e18');rect(6,-5+Math.max(0,-step),8,2,'#687f91');
          fillPoly([[-16,-11],[-17,-25],[-12,-31],[3,-33],[13,-28],[16,-12],[8,-8],[-11,-8]],'#080e18');
          fillPoly([[-14,-12],[-14,-24],[-10,-29],[3,-30],[10,-26],[12,-13],[7,-10],[-9,-10]],'#52677b');
          // Separate jaw-shield with a saw-tooth lower edge, brace pistons and illuminated latch.
          fillPoly([[6,-27],[18,-31],[24,-25],[24,-13],[20,-9],[16,-14],[12,-10],[8,-14]],'#080a12');
          fillPoly([[8,-25],[17,-28],[21,-24],[21,-15],[19,-12],[16,-16],[13,-12],[10,-15]],'#a3b3bd');
          rect(10,-26,8,2,'#d0d8dc');rect(14,-23,4,2,'#475c6e');rect(14,-18,4,2,'#e0c27e');
          for(let i=0;i<3;i++){rect(-7+i*6,-25,3,2,'#172437');rect(-6+i*6,-24,1,1,PAL.warm);}
          rect(-3,-19,8,6,'#0b101a');rect(-2,-18,6,3,e.intent==='charge'?PAL.danger:PAL.warm);rect(-1,-18,2,1,'#fff6d7');
          // Front braces retract when the bulwark launches; rear pistons kick into the floor.
          for(let i=0;i<3;i++){rect(20+i*3,-10,2,3,charge?PAL.warm:'#647b8d');rect(21+i*3,-7,1,2,'#7d5360');}
          if(e.openT>0){rect(-4,-17,9,2,PAL.cyan);rect(-2,-14,5,2,'#fff4d9');}
        });
        if(e.intent==='charge'||charge)drawMachineChargeLane(e,cam,PAL.warm);
        if(e.intent==='shot')drawAimFan(e.aimLock||robotAim(e,game.player,e.dir),cam,1,.08,PAL.danger,.6,120);
      }
      function drawFeverPouncer(e, cam, p) {
        const {x,feet,t,wind}=p;const leap=!e.grounded;const stretch=leap?1.28:1;const squash=clamp(e.squash||0,0,1);
        const w=Math.round(p.sp.w*(1+squash*.35)*(leap?.9:1));const h=Math.round(p.sp.h*stretch*(1-squash*.25));
        const shape=tarBody(x,feet,w,h,t,e.x*.022,1,{rim:'#05040a',body:'#1c1725',sheen:'#37263d',gloss:'#8d5d8a'});
        // Four spring limbs and a swept sensory crest give the pouncer an unmistakable running profile.
        artFrame(p,feet,()=>{
          for(let i=0;i<4;i++){const side=i%2?1:-1,xx=(i<2?-9:8)+side*2,phase=Math.sin(t*10+i*Math.PI+(leap?1:0))*2;fillPoly([[xx-2,-7],[xx+2,-7],[xx+side*5,-1+phase],[xx+side*8,0],[xx+side*4,1],[xx-1,-2]],'#3a2c42');rect(xx+side*7,-1+phase,4,1,'#b78ab0');}
          for(let i=0;i<5;i++){const xx=-11+i*5;fillPoly([[xx-2,-h+6],[xx+1,-h+5],[xx+(i<2?-1:2),-h-3-(e.intent==='pounce'?wind*4:0)]],i%2?'#664967':'#443347');}
          fillPoly([[3,-h*.62],[10,-h*.68],[16,-h*.5],[11,-h*.42],[5,-h*.47]],'#090810');
          const ex=3+e.dir*4,ey=-h*.59;pixelEllipse(ex,ey,5,3,'#08070e',1);rect(ex-2,ey-1,5,2,e.awareness? '#ff8ad6':'#b698de');rect(ex,ey-1,2,1,'#fff3ff');
          rect(6,-h*.34,9,2,'#08070e');rect(8,-h*.34+1,5,1,e.intent==='pounce'?PAL.warm:'#805b7f');
        });
        if(e.intent==='pounce'){
          const landX=clamp(e.x+clamp(((game.player.x+8)-e.x)/.7,-115,115)*.7,e.lo,e.hi)-cam;
          const floorY=e.surface?.y??FLOOR;
          g.save();g.globalAlpha=.7;
          fillPoly([[landX-9,floorY-1],[landX-4,floorY-8],[landX,floorY-2],[landX+4,floorY-8],[landX+9,floorY-1]],PAL.warm);
          rect(landX-2,floorY-5,4,2,'#fff2d4');
          if(e.chainLeap===1){rect(landX+28,floorY-4,12,2,'#b698de');rect(landX+32,floorY-8,4,3,PAL.warm);}
          g.restore();
        }
      }
      function drawCinderRegent(e, cam, p) {
        const {x,feet,t,wind}=p;const step=e.grounded?Math.sin(t*6+e.x*.04):0;
        artFrame(p,feet,()=>{
          rect(-12,-6+Math.max(0,step),8,5,'#090f19');rect(-11,-5,6,2,'#728498');rect(4,-6+Math.max(0,-step),8,5,'#090f19');rect(5,-5,6,2,'#728498');
          fillPoly([[-10,-10],[-12,-30],[-7,-38],[6,-38],[12,-29],[10,-10]],'#080d16');
          fillPoly([[-8,-12],[-9,-29],[-5,-35],[4,-35],[9,-28],[8,-12]],'#35475c');
          // Command crown and floating armor plates; the furnace heart opens only after its floor pulse.
          fillPoly([[-7,-36],[-6,-44],[-2,-39],[1,-48],[4,-39],[9,-44],[8,-35]],'#101a2a');
          rect(-3,-43,7,2,e.intent==='wave'?PAL.warm:'#d3b66d');rect(-1,-43,3,1,'#fff5d6');
          for(const side of [-1,1]){
            const dy=Math.sin(t*1.8+side)*2+(e.intent==='wave'?wind*2:0);
            fillPoly([[side*9,-30+dy],[side*17,-35+dy],[side*22,-27+dy],[side*19,-16+dy],[side*10,-18+dy]],'#0b101c');
            fillPoly([[side*11,-29+dy],[side*17,-32+dy],[side*19,-26+dy],[side*17,-20+dy],[side*11,-21+dy]],'#77889a');
            rect(side*15,-27+dy,3,2,e.intent==='wave'?PAL.warm:'#e0c47a');
          }
          rect(-7,-29,14,12,'#0a101c');rect(-5,-27,10,8,'#211c2b');
          pixelEllipse(0,-23,4,5,'#090811',1);pixelEllipse(0,-23,2,3,e.openT>0?PAL.cyan:e.intent==='wave'?PAL.warm:'#ff725c',1);rect(-1,-24,2,2,'#fff4d7');
          rect(-6,-15,12,3,'#718296');for(let i=0;i<4;i++)rect(-5+i*3,-15,1,2,i%2?PAL.warm:'#162235');
          if(e.intent==='wave'){g.save();g.globalAlpha=.45+.35*wind;for(let r=18;r<=55;r+=9){g.beginPath();g.ellipse(0,-2,r,3,0,Math.PI,Math.PI*2);g.strokeStyle=r%2?PAL.warm:PAL.danger;g.lineWidth=1;g.stroke();}g.restore();}
          if(e.openT>0){rect(-5,-24,10,2,PAL.cyan);rect(-3,-21,6,2,'#fff4d7');}
        });
        if(e.intent==='wave'){
          const floorY=e.surface?.y??FLOOR;g.save();g.globalAlpha=.38+.42*wind;
          for(let i=1;i<=8;i++){rect(x-i*13,floorY-2,6,1,i%2?PAL.warm:PAL.danger);rect(x+i*13,floorY-2,6,1,i%2?PAL.warm:PAL.danger);}
          for(let i=0;i<=10;i++){const xx=x-20+i*4,yy=floorY-3-Math.sin(i/10*Math.PI)*14;rect(xx,yy,2,1,PAL.cyan);}
          g.restore();
        } else if(e.intent==='shot')drawAimFan(e.aimLock||robotAim(e,game.player,e.dir),cam,3,.09,PAL.danger,.6,138);
        else if(e.intent==='charge'||e.chargeTime>0)drawMachineChargeLane(e,cam);
      }
      function drawSpineSovereign(e, cam, p) {
        const {x,feet,t}=p;const air=!e.grounded;const h=Math.round(31*(air?1.2:1));
        const w=Math.round(34*(air?.9:1));
        const shape=tarBody(x,feet,w,h,t,e.x*.019,1,{rim:'#05040a',body:'#191421',sheen:'#30243d',gloss:'#88679b'});
        // A tall eye-spine and jointed hind legs make this Special an alien leap-beast, not a spike ball.
        artFrame(p,feet,()=>{
          for(let i=0;i<6;i++){const xx=-10+i*4;fillPoly([[xx-2,-h+8],[xx+2,-h+8],[xx+(i<3?-1:1),-h-7-((e.intent==='pounce'||e.intent==='pounce2')?p.wind*3:0)]],i%2?'#5c476a':'#47364f');rect(xx,-h-5,1,3,'#b28bc8');}
          for(let side of [-1,1]){const bend=Math.sin(t*7+side*2)*3;fillPoly([[side*5,-9],[side*12,-7],[side*16,-2+bend],[side*12,0],[side*5,-3]],'#32283b');rect(side*14,-2+bend,5,2,'#805b8d');}
          rect(-5,-h*.62,12,7,'#08070e');pixelEllipse(0,-h*.6,5,4,'#34233f',1);rect(-3,-h*.64,7,3,e.awareness? '#ff8ad6':'#b698de');rect(-1,-h*.63,3,1,'#fff6ff');
          fillPoly([[4,-h*.48],[12,-h*.46],[17,-h*.37],[10,-h*.34],[4,-h*.39]],'#08070e');
          if(e.chainLeap===1){rect(-8,-h*.36,16,2,'#a36fbd');rect(-5,-h*.32,10,2,PAL.warm);}
        });
        if(e.intent==='pounce'||e.intent==='pounce2'){
          const landX=clamp(e.x+clamp(((game.player.x+8)-e.x)/.8,-160,160)*.8,e.lo,e.hi)-cam;
          const floorY=e.surface?.y??FLOOR;
          g.save();g.globalAlpha=.72;
          g.beginPath();g.ellipse(landX,floorY-2,8,3,0,0,Math.PI*2);g.strokeStyle=PAL.warm;g.lineWidth=1.5;g.stroke();
          if(e.intent==='pounce'&&e.chainLeap===1){g.globalAlpha=.38;g.beginPath();g.ellipse(landX+32,floorY-4,7,2,0,0,Math.PI*2);g.strokeStyle=PAL.alien;g.stroke();}
          pixelLine(landX-5,floorY-1,landX+5,floorY-1,PAL.cyan,1);g.restore();
        }
      }
      function drawSpindleMarshal(e, cam, p) {
        const {feet,x,t,face,wind}=p;const phase=e.phase||0;const cy=feet-31;
        // The boss arena receives a moving hard-light cross from the lance relay, matching ship signage and rails.
        g.save();g.globalAlpha=.13+Math.sin(t*1.8)*.025;rect(x-46,feet-60,92,1,PAL.warm);rect(x-46,feet-54,92,1,'#526479');g.restore();
        artFrame(p,feet,()=>{
          rect(-25,-7,18,6,'#090e18');rect(-24,-6,14,3,'#71869a');rect(8,-7,19,6,'#090e18');rect(9,-6,15,3,'#71869a');
          fillPoly([[-27,-12],[-24,-48],[-16,-58],[11,-59],[26,-48],[25,-14],[14,-9],[-19,-9]],'#070b12');
          fillPoly([[-23,-16],[-21,-46],[-14,-54],[9,-55],[21,-46],[20,-16],[11,-12],[-16,-12]],'#25374c');
          fillPoly([[-19,-42],[-14,-51],[8,-52],[17,-44],[13,-38],[-14,-38]],'#667b8e');
          // Chest is an industrial spindle cradle, not a torso fused to tar.
          rect(-15,-38,30,15,'#0a101a');rect(-12,-35,24,10,'#182538');
          pixelEllipse(0,-30,7,8,'#050910',1);pixelEllipse(0,-30,4,5,phase>=2?PAL.danger:PAL.warm,1);rect(-2,-32,4,4,'#fff1d0');
          for(let i=0;i<5;i++){rect(-11+i*5,-34,2,1,i%2?PAL.warm:'#667e91');rect(-10+i*5,-27,2,1,'#60778b');}
          // Spindle arm pivots from an armored shoulder and sweeps into lane during the tell.
          const reach=24+Math.round(wind*17)+(e.intent==='shot'?Math.round(wind*8):0);
          fillPoly([[12,-42],[22,-47],[29,-41],[28,-29],[21,-24],[13,-28]],'#090d16');
          fillPoly([[15,-40],[21,-43],[25,-39],[25,-31],[20,-28],[15,-30]],'#8899a5');
          rect(19,-38,5,2,PAL.warm);rect(23,-37,reach,3,'#111927');rect(25,-36,reach-4,1,'#c6d1d4');rect(25+reach,-38,7,5,phase>=2?PAL.danger:PAL.warm);
          fillPoly([[25+reach,-41],[35+reach,-36],[25+reach,-31]],'#dbe0d9');
          // Three back turbines pulse as the heavy chassis recovers.
          for(let i=0;i<3;i++){rect(-15+i*15,-14,8,4,'#101a29');rect(-13+i*15,-13,4,2,e.openT>0?PAL.cyan:PAL.warm);}
          if(phase>0){for(let i=0;i<4;i++)rect(-16+i*10,-48+(Math.floor(t*4+i)%3),2,1,phase===2?'#ff6b5f':PAL.warm);}
        });
        if(e.intent==='shot')drawAimFan(e.aimLock||bossAim(e,game.player),cam,3,.22,PAL.warm,.68,scene.width*.48);
        if(e.intent==='charge'||e.chargeTime>0)drawMachineChargeLane(e,cam,PAL.warm);
        if(e.intent==='slam'){const floorY=e.surface?.y??FLOOR;g.save();g.globalAlpha=.4+.3*wind;for(let i=1;i<6;i++)rect(x-i*17,floorY-7,10,2,PAL.danger);for(let i=1;i<6;i++)rect(x+i*17,floorY-7,10,2,PAL.danger);g.restore();}
      }
      function drawMotherOfSilt(e, cam, p) {
        const {x,feet,t,wind}=p;const air=!e.grounded;const w=p.sp.w+12+(e.intent==='rain'?Math.round(wind*5):0);const h=p.sp.h+8+(air?8:0);
        const shape=tarBody(x,feet,w,h,t,e.x*.011,1,{rim:'#05040a',body:'#17121f',sheen:'#281b35',gloss:'#80638f'});
        // A huge curved matriarch rooted into deck seams; its crown and feeder arms move independently.
        for(let i=0;i<9;i++){
          const nx=-.78+i*.195;const [sx,sy]=slimeEyeAt(shape,nx,feet,1,.88-(i%3)*.07);const sway=Math.sin(t*2.2+i*1.3+e.x*.01)*3;
          fillPoly([[sx-2,sy+3],[sx+2,sy+3],[sx+sway,sy-6-(e.intent==='rain'?wind*3:0)]],i%2?'#46344f':'#302439');
          pixelEllipse(sx+sway,sy-6,3,3,i%3===0?PAL.warm:'#a782bc',1);rect(sx+sway,sy-7,1,1,'#fff1ff');
        }
        for(const side of [-1,1]){
          const sx=x+side*22, curl=Math.sin(t*1.7+side)*4;
          pixelLine(sx,feet-14,sx+side*(12+curl),feet-28,'#2a1d35',2);
          fillPoly([[sx+side*6,feet-23],[sx+side*15,feet-29-curl],[sx+side*20,feet-26-curl],[sx+side*13,feet-20],[sx+side*17,feet-13],[sx+side*11,feet-11]],'#382740');
          rect(sx+side*16,feet-28-curl,3,2,PAL.alien);rect(sx+side*17,feet-28-curl,1,1,'#fff3ff');
        }
        for(let i=0;i<5;i++){const [ex,ey]=slimeEyeAt(shape,-.55+i*.27,feet,1,.48+(i%2)*.12);pixelEllipse(ex,ey,5,4,'#08070e',1);rect(ex-3,ey-1,7,3,e.intent?PAL.warm:'#b698de');rect(ex-1,ey-1,2,1,'#fff4ff');}
        // Vertical tar columns are locked around the player while one cyan center column remains clear.
        if(e.intent==='rain'){
          const plan=e.rainPlan||bossRainPlan(e,game.player,5);g.save();g.globalAlpha=.26+.48*wind;
          for(const lane of plan.lanes){const xx=lane.x-cam;for(let yy=SHOT_TOP+4;yy<FLOOR-9;yy+=10)rect(xx-1,yy,2,3,yy%20?PAL.warm:PAL.danger);g.beginPath();g.ellipse(xx,FLOOR-4,6,2,0,0,Math.PI*2);g.strokeStyle=PAL.warm;g.lineWidth=1;g.stroke();}
          const safe=plan.safeX-cam;g.globalAlpha=.76;rect(safe-5,SHOT_TOP+3,1,FLOOR-SHOT_TOP-14,PAL.cyan);rect(safe+5,SHOT_TOP+3,1,FLOOR-SHOT_TOP-14,PAL.cyan);pixelLine(safe-3,FLOOR-12,safe+3,FLOOR-12,'#fff4d9',1);g.restore();
        }
        if(e.intent==='pounce'){const floorY=e.surface?.y??FLOOR;g.save();g.globalAlpha=.55;fillPoly([[x-12,floorY-2],[x,floorY-9],[x+12,floorY-2]],PAL.warm);g.restore();}
        if(e.openT>0){for(let i=0;i<5;i++)rect(x-12+i*6,feet-h*.48,3,2,PAL.cyan);}
      }
      function drawChiasmEngine(e, cam, p) {
        const {x,feet,t,wind}=p;const cx=x,cy=feet-31;const rot=t*.7+(e.intent==='cross'?wind*.35:0);const phase=e.phase||0;const cycle=Math.floor((e.phaseT||0)/10)%2;
        g.save();g.globalAlpha=.12;pixelEllipse(cx,cy,48,27,'#26354b',2);g.restore();
        // Four independent blades rotate on separate planes around a living pearl; there is no humanoid base.
        g.save();g.translate(cx,cy);
        for(let i=0;i<4;i++){
          const a=rot+i*Math.PI/2;g.save();g.rotate(a);
          fillPoly([[-8,-5],[-20,-12],[-33,-11],[-39,-5],[-30,-2],[-18,-3],[-10,4]],'#080c16');
          fillPoly([[-13,-4],[-25,-9],[-34,-7],[-29,-4],[-18,-1]],i%2?'#475c74':'#2a3d54');
          rect(-33,-7,6,2,i%2?PAL.pulse:PAL.warm);rect(-24,-4,12,2,'#77899a');
          fillPoly([[12,-6],[23,-13],[33,-10],[38,-3],[29,0],[17,-2],[10,5]],'#080c16');
          fillPoly([[17,-4],[25,-10],[33,-8],[29,-4],[19,-1]],i%2?'#4f6580':'#33475f');
          rect(29,-8,6,2,phase>=2?PAL.danger:PAL.pulse);
          g.restore();
        }
        pixelEllipse(0,0,15,15,'#070b13',1);pixelEllipse(0,0,11,11,'#1d293a',1);pixelEllipse(0,0,7,7,phase>=2?'#673f76':'#476779',1);
        pixelEllipse(0,0,4,4,e.openT>0?PAL.cyan:PAL.alien,1);rect(-1,-2,3,2,'#fff4ff');
        for(let i=0;i<8;i++){const a=t*1.3+i*Math.PI/4;rect(Math.cos(a)*18-1,Math.sin(a)*18-1,3,3,cycle?(i%2?PAL.warm:PAL.danger):(i%2?PAL.pulse:PAL.cyan));}
        g.restore();
        if(e.intent==='shot')drawAimFan(e.aimLock||bossAim(e,game.player),cam,5,.13,PAL.warm,.58,scene.width*.46);
        if(e.intent==='cross'){
          const aim=e.aimLock||bossAim(e,game.player),base=Math.atan2(aim.uy,aim.ux),nx=-aim.uy,ny=aim.ux;
          g.save();g.globalAlpha=.5+.35*wind;
          for(let i=0;i<5;i++){const off=(i-2)*.22,a=base+off;for(let d=12;d<scene.width*.47;d+=7){const xx=aim.mx+Math.cos(a)*d-cam,yy=aim.my+Math.sin(a)*d;if(yy<SHOT_TOP||yy>FLOOR-2)break;rect(xx,yy,2,2,off<0?PAL.danger:PAL.warm);}}
          const side=aim.my>SHOT_TOP+52?-1:1;
          for(let d=16;d<scene.width*.36;d+=9){const xx=aim.mx+aim.ux*d+nx*side*34-cam,yy=aim.my+aim.uy*d+ny*side*34;if(yy<SHOT_TOP+2||yy>FLOOR-3)break;rect(xx,yy,2,2,PAL.cyan);}
          g.restore();
        }
        if(e.intent==='charge'||e.chargeTime>0)drawMachineChargeLane(e,cam,PAL.cyan);
        if(e.intent==='pull'||e.pullT>0){g.save();g.globalAlpha=.35+Math.sin(t*14)*.15;for(let i=0;i<4;i++){const a=t*2+i*Math.PI/2;pixelLine(cx+Math.cos(a)*48,cy+Math.sin(a)*28,cx+Math.cos(a)*20,cy+Math.sin(a)*14,PAL.cyan,1);}g.restore();}
      }
      function drawNullCantor(e, cam, p) {
        const {x,feet,t,wind}=p;const cy=feet-29;const rot=t*.45;
        // Provisional only: a hollow bell-organ and deliberately broken halo; never included in room pools.
        g.save();g.globalAlpha=.16;pixelEllipse(x,cy,42,31,'#493163',2);g.restore();
        g.save();g.translate(x,cy);g.rotate(rot*.4);
        for(let i=0;i<4;i++){const a=i*Math.PI/2+.5;g.save();g.rotate(a);rect(21,-2,11,4,'#090811');rect(24,-1,7,2,i%2?PAL.alien:'#6f5388');g.restore();}
        g.restore();
        artFrame(p,feet,()=>{
          fillPoly([[-17,-16],[-12,-37],[-5,-45],[8,-43],[17,-33],[14,-8],[8,-1],[-9,-2],[-15,-9]],'#07070e');
          fillPoly([[-13,-16],[-10,-34],[-4,-40],[6,-39],[12,-31],[10,-10],[5,-5],[-7,-6],[-11,-11]],'#261c32');
          fillPoly([[-6,-31],[-2,-34],[4,-31],[3,-14],[0,-10],[-5,-14]],'#05060c');rect(-2,-26,5,3,wind?PAL.cyan:PAL.alien);rect(-1,-26,2,1,'#fffaff');
          for(let i=0;i<5;i++){const yy=-35+i*7,xx=(i%2?14:-15)+Math.sin(t*2+i)*2;rect(xx,yy,3,2,i%2?PAL.pulse:PAL.alien);}
          if(e.intent==='ring'){g.save();g.globalAlpha=.42+.4*wind;for(let r=16;r<=34;r+=8){g.beginPath();g.arc(0,-24,r,.25,Math.PI*1.8);g.strokeStyle=PAL.warm;g.lineWidth=1;g.stroke();}g.restore();}
          if(e.openT>0){rect(-5,-24,10,2,PAL.cyan);rect(-3,-20,6,2,'#fffaff');}
        });
        if(e.intent==='ring'){
          const cx=e.x-cam,yy=e.y+p.sp.h*.44,aim=e.aimLock||bossAim(e,game.player),base=Math.atan2(aim.uy,aim.ux);g.save();
          for(let i=0;i<8;i++){if(i===0)continue;const a=base+i*Math.PI*2/8;for(let d=9;d<64;d+=6){const xx=cx+Math.cos(a)*d,zy=yy+Math.sin(a)*d;if(zy<SHOT_TOP||zy>FLOOR-2)break;rect(xx,zy,2,2,i%2?PAL.alien:PAL.warm);}}
          g.restore();g.save();g.globalAlpha=.9;for(let i=0;i<6;i++)rect(cx+aim.ux*(i*5+12),yy+aim.uy*(i*5+12),3,2,PAL.cyan);g.restore();
        }
      }
      function drawOverhauledEnemy(e, cam) {
        const sp=SPECIES[e.species];if(!sp||!sp.design)return;
        if (!MOBS_CLASSIC && sp.eld && ELDRITCH.render) { ELDRITCH.render(e, cam); return; }
        const p=enemyArtPose(e,cam);
        drawEnemyScenery(p,cam);
        const alpha=e.deathK?Math.max(.08,1-e.deathK*.6):1;
        g.save();g.globalAlpha=alpha;
        switch(sp.design){
          case 'rivet':drawRivetHound(e,cam,p);break;
          case 'morrow':drawMorrowSlug(e,cam,p);break;
          case 'kestrel':drawKestrelEye(e,cam,p);break;
          case 'choir':drawChoirDrip(e,cam,p);break;
          case 'grief':drawGriefHusk(e,cam,p);break;
          case 'suture':drawSutureKite(e,cam,p);break;
          case 'brood':drawBroodwell(e,cam,p);break;
          case 'lockjaw':drawLockjawBulwark(e,cam,p);break;
          case 'fever':drawFeverPouncer(e,cam,p);break;
          case 'regent':drawCinderRegent(e,cam,p);break;
          case 'sovereign':drawSpineSovereign(e,cam,p);break;
          case 'marshal':drawSpindleMarshal(e,cam,p);break;
          case 'mother':drawMotherOfSilt(e,cam,p);break;
          case 'chiasm':drawChiasmEngine(e,cam,p);break;
          case 'cantor':drawNullCantor(e,cam,p);break;
        }
        if(p.open>0 && sp.kind!=='boss'){
          g.save();g.globalAlpha=Math.min(.75,p.open*2);rect(p.x-7,p.feet-p.sp.h-2,14,1,PAL.cyan);g.restore();
        }
        g.restore();
      }

      // Acid puddles: burning pools on the floor that bubble and fade out.
      function drawPuddles(cam) {
        for (const q of game.floor.puddles) {
          const x = Math.round(q.x - cam);
          if (x < -40 || x > scene.width + 40) continue;
          const fade = Math.min(1, q.life / .6);
          const w = Math.round(q.w * (.6 + .4 * Math.min(1, (q.maxLife - q.life) / .15)));
          g.save();
          g.globalAlpha = fade;
          rect(x - w / 2 - 1, FLOOR - 2, w + 2, 3, '#0f3a1c');
          rect(x - w / 2, FLOOR - 2, w, 2, '#2a8a3a');
          rect(x - w / 2 + 2, FLOOR - 2, w - 4, 1, '#5fe36b');
          for (let i = 0; i < 4; i++) {
            const ph = (visualTime * 1.6 + i * .29 + q.x * .013) % 1;
            const bx = x - w / 2 + 2 + Math.floor(((i * 7.3 + q.x) % Math.max(1, w - 4)));
            rect(bx, FLOOR - 2 - Math.round(ph * 5), 1, 1, ph > .8 ? '#c8ffc0' : '#9cff8a');
          }
          g.restore();
        }
      }
      function drawDrone(e, cam) {
        const x = Math.round(e.x - 9 - cam);
        const y = Math.round(e.y);
        if (x < -24 || x > scene.width + 24) return;
        rect(x + 2, y + 3, 14, 8, '#666d88');
        rect(x + 4, y + 2, 10, 6, '#a1a0ae');
        rect(x + 6, y + 5, 6, 3, PAL.danger);
        rect(x, y + 5, 3, 4, '#45546c');
        rect(x + 15, y + 5, 3, 4, '#45546c');
        rect(x + 3, y, 12, 1, PAL.purple);
        rect(x + 6, y + 12, 6, 2, visualTime * 12 % 2 > 1 ? '#84a6ae' : '#406f7e');
        rect(x + 3, y + 1, 4, 1, '#d3c8d1');
        rect(x + 1, y - 2 - Math.round(Math.sin(visualTime * 19)), 6, 1, '#81929d');
        rect(x + 11, y - 2 + Math.round(Math.sin(visualTime * 19)), 6, 1, '#81929d');
      }

      function drawOoze(e, cam) {
        const x = Math.round(e.x - 9 - cam);
        const y = Math.round(e.y);
        if (x < -24 || x > scene.width + 24) return;
        const ripple = Math.sin(visualTime * 8 + e.x) > 0 ? 1 : -1;
        rect(x + 1, y + 11, 16, 5, '#060b16');
        rect(x + 2 + ripple, y + 5, 14, 9, '#101220');
        rect(x + 4, y + 2, 10, 10, '#242036');
        rect(x + 6, y, 6, 4, '#403251');
        rect(x + 5, y + 7, 2, 2, PAL.alien);
        rect(x + 11, y + 7, 2, 2, PAL.alien);
        rect(x + (ripple > 0 ? 2 : 14), y + 14, 3, 3, '#080b17');
      }

      function drawInfected(e, cam) {
        drawWalker(e, cam);
        const x = Math.round(e.x - 9 - cam);
        const y = Math.round(e.y);
        if (x < -24 || x > scene.width + 24) return;
        rect(x + 2, y + 4, 5, 3, '#121323');
        rect(x + 9, y + 1, 6, 2, '#342b45');
        rect(x + 7, y + 7, 4, 2, PAL.alien);
        rect(x + 14, y + 9, 3, 5, '#161627');
        rect(x + 11, y - 3, 2, 5, '#6d5486');
        rect(x + 5, y - 1, 1, 3, '#080b17');
      }
