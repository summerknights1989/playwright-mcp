      // ---------- Build 51 ELDRITCH logic: bullet-hell movesets for all fifteen manifestations.
      // Reuses the Build 50 physics / awareness / attacker-cap skeleton (fairness floors intact) and
      // replaces every attack with a telegraphed danmaku pattern. All fire is kind:'enemy' + eld:true so
      // the existing collision / gate / light pipeline handles it; the eld tag routes render + trail.
      const ELD_VOICE = e => ({ ...robotEar(e), key: e.species });
      function eldSense(e, dt, want) {
        if (want >= (e.awareness || 0)) {
          if (!e.awareness && want > 0) {
            e.noticeT = .4;
            if (game.floor.alertCd <= 0) { Sound.sfx('eldAggro', ELD_VOICE(e)); game.floor.alertCd = .6; }
          }
          e.awareness = want; e.calmT = 1.4;
        } else {
          e.calmT = Math.max(0, (e.calmT || 0) - dt);
          if (e.calmT <= 0) e.awareness = want;
        }
        e.noticeT = Math.max(0, (e.noticeT || 0) - dt);
      }
      // Ambient life: spores / ichor drift off every body so the roster feels inhabited, not static.
      function eldAmbient(e, dt) {
        if (e.room !== game.floor.active || enemyDarkness(e) > 0) return;
        e.eldT = (e.eldT || 0) - dt;
        if (e.eldT > 0 || game.particles.length > 520) return;
        e.eldT = .14 + Math.random() * .22;
        const d = eldOf(e), sp = SPECIES[e.species], b = enemyBox(e);
        const organic = sp.organic || sp.infected;
        const x = b.x + Math.random() * b.w, y = b.y + Math.random() * b.h * .7;
        if (organic) game.particles.push({ x, y: b.y + b.h - 2, vx: (Math.random() - .5) * 6, vy: 8 + Math.random() * 10, life: .5, maxLife: .5, color: Math.random() > .5 ? d.ichor : d.body[1], size: 1, type: 'drip' });
        else game.particles.push({ x, y, vx: (Math.random() - .5) * 10, vy: -10 - Math.random() * 14, life: .7, maxLife: .7, color: Math.random() > .6 ? d.glow : d.body[2], size: 1, type: 'mote' });
      }
      // ---------- bullet archetypes ----------
      function eldPush(b) {
        if (!eldRoom()) return null;
        b.kind = 'enemy'; b.eld = true; b.age = 0; b.smoke = 0;
        b.glow = b.glow || eldOf({ species: b.sp }).glow;
        game.bullets.push(b);
        return b;
      }
      function eldShard(e, mx, my, ux, uy, speed, o = {}) {
        return eldPush({ sp: e.species, x: mx - 6, y: my - 3, w: 12, h: 6, vx: ux * speed, vy: uy * speed, dirX: ux, dirY: uy, life: o.life || 3.2, glow: o.glow, shape: 'shard' });
      }
      function eldOrb(e, mx, my, ux, uy, speed, o = {}) {
        return eldPush({ sp: e.species, x: mx - 4, y: my - 4, w: 9, h: 9, vx: ux * speed, vy: uy * speed, dirX: ux, dirY: uy, life: o.life || 3.4, glow: o.glow, shape: 'orb' });
      }
      // A lobbed goo orb that follows the exact ballistic arc shown by the telegraph (drawLobArc /
      // drawLobTarget). Build 56: the spit used to fire a straight orb along the lob's initial tangent,
      // so the outline landed at the player's feet while the shot sailed over them. Now it flies the arc.
      function eldLob(e, sx, sy, lob, o = {}) {
        return eldPush({ sp: e.species, x: sx - 4, y: sy - 4, w: 9, h: 9, vx: lob.vx, vy: lob.vy, g: lob.g, dirX: Math.sign(lob.vx) || 1, dirY: 0, life: o.life || 3, glow: o.glow, shape: 'orb' });
      }
      function eldWisp(e, mx, my, ux, uy, speed, o = {}) {
        const b = eldOrb(e, mx, my, ux, uy, speed, o);
        if (b) { b.shape = 'wisp'; b.wisp = { amp: o.amp || 26, freq: o.freq || 7, base: uy * speed }; b.vx = ux * speed; }
        return b;
      }
      // Build 61 HOLLOW CHOIR spore: a slow, weaving ichor droplet that sheds a drip trail. The infected
      // signature projectile — reads as something coughed up rather than fired.
      function eldSpore(e, mx, my, ux, uy, speed, o = {}) {
        const b = eldOrb(e, mx, my, ux, uy, speed, o);
        if (b) { b.shape = 'spore'; b.wisp = { amp: o.amp || 16, freq: o.freq || 5, base: uy * speed }; b.vx = ux * speed; }
        return b;
      }
      function eldBell(e, sx, sy, lob, o = {}) {
        return eldPush({ sp: e.species, x: sx - 5, y: sy - 5, w: 10, h: 10, vx: lob.vx, vy: lob.vy, g: lob.g, dirX: Math.sign(lob.vx) || 1, dirY: 0, life: 3, glow: o.glow, shape: 'bell', bell: true, ring: o.ring || 6, ringSpeed: o.ringSpeed || 70 });
      }
      function eldRain(e, x, o = {}) {
        return eldPush({ sp: e.species, x: x - 3, y: SHOT_TOP + 2, w: 6, h: 12, vx: 0, vy: o.speed || 92, dirX: 0, dirY: 1, life: 2.6, glow: o.glow, shape: 'rain', rain: true });
      }
      function eldWave(e, x, y, dir) {
        const waveY = surfaceBelow(x, y ?? FLOOR).y;
        eldPush({ sp: e.species, x: x + dir * 18 - 7, y: waveY - 12, waveY, w: 14, h: 12, vx: dir * 168, vy: 0, dirX: dir, dirY: 0, life: 1.5, shape: 'wave', wave: true });
        for (let i = 0; i < 5; i++) game.particles.push({ x: x + dir * (6 + i * 4), y: waveY - 2, vx: dir * 30, vy: -20 - Math.random() * 30, life: .3, maxLife: .3, color: eldOf(e).ichor, size: 1 });
        game.shake = Math.max(game.shake, 3);
        Sound.sfx('eldWave', ELD_VOICE(e));
      }
      function eldMine(e, x, y, o = {}) {
        return eldPush({ sp: e.species, x: x - 5, y: y - 5, w: 10, h: 10, vx: 0, vy: 0, dirX: 1, dirY: 0, life: (o.fuse || 1.2) + .1, glow: o.glow, shape: 'mine', mine: o.fuse || 1.2, mineMax: o.fuse || 1.2, pop: o.pop || 4, tick: 0 });
      }
      // A full 360° ring (Build 71 removed the player-facing dodge gap). Build 72 adds DIRECTION VARIETY and
      // a PER-ENEMY VFX signature: each foe's ring spins a step every volley (alternating CW/CCW by seed, so
      // successive rings spiral), organic foes scatter their angles while mech rings stay precise, and the
      // bullet shape is keyed to the foe — infected=spore, air=wisp, mech=shard, organic/boss=orb — in its own
      // glow colour with a matching muzzle ring-flash. gapAngle/gapSize kept for call-site compatibility.
      function eldRing(e, cx, cy, count, speed, gapAngle, gapSize, o = {}) {
        const sp = SPECIES[e.species] || {}, d = eldOf(e);
        const shape = o.shape || (sp.infected ? 'spore' : sp.air ? 'wisp' : sp.mech ? 'shard' : 'orb');
        const seed = e.artSeed != null ? e.artSeed : (e.species ? e.species.length * 13 : 0);
        const spinDir = (seed & 1) ? 1 : -1;
        e.ringRot = (e.ringRot || 0) + spinDir * (o.spin ?? .42);
        const rot = (o.rot || 0) + e.ringRot;
        const scatter = sp.infected ? .14 : sp.organic ? .07 : 0;
        for (let i = 0; i < count; i++) {
          const a = i * Math.PI * 2 / count + rot + (scatter ? (Math.random() - .5) * scatter : 0);
          const ux = Math.cos(a), uy = Math.sin(a);
          const b = shape === 'shard' ? eldShard(e, cx, cy, ux, uy, speed, o)
            : shape === 'spore' ? eldSpore(e, cx, cy, ux, uy, speed, o)
            : shape === 'wisp' ? eldWisp(e, cx, cy, ux, uy, speed, o)
            : eldOrb(e, cx, cy, ux, uy, speed, o);
          if (b) b.ringSig = true;
        }
        burst(cx, cy, d.glow, 8, 40);
        game.particles.push({ type: 'ring', x: cx, y: cy, vx: 0, vy: 0, life: .26, maxLife: .26, color: d.glow, size: sp.boss ? 30 : 20 });
      }
      function eldFan(e, mx, my, base, count, spread, speed, shape, o = {}) {
        for (let i = 0; i < count; i++) {
          const a = base + (i - (count - 1) / 2) * spread, ux = Math.cos(a), uy = Math.sin(a);
          if (shape === 'shard') eldShard(e, mx, my, ux, uy, speed, o); else eldOrb(e, mx, my, ux, uy, speed, o);
        }
        burst(mx, my, eldOf(e).glow, 6, 36);
      }
      function eldMuzzle(e, mx, my) { burst(mx, my, eldOf(e).glow, 5, 30); impactFx(mx, my, eldOf(e).ichor, .5); }

      // ---------- shared windup telegraph locks (render reads these) ----------
      function eldLockAim(e, p) { if (!e.aimLock) e.aimLock = robotAim(e, p, e.dir); }

      // ---------- WALKERS: PALE AUGUR / HUSK CANTOR / JAW BULWARK / PYRE HIEROPHANT ----------
      function eldWalker(e, dt, p) {
        const sp = SPECIES[e.species], d = eldOf(e), H = actorH(e), A = e.A;
        e.jumpCd = Math.max(0, e.jumpCd - dt);
        e.dropTime = Math.max(0, e.dropTime - dt);
        e.recover = Math.max(0, (e.recover || 0) - dt);
        eldAmbient(e, dt);
        if (e.grounded && !e.surface) { e.surface = surfaceBelow(e.x, e.y + H); settleRobotPatrol(e); }
        if (e.flingTime > 0) {
          e.intent = null; e.chargeTime = 0; e.seekX = null;
          if (e.grounded) { e.grounded = false; e.surface = null; e.vy = e.flingVy; }
          e.flingTime = Math.max(0, e.flingTime - dt);
          e.x = clamp(e.x + e.flingVx * dt, e.lo, e.hi);
        }
        // Build 57 thruster hover skill (T4 REGENT): lift off, hold altitude, strafe and fire aerial
        // fans, then settle back to the deck. Ground tiers never enter this branch (sp.hover unset).
        if (sp.hover && e.kind === 'walker') {
          e.hoverCd = Math.max(0, (e.hoverCd || 0) - dt);
          const pxh = p.x + p.w / 2, disth = pxh - e.x, activeh = e.room === game.floor.active;
          if (!e.hovering && e.grounded && e.hoverCd <= 0 && e.awareness >= 1 && activeh && Math.abs(disth) < A.reach) {
            e.hovering = true; e.hoverT = 1.9; e.hoverBaseY = e.y; e.grounded = false; e.surface = null; e.vy = 0;
            e.intent = null; e.chargeTime = 0; Sound.sfx('mechThrust', ELD_VOICE(e));
          }
          if (e.hovering) {
            e.hoverT -= dt;
            const targetY = (e.hoverBaseY ?? (FLOOR - H)) - 26;
            e.y += (targetY - e.y) * Math.min(1, dt * 5); e.vy = 0;
            e.dir = Math.sign(disth) || e.dir;
            e.x = clamp(e.x + e.dir * 30 * A.move * dt, e.lo, e.hi);
            e.attackTimer -= dt;
            if (e.attackTimer <= 0 && activeh && Math.abs(disth) < A.reach + 40) {
              const aim = robotAim(e, p, e.dir), base = Math.atan2(aim.uy, aim.ux);
              eldFan(e, aim.mx, aim.my, base, 5, .16, A.shotSpeed + 16, 'shard');
              eldMuzzle(e, aim.mx, aim.my); Sound.sfx('eldShard', ELD_VOICE(e)); e.attackTimer = .5;
            }
            if (e.hoverT <= 0) { e.hovering = false; e.hoverCd = 5 + Math.random() * 3; e.vy = 20; }
            return;
          }
        }
        if (!e.grounded) {
          const oldFeet = e.y + H;
          e.vy = Math.min(e.vy + 640 * dt, 420); e.y += e.vy * dt;
          if (e.flingTime <= 0) e.x = clamp(e.x + e.jumpVx * dt, e.lo, e.hi);
          if (e.vy >= 0 && landRobot(e, oldFeet)) e.flingTime = 0;
          if (!e.grounded && e.y + H > FLOOR) { e.y = FLOOR - H; e.vy = 0; e.grounded = true; e.surface = surfaceBelow(e.x, FLOOR); e.flingTime = 0; settleRobotPatrol(e); }
          return;
        }
        const [lo, hi] = robotBounds(e);
        const px = p.x + p.w / 2, distance = px - e.x, feet = e.y + H, playerFeet = p.y + p.h;
        const active = e.room === game.floor.active, gap = Math.abs(playerFeet - feet);
        const want = e.intent || e.chargeTime > 0 ? 2 : active && Math.abs(distance) < A.reach && gap < 95 ? 2 : active && Math.abs(distance) < A.sight && gap < 150 ? 1 : 0;
        eldSense(e, dt, want);
        // charge (gnash / lunge): telegraphed lane, then a rush; jaw / hierophant bite into twin waves.
        if (e.chargeTime > 0) {
          e.chargeTime = Math.max(0, e.chargeTime - dt);
          e.x = clamp(e.x + e.chargeDir * 172 * (.85 + A.move * .15) * dt, lo, hi);
          if (Math.random() < dt * 18) burst(e.x - e.chargeDir * 12, e.y + H - 2, d.ichor, 1, 22);
          if (e.chargeTime <= 0 && (e.species === 'warden' || e.species === 'wardenPrime')) { eldWave(e, e.x, e.y + H, -1); eldWave(e, e.x, e.y + H, 1); e.recover = .3; }
          return;
        }
        if (e.intent === 'burst' && e.volley > 0) {
          e.volleyT -= dt;
          if (e.volleyT <= 0) {
            const aim = e.aimLock || robotAim(e, p, e.dir), idx = 3 - e.volley;
            const a = Math.atan2(aim.uy, aim.ux) + (idx - 1) * .085;
            eldShard(e, aim.mx, aim.my, Math.cos(a), Math.sin(a), A.shotSpeed + 14);
            eldMuzzle(e, aim.mx, aim.my); Sound.sfx('eldShard', ELD_VOICE(e));
            e.volley--; e.volleyT = .15;
            if (e.volley <= 0) { e.intent = null; e.aimLock = null; e.recover = .2; }
          }
          return;
        }
        if (e.intent) {
          e.windup -= dt;
          e.mvx = (e.mvx || 0) * (1 - Math.min(1, dt * 9));
          if ((e.intent === 'fan' || e.intent === 'burst' || e.intent === 'spore') && e.windup <= e.windupMax * .24) eldLockAim(e, p);
          if ((e.intent === 'toll' || e.intent === 'pyre') && e.windup <= e.windupMax * .28 && !e.lob) {
            e.lob = lobAt(e.x + e.dir * 12, e.y + 10, p, .95);
            if (e.intent === 'pyre') e.lobs = tarFanLobs(e.x + e.dir * 12, e.y + 10, p, .2, 3, 1);
          }
          if (e.windup <= 0) {
            const dir = Math.sign(distance) || e.dir; e.dir = dir; e.chargeDir = dir;
            const aim = e.aimLock || robotAim(e, p, dir);
            const base = Math.atan2(aim.uy, aim.ux);
            if (e.intent === 'fan') {
              const n = e.species === 'wardenPrime' ? 5 : 3;
              eldFan(e, aim.mx, aim.my, base, n, .12, A.shotSpeed + 16, 'shard');
              eldMuzzle(e, aim.mx, aim.my); Sound.sfx('eldShard', ELD_VOICE(e)); e.intent = null; e.aimLock = null;
            } else if (e.intent === 'spore') {
              const n = sp.tier >= 3 ? 5 : 3;
              for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * .16; eldSpore(e, aim.mx, aim.my, Math.cos(a), Math.sin(a), A.shotSpeed + 4, { amp: 16, freq: 5 }); }
              eldMuzzle(e, aim.mx, aim.my); Sound.sfx('infSpore', ELD_VOICE(e)); e.intent = null; e.aimLock = null;
            } else if (e.intent === 'burst') { e.volley = 3; e.volleyT = 0; }
            else if (e.intent === 'toll') {
              eldBell(e, e.x + dir * 12, e.y + 10, e.lob || lobAt(e.x + dir * 12, e.y + 10, p, .95), { ring: 6 });
              eldMuzzle(e, e.x + dir * 12, e.y + 10); Sound.sfx('eldBell', ELD_VOICE(e)); if (sp.infected) Sound.sfx('infWail', ELD_VOICE(e)); e.intent = null; e.lob = null;
            } else if (e.intent === 'pyre') {
              for (const lob of (e.lobs || tarFanLobs(e.x + dir * 12, e.y + 10, p, .2, 3, 1))) eldBell(e, e.x + dir * 12, e.y + 10, lob, { ring: 3, ringSpeed: 60 });
              Sound.sfx('eldBell', ELD_VOICE(e)); if (sp.infected) Sound.sfx('infWail', ELD_VOICE(e)); e.intent = null; e.lob = null; e.lobs = null;
            } else if (e.intent === 'wave') {
              eldWave(e, e.x, e.y + H, -1); eldWave(e, e.x, e.y + H, 1); e.squash = .6; e.intent = null; e.recover = .26;
            } else { e.chargeTime = .46; e.chargeLaneX = e.x; Sound.sfx('eldWindup', ELD_VOICE(e)); e.intent = null; }
          }
          return;
        }
        // platform seek / drop (unchanged skeleton)
        if (active && e.jumpCd <= 0 && p.grounded && Math.abs(distance) < 260) {
          if (playerFeet < feet - 24) {
            const target = pickPlatformUp(e, px);
            if (target) {
              const landX = clamp(e.x, target.x + 14, target.x + target.w - 14);
              if (Math.abs(landX - e.x) <= 52) { e.grounded = false; e.surface = null; e.vy = -300; e.jumpVx = clamp((landX - e.x) / .78, -90, 90); e.jumpCd = 2.2 + Math.random() * 1.2; e.seekX = null; e.dir = Math.sign(landX - e.x) || e.dir; return; }
              e.seekX = clamp(landX + Math.sign(e.x - landX) * 40, lo, hi);
            }
          } else if (playerFeet > feet + 24 && e.surface && e.surface.y < FLOOR) {
            e.dropTime = .32; e.grounded = false; e.surface = null; e.vy = 30; e.jumpVx = 0; e.seekX = null; e.jumpCd = (1.6 + Math.random() * .8) / A.move; return;
          }
        }
        let wantVx;
        if (e.seekX !== null && e.seekX !== undefined) {
          const dir = Math.sign(e.seekX - e.x); if (dir) e.dir = dir;
          wantVx = dir * e.speed * 1.4 * A.move;
          if (Math.abs(e.seekX - e.x) < 3 || e.x <= lo || e.x >= hi) e.seekX = null;
        } else {
          const min = Math.max(lo, e.min), max = Math.min(hi, e.max);
          const homeDir = e.x < min ? 1 : e.x > max ? -1 : 0;
          if (homeDir) e.dir = homeDir;
          if (!homeDir && ((e.x <= min + 1 && e.dir < 0) || (e.x >= max - 1 && e.dir > 0))) e.dir *= -1;
          wantVx = e.dir * e.speed * .75 * A.move;
        }
        e.mvx = (e.mvx || 0) + clamp(wantVx - (e.mvx || 0), -220 * dt, 220 * dt);
        e.x = clamp(e.x + e.mvx * dt, lo, hi);
        e.attackTimer -= dt;
        const levelGap = Math.abs(playerFeet - feet);
        if (active && Math.abs(distance) < A.reach && levelGap < 130 && canAttack(e, A)) {
          let intent;
          const r = Math.random();
          if (e.species === 'robot') intent = r < .6 ? 'fan' : 'gnash';
          else if (e.species === 'enforcer') intent = r < .55 ? 'burst' : 'fan';
          else if (sp.infected) {
            // HOLLOW CHOIR robots: spore clouds + tolling bells, escalating with tier.
            if (sp.tier <= 1) intent = r < .5 ? 'spore' : r < .8 ? 'fan' : 'gnash';
            else if (sp.tier === 2) intent = r < .4 ? 'spore' : r < .7 ? 'toll' : 'fan';
            else if (sp.tier === 3) intent = r < .35 ? 'spore' : r < .6 ? 'burst' : r < .85 ? 'pyre' : 'gnash';
            else intent = r < .3 ? 'spore' : r < .55 ? 'pyre' : r < .8 ? 'wave' : 'gnash';
          }
          else if (e.species === 'warden') intent = r < .5 ? 'burst' : 'gnash';
          else intent = levelGap < 18 && r < .3 ? 'wave' : r < .5 ? 'fan' : r < .78 ? 'pyre' : 'gnash';
          if (levelGap > 12 && intent === 'gnash') intent = 'fan';
          const wind = intent === 'fan' || intent === 'burst' || intent === 'toll' || intent === 'pyre' || intent === 'spore' ? A.windShot : A.windCharge;
          beginAttack(e, A, intent, wind, null);
          Sound.sfx('eldWindup', ELD_VOICE(e));
          e.dir = Math.sign(distance) || e.dir; e.chargeDir = e.dir; e.aimLock = null; e.lob = null; e.lobs = null;
        }
      }

      // ---------- SLIMES: GRAVE MILK / BROOD CHANCEL / FEVER APOSTLE / SPINE THRONE ----------
      // How many other goos are already pressing the player — used to keep a breathing gap so the
      // whole pack doesn't pile on at once (Build 55 interval / spacing nerf).
      function gooCrowd(e, px) {
        let n = 0;
        for (const o of game.enemies) if (o !== e && o.alive && o.room === game.floor.active && o.kind === 'slime' && !o.hanging && (o.awareness || 0) >= 1 && Math.abs(o.x - px) < 72) n++;
        return n;
      }
      // Per-tier attack cooldown: tier interval range, scaled by the ?pace knob and mildly by difficulty
      // (high difficulty is faster but never below the tier's basic floor). Telegraphs are untouched.
      function gooInterval(T, A) {
        return (T.interval[0] + Math.random() * (T.interval[1] - T.interval[0])) * PACE_MUL * clamp(1.12 - A.difficulty * .28, .8, 1.12);
      }
      function eldSlime(e, dt, p) {
        const sp = SPECIES[e.species], d = eldOf(e), H = sp.h, A = e.A;
        const T = GOO_TEMPER[e.species] || GOO_TEMPER.slime;
        e.jumpCd = Math.max(0, e.jumpCd - dt);
        e.recover = Math.max(0, e.recover - dt);
        e.retreatT = Math.max(0, (e.retreatT || 0) - dt);
        e.squash = Math.max(0, e.squash - dt * 4);
        if (!e.intent) e.attackTimer -= dt;
        eldAmbient(e, dt);
        // ---- Build 53 ceiling goo: T2–T4 hang from the ceiling, drip, and drop when aggro.
        // T4 (SPINE THRONE) can also leap back up to re-hang. No attacks while hanging; the drop
        // itself is telegraphed (>= .5s windup + a lane marker) and is a contact hazard, not fire. ----
        e.reclimbCd = Math.max(0, (e.reclimbCd ?? 6) - dt);
        if (e.flingTime > 0 && e.hanging) { e.hanging = false; e.ceilFall = true; e.intent = null; e.grounded = false; e.surface = null; e.vy = 40; e.jumpVx = 0; }
        if (e.hanging) {
          const px = p.x + p.w / 2, distance = px - e.x, active = e.room === game.floor.active;
          const below = p.y > e.y + H;
          const want = active && Math.abs(distance) < A.sight ? (Math.abs(distance) < 70 && below ? 2 : 1) : 0;
          eldSense(e, dt, want);
          if (e.intent === 'drop') {
            e.windup -= dt;
            if (e.windup <= 0) { e.hanging = false; e.ceilFall = true; e.intent = null; e.grounded = false; e.surface = null; e.vy = 40; e.jumpVx = 0; Sound.sfx('eldWindup', ELD_VOICE(e)); }
            return;
          }
          if (e.awareness >= 1 && active) { const dir = Math.sign(distance); if (Math.abs(distance) > 4) e.x = clamp(e.x + dir * 26 * A.move * dt, e.lo, e.hi); if (dir) e.dir = dir; }
          if (active && below && Math.abs(distance) < 46 && canAttack(e, A)) {
            beginAttack(e, A, 'drop', Math.max(.5, A.windCharge * .9), null);
            e.attackTimer = gooInterval(T, A);
            Sound.sfx('eldWindup', ELD_VOICE(e));
          }
          return;
        }
        if (e.ceilFall) {
          e.flingTime = Math.max(0, e.flingTime - dt);
          if (fallActor(e, dt)) {
            e.ceilFall = false; e.squash = 1; e.recover = .3; e.jumpCd = .5;
            burst(e.x, e.y + H, d.body[1], 10, 55); game.shake = Math.max(game.shake, 1.5);
            Sound.sfx('eldMinePop', ELD_VOICE(e));
          }
          return;
        }
        if (e.ceilClimb) {
          e.vy += 640 * dt; e.y += e.vy * dt; e.x = clamp(e.x + e.jumpVx * dt, e.lo, e.hi);
          if (e.y <= CEIL_Y) { e.y = CEIL_Y; e.ceilClimb = false; e.hanging = true; e.vy = 0; e.jumpVx = 0; e.squash = .5; e.reclimbCd = 7 + Math.random() * 3; Sound.sfx('eldOrb', ELD_VOICE(e)); }
          else if (e.vy > 0) e.ceilClimb = false;
          return;
        }
        if (e.grounded && !e.surface) { e.surface = surfaceBelow(e.x, e.y + H); settleRobotPatrol(e); }
        if (e.flingTime > 0) {
          e.intent = null; e.chainLeap = 0; e.chainReady = false;
          if (e.grounded) { e.grounded = false; e.surface = null; e.vy = e.flingVy; }
          e.flingTime = Math.max(0, e.flingTime - dt);
          e.x = clamp(e.x + e.flingVx * dt, e.lo, e.hi);
        }
        if (!e.grounded) {
          // apex sermon: the apostle / throne spit at the top of the leap (the leap itself is the tell).
          if (e.leap && (sp.hunter) && !e.apexDone && e.vy > -20) {
            e.apexDone = true;
            const aim = sentryAim(e, p), a = Math.atan2(aim.uy, aim.ux);
            if (sp.doubleLeap) { eldShard(e, aim.mx, aim.my, Math.cos(a - .12), Math.sin(a - .12), A.shotSpeed + 20); eldShard(e, aim.mx, aim.my, Math.cos(a + .12), Math.sin(a + .12), A.shotSpeed + 20); }
            else eldShard(e, aim.mx, aim.my, Math.cos(a), Math.sin(a), A.shotSpeed + 22);
            eldMuzzle(e, aim.mx, aim.my); Sound.sfx('eldShard', ELD_VOICE(e));
          }
          if (fallActor(e, dt)) {
            e.squash = 1;
            if (e.leap) {
              e.leap = false;
              if (sp.hunter) {
                const px2 = p.x + p.w / 2, ga = Math.atan2(p.y + p.h / 2 - (e.y + H / 2), px2 - e.x);
                if (sp.doubleLeap) eldRing(e, e.x, e.y + H / 2, 8, 78, ga, 1.1, {});
                else eldRing(e, e.x, e.y + H / 2, 4, 82, ga + Math.PI / 4, .2, { rot: Math.PI / 4 });
                Sound.sfx('eldOrb', ELD_VOICE(e));
              }
              if (sp.doubleLeap && e.chainLeap === 1) { e.recover = .32; e.chainReady = true; }
              else { e.recover = sp.hunter ? .55 : .3; e.chainLeap = 0; e.chainReady = false; }
              burst(e.x, e.y + H, d.body[1], 8, 50); Sound.sfx('eldDeath', { ...ELD_VOICE(e), vol: .4 });
            }
          }
          return;
        }
        const [lo, hi] = robotBounds(e);
        const px = p.x + p.w / 2, distance = px - e.x, gap = Math.abs(p.y + p.h - (e.y + H));
        const active = e.room === game.floor.active;
        const want = e.intent || e.leap ? 2 : active && Math.abs(distance) < A.reach && gap < 95 ? 2 : active && Math.abs(distance) < A.sight && gap < 150 ? 1 : 0;
        eldSense(e, dt, want);
        if (e.spikeT > 0) {
          e.spikeT -= dt;
          const px2 = p.x + p.w / 2;
          if (Math.abs(px2 - e.x) < sp.w / 2 + 26 && p.y + p.h > e.y - 20 && p.y < e.y + H + 4) hurt(px2 < e.x ? -1 : 1);
        }
        if (e.intent) {
          e.windup -= dt;
          if (e.intent === 'spit' && e.windup <= e.windupMax * .24) {
            if (sp.big && !e.lobs) e.lobs = tarFanLobs(e.x, e.y + 4, p, .2, 5, 1);
            else if (!sp.big && !e.lob) e.lob = lobAt(e.x, e.y + 4, p);
          }
          if (e.windup <= 0) {
            const was = e.intent;
            const dir = Math.sign(distance) || e.dir; e.dir = dir;
            if (e.intent === 'spit') {
              // Fire the locked lob's actual arc so the projectile matches the telegraphed landing point.
              if (sp.big) {
                const lobs = e.lobs || tarFanLobs(e.x, e.y + 4, p, .2, 5, 1);
                for (const lob of lobs) eldLob(e, e.x, e.y + 4, lob, { life: 2.6 });
              } else eldLob(e, e.x, e.y + 4, e.lob || lobAt(e.x, e.y + 4, p), { life: 2.8 });
              eldMuzzle(e, e.x, e.y + 4); Sound.sfx('eldOrb', ELD_VOICE(e)); e.lob = null; e.lobs = null;
            } else if (e.intent === 'wail') {
              eldRing(e, e.x, e.y + H / 2, 4, 76, 0, .01, { rot: Math.PI / 4 }); e.spikeT = .26; e.squash = .6;
              Sound.sfx('eldOrb', ELD_VOICE(e));
            } else if (e.intent === 'contraction') {
              const ga = Math.atan2(p.y + p.h / 2 - (e.y + H / 2), px - e.x);
              eldRing(e, e.x, e.y + H / 2, 12, 84, ga, 1.3, {}); e.squash = .8;
              Sound.sfx('eldMinePop', ELD_VOICE(e));
            } else if (e.intent === 'reclimb') {
              // T4 leaps back to the ceiling and re-hangs (liquid climb, telegraphed crouch first).
              e.grounded = false; e.surface = null; e.ceilClimb = true;
              e.vy = -(Math.sqrt(2 * 640 * Math.max(40, e.y - CEIL_Y)) + 40);
              e.jumpVx = clamp(distance * .3, -60, 60);
              e.reclimbCd = 8 + Math.random() * 4; e.jumpCd = 1;
              burst(e.x, e.y + H, d.body[1], 8, 50); Sound.sfx('eldWindup', ELD_VOICE(e));
            } else {
              const power = sp.hunter ? 1 : .5;
              e.grounded = false; e.surface = null;
              e.vy = -(sp.hunter ? 272 : 200);
              e.jumpVx = clamp(distance / (sp.hunter ? .8 : .7), -230 * power, 230 * power);
              if (sp.doubleLeap && e.chainLeap !== 2) e.chainLeap = 1;
              e.leap = true; e.apexDone = false; e.jumpCd = .6;
              burst(e.x, e.y + H, d.body[1], 6, 40); Sound.sfx('eldWindup', ELD_VOICE(e));
            }
            e.intent = null;
            // After a ranged attack, T1–T3 back off to give the player room to recuperate (T4 presses on).
            if ((was === 'spit' || was === 'wail' || was === 'contraction') && T.retreat) { e.retreatT = T.retreat; e.recover = Math.max(e.recover, T.pause); }
          }
          return;
        }
        if (e.recover > 0) return;
        if (sp.doubleLeap && e.chainReady) {
          if (!active) { e.chainReady = false; e.chainLeap = 0; }
          else {
            const cap = Math.min(A.attackers, attackerCap(e));
            if (game.floor.attackCooldown <= 0 && attackersActive() < cap) {
              e.chainReady = false; e.chainLeap = 2; e.intent = 'pounce'; e.windup = e.windupMax = Math.max(.38, A.windCharge * .55);
              e.dir = Math.sign(distance) || e.dir; game.floor.attackCooldown = A.spacing; Sound.sfx('eldWindup', ELD_VOICE(e));
            }
            return;
          }
        }
        if (e.jumpCd > 0 && e.jumpCd < .14) e.squash = Math.max(e.squash, .45);
        if (e.jumpCd <= 0) {
          // Build 55 spacing: keep a standoff gap, don't chase across the room, hold back when the pack
          // is already on the player, and retreat after a ranged attack. T4 ignores most of this.
          const toward = Math.sign(distance) || e.dir;
          let dir = e.dir, press = 1;
          if (e.awareness >= 1 && active) {
            const ad = Math.abs(distance);
            if (e.retreatT > 0) { dir = -toward; press = .7; }
            else if (ad < T.standoff) { dir = -toward; press = .6; }
            else if (ad > T.chase || gooCrowd(e, px) >= 2) { dir = e.dir; press = .5; }
            else { dir = toward; }
          }
          const min = Math.max(lo, e.min), max = Math.min(hi, e.max);
          if (e.awareness < 1 && (e.x <= min || e.x >= max)) dir = e.x <= min ? 1 : -1;
          if (e.x <= lo + 2 && dir < 0) dir = 1;
          if (e.x >= hi - 2 && dir > 0) dir = -1;
          e.dir = dir;
          const feet = e.y + H;
          const up = active && e.awareness >= 1 && e.retreatT <= 0 && p.y + p.h < feet - 24 ? pickPlatformUp(e, px) : null;
          e.grounded = false; e.surface = null;
          if (up) { const landX = clamp(e.x, up.x + 14, up.x + up.w - 14); e.vy = -300; e.jumpVx = clamp((landX - e.x) / .7, -90, 90); }
          else { e.vy = -(sp.big ? 140 : 180); e.jumpVx = dir * (sp.hunter ? 72 : sp.big ? 42 : 56) * A.move * (e.awareness >= 1 ? 1 : .6) * press; }
          e.jumpCd = (sp.hunter ? .5 : sp.big ? 1.1 : .75) * T.hop / A.move; e.squash = 0; e.apexDone = false;
        }
        if (active && Math.abs(distance) < A.reach && gap < 110 && canAttack(e, A)) {
          const touching = Math.abs(distance) < sp.w / 2 + 30 && gap < 30;
          const close = Math.abs(distance) < (sp.hunter ? 160 : 62) && gap < 30;
          let intent;
          if (sp.doubleLeap && e.reclimbCd <= 0 && Math.abs(distance) > 130 && Math.random() < .5) intent = 'reclimb';
          else if (touching && !sp.hunter) intent = 'wail';
          else if (sp.big && Math.random() < .35) intent = 'contraction';
          else if (close) intent = 'pounce';
          else intent = 'spit';
          const wind = intent === 'spit' ? A.windShot : intent === 'wail' ? .45 : intent === 'contraction' ? A.windCharge : intent === 'reclimb' ? Math.max(.5, A.windCharge) : A.windCharge * (sp.hunter ? 1 : .8);
          beginAttack(e, A, intent, wind, null);
          e.attackTimer = gooInterval(T, A);
          Sound.sfx('eldWindup', ELD_VOICE(e));
          if (sp.doubleLeap && intent === 'pounce') { e.chainLeap = 1; e.chainReady = false; }
          e.dir = Math.sign(distance) || e.dir;
        }
      }

      // ---------- SENTRIES: WICK SENTINEL / SUTURE SERAPH ----------
      function eldSentry(e, dt, p) {
        const sp = SPECIES[e.species], d = eldOf(e), A = e.A;
        const px = p.x + p.w / 2, distance = px - e.x, active = e.room === game.floor.active;
        eldAmbient(e, dt);
        if (e.flingTime > 0) {
          e.intent = null; e.volley = 0; e.lobs = null;
          e.flingTime = Math.max(0, e.flingTime - dt);
          e.x = clamp(e.x + e.flingVx * dt, e.lo, e.hi); e.y = clamp(e.y + e.flingVy * dt, 42, 150);
          return;
        }
        const want = e.intent || e.volley > 0 ? 2 : active && Math.abs(distance) < A.reach + 40 ? 2 : active && Math.abs(distance) < A.sight + 60 ? 1 : 0;
        eldSense(e, dt, want);
        const bob = Math.sin(visualTime * 4 + e.x * .05) * 2;
        let tx, ty;
        if (e.awareness >= 1 && active) {
          if (e.side === undefined || Math.abs(distance) > 170) e.side = Math.sign(distance) || 1;
          tx = clamp(px - e.side * 70, e.lo, e.hi); ty = clamp(p.y - 56, 42, 150); e.dir = Math.sign(distance) || e.dir;
        } else {
          const min = Math.max(e.lo, e.min), max = Math.min(e.hi, e.max);
          if (e.x <= min) e.dir = 1; if (e.x >= max) e.dir = -1;
          tx = e.x + e.dir * 40; ty = e.baseY;
        }
        const stiff = e.intent || e.volley > 0 ? 3.5 : 7.5, cap = A.move * 110;
        e.svx = clamp((e.svx || 0) + ((tx - e.x) * stiff - (e.svx || 0) * 3.4) * dt, -cap, cap);
        e.svy = clamp((e.svy || 0) + ((ty + bob - e.y) * stiff - (e.svy || 0) * 3.4) * dt, -cap, cap);
        e.x = clamp(e.x + e.svx * dt, e.lo, e.hi); e.y = clamp(e.y + e.svy * dt, 42, 150);
        if (e.volley > 0) {
          e.volleyT -= dt;
          if (e.volleyT <= 0) {
            const aim = e.aimLock || sentryAim(e, p), speed = A.shotSpeed + 26, idx = 3 - e.volley;
            const a = Math.atan2(aim.uy, aim.ux) + (idx - 1) * .1;
            eldShard(e, aim.mx, aim.my, Math.cos(a), Math.sin(a), speed, { life: 2.4 });
            eldMuzzle(e, aim.mx, aim.my); Sound.sfx('eldShard', ELD_VOICE(e));
            e.volley--; e.volleyT = .16; if (e.volley === 0) e.aimLock = null;
          }
          return;
        }
        if (e.intent) {
          e.windup -= dt;
          if ((e.intent === 'volley' || e.intent === 'spore') && !e.aimLock && e.windup <= e.windupMax * .24) e.aimLock = sentryAim(e, p);
          if (e.intent === 'crossbells' && !e.lobs && e.windup <= e.windupMax * .28) e.lobs = tarCrossLobs(e.x, e.y + sp.h - 1, p, 1.2);
          if (e.windup <= 0) {
            if (e.intent === 'volley') { e.volley = 3; e.volleyT = 0; }
            else if (e.intent === 'spore') {
              const aim = e.aimLock || sentryAim(e, p), base = Math.atan2(aim.uy, aim.ux), n = sp.tier >= 3 ? 5 : 3;
              for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * .18; eldSpore(e, aim.mx, aim.my, Math.cos(a), Math.sin(a), A.shotSpeed + 8, { amp: 14, freq: 4 }); }
              eldMuzzle(e, aim.mx, aim.my); Sound.sfx('infSpore', ELD_VOICE(e));
            }
            else if (e.intent === 'mine') { eldMine(e, e.x, e.y + sp.h + 6, { fuse: 1.15, pop: 4 }); Sound.sfx('eldOrb', ELD_VOICE(e)); }
            else if (e.intent === 'halo') {
              const ga = Math.atan2(p.y + p.h / 2 - (e.y + sp.h / 2), px - e.x);
              eldRing(e, e.x, e.y + sp.h / 2, 8, A.shotSpeed + 12, ga, 1.2, {});
              Sound.sfx('eldOrb', ELD_VOICE(e));
            } else if (e.intent === 'crossbells') {
              for (const shot of (e.lobs || tarCrossLobs(e.x, e.y + sp.h - 1, p, 1.2))) eldBell(e, shot.sx, shot.sy, shot.lob, { ring: 5 });
              Sound.sfx('eldBell', ELD_VOICE(e)); e.lobs = null;
            }
            e.intent = null; e.aimLock = null;
          }
          return;
        }
        e.attackTimer -= dt;
        if (active && Math.abs(distance) < A.reach + 40 && canAttack(e, A)) {
          let intent;
          if (sp.infected) {
            // HOLLOW CHOIR sentries: weeping halos, suture cross-bells and spore clouds, tier-scaled.
            const r = Math.random();
            if (sp.tier <= 1) intent = r < .5 ? 'volley' : r < .8 ? 'spore' : 'mine';
            else if (sp.tier === 2) intent = r < .4 ? 'halo' : r < .7 ? 'crossbells' : 'spore';
            else if (sp.tier === 3) intent = r < .35 ? 'halo' : r < .6 ? 'crossbells' : r < .85 ? 'spore' : 'volley';
            else intent = r < .3 ? 'halo' : r < .55 ? 'crossbells' : r < .8 ? 'spore' : 'mine';
          }
          else {
            // Build 57 sentry ladder: T1 basic volley/mine; higher tiers add halo rings + cross-bells.
            const r = Math.random();
            if (e.species === 'sentry4') intent = r < .35 ? 'halo' : r < .65 ? 'crossbells' : 'volley';
            else if (e.species === 'sentry3') intent = r < .35 ? 'halo' : r < .6 ? 'crossbells' : 'volley';
            else if (e.species === 'sentry2') intent = r < .5 ? 'volley' : r < .8 ? 'mine' : 'halo';
            else intent = r < .72 ? 'volley' : 'mine';
          }
          beginAttack(e, A, intent, A.windShot + .1, null);
          Sound.sfx('eldWindup', ELD_VOICE(e));
        }
      }

      // ---------- CEILING: CHOIR OF ONE ----------
      function eldCeiling(e, dt, p) {
        const sp = SPECIES[e.species], d = eldOf(e), H = sp.h, A = e.A;
        const px = p.x + p.w / 2, distance = px - e.x, active = e.room === game.floor.active;
        e.squash = Math.max(0, e.squash - dt * 3);
        eldAmbient(e, dt);
        if (e.flingTime > 0) { e.flingTime = 0; if (e.hanging) { e.hanging = false; e.falling = true; e.intent = null; e.grounded = false; e.surface = null; e.vy = 40; e.jumpVx = 0; Sound.sfx('eldWindup', ELD_VOICE(e)); } }
        if (e.falling) {
          const H2 = actorH(e), oldFeet = e.y + H2;
          e.vy = Math.min(e.vy + 700 * dt, 460); e.y += e.vy * dt;
          let landed = landRobot(e, oldFeet);
          if (!landed && e.y + H2 >= FLOOR) { e.y = FLOOR - H2; e.grounded = true; e.surface = surfaceBelow(e.x, FLOOR); landed = true; }
          if (landed) {
            e.falling = false; e.floorT = 1.3; e.squash = 1; e.vy = 0;
            const ga = Math.atan2(p.y + p.h / 2 - (e.y + H2 / 2), px - e.x);
            eldRing(e, e.x, e.y + H2 / 2, 6, 80, ga, 1.2, {});
            game.shake = Math.max(game.shake, 1.5); burst(e.x, e.y + H2, d.body[1], 10, 55); Sound.sfx('eldMinePop', ELD_VOICE(e));
          }
          return;
        }
        if (e.floorT > 0) { e.floorT -= dt; if (e.floorT <= 0) e.climb = true; return; }
        if (e.climb) { e.grounded = false; e.surface = null; e.y -= 95 * dt; if (e.y <= CEIL_Y) { e.y = CEIL_Y; e.climb = false; e.hanging = true; } return; }
        const below = p.y > e.y + H;
        const want = e.intent ? 2 : active && Math.abs(distance) < 44 && below ? 2 : active && Math.abs(distance) < A.sight ? 1 : 0;
        eldSense(e, dt, want);
        if (e.intent) {
          e.windup -= dt;
          if (e.intent === 'hymn' && !e.hymnPlan && e.windup <= e.windupMax * .3) e.hymnPlan = [e.x - 16, e.x, e.x + 16];
          if (e.windup <= 0) {
            if (e.intent === 'hymn') {
              for (const lx of (e.hymnPlan || [e.x - 16, e.x, e.x + 16])) eldOrb(e, lx, e.y + H, 0, 1, 70, { life: 2.6 });
              e.hymnPlan = null; Sound.sfx('eldRain', ELD_VOICE(e));
            } else { e.hanging = false; e.falling = true; e.intent = null; e.grounded = false; e.surface = null; e.vy = 40; e.jumpVx = 0; Sound.sfx('eldWindup', ELD_VOICE(e)); }
            e.intent = null;
          }
          return;
        }
        if (e.awareness >= 1 && active) { const dir = Math.sign(distance); if (Math.abs(distance) > 4) e.x = clamp(e.x + dir * 26 * A.move * dt, e.lo, e.hi); if (dir) e.dir = dir; }
        e.attackTimer -= dt;
        if (active && below && Math.abs(distance) < 40 && canAttack(e, A)) {
          const drop = Math.abs(distance) < 16;
          beginAttack(e, A, drop ? 'drop' : 'hymn', drop ? A.windCharge * .9 : A.windShot, null);
          Sound.sfx('eldWindup', ELD_VOICE(e));
        }
      }

      // ---------- BOSSES: OSSUARY LANCE / MOTHER BELOW / THE CHIASM / THE UNCHOIR ----------
      function eldBoss(e, dt, p) {
        const sp = SPECIES[e.species], d = eldOf(e), H = sp.h, A = e.A, f = game.floor;
        const active = e.room === f.active, px = p.x + p.w / 2, distance = px - e.x;
        e.squash = Math.max(0, (e.squash || 0) - dt * 3);
        e.phaseT = (e.phaseT || 0) + dt;
        (e.log ||= []);
        eldAmbient(e, dt);
        if (!e.introduced && active) { e.introduced = true; f.bossBanner = 3; f.bossName = sp.name; f.bossTitle = sp.title; Sound.sfx('eldAggro', { ...ELD_VOICE(e), vol: 1.4 }); }
        if (e.grounded && !e.surface) { e.surface = surfaceBelow(e.x, e.y + H); settleRobotPatrol(e); }
        // Build 57 PANOPTICON: a flying watcher boss — hold a fixed altitude, never fall.
        if (e.species === 'sentryBoss') { e.y += (72 - e.y) * Math.min(1, dt * 3); e.grounded = true; e.vy = 0; e.surface = null; }
        // Build 57 MARSHAL thruster hover (T5): periodically lift on thrusters, rain a radial barrage
        // from altitude, then settle back to the deck. First lift comes a few seconds into the fight.
        if (sp.hover && e.species === 'foreman') {
          e.hoverCd = Math.max(0, (e.hoverCd ?? 5) - dt);
          if (!e.hovering && e.grounded && e.hoverCd <= 0 && active && !e.intent && e.chargeTime <= 0 && !e.spiral) {
            e.hovering = true; e.hoverT = 2.2; e.hoverBaseY = e.y; e.grounded = false; e.surface = null; e.vy = 0;
            Sound.sfx('mechThrust', { ...ELD_VOICE(e), vol: 1.2 });
          }
          if (e.hovering) {
            e.hoverT -= dt;
            const targetY = (e.hoverBaseY ?? (FLOOR - H)) - 34;
            e.y += (targetY - e.y) * Math.min(1, dt * 4); e.vy = 0;
            e.dir = Math.sign(distance) || e.dir;
            e.x = clamp(e.x + e.dir * 24 * dt, e.lo + 20, e.hi - 20);
            e.attackTimer -= dt;
            if (e.attackTimer <= 0 && active) {
              const cx = e.x, cy = e.y + H * .4, ga = Math.atan2(p.y + p.h / 2 - cy, px - cx);
              eldRing(e, cx, cy, 10, A.shotSpeed + 10, ga, 1.4, {});
              Sound.sfx('eldOrb', ELD_VOICE(e)); e.attackTimer = .7;
            }
            if (e.hoverT <= 0) { e.hovering = false; e.hoverCd = 6 + Math.random() * 3; e.vy = 30; }
            return;
          }
        }
        if (!e.grounded) {
          if (fallActor(e, dt)) {
            e.squash = 1;
            if (e.slamming) {
              e.slamming = false; eldWave(e, e.x, e.y + H, -1); eldWave(e, e.x, e.y + H, 1);
              if ((e.phase || 0) >= 2) { const ga = Math.atan2(p.y - (e.y + H / 2), px - e.x); eldRing(e, e.x, e.y + H / 2, 10, 92, ga, 1.2, {}); }
              game.shake = Math.max(game.shake, 5);
            } else if (e.leap) { e.leap = false; game.shake = Math.max(game.shake, 3); Sound.sfx('eldWave', ELD_VOICE(e)); }
          }
          return;
        }
        e.awareness = active ? 2 : 0;
        if (!active) return;
        const robotPhase = e.species === 'foreman' || (e.species === 'amalgam' && Math.floor(e.phaseT / 10) % 2 === 0);
        const hpFrac = e.hp / (e.maxHp || sp.hp);
        const phase = hpFrac > .66 ? 0 : hpFrac > .33 ? 1 : 2;
        if (phase !== (e.phase || 0)) {
          e.phase = phase; e.phaseFlash = .6; e.attackTimer = Math.min(e.attackTimer, .6);
          f.bossBanner = 1.6; f.bossName = sp.name; f.bossTitle = phase === 1 ? 'IT ADAPTS.' : 'NOTHING LEFT TO LOSE.';
          impactFx(e.x, e.y + H / 2, '#ffffff', 2); game.shake = Math.max(game.shake, 4); Sound.sfx('eldAggro', { ...ELD_VOICE(e), vol: 1.3 });
        }
        e.phaseFlash = Math.max(0, (e.phaseFlash || 0) - dt);
        if (e.species === 'foreman' && hpFrac < .5 && !e.called) { e.called = true; for (const side of [-1, 1]) spawnSpecies('robot', clamp(e.x + side * 70, e.lo, e.hi), FLOOR, e.room, e.diff); popHead('REINFORCEMENTS', '#ff5a64'); }
        if (e.species === 'amalgam' && ((hpFrac < .6 && !e.called) || (hpFrac < .3 && !e.called2))) { if (hpFrac < .3) e.called2 = true; else e.called = true; spawnSpecies('infected', clamp(e.x - 60, e.lo, e.hi), FLOOR, e.room, e.diff); }
        if (e.chargeTime > 0) {
          e.chargeTime = Math.max(0, e.chargeTime - dt);
          e.x = clamp(e.x + e.chargeDir * 210 * dt, e.lo + 20, e.hi - 20);
          if (Math.random() < dt * 20) burst(e.x - e.chargeDir * 20, e.y + H - 2, d.ichor, 1, 22);
          if (e.chargeTime <= 0 && e.species !== 'tarmother') { eldWave(e, e.x, e.y + H, e.chargeDir); }
          return;
        }
        if (e.pullT > 0) {
          e.pullT -= dt; p.vx += Math.sign(e.x - px) * 320 * dt;
          if (Math.random() < dt * 30) game.particles.push({ x: px + (Math.random() - .5) * 30, y: p.y + Math.random() * 26, vx: Math.sign(e.x - px) * 120, vy: 0, life: .2, maxLife: .2, color: d.ichor, size: 1, type: 'mote' });
          if (e.pullT <= 0) { e.grounded = false; e.surface = null; e.vy = -260; e.jumpVx = clamp(distance / .8, -120, 120); e.slamming = true; }
          return;
        }
        // cantor / chiasm spiral volley
        if (e.spiral > 0) {
          e.spiralT -= dt;
          if (e.spiralT <= 0) {
            e.spiralA = (e.spiralA || 0) + .42;
            const cx = e.x, cy = e.y + H * .45;
            for (const off of [0, Math.PI]) eldWisp(e, cx, cy, Math.cos(e.spiralA + off), Math.sin(e.spiralA + off), A.shotSpeed + 8, { amp: 18, freq: 6 });
            Sound.sfx('eldOrb', { ...ELD_VOICE(e), vol: .5 });
            e.spiral--; e.spiralT = .09;
            if (e.spiral <= 0) e.recover = .3;
          }
          return;
        }
        if (e.intent) {
          e.windup -= dt;
          if (['fan', 'cross', 'verdict', 'rain'].includes(e.intent) && !e.aimLock && e.windup <= e.windupMax * .3) e.aimLock = bossAim(e, p);
          if ((e.intent === 'verdict' || e.intent === 'rain') && !e.rainPlan && e.windup <= e.windupMax * .42) e.rainPlan = bossRainPlan(e, p, e.species === 'amalgam' ? 4 : 5);
          if (e.windup <= 0) {
            const intent = e.intent; e.intent = null; e.log.push(intent);
            const aim = e.aimLock || bossAim(e, p), base = Math.atan2(aim.uy, aim.ux), speed = A.shotSpeed + 20;
            if (intent === 'fan') { eldFan(e, aim.mx, aim.my, base, e.species === 'amalgam' ? 5 : 5, .2, speed, 'shard'); Sound.sfx('eldShard', ELD_VOICE(e)); e.aimLock = null; }
            else if (intent === 'cross') { eldFan(e, aim.mx, aim.my, base, 5, .22, speed, 'shard'); Sound.sfx('eldShard', ELD_VOICE(e)); e.aimLock = null; }
            else if (intent === 'verdict' || intent === 'rain') {
              const plan = e.rainPlan || bossRainPlan(e, p, 5);
              for (const lane of plan.lanes) eldRain(e, lane.x, { speed: 96 });
              e.rainPlan = null; Sound.sfx('eldRain', ELD_VOICE(e));
            }
            else if (intent === 'gnash') { e.chargeDir = Math.sign(distance) || e.dir; e.chargeTime = .75; e.chargeLaneX = e.x; Sound.sfx('eldWindup', ELD_VOICE(e)); }
            else if (intent === 'slam') { e.grounded = false; e.surface = null; e.vy = -300; e.jumpVx = clamp(distance / .9, -90, 90); e.slamming = true; Sound.sfx('eldWindup', ELD_VOICE(e)); }
            else if (intent === 'spawn') {
              for (const side of [-1, 1]) { const kid = spawnSpecies('slime', clamp(e.x + side * 20, e.lo, e.hi), e.y + H, e.room, e.diff, { hp: 60 }); Object.assign(kid, { grounded: false, surface: null, vy: -200, jumpVx: side * 70 }); }
              burst(e.x, e.y + 10, d.ichor, 16, 80); Sound.sfx('eldMinePop', ELD_VOICE(e));
            }
            else if (intent === 'pounce') { e.grounded = false; e.surface = null; e.vy = -280; e.jumpVx = clamp(distance / .8, -220, 220); e.leap = true; Sound.sfx('eldWindup', ELD_VOICE(e)); }
            else if (intent === 'pull') { e.pullT = 1; Sound.sfx('eldWhisper', ELD_VOICE(e)); }
            else if (intent === 'wail') { const ga = Math.atan2(p.y - (e.y + H / 2), px - e.x); eldRing(e, e.x, e.y + H / 2, 12, 88, ga, 1.1, {}); eldRing(e, e.x, e.y + H / 2, 8, 64, ga + Math.PI, 1.3, { rot: .3 }); Sound.sfx('eldMinePop', ELD_VOICE(e)); }
            else if (intent === 'schism') { const cx = e.x, cy = e.y + H * .45; eldRing(e, cx, cy, 10, 86, base, 1.0, { rot: e.phaseT }); eldRing(e, cx, cy, 10, 70, base + Math.PI, 1.0, { rot: -e.phaseT * 1.3 }); Sound.sfx('eldMinePop', ELD_VOICE(e)); Sound.sfx('infWail', ELD_VOICE(e)); }
            else if (intent === 'ring') { const ga = Math.atan2(p.y - (e.y + H / 2), px - e.x); eldRing(e, e.x, e.y + H * .45, 12, 90, ga, 1.1, {}); Sound.sfx('eldOrb', ELD_VOICE(e)); }
            else if (intent === 'spiral') { e.spiral = 16; e.spiralT = 0; e.spiralA = base; Sound.sfx('eldWindup', ELD_VOICE(e)); }
          }
          return;
        }
        const want = Math.abs(distance) > 90 ? Math.sign(distance) : Math.abs(distance) < 50 ? -Math.sign(distance) : 0;
        if (want) e.dir = Math.sign(distance) || e.dir;
        if (e.species === 'tarmother') {
          e.jumpCd = Math.max(0, (e.jumpCd || 0) - dt);
          if (want && e.jumpCd <= 0) { e.grounded = false; e.surface = null; e.vy = -150; e.jumpVx = want * 40; e.jumpCd = 1.6; }
        } else {
          e.mvx = (e.mvx || 0) + clamp(want * 26 * A.move - (e.mvx || 0), -160 * dt, 160 * dt);
          e.x = clamp(e.x + e.mvx * dt, e.lo + 20, e.hi - 20);
        }
        e.attackTimer -= dt * (e.species === 'tarmother' && hpFrac < .4 ? 1.45 : 1);
        if (e.attackTimer > 0) return;
        let intent; const r = Math.random(), ph = e.phase || 0;
        if (e.species === 'nullCantor') { intent = ['ring', 'spiral', 'ring', 'schism'][Math.floor(e.phaseT / 3) % 4]; }
        else if (e.species === 'sentryBoss') { intent = ['ring', 'spiral', 'cross', 'ring'][Math.floor(e.phaseT / 2.5) % 4]; }
        else if (robotPhase) {
          const shotMove = e.species === 'amalgam' ? 'cross' : 'fan';
          const moves = ph === 0 ? [shotMove, 'gnash'] : ph === 1 ? [shotMove, 'gnash', 'slam', 'verdict'] : [shotMove, 'gnash', 'slam', 'verdict', e.species === 'amalgam' ? 'schism' : 'slam'];
          intent = Math.abs(distance) < 70 && ph > 0 && r < .5 ? 'slam' : moves[Math.floor(r * moves.length)];
        } else if (e.species === 'tarmother') {
          const moves = ph === 0 ? ['rain', 'spawn'] : ph === 1 ? ['rain', 'spawn', 'pounce'] : ['rain', 'rain', 'spawn', 'pounce', 'wail'];
          intent = Math.abs(distance) < 120 && ph > 0 && r < .4 ? 'pounce' : moves[Math.floor(r * moves.length)];
        } else {
          const moves = ph === 0 ? ['rain', 'spawn'] : ph === 1 ? ['rain', 'spawn', 'pull'] : ['rain', 'spawn', 'pull', 'wail'];
          intent = moves[Math.floor(r * moves.length)];
        }
        if (ph === 2) e.attackTimer = 0;
        e.intent = intent; e.rainPlan = null;
        e.windup = e.windupMax = { fan: .9, cross: 1.05, verdict: 1.0, rain: 1.0, gnash: 1.0, slam: .9, spawn: .8, pounce: .8, pull: 1.1, wail: 1.1, schism: 1.15, ring: 1.1, spiral: 1.0 }[intent] || 1;
        e.dir = Math.sign(distance) || e.dir; e.chargeDir = e.dir; e.aimLock = null;
        e.attackTimer = Math.max(ph === 2 ? .9 : 1.3, A.interval * (ph === 2 ? .7 : .9)) * (.85 + Math.random() * .3);
        Sound.sfx('eldWindup', ELD_VOICE(e));
      }

      ELDRITCH.update = function (e, dt, p) {
        const k = e.kind;
        if (k === 'slime') eldSlime(e, dt, p);
        else if (k === 'sentry') eldSentry(e, dt, p);
        else if (k === 'ceiling') eldCeiling(e, dt, p);
        else if (k === 'boss') eldBoss(e, dt, p);
        else eldWalker(e, dt, p);
      };

      // ---------- bullet behaviour: sine wisps, fused mines, toll-bells that ring on impact ----------
      ELDRITCH.bullet = function (b, dt) {
        if ((b.shape === 'wisp' || b.shape === 'spore') && b.wisp) b.vy = b.wisp.base + Math.cos(b.age * b.wisp.freq) * b.wisp.amp;
        if (b.mine !== undefined) {
          b.mine -= dt; b.tick -= dt;
          if (b.tick <= 0) { b.tick = .22; Sound.sfx('eldMineTick', { pan: 0, vol: .5, key: b.sp }); }
          if (b.mine <= 0) {
            const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
            eldRing({ species: b.sp }, cx, cy, b.pop, 84, Math.atan2(game.player.y - cy, game.player.x - cx), .9, {});
            impactFx(cx, cy, b.glow, 1); Sound.sfx('eldMinePop', { pan: 0, vol: .8, key: b.sp });
            return true;
          }
        }
        if (b.bell && b.y + b.h >= FLOOR - 1) {
          const cx = b.x + b.w / 2;
          eldRing({ species: b.sp }, cx, FLOOR - 6, b.ring, b.ringSpeed, -Math.PI / 2, 1.4, {});
          impactFx(cx, FLOOR - 4, b.glow, 1); Sound.sfx('eldBell', { pan: 0, vol: .7, key: b.sp });
          return true;
        }
        return false;
      };

      // ---------- trails ----------
      ELDRITCH.trail = function (b, dt) {
        b.smoke = (b.smoke || 0) - dt;
        if (b.smoke > 0) return;
        b.smoke = b.shape === 'rain' ? .05 : .04;
        const cx = b.x + b.w / 2, cy = b.y + b.h / 2, col = b.glow || '#ff9a4d';
        if (b.shape === 'wave') { game.particles.push({ x: cx, y: (b.waveY || FLOOR) - 2, vx: -b.vx * .1, vy: -10 - Math.random() * 20, life: .25, maxLife: .25, color: col, size: 1 }); return; }
        if (b.shape === 'bell') { game.particles.push({ x: cx, y: cy, vx: (Math.random() - .5) * 12, vy: 8 + Math.random() * 12, life: .3, maxLife: .3, color: col, size: 1, type: 'drip' }); return; }
        if (b.shape === 'spore') { game.particles.push({ x: cx, y: cy, vx: (Math.random() - .5) * 8, vy: 10 + Math.random() * 12, life: .3, maxLife: .3, color: col, size: 1, type: 'drip' }); return; }
        if (b.mine !== undefined) { if (Math.random() < .5) game.particles.push({ type: 'mote', x: cx + (Math.random() - .5) * 12, y: cy + (Math.random() - .5) * 12, vx: 0, vy: -6, life: .3, maxLife: .3, color: col, size: 1 }); return; }
        const ux = b.dirX ?? (Math.sign(b.vx) || 1), uy = b.dirY ?? 0;
        game.particles.push({ x: cx - ux * 5, y: cy - uy * 5, vx: -ux * 18 + (Math.random() - .5) * 16, vy: -uy * 18 + (Math.random() - .5) * 16, life: .22, maxLife: .22, color: Math.random() > .5 ? col : '#0c0716', size: 1, type: 'mote' });
      };

      // ---------- deaths: fold into spores / collapse / shed chitin, with a glyph ring ----------
      ELDRITCH.death = function (e, gun) {
        const f = game.floor, sp = SPECIES[e.species], d = eldOf(e), b = enemyBox(e);
        const cx = b.x + b.w / 2, cy = b.y + b.h / 2, big = sp.tier > 1;
        const organic = sp.organic || sp.infected || e.kind === 'slime' || e.kind === 'ceiling';
        const flip = Math.random() < .5;
        const anim = e.kind === 'boss' ? 'dissolve' : organic ? (flip ? 'dissolve' : 'burst') : e.kind === 'sentry' ? (flip ? 'crash' : 'explode') : (flip ? 'dissolve' : 'explode');
        (f.deathLog ||= []).push(anim);
        if (e.kind !== 'boss') Sound.sfx(big ? 'eldDeathBig' : 'eldDeath', ELD_VOICE(e));
        // ichor + spores + a rotating glyph ring: the signature eldritch dissolve.
        for (let i = 0; i < (big ? 16 : 10); i++) {
          const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 90;
          game.particles.push({ type: 'chunk', x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, life: .8, maxLife: .8, color: Math.random() > .4 ? d.ichor : d.body[1], size: 1 + Math.round(Math.random() * 2), ooze: organic });
        }
        for (let i = 0; i < 8; i++) game.particles.push({ type: 'mote', x: cx + (Math.random() - .5) * b.w, y: cy + (Math.random() - .5) * b.h, vx: (Math.random() - .5) * 16, vy: -24 - Math.random() * 30, life: .8, maxLife: .8, color: Math.random() > .5 ? d.glow : d.ichor, size: 1 });
        game.particles.push({ type: 'ring', x: cx, y: cy, vx: 0, vy: 0, life: .4, maxLife: .4, color: d.glow, size: big ? 34 : 22 });
        impactFx(cx, cy, d.ichor, big ? 1.4 : 1);
        if (!organic) for (let i = 0; i < (big ? 8 : 5); i++) {
          const a = Math.random() * Math.PI * 2, v = 70 + Math.random() * 90;
          game.particles.push({ type: 'part', x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 110, rot: 0, rv: (Math.random() - .5) * 14, life: 1.5, maxLife: 1.5, w: 4 + Math.round(Math.random() * 4), h: 3 + Math.round(Math.random() * 3), colors: [d.body[2], d.body[1], d.glow], color: d.body[2], size: 2 });
        }
        const base = { ...e, intent: null, chargeTime: 0, volley: 0, aimLock: null, lob: null, hitT: 0, burnT: 0, dying: true, deathK: 0 };
        if (e.hanging) base.hanging = false;
        if (anim === 'burst') {
          for (let i = 0; i < 6; i++) game.particles.push({ type: 'ooze', x: cx + (Math.random() - .5) * b.w, y: b.y + b.h - 1, vx: 0, vy: 0, life: 2, maxLife: 2, color: d.body[0], size: 3 + Math.round(Math.random() * 3) });
        } else {
          f.corpses.push({ e: base, gun, anim, t: 0, dur: anim === 'explode' ? (e.kind === 'boss' ? .6 : .18) : anim === 'dissolve' ? (e.kind === 'boss' ? 1.6 : .8) : 1.4, vy: -60, rot: 0, kind: e.kind, big: big || e.kind === 'boss' });
        }
        // weapon flavour overlays keep the kill reading as the gun that landed it.
        if (gun === 'acid') for (let i = 0; i < 8; i++) game.particles.push({ x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h, vx: 0, vy: 10, life: .6, maxLife: .6, color: '#5fe36b', size: 1, type: 'drip' });
        if (gun === 'heat') for (let i = 0; i < 12; i++) game.particles.push({ x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h, vx: (Math.random() - .5) * 30, vy: -40 - Math.random() * 60, life: .7, maxLife: .7, color: i % 3 ? '#ff8a2a' : '#ffd08a', size: 1, type: 'mote' });
        if (gun === 'star') for (let i = 0; i < 12; i++) game.particles.push({ x: cx, y: cy, vx: (Math.random() - .5) * 180, vy: -60 - Math.random() * 120, life: .8, maxLife: .8, color: RAINBOW[i % 6], size: 2 });
      };

      // ---------- dark-room eyes: wrong placements, species glow ----------
      ELDRITCH.eyes = function (e, x, y, d) {
        const sp = SPECIES[e.species], dd = eldOf(e);
        const breathe = .55 + .45 * Math.sin(visualTime * 2.2 + e.x);
        const eyes = e.hanging && e.kind === 'slime' ? [[-6, Math.round(sp.h * .6), 2, 3], [4, Math.round(sp.h * .58), 2, 3], [-1, Math.round(sp.h * .76), 2, 2]]
          : e.species === 'tarmother' ? [[-38, 30, 4, 5], [22, 26, 4, 5], [-10, 52, 3, 4], [40, 58, 3, 3], [-52, 62, 3, 3], [8, 74, 4, 4], [-28, 80, 2, 3], [52, 40, 2, 2]]
          : e.kind === 'boss' ? [[-10, 14, 4, 5], [4, 12, 4, 5], [-2, 22, 3, 3], [9, 20, 2, 2]]
          : e.kind === 'walker' ? [[-7, 9, 3, 4], [4, 8, 3, 4], [-1, 14, 2, 2]]
          : e.kind === 'sentry' ? [[-3, 7, 6, 3], [-6, 11, 2, 2], [4, 11, 2, 2]]
          : e.kind === 'ceiling' ? [[-5, 5, 2, 3], [3, 5, 2, 3], [-1, 8, 2, 2]]
          : sp.big ? [[-8, 7, 3, 3], [1, 5, 3, 3], [7, 9, 2, 2], [-3, 12, 2, 2]]
          : [[-4, 5, 2, 3], [2, 4, 3, 3], [-1, 9, 2, 2]];
        g.save();
        g.globalCompositeOperation = 'lighter'; g.imageSmoothingEnabled = true;
        g.globalAlpha = .3 * breathe * d;
        if (e.species === 'tarmother') g.drawImage(lightSprite(dd.glow), x - 44, y + 16, 88, 72);
        else g.drawImage(lightSprite(dd.glow), x - 14, y - 4, 28, 26);
        g.restore(); g.imageSmoothingEnabled = false;
        g.save(); g.globalAlpha = d * breathe;
        for (const [ex, ey, ew, eh] of eyes) rect(x + ex, y + ey, ew, eh, dd.eye);
        g.restore();
      };
