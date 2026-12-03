      function rect(x, y, w, h, color) {
        g.fillStyle = lookColor(color);
        g.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h));
      }

      function label(text, x, y, color = PAL.cream, size = 7, align = 'left', alpha = 1) {
        worldLabels.push({ text, x: Math.round(x), y: Math.round(y), color: lookColor(color), size, align, alpha });
      }

      function pixelCircle(x, y, r, color) {
        g.fillStyle = lookColor(color);
        for (let dy = -r; dy <= r; dy += 2) {
          const span = Math.floor(Math.sqrt(r * r - dy * dy));
          g.fillRect(Math.round(x - span), Math.round(y + dy), span * 2 + 1, 2);
        }
      }

      function pixelLine(x1, y1, x2, y2, color, width = 2) {
        const steps = Math.max(1, Math.abs(x2 - x1), Math.abs(y2 - y1));
        for (let i = 0; i <= steps; i++)
          rect(x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps, width, width, color);
      }

      // ---------- Ship decor: procedural sprites mapped through T() so every piece fits all three decks.
      const DC = {
        line: '#0a121e', dark: '#16222f', shade: '#24344a', body: '#33465d', mid: '#3d4f64', pipe: '#566c86',
        lit: '#6f86a0', hi: '#a9bccd', screen: '#071422', glow: '#7fe0d0', glowDim: '#2f6f74'
      };
      const dc = key => T(DC[key]);
      let decorSeed = 0;
      function screw(x, y) {
        rect(x, y, 2, 2, T('#16243a'));
        rect(x, y, 1, 1, T('#7f95ab'));
      }
      function screws(x, y, w, h) {
        screw(x + 1, y + 1);
        screw(x + w - 3, y + 1);
        screw(x + 1, y + h - 3);
        screw(x + w - 3, y + h - 3);
      }
      function weld(x, y, len, vertical = false) {
        for (let d = 0; d < len; d += 2) {
          if (vertical) rect(x, y + d, 1, 1, d % 4 ? T('#8fa4b8') : T('#4a5f76'));
          else rect(x + d, y, 1, 1, d % 4 ? T('#8fa4b8') : T('#4a5f76'));
        }
      }
      function puff(cx, cy, r, color) {
        rect(cx - r, cy - r + 1, r * 2 + 1, Math.max(1, r * 2 - 1), color);
        rect(cx - r + 1, cy - r, Math.max(1, r * 2 - 1), r * 2 + 1, color);
      }
      const CABLE_RED = '#8f4752';
      const CABLE_AMBER = '#a77e3c';

      function decorPipeRun(wx0, wx1, y, cam) {
        const x0 = Math.max(wx0, cam - 8);
        const x1 = Math.min(wx1, cam + scene.width + 8);
        if (x1 <= x0) return;
        const sx = Math.round(x0 - cam);
        const w = Math.round(x1 - x0);
        rect(sx, y + 5, w, 1, dc('line'));
        rect(sx, y, w, 5, dc('pipe'));
        rect(sx, y, w, 1, dc('hi'));
        rect(sx, y + 3, w, 1, dc('mid'));
        rect(sx, y + 4, w, 1, dc('shade'));
        for (let fx = Math.ceil(x0 / 40) * 40; fx < x1; fx += 40) {
          const fsx = Math.round(fx - cam);
          rect(fsx - 1, y - 1, 3, 7, dc('mid'));
          rect(fsx - 1, y - 1, 3, 1, dc('hi'));
          rect(fsx, y + 2, 1, 1, dc('line'));
          if (fx % 160 === 0) {
            rect(fsx - 2, y - 4, 5, 3, dc('shade'));
            rect(fsx - 2, y - 4, 5, 1, dc('lit'));
          }
        }
      }
      function decorPipeDrop(x, y, h) {
        rect(x - 1, y, 7, h + 1, dc('line'));
        rect(x, y, 5, h, dc('pipe'));
        rect(x, y, 1, h, dc('hi'));
        rect(x + 3, y, 2, h, dc('shade'));
        rect(x - 2, y + 2, 9, 3, dc('mid'));
        rect(x - 2, y + 2, 9, 1, dc('hi'));
      }
      function decorValve(x, y) {
        rect(x + 4, y + 9, 2, 4, dc('mid'));
        for (const [a, b, w, h] of [[2, 0, 6, 1], [0, 2, 1, 6], [9, 2, 1, 6], [2, 9, 6, 1], [1, 1, 1, 1], [8, 1, 1, 1], [1, 8, 1, 1], [8, 8, 1, 1]])
          rect(x + a, y + b, w, h, PAL.danger);
        rect(x + 4, y + 1, 2, 8, '#a8414c');
        rect(x + 1, y + 4, 8, 2, '#a8414c');
        rect(x + 4, y + 4, 2, 2, '#ffd2c4');
      }
      function decorGauge(x, y) {
        rect(x + 5, y + 11, 3, 4, dc('mid'));
        pixelCircle(x + 6, y + 6, 6, dc('line'));
        pixelCircle(x + 6, y + 6, 5, dc('mid'));
        pixelCircle(x + 6, y + 6, 4, '#e8e4d9');
        const a = -Math.PI / 2 - .6 + Math.sin(visualTime * 1.4 + decorSeed * .3) * .35;
        pixelLine(x + 6, y + 6, x + 6 + Math.cos(a) * 3.5, y + 6 + Math.sin(a) * 3.5, PAL.danger, 1);
        rect(x + 6, y + 6, 1, 1, dc('line'));
      }
      function decorCables(wx0, wx1, y, sag, cam) {
        if (wx1 < cam - 10 || wx0 > cam + scene.width + 10) return;
        [[dc('shade'), 0], [CABLE_RED, 4], [CABLE_AMBER, 8]].forEach(([color, extra], i) => {
          for (let wx = wx0; wx <= wx1; wx += 2) {
            const k = (wx - wx0) / (wx1 - wx0);
            rect(wx - cam, Math.round(y + i * 2 + (sag + extra) * 4 * k * (1 - k)), 2, 2, color);
          }
        });
        for (const wx of [wx0, wx1]) {
          rect(wx - cam - 3, y - 2, 7, 8, dc('line'));
          rect(wx - cam - 2, y - 1, 5, 6, dc('mid'));
          rect(wx - cam - 2, y - 1, 5, 1, dc('hi'));
        }
      }
      function drawCableRoute(points, cam) {
        const colors = [dc('shade'), CABLE_RED, CABLE_AMBER];
        for (let i = 0; i < points.length - 1; i++) {
          const [ax, ay] = points[i];
          const [bx, by] = points[i + 1];
          const vertical = ax === bx;
          const x0 = Math.min(ax, bx) - cam;
          const y0 = Math.min(ay, by);
          const len = Math.abs(vertical ? by - ay : bx - ax) + 1;
          colors.forEach((color, k) => {
            if (vertical) rect(x0 - 1 + k, y0, 1, len, color);
            else rect(x0, y0 - 1 + k, len, 1, color);
          });
          for (let d = 6; d < len - 4; d += 12) {
            if (vertical) {
              rect(x0 - 2, y0 + d, 5, 2, dc('mid'));
              rect(x0 - 2, y0 + d, 5, 1, dc('hi'));
            } else {
              rect(x0 + d, y0 - 2, 2, 5, dc('mid'));
              rect(x0 + d, y0 - 2, 1, 5, dc('hi'));
            }
          }
        }
        for (const [px, py] of [points[0], points[points.length - 1]]) {
          rect(px - cam - 2, py - 2, 5, 4, dc('line'));
          rect(px - cam - 1, py - 1, 3, 2, dc('lit'));
        }
      }
      function decorCableTray(x, y, w = 40) {
        rect(x - 1, y - 1, w + 2, 7, dc('line'));
        rect(x, y, w, 5, dc('shade'));
        rect(x, y, w, 1, dc('lit'));
        rect(x + 1, y + 2, w - 2, 1, CABLE_RED);
        rect(x + 1, y + 3, w - 2, 1, dc('body'));
        rect(x + 1, y + 4, w - 2, 1, CABLE_AMBER);
        for (let bx = x + 6; bx < x + w; bx += 16) rect(bx, y - 3, 2, 3, dc('mid'));
      }
      function decorMonitor(x, y, w = 28, h = 18) {
        rect(x + w / 2 - 2, y + h + 1, 4, 3, dc('shade'));
        rect(x - 1, y - 1, w + 2, h + 2, dc('line'));
        rect(x, y, w, h, dc('body'));
        rect(x, y, w, 1, dc('lit'));
        rect(x + 2, y + 2, w - 4, h - 5, dc('screen'));
        rect(x + 3, y + 3, 7, 1, dc('glowDim'));
        const glow = dc('glow');
        const mid = y + 2 + Math.floor((h - 5) / 2);
        for (let i = 0; i < w - 6; i++) {
          const v = Math.sin((i + visualTime * 16) * .5 + decorSeed) * 2 + Math.sin((i - visualTime * 7) * .21 + decorSeed) * 1.4;
          rect(x + 3 + i, Math.round(mid + v), 1, 1, glow);
        }
        g.save();
        g.globalAlpha = .22;
        rect(x + 2, y + 2 + Math.floor(visualTime * 14 + decorSeed) % (h - 5), w - 4, 1, glow);
        g.restore();
        rect(x + 3, y + h - 2, 6, 1, dc('shade'));
        rect(x + w - 5, y + h - 2, 2, 1, Math.sin(visualTime * 3 + decorSeed) > 0 ? PAL.warm : '#6a4a34');
        screw(x + 1, y + h - 3);
        screw(x + w - 3, y + h - 3);
      }
      function decorTerminal(x, y) {
        rect(x - 1, y - 1, 18, 14, dc('line'));
        rect(x, y, 16, 12, dc('body'));
        rect(x, y, 16, 1, dc('lit'));
        rect(x + 2, y + 2, 12, 7, dc('screen'));
        const tick = Math.floor(visualTime * 2.5 + decorSeed);
        for (let r = 0; r < 3; r++) rect(x + 3, y + 3 + r * 2, 3 + ((tick + r * 3) % 7), 1, r === tick % 3 ? dc('glow') : dc('glowDim'));
        if (tick % 2) rect(x + 11, y + 7, 2, 1, dc('glow'));
        rect(x + 3, y + 10, 10, 1, dc('shade'));
      }
      function decorControlPanel(x, y) {
        rect(x - 1, y - 1, 24, 28, dc('line'));
        rect(x, y, 22, 26, dc('body'));
        rect(x, y, 22, 1, dc('lit'));
        rect(x + 2, y + 3, 18, 6, dc('dark'));
        for (let i = 0; i < 4; i++) {
          const on = Math.sin(visualTime * (2 + i * .7) + decorSeed + i) > .1;
          rect(x + 4 + i * 4, y + 5, 2, 2, on ? (i === 2 ? PAL.warm : dc('glow')) : dc('shade'));
        }
        rect(x + 3, y + 12, 4, 3, PAL.danger);
        rect(x + 3, y + 12, 4, 1, '#ffb2a8');
        rect(x + 9, y + 12, 4, 3, PAL.warm);
        rect(x + 9, y + 12, 4, 1, '#ffe2b0');
        rect(x + 15, y + 12, 4, 3, dc('glow'));
        rect(x + 15, y + 12, 4, 1, '#eafff9');
        for (let i = 0; i < 3; i++) {
          const k = Math.round((Math.sin(visualTime * .7 + i * 2 + decorSeed) + 1) * 2);
          rect(x + 5 + i * 6, y + 18, 1, 6, dc('dark'));
          rect(x + 4 + i * 6, y + 18 + k, 3, 2, dc('hi'));
        }
        screws(x, y, 22, 26);
      }
      function decorVent(x, y) {
        rect(x - 1, y - 1, 26, 14, dc('line'));
        rect(x, y, 24, 12, dc('mid'));
        rect(x, y, 24, 1, dc('hi'));
        for (let i = 0; i < 4; i++) {
          const oy = y + 2 + i * 2 + (i > 1 ? 1 : 0);
          rect(x + 2, oy, 20, 1, dc('dark'));
          rect(x + 2, oy + 1, 20, 1, dc('lit'));
        }
        const phase = (visualTime * .55 + decorSeed * .013) % 3;
        if (phase < 1.4) {
          g.save();
          g.globalAlpha = .16 * (1 - phase / 1.4);
          for (let i = 0; i < 3; i++) puff(x + 5 + i * 7, y - 2 - phase * 9 - i * 2, 2 + Math.round(phase * 2), '#d5dde4');
          g.restore();
        }
      }
      function decorFan(x, y) {
        pixelCircle(x + 9, y + 9, 10, dc('line'));
        pixelCircle(x + 9, y + 9, 9, dc('body'));
        pixelCircle(x + 9, y + 9, 7, dc('dark'));
        const a0 = visualTime * 8 + decorSeed;
        for (let i = 0; i < 4; i++) {
          const a = a0 + i * Math.PI / 2;
          pixelLine(x + 8, y + 8, x + 8 + Math.cos(a) * 6, y + 8 + Math.sin(a) * 6, dc('lit'), 2);
        }
        rect(x + 8, y + 8, 2, 2, dc('hi'));
        rect(x + 1, y + 9, 16, 1, dc('shade'));
        rect(x + 9, y + 1, 1, 16, dc('shade'));
      }
      function decorServerRack(x) {
        const y = FLOOR - 42;
        rect(x - 1, y - 1, 20, 43, dc('line'));
        rect(x, y, 18, 42, dc('shade'));
        rect(x, y, 18, 1, dc('lit'));
        for (let i = 0; i < 6; i++) {
          const uy = y + 3 + i * 6;
          rect(x + 2, uy, 14, 5, dc('dark'));
          rect(x + 2, uy, 14, 1, dc('body'));
          rect(x + 5, uy + 3, 5, 1, dc('line'));
          const on = Math.sin(visualTime * (2.4 + i * .9) + decorSeed * .2 + i * 1.7) > -.2;
          rect(x + 12, uy + 2, 2, 1, on ? dc('glow') : dc('glowDim'));
          if (i % 3 === 1) rect(x + 3, uy + 2, 1, 1, on ? PAL.warm : '#6a4a34');
        }
        rect(x + 2, y + 39, 14, 1, dc('body'));
        screw(x + 1, y + 1);
        screw(x + 15, y + 1);
      }
      function decorJunctionBox(x, y) {
        rect(x + 6, y - 8, 4, 8, dc('mid'));
        rect(x + 6, y - 8, 1, 8, dc('hi'));
        rect(x + 6, y + 16, 4, 6, dc('mid'));
        rect(x + 6, y + 16, 1, 6, dc('hi'));
        rect(x - 1, y - 1, 18, 18, dc('line'));
        rect(x, y, 16, 16, dc('body'));
        rect(x, y, 16, 1, dc('lit'));
        rect(x + 3, y + 4, 10, 7, PAL.warm);
        pixelLine(x + 8, y + 5, x + 6, y + 8, '#2a1d14', 1);
        pixelLine(x + 6, y + 8, x + 9, y + 8, '#2a1d14', 1);
        pixelLine(x + 9, y + 8, x + 7, y + 10, '#2a1d14', 1);
        screws(x, y, 16, 16);
        weld(x + 6, y - 1, 4);
        weld(x + 6, y + 16, 4);
        const spark = (visualTime * 1.3 + decorSeed * .07) % 4;
        if (spark < .22) {
          const k = Math.floor(spark * 40);
          rect(x + 16 + (k % 3), y + 12 - (k % 4), 1, 1, '#fff3c4');
          rect(x + 17 + (k % 2), y + 14 + (k % 3), 1, 1, '#ffd27a');
          rect(x + 15, y + 15 + (k % 2), 1, 1, '#ffffff');
        }
      }
      function decorHatch(x, y) {
        rect(x + 2, y - 1, 20, 26, dc('line'));
        rect(x - 1, y + 2, 26, 20, dc('line'));
        rect(x + 2, y, 20, 24, dc('mid'));
        rect(x, y + 2, 24, 20, dc('mid'));
        rect(x + 2, y, 20, 1, dc('hi'));
        rect(x + 3, y + 3, 18, 18, dc('shade'));
        for (let i = 0; i < 6; i++) {
          rect(x + 3 + i * 3, y + 3, 2, 2, PAL.warm);
          rect(x + 3 + i * 3, y + 19, 2, 2, PAL.warm);
        }
        rect(x + 7, y + 10, 10, 4, dc('dark'));
        rect(x + 8, y + 11, 8, 2, dc('hi'));
        for (const [bx, by] of [[1, 6], [22, 6], [1, 17], [22, 17]]) rect(x + bx, y + by, 1, 1, dc('hi'));
      }
      function decorLadder(x, y, h = 40) {
        rect(x - 1, y, 4, h, dc('line'));
        rect(x + 7, y, 4, h, dc('line'));
        rect(x, y, 2, h, dc('lit'));
        rect(x + 8, y, 2, h, dc('lit'));
        rect(x, y, 1, h, dc('hi'));
        for (let ry = y + 3; ry < y + h; ry += 6) {
          rect(x + 2, ry, 6, 2, dc('mid'));
          rect(x + 2, ry, 6, 1, dc('hi'));
        }
      }
      function decorHazardSign(x, y) {
        for (let r = 0; r < 12; r++) {
          const w = 2 + r;
          rect(x + 7 - Math.floor(w / 2) - 1, y + r, w + 2, 1, '#1a1420');
          rect(x + 7 - Math.floor(w / 2), y + r, w, 1, PAL.warm);
        }
        rect(x - 1, y + 12, 16, 1, '#1a1420');
        rect(x + 6, y + 4, 2, 4, '#1a1420');
        rect(x + 6, y + 9, 2, 1, '#1a1420');
        rect(x - 1, y + 14, 16, 4, '#1a1420');
        for (let i = 0; i < 4; i++) rect(x + i * 4, y + 15, 2, 2, PAL.warm);
      }
      function decorBeacon(x, y, alert) {
        rect(x - 1, y - 1, 12, 5, dc('line'));
        rect(x, y, 10, 3, dc('mid'));
        rect(x, y, 10, 1, dc('hi'));
        const pulse = (Math.sin(visualTime * 7 + decorSeed) + 1) / 2;
        rect(x + 1, y + 3, 8, 5, dc('line'));
        rect(x + 2, y + 3, 6, 4, alert ? (pulse > .5 ? '#ffd27a' : '#d0782f') : T('#2f4a5e'));
        rect(x + 3, y + 3, 1, 4, dc('dark'));
        rect(x + 6, y + 3, 1, 4, dc('dark'));
        if (alert && pulse > .5) rect(x + 4, y + 4, 2, 1, '#fff4d0');
      }
      function decorHolo(x, y) {
        const glow = dc('glow');
        rect(x - 1, y + 21, 18, 6, dc('line'));
        rect(x, y + 22, 16, 4, dc('body'));
        rect(x, y + 22, 16, 1, dc('hi'));
        rect(x + 3, y + 21, 10, 1, glow);
        const flick = Math.sin(visualTime * 13 + decorSeed) > .85 ? .35 : 1;
        g.save();
        g.globalAlpha = .12 * flick;
        for (let r = 0; r < 8; r++) rect(x + 5 - r * .4, y + 13 + r, 6 + r * .8, 1, glow);
        g.globalAlpha = .7 * flick;
        const spin = visualTime * 1.4;
        for (let a = 0; a < Math.PI * 2; a += .3) {
          rect(x + 8 + Math.cos(a) * 6, y + 8 + Math.sin(a) * 6, 1, 1, glow);
          rect(x + 8 + Math.cos(a) * 6 * Math.cos(spin), y + 8 + Math.sin(a) * 6, 1, 1, glow);
        }
        rect(x + 2, y + 8, 13, 1, glow);
        g.globalAlpha = .3 * flick;
        for (let ry = y + 1; ry < y + 16; ry += 2) rect(x + 1, ry, 15, 1, dc('screen'));
        g.restore();
      }
      function decorCrate(x, h = 18, w = 22) {
        const y = FLOOR - h;
        rect(x - 1, y - 1, w + 2, h + 1, dc('line'));
        rect(x, y, w, h, dc('mid'));
        rect(x, y, w, 2, dc('lit'));
        rect(x, y, w, 1, dc('hi'));
        rect(x + 2, y + 4, w - 4, h - 6, dc('body'));
        rect(x + 2, y + 4, w - 4, 1, dc('shade'));
        rect(x + 5, y, 2, h, dc('shade'));
        rect(x + w - 7, y, 2, h, dc('shade'));
        rect(x + 9, y + 8, w - 18, 1, PAL.warm);
        rect(x + 9, y + 10, Math.max(2, w - 22), 1, PAL.warm);
        weld(x + 1, y + 3, w - 2);
        screws(x, y, w, h);
      }
      function decorCrateStack(x) {
        decorCrate(x, 18, 24);
        const y = FLOOR - 31;
        rect(x + 4, y - 1, 18, 14, dc('line'));
        rect(x + 5, y, 16, 13, dc('mid'));
        rect(x + 5, y, 16, 1, dc('hi'));
        rect(x + 7, y + 3, 12, 8, dc('body'));
        rect(x + 12, y, 2, 13, dc('shade'));
        rect(x + 8, y + 6, 3, 1, PAL.warm);
      }
      function decorCanister(x) {
        const y = FLOOR - 24;
        rect(x - 1, y - 1, 14, 25, dc('line'));
        rect(x, y + 2, 12, 22, dc('mid'));
        rect(x + 1, y, 10, 2, dc('lit'));
        rect(x, y + 2, 2, 22, dc('lit'));
        rect(x + 10, y + 2, 2, 22, dc('shade'));
        rect(x, y + 5, 12, 1, dc('shade'));
        rect(x, y + 19, 12, 1, dc('shade'));
        rect(x + 4, y + 7, 4, 11, dc('screen'));
        const level = 3 + Math.round((Math.sin(visualTime * 1.1 + decorSeed) + 1) * 1.5);
        rect(x + 4, y + 7 + level, 4, 11 - level, dc('glow'));
        rect(x + 5, y + 7 + level, 1, 1, '#ffffff');
        rect(x + 3, y + 20, 6, 2, PAL.warm);
      }
      function decorLocker(x) {
        const y = FLOOR - 32;
        rect(x - 1, y - 1, 18, 33, dc('line'));
        rect(x, y, 16, 32, dc('body'));
        rect(x, y, 16, 1, dc('hi'));
        rect(x + 8, y + 2, 1, 29, dc('dark'));
        for (let i = 0; i < 3; i++) {
          rect(x + 2, y + 4 + i * 2, 5, 1, dc('dark'));
          rect(x + 10, y + 4 + i * 2, 5, 1, dc('dark'));
        }
        rect(x + 6, y + 15, 1, 4, dc('hi'));
        rect(x + 10, y + 15, 1, 4, dc('hi'));
        rect(x + 2, y + 24, 4, 2, PAL.warm);
        rect(x, y + 30, 16, 2, dc('shade'));
        weld(x + 1, y + 29, 14);
      }
      function decorConsole(x) {
        const y = FLOOR - 24;
        rect(x + 5, y + 11, 12, 13, dc('line'));
        rect(x + 6, y + 12, 10, 12, dc('shade'));
        rect(x + 6, y + 12, 1, 12, dc('lit'));
        rect(x - 1, y + 7, 24, 7, dc('line'));
        rect(x, y + 8, 22, 5, dc('mid'));
        rect(x, y + 8, 22, 1, dc('hi'));
        rect(x + 3, y + 10, 16, 2, dc('dark'));
        for (let i = 0; i < 6; i++) rect(x + 4 + i * 3, y + 10, 1, 1, Math.sin(visualTime * 4 + i + decorSeed) > .6 ? dc('glow') : dc('shade'));
        rect(x + 1, y - 1, 20, 9, dc('line'));
        rect(x + 2, y, 18, 7, dc('body'));
        rect(x + 3, y + 1, 16, 5, dc('screen'));
        const scroll = Math.floor(visualTime * 3 + decorSeed) % 5;
        for (let r = 0; r < 2; r++) rect(x + 4, y + 2 + r * 2, 6 + ((scroll + r * 2) % 5) * 2, 1, r === 0 ? dc('glow') : dc('glowDim'));
      }
      function decorFloorGrate(x) {
        rect(x, FLOOR + 1, 28, 4, dc('dark'));
        for (let i = 0; i < 7; i++) rect(x + 2 + i * 4, FLOOR + 1, 1, 4, T('#3a4e65'));
        const phase = (visualTime * .5 + decorSeed * .011) % 4;
        if (phase < 1.6) {
          g.save();
          g.globalAlpha = .14 * (1 - phase / 1.6);
          for (let i = 0; i < 3; i++) puff(x + 6 + i * 8, FLOOR - 3 - phase * 12 - i * 3, 2 + Math.round(phase * 2.5), '#d5dde4');
          g.restore();
        }
      }
      const onFloor = (draw, h) => (x, y) => { g.save(); g.translate(0, y + h - FLOOR); draw(x); g.restore(); };
      // [name, width, height, draw(x, y)] at native pixel scale for the ?dev=assets catalog.
      const DECOR_CATALOG = [
        ['pipe run', 48, 10, (x, y) => decorPipeRun(x, x + 48, y + 4, 0)],
        ['pipe drop', 9, 30, (x, y) => decorPipeDrop(x + 2, y, 30)],
        ['valve', 10, 13, decorValve],
        ['gauge', 13, 15, decorGauge],
        ['cable route', 40, 26, (x, y) => drawCableRoute([[x + 4, y + 2], [x + 4, y + 14], [x + 36, y + 14], [x + 36, y + 24]], 0)],
        ['cable tray', 40, 8, (x, y) => decorCableTray(x, y + 3)],
        ['monitor', 28, 22, (x, y) => decorMonitor(x, y)],
        ['terminal', 16, 12, decorTerminal],
        ['control panel', 22, 26, decorControlPanel],
        ['vent', 24, 12, decorVent],
        ['fan', 19, 19, decorFan],
        ['server rack', 18, 42, onFloor(decorServerRack, 42)],
        ['junction box', 19, 30, (x, y) => decorJunctionBox(x, y + 8)],
        ['hatch', 24, 24, decorHatch],
        ['ladder', 10, 40, (x, y) => decorLadder(x, y, 40)],
        ['hazard sign', 15, 18, decorHazardSign],
        ['beacon', 10, 8, (x, y) => decorBeacon(x, y, true)],
        ['holo display', 16, 27, decorHolo],
        ['crate', 22, 18, onFloor(x => decorCrate(x), 18)],
        ['crate stack', 24, 31, onFloor(decorCrateStack, 31)],
        ['canister', 12, 24, onFloor(decorCanister, 24)],
        ['locker', 16, 32, onFloor(decorLocker, 32)],
        ['console', 22, 24, onFloor(decorConsole, 24)],
        ['floor grate', 28, 5, onFloor(decorFloorGrate, 0)]
      ];
      // Decor per floor: each room's first bay is its entry (terminal, crates, the door beacon), the
      // other bays draw from patterns with at least one window per room; the floor's last bay stays
      // clear for the exit airlock. Seeded with the floor so a replayed run looks the same.
      function buildDecorLayout(rand = Math.random) {
        const wall = [];
        const floor = [];
        const routes = [];
        const windows = [];
        const grates = [];
        const pick = list => list[Math.floor(rand() * list.length)];
        const PATTERNS = {
          window: (bx, cx) => {
            windows.push([bx + 48, 224]);
            floor.push(['console', cx - 11]);
            wall.push(['vent', cx - 92, 172], ['vent', cx + 68, 172]);
            routes.push([[cx, FLOOR - 12], [cx, 182]]);
          },
          ops: (bx, cx) => {
            wall.push(['monitor', cx - 72, 56], ['monitor', cx + 44, 56], ['controlPanel', cx - 11, 106], ['junctionBox', bx + 56, 110]);
            floor.push(['serverRack', bx + 20], ['serverRack', bx + 40], ['locker', bx + 264], ['locker', bx + 284]);
            routes.push([[bx + 64, 132], [bx + 64, 146], [bx + 29, 146], [bx + 29, FLOOR - 42]]);
            routes.push([[cx - 58, 78], [cx - 58, 92], [cx - 4, 92], [cx - 4, 106]]);
            routes.push([[cx + 58, 78], [cx + 58, 92], [cx + 4, 92], [cx + 4, 106]]);
          },
          hatch: (bx, cx) => {
            wall.push(['hatch', cx + 40, 106], ['terminal', cx + 92, 116]);
            floor.push(['crateStack', bx + 24], ['crate', bx + 236]);
            routes.push([[cx + 100, 128], [cx + 100, 182]]);
          },
          holo: (bx, cx) => {
            wall.push(['holo', cx + 60, 58], ['junctionBox', cx + 64, 110]);
            floor.push(['canister', cx + 40], ['canister', cx + 56], ['canister', cx + 72]);
            routes.push([[cx + 72, 132], [cx + 72, 152], [cx + 46, 152], [cx + 46, FLOOR - 24]]);
          },
          fan: (bx, cx) => {
            wall.push(['fan', bx + 40, 54], ['terminal', bx + 46, 116]);
            floor.push(['locker', bx + 72]);
            routes.push([[bx + 54, 128], [bx + 54, 182]]);
          }
        };
        for (let r = 0; r < FLOOR_ROOMS; r++) {
          const b0 = r * 4;
          const entry = b0 * WALL_BAY;
          wall.push(['terminal', r === 0 ? 236 : entry + 150, 116]);
          floor.push(['crateStack', entry + 268]);
          const last = r === FLOOR_ROOMS - 1;
          const windowBay = 1 + Math.floor(rand() * (last ? 2 : 3));
          let previous = '';
          for (let i = 1; i <= 3; i++) {
            if (last && i === 3) continue;
            const bx = (b0 + i) * WALL_BAY;
            const nearDoor = i === 3;
            let kind = i === windowBay ? 'window' : pick(nearDoor ? ['window', 'holo', 'fan'] : ['window', 'ops', 'hatch', 'holo', 'fan']);
            if (kind === 'window' && previous === 'window' && i !== windowBay) kind = nearDoor ? 'holo' : 'ops';
            PATTERNS[kind](bx, bx + WALL_BAY / 2);
            previous = kind;
          }
          grates.push((b0 + 1 + Math.floor(rand() * (last ? 2 : 3))) * WALL_BAY + 120 + Math.floor(rand() * 80));
        }
        GATE_XS.forEach((gx, room) => {
          const side = room < FLOOR_ROOMS - 1 ? gx + 36 : gx - 30;
          wall.push(['beacon', side, 40, room], ['hazardSign', side, 112]);
        });
        const drops = [];
        for (let k = 1; k < FLOOR_ROOMS * 4; k += 2) drops.push([k * WALL_BAY + 16, k % 4 === 1 ? 'valve' : 'gauge']);
        return { wall, floor, routes, drops, grates, windows };
      }
      const SHIP_LAYOUT = buildDecorLayout(seededRandom(7));
      const WALL_DECOR = {
        fan: [decorFan, 20], monitor: [decorMonitor, 30], controlPanel: [decorControlPanel, 24], vent: [decorVent, 26],
        junctionBox: [decorJunctionBox, 20], terminal: [decorTerminal, 18], hazardSign: [decorHazardSign, 16], holo: [decorHolo, 18],
        hatch: [decorHatch, 26]
      };
      const FLOOR_DECOR = {
        crate: [x => decorCrate(x), 24], crateStack: [decorCrateStack, 26], canister: [decorCanister, 14], locker: [decorLocker, 18],
        serverRack: [decorServerRack, 20], console: [decorConsole, 24]
      };
      const onScreen = (sx, w) => sx > -w - 12 && sx < scene.width + 12;

      function drawShipDecor(cam, layer) {
        if (!game.floor) return;
        const L = game.layout || SHIP_LAYOUT;
        if (layer === 'wall') {
          let start = 0;
          for (const [wx, ww] of L.windows.concat([[game.worldWidth + 20, 0]])) {
            decorPipeRun(start, wx - 10, 38, cam);
            start = wx + ww + 10;
          }
          decorPipeRun(0, game.worldWidth, 177, cam);
          for (const [wx, kind] of L.drops) {
            const sx = Math.round(wx - cam);
            if (!onScreen(sx, 12)) continue;
            decorSeed = wx;
            decorPipeDrop(sx, 43, 44);
            if (kind === 'gauge') decorGauge(sx - 4, 84);
            else decorValve(sx - 3, 86);
          }
          for (const [kind, wx, y, room] of L.wall) {
            const sx = Math.round(wx - cam);
            decorSeed = wx;
            if (kind === 'beacon') {
              if (onScreen(sx, 12)) decorBeacon(sx, y, !game.floor.rooms[room].cleared);
              continue;
            }
            const [draw, w] = WALL_DECOR[kind];
            if (onScreen(sx, w)) draw(sx, y);
          }
        } else if (layer === 'floor') {
          for (const [kind, wx] of L.floor) {
            const [draw, w] = FLOOR_DECOR[kind];
            const sx = Math.round(wx - cam);
            decorSeed = wx;
            if (onScreen(sx, w)) draw(sx);
          }
        } else if (layer === 'cables') {
          for (const route of L.routes) {
            const xs = route.map(pt => pt[0]);
            if (Math.max(...xs) < cam - 10 || Math.min(...xs) > cam + scene.width + 10) continue;
            drawCableRoute(route, cam);
          }
        } else if (layer === 'grates') {
          for (const wx of L.grates) {
            const sx = Math.round(wx - cam);
            decorSeed = wx;
            if (onScreen(sx, 28)) decorFloorGrate(sx);
          }
        }
      }

      const catalogPixels = [];
      function measureCatalog() {
        const size = 64;
        for (let i = 0; i < DECOR_CATALOG.length; i++) {
          const [, w, h, draw] = DECOR_CATALOG[i];
          g.clearRect(0, 0, size, size);
          draw(Math.round((size - w) / 2), Math.round((size - h) / 2));
          try {
            const data = g.getImageData(0, 0, size, size).data;
            let count = 0;
            for (let p = 3; p < data.length; p += 4) if (data[p] > 0) count++;
            catalogPixels[i] = count;
          } catch (_) { catalogPixels[i] = 0; }
        }
        g.clearRect(0, 0, size, size);
      }
      // ---------- Direction A interface assets (Build 33): procedural pixel plates in the title menu's
      // language, shown at ?dev=ui for approval before they replace the live CSS. Stepped two-pixel slant
      // on the left, gradient rim teal -> azure -> cobalt -> violet, navy glass with scanlines, a gold bar
      // riding the slant, a white top highlight and a dark base.
      const UI_RIM = ['#8ff7e8', '#5ab4ff', '#4f72f2', '#7a5cf0'];
      function holoPlate(x, y, w, h, o = {}) {
        const slant = o.slant ?? Math.min(10, Math.round(h * .6));
        const steps = Math.max(1, Math.round(slant / 2));
        const cut = row => Math.round(slant * (1 - row / h));
        const deck = DECKS[run?.deck || 0]?.key || 'blue';
        const rim = o.rim || (deck === 'orange' ? ['#ffe0a0', '#ffb35a', '#f07a3c', '#b04a6a'] : deck === 'purple' ? ['#e2ccff', '#b698de', '#7a5cf0', '#3a2a8a'] : UI_RIM);
        const glassA = o.fill || (deck === 'orange' ? '#2c1a16' : deck === 'purple' ? '#1e1438' : '#121e46');
        const glassB = deck === 'orange' ? '#160c0a' : deck === 'purple' ? '#0e0820' : '#080c22';
        // Body rows: left edge stepped every two rows, vertical gradient, scanline every 4th row.
        for (let r = 0; r < h; r++) {
          const left = x + Math.floor(cut(r) / 2) * 2;
          const k = r / h;
          const base = tintMix(glassA, glassB, k);
          rect(left, y + r, x + w - left, 1, r % 4 === 2 ? tintMix(base, '#7ff0e0', .05) : base);
        }
        // Rim: top edge in the gradient, right edge violet, bottom edge dark, slanted edge in the gradient.
        for (let i = 0; i < w; i++) {
          const k = i / w;
          const c = k < .3 ? rim[0] : k < .6 ? rim[1] : k < .85 ? rim[2] : rim[3];
          if (i >= cut(0)) rect(x + i, y - 1, 1, 1, c);
        }
        rect(x + w, y - 1, 1, h + 2, rim[3]);
        rect(x + cut(h - 1), y + h, w - cut(h - 1) + 1, 1, '#06091a');
        for (let r = 0; r < h; r++) rect(x + Math.floor(cut(r) / 2) * 2 - 1, y + r, 1, 1, r < h / 2 ? rim[0] : rim[1]);
        // Gold bar riding the slant, white highlight under the top rim, dark base shade.
        if (o.bar !== false) for (let r = 2; r < h - 2; r++) rect(x + Math.floor(cut(r) / 2) * 2 + 1, y + r, 2, 1, r < 4 ? '#fff1b8' : '#f4c24f');
        rect(x + cut(0) + 1, y, w - cut(0) - 2, 1, 'rgba(255,255,255,.14)');
        rect(x + cut(h - 1) + 1, y + h - 2, w - cut(h - 1) - 2, 1, 'rgba(0,0,0,.35)');
        if (o.sheen) {
          const sx = x + ((visualTime * 40 + (o.sheen * 13)) % (w + 20)) - 10;
          g.save(); g.globalAlpha = .12; rect(sx, y, 3, h, '#ffffff'); g.restore();
        }
      }
      // Render a plate through the scene canvas and hand it to CSS as a nine-slice border image.
      const plateCache = new Map();
      function plateUrl(w, h, opts = {}) {
        const key = `${w}x${h}|${JSON.stringify(opts)}|${document.body.dataset.deck || 'blue'}`;
        if (plateCache.has(key)) return plateCache.get(key);
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, w + 4, h + 4);
        holoPlate(2, 2, w, h, { ...opts, sheen: 0 });
        g.restore();
        const oc = document.createElement('canvas');
        oc.width = w + 4;
        oc.height = h + 4;
        const octx = oc.getContext('2d');
        octx.drawImage(scene, 0, 0, w + 4, h + 4, 0, 0, w + 4, h + 4);
        const url = typeof oc.toDataURL === 'function' ? `url(${oc.toDataURL('image/png')})` : 'none';
        plateCache.set(key, url);
        return url;
      }
      function applyPlates() {
        if (!ui.hud || !scene.width) return;
        const set = (el, url, slice, px) => { if (!el) return; el.style.setProperty('--plate', url); el.style.setProperty('--plate-slice', String(slice)); el.style.setProperty('--plate-px', px); };
        const px = hudMeters.px || 2;
        set(ui.hud, plateUrl(120, 30, { slant: 12 }), 14, `${14 * px}px`);
        document.querySelectorAll('.pause-btn:not(.primary)').forEach(el => set(el, plateUrl(100, 18, { slant: 10 }), 12, '24px'));
        document.querySelectorAll('.pause-btn.primary').forEach(el => set(el, plateUrl(100, 18, { slant: 10, fill: '#7ff0e0', rim: ['#ffffff', '#a9fff0', '#7ff0e0', '#4fbfb0'] }), 12, '24px'));
        set(ui.slotPanel, plateUrl(160, 60, { slant: 14 }), 16, '32px');
        document.querySelectorAll('.slot-discard, .slot-roll, .spin-prompt').forEach(el => set(el, plateUrl(100, 18, { slant: 10 }), 12, '24px'));
        set(ui.pauseButton, plateUrl(24, 24, { slant: 8, bar: false }), 10, '20px');
        document.querySelectorAll('.slot-card').forEach(el => {
          const gun = slotItem(el.dataset.gun) || WEAPONS.red;
          set(el, plateUrl(100, 40, { slant: 10, rim: [gun.light, gun.color, gun.dark, '#7a5cf0'] }), 12, '24px');
        });
      }
      // ---------- Hero model candidates (Build 37, ?dev=hero): three bodies in the Ice Scout palette drawn
      // from one parametric model, so proportions can be chosen before the live sprite is rebuilt.
      // P: head (w,h), shoulder width, torso height, leg length, coat length. Poses: idle, run.
      const HERO_PROPS = {
        compact: { name: 'A  COMPACT 34px', head: [8, 8], shoulders: 10, torso: 10, legs: 12, coat: 14 },
        heroic: { name: 'B  HEROIC 40px', head: [9, 9], shoulders: 12, torso: 12, legs: 15, coat: 18 },
        lanky: { name: 'C  LANKY 44px', head: [9, 9], shoulders: 11, torso: 13, legs: 18, coat: 21 },
        // Realistic proportions: six heads tall at 48px (fits the rooms after a clearance pass) and the
        // Street Fighter II ratio, six and a half heads, at 56px (needs taller rooms).
        real: { name: 'D  REAL 48px (6 heads)', head: [8, 8], shoulders: 12, torso: 14, legs: 22, coat: 24 },
        sf2: { name: 'E  SF2 56px (6.5 heads)', head: [8, 9], shoulders: 13, torso: 17, legs: 26, coat: 28 }
      };
      function drawHeroCandidate(x, groundY, P, pose, t, st = null) {
        const C = HERO_PALETTES.ice;
        const run = st ? st.run > .12 : pose === 'run';
        const ph = st ? st.phase : t * 9;
        const amp = st ? st.run : 1;
        const air = !!st?.air;
        const stride = run ? Math.sin(ph) * amp : air ? .4 : 0;
        const bob = run ? Math.round((1 - Math.abs(Math.cos(ph))) * 1.5 * amp) : 0;
        const aim = st?.aim || null;
        const lookX = aim ? clamp(aim.x, -1, 1) : 0;
        const lookY = aim ? clamp(aim.y, -1, 1) : 0;
        const hurt = !!st?.hurt;
        const [hw, hh] = P.head;
        const hipY = groundY - P.legs + (air ? -2 : 0) + (st?.landing ? 2 : 0);
        const torsoTop = hipY - P.torso;
        const headTop = torsoTop - hh - 1 + Math.round(lookY * 1.35);
        const lean = run ? 2 : hurt ? -2 : 0;
        const idleBreath = !run && !air && Math.sin(t * 2.4) > .3 ? 1 : 0;
        const O = (rx, ry, w, h, c) => { rect(x + rx - 1, ry - 1 + bob, w + 2, h + 2, C.outline); };
        const R = (rx, ry, w, h, c) => rect(x + rx, ry + bob, w, h, c);
        // Shadow.
        rect(x - 6, groundY + 1, P.shoulders + 10, 2, '#0a1223');
        // Coat (behind): two split tails that swing opposite the stride, silver lining at the hem.
        const coatTop = torsoTop + 3;
        for (const [ox, sw] of [[-2, -1], [1, 1]]) {
          const swing = Math.round(stride * 3 * sw) - (run ? 3 : 0);
          O(ox - 3 + swing, coatTop, 5, P.coat);
        }
        for (const [ox, sw] of [[-2, -1], [1, 1]]) {
          const swing = Math.round(stride * 3 * sw) - (run ? 3 : 0);
          R(ox - 3 + swing, coatTop, 5, P.coat, C.cape);
          R(ox - 3 + swing, coatTop, 1, P.coat, C.capeLight);
          R(ox - 3 + swing, coatTop + P.coat - 1, 5, 1, C.lining);
        }
        // Legs: thigh, shin and boot with a knee bend in the run; tucked in the air.
        const leg = (lx, k, near) => {
          const lift = run ? Math.max(0, k) * 4 : air ? (near ? 5 : 2) : 0;
          const kneeX = lx + Math.round(k * 3) + (run ? 1 : 0);
          const footX = lx + Math.round(k * 5);
          const half = Math.round(P.legs / 2);
          O(lx, hipY, 4, half); O(kneeX, hipY + half - 1, 4, half - lift + 1); O(footX - 1, groundY - 3 - lift, 7, 3);
          R(lx, hipY, 4, half, near ? C.suit : C.suitShade);
          R(kneeX, hipY + half - 1, 4, Math.max(1, half - lift), near ? C.suit : C.suitShade);
          R(kneeX + 1, hipY + half, 1, 2, C.gold);
          R(footX - 1, groundY - 3 - lift, 7, 3, near ? C.boot : C.bootShade);
          R(footX - 1, groundY - 3 - lift, 7, 1, C.gold);
        };
        leg(1 + lean, -stride, false);
        // Torso: navy panel, teal-white chest plate, silver trim, violet gem, high collar.
        const tw = P.shoulders;
        const tx = 2 + lean;
        O(tx, torsoTop, tw, P.torso);
        R(tx, torsoTop, tw, P.torso, C.suit);
        R(tx + 1, torsoTop + 1, tw - 2, Math.round(P.torso * .55), C.armor);
        R(tx + 1, torsoTop + 1 + Math.round(P.torso * .55), tw - 2, 1, C.armorShade);
        R(tx + 1, torsoTop + 1, 1, Math.round(P.torso * .55), C.armorShade);
        R(tx + Math.round(tw / 2) - 1, torsoTop + 3, 2, 2, C.glow);
        R(tx, torsoTop + P.torso - 2, tw, 1, C.gold);
        // Shading planes: the back third of the torso and plate in shadow, a lit edge at the front,
        // a waist seam, and two coat folds.
        R(tx, torsoTop + 1, 3, P.torso - 3, C.suitShade);
        R(tx + 1, torsoTop + 1, 2, Math.round(P.torso * .55), C.armorShade);
        R(tx + tw - 2, torsoTop + 2, 1, Math.round(P.torso * .5) - 1, '#ffffff');
        R(tx + 2, torsoTop + Math.round(P.torso * .55) + 2, tw - 4, 1, C.suitShade);
        R(tx + 1, torsoTop + 1 - idleBreath, tw - 2, 1, C.armor);
        // Shoulders and collar.
        O(tx - 2, torsoTop - 1, 4, 4); R(tx - 2, torsoTop - 1, 4, 4, C.armor); R(tx - 2, torsoTop - 1, 4, 1, C.gold);
        O(tx + tw - 2, torsoTop - 1, 4, 4); R(tx + tw - 2, torsoTop - 1, 4, 4, C.armor); R(tx + tw - 2, torsoTop - 1, 4, 1, C.gold);
        R(tx + 2, torsoTop - 2, tw - 4, 2, C.capeLight);
        R(tx + 2, torsoTop - 2, tw - 4, 1, C.lining);
        // Front leg over the coat.
        leg(tx + tw - 5, stride, true);
        // Arms: back arm swings opposite; the front arm holds the pistol along the aim.
        const swing = Math.round(-stride * 3);
        O(tx + 1 + swing, torsoTop + 3, 3, 6); R(tx + 1 + swing, torsoTop + 3, 3, 6, C.suitShade); R(tx + 1 + swing, torsoTop + 8, 3, 2, C.armorShade);
        const ax = aim ? aim.x : 1;
        const ay = aim ? aim.y : 0;
        const sx = x + tx + tw - 2;
        const sy = torsoTop + 4 + bob;
        const ex = sx + Math.round(ax * 7);
        const ey = sy + Math.round(ay * 7);
        pixelLine(sx - 1, sy - 1, ex - 1, ey - 1, C.outline, 5);
        pixelLine(sx, sy, ex, ey, C.suit, 3);
        rect(ex - 1, ey - 1, 4, 4, C.outline);
        rect(ex, ey, 2, 2, C.armor);
        const gx = ex + Math.round(ax * 3);
        const gy = ey + Math.round(ay * 3);
        pixelLine(gx - 1, gy - 1, gx + Math.round(ax * 6) - 1, gy + Math.round(ay * 6) - 1, C.outline, 4);
        pixelLine(gx, gy, gx + Math.round(ax * 6), gy + Math.round(ay * 6), C.gun, 2);
        rect(gx + Math.round(ax * 6), gy + Math.round(ay * 6), 1, 1, C.glow);
        // Head: larger, with a jaw, brow, long eye, profile nose, level mouth, rosy cheek, blond mass.
        const hx = tx + Math.round(tw / 2) - Math.round(hw / 2) + 1 + lean + Math.round(lookX * 1.25);
        O(hx, headTop, hw, hh);
        R(hx, headTop, hw, hh, C.skin);
        R(hx + 1, headTop + hh, hw - 2, 1, C.skin);
        R(hx + hw, headTop + Math.round(hh * .45), 1, 2, C.skin);
        R(hx + hw, headTop + Math.round(hh * .45) + 1, 1, 1, C.skinShade);
        R(hx, headTop + 3, 1, hh - 3, C.skinShade);
        R(hx + 2, headTop + hh, hw - 4, 1, C.skinShade);
        const ey2 = headTop + Math.round(hh * .5);
        const eyeX = aim ? Math.round(lookX * .65) : 0;
        const eyeY = aim ? Math.round(lookY * .65) : 0;
        const blink = st ? st.blink : false;
        R(hx + hw - 3 + eyeX, ey2 - 1 + eyeY, 3, 1, C.hairShade);
        R(hx + hw - 3 + eyeX, ey2 + eyeY, 2, 1, blink ? C.skinShade : '#f8f4ee');
        R(hx + hw - 2 + eyeX, ey2 + eyeY, 1, 1, blink ? C.skinShade : C.eye);
        R(hx + hw - 1 + eyeX, ey2 + 1 + eyeY, 1, 1, C.skinShade);
        R(hx + hw - 3 + eyeX, ey2 + 2 + eyeY, 1, 1, C.cheek);
        R(hx + hw - 3, headTop + hh - 2, 2, 1, C.skinShade);
        R(hx + 1, headTop + 1, hw - 3, 1, '#ffffff');
        // Hair: cap over the crown, mass down the back with a wave, light streak.
        O(hx - 1, headTop - 2, hw + 1, 3);
        R(hx - 1, headTop - 2, hw + 1, 3, C.hair);
        R(hx + 1, headTop - 2, hw - 3, 1, C.hairLight);
        for (let i = 0; i < hh + 6; i++) {
          const w = i < 4 ? 4 : i < hh ? 3 : 2;
          const wave = Math.round(Math.sin(i * .6 - t * 6) * (i / (hh + 6)) * 2) - (run ? Math.round(i * .35) : 0);
          R(hx - 3 + wave, headTop + i, w, 1, i < hh + 2 ? C.hair : C.hairShade);
          if (i % 3 === 1 && i < hh) R(hx - 2 + wave, headTop + i, 1, 1, C.hairLight);
        }
      }
      function drawHeroCatalog() {
        const W = scene.width;
        rect(0, 0, W, scene.height, '#0b0f1c');
        label(`AUREL MODEL CANDIDATES - ICE SCOUT - Build ${BUILD}`, 8, 10, '#e8e4d9', 5);
        const keys = Object.keys(HERO_PROPS);
        keys.forEach((key, i) => {
          const P = HERO_PROPS[key];
          const x0 = 20 + i * Math.round((W - 30) / keys.length);
          const ground = 170;
          rect(x0 - 14, ground, 78, 4, T('#2e4157'));
          rect(x0 - 14, ground + 4, 78, 20, T('#172138'));
          drawHeroCandidate(x0, ground, P, 'idle', visualTime);
          drawHeroCandidate(x0 + 36, ground, P, 'run', visualTime);
          label(P.name, x0 + 24, ground + 36, '#fff6dc', 4, 'center');
          label(`head ${P.head[0]}x${P.head[1]}  legs ${P.legs}  coat ${P.coat}`, x0 + 24, ground + 46, '#8a9bd0', 3, 'center');
          // Room clearance marker: today's platform ceiling sits 42px above a ledge.
          rect(x0 - 14, ground - 42, 78, 1, '#ff5a64');
        });
        label('idle  /  run frame', W / 2, 30, '#5f6a90', 4, 'center');
      }
      function drawUiCatalog() {
        const W = scene.width;
        rect(0, 0, W, scene.height, '#0b0f1c');
        label(`DIRECTION A - INTERFACE ASSETS - Build ${BUILD}`, 8, 10, '#e8e4d9', 5);
        // 1. HUD strip: HP cells, power conduit with stored cells, room pill, threats badge, coin.
        holoPlate(10, 22, 214, 26, { sheen: 1 });
        label('HP', 24, 30, '#7dff9a', 4);
        for (let i = 0; i < 5; i++) { rect(36 + i * 8, 28, 7, 7, '#0f2a1c'); rect(37 + i * 8, 29, 5, 5, i < 4 ? PAL.life : '#2f8a52'); rect(37 + i * 8, 29, 5, 1, '#c9fbd6'); }
        label('PWR 07', 86, 30, '#ff9a7a', 4);
        for (let i = 0; i < 20; i++) { const sx = 86 + i * 4 + (i >= 15 ? 3 : 0); rect(sx, 37, 3, 6, i < 7 ? PAL.danger : i >= 15 ? '#2a2416' : '#0d1626'); if (i < 7) rect(sx, 37, 3, 1, '#ffb4a2'); }
        rect(145, 36, 1, 8, '#3d4f64');
        rect(86, 45, 76, 2, '#1b1d33'); rect(86, 45, 30, 2, '#ff8a2a');
        holoPlate(168, 26, 44, 9, { slant: 4, bar: false, fill: '#0e2a34' }); label('ROOM 3/5', 176, 33, '#7ff0e0', 4);
        holoPlate(168, 37, 44, 9, { slant: 4, bar: false, fill: '#3a0e18', rim: ['#ff8f8f', '#ff5a64', '#b8384c', '#7a1f34'] }); rect(172, 40, 3, 3, '#ff5a64'); label('THREATS 4', 178, 44, '#ffb4a2', 4);
        fillPoly([[218, 27], [222, 29], [222, 33], [218, 35], [214, 33], [214, 29]], '#ffd36c'); rect(217, 30, 2, 2, '#7ff0e0'); label('12', 219, 44, '#ffd36c', 4, 'center');
        // 2. Pause column: five plates, RESUME filled teal, the rest glass; BACK style below.
        for (let i = 0; i < 5; i++) {
          const y = 60 + i * 19;
          holoPlate(10, y, 110, 15, i === 0 ? { fill: '#7ff0e0', rim: ['#ffffff', '#a9fff0', '#7ff0e0', '#4fbfb0'], sheen: 2 } : { sheen: 2 + i });
          label(['RESUME  >', 'RESTART', 'SETTINGS', 'HOW TO PLAY', 'MAIN MENU'][i], 24, y + 10, i === 0 ? '#0b0814' : '#fff6dc', 5);
        }
        holoPlate(10, 158, 110, 15, { fill: '#0e1830' }); label('<  BACK', 24, 168, '#a9c0ff', 5);
        // 3. Touch faces: D-pad arms as plates, FIRE ring in the gun colour, DASH ring in teal.
        const dx = 170; const dy = 110;
        holoPlate(dx - 10, dy - 34, 20, 24, { slant: 4, bar: false }); holoPlate(dx - 10, dy + 10, 20, 24, { slant: 4, bar: false });
        holoPlate(dx - 34, dy - 10, 24, 20, { slant: 4, bar: false }); holoPlate(dx + 10, dy - 10, 24, 20, { slant: 4, bar: false });
        pixelCircle(dx, dy, 9, '#0b0814'); pixelCircle(dx, dy, 8, '#3a4d7a'); pixelCircle(dx, dy, 5, '#14203c'); rect(dx - 5, dy - 8, 10, 2, '#f4c24f');
        fillPoly([[dx, dy - 30], [dx - 5, dy - 22], [dx + 5, dy - 22]], PAL.warm); fillPoly([[dx, dy + 30], [dx - 5, dy + 22], [dx + 5, dy + 22]], '#f4e8c7');
        fillPoly([[dx - 30, dy], [dx - 22, dy - 5], [dx - 22, dy + 5]], '#f4e8c7'); fillPoly([[dx + 30, dy], [dx + 22, dy - 5], [dx + 22, dy + 5]], '#f4e8c7');
        const fx = 250; const fy = 112;
        for (let a = 0; a < 48; a++) { const t = a / 48; const c = t < .3 ? '#ffc4b4' : t < .6 ? PAL.danger : t < .85 ? '#9b2f45' : '#7a5cf0'; rect(fx + Math.round(Math.cos(t * Math.PI * 2) * 26), fy + Math.round(Math.sin(t * Math.PI * 2) * 26), 2, 2, c); }
        pixelCircle(fx, fy, 24, '#1a1030'); pixelCircle(fx, fy, 14, '#0b0814'); pixelCircle(fx, fy, 13, '#ff8a8f'); pixelCircle(fx, fy - 2, 8, '#ffb4a2'); rect(fx - 3, fy - 6, 6, 2, '#fff0ea'); rect(fx - 7, fy - 25, 14, 2, '#f4c24f'); label('FIRE', fx, fy + 4, '#3a1020', 4, 'center');
        const sx = 312; const sy = 112;
        for (let a = 0; a < 40; a++) { const t = a / 40; const c = t < .4 ? '#7ff0e0' : t < .7 ? '#5ab4ff' : '#7a5cf0'; rect(sx + Math.round(Math.cos(t * Math.PI * 2) * 18), sy + Math.round(Math.sin(t * Math.PI * 2) * 18), 2, 2, c); }
        pixelCircle(sx, sy, 16, '#0e2a34'); rect(sx - 5, sy - 17, 10, 2, '#f4c24f');
        fillPoly([[sx - 9, sy - 6], [sx - 3, sy], [sx - 9, sy + 6], [sx - 12, sy + 6], [sx - 6, sy], [sx - 12, sy - 6]], '#7ff0e0'); fillPoly([[sx - 1, sy - 6], [sx + 5, sy], [sx - 1, sy + 6], [sx - 4, sy + 6], [sx + 2, sy], [sx - 4, sy - 6]], '#7ff0e0'); label('DASH', sx, sy + 13, '#f4e8c7', 4, 'center');
        // 4. Reward card: gun-coloured rim, icon well, name, line, HELD tag.
        holoPlate(236, 150, 96, 40, { rim: ['#ffd08a', '#ff8a2a', '#a8461e', '#7a5cf0'], sheen: 3 });
        pixelCircle(254, 170, 11, '#06091a'); pixelCircle(254, 170, 10, '#1a1030'); drawWeaponSymbol(g, 'heat', 250, 166);
        label('HEAT GUN', 270, 162, '#ffd08a', 5); label('Hold to charge, release a beam.', 270, 172, '#c8d4ff', 3); holoPlate(300, 146, 30, 8, { slant: 3, bar: false, fill: '#2a1e08', rim: ['#fff1b8', '#ffd36c', '#f4c24f', '#b5832e'] }); label('HELD +1', 305, 152, '#ffd36c', 3);
        // 5. Dash guide: dotted path thinning to a ring reticle with four ticks and a spinning inner ring.
        const gx = 150; const gy = 200;
        for (let d = 0; d < 70; d += 6) { g.save(); g.globalAlpha = .9 - d / 90; rect(gx + d, gy - Math.round(d * .25), d < 40 ? 2 : 1, d < 40 ? 2 : 1, '#7ff0e0'); g.restore(); }
        const rx = gx + 78; const ry = gy - 20;
        for (let a = 0; a < 16; a++) rect(rx + Math.round(Math.cos(a * Math.PI / 8) * 8), ry + Math.round(Math.sin(a * Math.PI / 8) * 8), 1, 1, '#7ff0e0');
        for (let a = 0; a < 4; a++) { const an = a * Math.PI / 2 + visualTime * 3; rect(rx + Math.round(Math.cos(an) * 5), ry + Math.round(Math.sin(an) * 5), 1, 1, '#ffffff'); }
        rect(rx - 12, ry, 3, 1, '#7ff0e0'); rect(rx + 10, ry, 3, 1, '#7ff0e0'); rect(rx, ry - 12, 1, 3, '#7ff0e0'); rect(rx, ry + 10, 1, 3, '#7ff0e0'); rect(rx, ry, 1, 1, '#ffffff');
        label('dash guide', gx, gy + 14, '#8a9bd0', 4);
        // 6. Pause button.
        holoPlate(10, 190, 18, 18, { slant: 6, bar: false }); rect(16, 195, 2, 8, '#fff6dc'); rect(21, 195, 2, 8, '#fff6dc');
        label('pause', 19, 216, '#8a9bd0', 4, 'center');
        label('HUD strip  |  pause column  |  D-pad  FIRE  DASH  |  reward card  |  dash guide', 8, scene.height - 6, '#5f6a90', 4);
      }
      function drawCatalog() {
        const W = scene.width;
        const cols = 8;
        const cell = 58;
        const gap = 4;
        const startX = Math.round((W - (cols * cell + (cols - 1) * gap)) / 2);
        rect(0, 0, W, scene.height, '#1a1720');
        label(`SHIP DECOR (${DECOR_CATALOG.length}) - ${deckTheme.toUpperCase()} DECK - Build ${BUILD} - tap to switch deck`, startX, 11, '#e8e4d9', 5);
        DECOR_CATALOG.forEach(([name, w, h, draw], i) => {
          const cx = startX + (i % cols) * (cell + gap);
          const cy = 16 + Math.floor(i / cols) * (cell + 16);
          rect(cx, cy, cell, cell, '#25212f');
          decorSeed = i * 53;
          draw(cx + Math.round((cell - w) / 2), cy + Math.round((cell - h) / 2));
          label(`${name} (${catalogPixels[i] || '-'})`, cx, cy + cell + 7, '#e8e4d9', 4.5);
        });
      }

      // ---------- Title logo: procedural pixel wordmark (gold bevel, cobalt shadow, sweeping shine).
      const LOGO_GLYPHS = {
        A: ['....#....', '...###...', '...###...', '..##.##..', '..##.##..', '.##...##.', '.##...##.', '.#######.', '##.....##', '##.....##', '##.....##', '##.....##', '###...###'],
        U: ['###...###', '##.....##', '##.....##', '##.....##', '##.....##', '##.....##', '##.....##', '##.....##', '##.....##', '##.....##', '###...###', '.#######.', '..#####..'],
        R: ['#######..', '##....##.', '##.....##', '##.....##', '##....##.', '#######..', '##..##...', '##...##..', '##....##.', '##.....##', '##.....##', '##.....##', '###....##'],
        E: ['#########', '##.......', '##.......', '##.......', '##.......', '#######..', '##.......', '##.......', '##.......', '##.......', '##.......', '##.......', '#########'],
        P: ['#######..', '##....##.', '##.....##', '##.....##', '##....##.', '#######..', '##.......', '##.......', '##.......', '##.......', '##.......', '##.......', '###......'],
        S: ['..#####..', '.##...##.', '##.....##', '##.......', '##.......', '.###.....', '..#####..', '.....###.', '.......##', '##.....##', '##.....##', '.##...##.', '..#####..'],
        D: ['######...', '##...###.', '##....##.', '##.....##', '##.....##', '##.....##', '##.....##', '##.....##', '##.....##', '##.....##', '##....##.', '##...###.', '######...'],
        L: ['###......', '##.......', '##.......', '##.......', '##.......', '##.......', '##.......', '##.......', '##.......', '##.......', '##.......', '##.......', '#########']
      };
      const LOGO_RAMP = ['#fff7dc', '#fff2c4', '#ffe7a0', '#ffde86', '#ffd36c', '#f7c457', '#f4c24f', '#ebb245', '#dfa13c', '#d39234', '#c4822e', '#b5732a', '#a86726'];
      const logoCanvas = document.getElementById('titleLogo');
      const logoMask = (() => {
        const word = 'AUREL';
        const mask = new Set();
        word.split('').forEach((ch, i) => {
          LOGO_GLYPHS[ch].forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') mask.add(`${3 + i * 11 + x},${4 + y}`); }));
        });
        return mask;
      })();
      // The letters sit left of the 64px canvas centre (the right side holds the shadow and star), so
      // the title is shifted by this many logo pixels to centre the letters themselves.
      const LOGO_SHIFT = (() => {
        const xs = [...logoMask].map(key => Number(key.split(',')[0]));
        return 32 - (Math.min(...xs) + Math.max(...xs) + 1) / 2;
      })();
      function drawLogo(t) {
        if (!logoCanvas) return;
        const lc = logoCanvas.getContext('2d');
        const W = logoCanvas.width;
        const H = logoCanvas.height;
        lc.clearRect(0, 0, W, H);
        const put = (x, y, color) => { lc.fillStyle = color; lc.fillRect(x, y, 1, 1); };
        const has = (x, y) => logoMask.has(`${x},${y}`);
        for (const key of logoMask) {
          const [x, y] = key.split(',').map(Number);
          put(x + 1, y + 2, '#1b3088');
          put(x + 2, y + 2, '#0b0814');
        }
        for (const key of logoMask) {
          const [x, y] = key.split(',').map(Number);
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]])
            if (!has(x + dx, y + dy)) put(x + dx, y + dy, '#0b0814');
        }
        const shine = (t * 22) % 90 - 12;
        for (const key of logoMask) {
          const [x, y] = key.split(',').map(Number);
          let step = y - 4;
          if (!has(x - 1, y)) step = Math.max(0, step - 2);
          if (!has(x + 1, y)) step = Math.min(LOGO_RAMP.length - 1, step + 2);
          let color = LOGO_RAMP[step];
          const d = x - y * .6 - shine;
          if (d > -1.2 && d < 1.2) color = '#ffffff';
          else if (d > -2.6 && d < 2.6) color = '#fffbe8';
          put(x, y, color);
        }
        put(7, 9, Math.sin(t * 3) > 0 ? '#7fb2ff' : '#4a78f0');
        const twinkle = (Math.sin(t * 2.2) + 1) / 2;
        const sx = W - 6;
        const sy = 4;
        put(sx, sy, '#ffffff');
        if (twinkle > .35) { put(sx - 1, sy, '#a9c0ff'); put(sx + 1, sy, '#a9c0ff'); put(sx, sy - 1, '#a9c0ff'); put(sx, sy + 1, '#a9c0ff'); }
        if (twinkle > .75) { put(sx - 2, sy, '#4a78f0'); put(sx + 2, sy, '#4a78f0'); put(sx, sy - 2, '#4a78f0'); put(sx, sy + 2, '#4a78f0'); }
      }

      // Build 43: the pause title uses the AUREL wordmark lettering (same ramp, shadow, outline and shine).
      const pauseLogoCanvas = document.getElementById('pauseLogo');
      const pauseLogoMask = (() => {
        const word = 'PAUSED';
        const mask = new Set();
        // Build 76: centre the wordmark in the 72px canvas. The glyphs span 64px; with the outline (+/-1)
        // and drop shadow (+2 right) the visual mass is 66px wide, so a 4px origin lands its centre on
        // x=36 (canvas midline). The old 2px origin sat ~2px left, which scaled to a visible offset.
        word.split('').forEach((ch, i) => {
          LOGO_GLYPHS[ch].forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') mask.add(`${4 + i * 11 + x},${4 + y}`); }));
        });
        return mask;
      })();
      function drawPauseLogo(t) {
        if (!pauseLogoCanvas) return;
        const lc = pauseLogoCanvas.getContext('2d');
        lc.clearRect(0, 0, pauseLogoCanvas.width, pauseLogoCanvas.height);
        const put = (x, y, color) => { lc.fillStyle = color; lc.fillRect(x, y, 1, 1); };
        const has = (x, y) => pauseLogoMask.has(`${x},${y}`);
        for (const key of pauseLogoMask) {
          const [x, y] = key.split(',').map(Number);
          put(x + 1, y + 2, '#1b3088');
          put(x + 2, y + 2, '#0b0814');
        }
        for (const key of pauseLogoMask) {
          const [x, y] = key.split(',').map(Number);
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]])
            if (!has(x + dx, y + dy)) put(x + dx, y + dy, '#0b0814');
        }
        const shine = (t * 22) % 110 - 12;
        for (const key of pauseLogoMask) {
          const [x, y] = key.split(',').map(Number);
          let step = y - 4;
          if (!has(x - 1, y)) step = Math.max(0, step - 2);
          if (!has(x + 1, y)) step = Math.min(LOGO_RAMP.length - 1, step + 2);
          let color = LOGO_RAMP[step];
          const d = x - y * .6 - shine;
          if (d > -1.2 && d < 1.2) color = '#ffffff';
          else if (d > -2.6 && d < 2.6) color = '#fffbe8';
          put(x, y, color);
        }
      }

      // ---------- Title: splash, Aurel's V-jet cockpit in space, the logo, and the main menu timeline.
      const TITLE_MODES = new Set(['splash', 'menu', 'launch', 'settings', 'exit']);
      let titleT = 0;
      let menuClock = 0;
      const titleCues = new Set();
      const titlePilot = {
        grounded: true, animMove: 0, animPhase: 0, launchTime: 0, invuln: 0, turn: 0, recoil: 0, landing: 0,
        hairX: -1, hairY: 0, hairVX: 0, hairVY: 0, capeX: 0, capeY: 0, aim: 0, aimX: 1, aimY: 0, muzzle: 0, face: 1, pose: 'cockpit'
      };
      const TITLE_STARS = Array.from({ length: 150 }, (_, i) => ({
        x: (i * .618034) % 1, y: (i * .41421 + (i % 7) * .031) % 1, z: [.18, .4, .85][i % 3], tw: i * 2.39
      }));
      const isTouchUI = () => document.body.classList.contains('touch-device');
      // ---------- Menu icons: 13x13 procedural pixel sprites with two frames each, lit from the upper
      // left like the rest of the title. START is a tiny V-jet (flame flickers), SETTINGS a gear that
      // turns on hover/focus, EXIT a hatch with an arrow that nudges out, BACK an arrow home.
      function menuIconGrids() {
        const N = 13;
        const blank = () => Array.from({ length: N }, () => Array(N).fill(null));
        const outline = grid => {
          const out = grid.map(row => row.slice());
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            if (grid[y][x]) continue;
            if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grid[y + dy]?.[x + dx])) out[y][x] = '#0b0814';
          }
          return out;
        };
        const stamp = (grid, cells) => {
          const own = new Set(cells.map(([x, y]) => `${x},${y}`));
          for (const [x, y] of cells) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < N && ny < N && !own.has(`${nx},${ny}`)) grid[ny][nx] = '#0b0814';
          }
          for (const [x, y, color] of cells) if (x >= 0 && x < N) grid[y][x] = color;
          return grid;
        };
        const fromMap = (rows, pal) => rows.map(row => [...row].map(ch => pal[ch] || null));
        const shipPal = { k: '#0b0814', w: '#fbfcff', s: '#a8b4cf', b: '#4a78f0', d: '#1b3088', g: '#f4c24f', t: '#7ff0e0', f: '#57c8ff', F: '#eafffb' };
        const shipRows = flame => [
          '.............',
          '...kk........',
          '...kbk.......',
          '...kbbk......',
          '...kgbbkkk...',
          (flame ? '.f' : '..') + 'kkwwwwwwkk.',
          (flame ? 'FF' : 'fF') + 'kswwwwwttwk',
          (flame ? '.f' : '..') + 'kksssssskk.',
          '...kgddkkk...',
          '...kddk......',
          '...kdk.......',
          '...kk........',
          '.............'
        ];
        const gear = phase => {
          const grid = blank();
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
            const dx = x - 6;
            const dy = y - 6;
            const r = Math.hypot(dx, dy);
            const tooth = Math.cos(6 * (Math.atan2(dy, dx) + phase)) > .2;
            if (r < 1.6 || r > (tooth ? 5.9 : 4.4)) continue;
            const face = r > 0 ? -(dx * .7 + dy * .7) / r : 0;
            const light = r < 2.7 ? -face * .8 : face;
            grid[y][x] = light > .5 ? '#fff1b8' : light > .12 ? '#ffd36c' : light > -.3 ? '#f4c24f' : light > -.65 ? '#c8902e' : '#8a5a1c';
          }
          return outline(grid);
        };
        const exit = shift => {
          const grid = blank();
          for (let y = 1; y <= 11; y++) for (let x = 1; x <= 6; x++) {
            const edge = x === 1 || x === 6 || y === 1 || y === 11;
            grid[y][x] = edge ? (x === 1 || y === 1 ? '#a9bccd' : '#3d4f64') : y > 8 ? '#2a1a2e' : '#16222f';
          }
          const doorway = outline(grid);
          const cells = [];
          for (let x = 4 + shift; x <= 8 + shift; x++) cells.push([x, 6, '#ff9a8a'], [x, 7, '#c84a4a']);
          for (let j = 0; j < 4; j++) {
            const hx = 8 + shift + j;
            for (let y = 3 + j; y <= 10 - j; y++) cells.push([hx, y, y <= 6 ? (y === 3 + j ? '#ffc4b4' : '#ef746f') : '#a83a3a']);
          }
          return stamp(doorway, cells);
        };
        const back = shift => {
          const cells = [];
          for (let j = 0; j < 4; j++) {
            const hx = 1 + shift + j;
            for (let y = 6 - j; y <= 7 + j; y++) cells.push([hx, y, y <= 6 ? (y === 6 - j ? '#eef3ff' : '#c8d6ff') : '#6f86d0']);
          }
          for (let x = 5 + shift; x <= 11 + shift; x++) cells.push([x, 6, '#c8d6ff'], [x, 7, '#6f86d0']);
          return stamp(blank(), cells);
        };
        const index = () => {
          const cells = [];
          for (let y = 1; y <= 11; y++) { cells.push([2, y, '#7ff0e0'], [10, y, '#7ff0e0']); }
          for (let x = 2; x <= 10; x++) { cells.push([x, 1, '#7ff0e0'], [x, 11, '#7ff0e0']); }
          for (let y = 1; y <= 11; y++) cells.push([4, y, '#4fbfb0']);
          for (let x = 6; x <= 9; x++) { cells.push([x, 4, '#fff6dc'], [x, 6, '#fff6dc'], [x, 8, '#fff6dc']); }
          return stamp(blank(), cells);
        };
        return {
          start: [fromMap(shipRows(false), shipPal), fromMap(shipRows(true), shipPal)],
          gear: [gear(0), gear(Math.PI / 6)],
          exit: [exit(0), exit(1)],
          back: [back(1), back(0)],
          index: [index(), index()]
        };
      }
      function buildMenuIcons() {
        const grids = menuIconGrids();
        document.querySelectorAll('.holo-ico').forEach(el => {
          const frames = grids[['start', 'gear', 'exit', 'back', 'index'].find(name => el.classList.contains(name))];
          if (!frames) return;
          const cv = document.createElement('canvas');
          cv.width = 26;
          cv.height = 13;
          const c = cv.getContext('2d');
          frames.forEach((grid, f) => grid.forEach((row, y) => row.forEach((color, x) => {
            if (!color) return;
            c.fillStyle = color;
            c.fillRect(f * 13 + x, y, 1, 1);
          })));
          if (typeof cv.toDataURL === 'function') el.style.backgroundImage = `url(${cv.toDataURL('image/png')})`;
        });
      }
      buildMenuIcons();
      // ---------- Mellowick Productions splash, ported from Sphere Rewind (Dev Build 5) and laid out
      // for landscape. Same art, timing, and signature; it starts when the player presses fullscreen,
      // so there is no TAP TO STRIKE step. Draws into the boot canvas at a 480px short side.
      const Studio = (() => {
        'use strict';
        var g = null, LW = 480, LH = 720;
        var STUDIO = 'MELLOWICK', SUB = 'PRODUCTIONS';
        var LOGO_STYLE = 1;
        var FONT={A:['01110','10001','10001','11111','10001','10001','10001'],M:['10001','11011','10101','10101','10001','10001','10001'],E:['11111','10000','10000','11110','10000','10000','11111'],L:['10000','10000','10000','10000','10000','10000','11111'],O:['01110','10001','10001','10001','10001','10001','01110'],W:['10001','10001','10001','10101','10101','11011','10001'],I:['11111','00100','00100','00100','00100','00100','11111'],C:['01111','10000','10000','10000','10000','10000','01111'],K:['10001','10010','10100','11000','10100','10010','10001'],P:['11110','10001','10001','11110','10000','10000','10000'],R:['11110','10001','10001','11110','10100','10010','10001'],D:['11110','10001','10001','10001','10001','10001','11110'],U:['10001','10001','10001','10001','10001','10001','01110'],T:['11111','00100','00100','00100','00100','00100','00100'],N:['10001','11001','10101','10011','10001','10001','10001'],S:['01111','10000','10000','01110','00001','00001','11110'],' ':['00000','00000','00000','00000','00000','00000','00000']};
        var METAL=['#fff2c0','#ffe9a0','#ffd86b','#f4c050','#e8a83c','#c8882c','#a87020'];
        var SUBC=['#ffffff','#e4f6ff','#c2e9ff','#9ad7ff','#7cc4ff','#58a6ee','#3d82d6'];
        var PAL=[['#fff2c0','#ffe9a0','#ffd86b','#f4c050','#e8a83c','#c8882c','#a87020','#8a5a18'],
        ['#fff6d8','#ffd977','#ffae3c','#f07a2a','#c763d8','#8a7bff','#56d4ff','#c8f6ff'],
        ['#e0f8d0','#9bd17f','#88c070','#52896a','#346856','#1d3a33','#081820','#0d2a20']];
        function glyph(str,cx,cy,p,mode,alpha,dx,dy){if(alpha<=0)return;g.globalAlpha=Math.min(1,alpha);var w=(str.length*6-1)*p,x0=Math.round(cx-w/2)+(dx||0),y0=Math.round(cy)+(dy||0);for(var i=0;i<str.length;i++){var gl=FONT[str[i]]||FONT[' '];for(var r=0;r<7;r++){g.fillStyle=mode==='metal'?METAL[r]:(mode==='sub'?SUBC[r]:(mode==='hi'?'rgba(255,255,255,0.35)':(mode==='shadow'?'#0a0612':mode)));for(var c=0;c<5;c++)if(gl[r][c]==='1')g.fillRect(x0+i*6*p+c*p,y0+r*p,p,p);}}g.globalAlpha=1;}
        function mtext(str,cx,cy,p,alpha){glyph(str,cx,cy,p,'shadow',alpha,p,p);glyph(str,cx,cy,p,'metal',alpha,0,0);glyph(str,cx,cy,p,'hi',alpha,0,-1);}
        function ease(x){return x<0?0:x>1?1:x*x*(3-2*x);}
        function rnd(a,b){return a+Math.random()*(b-a);}
        var stars = [], neb = [], dust = [], gp = [], embers = [], sparks = [];
        var GAL = ['#8b5cff', '#4dc3ff', '#ff6bd6', '#6bffb8', '#ffd86b', '#ff9d5c', '#b48bff'];
        function seed() {
          stars = []; neb = []; dust = []; gp = []; embers = []; sparks = [];
          for(var i=0;i<170;i++){var layer=i%4;stars.push({x:Math.random()*LW,y:Math.random()*LH,l:layer,s:layer===3?2:1,tw:Math.random()*6.28,sp:0.15+layer*0.3});}
          for(var n=0;n<9;n++)neb.push({x:Math.random()*LW,y:Math.random()*LH,r:rnd(60,150),c:['#3a1a5e','#142a5e','#4a1450','#0e3a4a','#2a1a6e'][n%5],ph:Math.random()*6});
          for(var d2=0;d2<40;d2++)dust.push({x:Math.random()*LW,y:Math.random()*LH,v:rnd(0.1,0.4),ph:Math.random()*6});
          for(var k2=0;k2<260;k2++)gp.push({a:k2*0.24,r:(k2/260),z:rnd(0.35,1),arm:k2%3,ci:k2%GAL.length});
        }
        function drawBackground(t){var bg=g.createLinearGradient(0,0,0,LH);bg.addColorStop(0,'#06040f');bg.addColorStop(0.5,'#0a0618');bg.addColorStop(1,'#03020c');g.fillStyle=bg;g.fillRect(0,0,LW,LH);
        g.globalCompositeOperation='lighter';for(var n=0;n<neb.length;n++){var nb=neb[n];var px=nb.x+Math.sin(t*0.1+nb.ph)*10,py=nb.y+Math.cos(t*0.08+nb.ph)*7;var gr=g.createRadialGradient(px,py,1,px,py,nb.r);gr.addColorStop(0,nb.c+'66');gr.addColorStop(0.6,nb.c+'22');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(px-nb.r,py-nb.r,nb.r*2,nb.r*2);}g.globalCompositeOperation='source-over';
        for(var i=0;i<stars.length;i++){var s=stars[i];var y=(s.y+t*s.sp*6)%LH;var a=(0.2+s.l*0.18)*(0.5+0.5*Math.sin(t*1.5+s.tw));g.globalAlpha=a;g.fillStyle=s.l===3?'#ffffff':'#cfe6ff';g.fillRect(Math.round(s.x),Math.round(y),s.s,s.s);}g.globalAlpha=1;
        g.globalCompositeOperation='lighter';for(var d3=0;d3<dust.length;d3++){var du=dust[d3];var yy=(du.y-t*du.v*10)%LH;if(yy<0)yy+=LH;g.globalAlpha=0.12+0.1*Math.sin(t+du.ph);g.fillStyle='#9ad7ff';g.fillRect(Math.round(du.x+Math.sin(t*0.5+du.ph)*4),Math.round(yy),1,1);}g.globalAlpha=1;g.globalCompositeOperation='source-over';
        if(Math.random()<0.008){var sx=rnd(0,LW),sy=rnd(0,LH*0.5);g.strokeStyle='rgba(200,230,255,0.7)';g.lineWidth=1;g.beginPath();g.moveTo(sx,sy);g.lineTo(sx+20,sy+8);g.stroke();}}
        /* Brass chamberstick + layered flame. Logical art size ~46x78. */
        function drawCandle(cx,cy,alpha,t,lit){cx=Math.round(cx);cy=Math.round(cy);var i,w,yy,top=cy-56;
        g.globalAlpha=alpha;
        /* cast shadow */
        g.fillStyle='#07040e';g.fillRect(cx-25,cy+2,50,9);g.fillStyle='#0b0718';g.fillRect(cx-21,cy+11,42,2);
        /* brass dish, bright rim to dark underside */
        var dw=[46,44,40,34,26],dc=['#d9a548','#f0cd7a','#c08a32','#8e5f1f','#5d3c12'];
        for(i=0;i<5;i++){w=dw[i];g.fillStyle=dc[i];g.fillRect(cx-(w>>1),cy+1+i*2,w,2);}
        g.fillStyle='#ffe9a8';g.fillRect(cx-18,cy+1,13,1);g.fillRect(cx+9,cy+3,4,1);
        g.fillStyle='#4a2f0e';g.fillRect(cx-23,cy+9,46,1);
        /* ring handle */
        g.fillStyle='#b4822c';g.fillRect(cx+16,cy-3,3,3);g.fillRect(cx+19,cy-1,3,6);g.fillRect(cx+16,cy+4,3,3);
        g.fillStyle='#e7bb62';g.fillRect(cx+16,cy-3,3,1);g.fillRect(cx+19,cy-1,1,5);
        /* socket collar */
        g.fillStyle='#8e5f1f';g.fillRect(cx-15,cy-6,30,8);g.fillStyle='#c89040';g.fillRect(cx-14,cy-6,28,4);
        g.fillStyle='#f3d389';g.fillRect(cx-13,cy-6,11,2);g.fillStyle='#5d3c12';g.fillRect(cx-15,cy,30,2);
        /* wax column */
        g.fillStyle='#0a0612';g.fillRect(cx-12,top,1,56);g.fillRect(cx+12,top,1,56);
        g.fillStyle='#b9a989';g.fillRect(cx-11,top,23,56);
        g.fillStyle='#e8dcc2';g.fillRect(cx-11,top,17,56);
        g.fillStyle='#fff6e4';g.fillRect(cx-10,top,5,56);
        g.fillStyle='#9c8c6c';g.fillRect(cx+8,top,4,56);
        g.fillStyle='#d6c8a8';g.fillRect(cx-3,top+7,1,45);g.fillRect(cx+3,top+15,1,31);
        /* runny wax */
        g.fillStyle='#f4ecd8';g.fillRect(cx-11,top+11,4,15);g.fillRect(cx-10,top+26,3,6);g.fillRect(cx-6,top+4,3,9);
        g.fillStyle='#cdbf9f';g.fillRect(cx+6,top+19,4,12);g.fillRect(cx+7,top+31,3,5);
        /* melted lip + wick pool */
        g.fillStyle='#f4ecd8';g.fillRect(cx-13,top-3,26,4);g.fillStyle='#fffaf0';g.fillRect(cx-11,top-4,17,2);
        g.fillStyle='#c9b893';g.fillRect(cx-8,top-2,15,2);g.fillStyle='#a08f6d';g.fillRect(cx-5,top-1,10,1);
        /* wick */
        g.fillStyle='#2a1a12';g.fillRect(cx-1,top-11,3,9);g.fillStyle='#17100c';g.fillRect(cx,top-11,1,9);
        g.globalAlpha=1;
        if(lit<=0)return;
        var fy=top-9,H=Math.round(10+lit*27),sway=Math.sin(t*9)*1.2+Math.sin(t*23.3)*0.5,fr,prof,ww,off,w2,w3,w4;
        /* warm rim light thrown back onto the wax */
        g.globalCompositeOperation='lighter';
        var rl=g.createLinearGradient(0,top-8,0,top+30);rl.addColorStop(0,'rgba(255,170,80,'+(0.34*lit*alpha)+')');rl.addColorStop(1,'rgba(255,120,40,0)');
        g.fillStyle=rl;g.fillRect(cx-12,top-8,25,38);
        /* three nested glows, each on its own flicker rate */
        var pul=0.82+0.18*Math.sin(t*7.3)+0.06*Math.sin(t*19.7),gy=fy-H*0.45,R=(72+lit*72)*pul*lit;
        var g1=g.createRadialGradient(cx,gy,2,cx,gy,R);
        g1.addColorStop(0,'rgba(255,236,180,'+(0.46*lit*alpha)+')');g1.addColorStop(0.22,'rgba(255,158,58,'+(0.2*lit*alpha)+')');
        g1.addColorStop(0.58,'rgba(188,70,20,'+(0.07*lit*alpha)+')');g1.addColorStop(1,'rgba(0,0,0,0)');
        g.fillStyle=g1;g.fillRect(cx-R,gy-R,R*2,R*2);
        var r2=26*pul*lit,g2=g.createRadialGradient(cx,fy-H*0.5,1,cx,fy-H*0.5,r2);
        g2.addColorStop(0,'rgba(255,255,238,'+(0.5*lit*alpha)+')');g2.addColorStop(1,'rgba(0,0,0,0)');
        g.fillStyle=g2;g.fillRect(cx-r2,fy-H*0.5-r2,r2*2,r2*2);
        /* pool of light on the dish */
        g.save();g.beginPath();g.ellipse(cx,cy+5,58,17,0,0,6.283);g.clip();
        var g3=g.createRadialGradient(cx,cy+4,2,cx,cy+4,58*pul);
        g3.addColorStop(0,'rgba(255,174,74,'+(0.24*lit*alpha)+')');g3.addColorStop(1,'rgba(0,0,0,0)');
        g.fillStyle=g3;g.fillRect(cx-60,cy-14,120,36);g.restore();
        /* god rays */
        for(i=0;i<10;i++){var ra=t*0.45+i*0.6283+Math.sin(t*2+i)*0.06,len=(48+(i%3)*24)*(0.7+0.3*Math.sin(t*5+i*1.7))*lit;
        g.globalAlpha=0.05*lit*alpha*(0.45+0.55*Math.sin(t*3+i));g.fillStyle=i%2?'#ffc457':'#ff8a2a';
        g.beginPath();g.moveTo(cx,gy);g.lineTo(cx+Math.cos(ra)*len,gy+Math.sin(ra)*len);g.lineTo(cx+Math.cos(ra+0.09)*len,gy+Math.sin(ra+0.09)*len);g.closePath();g.fill();}
        /* heat shimmer */
        for(i=0;i<3;i++){g.globalAlpha=0.09*lit*alpha*(0.4+0.6*Math.sin(t*4-i*1.3));g.fillStyle='#ffd9a0';
        g.fillRect(Math.round(cx-(5+i*2)+Math.sin(t*3+i*2)*3),fy-H-7-i*7,10+i*4,1);}
        g.globalAlpha=1;g.globalCompositeOperation='source-over';
        /* teardrop flame built row by row, sway scales with height */
        g.globalAlpha=alpha;
        for(i=0;i<H;i++){fr=i/H;prof=Math.sin(Math.pow(fr,0.62)*3.14159);
        ww=Math.max(1,Math.round((2.5+8.5*lit)*prof)+(fr<0.12?2:0));off=Math.round(sway*Math.pow(fr,1.7));yy=fy-i;
        g.fillStyle='#ff5d0e';g.fillRect(cx-(ww>>1)+off,yy,ww,1);
        w2=ww-2;if(w2>0){g.fillStyle='#ffa828';g.fillRect(cx-(w2>>1)+off,yy,w2,1);}
        w3=ww-4;if(w3>0&&fr<0.8){g.fillStyle='#ffe08a';g.fillRect(cx-(w3>>1)+off,yy,w3,1);}
        w4=ww-6;if(w4>0&&fr<0.55){g.fillStyle='#fffbe8';g.fillRect(cx-(w4>>1)+off,yy,w4,1);}}
        /* blue base */
        g.globalAlpha=alpha*0.9;g.fillStyle='#2f5cff';g.fillRect(cx-2,fy-4,5,5);
        g.fillStyle='#8fb6ff';g.fillRect(cx-1,fy-3,3,3);g.globalAlpha=alpha;
        g.fillStyle='#ff9030';g.fillRect(cx-1,top-11,3,2);
        g.globalAlpha=1;
        if(Math.random()<0.5&&embers.length<80)embers.push({x:cx+rnd(-4,4),y:fy-H,vx:rnd(-0.35,0.35),vy:rnd(-1,-0.45),life:rnd(0.5,1.4),t:0});}
        /* Match: tapered pine stick, grain, charring, burning tip. */
        function drawMatch(x,y,ang,burn,t){var i,w;g.save();g.translate(x,y);g.rotate(ang);
        g.fillStyle='#0b0710';g.fillRect(-34,-2,35,6);
        g.fillStyle='#a9743a';g.fillRect(-33,-2,33,4);
        g.fillStyle='#d3a060';g.fillRect(-33,-2,33,2);
        g.fillStyle='#f0c98c';g.fillRect(-31,-2,19,1);
        g.fillStyle='#7d4f22';g.fillRect(-33,1,33,1);
        g.fillStyle='#c08a4a';g.fillRect(-21,-1,1,2);g.fillRect(-12,0,1,1);g.fillRect(-27,0,1,1);
        if(burn>0){var cl=Math.round(11*burn);g.fillStyle='#241a18';g.fillRect(-cl,-2,cl,4);
        g.fillStyle='#43302a';g.fillRect(-cl,-2,cl,1);
        g.globalAlpha=0.55+0.45*Math.sin(t*27);g.fillStyle='#ff7a2a';g.fillRect(-3,-2,4,4);g.globalAlpha=1;}
        var hw=[5,7,9,9,7,5];for(i=0;i<6;i++){w=hw[i];g.fillStyle=i<2?'#ff8a6a':(i<4?'#e0392c':'#951d18');g.fillRect(0,-3+i,w,1);}
        g.fillStyle='#ffd0c0';g.fillRect(1,-2,2,1);
        if(burn>0){g.globalCompositeOperation='lighter';var fh=Math.round(7*burn*(0.75+0.25*Math.sin(t*19)));
        for(i=0;i<fh;i++){w=Math.max(1,Math.round(5*Math.sin((i/fh)*3.14159*0.9)));
        g.fillStyle=i<fh*0.4?'#fff0b8':(i<fh*0.75?'#ffb43c':'#ff6a18');g.fillRect(5-(w>>1),-4-i,w,1);}
        g.globalCompositeOperation='source-over';}
        g.restore();}
        function drawParticles(dt){g.globalCompositeOperation='lighter';for(var i=embers.length-1;i>=0;i--){var p=embers[i];p.t+=dt;p.x+=p.vx;p.y+=p.vy;p.vy-=0.012;var a=1-p.t/p.life;if(a<=0){embers.splice(i,1);continue;}g.globalAlpha=a*0.85;g.fillStyle=Math.random()<0.5?'#ffd86b':'#ff9030';g.fillRect(Math.round(p.x),Math.round(p.y),1,1);}for(var j=sparks.length-1;j>=0;j--){var s=sparks[j];s.t+=dt;s.x+=s.vx;s.y+=s.vy;s.vy+=0.14;var a2=1-s.t/s.life;if(a2<=0){sparks.splice(j,1);continue;}g.globalAlpha=a2;g.fillStyle=s.c;g.fillRect(Math.round(s.x),Math.round(s.y),2,2);}g.globalAlpha=1;g.globalCompositeOperation='source-over';}
        var ORB=[{r:0.30,n:58,sp:0.22,ph:0.0,k:0.34,c:'#a8d8ff'},{r:0.45,n:74,sp:-0.17,ph:1.1,k:0.33,c:'#c9a8ff'},{r:0.62,n:92,sp:0.13,ph:2.3,k:0.32,c:'#8ff0d8'},{r:0.80,n:108,sp:-0.10,ph:3.4,k:0.31,c:'#ffd9a8'}];
        function drawStarSprite(cx,cy,t,b){if(b<=0)return;cx=Math.round(cx);cy=Math.round(cy);var tw=0.72+0.28*Math.sin(t*2.6),L=Math.round(36*b*tw),V=Math.round(L*0.6),D=Math.round(L*0.3),i,f,w;
        g.fillStyle='#eaf4ff';for(i=1;i<L;i++){f=1-i/L;w=i<L*0.22?3:(i<L*0.55?2:1);g.globalAlpha=0.55*b*f*f;g.fillRect(cx+i,cy-(w>>1),1,w);g.fillRect(cx-i,cy-(w>>1),1,w);}
        for(i=1;i<V;i++){f=1-i/V;w=i<V*0.22?3:(i<V*0.55?2:1);g.globalAlpha=0.5*b*f*f;g.fillRect(cx-(w>>1),cy+i,w,1);g.fillRect(cx-(w>>1),cy-i,w,1);}
        g.fillStyle='#c9b4ff';for(i=2;i<D;i++){f=1-i/D;g.globalAlpha=0.33*b*f*f;g.fillRect(cx+i,cy+i,1,1);g.fillRect(cx-i,cy+i,1,1);g.fillRect(cx+i,cy-i,1,1);g.fillRect(cx-i,cy-i,1,1);}
        g.globalAlpha=0.85*b;g.fillStyle='#ffffff';g.fillRect(cx-2,cy-2,4,4);g.globalAlpha=0.6*b;g.fillRect(cx-4,cy-1,8,2);g.fillRect(cx-1,cy-4,2,8);g.globalAlpha=1;}
        function drawGalaxy(cx,cy,t,bloom){if(bloom<=0)return;g.globalCompositeOperation='lighter';var maxR=Math.max(LW,LH)*0.75;
        var core=g.createRadialGradient(cx,cy,1,cx,cy,maxR*bloom);core.addColorStop(0,'rgba(150,100,255,'+(0.32*bloom)+')');core.addColorStop(0.35,'rgba(80,120,255,'+(0.16*bloom)+')');core.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=core;g.fillRect(0,0,LW,LH);
        for(var i=0;i<gp.length;i++){var p=gp[i];var ang=p.a+t*0.6+p.arm*2.094;var rad=p.r*maxR*bloom*p.z;var x=cx+Math.cos(ang)*rad,y=cy+Math.sin(ang)*rad*0.6;var col=GAL[(p.ci+Math.floor(t*2))%GAL.length];g.globalAlpha=0.65*bloom*p.z*(1-p.r*0.5);g.fillStyle=col;var sz=p.z>0.8?3:2;g.fillRect(Math.round(x),Math.round(y),sz,sz);}
        var fl=g.createRadialGradient(cx,cy,0,cx,cy,40*bloom);fl.addColorStop(0,'rgba(255,255,255,'+(0.5*bloom)+')');fl.addColorStop(0.3,'rgba(200,180,255,'+(0.2*bloom)+')');fl.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=fl;g.fillRect(cx-40,cy-40,80,80);
        drawStarSprite(cx,cy,t,bloom);
        for(var o2=0;o2<ORB.length;o2++){var ob=ORB[o2],rad=ob.r*maxR*bloom,ry=rad*ob.k,aa,xx,yy,dep,sh,al,j2,sz;if(rad<4)continue;
        g.globalAlpha=0.045*bloom;g.strokeStyle=ob.c;g.lineWidth=1;g.beginPath();g.ellipse(cx,cy,rad,ry,0,0,6.283);g.stroke();
        for(j2=0;j2<ob.n;j2++){aa=(j2/ob.n)*6.283+t*ob.sp+ob.ph;dep=0.5+0.5*Math.sin(aa);sh=0.55+0.45*Math.sin(aa*4+t*0.55+o2);al=bloom*(0.06+0.3*dep*dep)*sh;if(al<0.02)continue;
        xx=cx+Math.cos(aa)*rad;yy=cy+Math.sin(aa)*ry;g.globalAlpha=al;g.fillStyle=ob.c;sz=(dep>0.82&&j2%9===0)?2:1;g.fillRect(xx|0,yy|0,sz,sz);}
        for(j2=0;j2<2;j2++){aa=t*ob.sp*2.1+j2*3.14159+ob.ph;dep=0.5+0.5*Math.sin(aa);xx=cx+Math.cos(aa)*rad;yy=cy+Math.sin(aa)*ry;
        g.globalAlpha=bloom*0.16*dep;g.fillStyle=ob.c;g.fillRect((xx|0)-2,(yy|0)-2,6,6);g.globalAlpha=bloom*(0.25+0.6*dep);g.fillStyle='#ffffff';g.fillRect(xx|0,yy|0,2,2);}}
        g.globalAlpha=1;g.globalCompositeOperation='source-over';}
        var lmask=null,lfill=null,ldark=null,lhi=null,lw=0,lh=0;
        function tintCopy(src,col){var c=document.createElement('canvas');c.width=lw;c.height=lh;var x=c.getContext('2d');x.drawImage(src,0,0);x.globalCompositeOperation='source-in';x.fillStyle=col;x.fillRect(0,0,lw,lh);return c;}
        function buildLogo(p){lw=(STUDIO.length*6-1)*p;lh=7*p;
        lmask=document.createElement('canvas');lmask.width=lw;lmask.height=lh;var m=lmask.getContext('2d');m.fillStyle='#fff';
        for(var i=0;i<STUDIO.length;i++){var gl=FONT[STUDIO[i]]||FONT[' '];for(var r=0;r<7;r++)for(var c=0;c<5;c++)if(gl[r][c]==='1')m.fillRect(i*6*p+c*p,r*p,p,p);}
        ldark=tintCopy(lmask,'#150b26');lhi=tintCopy(lmask,'#fff8e0');
        lfill=document.createElement('canvas');lfill.width=lw;lfill.height=lh;}
        function foil(t){var f=lfill.getContext('2d');f.clearRect(0,0,lw,lh);var P=PAL[LOGO_STYLE]||PAL[1],n=P.length;
        var gr=f.createLinearGradient(0,0,0,lh),sh=LOGO_STYLE===0?0:(t*0.16)%1,i,u;
        for(i=0;i<n;i++){u=i/n;gr.addColorStop(u,P[((i+Math.floor(sh*n))%n+n)%n]);gr.addColorStop((i+1)/n-0.001,P[((i+Math.floor(sh*n))%n+n)%n]);}
        f.fillStyle=gr;f.fillRect(0,0,lw,lh);
        var sp=((t*0.35)%1.6)-0.3;if(sp>-0.3&&sp<1.3){var sg=f.createLinearGradient(sp*lw-26,0,sp*lw+26,lh);sg.addColorStop(0,'rgba(255,255,255,0)');sg.addColorStop(0.5,'rgba(255,255,255,0.4)');sg.addColorStop(1,'rgba(255,255,255,0)');f.fillStyle=sg;f.fillRect(0,0,lw,lh);}
        f.globalCompositeOperation='destination-in';f.drawImage(lmask,0,0);f.globalCompositeOperation='source-over';}
        function drawTitle(cx,cy,p,t){if(!lmask)buildLogo(p);var x=Math.round(cx-lw/2),y=Math.round(cy),o=Math.max(1,Math.round(p*0.3)),i;
        g.globalAlpha=0.55;g.drawImage(ldark,x+o,y+o*2);g.globalAlpha=1;
        var D=[[-o,0],[o,0],[0,-o],[0,o],[-o,-o],[o,o],[o,-o],[-o,o]];for(i=0;i<8;i++)g.drawImage(ldark,x+D[i][0],y+D[i][1]);
        g.globalAlpha=0.8;g.drawImage(lhi,x,y-o);g.globalAlpha=1;
        foil(t);g.drawImage(lfill,x,y);}
        function drawLogo(cx,cy,t){var wa=ease((t-1.9)/0.6),sub=ease((t-2.35)/0.45);if(wa<=0)return;var p=Math.max(3,Math.floor(Math.min(LW*0.8,LH*1.1)/54));var tw=(STUDIO.length*6-1)*p;
        g.save();g.beginPath();g.rect(cx-tw/2-6,cy-8,tw*wa+p+10,8*p+16);g.clip();if(LOGO_STYLE===0)mtext(STUDIO,cx,cy,p,1);else drawTitle(cx,cy,p,t);g.restore();
        if(wa<1){g.globalCompositeOperation='lighter';g.fillStyle='#fff6e0';g.fillRect(Math.round(cx-tw/2+tw*wa),cy-2,2,7*p+4);g.globalCompositeOperation='source-over';}
        var sw=((t*80)%(tw+80))-40;g.globalCompositeOperation='lighter';g.globalAlpha=0.3*wa;g.fillStyle='#ffffff';g.fillRect(Math.round(cx-tw/2+sw),cy,4,7*p);g.globalAlpha=1;g.globalCompositeOperation='source-over';
        if(sub>0){var sp=Math.max(2,Math.floor(p/2)),sy=cy+7*p+13,sww=(SUB.length*6-1)*sp;
        glyph(SUB,cx,sy,sp,'shadow',sub,1,1);glyph(SUB,cx,sy,sp,'sub',sub,0,0);
        g.globalAlpha=0.45*sub;g.fillStyle='#7cc4ff';g.fillRect(Math.round(cx-sww/2-20),sy+3*sp,14,1);g.fillRect(Math.round(cx+sww/2+6),sy+3*sp,14,1);
        g.globalAlpha=0.8*sub;g.fillRect(Math.round(cx-sww/2-22),sy+3*sp-1,2,3);g.fillRect(Math.round(cx+sww/2+20),sy+3*sp-1,2,3);g.globalAlpha=1;}
        g.globalCompositeOperation='lighter';var lg=g.createRadialGradient(cx,cy+3*p,4,cx,cy+3*p,LW*0.55);lg.addColorStop(0,'rgba(255,216,107,'+(0.15*wa*(0.6+0.4*Math.sin(t*2)))+')');lg.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=lg;g.fillRect(0,0,LW,LH);g.globalCompositeOperation='source-over';}
        function drawCRT(t){g.globalAlpha=0.06;g.fillStyle='#000';for(var y=0;y<LH;y+=2)g.fillRect(0,y,LW,1);g.globalAlpha=1;var VR=Math.hypot(LW,LH)/2,v=g.createRadialGradient(LW/2,LH/2,VR*0.4,LW/2,LH/2,VR*1.15);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,0.55)');g.fillStyle=v;g.fillRect(0,0,LW,LH);g.globalAlpha=0.03;g.fillStyle='#ffffff';for(var n=0;n<60;n++)g.fillRect(Math.floor(Math.random()*LW),Math.floor(Math.random()*LH),1,1);g.globalAlpha=1;}
        // Timeline from the original draw(), minus the tap gate and the no-audio notice. t < 0 is a short
        // black lead-in while the browser settles into fullscreen.
        function frame(ctx, w, h, t, dt) {
          g = ctx;
          if (w !== LW || h !== LH) { LW = w; LH = h; lmask = null; seed(); }
          g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true;
          var land = LW > LH, cx = LW / 2 + Math.sin(t * 0.3) * 3, cy = LH * (land ? 0.72 : 0.62);
          drawBackground(Math.max(0, t) + 2);
          if (t >= 0) {
            var bloom = ease((t - 1.45) / 1.0); drawGalaxy(cx, cy - 50, t, bloom);
            var candleA = 1 - ease((t - 1.9) / 0.55); var lit = ease((t - 1.15) / 0.7); if (candleA > 0) drawCandle(cx, cy, candleA, t, lit);
            var mp = ease((t - 0.2) / 0.75);
            if (t < 1.5 && mp > 0) {
              var tx = cx - 11, ty = cy - 64, mx = -72 + (tx + 72) * mp, my = ty - 20 + 20 * mp, recoil = t > 1 ? (t - 1) * 58 : 0, burn = t > 1 ? Math.min(1, (t - 1) * 2.6) : 0;
              drawMatch(mx - recoil, my + recoil * 0.38, -0.42 + Math.sin(t * 6) * 0.03 + recoil * 0.004, burn, t);
              if (t > 0.95 && t < 1.14) { var ff = 1 - (t - 0.95) / 0.19; g.globalCompositeOperation = 'lighter'; var fg = g.createRadialGradient(mx, my, 1, mx, my, 50 * ff); fg.addColorStop(0, 'rgba(255,255,224,' + (0.8 * ff) + ')'); fg.addColorStop(0.32, 'rgba(255,168,58,' + (0.38 * ff) + ')'); fg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = fg; g.fillRect(mx - 52, my - 52, 104, 104); g.globalCompositeOperation = 'source-over'; }
              if (t > 0.95 && t < 1.05 && sparks.length < 50) { for (var s3 = 0; s3 < 22; s3++) sparks.push({ x: cx - 9, y: cy - 64, vx: rnd(-2.5, 2.5), vy: rnd(-3, -0.5), life: rnd(0.3, 0.7), t: 0, c: Math.random() < 0.5 ? '#ffd86b' : '#ff9030' }); }
            }
            drawParticles(dt);
            drawLogo(cx, LH * (land ? 0.25 : 0.34), t);
          } else drawCandle(cx, cy, 1, 0, 0);
          var fade = Math.max(ease((t - 3.9) / 0.5), 1 - ease((t + 0.3) / 0.45));
          if (fade > 0) { g.fillStyle = 'rgba(0,0,0,' + fade + ')'; g.fillRect(0, 0, LW, LH); }
          drawCRT(t);
          g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        }
        function reset() { embers = []; sparks = []; lmask = null; }
        return { frame: frame, reset: reset, LENGTH: 4.4 };
      })();
      // ---------- Boot layer: rotate (touch portrait) -> fullscreen -> Mellowick splash -> AUREL title.
      // Later the same layer blocks play while a touch device is portrait or has dropped out of
      // fullscreen. Backdrop and device art are procedural pixel art at a 240px short side, like the game.
      const bootCanvas = document.getElementById('bootCanvas');
      const bctx = bootCanvas.getContext('2d');
      const isiOS = /iPhone|iPad|iPod/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const bootTablet = () => Math.min(window.screen?.width || 0, window.screen?.height || 0) >= 600;
      const ease01 = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
      const easeOutBack = x => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);
      const BOOT_STARS = Array.from({ length: 120 }, (_, i) => ({ x: (i * .618034) % 1, y: (i * .7548776 + (i % 5) * .043) % 1, z: [.3, .6, 1][i % 3], tw: i * 2.1 }));
      let bootBackdrop = null;

      function bootStageNow() {
        if (boot.phase === 'studio') return 'studio';
        if (touchPortrait()) return 'rotate';
        if (boot.phase === 'gate') return 'fullscreen';
        if (needsFullscreenGate() && !document.fullscreenElement && !compactAllowed) return 'fullscreen';
        return null;
      }
      function syncBoot() {
        const stage = bootStageNow();
        if (stage === boot.stage) return;
        boot.stage = stage;
        boot.t = 0;
        ui.bootLayer.hidden = !stage;
        ui.bootLayer.dataset.stage = stage || '';
        if (stage && mode === 'playing') togglePause();
        if (stage === 'rotate' || stage === 'fullscreen') {
          fillBootCopy();
          if (stage === 'fullscreen' && !isTouchUI()) setTimeout(() => { if (boot.stage === 'fullscreen') ui.bootGo.focus(); }, 60);
        }
        if (stage) clearControls();
      }
      function fillBootCopy() {
        const touch = isTouchUI();
        const first = boot.phase === 'gate';
        const fullscreenOk = fullscreenSupported() && !standaloneMode() && !document.fullscreenElement;
        let title = 'ROTATE TO LANDSCAPE';
        let status = first ? 'Turn your device sideways to begin.' : 'Turn back to landscape to keep playing.';
        let go = '';
        let alt = '';
        if (boot.stage === 'fullscreen') {
          if (!first) {
            title = 'FULLSCREEN OFF';
            status = 'Return to fullscreen to keep playing.';
            go = 'RETURN TO FULLSCREEN';
          } else if (!fullscreenOk) {
            title = 'READY, RANGER?';
            status = standaloneMode() || document.fullscreenElement ? 'Everything is set. Launch when ready.'
              : 'This browser keeps its bars on screen. Add AUREL to your Home Screen to play fullscreen.';
            go = 'START';
          } else {
            title = 'GO FULLSCREEN';
            status = touch ? 'One tap fills the screen, then AUREL starts.' : 'AUREL plays best edge to edge.';
            go = 'ENTER FULLSCREEN';
            alt = touch ? '' : 'PLAY IN WINDOW';
          }
        }
        ui.bootSteps.hidden = !(touch && first);
        ui.bootSteps.dataset.at = boot.stage;
        ui.bootTitle.textContent = title;
        ui.bootStatus.textContent = status;
        ui.bootActions.hidden = !go;
        ui.bootGoLabel.textContent = go || 'START';
        ui.bootAlt.textContent = alt;
        ui.bootAlt.hidden = !alt;
        ui.bootFallback.hidden = true;
        ui.bootPanel.classList.remove('enter');
        void ui.bootPanel.offsetWidth;
        ui.bootPanel.classList.add('enter');
      }
      async function bootGo() {
        if (boot.pending || boot.stage !== 'fullscreen') return;
        Sound.unlock();
        Sound.sfx('uiSelect');
        if (!(fullscreenSupported() && !standaloneMode() && !document.fullscreenElement)) {
          compactAllowed = true;
          bootAdvance();
          return;
        }
        boot.pending = true;
        ui.bootLayer.classList.add('connecting');
        ui.bootGoLabel.textContent = 'CONNECTING...';
        const entered = await enterFullscreen(true);
        boot.pending = false;
        ui.bootLayer.classList.remove('connecting');
        if (entered || !isTouchUI()) {
          bootAdvance();
          return;
        }
        fillBootCopy();
        ui.bootStatus.textContent = 'Fullscreen is blocked in this view. Open the game in its own tab, or play here.';
        ui.bootActions.hidden = false;
        ui.bootFallback.hidden = false;
      }
      function bootAdvance() {
        ui.bootFallback.hidden = true;
        if (boot.phase === 'gate') {
          boot.phase = 'studio';
          boot.studioT = -.3;
          boot.sting = false;
          Studio.reset();
        }
        syncBoot();
      }
      function finishStudio() {
        boot.phase = 'done';
        titleT = 0;
        setMode('splash');
        syncBoot();
      }
      function skipStudio() {
        if (boot.stage !== 'studio' || boot.studioT < 1.2) return;
        if (boot.studioT < Studio.LENGTH - .45) {
          boot.studioT = Studio.LENGTH - .45;
          Sound.stopSting();
        }
      }
      function bootKey(e) {
        if (boot.stage === 'studio') skipStudio();
        else if (boot.stage === 'fullscreen' && (e.code === 'Enter' || e.code === 'Space') && document.activeElement?.tagName !== 'BUTTON') bootGo();
      }
      function updateBoot(dt) {
        boot.t += dt;
        if (boot.stage === 'studio') {
          const before = boot.studioT;
          boot.studioT += dt;
          if (before < 0 && boot.studioT >= 0) boot.sting = Sound.studioSting();
          if (boot.studioT >= Studio.LENGTH) {
            finishStudio();
            return;
          }
        }
        drawBoot(dt);
      }
      function sizeBootCanvas(short) {
        // Build 68: size from the canvas's actual displayed box (the 100lvh boot layer), not innerHeight, so the
        // scene matches the full-screen layer incl. the gesture-nav strip — no bottom black bar on phones.
        const w = Math.max(1, bootCanvas.clientWidth || window.innerWidth || 1);
        const h = Math.max(1, bootCanvas.clientHeight || window.innerHeight || 1);
        const W = Math.round(w >= h ? short * w / h : short);
        const H = Math.round(w >= h ? short : short * h / w);
        if (bootCanvas.width === W && bootCanvas.height === H) return;
        bootCanvas.width = W;
        bootCanvas.height = H;
        bootBackdrop = null;
      }
      function drawBoot(dt) {
        if (boot.stage === 'studio') {
          sizeBootCanvas(480);
          Studio.frame(bctx, bootCanvas.width, bootCanvas.height, boot.studioT, dt);
          return;
        }
        sizeBootCanvas(240);
        const W = bootCanvas.width;
        const H = bootCanvas.height;
        if (!bootBackdrop) bootBackdrop = buildBootBackdrop(W, H);
        bctx.globalAlpha = 1;
        bctx.globalCompositeOperation = 'source-over';
        bctx.imageSmoothingEnabled = false;
        bctx.drawImage(bootBackdrop, 0, 0);
        drawBootSky(W, H, boot.t);
        const land = W >= H;
        const cx = Math.round(land ? W * .27 : W * .5);
        const cy = Math.round(land ? H * .5 : H * .33);
        if (boot.stage === 'rotate') drawRotateDemo(cx, cy, boot.t);
        else if (isTouchUI()) drawFullscreenDemo(cx, cy, boot.t);
        else drawWindowDemo(cx, cy, boot.t);
      }
      // Same sky as the title: navy gradient, dithered nebula band, vignette. Cached per size.
      function buildBootBackdrop(W, H) {
        const cv = document.createElement('canvas');
        cv.width = W;
        cv.height = H;
        const c = cv.getContext('2d');
        const sky = c.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#060a1c');
        sky.addColorStop(.55, '#0b1638');
        sky.addColorStop(1, '#141338');
        c.fillStyle = sky;
        c.fillRect(0, 0, W, H);
        const n = valueNoise(5);
        for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
          const v = n(x / 70, y / 40) * .6 + n(x / 26, y / 18) * .4;
          const band = Math.max(0, 1 - Math.abs(y / H - .42 - Math.sin(x / W * 3.1) * .12) * 2.6);
          const d = v * band;
          if (d > .34 + BAYER4[((y >> 1) & 3) * 4 + ((x >> 1) & 3)] / 16 * .3) {
            c.fillStyle = d > .58 ? 'rgba(122, 96, 220, .32)' : d > .46 ? 'rgba(74, 120, 240, .24)' : 'rgba(45, 85, 208, .16)';
            c.fillRect(x, y, 2, 2);
          }
        }
        const r = Math.hypot(W, H) / 2;
        const vig = c.createRadialGradient(W / 2, H / 2, r * .45, W / 2, H / 2, r * 1.05);
        vig.addColorStop(0, 'rgba(3, 5, 14, 0)');
        vig.addColorStop(1, 'rgba(3, 5, 14, .6)');
        c.fillStyle = vig;
        c.fillRect(0, 0, W, H);
        return cv;
      }
      function drawBootSky(W, H, t) {
        for (const s of BOOT_STARS) {
          const x = Math.round((((s.x * (W + 20) - t * 5 * s.z) % (W + 20)) + W + 20) % (W + 20) - 10);
          const y = Math.round(s.y * H);
          bctx.globalAlpha = .45 + s.z * .55;
          bctx.fillStyle = s.z > .8 ? '#ffffff' : s.z > .5 ? '#c8d4ff' : '#7584c0';
          bctx.fillRect(x, y, 1, 1);
          if (s.z > .5 && Math.sin(t * 2 + s.tw) > .86) {
            bctx.fillRect(x - 1, y, 3, 1);
            bctx.fillRect(x, y - 1, 1, 3);
          }
        }
        bctx.save();
        bctx.globalCompositeOperation = 'lighter';
        bctx.imageSmoothingEnabled = true;
        bctx.globalAlpha = .32 + Math.sin(t * .9) * .03;
        bctx.drawImage(lightSprite('#ffd98a'), -96, -96, 210, 210);
        bctx.globalAlpha = .1;
        bctx.drawImage(lightSprite('#4a78f0'), W * .5, H * .15, W * .55, H * .75);
        bctx.restore();
        bctx.imageSmoothingEnabled = false;
        bctx.globalAlpha = 1;
        const land = W >= H;
        const planet = smallPlanetSprite(9, '#cfa66a', '#ffe2a0', '#5e4a3a', '#a9c0ff');
        bctx.drawImage(planet, Math.round(W * (land ? .92 : .84)) - planet.pad, Math.round(H * (land ? .15 : .09)) - planet.pad);
      }
      function roundRectPts(w, h, r, cx = 0, cy = 0) {
        const pts = [];
        for (const [x, y, a0] of [[w / 2 - r, -h / 2 + r, -Math.PI / 2], [w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, Math.PI / 2], [-w / 2 + r, -h / 2 + r, Math.PI]]) {
          for (let i = 0; i <= 3; i++) pts.push([cx + x + Math.cos(a0 + i * Math.PI / 6) * r, cy + y + Math.sin(a0 + i * Math.PI / 6) * r]);
        }
        return pts;
      }
      // A tiny AUREL frame (sky, planet limb, the V-jet, the gold logo) for device and window screens.
      // Content coordinates: u right, v down, centred on the screen.
      function bootMiniScene(rect, poly, CW, CH) {
        rect(-CW / 2, -CH / 2, CW, CH, '#0b1638');
        rect(-CW / 2, -CH / 2, CW, CH * .42, '#0f1d4a');
        for (const [su, sv] of [[.34, -.3], [.44, .12], [-.12, -.28], [.08, .3], [-.4, -.38], [.24, -.08]]) rect(su * CW, sv * CH, 1, 1, '#e8f0ff');
        const pr = CH * .66;
        const pu = -CW * .3;
        const pv = CH * .86;
        for (let v = Math.max(-CH / 2, Math.ceil(pv - pr)); v < CH / 2; v++) {
          const hw = Math.sqrt(Math.max(0, pr * pr - (v - pv) * (v - pv)));
          const a = Math.max(-CW / 2, pu - hw);
          const b = Math.min(CW / 2, pu + hw);
          if (b - a > .5) rect(a, v, b - a, 1.4, v < pv - pr + 1.5 ? '#9fe6ff' : v < pv - pr + 4 ? '#3f8ae0' : '#2a62b8');
        }
        rect(pu - CW * .08, pv - pr + 4, CW * .1, 2, '#3e9a58');
        const nu = CW * .1;
        const nv = -CH * .04;
        const len = CW * .3;
        rect(nu - len - 2.6, nv - .9, 2.6, 1.8, '#7ff0e0');
        poly([[nu, nv], [nu - len, nv - 2.4], [nu - len, nv + 1.8]], '#f5f6fc');
        poly([[nu - len * .2, nv + .3], [nu - len, nv + .4], [nu - len, nv + 1.5]], '#3563e6');
        poly([[nu - len * .3, nv - .6], [nu - len * .55, nv - 2.4], [nu - len * .6, nv - 1]], '#24426e');
        rect(CW * .1, -CH * .38, CW * .32, 2.2, '#f4c24f');
        rect(CW * .1, -CH * .38 + 2.2, CW * .32, 1, '#a8782a');
      }
      function drawBootDevice(ox, oy, angle, S, look) {
        const tablet = bootTablet();
        const W = tablet ? 44 : 30;
        const H = 60;
        const R = tablet ? 4 : 6;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const tf = pts => pts.map(([x, y]) => [ox + (x * cos - y * sin) * S, oy + (x * sin + y * cos) * S]);
        const poly = (pts, color) => fillPolyOn(bctx, tf(pts), color);
        const box = (x, y, w, h, color) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], color);
        const A = look.A;
        bctx.save();
        bctx.globalCompositeOperation = 'lighter';
        bctx.imageSmoothingEnabled = true;
        bctx.globalAlpha = (.2 + look.flash * .3) * A;
        bctx.drawImage(lightSprite('#4a78f0'), ox - 46 * S, oy - 46 * S, 92 * S, 92 * S);
        bctx.globalAlpha = (.1 + look.flash * .45) * A;
        bctx.drawImage(lightSprite('#7ff0e0'), ox - 26 * S, oy - 26 * S, 52 * S, 52 * S);
        bctx.restore();
        bctx.imageSmoothingEnabled = false;
        bctx.globalAlpha = A;
        // Side keys sit outside the outline: power on the right, volume rocker on the left.
        box(W / 2 - .5, -H * .3 - .8, 2.4, 8.6, '#0b0814');
        box(-W / 2 - 1.9, -H * .37 - .8, 2.4, 14.6, '#0b0814');
        box(W / 2, -H * .3, 1.3, 7, '#8fa4b8');
        box(-W / 2 - 1.3, -H * .37, 1.3, 13, '#8fa4b8');
        // Body: outline, metal band lit from the upper left (screen space), black front glass.
        poly(roundRectPts(W + 2, H + 2, R + 1), '#0b0814');
        poly(roundRectPts(W, H, R), '#1f2b3e');
        fillPolyOn(bctx, tf(roundRectPts(W - .6, H - .6, R)).map(([x, y]) => [x - .9, y - .9]), '#b8c8da');
        poly(roundRectPts(W - 1.6, H - 1.6, R - .4), '#566c86');
        poly(roundRectPts(W - 3, H - 3, R - 1), '#070b16');
        // Screen with the mini scene drawn landscape-up, so it reads sideways in portrait and
        // rights itself once the device turns.
        const SW = W - 6;
        const SH = H - (tablet ? 8 : 10);
        poly(roundRectPts(SW, SH, 1.5), '#0b1638');
        const ct = pts => pts.map(([u, v]) => [v, -u]);
        const crect = (u, v, w, h, color) => poly(ct([[u, v], [u + w, v], [u + w, v + h], [u, v + h]]), color);
        bootMiniScene(crect, (pts, color) => poly(ct(pts), color), SH - 1, SW - 1);
        if (look.bars > .02) {
          const top = 4.2 * look.bars;
          const bottom = 2.6 * look.bars;
          crect(-SH / 2, -SW / 2, SH, top, '#c8d1e4');
          crect(-SH * .3, -SW / 2 + top * .22, SH * .6, top * .56, '#f6f9ff');
          crect(-SH / 2, -SW / 2 + top - .6, SH, .6, '#8a96b0');
          crect(-SH / 2, SW / 2 - bottom, SH, bottom, '#c8d1e4');
        }
        if (look.flash > 0) {
          bctx.globalAlpha = look.flash * .45 * A;
          crect(-SH / 2, -SW / 2, SH, SW, '#7ff0e0');
          bctx.globalAlpha = A;
        }
        if (tablet) poly(roundRectPts(1.8, 1.8, .9, 0, -H / 2 + 2.6), '#2a3a52');
        else if (isiOS) poly(roundRectPts(8, 2.6, 1.3, 0, -SH / 2 + 2.4), '#05070d');
        else {
          poly(roundRectPts(2.8, 2.8, 1.4, 0, -SH / 2 + 2.6), '#05070d');
          box(-.4, -SH / 2 + 2, .8, .8, '#2f4160');
        }
        bctx.globalAlpha = .1 * A;
        poly([[-SW / 2, -SH / 2], [-SW / 2 + SW * .62, -SH / 2], [-SW / 2, -SH / 2 + SH * .34]], '#ffffff');
        bctx.globalAlpha = 1;
      }
      function drawBrackets(cx, cy, w, h, k) {
        const d = 3 + k * 8;
        const len = 7;
        bctx.globalAlpha = Math.max(0, 1 - k * .9);
        bctx.fillStyle = '#7ff0e0';
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const x = Math.round(cx + sx * (w / 2 + d));
          const y = Math.round(cy + sy * (h / 2 + d));
          bctx.fillRect(sx < 0 ? x : x - len + 1, sy < 0 ? y : y - 1, len, 2);
          bctx.fillRect(sx < 0 ? x : x - 1, sy < 0 ? y : y - len + 1, 2, len);
        }
        bctx.globalAlpha = 1;
      }
      function drawRotateDemo(cx, cy, t) {
        const L = t % 3.6;
        const turn = L < .9 ? 0 : easeOutBack(clamp((L - .9) / .7, 0, 1));
        const fade = clamp((L - 3.15) / .45, 0, 1);
        const flash = L > 1.6 && L < 2.1 ? 1 - (L - 1.6) / .5 : 0;
        const S = 1.8;
        drawBootDevice(cx, cy, turn * Math.PI / 2, S, { bars: 0, flash, A: 1 - fade });
      }
      function drawFullscreenDemo(cx, cy, t) {
        const L = t % 3;
        const k = ease01((L - .7) / .45) * (1 - ease01((L - 2.45) / .4));
        const S = 2.1;
        const y = cy + Math.round(Math.sin(t * 1.6) * 1.5);
        drawBootDevice(cx, y, Math.PI / 2, S, { bars: 1 - k, flash: k > .98 && L < 1.45 ? (1.45 - L) * 1.6 : 0, A: 1 });
        if (L > 1.1 && L < 2.45) drawBrackets(cx, y, 50 * S, 24 * S, (L - 1.1) / 1.35);
      }
      // Desktop: no device. A browser window grows to fill the display, then the corners pulse.
      function drawWindowDemo(cx, cy, t) {
        const L = t % 3.2;
        const k = ease01((L - .7) / .55) * (1 - ease01((L - 2.75) / .4));
        const FW = 156;
        const FH = 90;
        const w = Math.round(100 + (FW - 100) * k);
        const h = Math.round(60 + (FH - 60) * k);
        bctx.save();
        bctx.globalCompositeOperation = 'lighter';
        bctx.imageSmoothingEnabled = true;
        bctx.globalAlpha = .18;
        bctx.drawImage(lightSprite('#4a78f0'), cx - 110, cy - 80, 220, 160);
        bctx.restore();
        bctx.imageSmoothingEnabled = false;
        bctx.fillStyle = '#4a5f8a';
        bctx.globalAlpha = .7;
        for (let x = -FW / 2 - 4; x < FW / 2 + 4; x += 5) {
          bctx.fillRect(Math.round(cx + x), Math.round(cy - FH / 2 - 4), 3, 1);
          bctx.fillRect(Math.round(cx + x), Math.round(cy + FH / 2 + 3), 3, 1);
        }
        for (let y = -FH / 2 - 4; y < FH / 2 + 4; y += 5) {
          bctx.fillRect(Math.round(cx - FW / 2 - 4), Math.round(cy + y), 1, 3);
          bctx.fillRect(Math.round(cx + FW / 2 + 3), Math.round(cy + y), 1, 3);
        }
        bctx.globalAlpha = 1;
        const x0 = Math.round(cx - w / 2);
        const y0 = Math.round(cy - h / 2);
        const bar = Math.round(7 * (1 - k));
        const rect = (x, y, ww, hh, color) => {
          bctx.fillStyle = color;
          bctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(ww)), Math.max(1, Math.round(hh)));
        };
        rect(x0 - 1, y0 - 1, w + 2, h + 2, '#0b0814');
        const ccx = x0 + w / 2;
        const ccy = y0 + bar + (h - bar) / 2;
        bootMiniScene((u, v, ww, hh, color) => rect(ccx + u, ccy + v, ww, hh, color),
          (pts, color) => fillPolyOn(bctx, pts.map(([u, v]) => [ccx + u, ccy + v]), color), w, h - bar);
        if (bar > 0) {
          rect(x0, y0, w, bar, '#3d4f64');
          rect(x0, y0, w, 1, '#8fa4b8');
          rect(x0 + w * .3, y0 + bar * .25, w * .4, Math.max(1, bar * .5), '#566c86');
          for (const [i, color] of [[0, '#ef746f'], [1, '#f4c24f'], [2, '#7ff0e0']]) rect(x0 + 3 + i * 4, y0 + bar / 2 - 1, 2, 2, color);
        }
        if (L > 1.3 && L < 2.75) drawBrackets(cx, cy, w, h, (L - 1.3) / 1.45);
      }

      function fillPoly(points, color, rowFn) {
        fillPolyOn(g, points, color, rowFn);
      }
      function fillPolyOn(c, points, color, rowFn) {
        let minY = Infinity;
        let maxY = -Infinity;
        for (const pt of points) {
          minY = Math.min(minY, pt[1]);
          maxY = Math.max(maxY, pt[1]);
        }
        if (color) c.fillStyle = lookColor(color);
        for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
          const xs = [];
          for (let i = 0; i < points.length; i++) {
            const [x0, y0] = points[i];
            const [x1, y1] = points[(i + 1) % points.length];
            if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) xs.push(x0 + (y - y0) * (x1 - x0) / (y1 - y0));
          }
          xs.sort((a, b) => a - b);
          for (let k = 0; k + 1 < xs.length; k += 2) {
            const a = Math.round(xs[k]);
            const b = Math.round(xs[k + 1]);
            if (b <= a) continue;
            if (rowFn) rowFn(y, a, b);
            else c.fillRect(a, y, b - a, 1);
          }
        }
      }
      function titleSpeed() {
        if (mode === 'splash') return 0;
        if (mode === 'launch') return 260 + titleT * 1900;
        const k = clamp(menuClock / 2.6, 0, 1);
        return 3 * (1 - k) * (1 - k) * (scene.width * .55 + 70) / 2.6;
      }
      // Deep space: structured pixel nebula, a warm sun with rays and flares, an Earth-like world,
      // neighbouring planets, and drifting asteroids. All lit from the sun (upper left).
      function valueNoise(seed) {
        const hash = (x, y) => {
          let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
          h = Math.imul(h ^ (h >>> 13), 1274126177);
          return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
        };
        const smooth = v => v * v * (3 - 2 * v);
        return (x, y, wrap = 0) => {
          const x0 = Math.floor(x);
          const y0 = Math.floor(y);
          const fx = smooth(x - x0);
          const fy = smooth(y - y0);
          const wx = v => (wrap ? ((v % wrap) + wrap) % wrap : v);
          const a = hash(wx(x0), y0);
          const b = hash(wx(x0 + 1), y0);
          const c = hash(wx(x0), y0 + 1);
          const d = hash(wx(x0 + 1), y0 + 1);
          return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
        };
      }
      const spaceCache = { width: 0, height: 0, nebula: null, planet: null, planetData: null, asteroids: [] };
      // Earth texture at 512x256 (texels about 2.6px on screen instead of 5), built a few rows per frame
      // while the boot screens run so start-up never stalls; drawPlanet finishes it if needed.
      const PLANET_TEX_W = 512;
      const PLANET_TEX_H = 256;
      const planetTex = {
        ground: new Uint8ClampedArray(PLANET_TEX_W * PLANET_TEX_H * 3),
        clouds: new Uint8ClampedArray(PLANET_TEX_W * PLANET_TEX_H),
        city: new Uint8ClampedArray(PLANET_TEX_W * PLANET_TEX_H),
        row: 0, ready: false
      };
      const buildPlanetRows = (() => {
        const land = valueNoise(11);
        const cloud = valueNoise(29);
        const fbm = (n, x, y, wrap) => {
          let v = 0;
          let amp = .5;
          let f = 1;
          for (let o = 0; o < 5; o++) {
            v += amp * n(x * f, y * f, wrap * f);
            amp *= .5;
            f *= 2;
          }
          return v;
        };
        const pick = (e, lat, polar) => {
          if (polar > .8) return [232, 241, 255];
          if (polar > .75) return e < .5 ? [168, 204, 236] : [204, 214, 222];
          if (e < .47) return e < .38 ? [22, 58, 128] : [32, 92, 170];
          if (e < .5) return [60, 132, 196];
          if (e < .52) return [214, 196, 140];
          if (Math.abs(lat) < .28 && e < .6) return [188, 156, 92];
          if (e > .7) return [126, 110, 92];
          return e < .6 ? [62, 140, 72] : [44, 108, 58];
        };
        const { ground, clouds, city } = planetTex;
        return rows => {
          for (let n = 0; n < rows && planetTex.row < PLANET_TEX_H; n++) {
            const y = planetTex.row++;
            const lat = .5 - y / PLANET_TEX_H;
            for (let x = 0; x < PLANET_TEX_W; x++) {
              const e = fbm(land, x / 64, y / 64, PLANET_TEX_W / 64);
              // Ice edge wanders with its own noise so the caps never cut the continents in a straight line.
              const polar = Math.abs(lat * 2) + (fbm(land, x / 32 + 37, y / 32 + 11, PLANET_TEX_W / 32) - .5) * .3;
              const [r, gg, b] = pick(e, lat * 2, polar);
              const i = y * PLANET_TEX_W + x;
              ground[i * 3] = r;
              ground[i * 3 + 1] = gg;
              ground[i * 3 + 2] = b;
              // Clouds in three hard steps instead of a soft ramp, so they read as crisp pixel clouds.
              const c = fbm(cloud, x / 32, y / 16, PLANET_TEX_W / 32);
              clouds[i] = c > .8 ? 235 : c > .71 ? 150 : c > .64 ? 70 : 0;
              city[i] = e > .5 && e < .66 && Math.abs(lat) < .7 && land(x * .85, y * .85) > .78 ? 1 : 0;
            }
          }
          planetTex.ready = planetTex.row >= PLANET_TEX_H;
        };
      })();
      function buildSpaceCache() {
        const W = scene.width;
        spaceCache.width = W;
        spaceCache.height = scene.height;
        const neb = document.createElement('canvas');
        neb.width = W;
        neb.height = scene.height;
        const nc = neb.getContext('2d');
        const n = valueNoise(5);
        const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
        for (let y = 0; y < scene.height; y += 2) {
          for (let x = 0; x < W; x += 2) {
            const v = n(x / 70, y / 40) * .6 + n(x / 26, y / 18) * .4;
            const band = Math.max(0, 1 - Math.abs(y / scene.height - .42 - Math.sin(x / W * 3.1) * .12) * 2.6);
            const d = v * band;
            const threshold = bayer[((y >> 1) % 4) * 4 + ((x >> 1) % 4)] / 16;
            if (d > .34 + threshold * .3) {
              nc.fillStyle = d > .58 ? 'rgba(122, 96, 220, .32)' : d > .46 ? 'rgba(74, 120, 240, .24)' : 'rgba(45, 85, 208, .16)';
              nc.fillRect(x, y, 2, 2);
            }
          }
        }
        spaceCache.nebula = neb;
        const R = 210;
        const pcx = Math.round(W * .2);
        const pcy = scene.height + 120;
        const top = pcy - R - 3;
        const planet = document.createElement('canvas');
        planet.width = W;
        planet.height = scene.height - top;
        const pg = planet.getContext('2d');
        const img = pg.createImageData(planet.width, planet.height);
        const map = [];
        const L = [-.55, -.62, .56];
        const ll = Math.hypot(...L);
        for (let y = 0; y < planet.height; y++) {
          for (let x = 0; x < W; x++) {
            const nx = (x - pcx) / R;
            const ny = (y + top - pcy) / R;
            const r2 = nx * nx + ny * ny;
            if (r2 > 1.03) continue;
            const i = (y * W + x) * 4;
            if (r2 > 1) {
              map.push(i, -1, 0, 0, 0, 0);
              continue;
            }
            const nz = Math.sqrt(1 - r2);
            const lat = Math.asin(-ny);
            const lon = Math.atan2(nx, nz) / (Math.PI * 2);
            const light = (nx * L[0] + ny * L[1] + nz * L[2]) / ll;
            map.push(i, lon, Math.round((.5 - lat / Math.PI) * (PLANET_TEX_H - 1)), light, 1 - nz, BAYER4[(y & 3) * 4 + (x & 3)] / 16);
          }
        }
        spaceCache.planet = { canvas: planet, ctx: pg, img, map, top, pcx, pcy, R };
        spaceCache.asteroids = Array.from({ length: 9 }, (_, i) => {
          const size = 3 + (i * 7) % 7;
          const shape = Array.from({ length: 10 }, (_, k) => size * (.72 + ((i * 13 + k * 7) % 10) / 30));
          return { x: (i * .137 + .05) % 1, y: .12 + ((i * .31) % 1) * .62, z: .25 + (i % 3) * .28, size, shape, spin: (i % 2 ? 1 : -1) * (.3 + i * .07) };
        });
      }
      function drawPlanet(t) {
        if (!planetTex.ready) buildPlanetRows(PLANET_TEX_H);
        const P = spaceCache.planet;
        const { ground, clouds, city } = planetTex;
        const rot = t * .006;
        const crot = t * .011;
        const data = P.img.data;
        const map = P.map;
        for (let m = 0; m < map.length; m += 6) {
          const i = map[m];
          if (map[m + 1] === -1) {
            data[i] = 111; data[i + 1] = 208; data[i + 2] = 255; data[i + 3] = 120;
            continue;
          }
          const v = map[m + 2];
          const light = map[m + 3];
          const rim = map[m + 4];
          const u = Math.floor((((map[m + 1] + rot) % 1) + 1) % 1 * PLANET_TEX_W);
          const cu = Math.floor((((map[m + 1] + crot) % 1) + 1) % 1 * PLANET_TEX_W);
          const ti = v * PLANET_TEX_W + u;
          let r = ground[ti * 3];
          let gg = ground[ti * 3 + 1];
          let b = ground[ti * 3 + 2];
          const c = clouds[v * PLANET_TEX_W + cu] / 255;
          r += (245 - r) * c;
          gg += (250 - gg) * c;
          b += (255 - b) * c;
          const day = Math.max(0, Math.min(1, light * 1.6 + .08));
          const shade = .16 + Math.min(1, Math.floor(day * 6 + map[m + 5]) / 6) * .9;
          r *= shade;
          gg *= shade;
          b *= shade;
          if (day < .12 && city[ti] && c < .3) {
            r = 255; gg = 206; b = 120;
          }
          const glow = Math.floor(Math.min(1, Math.pow(rim, 3) * 1.4) * 4 + map[m + 5] * .9) / 4;
          data[i] = r + (111 - r) * Math.min(1, glow);
          data[i + 1] = gg + (208 - gg) * Math.min(1, glow);
          data[i + 2] = b + (255 - b) * Math.min(1, glow);
          data[i + 3] = 255;
        }
        P.ctx.putImageData(P.img, 0, 0);
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = .22;
        g.imageSmoothingEnabled = true;
        g.drawImage(lightSprite('#6fd0ff'), P.pcx - P.R - 50, P.pcy - P.R - 50, (P.R + 50) * 2, (P.R + 50) * 2);
        g.restore();
        g.imageSmoothingEnabled = false;
        g.drawImage(P.canvas, 0, P.top);
      }
      // Small planets are lit per pixel from the sun (upper left) with an ordered-dither terminator,
      // soft cloud bands, and a two-tone ring that passes behind and in front of the disc. Cached once.
      const smallPlanetCache = new Map();
      const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      function smallPlanetSprite(r, base, lit, dark, ring) {
        const key = `${r}|${base}|${ring}`;
        let sprite = smallPlanetCache.get(key);
        if (sprite) return sprite;
        const pad = ring ? Math.ceil(r * 2.45) : r + 1;
        sprite = document.createElement('canvas');
        sprite.width = sprite.height = pad * 2 + 1;
        const c = sprite.getContext('2d');
        const mix = (a, b, k) => {
          const pa = parseInt(a.slice(1), 16);
          const pb = parseInt(b.slice(1), 16);
          const ch = sh => Math.round(((pa >> sh) & 255) + (((pb >> sh) & 255) - ((pa >> sh) & 255)) * k);
          return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
        };
        const ramp = ['#140f22', mix(dark, '#140f22', .45), dark, mix(dark, base, .5), base, mix(base, lit, .55), lit, '#fff6dc'];
        const L = [-.62, -.52, .58];
        const ll = Math.hypot(...L);
        const dot = (x, y, color) => { c.fillStyle = color; c.fillRect(pad + x, pad + y, 1, 1); };
        const ringAt = (x, y) => {
          if (!ring) return null;
          const e = Math.hypot(x / (r * 2.3), y / (r * .6));
          const inner = Math.hypot(x / (r * 1.5), y / (r * .39));
          if (e > 1 || inner < 1) return null;
          const band = Math.hypot(x / (r * 1.93), y / (r * .5));
          if (band > .97 && band < 1.03) return null;
          const shadowed = y > 0 && x > -r * .2 && x < r * 1.15;
          return shadowed ? '#2e3766' : band < 1 ? mix(ring, '#ffffff', x < 0 ? .25 : 0) : mix(ring, '#3d4f8a', x < 0 ? .15 : .45);
        };
        for (let y = -pad; y <= pad; y++) for (let x = -pad; x <= pad; x++) {
          const back = ringAt(x, y);
          if (back && y < 0) dot(x, y, back);
        }
        for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
          const d2 = (x * x + y * y) / (r * r + r * .8);
          if (d2 > 1) continue;
          const nz = Math.sqrt(1 - d2);
          const light = (x / r * L[0] + y / r * L[1] + nz * L[2]) / ll;
          const bands = ring ? Math.sin(y / r * 7.5 + Math.sin(x / r * 2) * .4) * .07 : 0;
          const shade = clamp(light * .5 + .5 + bands, 0, .999);
          const level = clamp(Math.floor(shade * 7 + BAYER4[(y & 3) * 4 + (x & 3)] / 16 - .3), 0, 7);
          dot(x, y, ramp[level]);
        }
        for (let y = 0; y <= pad; y++) for (let x = -pad; x <= pad; x++) {
          const front = ringAt(x, y);
          if (front) dot(x, y, front);
        }
        sprite.pad = pad;
        smallPlanetCache.set(key, sprite);
        return sprite;
      }
      function drawSmallPlanet(x, y, r, base, lit, dark, ring) {
        const sprite = smallPlanetSprite(r, base, lit, dark, ring);
        g.drawImage(sprite, Math.round(x) - sprite.pad, Math.round(y) - sprite.pad);
      }
      // The sun: layered bloom, soft god rays that fade out completely (no hard ends near the
      // planets), crisp diffraction spikes, and a boiling pixel disc. All additive, so nothing greys the sky.
      function sunRows(x, y, r, color) {
        g.fillStyle = lookColor(color);
        for (let dy = -Math.floor(r); dy <= r; dy++) {
          const span = Math.floor(Math.sqrt(r * r - dy * dy));
          g.fillRect(Math.round(x - span), Math.round(y + dy), span * 2 + 1, 1);
        }
      }
      function drawSunGlow(t, sx, sy) {
        const breathe = 1 + Math.sin(t * .9) * .06;
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.imageSmoothingEnabled = true;
        g.globalAlpha = .13 * breathe;
        g.drawImage(lightSprite('#ff8a3c'), sx - 175, sy - 175, 350, 350);
        g.globalAlpha = .3 * breathe;
        g.drawImage(lightSprite('#ffd98a'), sx - 92, sy - 92, 184, 184);
        g.globalAlpha = .55;
        g.drawImage(lightSprite('#fff4d6'), sx - 26, sy - 26, 52, 52);
        g.restore();
        g.imageSmoothingEnabled = false;
      }
      function drawSunRays(t, sx, sy) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 9; i++) {
          const a = t * .018 + i * Math.PI * 2 / 9 + Math.sin(i * 7.1) * .22;
          const long = i % 3 === 0;
          const len = (long ? 150 : i % 3 === 1 ? 98 : 72) * (.86 + Math.sin(t * .7 + i * 1.9) * .14);
          const half = long ? 5 : 9;
          const ex = sx + Math.cos(a) * len;
          const ey = sy + Math.sin(a) * len;
          const nx = -Math.sin(a) * half;
          const ny = Math.cos(a) * half;
          const ray = g.createLinearGradient(sx, sy, ex, ey);
          ray.addColorStop(0, `rgba(255, 214, 138, ${long ? .19 : .13})`);
          ray.addColorStop(.3, 'rgba(255, 178, 86, .055)');
          ray.addColorStop(1, 'rgba(255, 150, 60, 0)');
          g.fillStyle = ray;
          fillPoly([[sx, sy], [ex + nx, ey + ny], [ex - nx, ey - ny]], null);
        }
        g.restore();
      }
      function drawSunDisc(t, sx, sy) {
        const tw = .8 + Math.sin(t * 2.3) * .2;
        g.save();
        g.globalCompositeOperation = 'lighter';
        const spike = (dx, dy, len, color, a) => {
          for (let i = 4; i < len; i++) {
            const f = 1 - i / len;
            g.globalAlpha = a * f * f * tw;
            rect(sx + dx * i, sy + dy * i, 1, 1, color);
          }
        };
        spike(1, 0, 48, '#fff4d6', .95);
        spike(-1, 0, 48, '#fff4d6', .95);
        spike(0, 1, 30, '#fff4d6', .85);
        spike(0, -1, 30, '#fff4d6', .85);
        for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) spike(dx, dy, 13, '#ffc46a', .7);
        g.globalAlpha = .4;
        sunRows(sx, sy, 10.5, '#ff8a3c');
        g.globalAlpha = .65;
        sunRows(sx, sy, 8.5, '#ffb054');
        g.restore();
        sunRows(sx, sy, 7, '#ffd36c');
        sunRows(sx - .5, sy - .5, 5.6, '#fff1c4');
        sunRows(sx - 1, sy - 1, 3.6, '#ffffff');
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6 + t * .35 + Math.sin(t * 1.7 + i * 2.3) * .12;
          const flick = Math.sin(t * 5.3 + i * 1.7);
          if (flick < -.35) continue;
          const rr = 7.6 + (flick > .6 ? 1 : 0);
          rect(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr, 1, 1, flick > .3 ? '#fff1c4' : '#ffb054');
        }
      }
      function drawSunFlares(t, sx, sy, W) {
        const fx = W * .5 - sx;
        const fy = BASE_H * .45 - sy;
        g.save();
        g.globalCompositeOperation = 'lighter';
        // Ghosts are fine pixel rings with a whisper of fill, so they read as glass, not as smudges.
        for (const [k, r, color, a] of [[.34, 4, '#7ff0e0', .24], [.56, 1.5, '#ffd98a', .34], [.8, 6, '#b49bff', .13], [1.08, 2.5, '#8fb8ff', .22]]) {
          const x = Math.round(sx + fx * k);
          const y = Math.round(sy + fy * k);
          const pulse = .85 + Math.sin(t * .6 + k * 5) * .15;
          g.globalAlpha = a * .22 * pulse;
          sunRows(x, y, r, color);
          g.globalAlpha = a * pulse;
          const dots = Math.max(8, Math.round(r * 5));
          for (let i = 0; i < dots; i++) rect(x + Math.cos(i * Math.PI * 2 / dots) * (r + 1), y + Math.sin(i * Math.PI * 2 / dots) * (r + 1), 1, 1, color);
        }
        g.restore();
      }
      function drawSpace(t, speed) {
        const W = scene.width;
        if (spaceCache.width !== W || spaceCache.height !== scene.height) buildSpaceCache();
        const sky = g.createLinearGradient(0, 0, 0, scene.height);
        sky.addColorStop(0, '#060a1c');
        sky.addColorStop(.5, '#0b1638');
        sky.addColorStop(1, '#141338');
        g.fillStyle = sky;
        g.fillRect(0, 0, W, scene.height);
        const sunX = Math.round(W * .1);
        const sunY = 20;
        drawSunGlow(t, sunX, sunY);
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.imageSmoothingEnabled = true;
        g.globalAlpha = .1;
        g.drawImage(lightSprite('#4a78f0'), W * .78 - 140, 70 - 100, 280, 200);
        g.restore();
        g.imageSmoothingEnabled = false;
        // The backdrop stays put like the sun and planets: no star streaks or scrolling while the
        // ship flies in or boosts away (stars only twinkle; asteroids keep their own slow drift).
        g.drawImage(spaceCache.nebula, 0, 0);
        const span = W + 40;
        for (const s of TITLE_STARS) {
          const x = Math.round(s.x * span - 20);
          const y = Math.round(s.y * (scene.height - 12) + 6);
          const color = s.z > .8 ? '#ffffff' : s.z > .3 ? '#c8d4ff' : '#7584c0';
          g.globalAlpha = .55 + s.z * .45;
          rect(x, y, 1, 1, color);
          if (s.z > .3 && Math.sin(t * 2 + s.tw) > .82) {
            rect(x - 1, y, 3, 1, color);
            rect(x, y - 1, 1, 3, color);
          }
        }
        g.globalAlpha = 1;
        drawSunRays(t, sunX, sunY);
        drawSunDisc(t, sunX, sunY);
        drawSunFlares(t, sunX, sunY, W);
        drawSmallPlanet(Math.round(W * .42), 30, 12, '#cfa66a', '#ffe2a0', '#5e4a3a', '#a9c0ff');
        drawSmallPlanet(Math.round(W * .47), scene.height - 26, 6, '#7d8aa8', '#c8d4ff', '#2f3a58', null);
        for (const a of spaceCache.asteroids) {
          const ax = Math.round((((a.x * (W + 60) - t * 6 * a.z) % (W + 60)) + W + 60) % (W + 60) - 30);
          const ay = Math.round(a.y * scene.height + Math.sin(t * .4 + a.x * 9) * 3);
          const rotA = t * a.spin;
          const pts = a.shape.map((r, k) => [ax + Math.cos(rotA + k * Math.PI / 5) * r, ay + Math.sin(rotA + k * Math.PI / 5) * r]);
          fillPoly(pts.map(([x, y]) => [x + 1, y + 1]), '#0b0814');
          fillPoly(pts, '#4a4560');
          fillPoly(pts.map(([x, y]) => [x - (x - ax) * .35 - a.size * .25, y - (y - ay) * .35 - a.size * .25]), '#8a84a8');
          rect(ax + a.size * .2, ay + a.size * .1, 1, 1, '#2a2638');
        }
        const shoot = t % 7.3;
        if (shoot < .8 && speed < 60) {
          const k = shoot / .8;
          for (let i = 0; i < 10; i++) {
            g.globalAlpha = (1 - i / 10) * (1 - k);
            rect(W * (.95 - k * .45) + i * 3, 18 + k * 34 - i * 1.2, 2, 1, '#e8f0ff');
          }
          g.globalAlpha = 1;
        }
        drawPlanet(t);
      }
      function drawCockpitPilot(ox, oy, k) {
        const sx = v => Math.round(ox + v * k);
        const sy = v => Math.round(oy + v * k);
        const parts = rangerParts(titlePilot, PAL.danger).map(part => part[0] === 0
          ? [0, sx(part[1]), sy(part[2]), Math.max(1, sx(part[1] + part[3]) - sx(part[1])), Math.max(1, sy(part[2] + part[4]) - sy(part[2])), part[5], part[6]]
          : [1, sx(part[1]), sy(part[2]), sx(part[3]), sy(part[4]), Math.max(1, Math.round(part[5] * k)), part[6]]);
        for (const part of parts) {
          if (part[0] === 0) {
            if (!part[6]) rect(part[1] - 1, part[2] - 1, part[3] + 2, part[4] + 2, RANGER.outline);
          } else pixelLine(part[1] - 1, part[2] - 1, part[3] - 1, part[4] - 1, RANGER.outline, part[5] + 2);
        }
        for (const part of parts) {
          if (part[0] === 0) rect(part[1], part[2], part[3], part[4], part[5]);
          else pixelLine(part[1], part[2], part[3], part[4], part[6], part[5]);
        }
      }
      // ---------- Title V-jet. The static body is shaded once per scale into two cached layers:
      // `back` (wing, pod, hull, fin, engine, panels) and `front` (canopy frame, strut, sill trim).
      // Glass, pilot, flames, and blinking lights are drawn live between and around them, so the
      // body costs two drawImage calls per frame and never shimmers as it moves.
      const shipCache = { s: 0, back: null, front: null, ox: 0, oy: 0 };
      const SHIP_ARMOR = ['#46506e', '#5f6a8c', '#828fb0', '#a8b4cf', '#ccd5e8', '#e8edf8', '#fbfcff'];
      const SHIP_BOUNCE = ['#5d6d96', '#7189bb', '#8fa9d8'];
      const SHIP_PROFILE = [[0, 1], [.1, .97], [.32, .86], [.52, .68], [.72, .46], [.88, .31], [1, .27]];
      const SHIP_HULL = [[0, 0], [-22, -6], [-44, -12], [-196, -30], [-330, -31], [-376, -29], [-406, -25], [-422, -19], [-422, 18], [-400, 23], [-140, 24], [-44, 12]];
      const CANOPY_OUTER = [[-44, -12], [-74, -45], [-150, -53], [-200, -30]];
      const CANOPY_GLASS = [[-50, -14.4], [-76.5, -42], [-148, -49.6], [-190, -31.6]];
      const SHIP_DIGITS = { 0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'] };
      function buildShipCache(s) {
        const w = Math.ceil(442 * s) + 12;
        const h = Math.ceil(142 * s) + 12;
        const ox = w - 6;
        const oy = Math.ceil(72 * s) + 5;
        const layer = () => {
          const cv = document.createElement('canvas');
          cv.width = w;
          cv.height = h;
          return cv;
        };
        const back = layer();
        const front = layer();
        const bc = back.getContext('2d');
        const fc = front.getContext('2d');
        const u1 = Math.max(1, 1.15 / s);
        const P = list => list.map(([x, y]) => [ox + x * s, oy + y * s]);
        const X = v => Math.round(ox + v * s);
        const Y = v => Math.round(oy + v * s);
        const poly = (c, list, color) => fillPolyOn(c, P(list), color);
        const box = (c, x, y, ww, hh, color) => {
          if (!color) return;
          c.fillStyle = color;
          c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(ww)), Math.max(1, Math.round(hh)));
        };
        const outline = (c, list, hole = null) => {
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const shifted = list.map(([x, y]) => [x + dx / s, y + dy / s]);
            fillPolyOn(c, P(hole ? ringPoly(shifted, hole) : shifted), '#0b0814');
          }
        };
        const lerpEdge = (pts, ux) => {
          for (let i = 1; i < pts.length; i++) {
            const [x0, y0] = pts[i - 1];
            const [x1, y1] = pts[i];
            if (ux <= x0 && ux >= x1) return y0 + (ux - x0) * (y1 - y0) / (x1 - x0);
          }
          return pts[ux > pts[0][0] ? 0 : pts.length - 1][1];
        };
        // Hull extent per pixel column, so the shading follows the hull's curve along its length.
        const hull = P(SHIP_HULL);
        const colTop = new Float32Array(w).fill(NaN);
        const colBot = new Float32Array(w).fill(NaN);
        for (let cx = 0; cx < w; cx++) {
          const x = cx + .5;
          let lo = Infinity;
          let hi = -Infinity;
          for (let i = 0; i < hull.length; i++) {
            const [x0, y0] = hull[i];
            const [x1, y1] = hull[(i + 1) % hull.length];
            if ((x0 <= x && x1 > x) || (x1 <= x && x0 > x)) {
              const y = y0 + (x - x0) * (y1 - y0) / (x1 - x0);
              lo = Math.min(lo, y);
              hi = Math.max(hi, y);
            }
          }
          if (hi > lo) {
            colTop[cx] = lo;
            colBot[cx] = hi;
          }
        }
        const profile = f => {
          for (let i = 1; i < SHIP_PROFILE.length; i++) {
            const [f0, v0] = SHIP_PROFILE[i - 1];
            const [f1, v1] = SHIP_PROFILE[i];
            if (f <= f1) return v0 + (v1 - v0) * (f - f0) / (f1 - f0);
          }
          return SHIP_PROFILE[SHIP_PROFILE.length - 1][1];
        };
        const hullLight = (cx, cy) => {
          const top = colTop[cx];
          const bot = colBot[cx];
          if (!(bot > top)) return null;
          const f = clamp((cy + .5 - top) / (bot - top), 0, 1);
          const ux = (cx + .5 - ox) / s;
          let L = profile(f);
          if (ux < -44 && ux > -204 && f < .3) L -= .3 * (1 - f / .3);
          if (ux > -40) L += .06;
          if (ux < -390) L -= .16 * Math.min(1, (-390 - ux) / 32);
          L -= -ux / 420 * .05;
          return { f, L };
        };
        const hullColor = (cx, cy) => {
          const v = hullLight(cx, cy);
          if (!v) return null;
          const bay = 0;
          if (v.f > .93) return SHIP_BOUNCE[clamp(Math.floor((v.f - .93) / .07 * 2.99 + bay), 0, 2)];
          return SHIP_ARMOR[clamp(Math.floor(v.L * 6.99 + bay), 0, 6)];
        };
        const toneAt = (cx, cy, delta) => {
          const v = hullLight(cx, cy);
          return v ? SHIP_ARMOR[clamp(Math.floor(v.L * 6.99) + delta, 0, 6)] : null;
        };
        const paintHull = (c, list) => fillPolyOn(c, P(list), null, (y, a, b) => {
          let start = a;
          let run = hullColor(a, y);
          for (let x = a + 1; x <= b; x++) {
            const color = x < b ? hullColor(x, y) : null;
            if (color === run) continue;
            if (run) {
              c.fillStyle = run;
              c.fillRect(start, y, x - start, 1);
            }
            start = x;
            run = color;
          }
        });

        // Far wing, tucked under the hull: gold leading edge, lit band, shaded trailing edge, root occlusion.
        const wing = [[-120, 18], [-298, 62], [-378, 62], [-332, 22]];
        outline(bc, wing);
        poly(bc, wing, RANGER.cape);
        poly(bc, [[-131, 19], [-307, 62], [-324, 62], [-148, 20]], RANGER.capeLight);
        poly(bc, [[-300, 24], [-352, 58], [-378, 62], [-332, 22]], RANGER.capeShade);
        poly(bc, [[-120, 18], [-298, 62], [-307, 62], [-131, 19]], RANGER.gold);
        poly(bc, [[-123, 18.6], [-299, 62], [-299 - u1 * 1.6, 62], [-123 - u1 * 1.6, 18.6]], '#fff1b8');
        poly(bc, [[-206, 33], [-318, 61], [-318 - u1 * 1.2, 61], [-206 - u1 * 1.2, 33]], RANGER.capeShade);
        poly(bc, [[-330, 51], [-346, 51], [-352, 56], [-336, 56]], '#e8edf8');
        poly(bc, [[-300, 62 - u1], [-377, 62 - u1], [-378, 62], [-298, 62]], '#6f92c8');
        poly(bc, [[-146, 20], [-332, 22], [-334, 28], [-176, 27]], '#16246a');

        // Belly pod with an intake lip.
        const pod = [[-26, 10], [-128, 16], [-128, 23], [-30, 15]];
        outline(bc, pod);
        poly(bc, pod, '#4a5f78');
        poly(bc, [[-26, 10], [-128, 16], [-128, 16 + u1 * 1.3], [-27, 10 + u1 * 1.3]], '#9fb4c8');
        poly(bc, [[-29, 13.6], [-128, 20.6], [-128, 23], [-30, 15]], '#2a3a50');
        poly(bc, [[-26, 10], [-31, 10.3], [-34, 14.8], [-30, 15]], '#16222f');

        // Hull: outline, then per-pixel shading (sunlit top, cool core shadow, blue bounce from the planet).
        outline(bc, SHIP_HULL);
        paintHull(bc, SHIP_HULL);
        poly(bc, [[0, 0], [-15, -4.1], [-15, 0]], '#5a7090');
        poly(bc, [[0, 0], [-15, 0], [-15, 4.1]], '#2f4160');
        poly(bc, [[-15, -4.1], [-15 - u1, -4.4], [-15 - u1, 4.4], [-15, 4.1]], '#1a2638');
        box(bc, X(-4), Y(-1) - 1, 1, 1, '#c8d8ea');
        for (let cx = X(-204); cx > X(-398); cx--) box(bc, cx, Math.ceil(colTop[cx]) + 1, 1, 1, '#ffffff');
        for (let cx = X(-5); cx > X(-42); cx--) box(bc, cx, Math.ceil(colTop[cx]) + 1, 1, 1, '#ffffff');
        for (const [gx, gy] of [[-214, -29], [-30, -7.6]]) {
          const x = X(gx);
          const y = Math.ceil(colTop[x]) + 2;
          box(bc, x - 1, y, 3, 1, '#ffffff');
          box(bc, x, y - 1, 1, 3, '#ffffff');
        }
        // RCS ports near the nose.
        for (const [rx, ry] of [[-30, -3.4], [-36, 6.4]]) {
          box(bc, X(rx), Y(ry), Math.max(2, Math.round(2.4 * s)), Math.max(2, Math.round(2.4 * s)), '#24344a');
          box(bc, X(rx), Y(ry), 1, 1, '#8fa4b8');
        }
        // Side stripe with its own light: bright top edge, darker lower half, gold pinstripe.
        poly(bc, [[-14, 0], [-80, 2], [-420, 6], [-420, 14], [-90, 8], [-22, 4]], RANGER.suit);
        poly(bc, [[-18, 2], [-85, 5], [-420, 10], [-420, 14], [-90, 8], [-22, 4]], '#2b52cc');
        poly(bc, [[-14, 0], [-80, 2], [-420, 6], [-420, 6 + u1], [-80, 2 + u1], [-15, u1]], '#7aa2ff');
        poly(bc, [[-22, 4], [-90, 8], [-420, 14], [-420, 14 + u1], [-90, 8 + u1], [-23, 4 + u1]], RANGER.gold);
        poly(bc, [[-23, 4 + u1], [-90, 8 + u1], [-420, 14 + u1], [-420, 14 + u1 * 2], [-90, 8 + u1 * 2], [-24, 4 + u1 * 2]], RANGER.goldShade);
        const STRIPE_TOP = [[-14, 0], [-80, 2], [-420, 6]];
        const TRIM_BOTTOM = [[-24, 4 + u1 * 2], [-90, 8 + u1 * 2], [-420, 14 + u1 * 2]];
        // Panel seams: a dark line, a lit bevel beside it, rivets, all tinted by the local hull light.
        for (const seam of [-118, -214, -266, -322, -384]) {
          const cx = X(seam);
          const top = Math.ceil(colTop[cx]) + 3;
          const bot = Math.floor(colBot[cx]) - 3;
          const skipA = Y(lerpEdge(STRIPE_TOP, seam)) - 1;
          const skipB = Y(lerpEdge(TRIM_BOTTOM, seam)) + 1;
          const gap = Math.max(5, Math.round(7 * s));
          for (let y = top; y <= bot; y++) {
            if (y >= skipA && y <= skipB) continue;
            box(bc, cx, y, 1, 1, toneAt(cx, y, -2));
            box(bc, cx + 1, y, 1, 1, toneAt(cx + 1, y, 1));
            if ((y - top) % gap === 2) {
              box(bc, cx - 2, y, 1, 1, toneAt(cx - 2, y, 1));
              box(bc, cx - 2, y + 1, 1, 1, toneAt(cx - 2, y + 1, -2));
            }
          }
        }
        for (let cx = X(-216); cx > X(-382); cx--) {
          const y = Math.round(colTop[cx] + (colBot[cx] - colTop[cx]) * .3);
          box(bc, cx, y, 1, 1, toneAt(cx, y, -1));
          box(bc, cx, y + 1, 1, 1, toneAt(cx, y + 1, 1));
        }
        // Service hatch under the canopy front, following the hull line.
        for (let cx = X(-60); cx >= X(-98); cx--) {
          const ux = (cx + .5 - ox) / s;
          const top = Math.ceil(colTop[cx]) + Math.round(4 * s);
          const bot = Y(lerpEdge(STRIPE_TOP, ux)) - Math.round(3 * s);
          const end = cx === X(-60) || cx === X(-98);
          if (end) {
            for (let y = top + 1; y < bot; y++) box(bc, cx, y, 1, 1, toneAt(cx, y, cx === X(-60) ? 1 : -2));
          } else {
            box(bc, cx, top, 1, 1, toneAt(cx, top, -2));
            box(bc, cx, bot, 1, 1, toneAt(cx, bot, 1));
          }
        }
        // Emblem: gold chevron with a teal gem.
        const ex = X(-236);
        const ey = Y(-10);
        const k = Math.max(1, Math.round(s * 1.6));
        for (const [dx, dy] of [[0, 0], [1, 1], [2, 2], [3, 1], [4, 0]]) {
          box(bc, ex + dx * k, ey + dy * k, k, k, RANGER.gold);
          box(bc, ex + dx * k, ey + dy * k + k, k, 1, RANGER.goldShade);
        }
        box(bc, ex + Math.round(1.5 * k), ey - 2 * k, Math.round(1.5 * k) + 1, Math.round(1.5 * k) + 1, RANGER.glow);
        box(bc, ex + Math.round(1.5 * k), ey - 2 * k, 1, 1, '#eafffb');
        // Belly vent with lit slats.
        poly(bc, [[-206, 12.8], [-276, 14.8], [-276, 15.8], [-206, 13.8]], '#fbfcff');
        poly(bc, [[-206, 13.8], [-276, 15.8], [-276, 21], [-210, 20]], '#16222f');
        for (let i = 0; i < 5; i++) box(bc, X(-214 - i * 12), Y(16.6), Math.max(2, Math.round(8 * s)), 1, '#4a5f78');
        // Tail fin: gold leading edge with a glint, lit band, shaded rear, root occlusion, tail number.
        const fin = [[-316, -30], [-358, -66], [-392, -68], [-390, -29]];
        outline(bc, fin);
        poly(bc, fin, RANGER.cape);
        poly(bc, [[-322, -30], [-364, -66], [-375, -66.6], [-335, -30]], RANGER.capeLight);
        poly(bc, [[-377, -66.7], [-392, -68], [-390, -29], [-379, -29.4]], RANGER.capeShade);
        poly(bc, [[-316, -30], [-358, -66], [-364, -66], [-322, -30]], RANGER.gold);
        poly(bc, [[-318, -31], [-359, -65.6], [-359 - u1 * 1.4, -65.6], [-318 - u1 * 1.4, -31]], '#fff1b8');
        poly(bc, [[-330, -30], [-390, -29], [-390, -33], [-334, -33.6]], '#16246a');
        poly(bc, [[-356, -63.6], [-391, -66], [-391, -66 + u1], [-357, -63.6 + u1]], '#5f8cff');
        const dk = Math.max(1, Math.round(s * 1.4));
        [...'01'].forEach((ch, i) => SHIP_DIGITS[ch].forEach((row, r) => [...row].forEach((bit, col) => {
          if (bit !== '1') return;
          const dx = X(-378) + (i * 4 + col) * dk;
          const dy = Y(-54) + r * dk;
          if (dk > 1) box(bc, dx + 1, dy + 1, dk, dk, '#16246a');
          box(bc, dx, dy, dk, dk, '#f4e8c7');
        })));
        // Engine block: brushed metal bands, heat bloom near the nozzles, lit nozzle rims.
        const engine = [[-404, -20], [-432, -18], [-432, 18], [-404, 20]];
        outline(bc, engine);
        poly(bc, engine, '#566c86');
        poly(bc, [[-404, -20], [-432, -18], [-432, -12], [-404, -13]], '#8fa4b8');
        poly(bc, [[-404, -13], [-432, -12], [-432, -6], [-404, -6.5]], '#6f86a0');
        poly(bc, [[-404, 8], [-432, 8], [-432, 18], [-404, 20]], '#3d4f64');
        poly(bc, [[-404, 15], [-432, 14], [-432, 18], [-404, 20]], '#24344a');
        poly(bc, [[-421, -18.6], [-432, -18], [-432, 18], [-421, 18.6]], 'rgba(150, 92, 128, .3)');
        for (const ey2 of [-10, 9]) {
          poly(bc, [[-426, ey2 - 7], [-434, ey2 - 6], [-434, ey2 + 6], [-426, ey2 + 7]], '#16222f');
          poly(bc, [[-426, ey2 - 7], [-434, ey2 - 6], [-434, ey2 - 6 + u1], [-426, ey2 - 7 + u1]], '#8fa4b8');
        }

        // Front layer: canopy frame as a ring (outer minus glass), so both ends sit exactly on the hull line
        // and no outline pixels poke out at the corners.
        const ringCanopy = ringPoly(CANOPY_OUTER, CANOPY_GLASS);
        outline(fc, CANOPY_OUTER, CANOPY_GLASS);
        poly(fc, ringCanopy, '#3d4f64');
        poly(fc, ringPoly([[-44, -12], [-74, -45], [-150, -53], [-151.5, -51.6], [-75.4, -43.6], [-46.2, -12.6]], []), '#a9bccd');
        poly(fc, ringPoly(CANOPY_GLASS.map(([x, y]) => [x + (x < -120 ? -1.4 : 1.2) * u1 * .8, y - u1 * .9]), CANOPY_GLASS), '#24344a');
        poly(fc, [[-89, -46.4], [-92, -46.7], [-98, -20.6], [-95, -20.3]], '#3d4f64');
        poly(fc, [[-89, -46.4], [-89 - u1, -46.5], [-95 - u1, -20.4], [-95, -20.3]], '#8fa4b8');
        // Hull-painted sill hides the frame outline below the hull line; gold trim runs along it.
        const sillTop = -6 - 21 / 22 * 6;
        paintHull(fc, [[-43, sillTop], [-44, -12], [-196, -30], [-204, -30.06], [-204, -27.4], [-196, -27.4], [-44, -9.5], [-43, sillTop + 2.5]]);
        poly(fc, [[-48, -11.2], [-196, -29], [-196, -29 + u1], [-48, -11.2 + u1]], RANGER.gold);
        box(fc, X(-118), Y(-52.2), 2, 1, '#ffffff');
        box(fc, X(-60), Y(-29), 1, 2, '#ffffff');

        Object.assign(shipCache, { s, back, front, ox, oy });
      }
      // A polygon with one hole as a single even-odd loop (outer, bridge, reversed inner, bridge back).
      function ringPoly(outer, inner) {
        if (!inner.length) return outer;
        return outer.concat([outer[0], inner[0]], inner.slice(1).reverse(), [inner[0]]);
      }
      function drawTitleShip(nx, ny, s, t, thrust = .25) {
        if (shipCache.s !== s) buildShipCache(s);
        nx = Math.round(nx);
        ny = Math.round(ny);
        const P = list => list.map(([x, y]) => [nx + x * s, ny + y * s]);
        const px = v => Math.round(nx + v * s);
        const py = v => Math.round(ny + v * s);
        const burn = 18 + Math.min(2, thrust) * 70;
        for (const ey of [-10, 9]) {
          const flick = Math.sin(t * 41 + ey) * 3 + Math.sin(t * 23) * 2;
          const len = burn + flick;
          fillPoly(P([[-430, ey - 6], [-430 - len, ey], [-430, ey + 6]]), '#4a78f0');
          fillPoly(P([[-430, ey - 4], [-430 - len * .72, ey], [-430, ey + 4]]), '#7ff0e0');
          fillPoly(P([[-430, ey - 2], [-430 - len * .42, ey], [-430, ey + 2]]), '#ffffff');
        }
        const bx = nx - shipCache.ox;
        const by = ny - shipCache.oy;
        g.drawImage(shipCache.back, bx, by);
        for (const ey of [-10, 9]) fillPoly(P([[-430, ey - 4], [-434, ey - 3], [-434, ey + 3], [-430, ey + 4]]), thrust > .5 ? '#ffffff' : '#7ff0e0');
        // Glass: sky-tinted depth, cockpit glow, headrest, pilot, dash, then the glass surface itself.
        const glass = P(CANOPY_GLASS);
        const sky = g.createLinearGradient(0, py(-50), 0, py(-14));
        sky.addColorStop(0, '#24426e');
        sky.addColorStop(.45, '#122440');
        sky.addColorStop(1, '#0a1424');
        g.fillStyle = sky;
        fillPoly(glass, null);
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.imageSmoothingEnabled = true;
        g.globalAlpha = .3;
        g.drawImage(lightSprite('#7ff0e0'), px(-96) - 34 * s, py(-24) - 30 * s, 68 * s, 60 * s);
        g.restore();
        g.imageSmoothingEnabled = false;
        fillPoly(P([[-152, -44], [-143, -45.2], [-141.6, -26], [-152.4, -26]]), '#1a2638');
        fillPoly(P([[-152, -44], [-143, -45.2], [-143, -43.6], [-152, -42.4]]), '#3a4e65');
        rect(px(-149), py(-39), 1, Math.max(2, Math.round(7 * s)), Math.sin(t * 1.6) > -.6 ? '#2f6f74' : '#1f4a52');
        g.save();
        g.beginPath();
        g.rect(px(-192), py(-53), Math.round(146 * s), Math.round(33 * s));
        g.clip();
        drawCockpitPilot(px(-139), py(-40), 2.3 * s);
        g.restore();
        fillPoly(P([[-50, -14.4], [-71, -26], [-87, -24], [-65, -14.4]]), '#16222f');
        for (let i = 0; i < 3; i++) rect(px(-64 - i * 7), py(-19 - i * 1.5), Math.max(2, Math.round(3 * s)), Math.max(1, Math.round(2 * s)),
          Math.sin(t * (2 + i) + i) > -.2 ? (i === 1 ? PAL.warm : RANGER.glow) : '#2f6f74');
        g.save();
        g.globalAlpha = .18;
        fillPoly(glass, '#7fb8ff');
        const streaks = (alpha, bases, width) => {
          g.globalAlpha = alpha;
          fillPoly(glass, '#ffffff', (y, a, b) => {
            for (const base of bases) {
              const x = Math.round(nx - 200 * s + base * s + (ny - y) * .9);
              const from = Math.max(a, x);
              const to = Math.min(b, x + Math.max(1, Math.round(width * s)));
              if (to > from) g.fillRect(from, y, to - from, 1);
            }
          });
        };
        const sweep = (t * 22) % 200;
        streaks(.36, [sweep, sweep - 24], 3);
        streaks(.2, [128, 136], 2);
        g.restore();
        g.drawImage(shipCache.front, bx, by);
        // Lights: nose beacon, pod lamp, port wingtip, tail strobe.
        rect(px(-2) - 2, py(-1), 2, 2, Math.sin(t * 4) > 0 ? '#ff6b6b' : '#5a2028');
        rect(px(-30), py(11), Math.max(2, Math.round(2 * s)), Math.max(2, Math.round(2 * s)), Math.sin(t * 3) > 0 ? PAL.danger : '#8a2f3a');
        rect(px(-374), py(60) - 1, 2, 2, Math.sin(t * 2.4) > -.3 ? '#ff5a5a' : '#6a2028');
        const strobe = (t * 1.1) % 1 < .08;
        rect(px(-390), py(-68) - 1, 2, 2, strobe ? '#ffffff' : '#9aa6bd');
        if (strobe) {
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.imageSmoothingEnabled = true;
          g.globalAlpha = .8;
          g.drawImage(lightSprite('#ffffff'), px(-390) - 9, py(-68) - 10, 20, 20);
          g.restore();
          g.imageSmoothingEnabled = false;
        }
      }
      function screwDot(x, y) {
        rect(x, y, 2, 2, '#4a5570');
        rect(x, y, 1, 1, '#ffffff');
      }
      function drawTitleScene() {
        const W = scene.width;
        const t = visualTime;
        const speed = titleSpeed();
        drawSpace(t, speed);
        const s = clamp(W / 415, .7, 1.3);
        const rest = W * .55;
        let nose = -70 + (rest + 70) * (1 - Math.pow(1 - clamp(menuClock / 2.6, 0, 1), 3));
        if (mode === 'launch') nose = rest + titleT * titleT * 1100;
        // Cleaner fly-in: thrust eases from a bright entry burn down to idle, and the idle bob fades in
        // only as the ship arrives, so it glides in steady and settles instead of wobbling on the way in.
        const arrive = clamp(menuClock / 2.6, 0, 1);
        const thrust = mode === 'launch' ? 1 + titleT * 2.5 : .22 + Math.sin(t * 3) * .05 + (1 - arrive) * .3;
        const bob = Math.sin(t * Math.PI / 2) * 2 * s * smooth01(arrive);
        if ((mode !== 'splash' && mode !== 'paused') || indexOpen) drawTitleShip(nose, Math.round(140 + bob), s, t, thrust);
        const leftBound = rest - 36 * s;
        const room = W - 8 - leftBound;
        // Build 76: on a portrait phone the right-of-logo column jammed the right edge. Centre the whole
        // menu (wordmark + button column) on the screen midline instead, with a wider 72vw column.
        const portraitPhone = cssH > cssW && cssW <= 640;
        const logoScale = mode === 'splash' || portraitPhone ? clamp(Math.floor((W - 24) / 66), 2, 4) : clamp(Math.floor(room / 66), 2, 4);
        const cx = mode === 'splash' || portraitPhone ? Math.round(W / 2) : Math.round(leftBound + room / 2);
        const cy = mode === 'splash' ? 96 : 62;
        // Menu column: dead-centre on portrait phones. On wide screens, Build 77 centres the BUTTONS on
        // the vertical rail's ORIGINAL position (the line stays put; the buttons move to it — the reverse
        // of B76, which moved the line behind the buttons). railX = where the line used to sit (just left
        // of the old column); clamp so the buttons stay clear of the ship's nose (~55% across).
        const menuHalf = Math.min(cssW * (portraitPhone ? .72 : .44), 300) / 2;
        const baseCol = Math.min(cx / W * cssW + cssW * .045, cssW - menuHalf - 24);
        const clearShip = cssW * .55 + menuHalf + 30; // rail sits 14px left of the column; keep both off the nose
        const colPx = portraitPhone ? cssW / 2 : Math.max(baseCol, clearShip);
        const column = `${(colPx / Math.max(1, cssW) * 100).toFixed(2)}%`;
        if (ui.titleMenu.style.getPropertyValue?.('--col') !== column) ui.titleMenu.style.setProperty('--col', column);
        // Build 68: expose the wordmark's bottom edge (CSS px) so the button column can centre in the band
        // below it — equal gap from the logo to the first button and from the last button to the screen edge.
        const logoBottomCss = (cy + 11 * logoScale + 4) / scene.height * cssH;
        const lb = `${logoBottomCss.toFixed(1)}px`;
        if (ui.titleMenu.style.getPropertyValue?.('--logo-bottom') !== lb) ui.titleMenu.style.setProperty('--logo-bottom', lb);
        let k = mode === 'splash' ? clamp(titleT / .8, 0, 1) : clamp((menuClock - 2.5) / .5, 0, 1);
        if (mode === 'launch') k = clamp(1 - titleT / .45, 0, 1);
        if (mode === 'paused' || indexOpen) k = 0;
        if (k > 0) {
          const scale = mode === 'splash' ? logoScale : logoScale + (1 - (1 - Math.pow(1 - k, 3))) * .9;
          const w = Math.round(64 * scale);
          const h = Math.round(22 * scale);
          const float = k >= 1 ? Math.round(Math.sin(t * Math.PI / 2 + .9) * 2) : 0;
          if (mode === 'menu' && k < 1) {
            g.save();
            g.globalCompositeOperation = 'lighter';
            g.globalAlpha = .7 * (1 - k);
            g.imageSmoothingEnabled = true;
            g.drawImage(lightSprite('#a9c0ff'), cx - 90, cy - 50, 180, 100);
            g.restore();
            g.imageSmoothingEnabled = false;
          }
          g.save();
          g.globalAlpha = k;
          g.drawImage(logoCanvas, Math.round(cx - w / 2 + LOGO_SHIFT * scale), Math.round(cy - h / 2 + float), w, h);
          g.restore();
        }
        if (mode === 'splash') {
          label(`BUILD ${BUILD}`, W - 6, scene.height - 6, '#5f6a90', 4, 'right');
          if (titleT < .8) {
            g.save();
            g.globalAlpha = 1 - clamp(titleT / .8, 0, 1);
            rect(0, 0, W, scene.height, '#000000');
            g.restore();
          }
        }
        if (mode === 'launch') {
          g.save();
          g.globalAlpha = clamp((titleT - .55) / .35, 0, 1);
          rect(0, 0, W, scene.height, '#000000');
          g.restore();
        }
      }
      function cue(time, name, fn) {
        if (menuClock >= time && !titleCues.has(name)) {
          titleCues.add(name);
          fn();
        }
      }
      function updateTitle(dt) {
        titleT += dt;
        if (mode === 'menu' || mode === 'settings' || mode === 'exit') menuClock += dt;
        const brake = menuClock > 1.6 && menuClock < 3.2 ? 1 : 0;
        const target = mode === 'launch' ? -5 : brake * 2.5 - 1 + Math.sin(visualTime * 1.2) * .6;
        titlePilot.hairVX += ((target - titlePilot.hairX) * 30 - titlePilot.hairVX * 5) * dt;
        titlePilot.hairX = clamp(titlePilot.hairX + titlePilot.hairVX * dt, -7, 5);
        titlePilot.hairY = Math.sin(visualTime * 1.7) * .5;
        if (mode === 'splash') {
          const show = titleT > .9;
          if (show !== ui.tapStart.classList.contains('show')) {
            ui.tapStartLabel.textContent = isTouchUI() ? 'TAP TO START' : 'PRESS ANY KEY';
            ui.tapStart.classList.toggle('show', show);
          }
        }
        if (mode === 'menu') {
          cue(0, 'fly', () => Sound.sfx('shipFlyIn'));
          cue(2.35, 'brake', () => Sound.sfx('shipBrake'));
          cue(2.5, 'title', () => Sound.sfx('titleChime'));
          cue(3.3, 'buttons', () => {
            ui.titleMenu.classList.add('in');
            Sound.sfx('uiSwish');
          });
          cue(3.46, 'swish2', () => Sound.sfx('uiSwish'));
          cue(3.62, 'swish3', () => Sound.sfx('uiSwish'));
        }
        if (mode === 'launch' && titleT >= .95) startGame(urlParams.has('lab') ? 'stitch' : 'floor');
      }
      function beginTitleIntro() {
        Sound.unlock();
        titleT = 0;
        menuClock = 0;
        titleCues.clear();
        ui.titleMenu.classList.remove('in', 'out', 'show-settings');
        settingsOpen = false;
        setMode('menu');
      }
      function skipTitleIntro() {
        if (menuClock >= 4) return;
        menuClock = 4.05;
        ['fly', 'brake', 'title', 'buttons', 'swish2', 'swish3'].forEach(name => titleCues.add(name));
        ui.titleMenu.classList.add('in');
        syncResumeButton();
      }
      function toMainMenu() {
        if (game?.floor && mode === 'paused') saveRun();
        syncResumeButton();
        titleT = 0;
        // Start the fly-in from fully off-screen (menuClock 0), not midway: the ship enters from the left
        // edge and glides to rest, with the entrance cues playing in order.
        menuClock = 0;
        titleCues.clear();
        settingsOpen = false;
        ui.titleMenu.classList.remove('in', 'out', 'show-settings');
        setMode('menu');
        Sound.sfx('uiBack');
      }
      function startLaunch() {
        if (mode !== 'menu') return;
        Sound.sfx('uiSelect');
        Sound.sfx('shipLaunch');
        titleT = 0;
        settingsOpen = false;
        ui.titleMenu.classList.add('out');
        setMode('launch');
      }
      function syncSettings() {
        ui.setSound.textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
        ui.setMusic.textContent = Sound.musicOn ? 'MUSIC: ON' : 'MUSIC: OFF';
        ui.setFullscreen.textContent = document.fullscreenElement ? 'FULLSCREEN: ON' : 'FULLSCREEN: OFF';
      }
      let settingsOpen = false;
      function syncSliders() {
        for (const [slider, out, value] of [[ui.musicSlider, ui.musicValue, Sound.musicVolume], [ui.sfxSlider, ui.sfxValue, Sound.sfxVolume]]) {
          const v = Math.round(value * 100);
          slider.value = String(v);
          slider.style.setProperty('--fill', `${v}%`);
          out.textContent = String(v);
        }
        ui.fullscreenToggle.setAttribute('aria-pressed', String(!!document.fullscreenElement));
      }
      // ---------- Dev Mode: unlocked from SETTINGS with keypad code 2468, or directly with ?dev=1.
      // The test HUD can set exact benchmark power, choose a gun, and spawn targets by tier.
      const dev = { on: urlParams.get('dev') === '1', life: false, coins: false, code: '' };
      const devUi = { keypad: document.getElementById('devKeypad'), code: document.getElementById('devCode'), hud: document.getElementById('devHud'),
        button: document.getElementById('devButton'), state: document.getElementById('devState'), life: document.getElementById('devLife'),
        coins: document.getElementById('devCoins'), power: document.getElementById('devPower'), guns: document.getElementById('devGuns') };
      devUi.button.setAttribute('aria-pressed', String(dev.on));
      function devKey(k) {
        if (k === 'X') { devUi.keypad.hidden = true; dev.code = ''; return; }
        if (k === 'C') dev.code = '';
        else if (dev.code.length < 4) dev.code += k;
        devUi.code.textContent = Array.from({ length: 4 }, (_, i) => (i < dev.code.length ? '*' : '-')).join(' ');
        devUi.code.classList.remove('bad');
        if (dev.code.length === 4) {
          if (dev.code === '2468') {
            dev.on = true;
            devUi.keypad.hidden = true;
            devUi.button.setAttribute('aria-pressed', 'true');
            Sound.sfx('jackpot');
          } else {
            dev.code = '';
            devUi.code.classList.add('bad');
            Sound.sfx('uiBack');
            setTimeout(() => { if (!dev.code) devUi.code.textContent = '- - - -'; devUi.code.classList.remove('bad'); }, 350);
          }
        }
      }
      devUi.keypad.querySelectorAll('button').forEach(b => b.addEventListener('click', () => devKey(b.dataset.k)));
      document.getElementById('pauseDevButton').addEventListener('click', () => {
        if (dev.on) { dev.on = false; devUi.button.setAttribute('aria-pressed', 'false'); syncDevHud(); Sound.sfx('uiBack'); return; }
        dev.code = '';
        devUi.code.textContent = '- - - -';
        devUi.keypad.hidden = false;
        Sound.sfx('uiSelect');
      });
      devUi.button.addEventListener('click', () => {
        if (dev.on) { dev.on = false; devUi.button.setAttribute('aria-pressed', 'false'); Sound.sfx('uiBack'); return; }
        dev.code = '';
        devUi.code.textContent = '- - - -';
        devUi.keypad.hidden = false;
        Sound.sfx('uiSelect');
      });
      devUi.life.addEventListener('click', () => { dev.life = !dev.life; devUi.life.setAttribute('aria-pressed', String(dev.life)); });
      document.getElementById('devOneHit').addEventListener('click', e => { dev.oneHit = !dev.oneHit; e.currentTarget.setAttribute('aria-pressed', String(dev.oneHit)); });
      document.getElementById('devHeat').addEventListener('click', e => { dev.noHeat = !dev.noHeat; e.currentTarget.setAttribute('aria-pressed', String(dev.noHeat)); if (dev.noHeat && game?.floor) { game.player.heat = 0; game.player.overheated = false; syncHud(); } });
      // Test room: a lit, cleared, door-open floor. Targets spawn close enough to test short-range guns.
      function startTestRoom() {
        if (!dev.on) return;
        newRun();
        run.credits = 999;
        game = makeGame('floor');
        const f = game.floor;
        f.intro = null;
        f.rooms.forEach(room => { Object.assign(room, { cleared: true, lit: 1, litT: 1 }); room.gate.open = true; room.gate.openT = 1; });
        game.enemies.length = 0;
        game.testRoom = true;
        game.player.x = 300;
        if (Number.isFinite(devPower)) game.player.power = clamp(Math.round(devPower), 1, POWER_MAX);
        camera = clamp(game.player.x - scene.width * .4, 0, Math.max(0, game.worldWidth - scene.width));
        accumulator = 0;
        syncHud();
        setMode('playing');
        popHead('TEST ROOM', '#ffd36c');
      }
      document.getElementById('devRoom').addEventListener('click', startTestRoom);
      const devSpawns = document.getElementById('devSpawns');
      const DEV_TIER_NAMES = { 1: 'BASIC', 2: 'MODERATE', 3: 'HARD', 4: 'SPECIALS', 5: 'BOSSES' };
      const devTierMarkup = [1, 2, 3, 4, 5].map(tier => {
        const entries = Object.entries(SPECIES).filter(([, sp]) => sp.tier === tier && !sp.testOnly && !sp.retired);
        if (!entries.length) return '';
        const buttons = entries.map(([key, sp]) => {
          const color = sp.kind === 'boss' ? '#ffd36c' : tier === 4 ? '#ffcf7a' : tier === 3 ? '#ff8ad6' : tier === 2 ? '#b698de' : '#a9c0ff';
          return `<button type="button" data-species="${key}" title="Tier ${tier} ${DEV_TIER_NAMES[tier]}" style="--gun:${color}">${sp.name}</button>`;
        }).join('');
        return `<span class="dev-tier-label">T${tier} ${DEV_TIER_NAMES[tier]}</span>${buttons}`;
      }).join('');
      const provisionalButtons = Object.entries(SPECIES).filter(([, sp]) => sp.testOnly).map(([key, sp]) =>
        `<button type="button" data-species="${key}" title="Provisional concept · dev test only · excluded from normal rooms" style="--gun:#c4a0ff">${sp.name} · DEV</button>`).join('');
      devSpawns.innerHTML = devTierMarkup + (provisionalButtons ? `<span class="dev-tier-label">PROVISIONAL · DEV ONLY</span>${provisionalButtons}` : '');
      devSpawns.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
        if (!game?.floor || mode !== 'playing') return;
        const p = game.player;
        const sp = SPECIES[b.dataset.species];
        const roomStart = game.floor.active * ROOM_W;
        const minX = roomStart + 60;
        const maxX = GATE_XS[game.floor.active] - 60;
        const side = Math.sign(p.face) || 1;
        const centerX = p.x + p.w / 2;
        const startDistance = sp.kind === 'boss' ? 82 : 50;
        const maxDistance = side > 0 ? maxX - centerX : centerX - minX;
        let x = clamp(centerX + side * Math.min(startDistance, maxDistance), minX, maxX);
        const nearby = game.enemies.filter(e => e.alive && e.room === game.floor.active);
        for (let distance = startDistance; distance <= maxDistance; distance += 4) {
          const candidate = centerX + side * distance;
          const clear = nearby.every(other => {
            const otherWidth = SPECIES[other.species]?.w || (other.kind === 'boss' ? 56 : 34);
            return Math.abs(candidate - other.x) >= (sp.w + otherWidth) / 2 + 6;
          });
          if (clear) { x = candidate; break; }
        }
        const feetY = sp.air ? clamp(p.y + 12, 42, 150) : sp.ceiling ? CEIL_Y : FLOOR;
        const e = spawnSpecies(b.dataset.species, x, feetY, game.floor.active, .6);
        e.dir = -side;
        e.maxHp = e.hp;
        burst(x, FLOOR - 20, '#ffd36c', 10, 60);
      }));
      document.getElementById('devClear').addEventListener('click', () => {
        if (!game?.floor) return;
        game.enemies.forEach(e => { e.alive = false; });
        game.floor.corpses.length = 0;
        game.floor.puddles.length = 0;
        game.floor.beams.length = 0;
        game.bullets.length = 0;
        syncHud();
      });
      document.getElementById('devKillAll').addEventListener('click', () => { if (game?.floor) game.enemies.filter(e => e.alive && e.room === game.floor.active).forEach(e => damageEnemy(e, 1e9, e.x, e.y + 10, { gun: game.player.weapon })); });
      devUi.hud.querySelectorAll('.dev-slots button').forEach(b => b.addEventListener('click', () => { if (game?.floor && mode === 'playing') spawnReward(b.dataset.tier, game.player.x + 90); }));
      // Deck look: swaps the environment remap, the interface palette and the music key in place.
      devUi.hud.querySelectorAll('.dev-decks button').forEach(b => b.addEventListener('click', () => {
        if (!game?.floor) return;
        deckTheme = b.dataset.deck;
        run.deck = Math.max(0, DECKS.findIndex(d => d.key === deckTheme));
        document.body.dataset.deck = deckTheme;
        colorCache.clear();
        syncHud();
        popHead(`${deckTheme.toUpperCase()} DECK LOOK`, '#ffd36c');
      }));
      devUi.coins.addEventListener('click', () => { dev.coins = !dev.coins; devUi.coins.setAttribute('aria-pressed', String(dev.coins)); if (dev.coins && run) { run.credits = 999; syncHud(); } });
      devUi.power.addEventListener('click', () => { if (game?.floor) { game.player.power = Math.min(POWER_MAX, game.player.power + 5); syncHud(); } });
      document.getElementById('devPowerDown').addEventListener('click', () => { if (game?.floor) { game.player.power = Math.max(1, game.player.power - 5); syncHud(); } });
      const setDevPower = value => {
        if (!game?.floor) return;
        game.player.power = value;
        if (game.testRoom) {
          game.player.heat = 0;
          game.player.overheated = false;
          game.player.overheatTime = 0;
          game.player.fireCd = 0;
          game.player.charge = 0;
        }
        syncHud();
      };
      document.getElementById('devPowerOne').addEventListener('click', () => setDevPower(1));
      document.getElementById('devPowerMax').addEventListener('click', () => setDevPower(15));
      document.getElementById('devToggle').addEventListener('click', () => {
        const collapsed = devUi.hud.dataset.collapsed !== 'true';
        devUi.hud.dataset.collapsed = String(collapsed);
        document.getElementById('devToggle').setAttribute('aria-expanded', String(!collapsed));
      });
      devUi.guns.innerHTML = Object.keys(WEAPONS).map(k => `<button type="button" data-gun="${k}" style="--gun:${WEAPONS[k].color}">${WEAPONS[k].short}</button>`).join('');
      devUi.guns.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
        if (!game?.floor) return;
        const p = game.player;
        p.weapon = b.dataset.gun;
        p.charge = 0;
        p.arcOn = false;
        p.arc = null;
        if (game.testRoom) { p.heat = 0; p.overheated = false; p.overheatTime = 0; p.fireCd = 0; }
        syncHud();
        devUi.guns.querySelectorAll('button').forEach(o => o.classList.toggle('on', o === b));
      }));
      function syncDevHud() {
        devUi.hud.hidden = !(dev.on && mode === 'playing' && game?.floor);
        if (!devUi.hud.hidden && dev.coins && run.credits < 999) { run.credits = 999; syncHud(); }
      }
      function openSettings() {
        if (mode !== 'menu' || settingsOpen || menuClock < 4) return;
        settingsOpen = true;
        Sound.sfx('uiSelect');
        Sound.sfx('uiSwish');
        syncSliders();
        ui.titleMenu.classList.add('show-settings');
        if (document.body.classList.contains('kbd')) setTimeout(() => ui.musicSlider.focus(), 260);
        else document.activeElement?.blur?.();
      }
      function closeSettings() {
        if (!settingsOpen) return;
        settingsOpen = false;
        Sound.sfx('uiBack');
        Sound.sfx('uiSwish');
        ui.titleMenu.classList.remove('show-settings');
        if (document.body.classList.contains('kbd')) setTimeout(() => ui.titleSettings.focus(), 220);
        else document.activeElement?.blur?.();
      }
      function exitGame() {
        if (mode !== 'menu') return;
        Sound.sfx('uiBack');
        compactAllowed = true;
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        try { window.close(); } catch (_) { /* Browsers only close windows opened by script. */ }
        setTimeout(() => { if (mode === 'menu') setMode('exit'); }, 250);
      }
      function devKeypadKey(code) {
        if (devUi.keypad.hidden) return false;
        if (/^(Digit|Numpad)[0-9]$/.test(code)) devKey(code.slice(-1));
        else if (code === 'Escape') devKey('X');
        else if (code === 'Backspace') devKey('C');
        return true;
      }
      function titleKey(code) {
        if (/^Arrow|^Key[WASD]$|^Tab$/.test(code)) document.body.classList.add('kbd');
        if (mode === 'splash') {
          beginTitleIntro();
          return;
        }
        if (mode === 'menu') {
          if (menuClock < 4) {
            skipTitleIntro();
            return;
          }
          if (settingsOpen) {
            const rows = [ui.musicSlider, ui.sfxSlider, ui.fullscreenToggle, ui.settingsDone];
            const at = rows.indexOf(document.activeElement);
            if (code === 'Escape') closeSettings();
            else if (code === 'ArrowUp' || code === 'KeyW' || code === 'ArrowDown' || code === 'KeyS') {
              const dir = code === 'ArrowUp' || code === 'KeyW' ? -1 : 1;
              rows[at < 0 ? 0 : (at + dir + rows.length) % rows.length].focus();
              Sound.sfx('uiHover');
            } else if ((code === 'ArrowLeft' || code === 'ArrowRight' || code === 'KeyA' || code === 'KeyD') && (at === 0 || at === 1)) {
              const slider = rows[at];
              slider.value = String(clamp(Number(slider.value) + (code === 'ArrowLeft' || code === 'KeyA' ? -5 : 5), 0, 100));
              slider.dispatchEvent(new Event('input'));
            } else if (code === 'Enter' || code === 'Space') (at < 0 ? ui.settingsDone : rows[at]).click();
            return;
          }
          const buttons = [ui.titleStart, ui.titleSettings, ui.titleExit];
          const index = buttons.indexOf(document.activeElement);
          if (code === 'ArrowUp' || code === 'KeyW' || code === 'ArrowDown' || code === 'KeyS') {
            const dir = code === 'ArrowUp' || code === 'KeyW' ? -1 : 1;
            buttons[index < 0 ? 0 : (index + dir + buttons.length) % buttons.length].focus();
            Sound.sfx('uiHover');
          } else if (code === 'Enter' || code === 'Space') (index < 0 ? ui.titleStart : buttons[index]).click();
          return;
        }
        if (mode === 'exit' && code === 'Escape') {
          Sound.sfx('uiBack');
          setMode('menu');
        }
      }

      // ---------- Lighting: additive light sprites, an ambient dim on the set, and a vignette. Cheap on phones.
      const lightSprites = new Map();
      const lights = [];
      let vignette = null;
      function hexA(hex, a) {
        const n = parseInt(hex.slice(1, 7), 16);
        return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
      }
      function lightSprite(color) {
        if (corruptMap && corruptMap[color]) color = corruptMap[color];
        let sprite = lightSprites.get(color);
        if (sprite) return sprite;
        sprite = document.createElement('canvas');
        sprite.width = 64;
        sprite.height = 64;
        const lg = sprite.getContext('2d');
        const grad = lg.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, hexA(color, 1));
        grad.addColorStop(.35, hexA(color, .42));
        grad.addColorStop(1, hexA(color, 0));
        lg.fillStyle = grad;
        lg.fillRect(0, 0, 64, 64);
        lightSprites.set(color, sprite);
        return sprite;
      }
      function addLight(x, y, r, color, a) {
        if (a > .01) lights.push(x, y, r, color, a);
      }
      function buildVignette() {
        vignette = document.createElement('canvas');
        vignette.width = scene.width;
        vignette.height = scene.height;
        const vg = vignette.getContext('2d');
        const cx = scene.width / 2;
        const cy = scene.height * .56;
        const grad = vg.createRadialGradient(cx, cy, scene.height * .42, cx, cy, scene.width * .66);
        grad.addColorStop(0, 'rgba(2, 4, 10, 0)');
        grad.addColorStop(1, 'rgba(2, 4, 10, .42)');
        vg.fillStyle = grad;
        vg.fillRect(0, 0, scene.width, scene.height);
      }
      function roomUnderThreat() {
        return !!game.floor && !game.floor.rooms[game.floor.active].cleared;
      }
      function dimSet() {
        g.save();
        g.globalAlpha = .13;
        rect(0, 0, scene.width, scene.height, roomUnderThreat() ? '#13060b' : T('#03060d'));
        g.restore();
      }
      function collectLights(cam) {
        lights.length = 0;
        const W = scene.width;
        const t = visualTime;
        const vis = (wx, pad = 60) => wx > cam - pad && wx < cam + W + pad;
        for (let wx = Math.floor((cam - WALL_BAY / 2) / WALL_BAY) * WALL_BAY + WALL_BAY / 2; wx < cam + W + WALL_BAY; wx += WALL_BAY) {
          const index = Math.round((wx - WALL_BAY / 2) / WALL_BAY);
          const faulty = index % 4 === 2;
          const flicker = !faulty ? 1 : .88 + .12 * (.5 + .5 * Math.sin(t * 4.2 + index * 1.8));
          const on = fixtureLight(wx) * flicker;
          if (on <= 0) continue;
          addLight(wx, 38, 64, T('#bfe3ee'), .28 * on);
          addLight(wx, 33, 18, T('#e6f6fa'), .45 * on);
          addLight(wx, FLOOR - 2, 42, T('#bfe3ee'), .12 * on);
        }
        if (game.floor) {
          const L = game.layout || SHIP_LAYOUT;
          for (const [kind, wx, y, room] of L.wall) {
            if (!vis(wx) || darknessAt(wx) > .5) continue;
            if (kind === 'monitor') addLight(wx + 14, y + 8, 22, T(DC.glow), .22);
            else if (kind === 'terminal') addLight(wx + 8, y + 6, 14, T(DC.glow), .16);
            else if (kind === 'controlPanel') addLight(wx + 11, y + 8, 14, T(DC.glow), .1);
            else if (kind === 'holo') addLight(wx + 8, y + 9, 24, T(DC.glow), Math.sin(t * 13 + wx) > .85 ? .07 : .2);
            else if (kind === 'beacon' && !game.floor.rooms[room].cleared) addLight(wx + 5, y + 6, 38, '#ffb35a', .05 + .5 * (Math.sin(t * 7 + wx) + 1) / 2);
            else if (kind === 'junctionBox' && (t * 1.3 + wx * .07) % 4 < .22) addLight(wx + 16, y + 13, 16, '#ffe2a0', .55);
          }
          for (const [kind, wx] of L.floor) {
            if (!vis(wx) || darknessAt(wx) > .5) continue;
            if (kind === 'console') addLight(wx + 11, FLOOR - 21, 16, T(DC.glow), .15);
            else if (kind === 'canister') addLight(wx + 6, FLOOR - 12, 11, T(DC.glow), .14);
            else if (kind === 'serverRack') addLight(wx + 12, FLOOR - 24, 12, T(DC.glow), .08);
          }
          for (const [wx, ww] of L.windows) if (vis(wx, ww) && darknessAt(wx + ww / 2) < .5) addLight(wx + ww / 2, 100, ww * .55, '#9fc4dd', .06);
          if (game.floor.rooms[FLOOR_ROOMS - 1].cleared) addLight(EXIT_X, FLOOR - 26, 38, T(DC.glow), .2 + .3 * game.floor.exitOpen);
          const spawnOpen = airlockOpen('spawn');
          if (spawnOpen > 0) addLight(SPAWN_X, FLOOR - 26, 44, '#cfe8f2', .4 * spawnOpen);
          for (const room of game.floor.rooms) if (vis(room.gate.x)) addLight(room.gate.x + 10, 25, 14, room.gate.open ? T(DC.glow) : room.cleared ? PAL.warm : PAL.danger, .3);
          for (const drop of game.floor.drops) addLight(drop.x, drop.y, drop.kind === 'mini' ? 22 : 15, drop.kind === 'coin' || drop.kind === 'mini' ? '#ffd36c' : drop.kind === 'hp' ? PAL.life : PAL.danger, .22 + .1 * Math.sin(t * 5 + drop.x));
          const slot = game.floor.slot;
          if (slot && vis(slot.x)) addLight(slot.x, slot.case ? FLOOR - 14 : FLOOR - 40, slot.case ? 34 : 46, slot.golden ? '#ffd36c' : slot.case ? casePalette(slot.tier).glow : T(DC.glow), .35);
          for (const c of game.floor.cases) if (c !== slot && c.state !== 'leave' && vis(c.x)) addLight(c.x, c.y + 6, 30, casePalette(c.tier).glow, .25);
          for (const d of game.floor.drones) if (vis(d.x)) addLight(d.x, d.y, 34, '#7ff0e0', .3);
          const hero = game.player;
          if (hero.arcOn && hero.arc) addLight(hero.arc.ox, hero.arc.oy, 40, '#4aa8ff', .5);
          if (hero.weapon === 'heat' && hero.charge > 0) addLight(hero.x + hero.w / 2 + hero.face * 10, hero.y + 8, 26 + hero.charge * 20, '#ff9a3c', .3 + hero.charge * .4);
          for (const bm of game.floor.beams) for (let d = 0; d <= 1; d += .25) addLight(bm.x0 + (bm.x1 - bm.x0) * d, bm.y0 + (bm.y1 - bm.y0) * d, 30, '#ff8a2a', .35 * (1 - bm.t / bm.dur));
          for (const o of game.floor.orbs) addLight(o.x, o.y, 30, slotItem(o.gun).color, .5);
        }
        for (const e of game.enemies) {
          if (!e.alive || !vis(e.x)) continue;
          const winding = !!e.intent;
          const slimy = e.kind === 'slime' || e.kind === 'ceiling' || (e.species && SPECIES[e.species].infected);
          const col = !MOBS_CLASSIC && e.species ? eldOf(e).glow : (slimy ? '#a86aff' : PAL.danger);
          addLight(e.x, e.y + (e.kind === 'walker' ? 9 : 6), winding ? 18 : 10, col, winding ? .45 : .18);
        }
        if (game.floor) {
          for (const q of game.floor.puddles) if (vis(q.x)) addLight(q.x, FLOOR - 2, q.w * .9, '#5fe36b', .18 + .1 * Math.sin(t * 9 + q.x));
          for (const b of game.bullets) {
            if (!vis(b.x)) continue;
            if (b.kind === 'acid') addLight(b.x + 2, b.y + 2, 10, '#5fe36b', .3);
            else if (b.kind === 'plasma') addLight(b.x + 3, b.y + 3, 22, '#b07cff', .45);
            else if (b.kind === 'star') addLight(b.x + 2, b.y + 2, 16, '#ffffff', .4);
            else if (b.kind === 'void') addLight(b.x + 4, b.y + 4, b.phase === 'pull' ? 40 : 18, '#d8d8ff', .3);
            else if (b.tar) addLight(b.x + 3, b.y + 3, 10, '#a86aff', .3);
          }
        }
        const p = game.player;
        addLight(p.x + p.w / 2, p.y + 12, 34, '#d8e8f5', .14);
        if (p.muzzle > 0) addLight(p.x + p.w / 2 + p.face * 4 + p.aimX * 12, p.y + 8 + p.aimY * 12, 34, '#ff8a6a', .55 * Math.min(1, p.muzzle / .09));
        if (p.launchTime > 0) addLight(p.x + p.w / 2, p.y + 13, 32, PAL.pulse, .35 * p.launchTime / .62);
        for (const b of game.bullets) {
          if (!vis(b.x)) continue;
          if (b.kind === 'red') addLight(b.x + b.w / 2, b.y + b.h / 2, b.visualTier >= 3 ? 22 : 16, PAL.danger, .36);
          else if (b.kind === 'enemy') addLight(b.x + b.w / 2, b.y + b.h / 2, b.eld && !MOBS_CLASSIC ? 16 : 18, b.eld && !MOBS_CLASSIC ? (b.glow || '#ff9a4d') : '#ff9a4d', .42);
        }
        for (const q of game.particles) if (q.type === 'flash' && vis(q.x)) addLight(q.x, q.y, 22, q.color, .55 * q.life / q.maxLife);
      }
      function drawLights(cam) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.imageSmoothingEnabled = true;
        for (let i = 0; i < lights.length; i += 5) {
          const r = lights[i + 2];
          g.globalAlpha = Math.min(1, lights[i + 4]);
          g.drawImage(lightSprite(lights[i + 3]), Math.round(lights[i] - cam - r), Math.round(lights[i + 1] - r), r * 2, r * 2);
        }
        g.restore();
        g.imageSmoothingEnabled = false;
        if (!vignette || vignette.width !== scene.width) buildVignette();
        g.drawImage(vignette, 0, 0);
      }

      function drawWindow(wx, y, w, h, cam, room) {
        const x = Math.round(wx - cam);
        if (x + w < -10 || x > scene.width + 10) return;
        rect(x - 7, y - 7, w + 14, h + 14, T('#0b1426'));
        rect(x - 5, y - 5, w + 10, h + 10, T('#64748a'));
        rect(x - 3, y - 3, w + 6, h + 6, T('#16253a'));
        g.save();
        g.beginPath();
        g.rect(x, y, w, h);
        g.clip();
        const skies = [
          ['#081329', '#1b344f', '#435f70'],
          ['#0b1730', '#283b57', '#536477'],
          ['#071d29', '#1a424b', '#356761']
        ];
        const sky = g.createLinearGradient(0, y, 0, y + h);
        sky.addColorStop(0, lookColor(skies[room][0]));
        sky.addColorStop(.6, lookColor(skies[room][1]));
        sky.addColorStop(1, lookColor(skies[room][2]));
        g.fillStyle = sky;
        g.fillRect(x, y, w, h);
        const farShift = Math.floor(cam * .1);
        for (let i = 0; i < 31; i++) {
          const sx = (i * 67 + room * 23 + farShift) % w;
          const sy = 6 + (i * 37 + room * 11) % (h - 12);
          rect(x + sx, y + sy, i % 7 === 0 ? 2 : 1, 1,
            i % 5 === 0 && Math.sin(visualTime * 2 + i * 8) > 0 ? PAL.cream : '#839eb2');
        }
        if (room === 0) {
          pixelCircle(x + w * .67, y + h * .71, 39, '#314d68');
          pixelCircle(x + w * .64, y + h * .68, 35, '#829bb0');
          pixelCircle(x + w * .61, y + h * .64, 29, '#b3b9be');
          pixelCircle(x + w * .59, y + h * .61, 22, '#d3c9bd');
          rect(x + w * .51, y + h * .5, 10, 2, '#e5d7ca');
          rect(x + w * .71, y + h * .62, 9, 2, '#71899e');
          rect(x + w * .62, y + h * .77, 5, 3, '#8590a6');
          const dock = Math.floor(cam * .17) % 48;
          for (let i = -1; i < 6; i++) {
            const dx = x + i * 48 + dock;
            rect(dx, y + h - 28, 3, 30, '#182f42');
            rect(dx + 3, y + h - 20, 27, 3, '#28485a');
            rect(dx + 24, y + h - 17, 3, 8, '#172a3a');
            rect(dx + 15, y + h - 17, 3, 2, PAL.pulse);
          }
          rect(x + 5, y + h - 12, w - 10, 4, '#192e3f');
          rect(x + 9, y + h - 15, w - 18, 2, '#5b7886');
        } else if (room === 1) {
          const ringX = x + w * .67 + Math.floor(cam * .06) % 14;
          pixelCircle(ringX, y + h * .56, 43, '#395670');
          pixelCircle(ringX, y + h * .56, 37, '#19334d');
          pixelCircle(ringX, y + h * .56, 32, '#293f58');
          pixelCircle(ringX, y + h * .56, 27, '#17334a');
          rect(ringX - 2, y + 5, 4, h - 10, '#526d80');
          rect(ringX - 1, y + 5, 2, h - 10, '#8ba0aa');
          const structureShift = Math.floor(cam * .19) % 34;
          for (let i = -1; i < 7; i++) {
            const bx = x + i * 34 + structureShift;
            const top = y + h - 25 - (i * 7 + 49) % 18;
            rect(bx, top, 22, h, '#1c354a');
            rect(bx + 2, top, 18, 2, '#597084');
            rect(bx + 4, top + 8, 2, 4, '#42637a');
            rect(bx + 13, top + 13, 3, 2, i % 3 ? '#79b9b2' : PAL.warm);
            rect(bx + 8, top - 6, 2, 6, '#4d667a');
            rect(bx + 7, top - 7, 4, 1, '#9bb2b5');
          }
          rect(x, y + h - 13, w, 13, '#132a3e');
          rect(x + 6, y + h - 16, w - 12, 3, '#567285');
          for (let i = 8; i < w - 5; i += 26) rect(x + i, y + h - 11, 8, 1, PAL.warm);
        } else {
          const coreX = x + w * .55;
          const coreY = y + h * .55;
          g.globalAlpha = .22;
          pixelCircle(coreX, coreY, 54, PAL.pulse);
          g.globalAlpha = 1;
          for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4;
            pixelLine(coreX + Math.cos(a) * 33, coreY + Math.sin(a) * 33,
              coreX + Math.cos(a) * 49, coreY + Math.sin(a) * 49, '#4d7f7d', 2);
          }
          pixelCircle(coreX, coreY, 42, '#284d57');
          pixelCircle(coreX, coreY, 37, '#6ca99e');
          pixelCircle(coreX, coreY, 32, '#193d4c');
          pixelCircle(coreX, coreY, 25, '#4b9b91');
          pixelCircle(coreX, coreY, 19, '#123640');
          rect(coreX - 3, coreY - 23, 6, 46, PAL.pulse);
          rect(coreX - 1, coreY - 27, 2, 54, '#d4ffdf');
          rect(coreX - 16, coreY - 2, 32, 4, Math.sin(visualTime * 4) > 0 ? '#a4e9cc' : '#69b9a6');
          for (let i = 0; i < 6; i++) {
            const dx = x + i * 32 + Math.floor(cam * .1) % 14;
            rect(dx, y + h - 28, 8, 30, '#193940');
            rect(dx + 2, y + h - 23, 4, 15, '#4a807b');
            rect(dx + 3, y + h - 21, 2, 11, '#75cbb1');
          }
          rect(x + 4, y + h - 9, w - 8, 9, '#153339');
        }
        rect(x + 8, y + 9, Math.min(27, w / 4), 1, '#6e91a1');
        rect(x + 8, y + 10, 1, 14, '#486e82');
        rect(x + w - 25, y + 6, 17, 1, '#4a7182');
        g.restore();
        rect(x - 5, y - 5, w + 10, 3, T('#aab3b7'));
        rect(x - 4, y - 4, w + 8, 1, T('#e0d6c8'));
        rect(x - 5, y + h + 1, w + 10, 4, T('#748194'));
        rect(x - 5, y + h + 4, w + 10, 2, T('#303d56'));
        rect(x - 5, y - 2, 4, h + 4, T('#8896a3'));
        rect(x + w + 1, y - 2, 4, h + 4, T('#3c4e65'));
      }

      function drawBackground(cam) {
        const W = scene.width;
        const bayStart = Math.floor(cam / WALL_BAY) * WALL_BAY;
        const lampStart = Math.floor((cam - WALL_BAY / 2) / WALL_BAY) * WALL_BAY + WALL_BAY / 2;
        rect(0, 0, W, scene.height, PAL.void);
        const wash = g.createLinearGradient(0, 34, 0, FLOOR);
        wash.addColorStop(0, lookColor(T('#25394e')));
        wash.addColorStop(.5, lookColor(T('#1e3145')));
        wash.addColorStop(1, lookColor(T('#17273b')));
        g.fillStyle = wash;
        g.fillRect(0, 34, W, FLOOR - 34);

        // Back wall: large calm modules with recessed seams and one quiet accent each.
        for (let wx = Math.floor(cam / WALL_MODULE) * WALL_MODULE; wx < cam + W + WALL_MODULE; wx += WALL_MODULE) {
          const sx = Math.round(wx - cam);
          const index = Math.round(wx / WALL_MODULE);
          rect(sx, 34, 2, 132, T('#132234'));
          rect(sx + 2, 34, 1, 132, T('#2c4459'));
          rect(sx + 3, 100, WALL_MODULE - 3, 1, T('#142336'));
          rect(sx + 3, 101, WALL_MODULE - 3, 1, T('#2b4157'));
          rect(sx + 12, 44, WALL_MODULE - 24, 1, T('#2d465c'));
          rect(sx + 12, 92, WALL_MODULE - 24, 1, T('#172a3d'));
          for (let wy = 37; wy < 164; wy += 3) {
            rect(sx + 3, wy, 1, 1, T('#36506a'));
            rect(sx + 4, wy + 1, 1, 1, T('#182a3e'));
          }
          for (const [qx, qy] of [[14, 47], [WALL_MODULE - 16, 47], [14, 88], [WALL_MODULE - 16, 88], [14, 105], [WALL_MODULE - 16, 105], [14, 160], [WALL_MODULE - 16, 160]])
            screw(sx + qx, qy);
        }

        // Lower wall band sits below the first platform tier so ledges never merge with it.
        rect(0, 166, W, FLOOR - 166, T('#121f31'));
        rect(0, 166, W, 1, T('#3d546b'));
        rect(0, 167, W, 1, T('#0b1524'));
        for (let wx = Math.floor(cam / WALL_MODULE) * WALL_MODULE; wx < cam + W + WALL_MODULE; wx += WALL_MODULE) {
          const sx = Math.round(wx - cam);
          rect(sx, 168, 1, FLOOR - 168, T('#0b1524'));
          rect(sx + 1, 168, 1, FLOOR - 168, T('#1d2c40'));
        }

        const windows = game.floor ? (game.layout || SHIP_LAYOUT).windows.map(([x, w]) => ({ x, y: 46, w, h: 112, room: (Math.floor(x / ROOM_W) + run.deck) % 3 })) : [
          { x: 310, y: 51, w: 174, h: 100, room: 0 },
          { x: 1045, y: 52, w: 153, h: 88, room: 1 },
          { x: 1877, y: 44, w: 191, h: 116, room: 2 }
        ];
        for (const view of windows) {
          drawWindow(view.x, view.y, view.w, view.h, cam, view.room);
          const sx = view.x - cam;
          if (sx < -view.w - 30 || sx > W + 30) continue;
          g.save();
          g.globalAlpha = .05;
          rect(sx - 10, view.y + view.h + 8, view.w + 20, 6, T('#8eb8c4'));
          g.restore();
        }

        drawShipDecor(cam, 'wall');

        // Structural columns frame each bay.
        for (let wx = bayStart; wx < cam + W + WALL_BAY; wx += WALL_BAY) {
          const sx = Math.round(wx - cam);
          if (sx < -16 || sx > W + 16) continue;
          rect(sx - 10, 34, 20, FLOOR - 34, T('#24384d'));
          rect(sx - 10, 34, 2, FLOOR - 34, T('#45607a'));
          rect(sx + 8, 34, 2, FLOOR - 34, T('#0f1c2d'));
          rect(sx - 3, 46, 6, 100, T('#172839'));
          rect(sx - 1, 52, 2, 88, T('#2b5866'));
          for (let ry = 40; ry < FLOOR - 30; ry += 14) {
            screw(sx - 8, ry);
            screw(sx + 5, ry + 7);
          }
          rect(sx - 12, FLOOR - 26, 24, 26, T('#2a3d53'));
          rect(sx - 12, FLOOR - 26, 24, 1, T('#5b7690'));
          rect(sx - 12, FLOOR - 25, 24, 1, T('#0d1828'));
        }

        drawShipDecor(cam, 'floor');
        drawShipDecor(cam, 'cables');

        // Soft light falling from the ceiling fixtures.
        for (let wx = lampStart; wx < cam + W + WALL_BAY; wx += WALL_BAY) {
          const sx = Math.round(wx - cam);
          if (sx < -90 || sx > W + 90) continue;
          g.save();
          g.globalAlpha = .045;
          for (let i = 0; i < 6; i++) rect(sx - 12 - i * 7, 36 + i * 22, 24 + i * 14, 22, T('#bfe3ee'));
          for (let i = 0; i < 6; i++) {
            const k = (visualTime * .045 + i * .17 + wx * .0031) % 1;
            const my = 40 + k * 126;
            g.globalAlpha = .3 * Math.sin(k * Math.PI);
            rect(sx + Math.sin(visualTime * .7 + i * 2.3 + wx) * (8 + k * 34), my, 1, 1, T('#e6f6fa'));
          }
          g.restore();
        }

        const signs = game.floor
          ? Array.from({ length: FLOOR_ROOMS }, (_, i) => ({ x: i * ROOM_W + (i ? 70 : 88), text: deckLabel(run.deck, run.floor, i), color: T(PAL.pulse) }))
          : game.circuit ? [{ x: 86, text: 'STITCH BAY TEST', color: T(PAL.pulse) }] : [
          { x: 88, text: 'HANGAR 01', color: T(PAL.pulse) },
          { x: 859, text: 'CONCOURSE 02', color: PAL.warm },
          { x: 1744, text: 'REACTOR 03', color: T(PAL.pulse) }
        ];
        for (const sign of signs) {
          const x = sign.x - cam;
          if (x < -128 || x > scene.width + 12) continue;
          rect(x - 2, 72, 124, 22, T('#0b172a'));
          rect(x, 74, 120, 18, T('#344258'));
          rect(x + 2, 76, 116, 14, T('#152238'));
          rect(x, 74, 120, 2, sign.color);
          rect(x + 5, 88, 109, 1, T('#53657e'));
          rect(x + 108, 79, 5, 2, Math.sin(visualTime * 2.5 + sign.x) > -.6 ? sign.color : T('#455670'));
          label(sign.text, x + 8, 85, sign.color, 7);
        }

        // Ceiling slab: lit lower edge, beams over the columns, and a cast shadow on the wall.
        const shade = g.createLinearGradient(0, 35, 0, 62);
        shade.addColorStop(0, 'rgba(2, 6, 14, .6)');
        shade.addColorStop(1, 'rgba(2, 6, 14, 0)');
        g.fillStyle = shade;
        g.fillRect(0, 35, W, 27);
        rect(0, 22, W, 13, T('#2e4157'));
        rect(0, 22, W, 2, T('#0e1828'));
        rect(0, 24, W, 1, T('#4f667e'));
        rect(0, 31, W, 1, T('#22334a'));
        rect(0, 32, W, 1, T('#8a9db1'));
        rect(0, 33, W, 2, T('#09111f'));
        for (let wx = bayStart; wx < cam + W + WALL_BAY; wx += WALL_BAY) {
          const sx = Math.round(wx - cam);
          rect(sx - 14, 22, 28, 15, T('#1e2e43'));
          rect(sx - 14, 24, 28, 1, T('#3f566e'));
          rect(sx - 14, 35, 28, 2, T('#09111f'));
        }
        for (let wx = lampStart; wx < cam + W + WALL_BAY; wx += WALL_BAY) {
          const sx = Math.round(wx - cam);
          rect(sx - 18, 30, 36, 5, T('#0b1422'));
          rect(sx - 16, 31, 32, 2, T('#d8f0f4'));
          rect(sx - 16, 33, 32, 1, T('#7fb0c0'));
        }

        if (look === 'foundry') {
          for (let wx = Math.floor(cam / 72) * 72; wx < cam + scene.width + 72; wx += 72) {
            const x = wx - cam;
            rect(x, 165, 29, 2, PAL.warm);
            rect(x + 4, 167, 2, 7, T('#743c51'));
            rect(x + 23, 167, 2, 7, T('#743c51'));
          }
        } else if (look === 'prism') {
          for (let wx = Math.floor(cam / 88) * 88; wx < cam + scene.width + 88; wx += 88) {
            const x = wx - cam;
            rect(x, 47, 39, 1, PAL.purple);
            rect(x + 38, 47, 1, 16, PAL.purple);
            rect(x + 36, 62, 5, 2, PAL.pulse);
          }
        }
      }

      function drawFloor(cam) {
        const W = scene.width;
        for (const s of game.ground) {
          const left = Math.max(Math.round(s.x - cam), -2);
          const right = Math.min(Math.round(s.x + s.w - cam), W + 2);
          if (right <= left) continue;
          const width = right - left;
          const contact = g.createLinearGradient(0, FLOOR - 18, 0, FLOOR);
          contact.addColorStop(0, 'rgba(2, 6, 14, 0)');
          contact.addColorStop(1, 'rgba(2, 6, 14, .55)');
          g.fillStyle = contact;
          g.fillRect(left, FLOOR - 18, width, 18);
          rect(left, FLOOR, width, 6, T('#50647a'));
          rect(left, FLOOR, width, 1, T('#d6e0e8'));
          rect(left, FLOOR + 1, width, 1, T('#91a3b5'));
          rect(left, FLOOR + 5, width, 1, T('#2f4259'));
          const face = g.createLinearGradient(0, FLOOR + 6, 0, scene.height);
          face.addColorStop(0, lookColor(T('#1d2c44')));
          face.addColorStop(1, lookColor(T('#0c1526')));
          g.fillStyle = face;
          g.fillRect(left, FLOOR + 6, width, scene.height - FLOOR - 6);
          rect(left, FLOOR + 6, width, 1, T('#0a1322'));
          rect(left, FLOOR + 14, width, 2, T('#26384f'));
          rect(left, FLOOR + 14, width, 1, T('#3e546c'));
          for (let wx = Math.floor(Math.max(s.x, cam - 64) / 64) * 64; wx < Math.min(s.x + s.w, cam + W + 64); wx += 64) {
            const sx = Math.round(wx - cam);
            rect(sx, FLOOR + 2, 1, 3, T('#3a4e65'));
            rect(sx, FLOOR + 7, 1, scene.height - FLOOR - 7, T('#0b1525'));
            rect(sx + 1, FLOOR + 7, 1, scene.height - FLOOR - 7, T('#22324a'));
            if (Math.round(wx / 64) % 5 === 2) rect(sx + 24, FLOOR + 14, 14, 1, T(ENV_LIGHT));
          }
          for (let wx = Math.floor((cam - WALL_BAY / 2) / WALL_BAY) * WALL_BAY + WALL_BAY / 2; wx < cam + W + WALL_BAY; wx += WALL_BAY) {
            const sx = Math.round(wx - cam);
            if (sx < left - 40 || sx > right + 40) continue;
            g.save();
            g.globalAlpha = .1;
            rect(sx - 34, FLOOR, 68, 5, T('#bfe3ee'));
            g.restore();
          }
        }
        for (let i = 0; i < game.ground.length - 1; i++) {
          const x = game.ground[i].x + game.ground[i].w - cam;
          const w = game.ground[i + 1].x - game.ground[i].x - game.ground[i].w;
          rect(x, FLOOR + 6, w, scene.height - FLOOR, T('#080e1e'));
          for (let j = 0; j < w; j += 14) rect(x + j, FLOOR + 18 + (j % 3), 8, 2, T('#743c51'));
        }
        for (const s of game.platforms) {
          const x = Math.round(s.x - cam);
          if (x > W + 8 || x + s.w < -8) continue;
          const y = s.y;
          g.save();
          g.globalAlpha = .34;
          rect(x + 4, y + 5, s.w, 9, T('#030812'));
          g.restore();
          for (const bx of [x + 10, x + s.w - 14]) {
            rect(bx, y + 10, 4, 6, T('#101c2d'));
            rect(bx, y + 10, 1, 6, T('#2a3c52'));
          }
          rect(x, y, s.w, 10, T('#0b1424'));
          rect(x + 1, y, s.w - 2, 3, T('#a9b9c8'));
          rect(x + 1, y, s.w - 2, 1, T('#eef3f6'));
          rect(x + 1, y + 3, s.w - 2, 5, T('#33475f'));
          rect(x + 1, y + 3, s.w - 2, 1, T('#22324a'));
          rect(x + 1, y + 8, s.w - 2, 1, T('#1a2739'));
          for (let j = 8; j < s.w - 12; j += 18) rect(x + j, y + 5, 8, 1, T(ENV_LIGHT));
          rect(x, y, 2, 10, T('#1a283b'));
          rect(x + s.w - 2, y, 2, 10, T('#1a283b'));
        }
      }

      function drawAirlock(wx, cam, open, kind, state) {
        const x = Math.round(wx - cam);
        if (x < -60 || x > scene.width + 60) return;
        const oh = 52;
        const top = FLOOR - oh;
        g.save();
        g.globalAlpha = .35;
        rect(x - 31, top - 15, 62, oh + 15, '#02050c');
        g.restore();
        rect(x - 27, top - 12, 54, oh + 12, T('#0a121e'));
        rect(x - 26, top - 11, 52, 10, T('#3d4f64'));
        rect(x - 26, top - 11, 52, 1, T('#a9bccd'));
        rect(x - 26, top - 2, 52, 2, T('#16222f'));
        rect(x - 26, top, 10, oh, T('#33465d'));
        rect(x - 26, top, 2, oh, T('#6f86a0'));
        rect(x + 16, top, 10, oh, T('#2a3b52'));
        rect(x + 24, top, 2, oh, T('#16222f'));
        rect(x - 16, top, 32, oh, T('#070d18'));
        if (open > 0) drawAirlockInterior(x, top, oh, open, kind);
        const slide = Math.round(open * 16);
        const panel = (px, w, side) => {
          if (w <= 0) return;
          rect(px, top, w, oh, T('#2c3e55'));
          rect(px, top, w, 1, T('#6f86a0'));
          for (let ry = top + 8; ry < FLOOR - 4; ry += 10) rect(px + 1, ry, Math.max(1, w - 2), 1, T('#1a283a'));
          const edge = side < 0 ? px + w - 3 : px;
          if (w >= 3) for (let hy = top + 2; hy < FLOOR - 4; hy += 6) {
            rect(edge, hy, 3, 3, PAL.warm);
            rect(edge, hy + 3, 3, 3, '#1a1420');
          }
          if (w > 6) {
            screw(side < 0 ? px + 2 : px + w - 4, top + 3);
            screw(side < 0 ? px + 2 : px + w - 4, FLOOR - 6);
          }
        };
        panel(x - 16, 16 - slide, -1);
        panel(x + slide, 16 - slide, 1);
        const color = state === 'go' ? T('#7fe0d0') : state === 'warn' ? PAL.warm : PAL.danger;
        const blink = Math.sin(visualTime * 6 + wx) > 0;
        rect(x - 11, top - 9, 7, 5, T('#0a121e'));
        rect(x - 10, top - 8, 5, 3, blink ? color : T('#1a283a'));
        rect(x + 4, top - 9, 7, 5, T('#0a121e'));
        rect(x + 5, top - 8, 5, 3, blink ? T('#1a283a') : color);
        weld(x - 25, top + 2, oh - 4, true);
        for (let ry = top + 4; ry < FLOOR - 4; ry += 12) {
          screw(x - 21, ry);
          screw(x + 19, ry);
        }
        rect(x - 28, FLOOR - 2, 56, 3, T('#465d75'));
        rect(x - 28, FLOOR - 2, 56, 1, T('#a9bccd'));
        if (kind === 'exit') {
          rect(x - 19, top - 25, 38, 11, T('#0a121e'));
          rect(x - 18, top - 24, 36, 9, state === 'go' ? T('#103a3a') : '#3a1218');
          label('EXIT', x, top - 16, state === 'go' ? T('#7fe0d0') : PAL.danger, 6, 'center');
        }
      }

      // Airlock chamber seen through the doorway: walls in perspective, a ceiling light strip, receding
      // floor grating, an inner hatch with a glowing port, light spilling out, and dust in the beam.
      function drawAirlockInterior(x, top, oh, open, kind) {
        const exit = kind === 'exit';
        const light = exit ? T('#7fe0d0') : '#d8f0fa';
        const deep = exit ? T('#0b2a33') : T('#1a3448');
        const left = x - 15;
        const right = x + 15;
        const bt = top + 9;
        const bb = FLOOR - 8;
        g.save();
        g.globalAlpha = Math.min(1, open * 1.4);
        rect(left, top + 1, 30, oh - 1, T('#06121a'));
        fillPoly([[left, top + 1], [right, top + 1], [x + 9, bt], [x - 9, bt]], exit ? T('#103642') : T('#22405a'));
        fillPoly([[left, top + 1], [x - 9, bt], [x - 9, bb], [left, FLOOR]], exit ? T('#16495a') : T('#2a4c66'));
        fillPoly([[right, top + 1], [x + 9, bt], [x + 9, bb], [right, FLOOR]], exit ? T('#09232d') : T('#16304a'));
        fillPoly([[x - 9, bb], [x + 9, bb], [right, FLOOR], [left, FLOOR]], exit ? T('#12303a') : T('#24425a'));
        rect(x - 9, bt, 18, bb - bt, deep);
        for (const f of [.25, .5, .75]) {
          const ly = Math.round(top + 1 + (bt - top - 1) + (bb - bt) * f);
          rect(left + 1, ly + Math.round(f * 2), 5, 1, T('#1d4a58'));
          rect(right - 6, ly + Math.round(f * 2), 5, 1, T('#082029'));
        }
        for (const t of [.35, .7]) {
          const gy = Math.round(bb + (FLOOR - bb) * t);
          const half = 9 + 6 * t;
          rect(x - half, gy, half * 2, 1, T('#0a1f28'));
        }
        for (const u of [-.5, 0, .5]) pixelLine(Math.round(x + u * 18), bb, Math.round(x + u * 30), FLOOR - 1, T('#0a1f28'), 1);
        rect(x - 5, bt + 3, 10, bb - bt - 3, T('#0a1c24'));
        rect(x - 4, bt + 4, 8, bb - bt - 5, T('#132f3a'));
        const port = Math.round(bt + (bb - bt) * .4);
        rect(x - 2, port - 2, 4, 4, light);
        rect(x - 1, port - 1, 2, 2, '#ffffff');
        rect(x - 4, bb - 4, 8, 1, exit && Math.floor(visualTime * 3) % 2 ? light : T('#1d4a58'));
        rect(x - 7, top + 4, 14, 1, light);
        rect(x - 7, top + 5, 14, 1, T('#2f6f74'));
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = .13 * open;
        fillPoly([[x - 5, top + 5], [x + 5, top + 5], [x + 10, FLOOR], [x - 10, FLOOR]], light);
        g.globalAlpha = .16 * open;
        fillPoly([[left + 1, FLOOR], [right - 1, FLOOR], [right + 10, FLOOR + 5], [left - 10, FLOOR + 5]], light);
        g.globalAlpha = .55 * open;
        for (let i = 0; i < 4; i++) {
          const dy = (visualTime * (5 + i * 2) + i * 13) % (FLOOR - top - 8);
          rect(x - 8 + ((i * 7 + Math.floor(visualTime * .7 + i)) % 16), FLOOR - 4 - dy, 1, 1, '#ffffff');
        }
        g.restore();
        for (let i = 0; i < 4; i++) rect(x - 13 + i * 9, FLOOR - 1, 6, 1, T('#3a4e65'));
      }

      // When the room is clear, a teal chevron bobs over the next door (or sits at the screen edge
      // pointing the way when the door is off-screen).
      function drawNextArrow(cam) {
        const f = game.floor;
        const room = f.rooms[f.active];
        if (!room.cleared || mode !== 'playing') return;
        const last = f.active === FLOOR_ROOMS - 1;
        const doorX = last ? EXIT_X : room.gate.x + room.gate.w / 2;
        const bob = Math.sin(visualTime * 5) * 3;
        const onScreen = doorX - cam < scene.width - 20;
        const ax = onScreen ? Math.round(doorX - cam) : scene.width - 16;
        const ay = onScreen ? FLOOR - 70 : Math.round(FLOOR - 60);
        const color = last ? '#ffd36c' : '#7ff0e0';
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.imageSmoothingEnabled = true;
        g.globalAlpha = .35;
        g.drawImage(lightSprite(color), (onScreen ? ax - 38 : ax) - 14, ay - 14, 28, 28);
        g.restore();
        g.imageSmoothingEnabled = false;
        if (onScreen) {
          // Right-pointing double chevron to the left of the door, with the label beside it.
          const bx = ax - 30 + Math.round(bob);
          const my = FLOOR - 70;
          for (let i = 0; i < 2; i++) {
            fillPoly([[bx - 8 - i * 8, my - 8], [bx - i * 8, my], [bx - 8 - i * 8, my + 8], [bx - 11 - i * 8, my + 8], [bx - 3 - i * 8, my], [bx - 11 - i * 8, my - 8]], '#0b0814');
            fillPoly([[bx - 8 - i * 8, my - 6], [bx - 2 - i * 8, my], [bx - 8 - i * 8, my + 6], [bx - 10 - i * 8, my + 6], [bx - 4 - i * 8, my], [bx - 10 - i * 8, my - 6]], color);
          }
          label(last ? 'EXIT' : 'NEXT', bx - 22, my - 12, color, 5, 'right');
        } else {
          const bx = ax + Math.round(bob);
          for (let i = 0; i < 2; i++) {
            fillPoly([[bx - 8 - i * 8, ay - 8], [bx - i * 8, ay], [bx - 8 - i * 8, ay + 8], [bx - 11 - i * 8, ay + 8], [bx - 3 - i * 8, ay], [bx - 11 - i * 8, ay - 8]], '#0b0814');
            fillPoly([[bx - 8 - i * 8, ay - 6], [bx - 2 - i * 8, ay], [bx - 8 - i * 8, ay + 6], [bx - 10 - i * 8, ay + 6], [bx - 4 - i * 8, ay], [bx - 10 - i * 8, ay - 6]], color);
          }
          label(last ? 'EXIT' : 'NEXT ROOM', ax - 10, ay - 12, color, 5, 'right');
        }
      }
      function drawFloorDoors(cam) {
        drawAirlock(SPAWN_X, cam, airlockOpen('spawn'), 'spawn', game.floor.intro ? 'go' : 'idle');
        game.floor.rooms.forEach((room, i) => {
          const gate = room.gate;
          const x = Math.round(gate.x - cam);
          if (x < -50 || x > scene.width + 50) return;
          const t = gate.openT || 0;
          const top = 38;
          const slabH = FLOOR - top;
          g.save();
          g.globalAlpha = .3;
          rect(x - 14, top - 6, 50, slabH + 6, '#02050c');
          g.restore();
          for (const [px, lit] of [[x - 10, true], [x + 20, false]]) {
            rect(px - 1, top - 6, 12, slabH + 6, T('#0a121e'));
            rect(px, top - 6, 10, slabH + 6, lit ? T('#4a5f78') : T('#33465d'));
            rect(px + (lit ? 0 : 8), top - 6, 2, slabH + 6, lit ? T('#8fa4b8') : T('#1a2638'));
            rect(px + 4, top, 2, slabH, T('#24344a'));
            for (let ry = top + 4; ry < FLOOR - 6; ry += 16) screw(px + (lit ? 6 : 2), ry);
          }
          rect(x - 13, top - 13, 46, 9, T('#0a121e'));
          rect(x - 12, top - 12, 44, 7, T('#3d4f64'));
          rect(x - 12, top - 12, 44, 1, T('#a9bccd'));
          for (let hx = x - 10; hx < x + 30; hx += 6) {
            rect(hx, top - 9, 3, 3, PAL.warm);
            rect(hx + 3, top - 9, 3, 3, '#1a1420');
          }
          const lockColor = gate.sealed ? T('#5f9a9c') : gate.open ? T('#7fe0d0') : room.cleared ? PAL.warm : PAL.danger;
          rect(x + 6, top - 17, 8, 5, T('#0a121e'));
          rect(x + 7, top - 16, 6, 3, gate.open || Math.sin(visualTime * 4 + i) > -.3 ? lockColor : '#5a2028');
          rect(x, top, 20, slabH, T('#070d18'));
          const sy = top - Math.round(t * (slabH - 4));
          g.save();
          g.beginPath();
          g.rect(x, top, 20, slabH);
          g.clip();
          rect(x, sy, 20, slabH, T('#24344a'));
          rect(x + 2, sy + 2, 16, slabH - 4, T('#33465d'));
          rect(x + 2, sy + 2, 16, 1, T('#7a90a8'));
          rect(x + 4, sy + 4, 1, slabH - 8, T('#5d7590'));
          rect(x + 15, sy + 4, 1, slabH - 8, T('#1a2638'));
          for (let ry = sy + 14; ry < sy + slabH - 10; ry += 18) {
            rect(x + 2, ry, 16, 2, T('#1f2d40'));
            rect(x + 2, ry, 16, 1, T('#5d7590'));
          }
          const hub = sy + Math.round(slabH * .45);
          rect(x + 3, hub - 7, 14, 14, T('#0a121e'));
          rect(x + 4, hub - 6, 12, 12, T('#3d4f64'));
          rect(x + 9, hub - 6, 2, 12, T('#1a2638'));
          rect(x + 4, hub - 1, 12, 2, T('#1a2638'));
          rect(x + 8, hub - 2, 4, 4, lockColor);
          for (let hx = x; hx < x + 20; hx += 4) {
            rect(hx, sy + slabH - 5, 2, 4, PAL.warm);
            rect(hx + 2, sy + slabH - 5, 2, 4, '#1a1420');
          }
          g.restore();
          rect(x - 12, FLOOR - 2, 44, 4, T('#465d75'));
          rect(x - 12, FLOOR - 2, 44, 1, T('#a9bccd'));
          if (!gate.open && !room.cleared) label(`LOCK 0${i + 1}`, x + 10, top - 21, PAL.warm, 6, 'center');
          if (gate.sealed) label('SEALED', x + 10, top - 21, T('#8fc0c2'), 6, 'center');
          if (!gate.open && room.cleared && !gate.sealed) {
            // Ready: amber chevrons run toward the next room until Aurel walks up to the door.
            const run3 = Math.floor(visualTime * 6) % 3;
            for (let k = 0; k < 3; k++) {
              const cy = FLOOR - 70 + k * 16;
              g.save();
              g.globalAlpha = k === run3 ? 1 : .35;
              for (let j = 0; j < 3; j++) rect(x + 7 + j, cy - 3 + j, 2, 2, PAL.warm);
              for (let j = 0; j < 3; j++) rect(x + 7 + j, cy + 3 - j, 2, 2, PAL.warm);
              g.restore();
            }
          }
        });
      }

      function drawFloorDrops(cam) {
        const CELL = {
          power: { glow: PAL.danger, core: '#ff9d86', back: '#a8455b', edge: '#3d1a2a', hi: '#fff2df', hi2: '#ffc6b2', lead: '#fff2df', spark: PAL.warm,
            shades: ['#fff2df', '#ffd2bd', '#ffab92', '#ff8a78', PAL.danger, PAL.danger, '#d65c6c', '#b14a5e', '#8d3a52', '#6e2c44'] },
          hp: { glow: PAL.life, core: '#a8ffc2', back: '#2f8a52', edge: '#0f2a1c', hi: '#effff2', hi2: '#bff7cf', lead: '#effff2', spark: '#c8ffd8',
            shades: ['#effff2', '#c9fbd6', '#9af2b4', '#74e698', PAL.life, PAL.life, '#3fbf6d', '#2f9a58', '#237a47', '#185c36'] }
        };
        for (const drop of game.floor.drops) {
          const x = Math.round(drop.x - cam);
          if (x < -26 || x > scene.width + 26) continue;
          if (drop.kind === 'mini') {
            if (REWARD_MODE === 'case') {
              // Summon beacon: a palm-sized steel case with a blinking teal signal light (never enemy red).
              const bob = Math.round(Math.sin(visualTime * 3 + drop.x) * 2);
              const y = Math.round(drop.y) + bob;
              rect(x - 5 + Math.abs(bob), (drop.groundY ?? FLOOR) + 1, 10 - Math.abs(bob) * 2, 2, '#081120');
              g.save();
              g.globalAlpha = .18 + .1 * Math.sin(visualTime * 6 + drop.x);
              pixelCircle(x, y, 10, '#7ff0e0');
              g.restore();
              rect(x - 6, y - 5, 12, 10, '#081120');
              rect(x - 5, y - 4, 10, 8, '#8a9db1');
              rect(x - 5, y - 4, 10, 2, '#dfe9f2');
              rect(x - 5, y - 1, 10, 1, '#3d4f64');
              rect(x - 2, y + 1, 4, 2, '#3d4f64');
              rect(x - 1, y - 7, 2, 2, Math.floor(visualTime * 4) % 2 ? '#7ff0e0' : '#2a5a74');
              continue;
            }
            // Mini slot machine pickup: a palm-sized gold cabinet with three blinking reels and a lever.
            const bob = Math.round(Math.sin(visualTime * 3 + drop.x) * 2);
            const y = Math.round(drop.y) + bob;
            rect(x - 5 + Math.abs(bob), (drop.groundY ?? FLOOR) + 1, 10 - Math.abs(bob) * 2, 2, '#081120');
            g.save();
            g.globalAlpha = .2 + .1 * Math.sin(visualTime * 6 + drop.x);
            pixelCircle(x, y, 11, '#ffd36c');
            g.restore();
            rect(x - 6, y - 7, 12, 14, '#0b0814');
            rect(x - 5, y - 6, 10, 12, '#c9962a');
            rect(x - 4, y - 5, 8, 10, '#2c3e55');
            rect(x - 4, y - 5, 8, 1, '#ffd36c');
            for (let i = 0; i < 3; i++) rect(x - 3 + i * 2.5, y - 2, 2, 3, Math.floor(visualTime * 8 + i) % 3 === 0 ? '#ffffff' : '#7ff0e0');
            rect(x - 3, y + 2, 6, 2, '#1b2d43');
            rect(x + 6, y - 4, 1, 5, '#8a9db1');
            rect(x + 5, y - 6, 3, 2, PAL.danger);
            if (Math.floor(visualTime * 4) % 2) rect(x - 1, y - 9, 2, 1, '#ffd36c');
            continue;
          }
          if (drop.kind === 'coin') {
            // Coin: a gold hex token that spins on its axis, with a teal core and a glint. It tumbles
            // fast while flying and bobs once it has settled.
            const bob = drop.settled ? Math.round(Math.sin(visualTime * 3.6 + drop.x) * 2) : 0;
            const y = Math.round(drop.y) + bob;
            const spin = Math.abs(Math.cos(visualTime * (drop.settled ? 3 : 14) + (drop.spin || 0)));
            const hw = Math.max(1, Math.round(4 * spin));
            const lift = clamp(((drop.groundY ?? FLOOR) - y) / 40, 0, 1);
            rect(x - 3 + Math.round(lift * 2), (drop.groundY ?? FLOOR) + 1, 6 - Math.round(lift * 4), 2, '#081120');
            g.save();
            g.globalAlpha = .18 + .1 * Math.sin(visualTime * 5 + drop.x);
            pixelCircle(x, y, 8, '#ffd36c');
            g.restore();
            fillPoly([[x, y - 5], [x + hw, y - 3], [x + hw, y + 3], [x, y + 5], [x - hw, y + 3], [x - hw, y - 3]], '#5a3a10');
            fillPoly([[x, y - 4], [x + hw - 1, y - 2], [x + hw - 1, y + 2], [x, y + 4], [x - hw + 1, y + 2], [x - hw + 1, y - 2]], hw > 2 ? '#ffd36c' : '#c9962a');
            if (hw > 2) {
              rect(x - 1, y - 1, 2, 2, '#7ff0e0');
              rect(x - hw + 1, y - 2, 1, 1, '#fff6dc');
            }
            if (drop.value > 1) rect(x - 1, y + 6, 2 * drop.value - 1, 1, '#ffd36c');
            continue;
          }
          const c = CELL[drop.kind] || CELL.power;
          const blink = drop.life < 3 && Math.floor(visualTime * 10) % 2 === 0;
          const bob = drop.settled === false ? 0 : Math.round(Math.sin(visualTime * 3.2 + drop.x) * 2);
          const y = Math.round(drop.y) + bob;
          if (drop.kind === 'power' || drop.kind === 'hp') {
            // PWR: a red energy canister with a lightning glyph and a spark orbit. HP: a green medkit
            // hexagon with a white cross and a glossy corner. Both hover; neither touches the floor.
            const base = blink ? .4 : 1;
            const pulse = .5 + .5 * Math.sin(visualTime * 5 + drop.x * .1);
            rect(x - 5 + Math.abs(bob), (drop.groundY ?? FLOOR) + 1, 10 - Math.abs(bob) * 2, 2, '#081120');
            g.save();
            g.globalAlpha = base * (.12 + pulse * .12);
            pixelCircle(x, y, 13, c.glow);
            g.globalAlpha = base;
            if (drop.kind === 'power') {
              rect(x - 4, y - 8, 8, 16, '#3d1a2a');
              rect(x - 3, y - 9, 6, 1, '#3d1a2a');
              rect(x - 3, y + 8, 6, 1, '#3d1a2a');
              rect(x - 3, y - 7, 6, 14, '#b14a5e');
              rect(x - 2, y - 6, 4, 12, PAL.danger);
              rect(x - 2, y - 6, 1, 12, '#ffab92');
              rect(x - 3, y - 9, 6, 2, '#8d9aab');
              rect(x - 3, y + 7, 6, 2, '#526479');
              rect(x - 2, y - 8, 4, 1, '#c7cdd2');
              // Lightning glyph.
              rect(x, y - 4, 2, 3, '#fff2df');
              rect(x - 1, y - 1, 3, 1, '#fff2df');
              rect(x - 1, y, 2, 3, '#fff2df');
              const sweep = Math.floor(visualTime * 7 + drop.x) % 14;
              if (sweep < 10) rect(x - 2, y - 6 + sweep, 1, 2, '#ffffff');
              for (let i = 0; i < 2; i++) {
                const a = visualTime * 4 + i * Math.PI + drop.x;
                rect(x + Math.round(Math.cos(a) * 8), y + Math.round(Math.sin(a) * 3), 1, 1, '#ffd2bd');
              }
            } else {
              fillPoly([[x, y - 8], [x + 7, y - 4], [x + 7, y + 4], [x, y + 8], [x - 7, y + 4], [x - 7, y - 4]], '#0f2a1c');
              fillPoly([[x, y - 7], [x + 6, y - 3.5], [x + 6, y + 3.5], [x, y + 7], [x - 6, y + 3.5], [x - 6, y - 3.5]], '#2f9a58');
              fillPoly([[x, y - 6], [x + 5, y - 3], [x + 5, y + 3], [x, y + 6], [x - 5, y + 3], [x - 5, y - 3]], PAL.life);
              rect(x - 1, y - 4, 3, 9, '#effff2');
              rect(x - 4, y - 1, 9, 3, '#effff2');
              rect(x - 4, y - 4, 2, 1, '#c9fbd6');
              rect(x - 5, y - 3, 1, 2, '#c9fbd6');
              if (Math.floor(visualTime * 2 + drop.x) % 3 === 0) rect(x + 2, y - 5, 1, 1, '#ffffff');
            }
            g.restore();
            continue;
          }
          const pulse = .5 + .5 * Math.sin(visualTime * 5 + drop.x * .1);
          const base = blink ? .4 : 1;
          const sparks = [0, 1, 2].map(i => {
            const angle = visualTime * 3.4 + i * Math.PI * 2 / 3 + drop.x;
            return { x: x + Math.round(Math.cos(angle) * 12), y: y + 2 + Math.round(Math.sin(angle) * 4), front: Math.sin(angle) > 0, lead: i === 0 };
          });
          rect(x - 6 + Math.abs(bob), (drop.groundY ?? FLOOR) + 1, 12 - Math.abs(bob) * 2, 2, '#081120');
          g.save();
          g.globalAlpha = base * (.12 + pulse * .12);
          pixelCircle(x, y, 13, c.glow);
          g.globalAlpha = base * (.2 + pulse * .2);
          pixelCircle(x, y, 8, c.core);
          g.globalAlpha = base;
          for (const spark of sparks) if (!spark.front) rect(spark.x - 1, spark.y - 1, 2, 2, c.back);
          const rows = [2, 4, 6, 8, 10, 10, 8, 6, 4, 2];
          rect(x - 1, y - 11, 2, 1, c.edge);
          rect(x - 1, y + 10, 2, 1, c.edge);
          rows.forEach((w, i) => rect(x - w / 2 - 1, y - 10 + i * 2, w + 2, 2, c.edge));
          rows.forEach((w, i) => rect(x - w / 2, y - 10 + i * 2, w, 2, c.shades[i]));
          rect(x - 1, y - 8, 1, 15, c.hi);
          rect(x, y - 8, 1, 15, c.hi2);
          if (drop.kind === 'hp') {
            rect(x - 1, y - 5, 3, 9, c.edge);
            rect(x - 4, y - 2, 9, 3, c.edge);
            rect(x, y - 4, 1, 7, '#ffffff');
            rect(x - 3, y - 1, 7, 1, '#ffffff');
          }
          const sweep = Math.floor(visualTime * 7 + drop.x) % 14;
          if (sweep < 8) rect(x - 4 + sweep, y - 6 + Math.abs(sweep - 4), 1, 3, '#ffffff');
          rect(x - 6, y, 12, 1, '#c7cdd2');
          rect(x - 6, y + 1, 12, 1, '#526479');
          rect(x - 8, y - 1, 2, 4, '#e8ecef');
          rect(x + 6, y - 1, 2, 4, '#8d9aab');
          for (const spark of sparks) if (spark.front) rect(spark.x - 1, spark.y - 1, 2, 2, spark.lead ? c.lead : c.spark);
          g.restore();
        }
      }

      function drawFloorStitch(cam) {
        const fx = game.floor.skillFx;
        if (!fx) return;
        const k = clamp(fx.life / (fx.max || .26), 0, 1);
        const sx = fx.x - cam, sy = fx.y, ex = fx.targetX - cam, ey = fx.targetY;
        const ux = fx.ux ?? Math.sign(ex - sx || 1), uy = fx.uy ?? 0, nx = -uy, ny = ux;
        g.save();
        // Tapered motion ribbon: wide and white-hot at Aurel, narrowing to the landing point.
        g.globalAlpha = k * .9;
        const steps = 10;
        for (let i = 0; i < steps; i++) {
          const t0 = i / steps, t1 = (i + 1) / steps;
          const w0 = (1 - t0) * 4 + 1, w1 = (1 - t1) * 4 + 1;
          const ax = sx + (ex - sx) * t0, ay = sy + (ey - sy) * t0;
          const bx = sx + (ex - sx) * t1, by = sy + (ey - sy) * t1;
          fillPoly([[ax + nx * w0, ay + ny * w0], [bx + nx * w1, by + ny * w1], [bx - nx * w1, by - ny * w1], [ax - nx * w0, ay - ny * w0]], i < 3 ? '#b6ffe2' : PAL.pulse);
        }
        // Speed lines flanking the ribbon.
        g.globalAlpha = k * .5;
        for (let i = 0; i < 3; i++) {
          const off = (i - 1) * 5;
          pixelLine(sx + nx * off, sy + ny * off, sx + (ex - sx) * .7 + nx * off, sy + (ey - sy) * .7 + ny * off, '#7ff0e0', 1);
        }
        // Startup coil ring at the launch point, expanding as it fades.
        const ring = (1 - k) * 12 + 3;
        g.globalAlpha = k * .8;
        for (let a = 0; a < 12; a++) { const an = a * Math.PI / 6; rect(Math.round(sx + Math.cos(an) * ring), Math.round(sy + Math.sin(an) * ring), 1, 1, '#b6ffe2'); }
        // Landing reticle.
        g.globalAlpha = k;
        rect(ex - 4, ey - 4, 8, 8, '#b6ffe2');
        rect(ex - 2, ey - 2, 4, 4, '#246b75');
        g.restore();
      }

      function drawSnapGuide(cam) {
        const p = game.player;
        if (!snapGesture || p.skillCd > 0 || mode !== 'playing') return;
        const d = dashTarget(p, snapGesture.dx || 0, snapGesture.dy || 0);
        {
          // Dotted path that thins toward a ring reticle with four ticks and a spinning inner ring.
          const sx = d.x0 - cam;
          const sy = d.y0;
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.imageSmoothingEnabled = true;
          g.globalAlpha = .25;
          g.drawImage(lightSprite('#7ff0e0'), d.ex - cam - 14, d.ey - 14, 28, 28);
          g.restore();
          g.imageSmoothingEnabled = false;
          for (let dd = 6; dd < d.reach; dd += 6) {
            g.save();
            g.globalAlpha = .95 - dd / d.reach * .6;
            const sz = dd < d.reach * .55 ? 2 : 1;
            rect(Math.round(sx + d.ux * dd + ((visualTime * 30) % 6) * d.ux), Math.round(sy + d.uy * dd + ((visualTime * 30) % 6) * d.uy), sz, sz, '#7ff0e0');
            g.restore();
          }
          const rx = Math.round(d.ex - cam);
          const ry = Math.round(d.ey);
          for (let a = 0; a < 16; a++) rect(rx + Math.round(Math.cos(a * Math.PI / 8) * 8), ry + Math.round(Math.sin(a * Math.PI / 8) * 8), 1, 1, '#7ff0e0');
          for (let a = 0; a < 4; a++) { const an = a * Math.PI / 2 + visualTime * 3; rect(rx + Math.round(Math.cos(an) * 5), ry + Math.round(Math.sin(an) * 5), 1, 1, '#ffffff'); }
          rect(rx - 12, ry, 3, 1, '#7ff0e0'); rect(rx + 10, ry, 3, 1, '#7ff0e0'); rect(rx, ry - 12, 1, 3, '#7ff0e0'); rect(rx, ry + 10, 1, 3, '#7ff0e0'); rect(rx, ry, 1, 1, '#ffffff');
          return;
        }
        const { ux, uy, reach } = d;
        const nx = -uy;
        const ny = ux;
        const x0 = d.x0 - cam;
        const y0 = d.y0;
        const ex = x0 + ux * reach;
        const ey = y0 + uy * reach;
        const t = visualTime;
        const at = (d, side = 0) => [x0 + ux * d + nx * side, y0 + uy * d + ny * side];
        g.save();
        // Soft teal glow along the path, brightest at Aurel.
        g.globalCompositeOperation = 'lighter';
        g.imageSmoothingEnabled = true;
        for (let d = 0; d <= reach; d += 12) {
          const [gx, gy] = at(d);
          g.globalAlpha = .2 * (1 - d / reach * .6);
          g.drawImage(lightSprite('#7ff0e0'), gx - 12, gy - 12, 24, 24);
        }
        g.imageSmoothingEnabled = false;
        // Tapered beam: dark rim, teal body, white-hot core.
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = .9;
        fillPoly([at(0, -3.5), at(reach - 6, -1.2), at(reach - 6, 1.2), at(0, 3.5)], '#14535a');
        fillPoly([at(1, -2.4), at(reach - 7, -.7), at(reach - 7, .7), at(1, 2.4)], '#3fd6c6');
        fillPoly([at(2, -.9), at(reach - 9, -.3), at(reach - 9, .3), at(2, .9)], '#e8fff8');
        // Energy pulses running out along the beam.
        g.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 3; k++) {
          const d = ((t * 140 + k * reach / 3) % reach);
          const fade = 1 - d / reach;
          g.globalAlpha = .85 * fade;
          const [px, py] = at(d);
          rect(px - 2, py - 2, 4, 4, '#bffff4');
          rect(px - 1, py - 1, 2, 2, '#ffffff');
        }
        // Chevrons flowing outward, pointing along the dash.
        g.globalCompositeOperation = 'source-over';
        const flow = (t * 60) % 16;
        for (let d = 12 + flow; d < reach - 12; d += 16) {
          g.globalAlpha = .9 * Math.min(1, (reach - 12 - d) / 14);
          const [cx, cy] = at(d);
          for (const side of [-1, 1]) {
            const [bx, by] = at(d - 5, side * 5);
            pixelLine(Math.round(bx), Math.round(by), Math.round(cx), Math.round(cy), '#ffffff', 1);
          }
        }
        // Landing reticle: pulsing ring, rotating corner ticks, bright core, sparkles.
        g.globalAlpha = 1;
        const pulse = (Math.sin(t * 9) + 1) / 2;
        const r = 6 + pulse * 2;
        g.globalCompositeOperation = 'lighter';
        g.imageSmoothingEnabled = true;
        g.globalAlpha = .35 + pulse * .25;
        g.drawImage(lightSprite('#7ff0e0'), ex - 18, ey - 18, 36, 36);
        g.imageSmoothingEnabled = false;
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = .9;
        for (let i = 0; i < 24; i++) {
          const a = i * Math.PI / 12;
          if (i % 3 === 1) continue;
          rect(ex + Math.cos(a) * r - .5, ey + Math.sin(a) * r - .5, 1, 1, '#7ff0e0');
        }
        const spin = t * 2.4;
        for (let i = 0; i < 4; i++) {
          const a = spin + i * Math.PI / 2;
          const cx = ex + Math.cos(a) * (r + 4);
          const cy = ey + Math.sin(a) * (r + 4);
          pixelLine(Math.round(cx), Math.round(cy), Math.round(cx - Math.cos(a) * 3), Math.round(cy - Math.sin(a) * 3), '#ffffff', 1);
        }
        rect(ex - 1, ey - 1, 3, 3, '#e8fff8');
        rect(ex, ey, 1, 1, '#ffffff');
        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 6; i++) {
          const life = (t * 1.6 + i / 6) % 1;
          const d = reach * ((i * .37) % 1);
          const [sx, sy] = at(d, Math.sin(i * 2.7 + t * 3) * 6);
          g.globalAlpha = (1 - life) * .8;
          rect(sx, sy - life * 6, 1, 1, '#ffffff');
        }
        g.restore();
      }

      function drawGate(cam) {
        const gate = game.gate;
        const x = Math.round(gate.x - cam);
        if (x < -40 || x > scene.width + 40) return;
        g.save();
        g.globalAlpha = gate.open ? .08 : .07 + .025 * Math.sin(visualTime * 3);
        rect(x - 18, 75, 56, 68, gate.open ? PAL.pulse : PAL.danger);
        rect(x - 10, 143, 40, 45, gate.open ? PAL.pulse : PAL.danger);
        g.restore();
        rect(x - 6, 31, 32, 6, '#aab0af');
        rect(x - 5, 37, 4, FLOOR - 37, '#52637e');
        rect(x + 21, 37, 4, FLOOR - 37, '#52637e');
        rect(x - 8, FLOOR - 1, 36, 7, '#44526c');
        if (gate.open) {
          rect(x - 1, 42, 5, 129, '#294c53');
          rect(x + 16, 42, 5, 129, '#294c53');
          rect(x + 5, 42, 11, 3, PAL.pulse);
          label('OPEN', x - 1, 54, PAL.pulse, 6);
          return;
        }
        rect(x, 38, 20, 152, '#25263b');
        rect(x + 3, 39, 3, 149, '#5a5873');
        rect(x + 14, 39, 3, 149, '#5a5873');
        for (let y = 60; y < 174; y += 14) {
          rect(x + 2, y, 16, 2, '#cc685f');
          rect(x + 6, y + 4, 8, 3, '#6f3b53');
        }
        rect(x + 2, 58 + Math.floor(visualTime * 17) % 113, 16, 1, '#ffaca0');
        rect(x - 5, 91, 30, 28, '#141c31');
        rect(x - 3, 93, 26, 24, '#512f49');
        rect(x + 1, 97, 18, 16, '#9a4e5c');
        rect(x + 6, 102, 8, 6, PAL.danger);
        for (let i = 0; i < 3; i++) rect(x + 2 + i * 6, 52, 4, 4, i < gate.hp ? PAL.danger : '#34435b');
        if (Math.abs(game.player.x - gate.x) < 130) label('PULSE LOCK', x - 23, 26, PAL.danger, 7);
      }

      function drawExit(cam) {
        if (game.floor) {
          const powered = game.floor.rooms[FLOOR_ROOMS - 1].cleared;
          drawAirlock(EXIT_X, cam, game.floor.exitOpen, 'exit', powered ? 'go' : 'locked');
          return;
        }
        const x = Math.round((game.circuit ? 760 : 2340) - cam);
        const powered = game.floor ? game.floor.rooms[FLOOR_ROOMS - 1].cleared : game.circuit ? game.circuit.exitGate.open : game.gate.open;
        if (x < -45 || x > scene.width + 45) return;
        if (powered) {
          g.save();
          g.globalAlpha = .09;
          rect(x - 21, 129, 60, 65, PAL.pulse);
          g.restore();
        }
        rect(x - 14, 130, 46, 64, '#121b2d');
        rect(x - 11, 129, 40, 64, '#707b91');
        rect(x - 7, 133, 32, 60, '#243f52');
        rect(x - 4, 137, 26, 54, '#315d64');
        rect(x, 141, 18, 48, powered ? '#67b9a6' : '#294951');
        const stripe = Math.floor(visualTime * 17) % 29;
        if (powered) rect(x + 2, 141 + stripe, 14, 2, '#b8ffde');
        rect(x - 14, 126, 46, 5, '#a6aab0');
        rect(x - 8, 125, 34, 2, PAL.pulse);
        label(game.floor ? 'FLOOR EXIT' : game.circuit ? 'TEST EXIT' : 'SHUTTLE', x - 15, 120, powered ? PAL.pulse : PAL.danger, 7);
      }

      function drawCircuit(cam) {
        const circuit = game.circuit;
        const rail = circuit.rail;
        if (circuit.timer > 0) {
          const x = rail.x - cam;
          rect(x, rail.y - 1, rail.w, 6, '#285e68');
          rect(x, rail.y, rail.w, 2, '#b5f9d8');
          for (let i = 0; i < rail.w; i += 11) rect(x + i, rail.y + 4, 6, 2, PAL.pulse);
          rect(x + Math.floor(visualTime * 47) % rail.w, rail.y - 3, 5, 2, PAL.cream);
          label(`STITCH ${Math.ceil(circuit.timer)}s`, x + 70, rail.y - 10, PAL.pulse, 7);
          const p = game.player;
          if (p.y + p.h >= rail.y - 18 && p.y + p.h <= FLOOR + 2 &&
              p.x + p.w > rail.x - 18 && p.x < rail.x + rail.w + 40)
            label(p.weapon === 'blaster' ? 'FIRE TO SNAP' : 'SWAP TO BLASTER', p.x - cam - 12, p.y - 10, PAL.warm, 7);
        } else if (!circuit.beacon.taken && game.player.x < 380) {
          label('PULSE 01  >  PULSE 02', 158 - cam, 145, PAL.pulse, 7);
        }
        circuit.nodes.forEach((node, i) => {
          const x = node.x - cam;
          if (x < -18 || x > scene.width + 18) return;
          rect(x - 9, node.y - 11, 18, 21, '#0f1b31');
          rect(x - 7, node.y - 9, 14, 17, '#6e8294');
          rect(x - 5, node.y - 7, 10, 13, '#263d53');
          rect(x - 3, node.y - 5, 6, 9, node.charged ? PAL.pulse : PAL.warm);
          rect(x - 1, node.y - 7, 2, 13, node.charged ? '#d8ffe5' : '#ffe0a9');
          label(`0${i + 1}`, x - 4, node.y - 16, node.charged ? PAL.pulse : PAL.warm, 7);
        });
        if (!circuit.beacon.taken) {
          const x = circuit.beacon.x - cam;
          const y = circuit.beacon.y + Math.sin(visualTime * 3) * 2;
          if (x > -30 && x < scene.width + 30) {
            rect(x - 10, y - 10, 20, 19, '#31415c');
            rect(x - 7, y - 8, 14, 15, PAL.warm);
            rect(x - 4, y - 5, 8, 9, '#336f77');
            rect(x - 1, y - 7, 2, 13, PAL.pulse);
            label('UPPER BEACON', x - 27, y - 16, PAL.warm, 7);
          }
        }
      }

      function drawCircuitDoor(cam) {
        const door = game.circuit.door;
        const x = Math.round(door.x - cam);
        if (x < -40 || x > scene.width + 40) return;
        rect(x - 5, 42, door.w + 10, FLOOR - 39, '#101a2e');
        rect(x - 5, 42, 4, FLOOR - 42, '#748399');
        rect(x + door.w + 1, 42, 4, FLOOR - 42, '#748399');
        rect(x - 6, 39, door.w + 12, 5, '#a7adad');
        rect(x - 6, FLOOR - 2, door.w + 12, 6, '#59657c');
        if (door.open) {
          rect(x + 3, 48, 3, 124, '#386a6c');
          rect(x + door.w - 6, 48, 3, 124, '#386a6c');
          rect(x + 8, 52, 6, 3, PAL.pulse);
        } else {
          rect(x, 46, door.w, 143, '#2a2b41');
          for (let y = 52; y < 183; y += 15) rect(x + 2, y, door.w - 4, 3, '#ad5764');
          rect(x + 6, 103, 10, 8, PAL.danger);
        }
        label('LINK GATE', x - 16, 33, door.open ? PAL.pulse : PAL.danger, 7);
      }

      function drawUpgrade(cam) {
        const item = game.upgrade;
        if (item.taken) return;
        const x = Math.round(item.x - cam);
        const y = Math.round(item.y + Math.sin(visualTime * 3) * 2);
        if (x < -24 || x > scene.width + 24) return;
        rect(x - 12, y - 10, 24, 19, '#214357');
        rect(x - 10, y - 12, 20, 23, '#528c8c');
        rect(x - 7, y - 9, 14, 17, '#133b4b');
        rect(x - 4, y - 5, 8, 9, PAL.pulse);
        rect(x - 1, y - 8, 2, 14, '#d4ffdf');
        rect(x - 2, y + 13, 4, 2, PAL.warm);
        label('PULSE MODULE 02', x - 38, y - 19, PAL.pulse, 7);
      }

      function drawHeals(cam) {
        for (const item of game.heals) {
          if (item.taken) continue;
          const x = Math.round(item.x - cam);
          const y = Math.round(item.y + Math.sin(visualTime * 3.4 + item.x) * 2);
          if (x < -15 || x > scene.width + 15) continue;
          rect(x - 6, y - 7, 12, 14, '#6e4d51');
          rect(x - 4, y - 5, 8, 10, PAL.warm);
          rect(x - 1, y - 4, 2, 8, '#fff0ce');
          rect(x - 3, y - 1, 6, 2, '#fff0ce');
        }
      }
