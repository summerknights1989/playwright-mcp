      // ---------- Build 51 ELDRITCH render: HD procedural pixel bodies for all fifteen.
      // Native pixel scale inside the unchanged hitbox; 3-4 tone shading clusters, void-black gaps,
      // rim light, species glow. All primitives route through lookColor so hit-flash + deck remap apply.
      const eldSeed = e => ((e.x * 13.7 + e.y * 7.3) | 0);
      function eldPose(e, cam) {
        const p = enemyArtPose(e, cam);
        // Build 61 fix: infected art needs a STABLE per-enemy seed. eldSeed() derives from position, so a
        // moving unit's seed changed every frame, teleporting seeded detail frantically.
        // Build 74: extend the stable artSeed to ALL enemies (clean legion + sentries too). Their legs, hover
        // bob, hull hum, turret scan, breath and twitch all key off this seed; with the position-seed they
        // jittered chaotically while moving (the "frantic Rivet legs" report). artSeed is assigned once at
        // spawn, so every oscillator now advances smoothly with time while each unit keeps a unique phase.
        const seed = (e.artSeed != null) ? e.artSeed : eldSeed(e);
        p.seed = seed;
        p.breath = Math.sin(p.t * 2.2 + seed);
        p.twitch = Math.sin(p.t * 13 + seed * 1.7) > .9 ? 1 : 0;
        p.phase = e.phase || 0;
        p.d = eldOf(e);
        return p;
      }
      function eldScenery(p, cam) {
        const { e, sp, x, t } = p, d = p.d, floorY = e.surface?.y ?? FLOOR;
        g.save();
        if (e.hanging) {
          g.globalAlpha = .5; rect(x - 16, CEIL_Y - 3, 32, 2, '#0a0714');
          for (let i = 0; i < 6; i++) rect(x - 13 + i * 5, CEIL_Y - 6, 1, 4, i % 2 ? d.body[1] : d.body[0]);
          const strandEnd = sp.ceiling ? e.y + 2 : e.y + sp.h * .4;
          for (const dx of [-9, 9]) pixelLine(x + dx, CEIL_Y - 1, x + dx + Math.sin(t * 1.3 + dx) * 2, strandEnd, d.body[0], 1);
        } else {
          const shadowY = e.grounded ? floorY - 1 : FLOOR - 1;
          const spread = sp.kind === 'boss' ? sp.w * .7 : sp.w * .6;
          g.globalAlpha = .42; pixelEllipse(x, shadowY, Math.round(spread), sp.kind === 'boss' ? 4 : 2, '#05030a', 1);
          g.globalAlpha = .22;
          for (let i = -2; i <= 2; i++) { const ox = i * Math.round(spread * .3), w = Math.sin(t * 2 + i * 1.8 + e.x * .02); rect(x + ox + w * 2, shadowY - 2 - (i % 2), 2 + (i === 0 ? 2 : 0), 1, i % 2 ? d.body[1] : d.glow); }
        }
        g.restore();
      }
      function eldGlow(p, cam) {
        const { e, sp, x, cy } = p, d = p.d;
        const r = sp.kind === 'boss' ? sp.w * .7 : sp.w * .55;
        const a = (e.intent ? .2 : .1) + p.wind * .16 + (e.phaseFlash > 0 ? .2 : 0);
        g.save(); g.globalCompositeOperation = 'lighter'; g.imageSmoothingEnabled = true;
        g.globalAlpha = Math.min(.6, a); g.drawImage(lightSprite(d.glow), x - r, cy - r, r * 2, r * 2);
        g.restore(); g.imageSmoothingEnabled = false;
      }
      function tentacle(x0, y0, len, ang, seg, phase, amp, tones, tip) {
        let px = x0, py = y0;
        for (let i = 1; i <= seg; i++) {
          const k = i / seg, sway = Math.sin(phase + k * 3) * amp * k;
          const nx = x0 + Math.cos(ang) * len * k + Math.cos(ang + Math.PI / 2) * sway;
          const ny = y0 + Math.sin(ang) * len * k + Math.sin(ang + Math.PI / 2) * sway;
          pixelLine(px, py, nx, ny, tones[i % tones.length], Math.max(1, Math.round((1 - k) * 3)));
          px = nx; py = ny;
        }
        if (tip) rect(px - 1, py - 1, 2, 2, tip);
      }
      function eldEye(x, y, r, iris, blink, look) {
        const ry = Math.max(1, Math.round(r * (1 - blink)));
        pixelEllipse(x, y, r, ry, '#05030a', 1);
        if (blink < .65) {
          rect(x - r + 1, y - ry + 1, Math.max(1, r * 2 - 2), Math.max(1, ry * 2 - 2), iris);
          rect(x - 1 + (look || 0), y - 1, 2, 2, '#05030a');
          rect(x + (look || 0), y - 1, 1, 1, '#ffffff');
        }
      }
      // Build 73: optional style {squash, motif, accent, dot} lets each infected wear a distinct halo.
      // Omitted (attack telegraphs) keeps the original dot+tick look so windups stay readable.
      function glyphRing(cx, cy, r, n, rot, col, alpha, style) {
        const sq = style ? style.squash : .6, motif = style ? style.motif : 0;
        const accent = style ? style.accent : 3, dot = style ? style.dot : 2;
        g.save(); g.globalAlpha = alpha;
        for (let i = 0; i < n; i++) {
          const a = rot + i * Math.PI * 2 / n, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * sq;
          const c = i % accent ? col : '#ffffff';
          if (motif === 1) { rect(x - 1, y, 3, 1, c); rect(x, y - 1, 1, 3, c); }              // crosses
          else if (motif === 2) { rect(x - 2, y, 4, 1, c); if (i % 4 === 0) rect(x, y - 1, 1, 3, col); } // dashes
          else { rect(x - 1, y - 1, dot, dot, c); if (i % 4 === 0) rect(x, y - 2, 1, 4, col); }          // dots+ticks
        }
        g.restore();
      }
      const blinkOf = (e, t, seed) => (Math.sin(t * .7 + seed) > .97 ? .8 : 0);

      // 1 — PALE AUGUR: hunched bone shrine on four legs, vertical eye-slit, antler sensors, candle lure.
      function drawPaleAugur(e, cam, p) {
        const { feet, t, wind, breath, seed } = p, d = p.d, b = d.body;
        const crouch = e.intent === 'gnash' ? wind * 3 : e.chargeTime > 0 ? 4 : 0;
        artFrame(p, feet, () => {
          const cy = -crouch + breath * .5;
          for (const [lx, ph] of [[-13, 0], [-6, 1], [7, 0], [14, 1]]) {
            const s = e.grounded ? Math.max(0, Math.sin(t * 10 + seed + ph * Math.PI)) * 2 : 0;
            rect(lx, -6 + cy + s, 3, 6 - s, b[0]); rect(lx, -5 + cy + s, 2, 4, b[1]); rect(lx - 1, cy, 4, 1, b[0]);
          }
          fillPoly([[-16, -14 + cy], [-12, -24 + cy], [0, -27 + cy], [12, -24 + cy], [16, -13 + cy], [10, -8 + cy], [-10, -8 + cy]], b[0]);
          fillPoly([[-14, -15 + cy], [-10, -23 + cy], [0, -25 + cy], [10, -22 + cy], [13, -14 + cy], [8, -11 + cy], [-9, -11 + cy]], b[2]);
          fillPoly([[-9, -22 + cy], [0, -24 + cy], [8, -21 + cy], [4, -18 + cy], [-6, -18 + cy]], b[3]);
          for (let i = 0; i < 4; i++) rect(-8 + i * 4, -16 + cy, 2, 4, b[0]);
          fillPoly([[4, -24 + cy], [7, -32 + cy], [14, -31 + cy], [17, -25 + cy], [13, -20 + cy], [6, -20 + cy]], b[0]);
          fillPoly([[6, -24 + cy], [8, -30 + cy], [13, -29 + cy], [15, -25 + cy], [12, -21 + cy], [7, -21 + cy]], b[2]);
          const open = (e.intent === 'fan' || e.intent === 'burst') ? wind : 0;
          rect(10, -26 + cy, 2, 3 + Math.round(open * 5), d.eye); rect(10, -26 + cy, 1, 2, '#ffffff');
          for (const ax of [8, 12]) { pixelLine(ax, -31 + cy, ax + 2, -36 + cy + Math.sin(t * 3 + seed), b[1], 1); rect(ax + 2, -37 + cy, 1, 2, d.glow); }
          rect(-10, -26 + cy, 2, 4, b[1]); rect(-10, -29 + cy, 2, 2, d.glow); rect(-10, -30 + cy, 1, 1, '#ffffff');
          if (e.openT > 0) rect(-3, -20 + cy, 6, 2, d.glow);
        });
      }
      // ---------- Build 54 GOO family: volumetric alien sludge matched to the hull's art style.
      // The scenery reads as depth because every form has a dark recess + a lit bevel, screws/rivets,
      // a top-left light from the ceiling fixtures, cyan light glints and ambient occlusion. The goo
      // now uses the same language: a light-direction shaded volume (occlusion -> deep -> mid -> skin
      // -> lit, biased toward the light), a cyan environment rim, beveled pores and creases, subsurface
      // ichor glow, embedded eyes and a recessed maw. One organism growing tier by tier.
      const glp = (a, b, k) => a + (b - a) * k;
      function gooRamp(d) {
        const b = d.body;
        return {
          occl: tintMix(b[0], '#05030a', .62), deep: b[0], mid: b[1], skin: b[2], lit: b[3],
          rim: tintMix(b[3], '#bfe3ee', .55), spec: tintMix('#eaf7fb', b[3], .16),
          glow: d.ichor, pore: tintMix(b[0], '#05030a', .34), poreLit: tintMix(b[2], '#bfe3ee', .3)
        };
      }
      // Layered-inset volume: each lighter layer is a smaller copy of the outline biased toward the
      // top-left light, so the mass reads as a lit 3D glob rather than a flat shape.
      function gooVolume(pts, R, w, h, cx, cy) {
        const inset = (s, ox, oy) => pts.map(([x, y]) => [cx + ox + (x - cx) * s, cy + oy + (y - cy) * s]);
        fillPoly(pts, R.occl);
        fillPoly(inset(.94, w * .015, h * .03), R.deep);
        fillPoly(inset(.83, w * .005, h * .012), R.mid);
        fillPoly(inset(.66, -w * .07, -h * .09), R.skin);
        fillPoly(inset(.46, -w * .12, -h * .16), R.lit);
        // cyan environment rim along the upper-left silhouette (light from the ceiling fixtures)
        for (let i = 0; i < pts.length; i++) {
          const [x, y] = pts[i], [nx, ny] = pts[(i + 1) % pts.length];
          const mx = (x + nx) / 2, my = (y + ny) / 2;
          if (my < cy - h * .06) {
            const left = mx < cx;
            pixelLine(glp(x, cx, .06), glp(y, cy, .06), glp(nx, cx, .06), glp(ny, cy, .06), left ? R.rim : R.skin, 1);
          }
        }
        // wet sheen: a broad soft highlight on the lit shoulder with one small bright glint
        const sx = cx - w * .19, sy = cy - h * .22;
        pixelEllipse(sx, sy, Math.max(1, w * .1), Math.max(1, h * .07), tintMix(R.skin, R.spec, .45), 1);
        pixelEllipse(sx - w * .02, sy - h * .02, Math.max(1, w * .05), Math.max(1, h * .035), R.spec, 1);
        rect(sx - w * .03, sy - h * .03, 1, 1, '#f4fbfd');
      }
      function gooAO(w, y = 0) {
        g.save(); g.globalAlpha = .5; pixelEllipse(0, y, w * .62, 2.4, '#05030a', 1); g.restore();
        g.save(); g.globalAlpha = .28; pixelEllipse(0, y - 1, w * .44, 1.6, '#0a0714', 1); g.restore();
      }
      // Beveled pores (the goo's answer to the hull's screws): a recess with a lit lower-right lip.
      function gooPores(p, w, h, R, n) {
        const { seed } = p;
        for (let i = 0; i < n; i++) {
          const a = seed * 1.3 + i * 2.399;
          const px = Math.cos(a) * w * .3 * ((i % 3) / 2 + .3);
          const py = -h * .5 + Math.sin(a * 1.7) * h * .26;
          rect(px, py, 2, 2, R.pore); rect(px + 1, py + 1, 1, 1, R.poreLit);
        }
      }
      // Creases / folds: a dark recess line with a lit bevel beside it, like the hull panel seams.
      function gooFolds(p, w, h, R, n) {
        const { t, seed } = p;
        for (let i = 0; i < n; i++) {
          const fx = (i / Math.max(1, n - 1) - .5) * w * .46;
          const ph = seed + i * 2.1, drift = Math.sin(t * .5 + ph) * w * .03;
          // Folds live inside the mass: -h points into the body (above the feet for a mound, below the
          // anchor for a hanging sac), so they never render past the floor.
          const y0 = -h * .28, y1 = -h * .66;
          const bx = fx + drift, mx = fx + Math.sin(t * .7 + ph) * w * .06;
          // a flowing current: dark recess + lit bevel, bowed so folds don't cross into a web
          pixelLine(fx, y0, mx, (y0 + y1) / 2, R.pore, 1);
          pixelLine(mx, (y0 + y1) / 2, bx, y1, R.pore, 1);
          pixelLine(fx + 1, y0, mx + 1, (y0 + y1) / 2, R.skin, 1);
          pixelLine(mx + 1, (y0 + y1) / 2, bx + 1, y1, R.skin, 1);
        }
      }
      // Embedded eye: a recessed socket, a shaded eyeball (lit top, shadowed base), iris, pupil and a
      // cyan glint — so eyes read as organs set into the goo, not stickers on it.
      function gooEye(x, y, r, iris, blink, look) {
        const ry = Math.max(1, Math.round(r * (1 - blink)));
        pixelEllipse(x, y + 1, r + 1, ry + 1, '#0a0414', 1);            // socket recess
        pixelEllipse(x, y, r, ry, tintMix(iris, '#1a0b2e', .5), 1);     // shaded ball base
        pixelEllipse(x, y - ry * .3, r * .85, ry * .7, iris, 1);        // lit upper ball
        if (blink < .6) {
          rect(x - 1 + (look || 0), y - 1, 2, 2, '#0a0414');            // pupil
          rect(x - 1 + (look || 0), y - 2, 1, 1, '#f4fbfd');            // cyan glint
        }
        rect(x - r, y - ry, Math.max(1, r * 2), 1, tintMix(iris, '#bfe3ee', .4)); // lit lid rim
      }
      // Volumetric mound (T1–T3 grounded): spreading base, rounded bulging body, slow wavy top.
      function gooMass(p, w, h, o = {}) {
        const { t, seed, d } = p, R = gooRamp(d);
        const tall = o.tall || 1, bumps = o.bumps || 5, H = h * tall;
        const N = Math.max(6, bumps + 2), top = [];
        for (let i = 0; i <= N; i++) {
          const fx = glp(w * .46, -w * .46, i / N);
          const lobe = Math.sin(t * 1.4 + seed + i * 1.3) * .06 + Math.sin(t * .9 + seed + i * 2.7) * .04;
          top.push([fx, -H * (.82 + lobe)]);
        }
        let pts;
        if (o.air) {
          const droop = 2 + (Math.sin(t * 2.2 + seed) * .5 + .5) * H * .12;
          pts = [[w * .42, droop * .4], [w * .2, droop], [0, droop * 1.2], [-w * .2, droop], [-w * .42, droop * .4],
            [-w * .52, -H * .4], [-w * .5, -H * .6], ...top.slice().reverse(), [w * .5, -H * .6], [w * .52, -H * .4]];
        } else {
          gooAO(w);
          pts = [[-w * .6, 0], [w * .6, 0], [w * .54, -H * .3], [w * .5, -H * .55], ...top, [-w * .5, -H * .55], [-w * .54, -H * .3]];
        }
        gooVolume(pts, R, w, H, 0, -H * .5);
        gooFolds(p, w, H, R, 3); gooPores(p, w, H, R, 5);
        // subsurface ichor glow welling up through the mass
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .12;
        g.drawImage(lightSprite(R.glow), -w * .35, -H * .8, w * .7, H * .7); g.restore(); g.imageSmoothingEnabled = false;
      }
      // Thick drips with a lit left edge, a shaded right edge and a specular bead at the tip.
      // Build 55: the underside "drips" are a motion trail, not a permanent fixture. They show only
      // while the goo is airborne (jump / fall) or actually sliding, and residue never passes the
      // floor — airborne drips are clamped to the surface below, ground residue sits on the floor.
      function gooDrips(p, w, h, n) {
        const { t, seed, d } = p, R = gooRamp(d), e = p.e;
        const sliding = Math.abs(e.mvx || 0) > 6 || (e.flingTime > 0 && Math.abs(e.flingVx || 0) > 6);
        if (!p.air && !sliding) return;                       // idle on the ground: no trail
        const feetY = e.y + p.sp.h;
        const clearance = Math.max(0, surfaceBelow(e.x, feetY).y - feetY);  // distance to surface below
        if (p.air) {
          // jump / fall trail: drips hang from the underside but stop above the floor
          const maxLen = clearance + h * .16 - 1;
          if (maxLen < 2) return;
          for (let i = 0; i < n; i++) {
            const fx = (i / Math.max(1, n - 1) - .5) * w * .7, ph = seed + i * 2.7;
            const len = Math.min(3 + (Math.sin(t * 1.4 + ph) * .5 + .5) * h * .24, maxLen);
            if (len < 2) continue;
            const y0 = -h * .16, thick = i % 2 ? 2 : 1;
            rect(fx, y0, thick, len, R.mid);
            rect(fx, y0, 1, len, R.skin);                 // lit left edge
            rect(fx + thick - 1, y0, 1, len, R.deep);     // shaded right edge
            pixelEllipse(fx + thick * .5 - .5, y0 + len, thick, thick + 1, R.mid, 1); // bead
            rect(fx, y0 + len - 1, 1, 1, R.spec);         // bead glint
          }
        } else {
          // grounded + sliding: a short residue smear trailing behind, sitting on the floor (never below)
          const back = -Math.sign(e.mvx || e.flingVx || e.dir);
          for (let i = 0; i < 3; i++) {
            const tx = back * (i + 1) * w * .2, rw = Math.max(1, w * (.16 - i * .04));
            g.save(); g.globalAlpha = .5 - i * .14;
            pixelEllipse(tx, -1, rw, 1.4, R.mid, 1);
            pixelEllipse(tx, -1.5, rw * .6, 1, R.skin, 1);
            g.restore();
          }
        }
      }
      // Recessed maw: dark throat, a lit gum ridge, beveled teeth and an inner glow when it opens.
      function gooMaw(x, y, w, open, teeth, glow) {
        const mh = 3 + open * 6;
        pixelEllipse(x, y, w + 1, mh + 1, '#0a0414', 1);             // socket recess
        pixelEllipse(x, y, w, mh, '#160a26', 1);                     // throat
        pixelEllipse(x, y + mh * .3, w * .8, mh * .6, '#0a0414', 1); // deep gullet
        if (open > .1) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5;
          pixelEllipse(x, y + 1, w * .6, mh * .5, glow, 1); g.restore(); }
        pixelEllipse(x, y - mh, w, 1.4, tintMix(glow, '#bfe3ee', .3), 1); // lit upper gum ridge
        if (teeth) for (let i = 0; i < teeth; i++) {
          const tx = x - w + 1 + i * (w * 2 - 2) / Math.max(1, teeth - 1);
          const th = 2 + (i % 2);
          rect(tx, y - mh + 1, 1, th, '#e8d4ff'); rect(tx, y - mh + 1 + th, 1, 1, '#9a7ac0'); // upper fang + root
          rect(tx, y + mh - th, 1, th, '#d8c4f0'); rect(tx, y + mh - 1, 1, 1, '#9a7ac0');      // lower fang + root
        }
      }
      // Hanging goo (T2–T4 ceiling spawns): anchored at the ceiling, bulging downward, slow liquid
      // droops that stretch and bead. A drop windup stretches the whole mass toward the floor.
      // Returns the animated hang height so callers can place eyes / maw / motifs on the lower body.
      function gooHang(p, w, h, o = {}) {
        const { t, seed, d } = p, R = gooRamp(d), e = p.e;
        const dropWind = e.intent === 'drop' ? p.wind : 0;
        const H = h * (1 + dropWind * .35 + Math.sin(t * 1.3 + seed) * .04);
        // anchored neck at the ceiling, bulging into a heavy rounded sac below
        const wob = Math.sin(t * 1.2 + seed) * w * .03;
        const pts = [[-w * .3, -2], [w * .3, -2], [w * .5 + wob, H * .38], [w * .42, H * .68], [w * .18, H * .88],
          [0, H * .94], [-w * .18, H * .88], [-w * .42, H * .68], [-w * .5 + wob, H * .38]];
        rect(-w * .5, -3, w, 3, R.occl);
        gooVolume(pts, R, w, H, 0, H * .45);
        gooFolds(p, w, -H, R, 2); gooPores(p, w, -H, R, 4);
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .12;
        g.drawImage(lightSprite(R.glow), -w * .35, H * .1, w * .7, H * .7); g.restore(); g.imageSmoothingEnabled = false;
        const n = o.drips || 3;
        for (let i = 0; i < n; i++) {
          const fx = (i / Math.max(1, n - 1) - .5) * w * .6, ph = seed + i * 2.1;
          const len = 3 + (Math.sin(t * 1.6 + ph) * .5 + .5) * H * .3 + dropWind * 6;
          const y0 = H * .82, thick = i % 2 ? 2 : 1;
          rect(fx, y0, thick, len, R.mid); rect(fx, y0, 1, len, R.skin); rect(fx + thick - 1, y0, 1, len, R.deep);
          pixelEllipse(fx + thick * .5 - .5, y0 + len, thick, thick + 1, R.mid, 1); rect(fx, y0 + len - 1, 1, 1, R.spec);
          if (Math.sin(t * .9 + ph) > .86) rect(fx, y0 + len + 3, 1, 2, R.mid);
        }
        return H;
      }
      // Big-tier goo (T4 / T5): a continuously morphing liquid outline — many animated angles and
      // curves, a true glob of Muk. Layered dark/mid/light polygons + thick pseudopod arms.
      // Big-tier glob (T4 / T5): a rounded, continuously morphing liquid mass — broad slow lobes
      // (angle-based, not per-vertex spikes) so it reads as thick Muk-like sludge with real volume.
      function gooBlob(p, w, h, o = {}) {
        const { t, seed, d } = p, R = gooRamp(d);
        const n = o.n || 20, amp = o.amp || .08, H = h * (o.tall || 1);
        const cy = -H * .5, rx = w * .5, ry = H * .5;
        const pts = [];
        for (let i = 0; i < n; i++) {
          const a = i / n * Math.PI * 2;
          const m = 1 + amp * Math.sin(t * 1.3 + a * 3 + seed) + amp * .5 * Math.sin(t * .8 + a * 5 + seed * 1.7);
          pts.push([Math.cos(a) * rx * m, cy + Math.sin(a) * ry * m]);
        }
        if (o.arms) for (let i = 0; i < o.arms; i++) {
          const side = i % 2 ? 1 : -1, ph = seed + i * 1.9, ext = Math.sin(t * .8 + ph) * .5 + .5;
          const ax = side * w * .42, ay = -H * .4, len = w * (.18 + .14 * ext);
          const ang = side > 0 ? -.15 + Math.sin(t * .6 + ph) * .2 : Math.PI + .15 + Math.sin(t * .6 + ph) * .2;
          tentacle(ax, ay, len, ang, 6, t * 1.2 + i, 3, [R.deep, R.mid, R.skin], R.rim);
        }
        gooVolume(pts, R, w, H, 0, cy);
        gooFolds(p, w, H, R, 4); gooPores(p, w, H, R, 8);
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .14;
        g.drawImage(lightSprite(R.glow), -w * .4, -H * .85, w * .8, H * .8); g.restore(); g.imageSmoothingEnabled = false;
        return H;
      }
      // 2 — GRAVE MILK (T1): a small wrong puddle, two droopy sunken eyes and a simple maw.
      function drawGraveMilk(e, cam, p) {
        const { feet, t, wind, seed, sp } = p, d = p.d;
        const squish = clamp(e.squash || 0, 0, 1) + (e.intent === 'pounce' ? wind * .3 : 0);
        const w = sp.w * (1 + squish * .4) * (p.air ? .9 : 1);
        const h = sp.h * (1 - squish * .3) * (p.air ? 1.12 : 1);
        artFrame(p, feet, () => {
          gooMass(p, w, h, { bumps: 3, tall: .9, air: p.air, vy: e.vy });
          gooDrips(p, w, h, p.air ? 3 : 2);
          const fx = Math.sin(t * .8 + seed) * 1.5;
          gooEye(-4 + fx, -h * .52, 2.2, d.eye, blinkOf(e, t, seed), 0);
          gooEye(4 + fx, -h * .52, 2.2, d.eye, blinkOf(e, t, seed + 1), 0);
          gooMaw(fx, -h * .26, 4, e.intent === 'spit' ? wind : .15, 3, d.glow);
          if (e.intent === 'spit') rect(-1, -h - 1, 3, 2, d.glow);
        });
      }
      // 3 — WICK SENTINEL: floating ribcage lantern around a burning wick-eye, trailing tendrils.
      function drawWickSentinel(e, cam, p) {
        const { feet, t, wind, breath, seed, sp } = p, d = p.d, b = d.body;
        const H = sp.h;
        artFrame(p, feet, () => {
          const cy = -H / 2 + breath;
          for (const dx of [-6, 0, 6]) tentacle(dx, cy + H * .3, 10 + Math.sin(t * 2 + dx) * 2, Math.PI / 2, 4, t * 2 + dx + seed, 3, [b[0], b[1]], d.glow);
          // ribcage
          fillPoly([[-12, cy - 6], [-8, cy - 10], [8, cy - 10], [12, cy - 6], [10, cy + 6], [-10, cy + 6]], b[0]);
          for (let i = -2; i <= 2; i++) { rect(i * 4 - 1, cy - 9, 2, 16, b[2]); rect(i * 4 - 1, cy - 9, 1, 16, b[3]); }
          rect(-12, cy - 2, 24, 2, b[1]);
          // burning wick-eye
          const fl = Math.floor(t * 18 + seed) % 3;
          pixelEllipse(0, cy, 5, 6, '#05030a', 1);
          rect(-2, cy - 3 - fl, 4, 6 + fl, d.glow); rect(-1, cy - 4 - fl, 2, 3, '#ffffff');
          eldEye(0, cy + 1, 3, d.eye, blinkOf(e, t, seed), 0);
          if (e.intent === 'volley') { rect(-1, cy - 8, 2, 3, d.glow); glyphRing(0, cy, 13 + wind * 3, 6, t * 2, d.glow, .3 + wind * .4); }
        });
      }
      // 4 — CHOIR OF ONE: ceiling-rooted throat, a ring of lips/teeth around a dark gullet.
      function drawChoirOfOne(e, cam, p) {
        const { x, t, wind, seed, sp } = p, d = p.d, b = d.body;
        const H = sp.h;
        if (e.hanging) {
          g.save(); g.translate(x, Math.round(e.y));
          const pulse = 1 + Math.sin(t * 2.5 + seed) * .08 + (e.intent === 'hymn' ? wind * .2 : 0);
          for (const dx of [-10, -5, 5, 10]) tentacle(dx, 2, 8 + Math.sin(t * 1.5 + dx) * 2, Math.PI / 2, 3, t * 1.8 + dx + seed, 2, [b[0], b[1]], d.glow);
          pixelEllipse(0, H * .5, 11 * pulse, H * .5, b[0], 1);
          pixelEllipse(0, H * .5, 9 * pulse, H * .42, b[2], 1);
          // gullet
          pixelEllipse(0, H * .55, 5 * pulse, 5, '#05030a', 1);
          // teeth ring
          for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * .3; rect(Math.cos(a) * 6 - 1, H * .55 + Math.sin(a) * 5 - 1, 2, 2, b[3]); }
          rect(-1, H * .55, 2, 2, d.glow);
          g.restore();
        } else {
          artFrame(p, p.feet, () => {
            pixelEllipse(0, -H / 2, 11, H / 2, b[0], 1);
            pixelEllipse(0, -H / 2 - 1, 9, H / 2 - 1, b[2], 1);
            pixelEllipse(0, -H * .4, 5, 4, '#05030a', 1);
            for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; rect(Math.cos(a) * 6 - 1, -H * .4 + Math.sin(a) * 4 - 1, 2, 2, b[3]); }
            eldEye(-4, -H * .7, 2, d.eye, 0, 0); eldEye(4, -H * .7, 2, d.eye, 0, 0);
          });
        }
      }
      // 5/6 — HUSK CANTOR + SUTURE SERAPH were organic one-offs; Build 61 rebuilds them (and the whole
      // infected ladder) as corrupted STEEL LEGION chassis in the HOLLOW CHOIR kit below.
      // 7 — BROOD CHANCEL (T3): a big brood goo; translucent patches show unborn young, many eyes.
      function drawBroodChancel(e, cam, p) {
        const { feet, t, wind, seed, sp } = p, d = p.d, b = d.body;
        const squish = clamp(e.squash || 0, 0, 1) + (e.intent === 'contraction' ? wind * .35 : 0);
        const w = sp.w * (1 + squish * .3) * (p.air ? .92 : 1), h = sp.h * (1 - squish * .28);
        const brood = (sx, sy) => { pixelEllipse(sx, sy + 1, 6, 7, tintMix(b[0], '#05030a', .5), 1); pixelEllipse(sx, sy, 5, 6, b[1], 1); pixelEllipse(sx - 1, sy - 1, 3, 4, b[2], 1); pixelEllipse(sx, sy + 1, 2.5, 3, b[0], 1); rect(sx - 1, sy - 1, 1, 1, d.eye); rect(sx + 1, sy - 1, 1, 1, d.eye); rect(sx - 1, sy - 2, 1, 1, '#f4fbfd'); };
        if (e.hanging) {
          artFrame(p, p.top, () => {
            const H = gooHang(p, w, h, { drips: 4 });
            for (let i = 0; i < 3; i++) brood(Math.sin(t * .5 + i * 2.2 + seed) * w * .24, H * (.36 + i * .14));
            for (const [ex, ey] of [[-w * .3, H * .5], [w * .28, H * .55], [0, H * .68]]) gooEye(ex, ey, 2.2, d.eye, blinkOf(e, t, seed + ex), 0);
            gooMaw(0, H * .74, 7, e.intent === 'drop' ? wind : .25, 5, d.glow);
          });
          return;
        }
        artFrame(p, feet, () => {
          gooMass(p, w, h, { bumps: 5, tall: 1, air: p.air, vy: e.vy });
          gooDrips(p, w, h, p.air ? 5 : 4);
          for (let i = 0; i < 3; i++) brood(Math.sin(t * .5 + i * 2.2 + seed) * w * .28, -h * (.4 + i * .12));
          for (const [ex, ey] of [[-w * .4, -h * .6], [w * .35, -h * .65], [w * .1, -h * .75], [-w * .15, -h * .3]]) gooEye(ex, ey, 2.2, d.eye, blinkOf(e, t, seed + ex), 0);
          gooMaw(0, -h * .25, 7, e.intent === 'spit' ? wind : .25, 5, d.glow);
          if (e.intent === 'contraction') glyphRing(0, -h * .5, w * .55 + 4, 10, t * 2, d.glow, .3 + wind * .4);
        });
      }
      // 8 — JAW BULWARK: a walking wall of fused jawbones; the front plate is interlocked teeth.
      function drawJawBulwark(e, cam, p) {
        const { feet, t, wind, breath, seed, face } = p, d = p.d, b = d.body;
        const crouch = e.intent === 'gnash' ? wind * 3 : e.chargeTime > 0 ? 4 : 0;
        const gnash = (e.intent === 'burst' || e.intent === 'gnash') ? Math.abs(Math.sin(t * 16)) * wind * 2 : 0;
        artFrame(p, feet, () => {
          const cy = -crouch + breath * .3;
          rect(-10, -6 + cy, 6, 6, b[0]); rect(4, -6 + cy, 6, 6, b[0]);
          rect(-9, -5 + cy, 4, 4, b[1]); rect(5, -5 + cy, 4, 4, b[1]);
          // wall body
          fillPoly([[-14, -8 + cy], [-13, -34 + cy], [13, -34 + cy], [14, -8 + cy]], b[0]);
          fillPoly([[-11, -10 + cy], [-10, -32 + cy], [10, -32 + cy], [11, -10 + cy]], b[2]);
          for (let i = 0; i < 5; i++) rect(-10, -30 + i * 5 + cy, 20, 1, b[1]);
          // fused jaw seams
          for (let i = 0; i < 4; i++) { rect(-8 + i * 5, -28 + cy, 1, 16, b[0]); rect(-7 + i * 5, -26 + cy, 2, 2, b[3]); }
          // front teeth plate (faces player)
          const tx = 11;
          for (let i = 0; i < 6; i++) { rect(tx, -30 + i * 4 + cy + (i % 2 ? gnash : -gnash), 4, 3, b[3]); rect(tx + 3, -30 + i * 4 + cy, 1, 3, b[0]); }
          rect(tx - 1, -32 + cy, 2, 24, d.glow);
          // small eyes above
          eldEye(-4, -33 + cy, 2, d.eye, blinkOf(e, t, seed), 0); eldEye(3, -33 + cy, 2, d.eye, blinkOf(e, t, seed + 1), 0);
        });
      }
      // 9 — FEVER APOSTLE (T2): a leaner, taller fever goo that bristles with short spines and lunges.
      function drawFeverApostle(e, cam, p) {
        const { feet, t, wind, seed, sp } = p, d = p.d, b = d.body;
        const crouch = e.intent === 'pounce' ? wind * 3 : 0;
        const stretch = p.air ? 3 : 0;
        const w = sp.w * (1 + (e.squash || 0) * .3) * (p.air ? .85 : 1);
        const h = sp.h * (1 - (e.squash || 0) * .25) + stretch - crouch;
        const spines = (baseY, dir, bristle) => {
          for (let i = 0; i < 5; i++) {
            const fx = (i / 4 - .5) * w * .6, ph = seed + i * 1.7, len = 5 + bristle + Math.sin(t * 3 + ph);
            const tipX = fx + Math.sin(t * 2 + ph) * 1.5, tipY = baseY + dir * len;
            pixelLine(fx, baseY, tipX, tipY, b[2], 1);            // spine body
            pixelLine(fx - 1, baseY, tipX - 1, tipY, b[3], 1);    // lit edge
            rect(tipX, tipY, 1, 1, d.glow); rect(tipX - 1, tipY, 1, 1, tintMix(d.glow, '#bfe3ee', .4));
          }
        };
        if (e.hanging) {
          artFrame(p, p.top, () => {
            const H = gooHang(p, w, h, { drips: 3 });
            spines(H * .72, 1, e.intent === 'drop' ? wind * 3 : 0);
            for (let i = 0; i < 3; i++) gooEye(-5 + i * 5, H * .52 + (i === 1 ? 3 : 0), 2, d.eye, blinkOf(e, t, seed + i), 0);
            gooMaw(0, H * .7, 5, e.intent === 'drop' ? wind : .2, 3, d.glow);
          });
          return;
        }
        artFrame(p, feet, () => {
          gooMass(p, w, h, { bumps: 4, tall: 1.15, air: p.air, vy: e.vy });
          gooDrips(p, w, h, p.air ? 4 : 3);
          spines(-h * .8, -1, e.intent === 'pounce' ? wind * 3 : 0);
          for (let i = 0; i < 3; i++) gooEye(-5 + i * 5, -h * .55 + (i === 1 ? -2 : 0), 2, d.eye, blinkOf(e, t, seed + i), 0);
          gooMaw(0, -h * .3, 5, e.intent === 'pounce' ? wind : .2, 3, d.glow);
          pixelLine(-w * .3, -h * .4, w * .2, -h * .6, d.ichor, 1);
        });
      }
      // 10 — PYRE HIEROPHANT: a crowned furnace-shrine, ember-thorn crown, molten veins.
      function drawPyreHierophant(e, cam, p) {
        const { feet, t, wind, breath, seed } = p, d = p.d, b = d.body;
        const crouch = e.chargeTime > 0 ? 4 : e.intent === 'gnash' ? wind * 3 : 0;
        const fl = Math.floor(t * 14 + seed) % 3;
        artFrame(p, feet, () => {
          const cy = -crouch + breath * .4;
          rect(-9, -8 + cy, 5, 8, b[0]); rect(4, -8 + cy, 5, 8, b[0]);
          fillPoly([[-12, -8 + cy], [-10, -30 + cy], [10, -30 + cy], [12, -8 + cy]], b[0]);
          fillPoly([[-10, -10 + cy], [-8, -28 + cy], [8, -28 + cy], [10, -10 + cy]], b[2]);
          // molten veins
          for (let i = 0; i < 3; i++) { pixelLine(-6 + i * 5, -26 + cy, -4 + i * 5, -12 + cy, d.ichor, 1); rect(-5 + i * 5, -18 + cy + fl, 2, 2, d.glow); }
          // furnace maw
          rect(-5, -20 + cy, 10, 6, '#05030a'); rect(-4, -19 + cy + fl, 8, 4, d.glow); rect(-2, -18 + cy, 4, 2, '#ffffff');
          // ember-thorn crown
          const glow = e.intent ? wind : 0;
          for (let i = -2; i <= 2; i++) { const hh = 6 + (i === 0 ? 3 : 0) + Math.round(glow * 3); rect(i * 4 - 1, -30 - hh + cy, 2, hh, b[1]); rect(i * 4 - 1, -31 - hh + cy + fl, 2, 2, d.glow); }
          eldEye(-4, -25 + cy, 2, d.eye, blinkOf(e, t, seed), 0); eldEye(4, -25 + cy, 2, d.eye, blinkOf(e, t, seed + 1), 0);
        });
      }
      // 11 — SPINE THRONE (T4): a huge regal glob of liquid — a continuously morphing outline with
      // many animated angles and curves, crowned with a throne of tall bone spines that ride the
      // moving surface. Hangs from the ceiling and can leap back up (reclimb).
      function drawSpineThrone(e, cam, p) {
        const { feet, t, wind, seed, sp } = p, d = p.d, b = d.body;
        const crouch = (e.intent === 'pounce' || e.intent === 'reclimb') ? wind * 3 : 0;
        const w = sp.w * (1 + (e.squash || 0) * .25) * (p.air ? .9 : 1);
        const h = sp.h * (1 - (e.squash || 0) * .2) + (p.air ? 3 : 0) - crouch;
        const crown = (baseY, dir, bristle) => {
          for (let i = 0; i < 7; i++) {
            const fx = (i / 6 - .5) * w * .7, ph = seed + i * 1.3;
            const ride = Math.sin(t * 1.9 + i * 2.4 + seed) * h * .06;
            const len = (i % 2 ? 12 : 16) + bristle + Math.sin(t * 1.5 + ph) * 1.5;
            const tx = fx + Math.sin(t * 1.2 + ph) * 1.5, by = baseY + dir * ride;
            fillPoly([[fx - 2, by], [tx, by + dir * len], [fx + 2, by]], b[2]);
            fillPoly([[fx - 2, by], [tx, by + dir * len], [fx - .5, by]], b[3]);   // lit left face
            pixelLine(fx + 2, by, tx, by + dir * len, b[1], 1);                    // shaded right edge
            rect(tx - 1, by + dir * len, 2, 2, d.glow); rect(tx - 1, by + dir * len, 1, 1, tintMix(d.glow, '#bfe3ee', .4));
          }
        };
        if (e.hanging) {
          artFrame(p, p.top, () => {
            const H = gooHang(p, w, h, { drips: 5 });
            crown(H * .7, 1, e.intent === 'drop' ? wind * 3 : 0);
            for (let i = 0; i < 5; i++) gooEye(-w * .28 + i * w * .14, H * .5 + (i % 2 ? 4 : 0), 2.3, d.eye, blinkOf(e, t, seed + i), 0);
            gooMaw(0, H * .72, 8, e.intent === 'drop' ? wind : .3, 6, d.glow);
          });
          return;
        }
        artFrame(p, feet, () => {
          gooBlob(p, w, h, { n: 20, amp: .08, arms: 2 });
          gooDrips(p, w, h, p.air ? 6 : 5);
          crown(-h * .78, -1, (e.intent === 'pounce' || e.intent === 'reclimb') ? wind * 3 : 0);
          for (let i = 0; i < 5; i++) gooEye(-w * .3 + i * w * .15, -h * .55 + (i % 2 ? -3 : 0), 2.3, d.eye, blinkOf(e, t, seed + i), 0);
          gooMaw(0, -h * .28, 8, (e.intent === 'pounce' || e.intent === 'reclimb') ? wind : .3, 6, d.glow);
          if (e.intent === 'reclimb') glyphRing(0, -h * .5, w * .55 + 4, 10, t * 2, d.glow, .3 + wind * .4);
        });
      }
      // 12 — OSSUARY LANCE: a towering bone cathedral, one burning eye, floating vertebrae arms.
      function drawOssuaryLance(e, cam, p) {
        const { feet, t, wind, breath, seed, phase } = p, d = p.d, b = d.body, sp = p.sp;
        artFrame(p, feet, () => {
          const cy = breath * .6, hard = phase * .5;
          // floating vertebrae arms
          for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
            const a = t * 1.2 + i * .5 + seed, ox = side * (20 + i * 3), oy = -34 + Math.sin(a) * 6 + i * 4;
            rect(ox - 3, oy + cy, 6, 4, b[0]); rect(ox - 2, oy + 1 + cy, 4, 2, b[2]); rect(ox - 1, oy + 1 + cy, 1, 1, d.glow);
          }
          // cathedral body
          fillPoly([[-16, cy], [-14, -50 + cy], [-6, -60 + cy], [6, -60 + cy], [14, -50 + cy], [16, cy]], b[0]);
          fillPoly([[-13, -2 + cy], [-11, -48 + cy], [-5, -57 + cy], [5, -57 + cy], [11, -48 + cy], [13, -2 + cy]], b[2]);
          // buttress ribs
          for (let i = 0; i < 5; i++) { rect(-12, -10 - i * 9 + cy, 24, 2, b[1]); rect(-12, -10 - i * 9 + cy, 6, 2, b[3]); }
          // lance spire
          fillPoly([[-3, -60 + cy], [0, -70 + cy - hard * 3], [3, -60 + cy]], b[3]); rect(-1, -68 + cy, 2, 4, d.glow);
          // the burning eye
          const fl = Math.floor(t * 12 + seed) % 3;
          pixelEllipse(0, -40 + cy, 7, 8, '#05030a', 1);
          rect(-3, -44 + cy - fl, 6, 8 + fl, d.glow); rect(-1, -42 + cy, 2, 4, '#ffffff');
          eldEye(0, -38 + cy, 4, d.eye, blinkOf(e, t, seed), 0);
          if (e.intent) glyphRing(0, -40 + cy, 18 + wind * 4, 10, t * 1.5, d.glow, .25 + wind * .35);
          if (phase >= 1) for (let i = 0; i < 3; i++) rect(-10 + i * 8, -52 + cy, 2, 2, d.ichor);
        });
      }
      // 13 — MOTHER BELOW (T5): the colossal goo queen, twice the mass — a vast morphing glob of
      // liquid with many animated angles and curves, thick pseudopod arms, and eyes scattered across
      // her whole body (no headpieces). The eyes drift slowly with the goo flow and blink on their own.
      function drawMotherBelow(e, cam, p) {
        const { feet, t, wind, breath, seed, phase, sp } = p, d = p.d, b = d.body;
        const squish = clamp(e.squash || 0, 0, 1);
        const w = sp.w * (1 + squish * .1) * (p.air ? .94 : 1), h = sp.h * (1 - squish * .12);
        artFrame(p, feet, () => {
          gooBlob(p, w, h, { n: 24, amp: .07, arms: 5, tall: .96 });
          gooDrips(p, w, h, p.air ? 8 : 7);
          // internal flow currents — a dark fold with a lit bevel, drifting through the mass
          for (let i = 0; i < 5; i++) {
            const ph = seed + i * 1.7;
            const x0 = -w * .32 + i * w * .16, y0 = -h * .22 + Math.sin(t * .9 + ph) * 3;
            const x1 = -w * .12 + i * w * .14, y1 = -h * .62 + Math.sin(t * .7 + ph) * 3;
            pixelLine(x0, y0, x1, y1, tintMix(b[0], '#05030a', .4), 1);
            pixelLine(x0 + 1, y0, x1 + 1, y1, b[2], 1);
          }
          // eyes everywhere: organs embedded across the body, drifting with the flow, independent blinks
          const spots = [[-.34, .42], [-.12, .3], [.14, .36], [.32, .5], [-.22, .62], [.04, .56], [.24, .68], [-.04, .78], [.38, .3], [-.4, .6]];
          spots.forEach(([fx, fy], i) => {
            const ex = fx * w + Math.sin(t * .5 + seed + i * 2.3) * w * .02;
            const ey = -h * fy + Math.cos(t * .4 + seed + i * 1.7) * h * .02;
            gooEye(ex, ey, 2.8 + (i % 3 === 0 ? 1.2 : 0), d.eye, blinkOf(e, t, seed + i * 1.3), 0);
          });
          gooMaw(0, -h * .3, 14, e.intent ? wind : .3, 9, d.glow);
          if (phase >= 1) glyphRing(0, -h * .5, w * .55 + 3, 12, t, d.glow, .2 + wind * .3);
        });
      }
      // 14 — THE CHIASM: machine-altar fused with a tar-heart; two rings turn at wrong angles.
      function drawTheChiasm(e, cam, p) {
        const { feet, t, wind, breath, seed, phase } = p, d = p.d, b = d.body, sp = p.sp;
        const machine = Math.floor((e.phaseT || 0) / 10) % 2 === 0;
        artFrame(p, feet, () => {
          const cy = breath * .6;
          // altar body
          fillPoly([[-16, cy], [-14, -44 + cy], [0, -54 + cy], [14, -44 + cy], [16, cy]], b[0]);
          fillPoly([[-12, -2 + cy], [-10, -42 + cy], [0, -50 + cy], [10, -42 + cy], [12, -2 + cy]], machine ? b[2] : b[1]);
          for (let i = 0; i < 4; i++) rect(-10, -10 - i * 9 + cy, 20, 2, b[0]);
          // the cross that does not meet
          rect(-2, -46 + cy, 4, 20, b[3]); rect(-12, -38 + cy, 10, 4, b[3]); rect(4, -34 + cy, 10, 4, b[3]);
          // tar-heart
          const pulse = 1 + Math.sin(t * 3 + seed) * .12;
          pixelEllipse(0, -26 + cy, 6 * pulse, 7 * pulse, '#05030a', 1);
          pixelEllipse(0, -26 + cy, 4 * pulse, 5 * pulse, machine ? d.glow : d.ichor, 1);
          rect(-1, -27 + cy, 2, 2, '#ffffff');
          // two counter-rotating rings at wrong angles
          const rot = t * 1.4;
          g.save(); g.globalAlpha = .8;
          for (let i = 0; i < 12; i++) { const a = rot + i * Math.PI / 6; rect(Math.cos(a) * 18 - 1, -26 + cy + Math.sin(a) * 7 - 1, 2, 2, b[3]); }
          for (let i = 0; i < 12; i++) { const a = -rot * 1.3 + i * Math.PI / 6; rect(Math.cos(a) * 15 - 1, -26 + cy + Math.sin(a) * 12 - 1, 2, 2, machine ? d.glow : d.ichor); }
          g.restore();
          if (e.intent) glyphRing(0, -26 + cy, 22 + wind * 4, 12, t * 2, d.glow, .25 + wind * .35);
        });
      }
      // 15 — THE UNCHOIR: a floating absence shaped like a throat, orbited by glyphs.
      function drawTheUnchoir(e, cam, p) {
        const { feet, t, wind, breath, seed } = p, d = p.d, b = d.body, sp = p.sp;
        artFrame(p, feet, () => {
          const cy = -sp.h / 2 + breath * 1.2;
          // orbiting glyphs
          for (let i = 0; i < 10; i++) { const a = t * 1.1 + i * Math.PI / 5; const rx = Math.cos(a) * 18, ry = Math.sin(a) * 14; rect(rx - 1, cy + ry - 1, 2, 2, i % 3 ? b[3] : d.glow); if (i % 2 === 0) pixelLine(rx * .6, cy + ry * .6, rx, cy + ry, b[2], 1); }
          // the absence: a void throat with a bright rim
          pixelEllipse(0, cy, 12, 16, b[0], 1);
          pixelEllipse(0, cy, 10, 14, '#05030a', 1);
          for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + t * .4; rect(Math.cos(a) * 10 - 1, cy + Math.sin(a) * 14 - 1, 2, 2, b[3]); }
          // inner throat rings
          pixelEllipse(0, cy + 2, 6, 8, b[1], 1); pixelEllipse(0, cy + 3, 4, 5, '#0c0716', 1);
          rect(-1, cy + 4, 2, 3, d.glow); rect(-1, cy + 4, 1, 1, '#ffffff');
          if (e.intent) glyphRing(0, cy, 22 + wind * 5, 14, t * 2, d.glow, .3 + wind * .4);
        });
      }

      // ---------- Build 57 STEEL LEGION: uninfected robot family (T1–T5). Sci-fi terminator chassis
      // that share the hull's material language — dark recess + lit top-left bevel, rivets, a cyan
      // environment glint and ambient occlusion. Indicator lamps idle dim and blaze RED when the unit
      // turns aggressive (intent / windup / charge / awareness). T4/T5 ride thrusters (hover skill).
      const MECH_RED = '#ff3b44', MECH_REDHI = '#ffa090', MECH_CYAN = '#7ff0e0', MECH_AMBER = '#ffb45a';
      function mechAggro(e) {
        const wind = e.intent ? clamp(1 - e.windup / Math.max(.001, e.windupMax || 1), 0, 1) : 0;
        const hot = (e.intent || e.chargeTime > 0 || e.volley > 0) ? .5 : 0;
        const aware = clamp((e.awareness || 0) - 1, 0, 1) * .3;
        return clamp(Math.max(hot + wind * .5, aware), 0, 1);
      }
      // Recessed indicator lamp: dark socket, dim lens at rest, blazing red + bloom when hot.
      function mechLight(x, y, r, k, col) {
        const c = col || MECH_RED;
        rect(x - r - 1, y - r - 1, r * 2 + 3, r * 2 + 3, '#05030a');
        pixelCircle(x, y, r, k < .45 ? '#40181c' : c);
        if (k >= .45) rect(x - 1, y - 1, 2, 2, MECH_REDHI);
        if (k > .55) { g.save(); g.globalCompositeOperation = 'lighter'; g.imageSmoothingEnabled = true; g.globalAlpha = Math.min(.85, (k - .55) * 1.6); g.drawImage(lightSprite(c), x - r * 3, y - r * 3, r * 6, r * 6); g.restore(); g.imageSmoothingEnabled = false; }
      }
      // Beveled armor box: recess outline, mid fill, lit top-left bevel, dark bottom-right recess.
      function mechBox(x, y, w, h, b) {
        rect(x, y, w, h, b[0]);
        rect(x + 1, y + 1, w - 2, h - 2, b[1]);
        rect(x + 1, y + 1, w - 2, 1, b[2]);
        rect(x + 1, y + 1, 1, h - 2, b[2]);
        rect(x + 1, y + h - 2, w - 2, 1, b[0]);
        rect(x + w - 2, y + 2, 1, h - 3, b[0]);
      }
      function mechRivet(x, y, b) { rect(x, y, 1, 1, b[3]); rect(x, y + 1, 1, 1, b[0]); }
      function mechPiston(x0, y0, x1, y1, w, b) {
        pixelLine(x0, y0, x1, y1, b[0], w + 1);
        pixelLine(x0, y0, x1, y1, b[2], Math.max(1, w - 1));
      }
      function mechGlint(x, y, w) { rect(x, y, w, 1, MECH_CYAN); }
      // Thruster exhaust plume (downward), k = thrust 0..1.
      function mechThrust(x, y, len, k, t) {
        if (k <= .02) return;
        const flick = Math.sin(t * 34 + x * 2) * .5 + .5;
        const L = len * (.5 + k * .7 + flick * .25);
        g.save(); g.globalCompositeOperation = 'lighter';
        fillPoly([[x - 3, y], [x + 3, y], [x + 1, y + L], [x - 1, y + L]], '#ff7a3c');
        fillPoly([[x - 2, y], [x + 2, y], [x, y + L * .65]], '#ffe08a');
        g.globalAlpha = .45; g.imageSmoothingEnabled = true; g.drawImage(lightSprite('#ff8a3c'), x - 7, y - 2, 14, L + 8);
        g.restore(); g.imageSmoothingEnabled = false;
      }
      // T1 — RIVET MK.I: light bipedal scout, cyclops optic, arm cannon. As tall as the MC (26).
      function drawRivet(e, cam, p) {
        const { feet, t, wind } = p, d = p.d, b = d.body, k = mechAggro(e);
        // Build 74: the old leg phase used the position-derived seed (eldSeed), so it jumped chaotically as
        // the Rivet walked and marched in place when idle. Drive the cycle from a STABLE per-enemy phase and
        // gate it on actual movement — planted when idle, a smooth walk cycle when moving.
        const moving = e.grounded && Math.abs(e.mvx || 0) > 6;
        const walk = t * 9 + (e.artSeed || 0);
        const bob = moving ? Math.abs(Math.sin(walk)) : 0;
        const recoil = e.volley > 0 || (e.intent && wind > .8) ? 1 : 0;
        artFrame(p, feet, () => {
          const cy = -bob;
          for (const [lx, ph] of [[-4, 0], [4, Math.PI]]) {
            const sw = moving ? Math.sin(walk + ph) * 2 : 0;
            mechPiston(lx, -11 + cy, lx + sw, -2, 2, b);
            rect(lx + sw - 2, -2, 4, 2, b[0]); rect(lx + sw - 2, -2, 4, 1, b[2]);
          }
          mechBox(-5, -14 + cy, 10, 4, b);
          mechBox(-6, -22 + cy, 12, 9, b);
          mechGlint(-5, -21 + cy, 6); mechRivet(-4, -16 + cy, b); mechRivet(3, -16 + cy, b);
          mechLight(0, -18 + cy, 2, k);
          mechBox(-7, -22 + cy, 3, 4, b);
          mechBox(-4, -26 + cy, 8, 5, b);
          mechLight(1, -24 + cy, 2, k);
          pixelLine(-2, -26 + cy, -3, -30 + cy, b[2], 1); rect(-3, -31 + cy, 1, 2, k > .5 ? MECH_RED : MECH_CYAN);
          mechBox(4 - recoil, -19 + cy, 7, 4, b); rect(10 - recoil, -18 + cy, 2, 2, b[0]);
          mechLight(11 - recoil, -17 + cy, 1, k);
        });
      }
      // T2 — PISTON MK.II: low TRACKED assault chassis with a turret torso — no legs. Wide, planted,
      // a different form factor from the biped: scrolling tread links, road wheels, sloped glacis hull,
      // a turret that scans when calm and elevates its barrel on the windup.
      function drawPiston(e, cam, p) {
        const { feet, t, wind, seed, face } = p, d = p.d, b = d.body, k = mechAggro(e);
        const moving = Math.abs(e.mvx || 0) > 6;
        const roll = ((Math.round(e.x * face * .8) % 4) + 4) % 4;
        const hum = moving ? Math.sin(t * 26 + seed) * .5 : 0;
        const recoil = e.volley > 0 ? 2 : 0;
        const elev = (e.intent === 'fan' || e.intent === 'burst') ? -Math.round(wind * 2) : 0;
        artFrame(p, feet, () => {
          const cy = hum;
          // track unit (stays planted; only the hull hums)
          rect(-13, -8, 26, 8, b[0]); rect(-12, -7, 24, 6, b[1]);
          for (let i = 0; i < 6; i++) { const lx = -12 + ((i * 4 + roll) % 24); rect(lx, -8, 2, 1, b[3]); rect(lx, -1, 2, 1, b[0]); }
          for (const wx of [-8, -1, 6]) { pixelCircle(wx, -4, 2, b[0]); rect(wx - 1, -5, 1, 1, b[2]); rect(wx - 1 + (roll % 2), -4, 1, 1, b[3]); }
          rect(-13, -8, 2, 8, b[0]); rect(11, -8, 2, 8, b[0]);
          // sloped glacis hull
          fillPoly([[-11, -8 + cy], [-9, -15 + cy], [10, -15 + cy], [12, -8 + cy]], b[0]);
          fillPoly([[-9, -9 + cy], [-8, -14 + cy], [9, -14 + cy], [10, -9 + cy]], b[1]);
          rect(-8, -14 + cy, 12, 1, b[2]); mechGlint(-7, -13 + cy, 6);
          mechRivet(-7, -11 + cy, b); mechRivet(5, -11 + cy, b);
          mechLight(8, -11 + cy, 1, k);
          // rear exhaust stack
          rect(-11, -18 + cy, 2, 4, b[0]); rect(-11, -19 + cy, 2, 1, k > .5 ? MECH_RED : b[2]);
          // turret torso
          fillPoly([[-7, -16 + cy], [-6, -26 + cy], [6, -26 + cy], [8, -16 + cy]], b[0]);
          fillPoly([[-5, -17 + cy], [-4, -25 + cy], [5, -25 + cy], [6, -17 + cy]], b[1]);
          rect(-4, -25 + cy, 9, 1, b[2]); mechGlint(-3, -24 + cy, 4);
          mechLight(-1, -20 + cy, 2, k);
          const scan = k < .45 ? Math.round(Math.sin(t * 2 + seed)) : 0;
          rect(-3 + scan, -23 + cy, 6, 2, k < .45 ? '#40181c' : MECH_RED);
          if (k >= .45) { g.save(); g.globalCompositeOperation = 'lighter'; g.imageSmoothingEnabled = true; g.globalAlpha = k * .6; g.drawImage(lightSprite(MECH_RED), -6, -26 + cy, 12, 8); g.restore(); g.imageSmoothingEnabled = false; }
          // mantlet + barrel (elevates on windup, kicks on volley)
          mechBox(6, -23 + cy + elev, 4, 4, b);
          rect(9 - recoil, -22 + cy + elev, 7, 2, b[0]); rect(9 - recoil, -22 + cy + elev, 7, 1, b[2]);
          mechLight(15 - recoil, -21 + cy + elev, 1, k);
          pixelLine(-5, -26 + cy, -6, -30 + cy, b[2], 1); rect(-6, -31 + cy, 1, 2, k > .5 ? MECH_RED : MECH_CYAN);
        });
      }
      // T3 — BULWARK MK.III: heavy TRIPOD siege walker — two braced side legs + a rear center leg carry
      // an elevated armored casemate with an angled mortar and a tall frontal shield slab (its frontal
      // armor, made visible). Legs stomp in a slow cycle; the body squats on the charge windup.
      function drawBulwark(e, cam, p) {
        const { feet, t, wind, seed } = p, d = p.d, b = d.body, k = mechAggro(e);
        const crouch = e.intent === 'gnash' ? wind * 3 : e.chargeTime > 0 ? 4 : 0;
        const step = e.grounded && Math.abs(e.mvx || 0) > 4 ? Math.sin(t * 6 + seed) : 0;
        artFrame(p, feet, () => {
          const cy = -crouch + Math.abs(step) * .8;
          // rear center leg (dark, behind the pair)
          pixelLine(0, -21 + cy, 3, -10 + cy * .5, b[0], 3);
          pixelLine(3, -10 + cy * .5, 1, -2, b[0], 3);
          rect(-1, -2, 5, 2, b[0]);
          // braced side legs: hip -> knee out -> planted foot
          for (const s of [-1, 1]) {
            const lift = (s > 0 ? Math.max(0, step) : Math.max(0, -step)) * 2;
            const hipX = s * 6, kneeX = s * 13, footX = s * 11;
            const kneeY = -12 + cy - lift * .5;
            pixelLine(hipX, -22 + cy, kneeX, kneeY, b[0], 3); pixelLine(hipX, -22 + cy, kneeX, kneeY, b[2], 1);
            pixelLine(kneeX, kneeY, footX, -2 - lift, b[0], 3); pixelLine(kneeX, kneeY, footX, -2 - lift, b[1], 1);
            rect(footX - 3, -2 - lift, 7, 2, b[0]); rect(footX - 3, -2 - lift, 7, 1, b[2]);
            mechLight(kneeX, kneeY, 1, k);
          }
          // elevated armored casemate
          fillPoly([[-14, -22 + cy], [-12, -36 + cy], [12, -36 + cy], [14, -22 + cy]], b[0]);
          fillPoly([[-12, -23 + cy], [-10, -34 + cy], [10, -34 + cy], [12, -23 + cy]], b[1]);
          fillPoly([[-10, -34 + cy], [10, -34 + cy], [8, -32 + cy], [-8, -32 + cy]], b[2]);
          mechGlint(-8, -33 + cy, 8);
          for (let i = 0; i < 2; i++) { rect(-11, -29 + i * 5 + cy, 22, 1, b[0]); mechRivet(-10, -27 + i * 5 + cy, b); mechRivet(9, -27 + i * 5 + cy, b); }
          mechLight(0, -28 + cy, 3, k);
          // recessed sensor dome
          mechBox(-3, -39 + cy, 8, 4, b); mechLight(1, -37 + cy, 1, k);
          // angled siege mortar
          pixelLine(6, -36 + cy, 12, -42 + cy, b[0], 4); pixelLine(6, -36 + cy, 12, -42 + cy, b[2], 2);
          rect(11, -44 + cy, 3, 3, b[0]); mechLight(12, -43 + cy, 1, k);
          // tall frontal shield slab (raises on the burst windup)
          const raise = e.intent === 'burst' ? wind * 2 : 0;
          mechBox(13, -34 + cy - raise, 5, 18, b); rect(17, -32 + cy - raise, 1, 14, b[3]);
          mechLight(15, -25 + cy - raise, 1, k);
          // rear heat vents
          rect(-16, -32 + cy, 2, 8, b[0]); rect(-16, -30 + cy, 1, 5, k > .5 ? MECH_RED : b[2]);
        });
      }
      // T4 — REGENT MK.IV: elite hover frame, thruster legs, heat-sink fins, crown sensors, dual cannons.
      function drawRegent(e, cam, p) {
        const { feet, t, wind, seed } = p, d = p.d, b = d.body, k = mechAggro(e);
        const hov = e.hovering ? 1 : 0;
        const bob = Math.sin(t * 3 + seed) * (hov ? 2 : 1);
        const recoil = e.volley > 0 ? 1.5 : 0;
        artFrame(p, feet, () => {
          const cy = -bob;
          for (const lx of [-7, 7]) {
            mechPiston(lx, -16 + cy, lx * 1.3, -4 + cy, 3, b);
            mechBox(lx * 1.3 - 3, -6 + cy, 6, 5, b);
            if (hov || !e.grounded) mechThrust(lx * 1.3, -1 + cy, 12, hov ? 1 : .5, t);
          }
          fillPoly([[-10, -16 + cy], [-8, -38 + cy], [8, -38 + cy], [10, -16 + cy]], b[0]);
          fillPoly([[-8, -18 + cy], [-6, -36 + cy], [6, -36 + cy], [8, -18 + cy]], b[1]);
          fillPoly([[-6, -36 + cy], [6, -36 + cy], [5, -34 + cy], [-5, -34 + cy]], b[2]);
          mechGlint(-5, -35 + cy, 6); mechLight(0, -27 + cy, 3, k);
          for (const fx of [-11, 11]) {
            fillPoly([[fx, -34 + cy], [fx + (fx > 0 ? 5 : -5), -30 + cy], [fx + (fx > 0 ? 4 : -4), -18 + cy], [fx, -20 + cy]], b[0]);
            rect(fx + (fx > 0 ? 1 : -2), -30 + cy, 1, 10, k > .5 ? MECH_RED : b[2]);
          }
          mechBox(-5, -44 + cy, 10, 7, b); mechLight(0, -41 + cy, 2, k);
          for (const cx of [-4, 0, 4]) { pixelLine(cx, -44 + cy, cx, -47 + cy, b[2], 1); rect(cx, -48 + cy, 1, 2, k > .5 ? MECH_RED : MECH_CYAN); }
          mechBox(7 - recoil, -32 + cy, 9, 3, b); mechBox(7 - recoil, -24 + cy, 9, 3, b);
          mechLight(15 - recoil, -31 + cy, 1, k); mechLight(15 - recoil, -23 + cy, 1, k);
          mechBox(-12, -38 + cy, 4, 6, b); mechBox(8, -38 + cy, 4, 6, b);
        });
      }
      // T5 — MARSHAL MK.V: command boss, thruster skirt, massive torso, shoulder cannons, command crown.
      function drawMarshal(e, cam, p) {
        const { feet, t, wind, seed } = p, d = p.d, b = d.body, k = mechAggro(e);
        const hov = e.hovering ? 1 : 0;
        const bob = Math.sin(t * 2 + seed) * (hov ? 2.5 : 1);
        const recoil = (e.volley > 0 || (e.intent === 'fan' && wind > .8)) ? 2 : 0;
        artFrame(p, feet, () => {
          const cy = -bob;
          fillPoly([[-20, -16 + cy], [20, -16 + cy], [16, -4 + cy], [-16, -4 + cy]], b[0]);
          fillPoly([[-17, -15 + cy], [17, -15 + cy], [14, -6 + cy], [-14, -6 + cy]], b[1]);
          for (const tx of [-12, -4, 4, 12]) { mechBox(tx - 3, -6 + cy, 6, 4, b); if (hov || !e.grounded) mechThrust(tx, -2 + cy, 16, hov ? 1 : .6, t); }
          mechLight(-14, -10 + cy, 1, k); mechLight(14, -10 + cy, 1, k);
          fillPoly([[-22, -18 + cy], [-20, -52 + cy], [20, -52 + cy], [22, -18 + cy]], b[0]);
          fillPoly([[-19, -20 + cy], [-17, -50 + cy], [17, -50 + cy], [19, -20 + cy]], b[1]);
          fillPoly([[-17, -50 + cy], [17, -50 + cy], [15, -47 + cy], [-15, -47 + cy]], b[2]);
          mechGlint(-15, -48 + cy, 14);
          mechBox(-12, -44 + cy, 24, 18, b);
          for (let i = 0; i < 3; i++) { mechRivet(-10, -42 + i * 6 + cy, b); mechRivet(9, -42 + i * 6 + cy, b); }
          mechLight(0, -35 + cy, 4, k);
          mechBox(-28, -52 + cy, 9, 14, b); mechBox(19, -52 + cy, 9, 14, b);
          rect(-26, -54 + cy, 5, 3, b[0]); rect(21, -54 + cy, 5, 3, b[0]);
          mechLight(-24, -46 + cy, 2, k); mechLight(24, -46 + cy, 2, k);
          mechBox(-8, -62 + cy, 16, 11, b); mechLight(0, -57 + cy, 3, k);
          for (const cx of [-6, -2, 2, 6]) { pixelLine(cx, -62 + cy, cx, -66 + cy, b[2], 1); rect(cx, -67 + cy, 1, 2, k > .5 ? MECH_RED : MECH_AMBER); }
          mechBox(18 - recoil, -40 + cy, 12, 5, b); rect(29 - recoil, -39 + cy, 3, 3, b[0]);
          mechLight(31 - recoil, -38 + cy, 1, k);
          for (const vx of [-24, 24]) { rect(vx, -44 + cy, 2, 16, b[0]); rect(vx, -42 + cy, 1, 12, k > .5 ? MECH_RED : b[2]); }
        });
      }

      // ---------- Build 57 SENTRY family (T1–T5): uninfected air watchers. Same mech material language,
      // drone silhouettes (no animal forms), cyan/amber optics that blaze RED when aggressive, anti-grav
      // hover plumes. T5 PANOPTICON is a dev-only secret boss.
      // T1 — OCULUS MK.I: small recon drone, single central optic, stub wings.
      function drawOculus(e, cam, p) {
        const { feet, t, seed } = p, d = p.d, b = d.body, k = mechAggro(e), sp = p.sp;
        const cy = -sp.h / 2 + Math.sin(t * 4 + seed) * 1.5;
        artFrame(p, feet, () => {
          fillPoly([[-13, cy - 2], [-6, cy - 4], [-6, cy + 2], [-12, cy + 3]], b[0]);
          fillPoly([[13, cy - 2], [6, cy - 4], [6, cy + 2], [12, cy + 3]], b[0]);
          rect(-12, cy - 1, 6, 1, b[2]); rect(6, cy - 1, 6, 1, b[2]);
          pixelEllipse(0, cy, 8, 7, b[0], 1); pixelEllipse(0, cy, 6, 5, b[1], 1);
          rect(-5, cy - 4, 6, 1, b[2]); mechGlint(-4, cy - 3, 4);
          mechLight(0, cy, 3, k);
          pixelLine(0, cy - 7, 0, cy - 11, b[2], 1); rect(0, cy - 12, 1, 2, k > .5 ? MECH_RED : MECH_CYAN);
          mechLight(-7, cy + 2, 1, k); mechLight(7, cy + 2, 1, k);
          mechThrust(-4, cy + 7, 5, .3, t); mechThrust(4, cy + 7, 5, .3, t);
        });
      }
      // T2 — VECTOR MK.II: twin-optic interceptor, swept wings, forward cannons.
      function drawVector(e, cam, p) {
        const { feet, t, seed } = p, d = p.d, b = d.body, k = mechAggro(e), sp = p.sp;
        const cy = -sp.h / 2 + Math.sin(t * 4.5 + seed) * 1.5;
        const recoil = e.volley > 0 ? 1 : 0;
        artFrame(p, feet, () => {
          fillPoly([[-16, cy + 2], [-7, cy - 3], [-5, cy + 1], [-13, cy + 5]], b[0]);
          fillPoly([[16, cy + 2], [7, cy - 3], [5, cy + 1], [13, cy + 5]], b[0]);
          rect(-14, cy + 1, 7, 1, b[2]); rect(7, cy + 1, 7, 1, b[2]);
          fillPoly([[-7, cy - 6], [7, cy - 6], [9, cy + 4], [-9, cy + 4]], b[0]);
          fillPoly([[-6, cy - 5], [6, cy - 5], [7, cy + 3], [-7, cy + 3]], b[1]);
          rect(-6, cy - 5, 12, 1, b[2]); mechGlint(-5, cy - 4, 6);
          mechLight(-3, cy - 2, 2, k); mechLight(3, cy - 2, 2, k);
          mechBox(8 - recoil, cy - 1, 6, 2, b); mechBox(8 - recoil, cy + 2, 6, 2, b);
          mechLight(13 - recoil, cy, 1, k);
          pixelLine(0, cy - 6, 0, cy - 10, b[2], 1); rect(0, cy - 11, 1, 2, k > .5 ? MECH_RED : MECH_CYAN);
          mechThrust(-5, cy + 5, 6, .35, t); mechThrust(5, cy + 5, 6, .35, t);
        });
      }
      // T3 — PRISM MK.III: armored hexagonal hull, central optic, side sensor pods.
      function drawPrism(e, cam, p) {
        const { feet, t, seed } = p, d = p.d, b = d.body, k = mechAggro(e), sp = p.sp;
        const cy = -sp.h / 2 + Math.sin(t * 3.5 + seed) * 1.5;
        artFrame(p, feet, () => {
          fillPoly([[-12, cy - 6], [0, cy - 11], [12, cy - 6], [12, cy + 6], [0, cy + 11], [-12, cy + 6]], b[0]);
          fillPoly([[-10, cy - 5], [0, cy - 9], [10, cy - 5], [10, cy + 5], [0, cy + 9], [-10, cy + 5]], b[1]);
          fillPoly([[-10, cy - 5], [0, cy - 9], [10, cy - 5], [8, cy - 4], [0, cy - 7], [-8, cy - 4]], b[2]);
          mechGlint(-6, cy - 6, 6);
          for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6; pixelLine(Math.cos(a) * 6, cy + Math.sin(a) * 6, Math.cos(a) * 11, cy + Math.sin(a) * 9, b[0], 1); }
          mechRivet(-8, cy - 2, b); mechRivet(8, cy - 2, b);
          mechLight(0, cy, 4, k);
          mechBox(-16, cy - 2, 4, 4, b); mechBox(12, cy - 2, 4, 4, b);
          mechLight(-14, cy, 1, k); mechLight(14, cy, 1, k);
          mechThrust(-6, cy + 11, 6, .35, t); mechThrust(6, cy + 11, 6, .35, t);
        });
      }
      // T4 — HALO MK.IV: multi-optic halo ring, central core, orbiting sensor pods.
      function drawHalo(e, cam, p) {
        const { feet, t, seed } = p, d = p.d, b = d.body, k = mechAggro(e), sp = p.sp;
        const cy = -sp.h / 2 + Math.sin(t * 3 + seed) * 2;
        artFrame(p, feet, () => {
          pixelEllipse(0, cy, 17, 13, b[0], 1); pixelEllipse(0, cy, 15, 11, '#05030a', 1);
          pixelEllipse(0, cy, 14, 10, b[1], 1); pixelEllipse(0, cy, 11, 8, '#05030a', 1);
          for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + t * .5; rect(Math.cos(a) * 14 - 1, cy + Math.sin(a) * 10 - 1, 2, 2, i % 3 ? b[2] : (k > .5 ? MECH_RED : MECH_CYAN)); }
          pixelEllipse(0, cy, 7, 6, b[0], 1); pixelEllipse(0, cy, 5, 4, b[1], 1);
          mechLight(0, cy, 3, k);
          for (const a of [0, Math.PI * 2 / 3, Math.PI * 4 / 3]) {
            const ox = Math.cos(a + t * .8) * 14, oy = cy + Math.sin(a + t * .8) * 10;
            mechBox(ox - 2, oy - 2, 4, 4, b); mechLight(ox, oy, 1, k);
          }
          mechGlint(-5, cy - 5, 5);
          mechThrust(-7, cy + 13, 7, .4, t); mechThrust(7, cy + 13, 7, .4, t);
        });
      }
      // T5 — PANOPTICON MK.V (dev-only secret boss): a giant ring of watching optics around a core eye.
      function drawPanopticon(e, cam, p) {
        const { feet, t, seed } = p, d = p.d, b = d.body, k = mechAggro(e), sp = p.sp;
        const cy = -sp.h / 2 + Math.sin(t * 2 + seed) * 2;
        artFrame(p, feet, () => {
          pixelEllipse(0, cy, 28, 22, b[0], 1); pixelEllipse(0, cy, 25, 19, '#05030a', 1);
          pixelEllipse(0, cy, 23, 17, b[1], 1); pixelEllipse(0, cy, 17, 13, '#05030a', 1);
          for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + t * .3; mechLight(Math.cos(a) * 21, cy + Math.sin(a) * 15, 2, k); }
          pixelEllipse(0, cy, 12, 10, b[0], 1); pixelEllipse(0, cy, 10, 8, b[1], 1);
          rect(-8, cy - 7, 10, 1, b[2]); mechGlint(-6, cy - 6, 6);
          mechLight(0, cy, 5, k);
          for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + t * .5; pixelLine(Math.cos(a) * 12, cy + Math.sin(a) * 9, Math.cos(a) * 22, cy + Math.sin(a) * 16, b[0], 1); }
          for (const cx of [-10, 0, 10]) { pixelLine(cx, cy - 22, cx, cy - 27, b[2], 1); rect(cx, cy - 28, 1, 2, k > .5 ? MECH_RED : MECH_CYAN); }
          mechThrust(-12, cy + 22, 9, .5, t); mechThrust(0, cy + 24, 9, .5, t); mechThrust(12, cy + 22, 9, .5, t);
        });
      }

      // ---------- Build 61 HOLLOW CHOIR: corruption kit. The infected reuse the STEEL LEGION chassis,
      // but a scoped colour remap turns every lamp / thruster sickly, and a goo-kit overgrowth of
      // flesh, wrong eyes and tendrils makes them read as consumed rather than merely repainted. ------
      function corruptLamps(d) {
        const glow = d.glow, hi = tintMix(glow, '#ffffff', .55), dim = tintMix(glow, '#05030a', .72);
        return { '#7ff0e0': glow, '#ffb45a': glow, '#ff3b44': '#ff4636', '#ffa090': hi, '#40181c': dim,
          '#ff7a3c': glow, '#ffe08a': hi, '#ff8a3c': glow };
      }
      function gooGrow(p, x, y, r, R) {
        const pts = [];
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, m = 1 + .18 * Math.sin(p.t * 2 + i * 1.7 + p.seed); pts.push([x + Math.cos(a) * r * m, y + Math.sin(a) * r * m]); }
        gooVolume(pts, R, r * 2, r * 2, x, y);
      }
      function corruptionOverlay(e, cam, p, tier) {
        const { feet, t, seed, sp } = p, d = p.d, R = gooRamp(d);
        const W = sp.w, H = sp.h, k = mechAggro(e), cy = -H * .5;
        artFrame(p, feet, () => {
          g.save(); g.globalCompositeOperation = 'lighter'; g.imageSmoothingEnabled = true;
          g.globalAlpha = clamp(.12 + k * .18 + Math.sin(t * 2.4 + seed) * .04, 0, .5);
          g.drawImage(lightSprite(d.glow), -W * .7, cy - H * .6, W * 1.4, H * 1.2);
          g.restore(); g.imageSmoothingEnabled = false;
          // Build 75: the orbiting glyph ring is gone ("not for me"). Infected units now wear a living
          // corruption signature: a column of rising spore motes that drift and fade, plus an occasional
          // glitch scanline across the chassis. The stable artSeed varies count, spread, drift speed and
          // phase, so every infected reads as clearly corrupted AND visually distinct from its peers.
          const hs = seed | 0;
          const motes = 3 + tier + (hs % 2);
          const riseSpd = .5 + (hs % 3) * .13;
          for (let i = 0; i < motes; i++) {
            const ph = hs * .37 + i * 1.7;
            const cycle = (t * riseSpd + ph) % 1;                 // 0..1 looping rise
            const mx = Math.sin(ph * 2.1) * W * .42 + Math.sin(t * 1.3 + ph) * 2;
            const my = cy + H * .22 - cycle * (H * .95);          // rise from mid-body upward
            const a = (1 - cycle) * (.45 + k * .3);
            if (a <= .03) continue;
            g.globalAlpha = a;
            const sz = cycle < .28 ? 2 : 1;
            rect(mx - (sz >> 1), my, sz, sz, i % 4 === 0 ? '#ffffff' : d.glow);
          }
          g.globalAlpha = 1;
          // Corruption glitch: a thin scanline briefly flickers across the body (deterministic per seed).
          if (Math.sin(t * 7 + seed * 3) > .9) {
            g.globalAlpha = .3 + k * .25;
            const gy = cy + Math.sin(t * 23 + seed) * H * .3;
            rect(-W * .5, gy, W, 1, d.glow);
            rect(-W * .5 + 2, gy + 1, W * .55, 1, '#ffffff');
            g.globalAlpha = 1;
          }
          const growths = 1 + tier;
          for (let i = 0; i < growths; i++) {
            const a = seed * .7 + i * 2.4, gx = Math.cos(a) * W * .34, gy = cy + Math.sin(a * 1.7) * H * .3;
            gooGrow(p, gx, gy, W * (.1 + .04 * ((i + tier) % 3)), R);
          }
          for (let i = 0; i < tier; i++) {
            const a = seed * 1.3 + i * 2.1, ex = Math.cos(a) * W * .26, ey = cy + Math.sin(a) * H * .2;
            gooEye(ex, ey, 1.6 + tier * .3, d.eye, blinkOf(e, t, seed + i * 3), 0);
          }
          if (tier >= 2) for (let i = 0; i < tier - 1; i++) {
            const side = i % 2 ? 1 : -1;
            tentacle(side * W * .3, cy + H * .12, W * (.28 + .08 * i), side > 0 ? -.3 : Math.PI + .3, 5, t * 1.2 + i, 3, [d.body[0], d.body[1], R.skin], d.glow);
          }
          const feetY = e.y + H, clear = Math.max(0, surfaceBelow(e.x, feetY).y - feetY);
          if (clear > 2 || sp.air) {
            const len = Math.min(3 + (Math.sin(t * 1.6 + seed) * .5 + .5) * H * .2, sp.air ? H * .3 : clear);
            rect(-W * .1, cy + H * .4, 1, len, d.ichor); rect(W * .15, cy + H * .35, 1, len * .7, R.mid);
          }
        });
      }
      function drawInfectedMech(e, cam, p, baseDraw, tier) {
        const d = p.d;
        if (!d.lamps) d.lamps = corruptLamps(d);
        corruptMap = d.lamps;
        try { baseDraw(e, cam, p); } finally { corruptMap = null; }
        corruptionOverlay(e, cam, p, tier);
      }
      const drawHusk = (e, cam, p) => drawInfectedMech(e, cam, p, drawRivet, 1);
      const drawHuskCantor = (e, cam, p) => drawInfectedMech(e, cam, p, drawPiston, 2);
      const drawOssuary = (e, cam, p) => drawInfectedMech(e, cam, p, drawBulwark, 3);
      const drawPyre = (e, cam, p) => drawInfectedMech(e, cam, p, drawRegent, 4);
      const drawDirge = (e, cam, p) => drawInfectedMech(e, cam, p, drawOculus, 1);
      const drawSutureSeraph = (e, cam, p) => drawInfectedMech(e, cam, p, drawVector, 2);
      const drawThrenody = (e, cam, p) => drawInfectedMech(e, cam, p, drawPrism, 3);
      const drawRequiem = (e, cam, p) => drawInfectedMech(e, cam, p, drawHalo, 4);
      const drawVigil = (e, cam, p) => drawInfectedMech(e, cam, p, drawPanopticon, 5);
      // THE CHIASM (amalgam, T5): a brand-new fused model — half broken command chassis, half consuming
      // goo mass, a central maw, a crown of mismatched eyes, thruster skirt and counter-rotating rings.
      function drawAmalgam(e, cam, p) {
        const { feet, t, wind, breath, seed } = p, d = p.d, b = d.body, R = gooRamp(d);
        const k = mechAggro(e), pulse = 1 + Math.sin(t * 3 + seed) * .1, hov = e.hovering ? 1 : 0;
        if (!d.lamps) d.lamps = corruptLamps(d);
        corruptMap = d.lamps;
        artFrame(p, feet, () => {
          const cy = breath * .6;
          for (const tx of [-16, -5, 6, 17]) { mechBox(tx - 3, -8 + cy, 6, 5, b); mechThrust(tx, -3 + cy, 14, .6 + hov * .4, t); }
          fillPoly([[-22, -14 + cy], [-20, -50 + cy], [-2, -54 + cy], [-2, -12 + cy]], b[0]);
          fillPoly([[-19, -16 + cy], [-17, -48 + cy], [-4, -51 + cy], [-4, -14 + cy]], b[1]);
          mechGlint(-16, -46 + cy, 8);
          for (let i = 0; i < 3; i++) { mechRivet(-16, -40 + i * 9 + cy, b); rect(-18, -36 + i * 9 + cy, 12, 1, b[0]); }
          mechLight(-11, -30 + cy, 3, k);
          const mass = [];
          for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, m = 1 + .1 * Math.sin(t * 1.3 + a * 3 + seed); mass.push([12 + Math.cos(a) * 11 * m, -32 + cy + Math.sin(a) * 20 * m]); }
          gooVolume(mass, R, 22, 40, 12, -32 + cy); gooPores(p, 22, 44, R, 6);
          gooMaw(0, -28 + cy, 8 * pulse, (e.intent ? wind : .2) + .2, 6, d.glow);
          gooEye(-10, -48 + cy, 3, d.eye, blinkOf(e, t, seed), 0);
          gooEye(8, -50 + cy, 2.4, d.eye, blinkOf(e, t, seed + 2), 0);
          gooEye(14, -40 + cy, 2, d.eye, blinkOf(e, t, seed + 4), 0);
          gooEye(-4, -42 + cy, 1.8, d.eye, blinkOf(e, t, seed + 6), 0);
          for (let i = 0; i < 3; i++) { const side = i % 2 ? 1 : -1; tentacle(side * 14, -12 + cy, 16 + i * 3, side > 0 ? .4 : Math.PI - .4, 6, t * 1.1 + i, 3, [b[0], R.mid, R.skin], d.glow); }
          const rot = t * 1.4;
          g.save(); g.globalAlpha = .7;
          for (let i = 0; i < 12; i++) { const a = rot + i * Math.PI / 6; rect(Math.cos(a) * 24 - 1, -28 + cy + Math.sin(a) * 8 - 1, 2, 2, b[3]); }
          for (let i = 0; i < 12; i++) { const a = -rot * 1.3 + i * Math.PI / 6; rect(Math.cos(a) * 20 - 1, -28 + cy + Math.sin(a) * 13 - 1, 2, 2, d.glow); }
          g.restore();
          if (e.intent) glyphRing(0, -28 + cy, 26 + wind * 4, 12, t * 2, d.glow, .25 + wind * .35);
        });
        corruptMap = null;
      }

      const ELD_DRAW = {
        robot: drawRivet, enforcer: drawPiston, slime: drawGraveMilk, sentry: drawOculus, ceiling: drawChoirOfOne,
        sentry2: drawVector, sentry3: drawPrism, sentry4: drawHalo, sentryBoss: drawPanopticon,
        husk: drawHusk, infected: drawHuskCantor, ossuary: drawOssuary, pyre: drawPyre,
        dirge: drawDirge, infectedSentry: drawSutureSeraph, threnody: drawThrenody, requiem: drawRequiem, vigil: drawVigil,
        bigslime: drawBroodChancel, warden: drawBulwark,
        hunter: drawFeverApostle, wardenPrime: drawRegent, alphaHunter: drawSpineThrone,
        foreman: drawMarshal, tarmother: drawMotherBelow, amalgam: drawAmalgam, nullCantor: drawTheUnchoir
      };

      // ---------- telegraphs: every pattern shows its intent before it fires ----------
      function eldTelegraph(e, cam, p) {
        const d = p.d, sp = p.sp, glow = d.glow;
        const k = e.intent ? clamp(1 - e.windup / Math.max(.001, e.windupMax || 1), 0, 1) : 0;
        const it = e.intent;
        if ((it === 'fan' || it === 'burst' || it === 'cross' || it === 'volley' || it === 'spore') && e.aimLock) {
          const n = it === 'cross' ? 5 : it === 'fan' && (e.species === 'wardenPrime' || e.kind === 'boss') ? 5 : it === 'spore' && sp.tier >= 3 ? 5 : 3;
          drawAimFan(e.aimLock, cam, n, it === 'cross' ? .22 : it === 'spore' ? .16 : .12, glow, .5 + k * .3, 132);
        }
        if ((it === 'toll' || it === 'pyre') && e.lob) { drawLobArc(e.x + (e.dir || 1) * 12, e.y + 10, e.lob, cam, glow, e.lobs ? .2 : 0); drawLobTarget(e.x + (e.dir || 1) * 12, e.y + 10, e.lob, cam, glow); }
        // Goo spit fires from the mouth (e.x, e.y+4) — draw the arc + landing target from that exact point.
        if (it === 'spit' && e.lob) { drawLobArc(e.x, e.y + 4, e.lob, cam, glow, 0); drawLobTarget(e.x, e.y + 4, e.lob, cam, glow); }
        if (it === 'spit' && e.lobs) for (const lob of e.lobs) drawLobArc(e.x, e.y + 4, lob, cam, glow, 0);
        if (it === 'crossbells' && e.lobs) for (const s of e.lobs) { drawLobArc(s.sx, s.sy, s.lob, cam, glow, 0); drawLobTarget(s.sx, s.sy, s.lob, cam, glow); }
        if (it === 'gnash' || e.chargeTime > 0) drawMachineChargeLane(e, cam, glow);
        if ((it === 'verdict' || it === 'rain') && e.rainPlan) {
          g.save(); g.globalAlpha = .3 + k * .4;
          for (const lane of e.rainPlan.lanes) { const lx = lane.x - cam; for (let y = SHOT_TOP + 4; y < FLOOR - 4; y += 7) rect(lx, y, 2, 4, glow); rect(lx - 2, FLOOR - 4, 5, 2, '#ffffff'); }
          g.restore();
        }
        if (it === 'hymn' && e.hymnPlan) {
          g.save(); g.globalAlpha = .3 + k * .4;
          for (const lx0 of e.hymnPlan) { const lx = lx0 - cam; for (let y = e.y + sp.h + 2; y < FLOOR - 4; y += 7) rect(lx, y, 2, 3, glow); }
          g.restore();
        }
        if (it === 'drop' && e.hanging) {
          // ceiling-goo drop tell: a dashed lane from the blob to the floor + a landing marker.
          g.save(); g.globalAlpha = .3 + k * .45;
          for (let y = e.y + sp.h + 2; y < FLOOR - 4; y += 7) rect(p.x, y, 2, 3, glow);
          rect(p.x - 3, FLOOR - 4, 7, 2, '#ffffff');
          g.restore();
        }
        if (it === 'halo' || it === 'contraction' || it === 'wail' || it === 'ring' || it === 'schism' || it === 'spiral' || it === 'mine' || it === 'reclimb') {
          glyphRing(p.x, p.cy, sp.w * .6 + 6 + k * 5, 10, p.t * 2, glow, .25 + k * .45);
        }
      }

      ELDRITCH.render = function (e, cam) {
        const sp = SPECIES[e.species]; if (!sp || !sp.eld) return;
        const p = eldPose(e, cam);
        eldScenery(p, cam);
        eldGlow(p, cam);
        const alpha = e.deathK ? Math.max(.08, 1 - e.deathK * .6) : 1;
        g.save(); g.globalAlpha = alpha;
        (ELD_DRAW[e.species] || drawPaleAugur)(e, cam, p);
        if (p.open > 0 && sp.kind !== 'boss') { g.save(); g.globalAlpha = Math.min(.7, p.open * 2); rect(p.x - 7, p.feet - sp.h - 2, 14, 1, p.d.glow); g.restore(); }
        g.restore();
        if (!e.dying) eldTelegraph(e, cam, p);
      };

      // ---------- enemy bullet archetypes ----------
      ELDRITCH.drawBullet = function (b, cam) {
        const cx = b.x + b.w / 2 - cam, cy = b.y + b.h / 2, col = b.glow || '#ff9a4d';
        const ux = b.dirX ?? (Math.sign(b.vx) || 1), uy = b.dirY ?? 0;
        const nx = -uy, ny = ux;
        const P = (dd, off) => [cx + ux * dd + nx * off, cy + uy * dd + ny * off];
        g.save(); g.globalCompositeOperation = 'lighter'; g.imageSmoothingEnabled = true;
        g.globalAlpha = .4; g.drawImage(lightSprite(col), cx - 10, cy - 10, 20, 20);
        g.restore(); g.imageSmoothingEnabled = false;
        const flick = Math.floor((b.age || 0) * 24) % 2;
        if (b.shape === 'shard' || b.shape === 'rain') {
          fillPoly([P(7, 0), P(1, 2.5), P(-7, 1.5), P(-9, 0), P(-7, -1.5), P(1, -2.5)], '#05030a');
          fillPoly([P(6, 0), P(1, 1.5), P(-6, 1), P(-7, 0), P(-6, -1), P(1, -1.5)], col);
          fillPoly([P(5, 0), P(2, .6), P(-3, .4), P(-3, -.4), P(2, -.6)], '#f4ecd8');
          const [tx, ty] = P(6, 0); rect(tx - 1, ty - 1, 2, 2, '#ffffff');
        } else if (b.shape === 'bell') {
          fillPoly([[cx - 5, cy + 4], [cx - 4, cy - 4], [cx + 4, cy - 4], [cx + 5, cy + 4]], '#05030a');
          fillPoly([[cx - 4, cy + 3], [cx - 3, cy - 3], [cx + 3, cy - 3], [cx + 4, cy + 3]], col);
          rect(cx - 4, cy + 3, 8, 1, '#f4ecd8'); rect(cx - 1, cy + 4, 2, 2, '#05030a'); rect(cx - 1, cy - 2, 2, 2, '#ffffff');
        } else if (b.shape === 'wave') {
          const waveY = b.waveY || FLOOR, dir = Math.sign(b.vx) || 1, ph = Math.floor(b.age * 20) % 3;
          fillPoly([[cx - dir * 8, waveY], [cx + dir * 7, waveY], [cx + dir * 4, waveY - 10 - ph], [cx - dir * 2, waveY - 6]], '#05030a');
          fillPoly([[cx - dir * 6, waveY], [cx + dir * 5, waveY], [cx + dir * 3, waveY - 8 - ph], [cx - dir * 1, waveY - 4]], col);
          for (let i = 0; i < 3; i++) rect(cx + dir * (i * 3 - 2), waveY - 9 - ph + i, 2, 3, '#f4ecd8');
        } else if (b.shape === 'mine') {
          const k = 1 - (b.mine / (b.mineMax || 1));
          pixelCircle(cx, cy, 5, '#05030a'); pixelCircle(cx, cy, 4, col); pixelCircle(cx, cy, 2, flick ? '#ffffff' : '#f4ecd8');
          g.save(); g.globalAlpha = .4 + k * .4;
          for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + b.age * 3; rect(cx + Math.cos(a) * (7 + k * 5) - 1, cy + Math.sin(a) * (7 + k * 5) - 1, 2, 2, col); }
          g.restore();
        } else if (b.shape === 'spore') {
          pixelCircle(cx, cy, 5, '#05030a');
          pixelCircle(cx, cy, 4, col);
          pixelCircle(cx, cy - 1, 2.5, tintMix(col, '#ffffff', .4));
          rect(cx - 1, cy + 3, 2, 3, col); rect(cx - 1, cy + 6, 1, 2, tintMix(col, '#05030a', .4));
          rect(cx - 1, cy - 2, 1, 1, '#ffffff');
        } else { // orb / wisp
          pixelCircle(cx, cy, 5, '#05030a');
          pixelCircle(cx, cy, 4, col);
          pixelCircle(cx, cy, 2, '#0c0716');
          rect(cx - 1, cy - 1, 2, 2, flick ? '#ffffff' : col);
          if (b.shape === 'wisp') { g.save(); g.globalAlpha = .5; for (let i = 1; i <= 3; i++) rect(cx - ux * i * 4 - 1, cy - uy * i * 4 - 1 + Math.sin(b.age * 7 - i) * 2, 2, 2, col); g.restore(); }
        }
        // Build 72: ring-volley bullets shed a short twin-mote trail in the foe's glow, so a whole ring
        // reads as one coherent signature distinct from single shots.
        if (b.ringSig) { g.save(); g.globalAlpha = .45; for (let i = 1; i <= 2; i++) rect(cx - ux * i * 5 - 1, cy - uy * i * 5 - 1, 2, 2, col); g.restore(); }
      };

      // ---------- ?dev=mobs catalog: the active roster (retired species hidden), name + dimensions.
      // Oversized mobs (the 2x T5 boss) are scaled to fit their cell; all others render native scale. ----------
      function eldCatalogMock(key) {
        const sp = SPECIES[key];
        return { species: key, x: 0, y: 0, dir: 1, grounded: true, surface: null, hanging: !!sp.ceiling,
          intent: null, windup: 0, windupMax: 1, squash: 0, phase: 0, phaseT: 0, awareness: 1, openT: 0,
          chargeTime: 0, dying: false, deathK: 0, hitT: 0 };
      }
      // Build 61: the roster outgrew one screen, so the catalog pages (10 per page). Tap advances the
      // page; after the last page it wraps and switches deck. catalogPage is shared with the tap handler.
      let catalogPage = 0;
      const CATALOG_COLS = 5, CATALOG_PER_PAGE = 10;
      const catalogKeys = () => Object.keys(SPECIES).filter(k => !SPECIES[k].retired);
      ELDRITCH.catalogPages = () => Math.max(1, Math.ceil(catalogKeys().length / CATALOG_PER_PAGE));
      ELDRITCH.catalog = function () {
        const W = scene.width, cols = CATALOG_COLS, cell = 84, gap = 6;
        const startX = Math.round((W - (cols * cell + (cols - 1) * gap)) / 2);
        rect(0, 0, W, scene.height, '#0c0a14');
        const keys = catalogKeys(), pages = ELDRITCH.catalogPages();
        catalogPage = clamp(catalogPage, 0, pages - 1);
        const pageKeys = keys.slice(catalogPage * CATALOG_PER_PAGE, (catalogPage + 1) * CATALOG_PER_PAGE);
        label(`THE CHOIR BELOW (${keys.length}) - ${deckTheme.toUpperCase()} DECK - Build ${BUILD} - page ${catalogPage + 1}/${pages} - tap: next`, startX, 11, '#e8e4d9', 5);
        pageKeys.forEach((key, i) => {
          const sp = SPECIES[key], cx = startX + (i % cols) * (cell + gap), cy = 18 + Math.floor(i / cols) * (cell + 16);
          rect(cx, cy, cell, cell, '#16121f');
          rect(cx, cy, cell, 1, '#241c30');
          const mock = eldCatalogMock(key);
          const feetY = cy + cell - 10;
          const sc = Math.min(1, (cell - 10) / sp.w, (cell - 10) / sp.h);
          mock.x = 0; mock.y = -sp.h;
          const p = eldPose(mock, 0); p.face = 1;
          g.save();
          g.translate(cx + cell / 2, feetY); g.scale(sc, sc);
          (ELD_DRAW[key] || drawPaleAugur)(mock, 0, p);
          g.restore();
          label(`${sp.name}`, cx + 2, cy + cell + 7, sp.glow, 4.5);
          label(`T${sp.tier} ${sp.w}x${sp.h}`, cx + 2, cy + cell + 13, '#8a8298', 4);
        });
      };

      // ---------- Build 67: player-facing Index (enemies + weapons with stats) ----------
      // Bake a real sprite thumbnail offscreen by redirecting the shared draw helpers to a small canvas.
      const speciesIconCache = new Map();
      function speciesIcon(key) {
        if (speciesIconCache.has(key)) return speciesIconCache.get(key);
        const sp = SPECIES[key], size = 80;
        const cv = document.createElement('canvas'); cv.width = size; cv.height = size;
        const c = cv.getContext('2d');
        const mock = eldCatalogMock(key);
        const sc = Math.min(2, (size - 10) / sp.w, (size - 10) / sp.h);
        mock.x = 0; mock.y = -sp.h;
        const p = eldPose(mock, 0); p.face = 1;
        withContext(c, () => {
          c.save();
          c.translate(size / 2, size - 8); c.scale(sc, sc);
          (ELD_DRAW[key] || drawPaleAugur)(mock, 0, p);
          c.restore();
        });
        const url = typeof cv.toDataURL === 'function' ? cv.toDataURL('image/png') : '';
        speciesIconCache.set(key, url);
        return url;
      }
      // Active roster (retired hidden, mode-aware). Secrets = dev-only/test species; revealed only in Dev Mode.
      const indexEnemyKeys = () => Object.keys(SPECIES).filter(k => !SPECIES[k].retired);
      const indexWeaponKeys = () => Object.keys(WEAPONS).filter(k => WEAPONS[k].ready);
      const enemySecret = sp => !!(sp.testOnly || sp.provisional);
      const weaponSecret = w => !!w.secret;
      // Build 70: a real THREAT rating that varies WITHIN a tier (HP is tier-shared, so danger flags drive it).
      // Used both for the 1–5 pip display and as the secondary sort key under tier.
      function enemyThreatScore(sp) {
        let s = sp.tier;
        if (sp.kind === 'boss') s += 2;
        if (sp.armored) s += 0.6;
        if (sp.hover) s += 0.4;
        if (sp.hunter) s += 0.5;
        if (sp.big) s += 0.5;
        if (sp.doubleLeap) s += 0.3;
        if (sp.infected) s += 0.25;
        if (sp.air) s += 0.15;
        if (sp.ceilDrop) s += 0.15;
        return s + sp.hp / 1000; // HP breaks ties (e.g. the T5 bosses)
      }
      function enemyStats(key) {
        const sp = SPECIES[key];
        const type = sp.kind === 'boss' ? 'BOSS' : sp.air ? 'AIR' : sp.kind === 'slime' ? 'GOO' : sp.kind === 'ceiling' ? 'CEILING' : 'GROUND';
        const score = enemyThreatScore(sp);
        return { name: sp.name, tier: sp.tier, hp: sp.hp, w: sp.w, h: sp.h, type, infected: !!sp.infected, glow: sp.glow, secret: enemySecret(sp), threat: clamp(Math.round(score), 1, 5), threatScore: score };
      }
      // Grounded in the gun tables: dmg/range are the explicit multipliers vs Red; rate is a 1-5 pip
      // rating from fireCd; heat is per-shot cost (beams flow continuously). Secrets gated like enemies.
      const WEAPON_INDEX = {
        red: { type: 'BOLT', dmg: 1.00, range: 1.00, rate: 4, heat: 1 },
        heat: { type: 'BEAM', dmg: 1.00, range: 1.00, rate: 0, heat: 0, beam: true },
        spark: { type: 'SPREAD', dmg: 1.05, range: 0.60, rate: 3, heat: 2 },
        arc: { type: 'CHAIN', dmg: 0.46, range: 0.80, rate: 0, heat: 0, beam: true },
        acid: { type: 'PUDDLE', dmg: 0.90, range: 0.65, rate: 3, heat: 1.5 },
        plasma: { type: 'HOMING', dmg: 0.80, range: 0.90, rate: 3, heat: 2 },
        rainbow: { type: 'RICOCHET', dmg: 0.80, range: 1.00, rate: 5, heat: 1 },
        void: { type: 'ORB', dmg: 4.00, range: 0.60, rate: 1, heat: 5 }
      };
      function weaponStats(key) {
        const w = WEAPONS[key], s = WEAPON_INDEX[key] || {};
        return { name: w.name, line: w.line, color: w.color, light: w.light, dark: w.dark, type: s.type || 'GUN', dmg: s.dmg ?? 1, range: s.range ?? 1, rate: s.rate ?? 3, heat: s.heat ?? 1, beam: !!s.beam, secret: weaponSecret(w) };
      }
      // Build 69: draw the selected enemy LIVE into the Index detail canvas each frame. eldPose reads visualTime,
      // so the sprite breathes/twitches/glows exactly as in-game. Reads the controller's indexTab/indexSel.
      let indexMock = null, indexMockKey = null;
      function renderIndexDetail() {
        if (indexTab !== 'enemies' || !indexSel) return;
        const cv = document.getElementById('indexDetailCanvas');
        if (!cv || cv.hidden) return;
        const sp = SPECIES[indexSel];
        if (!sp || (enemySecret(sp) && !dev.on)) return;
        const ctx = cv.getContext('2d');
        const W = cv.width, H = cv.height;
        ctx.clearRect(0, 0, W, H);
        ctx.imageSmoothingEnabled = false;
        if (indexMockKey !== indexSel) { indexMock = eldCatalogMock(indexSel); indexMockKey = indexSel; }
        const sc = Math.min((W - 24) / sp.w, (H - 28) / sp.h, 7);
        indexMock.x = 0; indexMock.y = -sp.h;
        const p = eldPose(indexMock, 0); p.face = 1;
        withContext(ctx, () => {
          ctx.save();
          ctx.translate(W / 2, H - 14);
          ctx.scale(sc, sc);
          (ELD_DRAW[indexSel] || drawPaleAugur)(indexMock, 0, p);
          ctx.restore();
        });
      }
