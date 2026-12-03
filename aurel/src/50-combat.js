      function enemyCenter(e) {
        const b = enemyBox(e);
        return [b.x + b.w / 2, b.y + b.h / 2];
      }
      function updateArc(dt) {
        const p = game.player;
        const dir = explicitAim() || { x: p.face, y: 0 };
        trackAim(p, dir);
        p.aim = 1;
        const ox = p.x + p.w / 2 + p.face * 4 + dir.x * 14;
        const oy = p.y + 8 + dir.y * 13;
        const cone = Math.cos(40 * Math.PI / 180);
        const awake = game.enemies.filter(e => e.alive && enemyDarkness(e) === 0 && e.room === game.floor.active);
        const R = gunRange(p.power) * (WEAPONS.arc.rangeMul || 1);
        let first = null;
        let best = R;
        for (const e of awake) {
          const [ex, ey] = enemyCenter(e);
          const d = Math.hypot(ex - ox, ey - oy);
          if (d > best || d < 1 || ((ex - ox) * dir.x + (ey - oy) * dir.y) / d < cone) continue;
          best = d;
          first = e;
        }
        const chain = first ? [first] : [];
        while (first && chain.length < 3) {
          const [lx, ly] = enemyCenter(chain[chain.length - 1]);
          let next = null;
          let nd = 76;
          for (const e of awake) {
            if (chain.includes(e)) continue;
            const [ex, ey] = enemyCenter(e);
            const d = Math.hypot(ex - lx, ey - ly);
            // Chained targets must still sit inside the gun's range circle from the muzzle.
            if (d < nd && Math.hypot(ex - ox, ey - oy) <= R) {
              nd = d;
              next = e;
            }
          }
          if (!next) break;
          chain.push(next);
        }
        const tick = (p.arc?.tick ?? 0) - dt;
        p.arc = { ox, oy, dir, chain, tick };
        addHeat(4.55 * dt, true);
        if (tick <= 0) {
          p.arc.tick = tick + .1;
          const dmg = laserDamage(p.power) * .455;
          chain.forEach((e, i) => {
            const [ex, ey] = enemyCenter(e);
            damageEnemy(e, dmg * ARC_CHAIN_DAMAGE[i], ex, ey, { color: '#4aa8ff', flash: '#bfe6ff', size: .45, sparks: 3, silent: true, gun: 'arc' });
          });
          Sound.sfx('arcZap', chain.length);
        }
      }
      // One damage path for every gun: hit sparks, the kill, and the drops.
      function damageEnemy(e, amount, hx, hy, opts = {}) {
        if (!e.alive) return false;
        if (game.floor && enemyDarkness(e) > 0) lightRoom(e.room);
        // Warden variants: front-plate hits are reduced; center/behind hits and explicit armor-piercing
        // effects (Acid puddles and Void collapse) bypass the plate. Arc resolves at the body center.
        if (e.species && SPECIES[e.species]?.armored && Math.sign(hx - e.x) === e.dir && Math.abs(hx - e.x) > 6 && !opts.pierceArmor) {
          amount *= .3;
          burst(hx, hy, '#c9d2dc', 5, 60);
          if (!opts.silent) Sound.sfx('clank');
          opts = { ...opts, silent: true, color: '#9aa7b4', flash: '#e8eef4', size: .5 };
        }
        if (dev.oneHit) amount = 1e9;
        e.hp -= amount;
        const dead = e.hp <= 0;
        const gun = opts.gun || 'red';
        burst(e.x, e.y + 7, dead ? PAL.pulse : opts.color || PAL.warm, dead ? 15 : opts.sparks ?? 6, 70);
        impactFx(hx, hy, dead ? PAL.pulse : opts.flash || '#ffd9c7', dead ? 1.4 : opts.size ?? .8);
        if (e.species) {
          // Hit reaction: the sprite itself flashes in the gun's colour (Arc strobes, Acid lingers green,
          // Stars cycle the rainbow, Plasma swells, the Void tugs), with a 1px recoil and gun particles.
          e.hitT = e.hitMax = gun === 'arc' ? .2 : gun === 'acid' ? .5 : .12;
          e.hitGun = gun;
          e.hitDir = Math.sign(e.x - hx) || e.dir || 1;
          e.hitX = hx;
          e.hitColor = gun === 'red' ? '#ffd9c7' : gun === 'heat' ? '#ffb23c' : gun === 'arc' ? '#bfe6ff' : gun === 'acid' ? '#5fe36b' : gun === 'plasma' ? '#e2ccff' : gun === 'void' ? '#ffffff' : opts.flash || '#ffd9c7';
          if (gun === 'heat') e.burnT = .45;
          hitFlavour(gun, hx, hy, e);
        }
        if (!dead) {
          if (!opts.silent) Sound.sfx('hit');
          return false;
        }
        e.alive = false;
        game.defeated++;
        if (game.floor && e.species) startDeath(e, gun);
        if (game.floor && e.species) burstSpawn(e);
        if (game.floor) {
          game.floor.lastKill = { x: e.x, y: e.y };
          const roll = game.lootRand || Math.random;
          if (game.defeated === 1 || roll() < .2) dropCell(e.x, e.y, 'power');
          else if (roll() < .16) dropCell(e.x, e.y, 'hp'); // Build 71: HP drop chance +10 points (was .06).
          // Preserve the slot economy: 1/2/3 coins for Basic/Moderate/Hard and up.
          if (e.species) dropCell(e.x + 12, e.y, 'coin', Math.min(SPECIES[e.species].tier, 3));
          // Rarely, a mini slot machine (one free spin) drops in rooms without the real one.
          const f = game.floor;
          const roomIdx = e.room ?? f.active;
          if (e.species && roomIdx !== 2 && roomIdx !== FLOOR_ROOMS - 1 && !(f.miniDropped ||= {})[roomIdx] && roll() < .04) {
            f.miniDropped[roomIdx] = true;
            dropCell(e.x - 12, e.y, 'mini');
          }
        }
        Sound.sfx('kill');
        return true;
      }
      function hitFlavour(gun, hx, hy, e) {
        const push = (n, fn) => { for (let i = 0; i < n; i++) game.particles.push(fn(i)); };
        if (gun === 'heat') {
          for (let i = 0; i < 3; i++) emitSmoke(hx, hy, .9);
          push(5, () => ({ x: hx, y: hy, vx: (Math.random() - .5) * 90, vy: -40 - Math.random() * 60, life: .4, maxLife: .4, color: Math.random() > .5 ? '#ffb23c' : '#ffe08a', size: 1 }));
        } else if (gun === 'arc') {
          // Sparks crawl over the body.
          const b = enemyBox(e);
          push(5, () => ({ type: 'zig', x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h, vx: 0, vy: 0, life: .1 + Math.random() * .08, maxLife: .18, color: '#bfe6ff', size: 3 + Math.random() * 4 }));
        } else if (gun === 'acid') {
          push(4, () => ({ x: hx + (Math.random() - .5) * 8, y: hy, vx: (Math.random() - .5) * 10, vy: 10 + Math.random() * 20, life: .5 + Math.random() * .3, maxLife: .8, color: Math.random() > .5 ? '#5fe36b' : '#2a8a3a', size: 1, type: 'drip' }));
        } else if (gun === 'plasma') {
          game.particles.push({ type: 'ring', x: hx, y: hy, vx: 0, vy: 0, life: .22, maxLife: .22, color: '#b07cff', size: 14 });
        } else if (gun === 'star') {
          push(8, i => ({ x: hx, y: hy, vx: (Math.random() - .5) * 140, vy: -30 - Math.random() * 90, life: .5, maxLife: .5, color: RAINBOW[i % 6], size: 2 }));
        } else if (gun === 'void') {
          push(6, () => { const a = Math.random() * Math.PI * 2; return { x: hx + Math.cos(a) * 16, y: hy + Math.sin(a) * 16, vx: -Math.cos(a) * 90, vy: -Math.sin(a) * 90, life: .18, maxLife: .18, color: '#c8c8ff', size: 1, type: 'mote' }; });
        } else if (gun === 'red') {
          push(2, () => ({ type: 'streak', x: hx, y: hy, ux: -e.hitDir * .9, uy: (Math.random() - .5) * .4, len: 5, vx: 0, vy: 0, life: .12, maxLife: .12, color: '#ffb4a2', size: 1, plain: true }));
        }
      }
      // Death: the enemy leaves the live list at once and a corpse plays out a short animation that
      // depends on what it is and what killed it (robots break apart, slimes melt, sentries crash;
      // the Arc electrocutes, Acid dissolves, the Void swallows, Plasma implodes).
      // Robots: fall apart into parts, or explode. Slimes: burst, or dissolve into motes. Sentries: crash,
      // or explode in the air. A coin flip picks which; the weapon adds its own flavour on top.
      function startDeath(e, gun) {
        const f = game.floor;
        const sp = SPECIES[e.species];
        const b = enemyBox(e);
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;
        const tar = e.kind === 'slime' || e.kind === 'ceiling';
        const big = sp.tier > 1;
        const flip = Math.random() < .5;
        const anim = e.kind === 'boss' ? (e.species === 'tarmother' ? 'burst' : 'explode') : tar ? (flip ? 'burst' : 'dissolve') : e.kind === 'sentry' ? (flip ? 'crash' : 'explode') : flip ? 'parts' : 'explode';
        if (e.kind === 'boss') {
          // Boss payout: a shower of coins and an HP cell, then the room clears and the gold machine arrives.
          for (let i = 0; i < 8; i++) dropCell(e.x + (i - 4) * 10, e.y, 'coin', 2);
          dropCell(e.x - 30, e.y, 'hp');
          game.shake = 6;
          Sound.sfx(!MOBS_CLASSIC && ELDRITCH.death ? 'eldBossFall' : 'bossDown');
        }
        if (!MOBS_CLASSIC && ELDRITCH.death) { ELDRITCH.death(e, gun); return; }
        (f.deathLog ||= []).push(anim);
        if (gun === 'arc') Sound.sfx('electrocute');
        if (tar) Sound.sfx((f.splatN = ((f.splatN || 0) + 1) % 2) ? 'splat2' : 'splat');
        else { Sound.sfx('kill', big); if (anim === 'parts') Sound.sfx('shortCircuit'); }
        if (big && !tar) Sound.sfx('killBig');
        const base = { ...e, intent: null, chargeTime: 0, volley: 0, aimLock: null, lob: null, hitT: 0, burnT: 0, dying: true, deathK: 0 };
        if (e.kind === 'ceiling' && e.hanging) base.hanging = false;
        if (anim === 'parts') {
          robotParts(e, b, gun);
          impactFx(cx, cy, '#fff0de', 1.2);
          for (let i = 0; i < 4; i++) emitSmoke(cx, cy, 1.1);
        } else if (anim === 'burst') {
          for (let i = 0; i < 18; i++) {
            const a = Math.random() * Math.PI * 2;
            const v = 60 + Math.random() * 120;
            game.particles.push({ type: 'chunk', x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, life: .9, maxLife: .9, color: Math.random() > .3 ? '#12101c' : PAL.alien, size: 2 + Math.round(Math.random() * 2), ooze: true });
          }
          for (let i = 0; i < 4; i++) game.particles.push({ type: 'ooze', x: cx + (Math.random() - .5) * b.w, y: b.y + b.h - 1, vx: 0, vy: 0, life: 2, maxLife: 2, color: '#12101c', size: 4 + Math.round(Math.random() * 3) });
          impactFx(cx, cy, PAL.alien, 1.3);
        } else {
          f.corpses.push({ e: base, gun, anim, t: 0, dur: anim === 'explode' ? (e.kind === 'boss' ? .6 : .16) : anim === 'dissolve' ? .75 : 1.4, vy: -60, rot: 0, kind: e.kind, big: big || e.kind === 'boss' });
        }
        if (gun === 'acid') for (let i = 0; i < 8; i++) game.particles.push({ x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h, vx: 0, vy: 10, life: .6, maxLife: .6, color: '#5fe36b', size: 1, type: 'drip' });
        if (gun === 'heat') for (let i = 0; i < 14; i++) game.particles.push({ x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h, vx: (Math.random() - .5) * 30, vy: -40 - Math.random() * 60, life: .7, maxLife: .7, color: i % 3 ? '#ff8a2a' : '#ffd08a', size: 1, type: 'mote' });
        if (gun === 'spark') for (let i = 0; i < 16; i++) game.particles.push({ type: 'twinkle', x: cx, y: cy, vx: (Math.random() - .5) * 200, vy: -40 - Math.random() * 140, life: .6, maxLife: .6, color: i % 2 ? '#ffe95a' : '#fff7b0', size: 1 });
        if (gun === 'red') for (let i = 0; i < 6; i++) game.particles.push({ type: 'streak', x: cx, y: cy, ux: Math.cos(i), uy: Math.sin(i), len: 7, vx: -Math.cos(i) * 120, vy: -Math.sin(i) * 120, life: .3, maxLife: .3, color: '#ff8f80', size: 2, plain: true });
        if (gun === 'star') for (let i = 0; i < 14; i++) game.particles.push({ x: cx, y: cy, vx: (Math.random() - .5) * 180, vy: -60 - Math.random() * 120, life: .8, maxLife: .8, color: RAINBOW[i % 6], size: 2 });
      }
      // Robot parts: head, torso, arms, legs (and the Warden's plate) tumble off with spin and bounce.
      function robotParts(e, b, gun) {
        const S = SPECIES[e.species].scale || 1;
        const cx = b.x + b.w / 2;
        const top = b.y;
        const parts = [
          [0, 6, 18, 10, ['#798a9a', '#1b2d43', PAL.danger]],
          [0, 17, 20, 13, ['#526479', '#263d53', '#d37770']],
          [-12, 16, 6, 10, ['#34475e', '#202f45', null]],
          [12, 16, 6, 10, ['#34475e', '#202f45', null]],
          [-6, 27, 9, 6, ['#17253a', '#6d8191', null]],
          [6, 27, 9, 6, ['#17253a', '#6d8191', null]]
        ];
        if (SPECIES[e.species].armored) parts.push([e.dir * 16, 17, 6, 24, ['#8a9db1', '#f4c24f', '#1b2d43']]);
        if (SPECIES[e.species].infected) parts.push([10, 10, 7, 6, ['#1d1830', '#0c0a14', PAL.alien]]);
        const boost = gun === 'heat' ? 1.4 : gun === 'void' ? .4 : 1;
        for (const [ox, oy, w, h, colors] of parts) {
          const px = cx + ox * S;
          const py = top + oy * S;
          const a = Math.atan2(py - (top + 20 * S), px - cx) + (Math.random() - .5) * .8;
          const v = (70 + Math.random() * 90) * boost;
          game.particles.push({ type: 'part', x: px, y: py, vx: Math.cos(a) * v + e.hitDir * 20, vy: Math.sin(a) * v - 120 * boost, rot: 0, rv: (Math.random() - .5) * 14,
            life: 1.7, maxLife: 1.7, w: Math.round(w * S), h: Math.round(h * S), colors, color: colors[0], size: 2 });
        }
      }
      function explodeAt(cx, cy, big, gun) {
        impactFx(cx, cy, gun === 'plasma' ? '#e2ccff' : '#fff0de', big ? 2.6 : 2);
        game.particles.push({ type: 'ring', x: cx, y: cy, vx: 0, vy: 0, life: .32, maxLife: .32, color: gun === 'plasma' ? '#b07cff' : gun === 'arc' ? '#bfe6ff' : '#ffd9a0', size: big ? 44 : 32 });
        game.particles.push({ type: 'ring', x: cx, y: cy, vx: 0, vy: 0, life: .22, maxLife: .22, color: '#ffffff', size: big ? 24 : 18 });
        debris(cx, cy, 24, ['#526479', '#263d53', '#798a9a', '#34475e', '#d37770', '#ffb23c'], big ? 20 : 14, 150);
        for (let i = 0; i < 7; i++) emitSmoke(cx + (Math.random() - .5) * 16, cy + (Math.random() - .5) * 10, 1.4);
        game.shake = Math.max(game.shake, big ? 5 : 3.5);
        Sound.sfx('explode', big);
      }
      function debris(cx, cy, w, colors, count, speed) {
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const v = speed * (.4 + Math.random() * .8);
          game.particles.push({ type: 'chunk', x: cx + (Math.random() - .5) * w * .6, y: cy + (Math.random() - .5) * 10, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80,
            life: .9 + Math.random() * .4, maxLife: 1.3, color: colors[i % colors.length], size: 2 + Math.round(Math.random() * 1.5) });
        }
      }
      function updateCorpses(dt) {
        const f = game.floor;
        for (let i = f.corpses.length - 1; i >= 0; i--) {
          const c = f.corpses[i];
          c.t += dt;
          const e = c.e;
          if (c.kind === 'sentry' && c.anim === 'crash') {
            // Spins and falls, smoking, then bursts on whatever it lands on.
            c.vy += 620 * dt;
            e.y += c.vy * dt;
            c.rot += (e.dir || 1) * 7 * dt;
            if (Math.random() < dt * 25) emitSmoke(e.x, e.y + 8, 1);
            const H = SPECIES[e.species].h;
            const ground = surfaceBelow(e.x, e.y + H).y;
            if (e.y + H >= ground || c.t >= c.dur) {
              debris(e.x, e.y + H / 2, 20, ['#34475e', '#798a9a', '#45546c', '#9fb0bf'], 10, 120);
              impactFx(e.x, Math.min(e.y + H / 2, ground - 4), '#fff0de', 1.5);
              game.shake = Math.max(game.shake, 2);
              Sound.sfx('kill');
              f.corpses.splice(i, 1);
            }
            continue;
          }
          e.deathK = Math.min(1, c.t / c.dur);
          if (c.anim === 'dissolve' && Math.random() < dt * 40) {
            // Dissolving: violet motes lift off the top edge as the body erodes downward.
            const b = enemyBox(e);
            game.particles.push({ x: b.x + Math.random() * b.w, y: b.y + b.h * (1 - e.deathK) * (Math.random() * .3 + .7) - 2 + (b.h * e.deathK * .9), vx: (Math.random() - .5) * 14, vy: -28 - Math.random() * 30, life: .6, maxLife: .6, color: Math.random() > .4 ? PAL.alien : '#6d5486', size: 1, type: 'mote' });
          }
          if (c.gun === 'acid' && Math.random() < dt * 20) game.particles.push({ x: e.x + (Math.random() - .5) * 20, y: e.y + 10 + Math.random() * 10, vx: 0, vy: 15, life: .5, maxLife: .5, color: '#5fe36b', size: 1, type: 'drip' });
          if (c.gun === 'heat' && Math.random() < dt * 16) emitSmoke(e.x + (Math.random() - .5) * 14, e.y + 8, 1);
          if (c.t >= c.dur) {
            const b = enemyBox(e);
            if (c.anim === 'explode') explodeAt(b.x + b.w / 2, b.y + b.h / 2, c.big, c.gun);
            else {
              impactFx(b.x + b.w / 2, b.y + b.h / 2, c.gun === 'void' ? '#ffffff' : c.gun === 'plasma' ? '#e2ccff' : c.gun === 'arc' ? '#bfe6ff' : PAL.alien, c.gun === 'plasma' ? 1.6 : .9);
              if (c.gun === 'plasma') burst(b.x + b.w / 2, b.y + b.h / 2, '#b07cff', 16, 120);
            }
            f.corpses.splice(i, 1);
          }
        }
      }
      function drawCorpses(cam) {
        for (const c of game.floor.corpses) {
          const e = c.e;
          if (e.x - cam < -60 || e.x - cam > scene.width + 60) continue;
          const sp = SPECIES[e.species];
          const b = enemyBox(e);
          const cx = Math.round(b.x + b.w / 2 - cam);
          const cy = Math.round(b.y + b.h / 2);
          const k = e.deathK || 0;
          const strobe = c.gun === 'arc' && Math.floor(visualTime * 40) % 2 === 0;
          g.save();
          if (c.anim === 'explode') {
            // Swells and whites out before it goes.
            const sc = 1 + k * .25;
            g.translate(cx, cy);
            g.scale(sc, sc);
            g.translate(-cx, -cy);
            tintColor = '#fff0de';
            tintK = Math.min(1, k * 1.3);
          } else if (c.anim === 'dissolve') {
            tintColor = PAL.alien;
            tintK = k * .6;
          }
          if (c.kind === 'sentry' && c.anim === 'crash') {
            g.translate(cx, cy);
            g.rotate(c.rot);
            g.translate(-cx, -cy);
          } else if (c.gun === 'void') {
            g.translate(cx, cy);
            g.scale(Math.max(.05, 1 - k), Math.max(.05, 1 - k));
            g.rotate(k * 5);
            g.translate(-cx, -cy);
          } else if (c.gun === 'plasma') {
            const sc = 1 + k * .35;
            g.translate(cx, cy);
            g.scale(sc, sc);
            g.translate(-cx, -cy);
            g.globalAlpha = 1 - k * .7;
          } else if (c.kind === 'walker') {
            // Keels over: tilts around the feet and sinks a little while it burns.
            const fx = Math.round(e.x - cam);
            const fy = Math.round(e.y) + sp.h;
            g.translate(fx, fy + Math.round(k * 6));
            g.rotate((e.hitDir || 1) * -k * .55);
            g.translate(-fx, -fy);
            g.globalAlpha = 1 - Math.max(0, k - .6) / .4;
          } else if (c.gun === 'arc' && c.t < c.dur * .7) {
            g.translate(Math.round((Math.random() - .5) * 3), 0);
          }
          if (strobe) {
            tintColor = '#bfe6ff';
            tintK = .85;
          }
          (e.species && SPECIES[e.species]?.design ? drawOverhauledEnemy
            : e.kind === 'walker' ? drawWalker : e.kind === 'slime' ? drawSlime : e.kind === 'sentry' ? drawSentry : e.kind === 'boss' ? drawBoss : drawCeilingSlime)(e, cam);
          tintK = 0;
          tintColor = null;
          g.restore();
        }
      }
      // A full Heat Gun charge shoves a robot back and interrupts whatever it was winding up.
      function knockBack(e, dir) {
        if (e.kind === 'boss') return;
        if (e.kind === 'ceiling' && e.hanging) dropCeilingSlime(e);
        const [lo, hi] = e.surface ? robotBounds(e) : [e.lo ?? e.min, e.hi ?? e.max];
        e.x = clamp(e.x + dir * 22, lo, hi);
        e.stun = .35;
        e.intent = null;
        e.chargeTime = 0;
        e.aimLock = null;
      }

      // ---------- Acid Napalm, Homing Plasma, Rainbow Stars, Void Gun.
      // D is Red's current hit value after each weapon's explicit damage multiplier; package effects are
      // applied separately. Acid puddles use unmodified Red-D so their lingering contribution stays clear.
      const RAINBOW = ['#ff5a64', '#ffb23c', '#ffe95a', '#5fe36b', '#4aa8ff', '#b07cff'];
      function fireGun(gun) {
        const p = game.player;
        const dir = explicitAim() || { x: p.face, y: 0 };
        trackAim(p, dir);
        const ox = p.x + p.w / 2 + p.face * 4 + dir.x * 14;
        const oy = p.y + 8 + dir.y * 13;
        const W = WEAPONS[gun];
        const D = laserDamage(p.power) * (W.dmgMul || 1);
        const R = gunRange(p.power) * (W.rangeMul || 1);
        if (gun === 'spark') {
          // Six sparks in a wide fan: brutal up close, gone after 60% of the range.
          const base = Math.atan2(dir.y, dir.x);
          const salvo = (p.salvoN = (p.salvoN || 0) + 1);
          for (let i = 0; i < 6; i++) {
            const a = base + (i - 2.5) * .11 + (Math.random() - .5) * .05;
            const sp = 300 + Math.random() * 60;
            game.bullets.push({ x: ox - 1, y: oy - 1, w: 3, h: 3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dirX: Math.cos(a), dirY: Math.sin(a),
              life: 1, age: 0, kind: 'spark', damage: D * 2 / 6, range: R, tier: powerTier(p.power), salvo });
          }
          for (let i = 0; i < 8; i++) game.particles.push({ type: 'twinkle', x: ox + dir.x * 6, y: oy + dir.y * 6, vx: dir.x * 60 + (Math.random() - .5) * 120, vy: dir.y * 60 + (Math.random() - .5) * 120, life: .35, maxLife: .35, color: Math.random() > .5 ? '#fff7b0' : '#ffe95a', size: 1 });
          game.particles.push({ type: 'blast', x: ox + dir.x * 5, y: oy + dir.y * 5, angle: base, len: 18, spread: 13, life: .1, maxLife: .1 });
          p.fireCd = .44;
          addHeat(2);
          Sound.sfx('sparkFire', powerTier(p.power));
          game.shake = Math.max(game.shake, 1);
        } else if (gun === 'acid') {
          // Three pellets in a tight fan (0.5 weapon-D each) droop with distance; floor impacts leave
          // puddles for 2.5s, each ticking at 0.25 Red-D per second while an enemy stays in it.
          const base = Math.atan2(dir.y, dir.x);
          for (const k of [-1, 0, 1]) {
            const a = base + k * .1;
            game.bullets.push({ x: ox - 2, y: oy - 2, w: 4, h: 4, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, g: 200, dirX: Math.cos(a), dirY: Math.sin(a),
              life: 1.4, age: 0, kind: 'acid', damage: D * .5, startX: ox, startY: oy, range: R, tier: powerTier(p.power) });
          }
          p.fireCd = .33;
          addHeat(1.5);
          Sound.sfx('acidFire');
        } else if (gun === 'plasma') {
          // Auto-aim buys reliability, not a larger hit: the 6x6 collision box is independent of orb art.
          game.bullets.push({ x: ox - 3, y: oy - 3, w: 6, h: 6, vx: dir.x * 130, vy: dir.y * 130, dirX: dir.x, dirY: dir.y, speed: 130,
            life: 3, age: 0, kind: 'plasma', damage: D, range: R, tier: powerTier(p.power) });
          p.fireCd = .44;
          addHeat(2);
          Sound.sfx('plasmaFire');
        } else if (gun === 'rainbow') {
          // Rainbow keeps its ricochet package, but now travels and fires faster for a lower per-hit value.
          const hue = Math.floor(Math.random() * 6);
          const speed = W.projectileSpeed || 280;
          game.bullets.push({ x: ox - 3, y: oy - 3, w: 7, h: 7, vx: dir.x * speed, vy: dir.y * speed, dirX: dir.x, dirY: dir.y,
            life: 2, age: 0, kind: 'star', damage: D, bounces: powerTier(p.power) >= 2 ? 2 : 1, hue, range: R, tier: powerTier(p.power) });
          p.fireCd = W.interval || .22;
          addHeat(1);
          Sound.sfx('starFire', hue);
        } else if (gun === 'void') {
          // A slow dark orb: near an enemy it anchors, pulls everything within 80px for 0.8s,
          // then collapses for 4D on every target in reach.
          game.bullets.push({ x: ox - 4, y: oy - 4, w: 8, h: 8, vx: dir.x * 95, vy: dir.y * 95, dirX: dir.x, dirY: dir.y,
            life: 4, age: 0, kind: 'void', damage: D * 4, phase: 'fly', t: 0, range: R, travel: 0, tier: powerTier(p.power) });
          p.fireCd = 1.3;
          addHeat(5);
          Sound.sfx('voidFire');
        }
        p.muzzle = .09;
        p.aim = 1;
        p.recoil = gun === 'void' ? 2 : 1;
        burst(ox, oy, WEAPONS[gun].color, 4, 30);
      }
      function awakeEnemies() {
        return game.enemies.filter(e => e.alive && e.room === game.floor.active && enemyDarkness(e) === 0);
      }
      function steerPlasma(b, dt) {
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;
        let target = null;
        let best = 170;
        for (const e of awakeEnemies()) {
          if (b.hit?.has(e)) continue;
          const [ex, ey] = enemyCenter(e);
          const d = Math.hypot(ex - cx, ey - cy);
          if (d < best) {
            best = d;
            target = e;
          }
        }
        if (!target) return;
        const [ex, ey] = enemyCenter(target);
        const want = Math.atan2(ey - cy, ex - cx);
        const have = Math.atan2(b.vy, b.vx);
        let delta = want - have;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        const a = have + clamp(delta, -4.2 * dt, 4.2 * dt);
        b.vx = Math.cos(a) * b.speed;
        b.vy = Math.sin(a) * b.speed;
        b.dirX = Math.cos(a);
        b.dirY = Math.sin(a);
      }
      const boxDistance = (x, y, bx) => Math.hypot(Math.max(bx.x - x, 0, x - bx.x - bx.w), Math.max(bx.y - y, 0, y - bx.y - bx.h));
      // Returns true when the orb is finished.
      function updateVoid(b, dt) {
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;
        b.t += dt;
        if (b.phase === 'fly') {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          const near = awakeEnemies().some(e => boxDistance(cx, cy, enemyBox(e)) < 28);
          const wall = game.floor.rooms.some(r => !r.gate.open && b.x + b.w > r.gate.x && b.x < r.gate.x + r.gate.w);
          const edge = b.y <= SHOT_TOP + 2 || b.y + b.h >= FLOOR - 1 || b.x <= 0 || b.x + b.w >= game.worldWidth;
          if (edge) {
            b.y = clamp(b.y, SHOT_TOP + 2, FLOOR - 1 - b.h);
            b.x = clamp(b.x, 0, game.worldWidth - b.w);
          }
          b.travel += 95 * dt;
          if (near || wall || edge || b.travel >= b.range) {
            b.phase = 'pull';
            b.t = 0;
            Sound.sfx('voidPull');
          }
          return false;
        }
        if (b.phase === 'pull') {
          for (const e of awakeEnemies()) {
            if (e.kind === 'boss') continue;
            const bx = enemyBox(e);
            if (boxDistance(cx, cy, bx) > 80) continue;
            const ex = bx.x + bx.w / 2;
            const dir = Math.sign(cx - ex);
            if (e.kind === 'ceiling' && e.hanging) { dropCeilingSlime(e); continue; }
            const [lo, hi] = e.surface ? robotBounds(e) : [e.lo ?? e.min, e.hi ?? e.max];
            if (Math.abs(cx - ex) > 4) e.x = clamp(e.x + dir * 70 * dt, lo, hi);
            if (e.kind === 'sentry') e.y = clamp(e.y + Math.sign(cy - (bx.y + bx.h / 2)) * 50 * dt, 42, 150);
            e.stun = Math.max(e.stun || 0, .12);
            e.intent = null;
            e.chargeTime = 0;
            e.volley = 0;
          }
          if (Math.random() < dt * 30) {
            const a = Math.random() * Math.PI * 2;
            const life = .2;
            game.particles.push({ x: cx + Math.cos(a) * 24, y: cy + Math.sin(a) * 24, vx: -Math.cos(a) * 110, vy: -Math.sin(a) * 110, life, maxLife: life, color: '#c8c8ff', size: 1 });
          }
          if (b.t >= .8) {
            b.phase = 'collapse';
            let hits = 0;
            for (const e of awakeEnemies()) {
              if (boxDistance(cx, cy, enemyBox(e)) > 40) continue;
              const [ex, ey] = enemyCenter(e);
              damageEnemy(e, b.damage, ex, ey, { color: '#e8e8ff', flash: '#ffffff', size: 1.3, pierceArmor: true, gun: 'void' });
              hits++;
            }
            impactFx(cx, cy, '#ffffff', 1.6);
            burst(cx, cy, '#c8c8ff', 18, 110);
            game.shake = Math.max(game.shake, hits ? 3 : 1.5);
            Sound.sfx('voidCollapse');
            return true;
          }
        }
        return false;
      }
      function spawnPuddle(x) {
        const f = game.floor;
        if (!f) return;
        const near = f.puddles.find(q => Math.abs(q.x - x) < 10);
        if (near) {
          near.life = near.maxLife = 2.5;
          return;
        }
        if (f.puddles.length > 24) f.puddles.shift();
        f.puddles.push({ x, w: 26, life: 2.5, maxLife: 2.5, tick: .1 });
        burst(x, FLOOR - 2, '#5fe36b', 5, 40);
      }
      // Puddles burn 0.25 Red-D per second (0.625D over a full 2.5s stay), with a frame-stable 0.1s tick.
      function updatePuddles(dt) {
        const f = game.floor;
        if (!f.puddles.length) return;
        const D = laserDamage(game.player.power);
        for (let i = f.puddles.length - 1; i >= 0; i--) {
          const q = f.puddles[i];
          const activeDt = Math.min(dt, Math.max(0, q.life));
          q.life -= dt;
          if (q.life > 0 && Math.random() < dt * 9) game.particles.push({ type: 'smoke', x: q.x + (Math.random() - .5) * q.w, y: FLOOR - 3, vx: (Math.random() - .5) * 8, vy: -10 - Math.random() * 12, life: .9, maxLife: .9, color: '#1e6a2c', inner: '#5fe36b', size: 2, grow: 7 });
          if (activeDt > 0) {
            q.tick -= activeDt;
            while (q.tick <= 1e-9) {
              q.tick += .1;
              const zone = { x: q.x - q.w / 2, y: FLOOR - 8, w: q.w, h: 9 };
              for (const e of game.enemies) {
                if (!e.alive || !e.species || !overlap(zone, enemyBox(e))) continue;
                damageEnemy(e, D * .025, e.x, FLOOR - 4, { color: '#5fe36b', flash: '#c8ffc0', size: .35, sparks: 2, silent: true, pierceArmor: true, gun: 'acid' });
              }
            }
          }
          if (q.life <= 0) f.puddles.splice(i, 1);
        }
      }

      function laserReach(power) {
        return power <= 5 ? .45 + (power - 1) * .15 / 4
          : power <= 10 ? .6 + (power - 5) * .15 / 5 : .75 + (power - 10) * .15 / 5;
      }

      function screenAhead(ox, oy, dir) {
        const p = game.player;
        const framing = p.face > 0 ? .43 : .57;
        const view = clamp(p.x + p.w / 2 - scene.width * framing, 0, Math.max(0, game.worldWidth - scene.width));
        let distance = Infinity;
        if (dir.x > .001) distance = Math.min(distance, (view + scene.width - SHOT_EDGE - ox) / dir.x);
        if (dir.x < -.001) distance = Math.min(distance, (view + SHOT_EDGE - ox) / dir.x);
        if (dir.y > .001) distance = Math.min(distance, (FLOOR - oy) / dir.y);
        if (dir.y < -.001) distance = Math.min(distance, (SHOT_TOP - oy) / dir.y);
        return Number.isFinite(distance) ? Math.max(0, distance) : 0;
      }

      // Horizontal reach still scales with power (45-90% of the way to the screen side). The steeper
      // the shot, the more of the full distance it gets, so up/down shots always reach the ceiling or
      // floor and spark there instead of fizzling short of robots on high ledges.
      // Every gun reaches the same distance in every direction: a circle of gunRange(power) around the
      // muzzle (100px at power 1, 205px at 15), cut short only by the floor, the ceiling and closed doors.
      const gunRange = power => Math.min(100 + (clamp(power, 1, 15) - 1) * 7.5, Math.floor(scene.width * .51));
      function laserRange(ox, oy, dir, power) {
        const R = gunRange(power);
        let surface = Infinity;
        if (dir.y > .001) surface = (FLOOR - oy) / dir.y;
        if (dir.y < -.001) surface = (SHOT_TOP - oy) / dir.y;
        surface = Math.max(0, surface);
        return R < surface ? { range: R, surface: false } : { range: surface, surface: true };
      }

      function explicitAim() {
        let x = 0;
        let y = 0;
        if (touchAim.pointer !== null && Math.hypot(touchAim.x, touchAim.y) > touchAim.radius * AIM_DEADZONE) {
          x = touchAim.x;
          y = touchAim.y;
        } else if (mouseFire && mouseAim) {
          x = mouseAim.x - (game.player.x + game.player.w / 2);
          y = mouseAim.y - (game.player.y + 12);
        } else if (padAim) {
          x = padAim.x;
          y = padAim.y;
        } else return null;
        const length = Math.hypot(x, y);
        return length > .001 ? { x: x / length, y: y / length } : null;
      }

      const AIM_FACE_DEADZONE = .05;
      function trackAim(p, dir) {
        if (Math.abs(dir.x) > AIM_FACE_DEADZONE) p.face = Math.sign(dir.x);
        p.aimX = dir.x;
        p.aimY = dir.y;
      }

      function updateRangerMotion(p, dt) {
        if (p.face !== p.motionFace) {
          p.hairX = -p.hairX;
          p.hairVX = -p.hairVX;
          p.capeX = -p.capeX;
          p.capeVX = -p.capeVX;
          p.motionFace = p.face;
        }
        const t = game.elapsed;
        const localVx = p.vx * p.face;
        const calm = p.grounded && Math.abs(p.vx) < 20 ? 1 : 0;
        const fall = clamp(p.vy / 270, -1, 1.3);
        const hairTX = clamp(-localVx / 132 * 5, -6, 4) - (p.grounded ? 0 : 1) + calm * Math.sin(t * 1.7) * .6;
        const hairTY = -fall * 3 + calm * Math.sin(t * 2.3) * .4;
        const capeTX = clamp(-localVx / 132 * 7, -9, 5) - (p.launchTime > 0 ? 4 : 0) + Math.sin(t * 1.3) * .8;
        const capeTY = -fall * 4 - (p.grounded ? 0 : 1);
        p.hairVX += ((hairTX - p.hairX) * 70 - p.hairVX * 9) * dt;
        p.hairVY += ((hairTY - p.hairY) * 70 - p.hairVY * 9) * dt;
        p.capeVX += ((capeTX - p.capeX) * 38 - p.capeVX * 6.5) * dt;
        p.capeVY += ((capeTY - p.capeY) * 38 - p.capeVY * 6.5) * dt;
        p.hairX = clamp(p.hairX + p.hairVX * dt, -8, 6);
        p.hairY = clamp(p.hairY + p.hairVY * dt, -6, 5);
        p.capeX = clamp(p.capeX + p.capeVX * dt, -11, 7);
        p.capeY = clamp(p.capeY + p.capeVY * dt, -8, 5);
      }

      function shoot() {
        const p = game.player;
        // Build 62: firing cancels the dash early so you can snap in and immediately open fire.
        if (p.dash && !scripted()) { const d = p.dash; p.dash = null; p.vy = d.uy * 50; p.launchTime = Math.min(p.launchTime, .12); }
        if (game.floor) {
          if (p.overheated || scripted()) return;
          if (p.weapon === 'heat') {
            if (p.fireCd <= 0) p.charge = Math.max(p.charge, .001);
            return;
          }
          if (p.weapon !== 'red') {
            if (p.weapon !== 'arc' && WEAPONS[p.weapon]?.ready) fireGun(p.weapon);
            return;
          }
          const P = Math.min(POWER_LIVE, p.power);
          const tier = Math.floor((P - 1) / 3);
          const dir = explicitAim() || { x: p.face, y: 0 };
          trackAim(p, dir);
          const size = 4 + Math.floor(tier / 2);
          const originX = p.x + p.w / 2 + p.face * 4 + dir.x * 14;
          const originY = p.y + 8 + dir.y * 13;
          const speed = 400 + tier * 14;
          const reach = laserRange(originX, originY, dir, P);
          const range = reach.range;
          const x = originX - size / 2;
          const y = originY - size / 2;
          game.bullets.push({ x, y, w: size, h: size, vx: dir.x * speed, vy: dir.y * speed, dirX: dir.x, dirY: dir.y,
            trail: 12 + Math.min(16, Math.round((P - 1) * 1.15)), life: range / speed + .05, startX: x, startY: y, range, surface: reach.surface, age: 0, kind: 'red',
            damage: laserDamage(P), visualTier: powerTier(P), tier: powerTier(P) });
          p.fireCd = .22;
          p.muzzle = .09;
          p.aim = 1;
          p.recoil = 1;
          addHeat(1);
          burst(originX, originY, PAL.danger, 3 + tier, 30);
          Sound.sfx('laser', tier);
          return;
        }
        const pulse = p.weapon === 'pulse';
        const rail = game.circuit?.rail;
        if (!pulse && game.circuit?.timer > 0 && p.y + p.h >= rail.y - 18 &&
            p.y + p.h <= FLOOR + 2 && p.x + p.w > rail.x - 18 && p.x < rail.x + rail.w + 40) {
          snapCircuit();
          return;
        }
        trackAim(p, { x: p.face, y: 0 });
        const w = pulse ? 9 : 6;
        const x = p.face > 0 ? p.x + p.w - 1 : p.x - w + 1;
        game.bullets.push({ x, y: p.y + 11, w, h: pulse ? 5 : 3, vx: p.face * (pulse ? 264 : 310), life: 1.45, kind: pulse ? 'pulse' : 'blaster' });
        p.fireCd = pulse ? .28 : .15;
        p.muzzle = .075;
        p.aim = 1;
        p.recoil = 1;
        burst(x + w / 2, p.y + 13, pulse ? PAL.pulse : PAL.warm, 3, 24);
        beep(pulse ? 490 : 290, pulse ? .12 : .055, 'square', pulse ? .032 : .015, pulse ? 230 : 180);
      }

      // ---------- HUD meters: pixel-art canvases drawn every frame at a whole-number scale.
      // Power is an energy conduit (current flows through the lit segments, a spark rides the tip,
      // new segments ignite, lost ones crack); HP is ten cells (hits shatter and drain, heals refill,
      // a heartbeat at 1 HP).
      const hudMeters = { shownPower: -1, shownHp: -1, heatFill: 0, chargeFill: 0, fx: [], t: 0, px: 2, powerW: 96, meterH: 9 };
      const POWER_SKINS = {
        heat: [
          { lo: '#8a4a18', mid: '#e8892c', hi: '#ffc45a', core: '#fff0c8' },
          { lo: '#a8661e', mid: '#ffb23c', hi: '#ffe08a', core: '#fff6d8' },
          { lo: '#c07a1e', mid: '#ffd04a', hi: '#fff1b8', core: '#ffffff' },
          { lo: '#d8902a', mid: '#fff0b0', hi: '#ffffff', core: '#ffffff' }
        ],
        arc: [
          { lo: '#183c86', mid: '#3a86e8', hi: '#8cc8ff', core: '#d8f0ff' },
          { lo: '#1f4fa8', mid: '#4aa8ff', hi: '#bfe6ff', core: '#ffffff' },
          { lo: '#2a62c0', mid: '#6cc4ff', hi: '#d8f2ff', core: '#ffffff' },
          { lo: '#3a78d8', mid: '#c8ecff', hi: '#ffffff', core: '#ffffff' }
        ],
        spark: [
          { lo: '#7a661a', mid: '#d8c030', hi: '#fff07a', core: '#ffffff' },
          { lo: '#9a8420', mid: '#ffe95a', hi: '#fff7b0', core: '#ffffff' },
          { lo: '#b0982a', mid: '#fff08a', hi: '#ffffff', core: '#ffffff' },
          { lo: '#c8b040', mid: '#fffad0', hi: '#ffffff', core: '#ffffff' }
        ],
        acid: [
          { lo: '#1e6a2c', mid: '#3fbf4f', hi: '#9cff8a', core: '#e4ffd8' },
          { lo: '#2a8a3a', mid: '#5fe36b', hi: '#c8ffc0', core: '#ffffff' },
          { lo: '#36a046', mid: '#86f08a', hi: '#dcffd0', core: '#ffffff' },
          { lo: '#48b858', mid: '#d0ffc8', hi: '#ffffff', core: '#ffffff' }
        ],
        plasma: [
          { lo: '#44287e', mid: '#8a5ad8', hi: '#d2b4ff', core: '#f0e4ff' },
          { lo: '#5a3aa8', mid: '#b07cff', hi: '#e2ccff', core: '#ffffff' },
          { lo: '#6c48c4', mid: '#c89cff', hi: '#f0e4ff', core: '#ffffff' },
          { lo: '#8060d8', mid: '#ead8ff', hi: '#ffffff', core: '#ffffff' }
        ],
        rainbow: [
          { lo: '#6a6a80', mid: '#d8d8e8', hi: '#ffffff', core: '#ffffff' },
          { lo: '#7a7a90', mid: '#e8e8f4', hi: '#ffffff', core: '#ffffff' },
          { lo: '#8a8aa0', mid: '#f4f4fa', hi: '#ffffff', core: '#ffffff' },
          { lo: '#9a9ab0', mid: '#ffffff', hi: '#ffffff', core: '#ffffff' }
        ],
        void: [
          { lo: '#0a0a14', mid: '#1c1c2c', hi: '#4a4a66', core: '#e8e8ff' },
          { lo: '#0c0c18', mid: '#242438', hi: '#6a6a88', core: '#ffffff' },
          { lo: '#10101e', mid: '#2e2e46', hi: '#8a8aa8', core: '#ffffff' },
          { lo: '#141424', mid: '#3a3a56', hi: '#c8c8e0', core: '#ffffff' }
        ]
      };
      const POWER_TIERS = [
        { lo: '#7a1f34', mid: '#d84a5a', hi: '#ff8f8f', core: '#ffd0d0' },
        { lo: '#9b2f45', mid: '#ef5b5b', hi: '#ffb4a2', core: '#ffe1d6' },
        { lo: '#b8384c', mid: '#ff6b70', hi: '#ffc8b8', core: '#fff0ea' },
        { lo: '#c84a5a', mid: '#ffd0c8', hi: '#ffffff', core: '#ffffff' }
      ];
      function layoutHud() {
        if (!ui.hud || !ui.powerMeter) return;
        hudMeters.px = cssH >= 620 ? 3 : 2;
        // Taller meters on big screens; a slimmer 7px row on short/landscape phones so the two
        // stacked PWR/HEAT rows still fit the compact plate without clipping.
        hudMeters.meterH = cssH >= 620 ? 11 : cssH <= 480 ? 7 : 9;
        // Build 77: the HUD is ONE fixed-proportion module scaled UNIFORMLY to fit the available space
        // (object-fit: contain), centred in the band — never stretched to fill it. A single scale factor
        // drives every internal size (fonts/icons/bars/gaps are container-query units), so phone and
        // tablet are pixel-proportionally identical, just smaller/larger. This kills the "phone squished
        // / tablet too wide" hurdle: the old vh-fonts + fill-the-band-width made two different shapes.
        //   design box = 640 x 100 (aspect 6.4). scale = min(bandW/640, availH/100, 1.3).
        //   availH = floor-anchored height (bottom flush, >=5% gap below the rendered floor, never cross).
        // The plate width = 640*scale (capped by the band), centred via margin-inline:auto. ?ui=classic
        // clears the inline box and keeps its own bottom-5vh strip.
        if (document.body.classList.contains('ui-v44')) {
          const z = Math.max(1, Math.floor(canvas.height / BASE_H));
          const floorCss = FLOOR * z / dpr;
          // 5% gap below the floor on tall screens; trimmed to <=8px on short landscape phones so the
          // uniformly-scaled HUD gets enough height to stay readable (a full 5% of a 400px screen would
          // starve it). Never crosses the floor either way.
          const gap = cssH <= 480 ? Math.min(cssH * 0.05, 8) : cssH * 0.05;
          const availH = clamp(cssH - floorCss - gap, 36, 150);
          const cs = getComputedStyle(ui.hud);
          const bandW = Math.max(160, cssW - (parseFloat(cs.left) || 0) - (parseFloat(cs.right) || 0));
          const scale = Math.min(bandW / 640, availH / 100, 1.5);
          // Height-limited screens (landscape phones/tablets) have spare band width: widen the plate up to
          // 1.3x so the bars lengthen instead of leaving empty gutters. Type scales with height only.
          const hudH = Math.round(100 * scale), hudW = Math.min(Math.round(bandW), Math.round(640 * scale * 1.3));
          ui.hud.style.setProperty('--u', scale.toFixed(3) + 'px');
          // ?hudtext=X scales the HUD captions/coins/objective together for a feel pass (1 = the table values).
          const hudText = Number(urlParams.get('hudtext'));
          ui.hud.style.setProperty('--t', hudText > 0.25 && hudText < 3 ? hudText.toFixed(3) : '1');
          ui.hud.style.width = hudW + 'px';
          ui.hud.style.height = hudH + 'px';
          ui.hud.style.bottom = '0px';
          // Height the objective caption may fill: the threats box's padding box (what it has inside its
          // border, and where overflow is clipped). The coins box and the gap already take the rest of the
          // column. The caption sizes itself to fit, so a bigger ?hudtext or a tiny plate shrinks it instead
          // of clipping it. Measured only AFTER the plate has its new size above, or a resize would size the
          // caption against the previous plate. While the HUD is hidden nothing is measurable, so the
          // stylesheet default (40px) stands until the next layout.
          const objBox = ui.side?.querySelector('.hud-threats-box');
          if (objBox) {
            const objCs = getComputedStyle(objBox);
            const objPad = (parseFloat(objCs.paddingTop) || 0) + (parseFloat(objCs.paddingBottom) || 0);
            const objBorder = (parseFloat(objCs.borderTopWidth) || 0) + (parseFloat(objCs.borderBottomWidth) || 0);
            // getComputedStyle().height is the used height: the border box under border-box sizing (the
            // game-wide default), else the content box. offsetHeight is the integer fallback.
            const objUsed = parseFloat(objCs.height) || objBox.offsetHeight;
            const objH = (objCs.boxSizing === 'border-box' ? objUsed : objUsed + objPad + objBorder) - objBorder;
            if (objH > 0) {
              ui.hud.style.setProperty('--obj-h', objH.toFixed(2) + 'px');
              // Two lines need 13.2px at a readable 6px. Under that the long captions go single-line with an
              // ellipsis (the .obj-tight rule) rather than shrinking to a smudge.
              ui.hud.classList.toggle('obj-tight', objH < 13.2);
            }
          }
          hudMeters.px = hudH >= 80 ? 3 : 2;
          hudMeters.meterH = clamp(Math.round(hudH * 0.32 / hudMeters.px), 4, 16);
        } else {
          ui.hud.style.width = '';
          ui.hud.style.height = '';
          ui.hud.style.bottom = '';
        }
        hudMeters.layoutDirty = true;
      }
      function sizeMeter(canvas, w, h) {
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const px = hudMeters.px;
        canvas.style.width = `${w * px}px`;
        canvas.style.height = `${h * px}px`;
      }
      function drawHudMeters(dt) {
        const p = game.player;
        const M = hudMeters;
        M.t += dt;
        const H = M.meterH;
        if (M.layoutDirty || !M.sized) {
          // Build 75: PWR and HEAT each fill their own grid column (30% each). Size both bars to the
          // narrower column content box so they line up exactly and never overflow their plates. The
          // legacy (?ui=classic) flex layout still measures its column widths the same way.
          const cells = Math.min(10, p.maxHp);
          sizeMeter(ui.hpCanvas, cells * 8 + 7, H);
          const pwrBox = ui.powerMeter.parentElement, heatBox = ui.heatMeter.parentElement;
          const inW = el => { if (!el) return 0; const cs = getComputedStyle(el); return el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0); };
          const colW = Math.min(inW(pwrBox) || 140, inW(heatBox) || 140);
          // Build 77: fill the column content box proportionally (the plate is uniformly scaled, so the
          // bar length tracks the column on every device — no fixed 36..220 cell clamp that distorted it).
          M.powerW = clamp(Math.floor(colW / M.px), 8, 400);
          sizeMeter(ui.powerMeter, M.powerW, H);
          sizeMeter(ui.heatMeter, M.powerW, H);
          M.layoutDirty = false;
          M.sized = (pwrBox?.clientWidth || 0) > 0;
        }
        if (M.shownPower >= 0 && p.power !== M.shownPower) {
          if (p.power > M.shownPower) for (let i = M.shownPower; i < p.power; i++) M.fx.push({ type: 'ignite', i, t: 0 });
          else for (let i = p.power; i < M.shownPower; i++) M.fx.push({ type: 'crack', i, t: 0 });
        }
        if (M.shownHp >= 0 && p.hp !== M.shownHp) {
          if (p.hp < M.shownHp) for (let i = Math.max(0, p.hp); i < M.shownHp; i++) M.fx.push({ type: 'shatter', i, t: 0 });
          else for (let i = M.shownHp; i < p.hp; i++) M.fx.push({ type: 'heal', i, t: 0 });
        }
        M.shownPower = p.power;
        M.shownHp = p.hp;
        for (const f of M.fx) f.t += dt;
        M.fx = M.fx.filter(f => f.t < .6);
        // HEAT fill tweens toward the live ratio: it spikes up fast on a shot and cools down smoothly,
        // so the bar reads as a living gauge rather than a stepped DOM clip. Charge (heat weapon) eases too.
        const heatTarget = clamp(p.heat / HEAT_MAX, 0, 1);
        M.heatFill += (heatTarget - M.heatFill) * Math.min(1, dt * (heatTarget > M.heatFill ? 14 : 6));
        if (Math.abs(heatTarget - M.heatFill) < .002) M.heatFill = heatTarget;
        const chargeTarget = p.weapon === 'heat' ? clamp(p.charge, 0, 1) : 0;
        M.chargeFill += (chargeTarget - M.chargeFill) * Math.min(1, dt * 18);
        if (Math.abs(chargeTarget - M.chargeFill) < .002) M.chargeFill = chargeTarget;
        if (game.floor) {
          drawPowerConduit(ui.powerMeter.getContext('2d'), M.powerW, H, p.power, M.t, M.fx);
          drawHeatConduit(ui.heatMeter.getContext('2d'), M.powerW, H, M.heatFill, M.chargeFill, M.t, heatKick, p.overheated);
        }
        const cells = Math.min(10, p.maxHp);
        drawHpBar(ui.hpCanvas.getContext('2d'), cells * 8 + 7, H, clamp(p.hp, 0, cells), cells, M.t, M.fx.filter(f => f.i < cells));
      }
      // Shared slim frame for all three bars: slanted ends, dark outline, lit top rim, dark bottom rim.
      function drawBarFrame(c, W, H) {
        for (let y = 0; y < H; y++) {
          const inset = Math.floor((H - 1 - y) / 3);
          c.fillStyle = y === 0 || y === H - 1 ? '#0b0814' : y === 1 ? '#7f9ccf' : y === H - 2 ? '#1a2240' : '#070d1c';
          c.fillRect(inset, y, W - inset - Math.floor(y / 3), 1);
        }
      }
      // HEAT: a continuous conduit in the SAME frame and width as PWR, so the two bars line up exactly.
      // The fill tweens in drawHudMeters; here we render ember ticks, a bright leading edge, a travelling
      // heat shimmer, a warn pulse, overheat alarm stripes, the heat-weapon charge overlay and the
      // per-shot recoil flash (heatKick). Replaces the old DOM clip-path bar.
      function drawHeatConduit(c, W, H, fill, charge, t, kick, overheated) {
        const px = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
        c.clearRect(0, 0, W, H);
        drawBarFrame(c, W, H);
        const top = 2, ch = H - 4, x0 = 4, inner = W - 8;
        const fw = Math.round(inner * clamp(fill, 0, 1));
        const warn = fill >= HEAT_WARN / HEAT_MAX;
        // Empty track with faint ember ticks.
        px(x0, top, inner, 1, '#16243a');
        px(x0, top + 1, inner, ch - 1, '#0d1626');
        for (let x = x0 + 3; x < x0 + inner; x += 4) px(x, top + 1, 1, ch - 2, '#101c30');
        if (fw > 0) {
          // Colour ramp amber -> orange -> red as the gauge fills; overheat flips to alarm red.
          const lo = overheated ? '#8f2442' : fill > .75 ? '#a83226' : '#8a4a18';
          const mid = overheated ? '#ff5d66' : fill > .75 ? '#ff7a3c' : '#e8892c';
          const hi = fill > .75 ? '#ffd08a' : '#ffc45a';
          for (let x = 0; x < fw; x++) {
            const sx = x0 + x;
            const shimmer = Math.max(0, Math.sin(t * 10 - x * .55)) * (warn ? .9 : .5);
            const stripe = overheated && ((x + Math.floor(t * 14)) % 6 < 3);
            px(sx, top, 1, 1, stripe ? '#ffffff' : hi);
            px(sx, top + 1, 1, ch - 2, stripe ? '#8f2442' : shimmer > .6 ? hi : mid);
            px(sx, top + ch - 1, 1, 1, lo);
          }
          for (let x = x0 + 3; x < x0 + fw; x += 4) px(x, top + 1, 1, ch - 2, 'rgba(10,16,32,.5)');
          px(x0 + fw - 1, top, 1, ch, '#fff6d8');
          if (fw > 1) px(x0 + fw - 2, top + 1, 1, ch - 2, hi);
        }
        // Warn: the frame rims blink amber. Overheat: the whole well flashes red.
        if (warn && !overheated && Math.sin(t * 8) > 0) {
          c.globalAlpha = .5; px(1, 1, W - 2, 1, '#ffc45a'); px(1, H - 2, W - 2, 1, '#ffc45a'); c.globalAlpha = 1;
        }
        if (overheated && Math.sin(t * 16) > 0) {
          c.globalAlpha = .35; px(x0, top, inner, ch, '#ff5a64'); c.globalAlpha = 1;
        }
        // Charge overlay (heat weapon): a gold fill from the left, white and flashing when fully charged.
        if (charge > 0) {
          const cw = Math.round(inner * charge);
          c.globalAlpha = .92;
          px(x0, top + 1, cw, ch - 2, charge >= 1 ? '#fff6d8' : '#ffe08a');
          px(x0, top, cw, 1, '#ffffff');
          if (cw > 0) px(x0 + cw - 1, top, 1, ch, '#ffffff');
          c.globalAlpha = 1;
          if (charge >= 1 && Math.sin(t * 24) > 0) { c.globalAlpha = .5; px(x0, top, inner, ch, '#ffffff'); c.globalAlpha = 1; }
        }
        // Per-shot recoil flash.
        if (kick > 0) { c.globalAlpha = kick * .5; px(x0, top, inner, ch, '#fff0c8'); c.globalAlpha = 1; }
      }
      function drawPowerConduit(c, W, H, power, t, fx) {
        const px = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
        c.clearRect(0, 0, W, H);
        const gun = game.player.weapon;
        const live = Math.min(POWER_LIVE, power);
        const tier = (POWER_SKINS[gun] || POWER_TIERS)[powerTier(live)];
        const STORE = { lo: '#6a5a2a', mid: '#d8c070', hi: '#fff0b0', core: '#ffffff' };
        drawBarFrame(c, W, H);
        const top = 2;
        const ch = H - 4;
        const x0 = 4;
        const inner = W - 8;
        // Wide HUDs show all 20 cells (15 live, a divider, 5 stored). Narrow ones show the 15 live cells
        // and mark the stored five as gold ticks on the frame's top edge, so nothing overflows.
        const full = inner >= POWER_MAX * 2 + 21;
        const total = full ? POWER_MAX : POWER_LIVE;
        const gapsW = (total - 1) + (full ? 2 : 0);
        const segW = Math.max(2, Math.floor((inner - gapsW) / total));
        const offset = x0 + Math.floor((inner - (segW * total + gapsW)) / 2);
        const segX = i => offset + i * (segW + 1) + (full && i >= POWER_LIVE ? 2 : 0);
        const flowPos = (t % 1.25) / 1.25 * (live + 4) - 2;
        if (!full) for (let i = 0; i < POWER_MAX - POWER_LIVE; i++) px(W - 6 - i * 2, 0, 1, 1, POWER_LIVE + i < power ? STORE.hi : '#2a2416');
        for (let i = 0; i < total; i++) {
          const sx = segX(i);
          const stored = i >= POWER_LIVE;
          if (stored && i < power) {
            // Stored power: gold reserve cells that soak up hits before the live levels do.
            px(sx, top, segW, 1, STORE.hi);
            px(sx, top + 1, segW, ch - 2, Math.sin(t * 6 + i) > .6 ? STORE.hi : STORE.mid);
            px(sx, top + ch - 1, segW, 1, STORE.lo);
            continue;
          }
          if (stored) {
            px(sx, top, segW, 1, '#2a2416');
            px(sx, top + 1, segW, ch - 1, '#120f0a');
            continue;
          }
          if (i < power) {
            // Laser: current flows along the bar. Heat: a shimmering heat wave. Arc: random crackles.
            // Acid: slow drips. Plasma: a soft breathing pulse. Rainbow: colours cycle along the bar.
            // Void: a dark bar with a bright rim and a travelling gap.
            const flow = gun === 'heat' ? Math.max(0, Math.sin(t * 9 - i * .9)) * .8
              : gun === 'arc' ? (Math.sin(t * 37 + i * 5.3) > .82 ? 1 : 0)
                : gun === 'acid' ? ((t * .7 + i * .13) % 1 < .12 ? 1 : 0)
                : gun === 'spark' ? (Math.sin(t * 29 + i * 2.1) > .7 ? 1 : 0)
                  : gun === 'plasma' ? Math.max(0, Math.sin(t * 4 - i * .4)) * .9
                    : gun === 'void' ? (Math.abs(i - ((t * 6) % 17) + 1) < 1 ? 1 : 0)
                      : Math.max(0, 1 - Math.abs(i - flowPos) / 1.6);
            const mid = gun === 'rainbow' ? RAINBOW[(i + Math.floor(t * 6)) % 6] : flow > .55 ? tier.hi : tier.mid;
            px(sx, top, segW, 1, flow > .3 ? tier.core : tier.hi);
            px(sx, top + 1, segW, ch - 2, mid);
            px(sx, top + ch - 1, segW, 1, tier.lo);
            if (gun === 'acid' && flow > .5) px(sx + Math.floor(segW / 2), top + ch - 1, 1, 2, tier.hi);
            else if (flow > .2 && gun !== 'rainbow') px(sx + Math.floor(segW / 2), top + 1, 1, ch - 2, tier.core);
          } else {
            px(sx, top, segW, 1, '#16243a');
            px(sx, top + 1, segW, ch - 1, '#0d1626');
          }
          if (i === 4 || i === 9) px(sx + segW, top + 1, 1, ch - 2, '#06091a');
        }
        if (full) px(segX(POWER_LIVE) - 2, 1, 1, H - 2, '#3d4f64');
        if (gun === 'arc' && live > 1 && Math.sin(t * 23) > .3) {
          // A tiny zigzag spark jumps between two lit segments.
          const a = Math.floor((t * 7) % Math.max(1, live - 1));
          const sx = segX(a) + Math.floor(segW / 2);
          for (let k = 0; k <= segW + 1; k++) px(sx + k, k % 2 ? 1 : 0, 1, 1, tier.core);
        }
        if (power > 0 && power <= total) {
          const hx = segX(power - 1) + segW - 1;
          px(hx, top + 1, 1, ch - 2, tier.core);
        }
        for (const f of fx) {
          if (f.i >= total) continue;
          const sx = segX(f.i);
          if (f.type === 'ignite') {
            const k = f.t / .35;
            if (k >= 1) continue;
            c.globalAlpha = 1 - k;
            px(sx - 1, 1, segW + 2, H - 2, '#ffffff');
            c.globalAlpha = 1;
          } else if (f.type === 'crack') {
            const k = f.t / .55;
            if (k >= 1) continue;
            c.globalAlpha = 1 - k;
            px(sx, top, segW, ch, k < .25 ? '#ff5a64' : '#5a2028');
            for (let y = top; y < top + ch; y++) px(sx + ((y * 3) % Math.max(1, segW)), y, 1, 1, '#ffd0c0');
            c.globalAlpha = 1;
          }
        }
      }
      // HP: the same slim slanted frame as the conduit, ten green segments, no gaps wider than 1px.
      // A slow glint sweeps the lit cells so the bar feels alive even at rest; damage/heal spawn
      // shatter/heal FX and a low-HP heartbeat pulses the remaining cells.
      function drawHpBar(c, W, H, hp, maxHp, t, fx) {
        const px = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
        c.clearRect(0, 0, W, H);
        drawBarFrame(c, W, H);
        const top = 2;
        const ch = H - 4;
        const segW = Math.max(3, Math.floor((W - 8 - (maxHp - 1)) / maxHp));
        const offset = 4 + Math.floor((W - 8 - (segW * maxHp + maxHp - 1)) / 2);
        const beatT = t % 1.1;
        const beat = hp <= 2 ? Math.max(0, 1 - Math.abs(beatT - .08) / .08) + Math.max(0, 1 - Math.abs(beatT - .3) / .08) * .7 : 0;
        const glintPos = (t * 5) % (maxHp + 8) - 4;
        for (let i = 0; i < maxHp; i++) {
          const sx = offset + i * (segW + 1);
          if (i < hp) {
            px(sx, top, segW, 1, '#c9fbd6');
            px(sx, top + 1, segW, ch - 2, '#5fe38a');
            px(sx, top + ch - 1, segW, 1, '#2f9a58');
            px(sx, top, 1, 1, '#ffffff');
            const glint = 1 - Math.abs(i - glintPos) / 1.3;
            if (glint > 0) {
              c.globalAlpha = glint * .3;
              px(sx, top, segW, ch, '#ffffff');
              c.globalAlpha = 1;
            }
            if (beat > 0) {
              c.globalAlpha = beat * .6;
              px(sx, top, segW, ch, '#ffffff');
              c.globalAlpha = 1;
            }
          } else {
            px(sx, top, segW, 1, '#16243a');
            px(sx, top + 1, segW, ch - 1, '#0d1626');
          }
        }
        for (const f of fx) {
          const sx = offset + f.i * (segW + 1);
          if (f.type === 'shatter') {
            const k = f.t / .5;
            if (k >= 1) continue;
            if (k < .16) px(sx, top, segW, ch, '#ffffff');
            c.globalAlpha = .8 * (1 - k);
            px(sx, top, Math.max(1, Math.round(segW * (1 - k))), ch, '#ff5a64');
            c.globalAlpha = 1 - k;
            for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) px(Math.round(sx + segW / 2 + dx * (1 + k * 4)), Math.round(top + ch / 2 + dy * (k * 3)), 1, 1, '#c9fbd6');
            c.globalAlpha = 1;
          } else if (f.type === 'heal') {
            const k = f.t / .4;
            if (k >= 1) continue;
            px(sx, top, Math.max(1, Math.round(segW * k)), ch, '#a8ffc2');
            px(sx + Math.max(0, Math.round(segW * k) - 1), top, 1, ch, '#ffffff');
          }
        }
      }

      // ---------- Dark rooms: an open hatch spills light inside; the room then flickers on as a whole.
      function smooth01(value) {
        const k = clamp(value, 0, 1);
        return k * k * (3 - 2 * k);
      }
      const ROOM_LIGHT_SECONDS = 1.25;
      function lightRoom(index) {
        const room = game.floor?.rooms[index];
        if (!room || room.litT >= 0) return;
        room.litT = 0;
        Sound.sfx('lightsOn');
      }
      function updateRoomLights(dt) {
        for (const room of game.floor.rooms) {
          if (room.litT < 0 || room.lit >= 1) continue;
          room.litT += dt / ROOM_LIGHT_SECONDS;
          room.lit = Math.min(1, room.litT);
        }
      }
      function litCurve(k) {
        return smooth01(k);
      }
      const ROOM_WALL_TOP = 35;
      // Build 71: the wall bottom must track the LIVE floor. It used to capture FLOOR at load (194), so after
      // the field expanded on taller screens the blackout stopped at the old floor line and left a bright
      // band across the bottom when a room's lights came on. Read FLOOR at draw time instead.
      // One shared value keeps the full room in step. The tiny, eased flutter avoids a hard strobe.
      function roomLightAt(index) {
        const room = game.floor?.rooms[index];
        if (!room || room.lit >= 1) return 1;
        if (room.litT < 0) return 0;
        const progress = clamp(room.lit, 0, 1);
        const envelope = Math.sin(progress * Math.PI);
        const flutter = envelope * (
          Math.sin(progress * Math.PI * 6) * .035 +
          Math.sin(progress * Math.PI * 3 + .7) * .018
        );
        return progress >= 1 ? 1 : clamp(litCurve(progress) + flutter, 0, 1);
      }
      function darknessAt(wx) {
        const f = game.floor;
        if (!f) return 0;
        const r = clamp(Math.floor(wx / ROOM_W), 0, FLOOR_ROOMS - 1);
        return clamp(1 - roomLightAt(r), 0, 1);
      }
      function enemyDarkness(e) {
        return darknessAt(e.x);
      }
      // Fixtures follow the same soft room-wide fade, with only a barely perceptible settling shimmer.
      function fixtureLight(wx) {
        const r = clamp(Math.floor(wx / ROOM_W), 0, FLOOR_ROOMS - 1);
        const room = game.floor?.rooms[r];
        const amount = roomLightAt(r);
        if (amount <= 0) return 0;
        const shimmer = room && room.litT >= 0 && room.lit < 1
          ? .985 + .015 * Math.sin(visualTime * 2.1 + r * 1.7)
          : 1;
        return amount * shimmer;
      }
      function drawDarkRooms(cam) {
        const f = game.floor;
        if (!f) return;
        const W = scene.width;
        for (let r = 0; r < FLOOR_ROOMS; r++) {
          const room = f.rooms[r];
          if (room.lit >= 1) continue;
          const x0 = r * ROOM_W;
          const x1 = x0 + ROOM_W;
          if (x1 - cam < 0 || x0 - cam > W) continue;
          const darkness = darknessAt(x0 + ROOM_W / 2);
          g.save();
          g.fillStyle = `rgba(3, 6, 16, ${.84 * darkness})`;
          // Clip the blackout to the wall surface, leaving the ceiling and floor edges crisp.
          g.fillRect(x0 - cam, ROOM_WALL_TOP, ROOM_W, FLOOR - ROOM_WALL_TOP);
          g.restore();

          // A cleared bulkhead leaves a quiet, tapered pool of light through its open doorway.
          const previousRoom = f.rooms[r - 1];
          if (previousRoom && previousRoom.gate.open) {
            const spill = .12 * darknessAt(x0 + 72);
            if (spill > .005) {
              g.save();
              g.globalCompositeOperation = 'lighter';
              g.globalAlpha = spill;
              fillPoly([[x0 - cam, ROOM_WALL_TOP], [x0 + 18 - cam, ROOM_WALL_TOP],
                [x0 + 154 - cam, FLOOR], [x0 - cam, FLOOR]], T('#bfe3ee'));
              g.imageSmoothingEnabled = true;
              g.globalAlpha = spill * .8;
              g.drawImage(lightSprite(T('#bfe3ee')), x0 - cam - 24, FLOOR - 122, 176, 118);
              g.restore();
              g.imageSmoothingEnabled = false;
            }
          }
        }
      }
      // Sleeping robots in the dark: only a pair of red eyes, breathing slowly.
      function drawDarkEyes(cam) {
        if (!game.floor) return;
        for (const e of game.enemies) {
          if (!e.alive || !e.species) continue;
          const d = enemyDarkness(e);
          if (d < .5) continue;
          const x = Math.round(e.x - cam);
          if (x < -20 || x > scene.width + 20) continue;
          const y = Math.round(e.y);
          if (!MOBS_CLASSIC && ELDRITCH.eyes) { ELDRITCH.eyes(e, x, y, enemyDarkness(e)); continue; }
          const breathe = .55 + .45 * Math.sin(visualTime * 2.2 + e.x);
          const slimy = e.kind === 'slime' || e.kind === 'ceiling' || SPECIES[e.species].infected;
          const glow = slimy ? '#a86aff' : '#ff3a4a';
          const eye = slimy ? PAL.alien : '#ff5a64';
          const eyes = e.kind === 'boss' ? [[-9, 16, 5, 4], [5, 16, 5, 4]] : e.kind === 'walker' ? [[-7, 10, 3, 3], [4, 10, 3, 3]] : e.kind === 'sentry' ? [[-3, 8, 6, 3]]
            : e.kind === 'ceiling' ? [[-4, 6, 2, 2], [2, 6, 2, 2]] : SPECIES[e.species].big ? [[-7, 8, 3, 3], [1, 6, 2, 2], [6, 10, 2, 2]] : [[-4, 5, 2, 2], [2, 4, 3, 3]];
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.imageSmoothingEnabled = true;
          g.globalAlpha = .32 * breathe * d;
          g.drawImage(lightSprite(glow), x - 13, y - 3, 26, 22);
          g.restore();
          g.imageSmoothingEnabled = false;
          g.save();
          g.globalAlpha = d * breathe;
          for (const [ex, ey, ew, eh] of eyes) rect(x + ex, y + ey, ew, eh, eye);
          g.restore();
        }
      }

      // ---------- Lift transit: a glass car descends through the ship's star-facing transfer tube.
      // The run report reveals in sequence, holds long enough to read, then leaves with the car.
      const LIFT_ENTER_T = 1.0;
      const LIFT_DEPART_T = 6.15;
      const LIFT_T = 8.45;
      function liftSpeed(t) {
        if (t < LIFT_ENTER_T) return .2 + .58 * smooth01(t / LIFT_ENTER_T);
        if (t < LIFT_DEPART_T) return .035 + .025 * (.5 + .5 * Math.sin(t * 1.1));
        return .06 + 1.35 * smooth01((t - LIFT_DEPART_T) / (LIFT_T - LIFT_DEPART_T));
      }
      function liftCarY(t, carH) {
        const parked = Math.round(BASE_H * .5 - carH * .55);
        const hidden = -carH - 20;
        const exit = BASE_H + carH + 22;
        if (t < LIFT_ENTER_T) return Math.round(hidden + (parked - hidden) * smooth01(t / LIFT_ENTER_T));
        const depart = smooth01((t - LIFT_DEPART_T) / (LIFT_T - LIFT_DEPART_T));
        return Math.round(parked + Math.sin(t * 2.1) * .7 + (exit - parked) * depart);
      }
      function startLift() {
        const fromDeck = run.deck;
        const fromFloor = run.floor;
        run.kills += game.defeated;
        run.time += game.elapsed;
        run.floor++;
        if (run.floor >= FLOORS_PER_DECK) {
          run.floor = 0;
          run.deck++;
        }
        const p = game.player;
        const summary = {
          hp: p.hp, maxHp: p.maxHp, power: p.power, weapon: p.weapon,
          credits: run.credits, kills: run.kills, seconds: Math.floor(run.time),
          rooms: game.floor?.rooms.filter(room => room.cleared).length || FLOOR_ROOMS,
          seed: run.seed
        };
        lift = { t: 0, dist: 0, done: false, deck: run.deck, floor: run.floor, fromDeck, fromFloor, summary, chimeAt: 0 };
        setObjective(`${DECKS[run.deck].name} F${run.floor + 1}`);
        setMode('lift');
        Sound.sfx('lift');
      }
      function updateLift(dt) {
        if (!lift) return;
        lift.t += dt;
        lift.dist += liftSpeed(lift.t) * 240 * dt;
        // A soft tick each time a tube marker passes during travel.
        const pass = Math.floor(lift.dist / 96);
        if (pass > lift.chimeAt) {
          lift.chimeAt = pass;
          Sound.sfx('reelTick');
        }
        if (lift.t < LIFT_T || lift.done) return;
        lift.done = true;
        const carry = game.player;
        applyDeckTheme();
        game = makeGame('floor', carry);
        saveRun();
        camera = clamp(game.player.x - scene.width * .4, 0, Math.max(0, game.worldWidth - scene.width));
        accumulator = 0;
        syncHud();
        setMode('playing');
        Sound.sfx('airlock', 1);
      }
      function drawShaftStrip(x0, w, d, outer, accent) {
        const H = scene.height;
        const wall = g.createLinearGradient(x0, 0, x0 + w, 0);
        wall.addColorStop(0, '#050a17');
        wall.addColorStop(.5, T('#13243c'));
        wall.addColorStop(1, '#050a17');
        g.fillStyle = wall;
        g.fillRect(x0, 0, w, H);
        // Far wall plates slide slowly; close ribs and guide pipes move faster for tunnel depth.
        for (let i = -1; i < 7; i++) {
          const y = ((i * 48 - d * .32) % 288 + 288) % 288 - 24;
          rect(x0, y, w, 1, T('#1a2a40'));
          rect(x0, y + 1, w, 1, T('#0e1828'));
          for (let k = 6; k < w - 4; k += 14) rect(x0 + k, y + 6, 1, 1, T('#3d4f64'));
        }
        g.save();
        g.globalAlpha = .12;
        rect(outer > 0 ? x0 : x0 + Math.round(w * .5), 0, Math.round(w * .5), H, accent);
        g.restore();
        const pipeX = Math.round(x0 + w * (outer > 0 ? .3 : .7));
        rect(pipeX - 3, 0, 7, H, T('#1d2c40'));
        rect(pipeX - 1, 0, 1, H, T('#7890a7'));
        rect(pipeX + 1, 0, 1, H, T('#0a1422'));
        for (let i = -1; i < 9; i++) {
          const y = ((i * 40 - d * .58) % 320 + 320) % 320 - 20;
          rect(pipeX - 4, y, 9, 3, T('#33465d'));
          rect(pipeX - 4, y, 9, 1, T('#6f86a0'));
        }
        for (let i = -1; i < 4; i++) {
          const y = ((i * 90 - d) % 360 + 360) % 360 - 40;
          const near = clamp(1 - Math.abs(y + 3 - H / 2) / 72, 0, 1);
          rect(x0, y, w, 7, T('#1d2f45'));
          rect(x0, y, w, 1, T('#52617d'));
          rect(x0, y + 6, w, 1, T('#0b1422'));
          for (let k = 3; k < w; k += 9) rect(x0 + k, y + 2, 4, 3, T('#0e1828'));
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.imageSmoothingEnabled = true;
          g.globalAlpha = (.08 + near * .28) * (.92 + .08 * Math.sin(visualTime * 2.2 + i));
          g.drawImage(lightSprite(accent), x0 + w / 2 - 24, y - 17, 48, 48);
          g.restore();
          g.imageSmoothingEnabled = false;
          rect(x0 + 4, y + 8, Math.max(1, w - 8), 2, tintMix(T('#7fb0c0'), '#d8f0f4', near * .62));
        }
        // Outer bevel catches the deck signal; the far edge falls into a cool shadow.
        g.save();
        for (let k = 0; k < 3; k++) {
          g.globalAlpha = .2 - k * .06;
          const bw = Math.round(w * (.18 + k * .14));
          rect(outer > 0 ? x0 + w - bw : x0, 0, bw, H, '#02040a');
        }
        g.restore();
        rect(outer > 0 ? x0 + w - 1 : x0, 0, 1, H, accent);
      }
      function drawLiftTube(x0, w, d, accent) {
        const H = scene.height;
        const cx = Math.round(x0 + w / 2);
        g.save();
        g.globalAlpha = .32;
        rect(x0 + 3, 0, Math.max(1, w - 6), H, '#071329');
        g.restore();
        const glass = g.createLinearGradient(x0, 0, x0 + w, 0);
        glass.addColorStop(0, 'rgba(4, 10, 24, .2)');
        glass.addColorStop(.48, 'rgba(24, 52, 88, .12)');
        glass.addColorStop(1, 'rgba(4, 10, 24, .3)');
        g.fillStyle = glass;
        g.fillRect(x0 + 3, 0, Math.max(1, w - 6), H);
        for (const side of [0, 1]) {
          const rx = side ? x0 + w - 8 : x0 + 4;
          rect(rx, 0, 4, H, T('#1d2c40'));
          rect(rx + (side ? 2 : 0), 0, 1, H, accent);
          rect(rx + (side ? 0 : 3), 0, 1, H, T('#0a1422'));
        }
        for (let i = -1; i < 7; i++) {
          const y = ((i * 42 - d * 1.15) % 294 + 294) % 294 - 26;
          const near = clamp(1 - Math.abs(y + 3 - H * .52) / 100, 0, 1);
          rect(x0 + 3, y, Math.max(1, w - 6), 5, T('#24384d'));
          rect(x0 + 3, y, Math.max(1, w - 6), 1, T('#7890a7'));
          rect(x0 + 3, y + 4, Math.max(1, w - 6), 1, T('#091322'));
          rect(cx - 2, y + 1, 4, 2, tintMix(T('#33465d'), accent, .18 + near * .42));
          if (near > .12) {
            g.save();
            g.globalCompositeOperation = 'lighter';
            g.imageSmoothingEnabled = true;
            g.globalAlpha = .1 + near * .16;
            g.drawImage(lightSprite(accent), cx - 20, y - 12, 40, 30);
            g.restore();
            g.imageSmoothingEnabled = false;
          }
        }
        rect(x0, 0, 1, H, '#030712');
        rect(x0 + w - 1, 0, 1, H, '#030712');
      }
      // A real elevator rides on hoist ropes and a traveling cable, not solid guide bars. This draws a
      // small bundle of cables that sway gently down the shaft while junction clips scroll past with the
      // descent, so the shaft reads as wired machinery behind the glass car.
      function drawLiftWiring(rx, d, accent) {
        const H = scene.height;
        const swayAt = y => Math.round(Math.sin(y * .05 + d * .02) * 1.5);
        for (const [ox, wdt, col] of [[-2, 1, T('#22344c')], [0, 2, T('#3d5674')], [2, 1, T('#16222f')]]) {
          for (let y = 0; y < H; y += 2) rect(rx + ox + swayAt(y + ox * 8), y, wdt, 2, col);
        }
        for (let y = 0; y < H; y += 2) rect(rx + swayAt(y), y, 1, 2, tintMix(T('#6f86a0'), accent, .28));
        for (let i = -1; i < 9; i++) {
          const y = ((i * 34 - d * .9) % 306 + 306) % 306 - 17;
          const sw = swayAt(y);
          rect(rx - 3 + sw, y, 7, 3, T('#33465d'));
          rect(rx - 3 + sw, y, 7, 1, T('#7890a7'));
          rect(rx - 1 + sw, y + 1, 1, 1, accent);
        }
      }
      function drawGlassLift(x0, w, d, sp, t, accent) {
        const H = scene.height;
        const carH = 118;
        const carW = Math.max(26, w - 14);
        const carX = Math.round(x0 + (w - carW) / 2);
        const carY = liftCarY(t, carH);
        const cx = Math.round(carX + carW / 2);
        const windowX = carX + 6;
        const windowW = Math.max(8, carW - 12);
        const windowY = carY + 18;
        const floorY = carY + carH - 20;
        const windowH = Math.max(20, floorY - windowY + 2);
        const motion = clamp(sp, 0, 1.2);
        // The traveling cable runs down the cabin MIDLINE (top to bottom), behind the glass car, while
        // the side guide rails stay defined metal. The wiring shows above and below the cabin.
        drawLiftWiring(cx, d, accent);
        const leftRail = x0 + 4;
        const rightRail = x0 + w - 8;
        rect(leftRail, 0, 3, H, T('#16243a'));
        rect(leftRail + 1, 0, 1, H, '#6f86a0');
        rect(rightRail, 0, 3, H, T('#16243a'));
        rect(rightRail + 1, 0, 1, H, '#0a1422');
        // Deep contact shadow makes the carriage sit inside the tube rather than float over it.
        g.save();
        g.globalAlpha = .44;
        rect(carX - 4, carY + 6, carW + 8, carH, '#02040a');
        g.restore();
        rect(carX - 3, carY, carW + 6, carH, '#030712');
        rect(carX - 2, carY + 2, carW + 4, carH - 4, T('#33465d'));
        rect(carX, carY + 3, carW, carH - 6, T('#16243a'));
        rect(carX + 2, carY + 4, carW - 4, 2, T('#a9bccd'));
        rect(carX + 2, carY + 6, 2, carH - 12, accent);
        rect(carX + carW - 4, carY + 6, 2, carH - 12, T('#0a1422'));
        // Menu-space stars and planetary color remain visible through the cool, layered glass.
        const pane = g.createLinearGradient(windowX, windowY, windowX + windowW, windowY + windowH);
        pane.addColorStop(0, 'rgba(32, 67, 112, .42)');
        pane.addColorStop(.55, 'rgba(9, 22, 45, .28)');
        pane.addColorStop(1, 'rgba(3, 10, 25, .58)');
        g.fillStyle = pane;
        g.fillRect(windowX, windowY, windowW, windowH);
        rect(windowX, windowY, windowW, 1, '#a9d3e2');
        rect(windowX, windowY + windowH - 1, windowW, 1, T('#45607a'));
        const p = game.player;
        const keep = { x: p.x, y: p.y, grounded: p.grounded, vx: p.vx, aim: p.aim, aimX: p.aimX, aimY: p.aimY,
          hairY: p.hairY, capeY: p.capeY, hairX: p.hairX, capeX: p.capeX, face: p.face, animMove: p.animMove, arcOn: p.arcOn, arc: p.arc };
        Object.assign(p, { x: cx - p.w / 2, y: floorY - p.h, grounded: true, vx: 0, aim: 1, aimX: .24, aimY: -.97, face: 1, animMove: 0,
          hairY: -2.2 - motion * 2.4 + Math.sin(t * 3.2) * .35,
          capeY: -2.8 - motion * 3.1,
          hairX: -1.4 - motion * 1.3,
          capeX: -2.5 - motion * 2 + Math.sin(t * 2.4) * .5 });
        g.save();
        g.beginPath();
        g.rect(windowX + 2, windowY + 1, Math.max(1, windowW - 4), Math.max(1, windowH - 2));
        g.clip();
        // Overhead cabin light and its falloff tie the rider into the capsule.
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.imageSmoothingEnabled = true;
        g.globalAlpha = .18 + .04 * Math.sin(t * 2.4);
        g.drawImage(lightSprite(accent), cx - 32, windowY - 8, 64, windowH + 22);
        g.restore();
        g.imageSmoothingEnabled = false;
        // The rider is drawn larger than world scale so he reads clearly inside the glass car; he grows
        // about his planted feet, staying on the cabin floor.
        g.save();
        const riderK = 1.7;
        g.translate(cx, floorY);
        g.scale(riderK, riderK);
        g.translate(-cx, -floorY);
        drawPlayer(0);
        g.restore();
        g.restore();
        Object.assign(p, keep);
        // Reflections, status lamps and the armored sill are drawn over the rider as glass/front trim.
        g.save();
        g.globalAlpha = .12;
        fillPoly([[windowX + 3, windowY + 2], [windowX + 12, windowY + 2], [windowX + windowW - 5, windowY + windowH - 2], [windowX + windowW - 11, windowY + windowH - 2]], '#e8f4ff');
        g.globalAlpha = .08;
        rect(windowX + 3, windowY + 10 + Math.floor((d * .08) % Math.max(1, windowH - 12)), windowW - 6, 1, '#ffffff');
        g.restore();
        rect(carX - 2, carY + 13, carW + 4, 5, T('#1d2c40'));
        rect(carX - 2, carY + 13, carW + 4, 1, T('#7890a7'));
        rect(carX - 2, floorY - 2, carW + 4, 5, T('#465d75'));
        rect(carX - 2, floorY - 2, carW + 4, 1, '#d8e3eb');
        for (let k = 0; k < Math.max(1, Math.floor((carW - 8) / 12)); k++) {
          const sx = carX + 4 + k * 12;
          rect(sx, floorY + 1, 7, 2, k % 2 ? T('#1a1420') : PAL.warm);
        }
        rect(cx - 3, carY + 7, 6, 3, T('#0a1422'));
        rect(cx - 2, carY + 8, 4, 1, accent);
        rect(carX + 6, carY + 5, 4, 2, Math.sin(t * 2.2) > -.35 ? accent : T('#33465d'));
        rect(carX + carW - 10, carY + 5, 4, 2, Math.sin(t * 2.2 + 1.1) > -.35 ? PAL.warm : T('#33465d'));
        rect(carX - 2, carY + carH - 10, carW + 4, 7, T('#1d2c40'));
        rect(carX - 2, carY + carH - 10, carW + 4, 1, T('#6f86a0'));
        for (let k = 0; k < Math.max(1, Math.floor((carW + 2) / 8)); k++) rect(carX - 1 + k * 8, carY + carH - 8, 4, 3, k % 2 ? '#1a1420' : PAL.warm);
        // Direction indicator only: a pair of down-chevrons, no text (the manifest carries the words).
        const arrowA = smooth01(t / .35);
        if (arrowA > .001) {
          g.save();
          g.globalAlpha = arrowA;
          for (let c = 0; c < 2; c++) {
            const yy = carY + 6 + c * 4;
            fillPoly([[cx - 4, yy], [cx, yy + 3], [cx + 4, yy], [cx + 4, yy + 1], [cx, yy + 4], [cx - 4, yy + 1]], c ? accent : '#e5f4ff');
          }
          g.restore();
        }
      }
      function drawLiftCard(x0, w, t) {
        const H = scene.height;
        const deckIndex = lift ? lift.deck : run.deck;
        const floor = lift ? lift.floor : run.floor;
        const deck = DECKS[deckIndex];
        const accent = { blue: '#7fb2ff', orange: '#ffb35a', purple: '#c49bff' }[deck.key];
        const summary = lift?.summary || { hp: game.player.hp, maxHp: game.player.maxHp, power: game.player.power, weapon: game.player.weapon, credits: run.credits, kills: run.kills, seconds: Math.floor(run.time), rooms: FLOOR_ROOMS };
        const enter = smooth01((t - .25) / .75);
        // The manifest stays pinned while the car departs; only its entrance animates.
        const alpha = enter;
        const uiT = Math.min(t, LIFT_DEPART_T);
        const panelW = Math.max(38, Math.round(w - 20));
        const left = Math.round(x0 + (w - panelW) / 2 + (1 - enter) * 12);
        const right = left + panelW;
        const top = Math.round(18 + (1 - enter) * 8);
        const bottom = H - 18;
        const cx = Math.round((left + right) / 2);
        const inner = panelW - 20;
        if (alpha > .001) {
          g.save();
          g.globalAlpha = alpha;
          rect(left - 5, top + 5, panelW + 10, bottom - top, '#02040a');
          const glass = g.createLinearGradient(left, top, left, bottom);
          glass.addColorStop(0, 'rgba(15, 31, 65, .94)');
          glass.addColorStop(.52, 'rgba(8, 18, 42, .92)');
          glass.addColorStop(1, 'rgba(5, 10, 28, .96)');
          g.fillStyle = glass;
          g.fillRect(left, top, panelW, bottom - top);
          rect(left, top, panelW, 2, accent);
          rect(left, top + 2, 2, bottom - top - 4, T('#344c72'));
          rect(right - 2, top + 2, 2, bottom - top - 4, T('#101a30'));
          rect(left, bottom - 2, panelW, 2, T('#0a1225'));
          for (const [cx0, cy0] of [[left + 2, top + 3], [right - 7, top + 3], [left + 2, bottom - 5], [right - 7, bottom - 5]]) {
            rect(cx0, cy0, 5, 2, PAL.warm);
            rect(cx0 + 1, cy0 + 2, 3, 1, '#1a1420');
          }
          const sweepX = left + 4 + ((uiT * 22) % Math.max(1, panelW - 8));
          g.globalAlpha = alpha * .08;
          rect(sweepX, top + 4, 1, bottom - top - 8, '#ffffff');
          g.restore();
        }
        const reveal = (at, duration = .38) => smooth01((t - at) / duration);
        const text = (value, x, y, color, size, align, at, duration = .38) => {
          const show = reveal(at, duration);
          label(value, x, Math.round(y + (1 - show) * 3), color, size, align, alpha * show);
        };
        const count = (value, at, duration = .7) => Math.floor(Math.max(0, value) * reveal(at, duration));
        text('TRANSIT MANIFEST', cx, top + 12, '#9fb6d0', 5, 'center', .42);
        text('NEXT STOP', cx, top + 24, '#d8e7f1', 6, 'center', .62);
        const titleSize = clamp(Math.floor(inner / 7.4), 8, 14);
        text(`${deck.name} DECK`, cx, top + 42, accent, titleSize, 'center', .68);
        const threat = Math.round(floorDifficulty(deckIndex, floor) * 100);
        text(`FLOOR ${String(floor + 1).padStart(2, '0')}  /  THREAT ${threat}%`, cx, top + 56, '#fff2d4', 5, 'center', .92);
        const step = deckIndex * FLOORS_PER_DECK + floor;
        const segGap = 2;
        const segW = Math.max(3, Math.floor((panelW - 32 - segGap * 8) / (DECKS.length * FLOORS_PER_DECK)));
        const total = segW * (DECKS.length * FLOORS_PER_DECK) + segGap * (DECKS.length * FLOORS_PER_DECK - 1);
        const start = cx - total / 2;
        const barAlpha = alpha * reveal(1.08, .6);
        g.save();
        g.globalAlpha = barAlpha;
        for (let i = 0; i < DECKS.length * FLOORS_PER_DECK; i++) {
          const pulse = i === step ? .5 + .5 * Math.sin(uiT * 3.2) : 1;
          const color = i < step ? T('#7ff0e0') : i === step ? tintMix(accent, '#ffffff', .24 + pulse * .22) : T('#33465d');
          rect(start + i * (segW + segGap), top + 66, segW, 4, color);
        }
        g.restore();
        rect(left + 10, top + 76, panelW - 20, 1, tintMix(accent, '#0b0814', .48));
        text('CARRYOVER', left + 12, top + 88, '#9fb6d0', 5, 'left', 1.25);
        const cols = [left + 12 + inner * .18, cx, right - 12 - inner * .18];
        text('HP', cols[0], top + 101, '#7dff9a', 5, 'center', 1.42);
        text(`${count(summary.hp, 1.42)}/${summary.maxHp}`, cols[0], top + 113, '#e8f4ec', 8, 'center', 1.42);
        text('POWER', cols[1], top + 101, '#ff9a7a', 5, 'center', 1.52);
        text(String(count(summary.power, 1.52)).padStart(2, '0'), cols[1], top + 113, '#fff0df', 8, 'center', 1.52);
        text('CREDITS', cols[2], top + 101, '#ffd36c', 5, 'center', 1.62);
        text(String(count(summary.credits, 1.62)), cols[2], top + 113, '#fff1d0', 8, 'center', 1.62);
        text('LOADOUT', left + 12, top + 128, '#9fb6d0', 5, 'left', 1.76);
        text((WEAPONS[summary.weapon]?.name || '').toUpperCase(), right - 12, top + 128, WEAPONS[summary.weapon]?.light || '#fff6dc', 6, 'right', 1.76);
        rect(left + 10, top + 137, panelW - 20, 1, tintMix(accent, '#0b0814', .48));
        text('RUN SUMMARY', left + 12, top + 149, '#9fb6d0', 5, 'left', 1.95);
        text(`${String(count(summary.kills, 2.05, .85)).padStart(2, '0')} HOSTILES`, left + 12, top + 164, '#e6edf5', 6, 'left', 2.05, .5);
        const sec = count(summary.seconds, 2.05, .85);
        text(`${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')} RUN TIME`, right - 12, top + 164, '#e6edf5', 6, 'right', 2.05, .5);
        text(`${String(summary.rooms).padStart(2, '0')} / ${FLOOR_ROOMS} ROOMS SECURED`, cx, top + 180, accent, 5, 'center', 2.32, .5);
      }
      function drawLiftScene() {
        const W = scene.width;
        const H = scene.height;
        const t = lift ? lift.t : 0;
        const d = lift ? lift.dist : 0;
        const sp = liftSpeed(t);
        const pw = W / 5;
        const deck = DECKS[lift ? lift.deck : run.deck];
        const accent = { blue: '#7fb2ff', orange: '#ffb35a', purple: '#c49bff' }[deck.key];
        // Reuse the title screen's exact pixel-space backdrop, then frame it as a view through the ship.
        drawSpace(visualTime, 120);
        g.save();
        g.globalAlpha = .24;
        rect(0, 0, W, H, '#030817');
        g.restore();
        drawShaftStrip(0, Math.round(pw), d, -1, accent);
        drawLiftTube(Math.round(pw), Math.round(pw), d, accent);
        drawShaftStrip(Math.round(pw * 4), W - Math.round(pw * 4), d, 1, accent);
        drawGlassLift(Math.round(pw), Math.round(pw), d, sp, t, accent);
        drawLiftCard(Math.round(pw * 2), Math.round(pw * 2), t);
        for (const i of [1, 2, 4]) {
          const x = Math.round(i * pw);
          rect(x - 1, 0, 3, H, '#070d1a');
          rect(x, 0, 1, H, i === 2 ? accent : T('#2c4459'));
          rect(x + 2, 0, 1, H, '#02050c');
        }
        if (!vignette || vignette.width !== W) buildVignette();
        g.save();
        g.globalAlpha = .66;
        g.drawImage(vignette, 0, 0);
        g.restore();
        const fadeIn = 1 - smooth01(t / .42);
        const fadeOut = smooth01((t - (LIFT_T - .35)) / .35);
        const fade = Math.max(fadeIn * .72, fadeOut);
        if (fade > .001) {
          g.save();
          g.globalAlpha = fade;
          rect(0, 0, W, H, '#000000');
          g.restore();
        }
      }

      function dropCell(x, y, kind, value = 1) {
        const rest = surfaceBelow(x, y + 30);
        if (kind === 'coin') {
          // Coins burst out with a little velocity, bounce on the ground, then settle and bob.
          game.floor.drops.push({ x, y: y + 8, groundY: rest.y, life: Infinity, kind, value, vx: (Math.random() - .5) * 120, vy: -170 - Math.random() * 90, bounces: 0, settled: false, spin: Math.random() * 6 });
          return;
        }
        // Cells pop up out of the kill and sink to their hover height, then float there.
        game.floor.drops.push({ x, y: y + 6, floatY: rest.y - 23, groundY: rest.y, life: kind === 'power' ? 12 : Infinity, kind, value,
          vx: (Math.random() - .5) * 60, vy: -150 - Math.random() * 60, settled: kind === 'mini' });
      }
      function updateCoins(dt) {
        const p = game.player;
        for (const d of game.floor.drops) {
          if (d.kind !== 'coin') {
            if (d.settled || d.floatY === undefined) continue;
            d.vy += 420 * dt;
            d.x = clamp(d.x + d.vx * dt, 4, game.worldWidth - 4);
            d.y += d.vy * dt;
            if (d.vy > 0 && d.y >= d.floatY) {
              d.y = d.floatY;
              d.settled = true;
            }
            continue;
          }
          const near = Math.hypot(p.x + p.w / 2 - d.x, p.y + 13 - d.y);
          if (d.settled && near < 46) {
            // Magnet: settled coins slide to Aurel.
            const k = Math.min(1, dt * 11);
            d.x += (p.x + p.w / 2 - d.x) * k;
            d.y += (p.y + 14 - d.y) * k;
            continue;
          }
          if (d.settled) continue;
          d.vy += 560 * dt;
          d.x = clamp(d.x + d.vx * dt, 4, game.worldWidth - 4);
          d.y += d.vy * dt;
          const floorY = surfaceBelow(d.x, d.y + 4).y;
          if (d.vy > 0 && d.y >= floorY - 5) {
            d.y = floorY - 5;
            d.groundY = floorY;
            d.bounces++;
            d.vy = -d.vy * .45;
            d.vx *= .6;
            if (Math.abs(d.vy) < 60 || d.bounces >= 2) {
              d.settled = true;
              d.vy = 0;
              d.vx = 0;
              d.y = floorY - 5;
            }
            Sound.sfx('coinBounce', Math.min(1, Math.abs(d.vy) / 120));
          }
        }
      }

      // Floating text above Aurel's head replaces the old toast cards: it rises, fades, and stacks.
      function popHead(text, color) {
        if (!game.popups) game.popups = [];
        game.popups.push({ text, color, t: 0 });
        if (game.popups.length > 4) game.popups.shift();
      }
      function updateHeadPopups(dt) {
        if (!game.popups) return;
        for (const pop of game.popups) pop.t += dt;
        game.popups = game.popups.filter(pop => pop.t < 1.05);
      }
      function drawHeadPopups(cam) {
        if (!game.popups?.length) return;
        const p = game.player;
        const hot = game.floor && (p.overheated || p.heat >= HEAT_WARN);
        const base = Math.round(p.y - (hot ? 34 : 9));
        const x = Math.round(p.x + p.w / 2 - cam);
        const n = game.popups.length;
        game.popups.forEach((pop, i) => {
          const k = Math.min(1, pop.t / .9);
          const rise = Math.round((1 - Math.pow(1 - k, 3)) * 14);
          const alpha = pop.t < .6 ? 1 : Math.max(0, 1 - (pop.t - .6) / .45);
          const size = pop.t < .1 ? 9 : 8;
          label(pop.text, x, base - rise - (n - 1 - i) * 9, pop.color, size, 'center', alpha);
        });
      }

      function hurt(direction) {
        const p = game.player;
        if (p.invuln > 0 || mode !== 'playing') return;
        if (!dev.life) p.hp -= 1;
        const hadPower = p.power;
        // UNLI life also shields PWR: a hit costs neither HP nor power while the toggle is on.
        if (game.floor && !dev.life) p.power = Math.max(1, p.power - 1);
        p.invuln = 1.15;
        p.vx = direction * 95;
        p.vy = -130;
        p.hairVX += 55;
        p.hairVY -= 40;
        p.capeVX += 40;
        p.capeVY -= 30;
        p.launchTime = 0;
        game.shake = 3;
        burst(p.x + p.w / 2, p.y + 12, PAL.danger, 12, 70);
        // Hurt spark: a white impact ring plus a few hot flecks so a hit reads as a sharp sting.
        game.particles.push({ type: 'ring', x: p.x + p.w / 2, y: p.y + 12, vx: 0, vy: 0, life: .22, maxLife: .22, color: '#ffd0c0', size: 13 });
        for (let i = 0; i < 5; i++) game.particles.push({ type: 'twinkle', x: p.x + p.w / 2 + (Math.random() - .5) * 12, y: p.y + 12 + (Math.random() - .5) * 12, vx: (Math.random() - .5) * 70, vy: (Math.random() - .5) * 70, life: .3, maxLife: .3, color: i % 2 ? '#ffffff' : '#ff8f8f', size: 1 });
        syncHud();
        if (p.hp <= 0) endGame(false);
        else {
          if (game.floor) popHead(dev.life ? 'UNLI LIFE' : hadPower > 1 ? '-1 HP  -1 PWR' : '-1 HP', dev.life ? '#7ff0e0' : '#ff5a64');
          Sound.sfx('hurt');
          Sound.sfx('grunt', (p.gruntN = ((p.gruntN || 0) + 1) % 2));
          game.hurtFlash = .3;
        }
      }

      function pitFall() {
        const p = game.player;
        const vulnerable = p.invuln <= 0;
        p.x = p.safeX;
        p.y = p.safeY;
        p.vx = 0;
        p.vy = 0;
        p.launchTime = 0;
        p.grounded = true;
        if (vulnerable) {
          hurt(0);
          showToast('WATCH YOUR STEP', 'Jump across the broken floor.');
        }
      }

      function hitGate(bullet) {
        const gate = game.gate;
        burst(bullet.x, bullet.y + 2, bullet.kind === 'pulse' ? PAL.pulse : PAL.danger, 8, 58);
        if (bullet.kind === 'pulse') {
          gate.hp--;
          game.shake = 2.5;
          if (gate.hp <= 0) {
            gate.open = true;
            burst(gate.x + 10, 111, PAL.pulse, 32, 110);
            showToast('RELAY SEAL BROKEN', 'The reactor wing is open. Reach the shuttle.');
            beep(300, .5, 'triangle', .07, 850);
            syncHud();
          } else {
            showToast('SEAL FRACTURED', `${gate.hp} pulse hits remaining.`);
            beep(220, .18, 'sawtooth', .04, 110);
          }
        } else if (gate.hintCd <= 0) {
          showToast('BLASTER INEFFECTIVE', game.upgrade.taken ? 'Switch to PULSE with 2 or SWAP.' : 'The seal needs pulse energy from the west hangar.');
          gate.hintCd = 3.5;
          beep(120, .13, 'square', .026, 80);
        }
      }
