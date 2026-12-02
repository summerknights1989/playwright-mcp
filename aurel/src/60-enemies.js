      function enemyBox(e) {
        if (e.species) {
          const sp = SPECIES[e.species];
          const h = e.kind === 'slime' && e.squash > 0 ? Math.max(6, Math.round(sp.h * (1 - e.squash * .35))) : sp.h;
          return { x: e.x - sp.w / 2, y: e.y + sp.h - h, w: sp.w, h };
        }
        if (e.tier === 1) return { x: e.x - 13, y: e.y, w: 26, h: 30 };
        return { x: e.x - 9, y: e.y, w: 18, h: e.kind === 'drone' ? 14 : 16 };
      }

      function surfaceBelow(x, y) {
        let best = null;
        for (const s of game.surfaces) {
          if (x < s.x || x > s.x + s.w || s.y < y - 2) continue;
          if (!best || s.y < best.y) best = s;
        }
        return best || { x: 0, w: game.worldWidth, y: FLOOR };
      }

      function robotBounds(e) {
        const s = e.surface;
        if (!s || s.y >= FLOOR) return [e.lo, e.hi];
        return [Math.max(e.lo, s.x + 12), Math.min(e.hi, s.x + s.w - 12)];
      }

      function settleRobotPatrol(e) {
        const [lo, hi] = robotBounds(e);
        e.min = Math.max(lo, e.x - 45);
        e.max = Math.min(hi, e.x + 45);
      }

      function robotEar(e) {
        const rel = clamp((e.x - (camera + scene.width / 2)) / (scene.width / 2), -1.5, 1.5);
        return { pan: clamp(rel, -1, 1) * .7, vol: clamp(1.15 - Math.abs(rel) * .6, .2, 1) };
      }

      function landRobot(e, oldFeet) {
        const H = actorH(e);
        const feet = e.y + H;
        for (const s of game.surfaces) {
          if (e.dropTime > 0 && s.y < FLOOR) continue;
          if (oldFeet > s.y + 3 || feet < s.y || e.x <= s.x + 2 || e.x >= s.x + s.w - 2) continue;
          e.y = s.y - H;
          e.vy = 0;
          e.jumpVx = 0;
          e.grounded = true;
          e.surface = s;
          settleRobotPatrol(e);
          burst(e.x, s.y - 1, '#8293a1', 5, 26);
          if (oldFeet < s.y - 6) Sound.sfx('robotLand', robotEar(e));
          return true;
        }
        return false;
      }

      function pickPlatformUp(e, px) {
        const feet = e.y + actorH(e);
        let best = null;
        let bestScore = Infinity;
        for (const s of game.platforms) {
          const rise = feet - s.y;
          if (rise < 20 || rise > 54 || s.x + s.w < e.lo || s.x > e.hi) continue;
          const reach = Math.abs(clamp(e.x, s.x + 14, s.x + s.w - 14) - e.x);
          const score = reach + Math.abs(clamp(px, s.x, s.x + s.w) - px) * .8;
          if (score < bestScore) {
            best = s;
            bestScore = score;
          }
        }
        return best;
      }

      function robotJump(e, landX) {
        e.grounded = false;
        e.surface = null;
        e.vy = -300;
        e.jumpVx = clamp((landX - e.x) / .78, -90, 90);
        e.jumpCd = 2.2 + Math.random() * 1.2;
        e.seekX = null;
        e.dir = Math.sign(landX - e.x) || e.dir;
        burst(e.x, e.y + actorH(e), PAL.warm, 7, 42);
        Sound.sfx('robotHop', robotEar(e));
      }

      function robotAim(e, p, dir) {
        const H = actorH(e);
        const mx = e.x + dir * H * .5;
        const my = e.y + H * .5;
        let dx = p.x + p.w / 2 - mx;
        let dy = p.y + p.h / 2 - my;
        if (Math.sign(dx) !== dir) dx = dir * Math.max(8, Math.abs(dx));
        if (Math.abs(dy) > Math.abs(dx) * 1.9) dy = Math.sign(dy) * Math.abs(dx) * 1.9;
        const length = Math.hypot(dx, dy) || 1;
        return { dir, mx, my, ux: dx / length, uy: dy / length };
      }
      // The aim locks for the last part of the windup, so the telegraph line shows exactly where
      // the shot will go and a dodge in that window always works.
      function robotShot(e, p, dir, keepAim = false, angleOffset = 0) {
        const aim = e.aimLock || robotAim(e, p, dir);
        if (!keepAim) e.aimLock = null;
        const c = Math.cos(angleOffset), s = Math.sin(angleOffset);
        const ux = aim.ux * c - aim.uy * s, uy = aim.ux * s + aim.uy * c;
        const { mx, my } = aim;
        const speed = e.A?.shotSpeed ?? 92;
        game.bullets.push({ x: mx - 6, y: my - 4, w: 12, h: 8, vx: ux * speed, vy: uy * speed, dirX: ux, dirY: uy,
          life: 3.2, age: 0, kind: 'enemy', smoke: 0 });
        burst(mx, my, '#ffb45a', 6, 34);
        for (let i = 0; i < 4; i++) emitSmoke(mx - ux * 4, my - uy * 4, 1);
        Sound.sfx('enemyShot');
      }

      function attackersActive() {
        let n = 0;
        for (const e of game.enemies) if (e.alive && e.room === game.floor.active && (e.intent || e.chargeTime > 0)) n++;
        return n;
      }
      function updateRobot(e, dt, p) {
        const sp = SPECIES[e.species];
        const H = actorH(e);
        e.jumpCd = Math.max(0, e.jumpCd - dt);
        e.dropTime = Math.max(0, e.dropTime - dt);
        e.recover = Math.max(0, (e.recover || 0) - dt);
        if (e.grounded && !e.surface) {
          e.surface = surfaceBelow(e.x, e.y + H);
          settleRobotPatrol(e);
        }
        if (e.flingTime > 0) {
          e.intent = null;
          e.chargeTime = 0;
          e.seekX = null;
          if (e.grounded) {
            e.grounded = false;
            e.surface = null;
            e.vy = e.flingVy;
          }
          e.flingTime = Math.max(0, e.flingTime - dt);
          e.x = clamp(e.x + e.flingVx * dt, e.lo, e.hi);
        }
        if (!e.grounded) {
          const oldFeet = e.y + H;
          e.vy = Math.min(e.vy + 640 * dt, 420);
          e.y += e.vy * dt;
          if (e.flingTime <= 0) e.x = clamp(e.x + e.jumpVx * dt, e.lo, e.hi);
          if (e.vy >= 0 && landRobot(e, oldFeet)) e.flingTime = 0;
          if (!e.grounded && e.y + H > FLOOR) {
            e.y = FLOOR - H;
            e.vy = 0;
            e.grounded = true;
            e.surface = surfaceBelow(e.x, FLOOR);
            e.flingTime = 0;
            settleRobotPatrol(e);
          }
          return;
        }
        const [lo, hi] = robotBounds(e);
        const px = p.x + p.w / 2;
        const distance = px - e.x;
        const feet = e.y + H;
        const playerFeet = p.y + p.h;
        const active = e.room === game.floor.active;
        // Awareness: 0 patrol (teal visor), 1 alert (amber: it has seen you), 2 aggressive (red: in range).
        const gap = Math.abs(playerFeet - feet);
        const A = e.A || aggression(.45);
        const want = e.intent || e.chargeTime > 0 ? 2 : active && Math.abs(distance) < A.reach && gap < 95 ? 2
          : active && Math.abs(distance) < A.sight && gap < 150 ? 1 : 0;
        if (want >= (e.awareness || 0)) {
          if (!e.awareness && want > 0) {
            e.noticeT = .4;
            if (game.floor.alertCd <= 0) {
              Sound.sfx('robotAlert', robotEar(e));
              game.floor.alertCd = .6;
            }
          }
          e.awareness = want;
          e.calmT = 1.4;
        } else {
          e.calmT = Math.max(0, (e.calmT || 0) - dt);
          if (e.calmT <= 0) e.awareness = want;
        }
        e.noticeT = Math.max(0, (e.noticeT || 0) - dt);
        if (e.awareness === 2 && !e.intent && e.chargeTime <= 0 && Math.random() < dt * 1.1) emitSmoke(e.x - e.dir * 11, e.y + 8, .55);
        if (e.chargeTime > 0) {
          e.chargeTime = Math.max(0, e.chargeTime - dt);
          e.x = clamp(e.x + e.chargeDir * 165 * (.85 + A.move * .15) * dt, lo, hi);
          return;
        }
        if (e.intent === 'burst' && e.volley > 0) {
          e.volleyT -= dt;
          if (e.volleyT <= 0) {
            const shotIndex = 3 - e.volley;
            robotShot(e, p, e.aimLock?.dir || e.dir, true, (shotIndex - 1) * .075);
            e.volley--;
            e.volleyT = .17;
            if (e.volley <= 0) {
              e.intent = null;
              e.aimLock = null;
              e.recover = Math.max(e.recover || 0, .18);
            }
          }
          return;
        }
        if (e.intent) {
          e.windup -= dt;
          e.mvx = (e.mvx || 0) * (1 - Math.min(1, dt * 9));
          if (e.intent === 'shot' && e.windup <= e.windupMax * .24) {
            if (sp.infected && !e.lob) e.lob = lobAt(e.x + e.dir * 12, e.y + 10, p, .95);
            else if (!sp.infected && !e.aimLock) e.aimLock = robotAim(e, p, e.dir);
          }
          if ((e.intent === 'charge' || e.intent === 'wave') && Math.random() < dt * 16)
            burst(e.x - e.chargeDir * 11, e.y + H - 2, e.intent === 'wave' ? PAL.warm : '#8b98a8', 1, 20);
          if (e.windup <= 0) {
            const dir = e.intent === 'shot' ? (e.aimLock?.dir || Math.sign(distance) || e.dir) : e.chargeDir || e.dir;
            e.dir = dir;
            e.chargeDir = dir;
            if (e.intent === 'shot' && sp.design === 'rivet') {
              // A subtly fanned, three-round burst from one locked aim; the attacker gate holds until the last round.
              e.intent = 'burst';
              e.volley = 3;
              e.volleyT = 0;
            } else if (e.intent === 'shot' && sp.infected) {
              const lob = e.lob || lobAt(e.x + dir * 12, e.y + 10, p, .95);
              spitTar(e.x + dir * 12, e.y + 10, lob);
              e.lob = null;
              e.aimLock = null;
              Sound.sfx('slimeSpit', robotEar(e));
              e.intent = null;
            } else if (e.intent === 'shot') {
              robotShot(e, p, dir);
              e.intent = null;
            } else if (e.intent === 'wave') {
              shockwave(e.x, e.y + H);
              e.intent = null;
              e.recover = Math.max(e.recover || 0, .24);
            } else {
              e.chargeTime = .48;
              e.chargeLaneX = e.x; // Build 71: freeze the charge lane where the dash begins.
              burst(e.x, e.y + 27, PAL.warm, 6, 32);
              Sound.sfx('charge');
              e.intent = null;
            }
          }
          return;
        }
        if (active && e.jumpCd <= 0 && p.grounded && Math.abs(distance) < 260) {
          if (playerFeet < feet - 24) {
            const target = pickPlatformUp(e, px);
            if (target) {
              const landX = clamp(e.x, target.x + 14, target.x + target.w - 14);
              if (Math.abs(landX - e.x) <= 52) {
                robotJump(e, landX);
                return;
              }
              e.seekX = clamp(landX + Math.sign(e.x - landX) * 40, lo, hi);
            }
          } else if (playerFeet > feet + 24 && e.surface && e.surface.y < FLOOR) {
            e.dropTime = .32;
            e.grounded = false;
            e.surface = null;
            e.vy = 30;
            e.jumpVx = 0;
            e.seekX = null;
            e.jumpCd = (1.6 + Math.random() * .8) / A.move;
            return;
          }
        }
        // Movement eases in and out instead of snapping: a target velocity and an acceleration cap.
        let wantVx;
        if (e.seekX !== null) {
          const dir = Math.sign(e.seekX - e.x);
          if (dir) e.dir = dir;
          wantVx = dir * e.speed * 1.4 * A.move;
          if (Math.abs(e.seekX - e.x) < 3 || e.x <= lo || e.x >= hi) e.seekX = null;
        } else {
          const min = Math.max(lo, e.min);
          const max = Math.min(hi, e.max);
          const homeDir = e.x < min ? 1 : e.x > max ? -1 : 0;
          if (homeDir) e.dir = homeDir;
          if (!homeDir && ((e.x <= min + 1 && e.dir < 0) || (e.x >= max - 1 && e.dir > 0))) e.dir *= -1;
          wantVx = e.dir * e.speed * .75 * A.move;
        }
        e.mvx = (e.mvx || 0) + clamp(wantVx - (e.mvx || 0), -220 * dt, 220 * dt);
        e.x = clamp(e.x + e.mvx * dt, lo, hi);
        e.attackTimer -= dt;
        const levelGap = Math.abs(playerFeet - feet);
        if (active && Math.abs(distance) < A.reach && levelGap < 130 && e.attackTimer <= 0 && game.floor.attackCooldown <= 0 && attackersActive() < Math.min(A.attackers, attackerCap(e))) {
          let intent = Math.random() < .55 ? 'shot' : 'charge';
          if (e.lastIntent === intent && e.streak >= (intent === 'shot' ? 2 : 1))
            intent = intent === 'shot' ? 'charge' : 'shot';
          if (sp.design === 'regent' && levelGap < 18 && Math.random() < .35) intent = 'wave';
          else if (levelGap > 12) intent = 'shot';
          e.streak = e.lastIntent === intent ? e.streak + 1 : 1;
          e.lastIntent = intent;
          e.intent = intent;
          e.windup = e.windupMax = intent === 'shot' ? A.windShot : A.windCharge;
          e.dir = Math.sign(distance) || e.dir;
          e.chargeDir = e.dir;
          e.aimLock = null;
          e.attackTimer = A.interval * (.85 + Math.random() * .3);
          game.floor.attackCooldown = A.spacing;
          Sound.sfx(intent === 'shot' ? 'robotCharge' : 'robotRev', robotEar(e));
          Sound.sfx('windupTick', robotEar(e));
        }
      }

      // Moderate infected robots/sentries release a slime; the Hard Big Slime splits into two small ones.
      // Spawned slimes arrive awake and already aggressive.
      function burstSpawn(e) {
        const sp = SPECIES[e.species];
        const feet = e.y + sp.h;
        const diff = e.diff ?? .45;
        // Build 71: fling the burst slimes FARTHER and away from Aurel so a close-combat kill doesn't land
        // them on top of him. `away` points from the player toward the corpse; spawnGuard gives them a brief
        // no-contact window while they arc out, so the fling itself can't clip him.
        const p = game.player;
        const away = Math.sign(e.x - (p.x + p.w / 2)) || e.dir || 1;
        if (sp.infected) {
          // Build 61: only SOME infected burst, and only uncommonly, releasing 1–2 T1 GRAVE MILK slimes.
          if (Math.random() < .24) {
            const n = Math.random() < .45 ? 2 : 1;
            for (let i = 0; i < n; i++) {
              const side = n === 1 ? 0 : (i ? 1 : -1);
              const kid = spawnSpecies('slime', e.x + side * 7, sp.air ? e.y + sp.h : feet, e.room, diff, { hp: 60, lo: e.lo, hi: e.hi });
              Object.assign(kid, { grounded: false, surface: null, vy: -190 - i * 40, jumpVx: away * 120 + side * 35, dir: away, squash: 0, spawnGuard: .6 });
            }
            burst(e.x, e.y + 8, eldOf(e).glow, 14, 70);
          }
        } else if (sp.big) {
          for (const side of [-1, 1]) {
            const kid = spawnSpecies('slime', e.x + side * 8, feet, e.room, diff, { hp: 60, lo: e.lo, hi: e.hi });
            Object.assign(kid, { grounded: false, surface: null, vy: -240, jumpVx: away * 140 + side * 45, dir: away, squash: 0, spawnGuard: .6 });
          }
          burst(e.x, e.y + 10, PAL.alien, 18, 80);
        }
      }
      // Shared awareness for the new enemies: patrol -> alert (noticed you) -> aggressive (in range).
      function senseActor(e, dt, want, sound) {
        if (want >= (e.awareness || 0)) {
          if (!e.awareness && want > 0) {
            e.noticeT = .4;
            if (game.floor.alertCd <= 0) {
              Sound.sfx(sound, robotEar(e));
              game.floor.alertCd = .6;
            }
          }
          e.awareness = want;
          e.calmT = 1.4;
        } else {
          e.calmT = Math.max(0, (e.calmT || 0) - dt);
          if (e.calmT <= 0) e.awareness = want;
        }
        e.noticeT = Math.max(0, (e.noticeT || 0) - dt);
      }
      function canAttack(e, A) {
        return e.attackTimer <= 0 && game.floor.attackCooldown <= 0 && attackersActive() < Math.min(A.attackers, attackerCap(e));
      }
      function beginAttack(e, A, intent, windup, sound) {
        e.intent = intent;
        e.windup = e.windupMax = windup;
        e.lob = null;
        e.lobs = null;
        e.aimLock = null;
        e.attackTimer = A.interval * (.85 + Math.random() * .3);
        game.floor.attackCooldown = A.spacing;
        if (sound) Sound.sfx(sound, robotEar(e));
      }
      // A lobbed tar blob that lands on the player's feet: flight time grows with distance.
      function lobAt(sx, sy, p, speedScale = 1) {
        const dx = p.x + p.w / 2 - sx;
        const dy = p.y + p.h - 2 - sy;
        const tf = clamp(Math.abs(dx) / (105 * speedScale), .85, 1.45);
        const G = 420;
        return { vx: dx / tf, vy: dy / tf - .5 * G * tf, g: G, tf };
      }
      function spitTar(sx, sy, lob) {
        game.bullets.push({ x: sx - 4, y: sy - 4, w: 8, h: 8, vx: lob.vx, vy: lob.vy, g: lob.g, dirX: Math.sign(lob.vx) || 1, dirY: 0,
          life: 3, age: 0, kind: 'enemy', tar: true, smoke: 0 });
        burst(sx, sy, PAL.alien, 5, 36);
      }
      function tarFanLobs(sx, sy, target, spread = .14, count = 3, speedScale = 1) {
        const base = lobAt(sx, sy, target, speedScale);
        const speed = Math.hypot(base.vx, base.vy);
        const angle = Math.atan2(base.vy, base.vx);
        return Array.from({ length: count }, (_, i) => {
          const a = angle + (i - (count - 1) / 2) * spread;
          return { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, g: base.g, tf: base.tf };
        });
      }
      function tarCrossLobs(sx, sy, p, speedScale = 1.2) {
        const centerX = p.x + p.w / 2;
        const dir = Math.sign(centerX - sx) || 1;
        return [-1, 1].map(side => {
          const sourceX = sx + dir * side * 8;
          const targetX = centerX - dir * side * 16;
          const target = { x: targetX - p.w / 2, y: p.y, w: p.w, h: p.h };
          return { sx: sourceX, sy, targetX, lob: lobAt(sourceX, sy, target, speedScale) };
        });
      }
      function fallActor(e, dt) {
        const H = actorH(e);
        const oldFeet = e.y + H;
        e.vy = Math.min(e.vy + 640 * dt, 420);
        e.y += e.vy * dt;
        if (e.flingTime <= 0) e.x = clamp(e.x + e.jumpVx * dt, e.lo, e.hi);
        let landed = e.vy >= 0 && landRobot(e, oldFeet);
        if (!e.grounded && e.y + H > FLOOR) {
          e.y = FLOOR - H;
          e.vy = 0;
          e.grounded = true;
          e.surface = surfaceBelow(e.x, FLOOR);
          settleRobotPatrol(e);
          landed = true;
        }
        if (landed) {
          e.flingTime = 0;
          e.jumpVx = 0;
        }
        return landed;
      }
      // Black Slime: hops after you, spits lobbed tar, and pounces when close. Big Slime: slower, spits a
      // fan of three, splits when it dies. Hunter Slime: long telegraphed leaps.
      function updateSlime(e, dt, p) {
        const sp = SPECIES[e.species];
        const H = sp.h;
        const A = e.A;
        e.jumpCd = Math.max(0, e.jumpCd - dt);
        e.recover = Math.max(0, e.recover - dt);
        e.squash = Math.max(0, e.squash - dt * 4);
        if (!e.intent) e.attackTimer -= dt;
        if (e.grounded && !e.surface) {
          e.surface = surfaceBelow(e.x, e.y + H);
          settleRobotPatrol(e);
        }
        if (e.flingTime > 0) {
          e.intent = null;
          e.chainLeap = 0;
          e.chainReady = false;
          if (e.grounded) {
            e.grounded = false;
            e.surface = null;
            e.vy = e.flingVy;
          }
          e.flingTime = Math.max(0, e.flingTime - dt);
          e.x = clamp(e.x + e.flingVx * dt, e.lo, e.hi);
        }
        if (!e.grounded) {
          if (fallActor(e, dt)) {
            e.squash = 1;
            for (const side of [-1, 1]) game.particles.push({ type: 'ooze', x: e.x + side * (sp.w / 2 - 2), y: e.y + H - 1, vx: 0, vy: 0, life: 1.6, maxLife: 1.6, color: '#12101c', size: 3 });
            if (e.leap) {
              e.leap = false;
              if (sp.doubleLeap && e.chainLeap === 1) {
                e.recover = .32;
                e.chainReady = true;
              } else {
                e.recover = sp.hunter ? .55 : .3;
                e.chainLeap = 0;
                e.chainReady = false;
              }
              burst(e.x, e.y + H, '#2a2340', 8, 50);
              Sound.sfx('slimeLand', robotEar(e));
            }
          }
          return;
        }
        const [lo, hi] = robotBounds(e);
        const px = p.x + p.w / 2;
        const distance = px - e.x;
        const gap = Math.abs(p.y + p.h - (e.y + H));
        const active = e.room === game.floor.active;
        // Tar never sits still: drips let go and ooze marks the floor around it.
        if (Math.random() < dt * 1.4) game.particles.push({ x: e.x + (Math.random() - .5) * sp.w * .8, y: e.y + H - 2, vx: 0, vy: 12, life: .4, maxLife: .4, color: '#1d1830', size: 1 });
        const want = e.intent || e.leap ? 2 : active && Math.abs(distance) < A.reach && gap < 95 ? 2 : active && Math.abs(distance) < A.sight && gap < 150 ? 1 : 0;
        senseActor(e, dt, want, (e.x | 0) % 2 ? 'slimeAlert' : 'slimeAlert2');
        if (e.spikeT > 0) {
          // Spikes out: anything within the ring gets hurt.
          e.spikeT -= dt;
          const px2 = p.x + p.w / 2;
          if (Math.abs(px2 - e.x) < sp.w / 2 + 26 && p.y + p.h > e.y - 20 && p.y < e.y + H + 4) hurt(px2 < e.x ? -1 : 1);
        }
        if (e.intent) {
          e.windup -= dt;
          if (e.intent === 'spit' && e.windup <= e.windupMax * .24) {
            if (sp.big && !e.lobs) e.lobs = tarFanLobs(e.x, e.y + 4, p, .18, 3, 1);
            else if (!sp.big && !e.lob) e.lob = lobAt(e.x, e.y + 4, p);
          }
          if (e.windup <= 0) {
            const dir = Math.sign(distance) || e.dir;
            e.dir = dir;
            if (e.intent === 'spit') {
              if (sp.big) {
                const lobs = e.lobs || tarFanLobs(e.x, e.y + 4, p, .18, 3, 1);
                for (const lob of lobs) spitTar(e.x, e.y + 4, lob);
              } else spitTar(e.x, e.y + 4, e.lob || lobAt(e.x, e.y + 4, p));
              e.lob = null;
              e.lobs = null;
              Sound.sfx('slimeSpit', robotEar(e));
            } else if (e.intent === 'spike') {
              // Tar spikes burst from the body for a quarter second.
              e.spikeT = .28;
              e.squash = .6;
              burst(e.x, e.y + H / 2, '#1d1830', 10, 70);
              Sound.sfx('spike', robotEar(e));
            } else {
              // Pounce: the basic slime hops a short way; the Hunter leaps the whole gap.
              const power = sp.hunter ? 1 : .5;
              e.grounded = false;
              e.surface = null;
              e.vy = -(sp.hunter ? 270 : 200);
              e.jumpVx = clamp(distance / (sp.hunter ? .8 : .7), -230 * power, 230 * power);
              if (sp.doubleLeap && e.chainLeap !== 2) e.chainLeap = 1;
              e.leap = true;
              e.jumpCd = .6;
              burst(e.x, e.y + H, '#2a2340', 6, 40);
              Sound.sfx('slimeHop', robotEar(e));
            }
            e.intent = null;
          }
          return;
        }
        if (e.recover > 0) return;
        if (sp.doubleLeap && e.chainReady) {
          if (!active) {
            e.chainReady = false;
            e.chainLeap = 0;
          } else {
            const cap = Math.min(A.attackers, attackerCap(e));
            if (game.floor.attackCooldown <= 0 && attackersActive() < cap) {
              e.chainReady = false;
              e.chainLeap = 2;
              e.intent = 'pounce2';
              e.windup = e.windupMax = Math.max(.38, A.windCharge * .55);
              e.dir = Math.sign(distance) || e.dir;
              e.lob = null;
              e.lobs = null;
              e.aimLock = null;
              game.floor.attackCooldown = A.spacing;
              Sound.sfx('slimeStretch', robotEar(e));
              Sound.sfx('windupTick', robotEar(e));
            }
            return;
          }
        }
        if (e.jumpCd > 0 && e.jumpCd < .14) e.squash = Math.max(e.squash, .45);
        if (e.jumpCd <= 0) {
          // Travel by hops: toward you once it has seen you, otherwise a lazy patrol.
          let dir = e.awareness >= 1 && active ? (Math.sign(distance) || e.dir) : e.dir;
          const min = Math.max(lo, e.min);
          const max = Math.min(hi, e.max);
          if (e.awareness < 1 && (e.x <= min || e.x >= max)) dir = e.x <= min ? 1 : -1;
          if (e.x <= lo + 2 && dir < 0) dir = 1;
          if (e.x >= hi - 2 && dir > 0) dir = -1;
          e.dir = dir;
          const feet = e.y + H;
          const up = active && e.awareness >= 1 && p.y + p.h < feet - 24 ? pickPlatformUp(e, px) : null;
          e.grounded = false;
          e.surface = null;
          if (up) {
            const landX = clamp(e.x, up.x + 14, up.x + up.w - 14);
            e.vy = -300;
            e.jumpVx = clamp((landX - e.x) / .7, -90, 90);
          } else {
            e.vy = -(sp.big ? 140 : 180);
            e.jumpVx = dir * (sp.hunter ? 72 : sp.big ? 42 : 56) * A.move * (e.awareness >= 1 ? 1 : .6);
          }
          e.jumpCd = (sp.hunter ? .5 : sp.big ? 1.1 : .75) / A.move;
          e.squash = 0;
          if (Math.abs(e.jumpVx) > 1) Sound.sfx('slimeHop', { ...robotEar(e), vol: robotEar(e).vol * .5 });
        }
        if (active && Math.abs(distance) < A.reach && gap < 110 && canAttack(e, A)) {
          const touching = Math.abs(distance) < sp.w / 2 + 30 && gap < 30;
          const close = Math.abs(distance) < (sp.hunter ? 160 : 62) && gap < 30;
          const intent = touching ? 'spike' : sp.big ? 'spit' : close ? 'pounce' : 'spit';
          beginAttack(e, A, intent, intent === 'spit' ? A.windShot : intent === 'spike' ? .45 : A.windCharge * (sp.hunter ? 1 : .8), intent === 'spit' ? 'slimeGurgle' : 'slimeStretch');
          if (sp.doubleLeap && intent === 'pounce') { e.chainLeap = 1; e.chainReady = false; }
          e.dir = Math.sign(distance) || e.dir;
        }
      }
      // Flying Sentry: hovers above and to one side of you, then fires a locked three-shot volley.
      // The infected version lobs tar instead and drops a slime when it dies.
      function sentryAim(e, p) {
        const mx = e.x;
        const my = e.y + SPECIES[e.species].h - 1;
        const dx = p.x + p.w / 2 - mx;
        const dy = p.y + p.h / 2 - my;
        const len = Math.hypot(dx, dy) || 1;
        return { dir: Math.sign(dx) || e.dir, mx, my, ux: dx / len, uy: dy / len };
      }
      function updateSentry(e, dt, p) {
        const sp = SPECIES[e.species];
        const A = e.A;
        const px = p.x + p.w / 2;
        const distance = px - e.x;
        const active = e.room === game.floor.active;
        if (e.flingTime > 0) {
          e.intent = null;
          e.volley = 0;
          e.lobs = null;
          e.flingTime = Math.max(0, e.flingTime - dt);
          e.x = clamp(e.x + e.flingVx * dt, e.lo, e.hi);
          e.y = clamp(e.y + e.flingVy * dt, 42, 150);
          return;
        }
        const want = e.intent || e.volley > 0 ? 2 : active && Math.abs(distance) < A.reach + 40 ? 2 : active && Math.abs(distance) < A.sight + 60 ? 1 : 0;
        senseActor(e, dt, want, 'robotAlert');
        const bob = Math.sin(visualTime * 4 + e.x * .05) * 2;
        let tx;
        let ty;
        if (e.awareness >= 1 && active) {
          // Keep station: 70px to the side you are not facing, about 46px above your head.
          if (e.side === undefined || Math.abs(distance) > 170) e.side = Math.sign(distance) || 1;
          tx = clamp(px - e.side * 70, e.lo, e.hi);
          ty = clamp(p.y - 56, 42, 150);
          e.dir = Math.sign(distance) || e.dir;
        } else {
          const min = Math.max(e.lo, e.min);
          const max = Math.min(e.hi, e.max);
          if (e.x <= min) e.dir = 1;
          if (e.x >= max) e.dir = -1;
          tx = e.x + e.dir * 40;
          ty = e.baseY;
        }
        // Spring hover: it drifts to station with a little overshoot and banks into the move.
        const stiff = e.intent || e.volley > 0 ? 3.5 : 7.5;
        const cap = A.move * 110;
        e.svx = clamp((e.svx || 0) + ((tx - e.x) * stiff - (e.svx || 0) * 3.4) * dt, -cap, cap);
        e.svy = clamp((e.svy || 0) + ((ty + bob - e.y) * stiff - (e.svy || 0) * 3.4) * dt, -cap, cap);
        e.x = clamp(e.x + e.svx * dt, e.lo, e.hi);
        e.y = clamp(e.y + e.svy * dt, 42, 150);
        if (e.volley > 0) {
          e.volleyT -= dt;
          if (e.volleyT <= 0) {
            const aim = e.aimLock || sentryAim(e, p);
            const speed = A.shotSpeed + 28;
            const shotIndex = 3 - e.volley;
            const angle = Math.atan2(aim.uy, aim.ux) + (sp.infected ? 0 : (shotIndex - 1) * .1);
            const ux = Math.cos(angle), uy = Math.sin(angle);
            game.bullets.push({ x: aim.mx - 4, y: aim.my - 3, w: 8, h: 5, vx: ux * speed, vy: uy * speed, dirX: ux, dirY: uy,
              life: 2.4, age: 0, kind: 'enemy', small: true, smoke: 0 });
            burst(aim.mx, aim.my, '#ffd27a', 3, 30);
            Sound.sfx('sentryShot', robotEar(e));
            e.volley--;
            e.volleyT = .17;
            if (e.volley === 0) e.aimLock = null;
          }
          return;
        }
        if (e.intent) {
          e.windup -= dt;
          if (!e.aimLock && e.windup <= e.windupMax * .24) e.aimLock = sentryAim(e, p);
          if (!e.lobs && sp.infected && e.windup <= e.windupMax * .24) e.lobs = tarCrossLobs(e.x, e.y + sp.h - 1, p, 1.2);
          if (e.windup <= 0) {
            if (sp.infected) {
              const lobs = e.lobs || tarCrossLobs(e.x, e.y + sp.h - 1, p, 1.2);
              for (const shot of lobs) spitTar(shot.sx, shot.sy, shot.lob);
              e.lobs = null;
              Sound.sfx('slimeSpit', robotEar(e));
              e.aimLock = null;
            } else {
              e.volley = 3;
              e.volleyT = 0;
            }
            e.intent = null;
          }
          return;
        }
        e.attackTimer -= dt;
        if (active && Math.abs(distance) < A.reach + 40 && canAttack(e, A)) beginAttack(e, A, 'volley', A.windShot + .1, 'robotCharge');
      }
      // Ceiling Slime: creeps along the ceiling toward you, drips tar when you are under it, and drops on
      // you when you stand right below. After landing it is helpless for a moment, then climbs back up.
      function dropCeilingSlime(e) {
        e.hanging = false;
        e.falling = true;
        e.intent = null;
        e.grounded = false;
        e.surface = null;
        e.vy = 40;
        e.jumpVx = 0;
        Sound.sfx('ceilingDrop', robotEar(e));
      }
      function updateCeiling(e, dt, p) {
        const sp = SPECIES[e.species];
        const H = sp.h;
        const A = e.A;
        const px = p.x + p.w / 2;
        const distance = px - e.x;
        const active = e.room === game.floor.active;
        e.squash = Math.max(0, e.squash - dt * 3);
        if (e.flingTime > 0) {
          e.flingTime = 0;
          if (e.hanging) dropCeilingSlime(e);
        }
        if (e.falling) {
          const H2 = actorH(e);
          const oldFeet = e.y + H2;
          e.vy = Math.min(e.vy + 700 * dt, 460);
          e.y += e.vy * dt;
          let landed = landRobot(e, oldFeet);
          if (!landed && e.y + H2 >= FLOOR) {
            e.y = FLOOR - H2;
            e.grounded = true;
            e.surface = surfaceBelow(e.x, FLOOR);
            landed = true;
          }
          if (landed) {
            e.falling = false;
            e.floorT = 1.3;
            e.squash = 1;
            e.vy = 0;
            game.shake = Math.max(game.shake, 1.5);
            burst(e.x, e.y + H2, '#2a2340', 10, 55);
            Sound.sfx('slimeLand', robotEar(e));
          }
          return;
        }
        if (e.floorT > 0) {
          e.floorT -= dt;
          if (e.floorT <= 0) e.climb = true;
          return;
        }
        if (e.climb) {
          e.grounded = false;
          e.surface = null;
          e.y -= 95 * dt;
          if (e.y <= CEIL_Y) {
            e.y = CEIL_Y;
            e.climb = false;
            e.hanging = true;
          }
          return;
        }
        const below = p.y > e.y + H;
        const want = e.intent ? 2 : active && Math.abs(distance) < 44 && below ? 2 : active && Math.abs(distance) < A.sight ? 1 : 0;
        senseActor(e, dt, want, 'slimeAlert');
        if (e.intent) {
          e.windup -= dt;
          if (e.windup <= 0) {
            if (e.intent === 'drip') {
              game.bullets.push({ x: e.x - 4, y: e.y + H, w: 8, h: 8, vx: 0, vy: 30, g: 420, dirX: 1, dirY: 1, life: 3, age: 0, kind: 'enemy', tar: true, smoke: 0 });
              Sound.sfx('slimeSpit', robotEar(e));
            } else dropCeilingSlime(e);
            e.intent = null;
          }
          return;
        }
        if (e.awareness >= 1 && active) {
          const dir = Math.sign(distance);
          if (Math.abs(distance) > 4) e.x = clamp(e.x + dir * 26 * A.move * dt, e.lo, e.hi);
          if (dir) e.dir = dir;
        }
        e.attackTimer -= dt;
        if (active && below && Math.abs(distance) < 40 && canAttack(e, A)) {
          const drop = Math.abs(distance) < 16;
          beginAttack(e, A, drop ? 'drop' : 'drip', drop ? A.windCharge * .9 : A.windShot, 'slimeGurgle');
        }
      }
      // ---------- Bosses. Foreman: lance volleys, a ground slam that sends shockwaves along the floor,
      // charges; calls two robots at half health. Tar Mother: tar rain, spawns slimes, pounces when you
      // are close; faster below 40%. Amalgam: alternates a machine phase (five-lance volleys, charges) and
      // a tar phase (rain, slimes, a pull followed by a slam); calls an infected robot at 60% and 30%.
      function bossAim(e, p) {
        const H = actorH(e);
        const mx = e.x + e.dir * 14;
        const my = e.y + H * .45;
        const dx = p.x + p.w / 2 - mx;
        const dy = p.y + p.h / 2 - my;
        const len = Math.hypot(dx, dy) || 1;
        return { dir: e.dir, mx, my, ux: dx / len, uy: dy / len };
      }
      function bossLances(e, p, count, spread) {
        const aim = e.aimLock || bossAim(e, p);
        const base = Math.atan2(aim.uy, aim.ux);
        const speed = e.A.shotSpeed + 20;
        for (let i = 0; i < count; i++) {
          const a = base + (i - (count - 1) / 2) * spread;
          game.bullets.push({ x: aim.mx - 6, y: aim.my - 4, w: 12, h: 8, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, dirX: Math.cos(a), dirY: Math.sin(a), life: 3.2, age: 0, kind: 'enemy', smoke: 0 });
        }
        burst(aim.mx, aim.my, '#ffb45a', 10, 50);
        Sound.sfx('enemyShot');
      }
      function bossCross(e, p) {
        const aim = e.aimLock || bossAim(e, p);
        const base = Math.atan2(aim.uy, aim.ux);
        const speed = e.A.shotSpeed + 20;
        // Preserve the Amalgam's legacy five-lance count, speed, and .22-radian spacing; the cyan side lane stays clear.
        for (let i = 0; i < 5; i++) {
          const a = base + (i - 2) * .22, ux = Math.cos(a), uy = Math.sin(a);
          game.bullets.push({ x: aim.mx - 6, y: aim.my - 4, w: 12, h: 8, vx: ux * speed, vy: uy * speed, dirX: ux, dirY: uy, life: 3.2, age: 0, kind: 'enemy', smoke: 0 });
        }
        burst(aim.mx, aim.my, PAL.pulse, 12, 54);
        Sound.sfx('enemyShot');
      }
      function bossRing(e, p) {
        const aim = e.aimLock || bossAim(e, p);
        const base = Math.atan2(aim.uy, aim.ux);
        const speed = e.A.shotSpeed + 20;
        // Build 71: fire the full ring INCLUDING the lane aimed at Aurel. It used to start at i=1, which
        // dropped exactly the player-facing bullet and left a safe wedge straight at him (user report).
        for (let i = 0; i < 8; i++) {
          const a = base + i * Math.PI * 2 / 8, ux = Math.cos(a), uy = Math.sin(a);
          game.bullets.push({ x: aim.mx - 6, y: aim.my - 4, w: 12, h: 8, vx: ux * speed, vy: uy * speed, dirX: ux, dirY: uy, life: 3.2, age: 0, kind: 'enemy', smoke: 0 });
        }
        burst(aim.mx, aim.my, '#c4a0ff', 12, 54);
        Sound.sfx('enemyShot');
      }
      function shockwave(x, y) {
        const waveY = surfaceBelow(x, y ?? FLOOR).y;
        for (const dir of [-1, 1]) game.bullets.push({ x: x + dir * 20 - 7, y: waveY - 10, waveY, w: 14, h: 10, vx: dir * 175, vy: 0, dirX: dir, dirY: 0, life: 1.5, age: 0, kind: 'enemy', wave: true, smoke: 0 });
        burst(x, waveY - 2, '#8b98a8', 16, 90);
        for (let i = 0; i < 6; i++) emitSmoke(x + (Math.random() - .5) * 30, waveY - 4, 1.4);
        game.shake = Math.max(game.shake, 5);
        Sound.sfx('slam');
      }
      function bossRainPlan(e, p, count = 5) {
        const min = Math.max(e.lo + 12, game.floor.active * ROOM_W + 20);
        const max = Math.min(e.hi - 12, (game.floor.active + 1) * ROOM_W - 20);
        const safeX = clamp(p.x + p.w / 2, min, max);
        const left = safeX - min, right = max - safeX;
        const offsets = left >= 84 && right >= 84 ? [-84, -42, 42, 84]
          : right >= left ? [42, 84, 126, 168] : [-42, -84, -126, -168];
        const lanes = offsets.slice(0, Math.max(0, count - 1)).map(offset => ({ x: safeX + offset }));
        return { safeX, lanes };
      }
      function bossRain(e, p, count) {
        if (e.species === 'tarmother') {
          const plan = e.rainPlan || bossRainPlan(e, p, count);
          for (const lane of plan.lanes) {
            game.bullets.push({ x: lane.x - 4, y: SHOT_TOP + 2, w: 8, h: 8, vx: 0, vy: 74, dirX: 0, dirY: 1, life: 2.4, age: 0, kind: 'enemy', tar: true, smoke: 0 });
          }
          e.rainPlan = null;
          Sound.sfx('slimeSpit', robotEar(e));
          return;
        }
        for (let i = 0; i < count; i++) {
          const target = { x: p.x + (i - (count - 1) / 2) * 42 + (Math.random() - .5) * 20, y: p.y, w: p.w, h: p.h };
          const lob = lobAt(e.x, e.y + 10, target, 1);
          spitTar(e.x, e.y + 10, { ...lob, vy: lob.vy - 40 - i * 8, g: lob.g });
        }
        Sound.sfx('slimeSpit', robotEar(e));
      }
      function updateBoss(e, dt, p) {
        const sp = SPECIES[e.species];
        const H = sp.h;
        const A = e.A;
        const f = game.floor;
        const active = e.room === f.active;
        const px = p.x + p.w / 2;
        const distance = px - e.x;
        e.squash = Math.max(0, (e.squash || 0) - dt * 3);
        e.phaseT = (e.phaseT || 0) + dt;
        (e.log ||= []);
        if (!e.introduced && active) {
          e.introduced = true;
          f.bossBanner = 3;
          f.bossName = sp.name;
          f.bossTitle = sp.title;
          Sound.sfx('bossRoar');
        }
        if (e.grounded && !e.surface) {
          e.surface = surfaceBelow(e.x, e.y + H);
          settleRobotPatrol(e);
        }
        if (!e.grounded) {
          const landed = fallActor(e, dt);
          if (landed) {
            e.squash = 1;
            if (e.slamming) {
              e.slamming = false;
              shockwave(e.x, e.y + H);
            } else if (e.leap) {
              e.leap = false;
              game.shake = Math.max(game.shake, 3);
              Sound.sfx('slimeLand', robotEar(e));
            }
          }
          return;
        }
        e.awareness = active ? 2 : 0;
        if (!active) return;
        const robotPhase = e.species === 'foreman' || (e.species === 'amalgam' && Math.floor(e.phaseT / 10) % 2 === 0);
        const hpFrac = e.hp / (e.maxHp || sp.hp);
        // Phases by health: 0 above 66%, 1 above 33%, 2 below. Each shift roars, flashes, resets the
        // attack clock and unlocks the next moves; the look hardens with the phase (drawBoss).
        const phase = hpFrac > .66 ? 0 : hpFrac > .33 ? 1 : 2;
        if (phase !== (e.phase || 0)) {
          e.phase = phase;
          e.phaseFlash = .6;
          e.attackTimer = Math.min(e.attackTimer, .6);
          f.bossBanner = 1.6;
          f.bossName = sp.name;
          f.bossTitle = phase === 1 ? 'IT ADAPTS.' : 'NOTHING LEFT TO LOSE.';
          impactFx(e.x, e.y + H / 2, '#ffffff', 2);
          game.shake = Math.max(game.shake, 4);
          Sound.sfx('bossRoar');
        }
        e.phaseFlash = Math.max(0, (e.phaseFlash || 0) - dt);
        if (e.species === 'foreman' && hpFrac < .5 && !e.called) {
          e.called = true;
          for (const side of [-1, 1]) spawnSpecies('robot', clamp(e.x + side * 70, e.lo, e.hi), FLOOR, e.room, e.diff);
          popHead('REINFORCEMENTS', '#ff5a64');
        }
        if (e.species === 'amalgam' && ((hpFrac < .6 && !e.called) || (hpFrac < .3 && !e.called2))) {
          if (hpFrac < .3) e.called2 = true; else e.called = true;
          spawnSpecies('infected', clamp(e.x - 60, e.lo, e.hi), FLOOR, e.room, e.diff);
        }
        if (e.chargeTime > 0) {
          e.chargeTime = Math.max(0, e.chargeTime - dt);
          e.x = clamp(e.x + e.chargeDir * 210 * dt, e.lo + 20, e.hi - 20);
          if (Math.random() < dt * 20) burst(e.x - e.chargeDir * 20, e.y + H - 2, '#8b98a8', 1, 20);
          return;
        }
        if (e.pullT > 0) {
          // Amalgam's pull: drags you toward it for a second, then it slams.
          e.pullT -= dt;
          p.vx += Math.sign(e.x - px) * 320 * dt;
          if (Math.random() < dt * 30) game.particles.push({ x: px + (Math.random() - .5) * 30, y: p.y + Math.random() * 26, vx: Math.sign(e.x - px) * 120, vy: 0, life: .2, maxLife: .2, color: '#c8c8ff', size: 1, type: 'mote' });
          if (e.pullT <= 0) {
            e.grounded = false; e.surface = null; e.vy = -260; e.jumpVx = clamp(distance / .8, -120, 120); e.slamming = true;
          }
          return;
        }
        if (e.intent) {
          e.windup -= dt;
          if (['shot', 'cross', 'ring'].includes(e.intent) && !e.aimLock && e.windup <= e.windupMax * .3) e.aimLock = bossAim(e, p);
          if (e.intent === 'rain' && e.species === 'tarmother' && !e.rainPlan && e.windup <= e.windupMax * .42)
            e.rainPlan = bossRainPlan(e, p, 5);
          if (e.windup <= 0) {
            const intent = e.intent;
            e.intent = null;
            e.log.push(intent);
            if (intent === 'shot') { bossLances(e, p, e.species === 'amalgam' ? 5 : 3, .22); e.aimLock = null; }
            else if (intent === 'cross') { bossCross(e, p); e.aimLock = null; }
            else if (intent === 'ring') { bossRing(e, p); e.aimLock = null; }
            else if (intent === 'charge') { e.chargeDir = Math.sign(distance) || e.dir; e.chargeTime = .75; e.chargeLaneX = e.x; Sound.sfx('charge'); }
            else if (intent === 'slam') { e.grounded = false; e.surface = null; e.vy = -300; e.jumpVx = clamp(distance / .9, -90, 90); e.slamming = true; Sound.sfx('robotHop', robotEar(e)); }
            else if (intent === 'rain') bossRain(e, p, e.species === 'amalgam' ? 4 : 5);
            else if (intent === 'spawn') {
              for (const side of [-1, 1]) {
                const kid = spawnSpecies('slime', clamp(e.x + side * 20, e.lo, e.hi), e.y + H, e.room, e.diff, { hp: 60 });
                Object.assign(kid, { grounded: false, surface: null, vy: -200, jumpVx: side * 70 });
              }
              burst(e.x, e.y + 10, PAL.alien, 16, 80);
              Sound.sfx('splat');
            } else if (intent === 'pounce') { e.grounded = false; e.surface = null; e.vy = -280; e.jumpVx = clamp(distance / .8, -220, 220); e.leap = true; Sound.sfx('slimeHop', robotEar(e)); }
            else if (intent === 'pull') { e.pullT = 1; Sound.sfx('voidPull'); }
          }
          return;
        }
        // Idle movement: keep a working distance.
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
        // Move sets grow with the phase: phase 0 opens with two moves, phase 1 adds a third, phase 2 the rest.
        let intent;
        const r = Math.random();
        const ph = e.phase || 0;
        if (robotPhase) {
          const shotMove = e.species === 'amalgam' ? 'cross' : 'shot';
          const moves = ph === 0 ? [shotMove, 'charge'] : ph === 1 ? [shotMove, 'charge', 'slam'] : [shotMove, 'charge', 'slam', 'slam', shotMove];
          intent = Math.abs(distance) < 70 && ph > 0 && r < .5 ? 'slam' : moves[Math.floor(r * moves.length)];
        } else if (e.species === 'tarmother') {
          const moves = ph === 0 ? ['rain', 'spawn'] : ph === 1 ? ['rain', 'spawn', 'pounce'] : ['rain', 'rain', 'spawn', 'pounce', 'pounce'];
          intent = Math.abs(distance) < 120 && ph > 0 && r < .4 ? 'pounce' : moves[Math.floor(r * moves.length)];
        } else if (e.species === 'nullCantor') {
          // Provisional, dev-only pattern test; this candidate never enters normal floor pools.
          intent = 'ring';
        } else {
          const moves = ph === 0 ? ['rain', 'spawn'] : ph === 1 ? ['rain', 'spawn', 'pull'] : ['rain', 'spawn', 'pull', 'pull'];
          intent = moves[Math.floor(r * moves.length)];
        }
        if (ph === 2) e.attackTimer = 0;
        e.intent = intent;
        e.rainPlan = null;
        e.windup = e.windupMax = { shot: .9, cross: 1.05, ring: 1.1, charge: 1.0, slam: .9, rain: 1.0, spawn: .8, pounce: .8, pull: 1.1 }[intent];
        e.dir = Math.sign(distance) || e.dir;
        e.chargeDir = e.dir;
        e.aimLock = null;
        e.attackTimer = Math.max(ph === 2 ? .9 : 1.3, A.interval * (ph === 2 ? .7 : .9)) * (.85 + Math.random() * .3);
        Sound.sfx(intent === 'shot' ? 'robotCharge' : intent === 'charge' || intent === 'slam' ? 'robotRev' : 'slimeGurgle', robotEar(e));
      }
      function drawBoss(e, cam) { drawOverhauledEnemy(e, cam); }
      function drawBossBar() {
        const f = game.floor;
        const boss = game.enemies.find(e => e.alive && e.kind === 'boss' && e.room === f.active && e.introduced);
        if (f.bossBanner > 0) f.bossBanner -= 1 / 60;
        if (!boss) return;
        const sp = SPECIES[boss.species];
        const W = scene.width;
        const bw = Math.min(160, W - 80);
        const bx = Math.round(W / 2 - bw / 2);
        const frac = clamp(boss.hp / (boss.maxHp || sp.hp), 0, 1);
        const tar = boss.species !== 'foreman';
        const barCol = !MOBS_CLASSIC ? sp.glow : (tar ? '#a86aff' : PAL.danger);
        const barHi = !MOBS_CLASSIC ? '#f4f0ff' : (tar ? '#e2ccff' : '#ffb4a2');
        rect(bx - 1, 5, bw + 2, 8, '#0b0814');
        rect(bx, 6, bw, 6, '#1b1d33');
        rect(bx, 6, Math.round(bw * frac), 6, barCol);
        rect(bx, 6, Math.round(bw * frac), 1, barHi);
        for (let i = 1; i < 4; i++) rect(bx + Math.round(bw * i / 4), 6, 1, 6, '#0b0814');
        label(sp.name, W / 2, 3, barHi, 5, 'center');
        if (f.bossBanner > 0) {
          const a = Math.min(1, f.bossBanner / .5) * Math.min(1, (3 - f.bossBanner) / .3);
          label(f.bossName, W / 2, 70, '#ffffff', 12, 'center', a);
          label(f.bossTitle, W / 2, 84, tar ? '#e2ccff' : '#ffd36c', 6, 'center', a);
        }
      }
      function updateEnemies(dt) {
        const p = game.player;
        // A room's encounter starts only when its entry door seals: the floor airlock (intro.closed) for
        // room 0, or the separating gate behind Aurel (entry.closed) for later rooms. Until then the
        // room's enemies stand dormant — no AI, no contact damage — while he walks in.
        const sealed = game.floor && ((game.floor.intro && !game.floor.intro.closed) || (game.floor.entry && !game.floor.entry.closed));
        for (const e of game.enemies) {
          if (!e.alive) continue;
          if (e.spawnGuard > 0) e.spawnGuard -= dt; // Build 71: burst-flung slimes can't contact-hit mid-fling.
          if (sealed) continue;
          if (e.flingTime > 0 && !e.species) {
            e.intent = null;
            e.chargeTime = 0;
            e.flingTime -= dt;
            e.x += e.flingVx * dt;
            e.y += e.flingVy * dt;
            e.flingVy += 640 * dt;
            if (e.y >= FLOOR - (e.tier === 1 ? 30 : 16) || e.flingTime <= 0) {
              e.y = FLOOR - (e.tier === 1 ? 30 : 16);
              e.x = clamp(e.x, e.lo ?? e.min, e.hi ?? e.max);
              e.flingTime = 0;
            }
            continue;
          }
          if (game.floor && e.species) {
            if (e.burnT > 0) {
              e.burnT -= dt;
              if (Math.random() < dt * 24) {
                const b = enemyBox(e);
                game.particles.push({ x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h, vx: (Math.random() - .5) * 20, vy: -30 - Math.random() * 40, life: .35, maxLife: .35, color: Math.random() > .5 ? '#ffb23c' : '#ffe08a', size: 1, type: 'mote' });
              }
            }
            if (enemyDarkness(e) > 0) continue;
            if (e.stun > 0) {
              e.stun -= dt;
              continue;
            }
            if (!MOBS_CLASSIC && ELDRITCH.update) ELDRITCH.update(e, dt, p);
            else (e.kind === 'slime' ? updateSlime : e.kind === 'sentry' ? updateSentry : e.kind === 'ceiling' ? updateCeiling : e.kind === 'boss' ? updateBoss : updateRobot)(e, dt, p);
            if (!(e.spawnGuard > 0) && overlap(p, enemyBox(e))) hurt(p.x + p.w / 2 < e.x ? -1 : 1);
            continue;
          }
          const toPlayer = p.x + p.w / 2 - e.x;
          const chasing = game.floor && e.room === game.floor.active &&
            (e.kind === 'ooze' || e.kind === 'infected') && Math.abs(toPlayer) < 112;
          if (chasing) e.dir = Math.sign(toPlayer) || e.dir;
          e.x += e.dir * e.speed * (chasing ? 1.5 : 1) * dt;
          if (e.x < e.min || e.x > e.max) {
            e.x = clamp(e.x, e.min, e.max);
            e.dir *= -1;
          }
          if (e.kind === 'drone') e.y = 169 + Math.round(Math.sin(visualTime * 3.7 + e.x * .04) * 3);
          if (e.kind === 'ooze') e.y = FLOOR - 16 - Math.round(Math.max(0, Math.sin(visualTime * 7 + e.x * .04)) * 4);
          if (game.circuit?.timer > 0 && overlap(enemyBox(e), {
            x: game.circuit.rail.x, y: game.circuit.rail.y - 3,
            w: game.circuit.rail.w, h: 7
          })) {
            e.alive = false;
            game.defeated++;
            burst(e.x, e.y + 6, PAL.pulse, 18, 85);
            beep(390, .18, 'sawtooth', .04, 130);
            continue;
          }
          e.shot -= dt;
          const distance = p.x + p.w / 2 - e.x;
          const gateBetween = game.floor
            ? game.floor.rooms.some(room => !room.gate.open && ((e.x < room.gate.x && p.x > room.gate.x) || (e.x > room.gate.x && p.x < room.gate.x)))
            : !game.gate.open && ((e.x < game.gate.x && p.x > game.gate.x) || (e.x > game.gate.x && p.x < game.gate.x));
          if (e.kind !== 'ooze' && Math.abs(distance) < 206 && !gateBetween && e.shot <= 0) {
            const dir = distance > 0 ? 1 : -1;
            const muzzleY = e.y + (e.tier === 1 ? 15 : 7);
            game.bullets.push({ x: e.x + dir * 9, y: muzzleY, w: 5, h: 3, vx: dir * 142, life: 1.7, kind: 'enemy' });
            e.shot = e.tier === 1 ? 1.85 : e.kind === 'drone' ? 2.6 : 2.15;
            burst(e.x + dir * 9, muzzleY + 1, PAL.danger, 3, 20);
          }
          if (!(e.spawnGuard > 0) && overlap(p, enemyBox(e))) hurt(p.x + p.w / 2 < e.x ? -1 : 1);
        }
      }

      function updateBullets(dt) {
        const p = game.player;
        const gateBox = { x: game.gate.x, y: 33, w: game.gate.w, h: FLOOR - 33 };
        for (let i = game.bullets.length - 1; i >= 0; i--) {
          const b = game.bullets[i];
          b.age = (b.age || 0) + dt;
          if (b.kind === 'void') {
            b.life -= dt;
            emitBulletTrail(b, dt);
            if (updateVoid(b, dt) || b.life <= 0) game.bullets.splice(i, 1);
            continue;
          }
          if (b.kind === 'plasma') steerPlasma(b, dt);
          if (b.kind === 'plasma' || b.kind === 'star') {
            (b.hist ||= []).push([b.x + b.w / 2, b.y + b.h / 2]);
            if (b.hist.length > 10) b.hist.shift();
          }
          if (b.g) b.vy += b.g * dt;
          b.x += b.vx * dt;
          if (b.vy) b.y += b.vy * dt;
          b.life -= dt;
          emitBulletTrail(b, dt);
          let remove = b.life <= 0 || b.x < 0 || b.x > game.worldWidth;
          let struck = false;
          let surfaceHit = false;
          if (b.kind === 'enemy' && b.eld && !MOBS_CLASSIC && ELDRITCH.bullet && ELDRITCH.bullet(b, dt)) remove = true;
          if (b.kind === 'enemy' && !b.wave && (b.y + b.h >= FLOOR || b.y <= SHOT_TOP)) remove = true;
          if (b.kind === 'acid' && b.y + b.h >= FLOOR) {
            remove = true;
            spawnPuddle(b.x + b.w / 2);
          }
          if (b.range && b.kind !== 'red' && b.kind !== 'heat') {
            b.travel = (b.travel || 0) + Math.hypot(b.vx, b.vy) * dt;
            if (b.travel >= b.range) remove = true;
          }
          if ((b.kind === 'acid' || b.kind === 'plasma' || b.kind === 'spark') && (b.y <= SHOT_TOP || (b.kind === 'spark' && b.y + b.h >= FLOOR))) remove = true;
          if (b.kind === 'plasma' && b.y + b.h >= FLOOR) remove = true;
          if (b.kind === 'star' && (b.y + b.h >= FLOOR || b.y <= SHOT_TOP)) {
            if (b.bounces > 0) {
              b.bounces--;
              b.vy = -b.vy;
              b.dirY = -b.dirY;
              b.y = b.y <= SHOT_TOP ? SHOT_TOP + 1 : FLOOR - b.h - 1;
              impactFx(b.x + b.w / 2, b.y + b.h / 2, RAINBOW[b.hue % 6], .5);
              Sound.sfx('starBounce');
            } else remove = true;
          }
          if (!remove && game.floor) {
            for (const room of game.floor.rooms) {
              const gt = room.gate;
              if (gt.open || b.x + b.w <= gt.x || b.x >= gt.x + gt.w || b.y + b.h <= 33) continue;
              if (b.kind === 'star' && b.bounces > 0) {
                b.bounces--;
                b.vx = -b.vx;
                b.dirX = -b.dirX;
                b.x = b.vx > 0 ? gt.x + gt.w + 1 : gt.x - b.w - 1;
                impactFx(b.x + b.w / 2, b.y + b.h / 2, RAINBOW[b.hue % 6], .5);
                Sound.sfx('starBounce');
                break;
              }
              remove = true;
              surfaceHit = b.kind === 'red' || b.kind === 'heat';
              break;
            }
          }
          if ((b.kind === 'red' || b.kind === 'heat') && (Math.hypot(b.x - b.startX, b.y - b.startY) >= b.range ||
              b.y <= SHOT_TOP || b.y + b.h >= FLOOR + 1)) {
            remove = true;
            surfaceHit = b.y <= SHOT_TOP || b.y + b.h >= FLOOR + 1 || (b.surface && b.life <= .06) ||
              (b.surface && Math.hypot(b.x - b.startX, b.y - b.startY) >= b.range - 2);
          }
          const circuit = game.circuit;
          if (!remove && circuit && b.kind !== 'enemy') {
            for (const node of circuit.nodes) {
              if (node.charged || !overlap(b, { x: node.x - 7, y: node.y - 9, w: 14, h: 18 })) continue;
              remove = true;
              if (b.kind === 'pulse') {
                node.charged = true;
                burst(node.x, node.y, PAL.pulse, 12, 58);
                if (circuit.nodes.every(socket => socket.charged)) {
                  circuit.timer = 12;
                  circuit.door.open = true;
                  game.shake = 2;
                  showToast('STITCH LIVE', 'Stand on or near the cable. Switch to blaster and fire to launch toward the beacon.');
                  beep(340, .38, 'triangle', .055, 830);
                } else {
                  showToast('SOCKET 01 LIVE', 'Fire through it to charge socket 02.');
                  beep(400, .16, 'triangle', .035, 680);
                }
                syncHud();
              } else if (circuit.hintCd <= 0) {
                showToast('PULSE REQUIRED', 'Press 2 or SWAP to equip the pulse weapon.');
                circuit.hintCd = 3;
              }
              break;
            }
          }
          if (!remove && circuit && !circuit.door.open && overlap(b, {
            x: circuit.door.x, y: 33, w: circuit.door.w, h: FLOOR - 33
          })) {
            remove = true;
            if (b.kind !== 'enemy' && circuit.hintCd <= 0) {
              showToast('DOOR NEEDS A CIRCUIT', 'Connect both sockets to power it.');
              circuit.hintCd = 3;
            }
          }
          if (!remove && game.floor) {
            for (const room of game.floor.rooms) {
              if (room.gate.open || !overlap(b, { x: room.gate.x, y: 33, w: room.gate.w, h: FLOOR - 33 })) continue;
              remove = true;
              if (b.kind !== 'enemy' && game.floor.hintCd <= 0) {
                showToast('BULKHEAD SEALED', 'Disable the hostiles in this compartment.', 'warning');
                game.floor.hintCd = 2.5;
              }
              break;
            }
          }
          if (!remove && !game.gate.open && overlap(b, gateBox)) {
            if (b.kind !== 'enemy') hitGate(b);
            remove = true;
          }
          if (!remove && b.kind === 'enemy' && !p.dash && overlap(b, p)) {
            hurt(b.vx > 0 ? 1 : -1);
            remove = true;
            struck = true;
            impactFx(b.x + b.w / 2, b.y + b.h / 2, '#ffb45a', .9);
            for (let s = 0; s < 4; s++) emitSmoke(b.x + b.w / 2, b.y + b.h / 2, 1.1);
          }
          if (!remove && b.kind !== 'enemy') {
            for (const e of game.enemies) {
              if (!e.alive || !overlap(b, enemyBox(e))) continue;
              if ((b.kind === 'heat' || b.kind === 'red' || b.kind === 'plasma') && b.hit?.has(e)) continue;
              // Spark: at most four of the six sparks count against one target.
              if (b.kind === 'spark') {
                e.sparkHits = e.sparkHits || {};
                const key = b.salvo || 0;
                e.sparkHits[key] = (e.sparkHits[key] || 0) + 1;
                if (e.sparkHits[key] > 4) { remove = true; break; }
              }
              const amount = b.damage ?? (b.kind === 'pulse' ? 2 : 1);
              const HIT_FX = { heat: { color: '#ffb23c', flash: '#ffe08a', size: b.pierce ? 1.25 : .8 }, acid: { color: '#5fe36b', flash: '#c8ffc0', size: .5 },
                plasma: { color: '#b07cff', flash: '#e2ccff', size: 1 }, star: { color: RAINBOW[(b.hue || 0) % 6], flash: '#ffffff', size: .7 }, spark: { color: '#ffe95a', flash: '#fff7b0', size: .45, sparks: 3 } };
              damageEnemy(e, amount, b.x + b.w / 2, b.y + b.h / 2, { ...(HIT_FX[b.kind] || {}), gun: b.kind });
              struck = true;
              if (b.kind === 'heat' && b.knock && e.alive) knockBack(e, Math.sign(b.vx) || game.player.face);
              if (b.kind === 'heat' && b.pierce) {
                (b.hit ||= new Set()).add(e);
                continue;
              }
              // Laser bolts at tier 2+ pass through one body; plasma at tier 3 splits into two orbs.
              if (b.kind === 'red' && (b.tier || 0) >= 2 && !b.pierced) {
                b.pierced = true;
                (b.hit ||= new Set()).add(e);
                continue;
              }
              if (b.kind === 'plasma' && (b.tier || 0) >= 3 && !b.split) {
                for (const side of [-1, 1]) game.bullets.push({ ...b, split: true, hit: new Set([e]), hist: [], x: b.x, y: b.y,
                  vx: -b.vy * side * .8, vy: b.vx * side * .8, damage: b.damage * .5, life: 1, age: 0, range: b.range });
              }
              remove = true;
              break;
            }
          }
          if (remove) {
            const bx = b.x + b.w / 2;
            const by = b.y + b.h / 2;
            if (b.kind === 'acid' && (struck || b.y + b.h >= FLOOR)) Sound.sfx('acidSplat', b.tier || 0);
            if (b.kind === 'heat' && (!struck || b.pierce)) {
              impactFx(bx, clamp(by, SHOT_TOP + 2, FLOOR - 1), '#ffb23c', b.pierce ? 1.1 : .6);
              for (let k = 0; k < (b.pierce ? 4 : 2); k++) emitSmoke(bx, clamp(by, SHOT_TOP + 2, FLOOR - 2), 1);
            } else if (b.kind === 'red' && !struck && surfaceHit) {
              impactFx(bx, clamp(by, SHOT_TOP + 2, FLOOR - 1), '#ffd9c7', .85);
              emitSmoke(bx, clamp(by, SHOT_TOP + 2, FLOOR - 2), .8);
            } else if (b.kind === 'red' && !struck) impactFx(bx, by, PAL.danger, .45);
            else if (b.kind === 'enemy' && b.tar && !struck) {
              burst(bx, Math.min(by, FLOOR - 1), '#1d1830', 6, 50);
              burst(bx, Math.min(by, FLOOR - 1), PAL.alien, 3, 40);
            } else if (b.kind === 'enemy' && !struck) {
              impactFx(bx, by, b.small ? '#ffd27a' : '#ffb45a', b.small ? .4 : .6);
              for (let s = 0; s < (b.small ? 1 : 3); s++) emitSmoke(bx, by, 1);
            } else if (b.kind === 'acid' && !struck) {
              impactFx(bx, clamp(by, SHOT_TOP + 2, FLOOR - 1), '#5fe36b', .55);
              for (let s = 0; s < 4; s++) game.particles.push({ type: 'drip', x: bx, y: by, vx: (Math.random() - .5) * 90, vy: -25 - Math.random() * 55, life: .35, maxLife: .35, color: s % 2 ? '#9cff8a' : '#2a8a3a', size: 2 });
            } else if (b.kind === 'plasma' && !struck) impactFx(bx, clamp(by, SHOT_TOP + 2, FLOOR - 1), '#b07cff', .8);
            else if (b.kind === 'star' && !struck) impactFx(bx, clamp(by, SHOT_TOP + 2, FLOOR - 1), '#ffffff', .6);
            game.bullets.splice(i, 1);
          }
        }
      }

      function update(dt, pad) {
        const p = game.player;
        game.elapsed += dt;
        updateHeadPopups(dt);
        if (touchAim.pointer !== null) {
          const k = Math.min(1, dt * 40);
          touchAim.x += (touchAim.rx - touchAim.x) * k;
          touchAim.y += (touchAim.ry - touchAim.y) * k;
        }
        game.shake = Math.max(0, game.shake - dt * 13);
        game.gate.hintCd = Math.max(0, game.gate.hintCd - dt);
        if (game.circuit) game.circuit.hintCd = Math.max(0, game.circuit.hintCd - dt);
        if (game.floor) {
          game.floor.hintCd = Math.max(0, game.floor.hintCd - dt);
          game.floor.attackCooldown = Math.max(0, game.floor.attackCooldown - dt);
          game.floor.alertCd = Math.max(0, (game.floor.alertCd || 0) - dt);
          const oldCooldown = Math.ceil(p.skillCd);
          p.skillCd = Math.max(0, p.skillCd - dt);
          if (Math.ceil(p.skillCd) !== oldCooldown) syncHud();
          const sweep = p.skillCd / SNAP_CD;
          if (Math.abs(sweep - snapSweep) > .008 || (sweep === 0 && snapSweep !== 0)) {
            snapSweep = sweep;
            ui.swap.style.setProperty('--cd', sweep.toFixed(3));
          }
          if (game.floor.skillFx) {
            game.floor.skillFx.life -= dt;
            if (game.floor.skillFx.life <= 0) game.floor.skillFx = null;
          }
          if (game.floor.dashPop) {
            game.floor.dashPop.life -= dt;
            if (game.floor.dashPop.life <= 0) game.floor.dashPop = null;
          }
        }
        p.fireCd = Math.max(0, p.fireCd - dt);
        if (game.floor && p.hp <= 2 && mode === 'playing') {
          p.lowHpT = (p.lowHpT || 0) - dt;
          if (p.lowHpT <= 0) { p.lowHpT = 1.3; Sound.sfx('heartbeat'); }
        }
        if (game.floor && p.overheated) {
          const previousHeat = Math.ceil(p.heat);
          p.heat = Math.max(0, p.heat - dt * HEAT_DECAY);
          p.overheatTime = p.heat / HEAT_DECAY;
          if (p.heat === 0) {
            p.overheated = false;
            syncHud();
          } else if (Math.ceil(p.heat) !== previousHeat) syncHud();
        }
        p.muzzle = Math.max(0, p.muzzle - dt);
        p.invuln = Math.max(0, p.invuln - dt);
        p.landing = Math.max(0, p.landing - dt * 5);
        p.turn = Math.max(0, p.turn - dt * 6);
        p.recoil = Math.max(0, p.recoil - dt * 8);

        const held = action => [...touchPointers.values()].includes(action);
        const auto = scriptedInput(p);
        const left = auto ? auto.left : keys.has('KeyA') || keys.has('ArrowLeft') || dpadHeld.left || pad.left;
        const right = auto ? auto.right : keys.has('KeyD') || keys.has('ArrowRight') || dpadHeld.right || pad.right;
        const jump = auto ? false : keys.has('Space') || keys.has('KeyW') || keys.has('ArrowUp') || dpadHeld.jump || pad.jump;
        const down = auto ? false : keys.has('KeyS') || keys.has('ArrowDown') || dpadHeld.down || pad.down;
        const fire = auto ? false : keys.has('KeyJ') || keys.has('KeyX') || keys.has('KeyZ') || mouseFire || held('fire') || pad.fire;
        p.fireHeld = fire;
        if (game.floor && !p.overheated && !fire && p.fireCd === 0 && p.heat > 0) {
          const previousHeat = Math.ceil(p.heat);
          p.heat = Math.max(0, p.heat - dt * HEAT_DECAY);
          if (Math.ceil(p.heat) !== previousHeat) syncHud();
        }
        updateHeatMeter(dt);
        const move = Number(right) - Number(left);
        p.aim += (Number(fire) - p.aim) * Math.min(1, dt * 14);

        p.launchTime = Math.max(0, p.launchTime - dt);
        const acceleration = p.launchTime > 0 ? 220 : 1500;
        p.vx += clamp(move * PLAYER_SPEED - p.vx, -acceleration * dt, acceleration * dt);
        const aimLock = fire ? explicitAim() : null;
        if (aimLock) {
          const previousFace = p.face;
          trackAim(p, aimLock);
          if (p.launchTime === 0 && p.face !== previousFace) p.turn = 1;
        }
        if (move && p.launchTime === 0 && p.face !== move && !aimLock) {
          p.turn = 1;
          // Turn skid: planting to reverse at speed kicks a small dust scuff and a soft shoe scrape.
          if (p.grounded && Math.abs(p.vx) > 70) {
            burst(p.x + p.w / 2 - move * 4, p.y + p.h - 1, '#8293a1', 3, 26);
            if (mode === 'playing') Sound.sfx('skid');
          }
        }
        if (move && p.launchTime === 0 && !aimLock) p.face = move;
        if (fire && !aimLock) {
          p.aimX = p.face;
          p.aimY = 0;
        }
        const prevX = p.x;
        if (p.dash) {
          const dsh = p.dash;
          dsh.t = Math.min(dsh.dur, dsh.t + dt);
          const k = 1 - Math.pow(1 - dsh.t / dsh.dur, 2.6);
          p.x = dsh.x0 + (dsh.tx - dsh.x0) * k;
          p.y = dsh.y0 + (dsh.ty - dsh.y0) * k;
          p.vx = dsh.ux * 360 * (1 - k) + dsh.ux * 110 * k;
          p.vy = 0;
          // Record an afterimage trail (oldest first) for the dash ghosts.
          dsh.trail.push({ x: p.x, y: p.y, face: p.face });
          if (dsh.trail.length > 6) dsh.trail.shift();
          if (dsh.t >= dsh.dur) {
            p.dash = null;
            p.vy = dsh.uy * 60;
            // Recovery: a crisp landing pop — ring + dust, a short shake and a weighted thud.
            const lx = p.x + p.w / 2, ly = p.y + 14;
            if (game.floor) game.floor.dashPop = { x: lx, y: ly, life: .18, max: .18 };
            burst(lx, ly, PAL.pulse, 12, 90);
            burst(lx, p.y + p.h, PAL.suitShade, 6, 50);
            game.shake = Math.max(game.shake, 2);
            Sound.sfx('dashEnd');
          }
        } else p.x = clamp(p.x + p.vx * dt, 0, game.worldWidth - p.w);
        const barriers = game.floor ? game.floor.rooms.map(room => room.gate)
          : game.circuit ? [game.circuit.door, game.circuit.exitGate] : [game.gate];
        // Build 71 anti-softlock: a sealed ENTRY door can close while Aurel is still left of it (the 1.6s
        // seal fallback), locking him out of a room whose encounter has already begun. He may phase back
        // through a SEALED door initiated from the LEFT side only. Once he starts crossing, `phaseGate`
        // keeps him phasing until he is fully clear (a per-frame edge test would stall him mid-doorway).
        // Exit doors are never `sealed`, so this can't skip a fight; entering from the right stays blocked.
        if (p.phaseGate && (p.x >= p.phaseGate.x + p.phaseGate.w || p.x + p.w <= p.phaseGate.x)) p.phaseGate = null;
        for (const barrier of barriers) {
          if (!barrier.open && overlap(p, { x: barrier.x, y: 33, w: barrier.w, h: FLOOR - 33 })) {
            // Build 74: the walk-through failsafe is deliberate WALKING only — a dash never phases a closed
            // door, and neither does the post-dash momentum slide (launchTime > 0). Once the dash recovery
            // ends, a normal walk can still phase a sealed entry door (B71 anti-softlock).
            if (!p.dash && p.launchTime === 0 && barrier.sealed && (p.phaseGate === barrier || prevX + p.w <= barrier.x + 2)) { p.phaseGate = barrier; continue; }
            if (prevX + p.w <= barrier.x + 2) p.x = barrier.x - p.w;
            else if (prevX >= barrier.x + barrier.w - 2) p.x = barrier.x + barrier.w;
            else p.x = prevX;
            p.vx = 0;
            break;
          }
        }

        const wasGrounded = p.grounded;
        p.coyote = p.grounded ? .1 : Math.max(0, p.coyote - dt);
        p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
        if (jump && !previousJump) p.jumpBuffer = .13;
        previousJump = jump;
        if (p.jumpBuffer > 0 && p.coyote > 0 && !p.dash) {
          p.vy = -258;
          p.hairVY += 28;
          p.capeVY += 22;
          p.grounded = false;
          p.coyote = 0;
          p.jumpBuffer = 0;
          burst(p.x + p.w / 2, p.y + p.h, PAL.suitShade, 5, 30);
          Sound.sfx('jump', game.elapsed - (p.lastJumpAt ?? -9) < 2);
          p.lastJumpAt = game.elapsed;
        }

        p.dropTime = Math.max(0, p.dropTime - dt);
        if (game.floor) syncSpinPrompt();
        if (down && p.grounded && p.launchTime === 0) {
          const feet = p.y + p.h;
          const ledge = game.platforms.find(s => Math.abs(feet - s.y) < 1.5 && p.x + p.w > s.x && p.x < s.x + s.w);
          if (ledge) {
            p.dropTime = .3;
            p.grounded = false;
            p.coyote = 0;
            p.y += 2;
            p.vy = Math.max(p.vy, 40);
          }
        }

        const oldFeet = p.y + p.h;
        if (!p.dash) {
          p.vy += 640 * dt;
          if (!jump && p.launchTime === 0 && p.vy < -95) p.vy += 380 * dt;
          p.y += p.vy * dt;
        }
        p.grounded = false;
        if (p.vy >= 0) {
          const landingSurfaces = game.circuit?.timer > 0
            ? [...game.surfaces, game.circuit.rail] : game.surfaces;
          for (const surface of landingSurfaces) {
            if (p.dropTime > 0 && game.platforms.includes(surface)) continue;
            if (oldFeet <= surface.y + 3 && p.y + p.h >= surface.y && p.x + p.w > surface.x && p.x < surface.x + surface.w) {
              p.y = surface.y - p.h;
              p.vy = 0;
              p.grounded = true;
              break;
            }
          }
        }
        if (p.grounded && !wasGrounded) {
          p.landing = 1;
          if (mode === 'playing') Sound.sfx('land');
          p.hairVY += 45;
          p.capeVY += 55;
          burst(p.x + p.w / 2, p.y + p.h, '#8293a1', 4, 22);
          // Landing ring: a flat dust shockwave at the boots so a touchdown reads as weighted impact.
          game.particles.push({ type: 'ring', x: p.x + p.w / 2, y: p.y + p.h, vx: 0, vy: 0, life: .2, maxLife: .2, color: '#9fb2c8', size: 11 });
        }
        const oldStep = Math.floor(p.animPhase / Math.PI);
        p.animPhase += dt * (3.8 + Math.abs(p.vx) * .13);
        p.animMove += (Math.min(1, Math.abs(p.vx) / 110) - p.animMove) * Math.min(1, dt * 10);
        updateRangerMotion(p, dt);
        if (p.grounded && p.animMove > .6 && Math.floor(p.animPhase / Math.PI) !== oldStep) {
          burst(p.x + p.w / 2, p.y + p.h - 1, '#8293a1', 2, 15);
          // Every other footfall, so the fast run cycle reads as about three steps a second.
          p.stepCount = (p.stepCount || 0) + 1;
          if (p.stepCount % 2 === 0 && game.floor && mode === 'playing') Sound.sfx('step', (p.stepCount / 2) % 2);
        }
        const centerX = p.x + p.w / 2;
        if (p.grounded && p.y + p.h >= FLOOR - 1 && game.ground.some(s => centerX > s.x + 27 && centerX < s.x + s.w - 27)) {
          p.safeX = p.x;
          p.safeY = p.y;
        }
        if (p.y > BASE_H + 24) pitFall();
        updateWeapon(dt, fire);

        updateEnemies(dt);
        updateBullets(dt);
        if (mode !== 'playing') return;

        for (let i = game.particles.length - 1; i >= 0; i--) {
          const particle = game.particles[i];
          particle.x += particle.vx * dt;
          particle.y += particle.vy * dt;
          if (particle.type === 'smoke') {
            particle.vx *= 1 - Math.min(1, dt * 2.4);
            particle.vy = particle.vy * (1 - Math.min(1, dt * 1.6)) - 10 * dt;
          } else if (particle.type === 'mote') particle.vy -= 20 * dt;
          else if (particle.type === 'chunk') {
            particle.vy += 420 * dt;
            const ground = surfaceBelow(particle.x, particle.y + 1).y;
            if (particle.vy > 0 && particle.y >= ground - 1) {
              particle.y = ground - 1;
              particle.vy = -particle.vy * .4;
              particle.vx *= .6;
              if (particle.ooze && Math.abs(particle.vy) < 50) {
                game.particles.push({ type: 'ooze', x: particle.x, y: ground - 1, vx: 0, vy: 0, life: 1.8, maxLife: 1.8, color: particle.color, size: particle.size + 2 });
                particle.life = 0;
              }
            }
          } else if (particle.type === 'part') {
            particle.vy += 460 * dt;
            particle.rot += particle.rv * dt;
            const ground = surfaceBelow(particle.x, particle.y + particle.h / 2).y;
            if (particle.vy > 0 && particle.y + particle.h / 2 >= ground) {
              particle.y = ground - particle.h / 2;
              particle.vy = -particle.vy * .35;
              particle.vx *= .55;
              particle.rv *= .4;
              if (Math.abs(particle.vy) < 30) { particle.vy = 0; particle.rv = 0; particle.rot = Math.round(particle.rot / (Math.PI / 2)) * (Math.PI / 2); }
              else burst(particle.x, ground - 1, '#8293a1', 2, 20);
            }
          } else if (particle.type === 'drip') particle.vy += 60 * dt;
          else if (!particle.type) particle.vy += 105 * dt;
          particle.life -= dt;
          if (particle.life <= 0) game.particles.splice(i, 1);
        }

        if (game.floor) {
          for (let i = game.floor.drops.length - 1; i >= 0; i--) {
            const drop = game.floor.drops[i];
            drop.life -= dt;
            if (drop.life <= 0) { game.floor.drops.splice(i, 1); continue; }
            if (!overlap(p, drop.kind === 'coin' ? { x: drop.x - 5, y: drop.y - 5, w: 10, h: 10 } : { x: drop.x - 6, y: drop.y - 7, w: 12, h: 14 })) continue;
            if (drop.kind === 'coin' && !drop.settled && drop.bounces === 0) continue;
            // An HP cell waits on the floor while health is full.
            if (drop.kind === 'hp' && p.hp >= p.maxHp) continue;
            game.floor.drops.splice(i, 1);
            if (drop.kind === 'hp') {
              p.hp = Math.min(p.maxHp, p.hp + 2);
              burst(drop.x, drop.y, PAL.life, 13, 58);
              // Heal glint: a soft green ring plus rising sparkles so a repair reads as a bright mending.
              game.particles.push({ type: 'ring', x: p.x + p.w / 2, y: p.y + 12, vx: 0, vy: 0, life: .3, maxLife: .3, color: '#9dffc0', size: 16 });
              for (let i = 0; i < 6; i++) game.particles.push({ type: 'twinkle', x: p.x + p.w / 2 + (Math.random() - .5) * 14, y: p.y + 18 - Math.random() * 10, vx: (Math.random() - .5) * 16, vy: -28 - Math.random() * 22, life: .45, maxLife: .45, color: i % 2 ? '#e6fff0' : '#9dffc0', size: 1 });
              if (mode === 'playing') Sound.sfx('heal');
              popHead('+2 HP', '#7dff9a');
            } else if (drop.kind === 'mini') {
              // Build 65: the token summons a flyby case. Bronze is common, silver rarer (?silverchance).
              const roll = game.lootRand || Math.random;
              const tier = REWARD_MODE === 'slot' ? 'bronze' : roll() < CASE_SILVER_CHANCE ? 'silver' : 'bronze';
              spawnReward(tier, drop.x);
              popHead(REWARD_MODE === 'slot' ? 'BRONZE SLOTS' : tier.toUpperCase(), REWARD_MODE === 'slot' ? '#d9a066' : casePalette(tier).light);
              burst(drop.x, drop.y, '#ffd36c', 14, 70);
            } else if (drop.kind === 'coin') {
              run.credits += drop.value || 1;
              burst(drop.x, drop.y, '#ffd36c', 8, 48);
              popHead(`+${drop.value || 1}`, '#ffd36c');
              ui.credits.classList.remove('gain');
              void ui.credits.offsetWidth;
              ui.credits.classList.add('gain');
            } else {
              p.power = Math.min(POWER_MAX, p.power + 1);
              burst(drop.x, drop.y, PAL.danger, 13, 58);
              popHead('+1 PWR', '#ff9a7a');
            }
            syncHud();
            Sound.sfx('pickup');
          }
          const f = game.floor;
          const lastRoom = FLOOR_ROOMS - 1;
          const currentRoom = clamp(Math.floor((p.x + p.w / 2) / ROOM_W), 0, lastRoom);
          if (currentRoom !== f.active) {
            const prev = f.active;
            f.active = currentRoom;
            lightRoom(currentRoom);
            // Walking forward into a new room through its separating gate: that large door seals behind
            // Aurel once he is 10% of the room width past it, and the room's encounter begins on seal.
            if (currentRoom > prev && currentRoom > 0) {
              f.entry = { room: currentRoom, gate: f.rooms[currentRoom - 1].gate, closed: false, t: 0 };
            }
            syncHud();
          }
          if (f.entry && !f.entry.closed) {
            f.entry.t += dt;
            const sealX = f.entry.gate.x + ROOM_W * .10;
            // Seal on the 10% mark, with a short fallback so lingering just past the door can't stall the room.
            if ((p.x + p.w / 2) >= sealX || f.entry.t > 1.6) {
              f.entry.closed = true;
              f.entry.gate.open = false;
              f.entry.gate.sealed = true;
              burst(f.entry.gate.x + 10, FLOOR - 22, PAL.pulse, 12, 50);
              Sound.sfx('airlock', .6);
              f.entry = null;
            }
          }
          updateRoomLights(dt);
          updateReward(dt);
          updatePuddles(dt);
          updateCoins(dt);
          updateCorpses(dt);
          updateBeams(dt);
          const room = f.rooms[f.active];
          if (!room.cleared && room.lit >= 1 && game.enemies.every(e => e.room !== f.active || !e.alive)) {
            room.cleared = true;
            burst(room.gate.x + 10, FLOOR - 40, PAL.warm, 12, 50);
            popHead('ROOM CLEAR', '#7ff0e0');
            if (f.active === 2) spawnReward('silver');
            else if (f.active === FLOOR_ROOMS - 1) spawnReward('gold');
            // Clearing the floor's last room always leaves an HP cell where the final robot fell.
            if (f.active === lastRoom && f.lastKill) dropCell(f.lastKill.x + 14, f.lastKill.y, 'hp');
            syncHud();
            Sound.sfx('door');
          }
          // A cleared room's door opens only when Aurel walks up to it.
          const door = room.gate;
          if (room.cleared && !door.open && !door.sealed && Math.abs(p.x + p.w / 2 - (door.x + door.w / 2)) < 60) {
            door.open = true;
            burst(door.x + 10, FLOOR - 22, PAL.pulse, 17, 60);
            for (let k = 0; k < 5; k++) emitSmoke(door.x + 4 + k * 3, FLOOR - 4, 1.2);
            Sound.sfx('airlock', .7);
            syncHud();
          }
          if (updateDoors(dt)) return;
        } else if (game.circuit) {
          const circuit = game.circuit;
          if (circuit.timer > 0) {
            circuit.timer = Math.max(0, circuit.timer - dt);
            if (circuit.timer === 0) {
              circuit.nodes.forEach(node => { node.charged = false; });
              if (!circuit.beacon.taken) showToast('STITCH FADED', 'Pulse both sockets again to rebuild the bridge.');
              syncHud();
            }
          }
          if (!circuit.beacon.taken && overlap(p, {
            x: circuit.beacon.x - 16, y: circuit.beacon.y - 11, w: 32, h: 22
          })) {
            circuit.beacon.taken = true;
            circuit.exitGate.open = true;
            burst(circuit.beacon.x, circuit.beacon.y, PAL.pulse, 22, 100);
            showToast('BEACON ONLINE', 'The test exit is unlocked.');
            beep(540, .3, 'triangle', .055, 980);
            syncHud();
          }
          if (!circuit.beacon.taken && circuit.timer === 0 && p.grounded &&
              p.y + p.h >= FLOOR - 1 && circuit.door.open && circuit.hintCd <= 0) {
            showToast('BEACON ABOVE', 'Restitch, then fire your blaster near the live cable.');
            circuit.hintCd = 6;
          }
          if (circuit.exitGate.open && p.x + p.w > 780 && p.y < FLOOR) {
            endGame(true);
            return;
          }
        } else {
          if (!game.upgrade.taken && overlap(p, { x: game.upgrade.x - 10, y: game.upgrade.y - 11, w: 20, h: 22 })) {
            game.upgrade.taken = true;
            p.weapon = 'pulse';
            burst(game.upgrade.x, game.upgrade.y, PAL.pulse, 30, 110);
            showToast('PULSE MODULE ACQUIRED', 'Weapon 02 ready. Return east and crack the relay seal.');
            beep(430, .4, 'triangle', .07, 980);
            syncHud();
          }
          for (const heal of game.heals) {
            if (!heal.taken && p.hp < p.maxHp && overlap(p, { x: heal.x - 6, y: heal.y - 7, w: 12, h: 14 })) {
              heal.taken = true;
              p.hp += 2;
              burst(heal.x, heal.y, PAL.warm, 12, 53);
              game.particles.push({ type: 'ring', x: p.x + p.w / 2, y: p.y + 12, vx: 0, vy: 0, life: .3, maxLife: .3, color: '#9dffc0', size: 16 });
              showToast('SUIT PATCHED', 'Recovered two health cells.');
              Sound.sfx('heal');
              syncHud();
            }
          }
          if (!game.gate.seen && p.x + p.w > game.gate.x - 135) {
            game.gate.seen = true;
            if (!game.upgrade.taken) showToast('PULSE-LOCKED RELAY', 'Look for the module in the west hangar.');
            syncHud();
          }
          if (game.gate.open && p.x + p.w > 2357 && p.y < FLOOR) {
            endGame(true);
            return;
          }
        }

        const room = clamp(Math.floor(centerX / ROOM_W), 0, FLOOR_ROOMS - 1);
        if (room !== game.lastRoom) {
          game.lastRoom = room;
          syncHud();
          if (!game.floor) {
            ui.roomTag.textContent = game.circuit ? 'STITCH LAB' : `SECTOR 0${room + 1}  ${ROOMS[room]}`;
            ui.roomTag.classList.add('visible');
            clearTimeout(roomTimeout);
            roomTimeout = setTimeout(() => ui.roomTag.classList.remove('visible'), 1900);
          }
        }
        const framing = game.circuit ? .2 : p.face > 0 ? .43 : .57;
        const targetCamera = clamp(p.x + p.w / 2 - scene.width * framing, 0, Math.max(0, game.worldWidth - scene.width));
        camera += (targetCamera - camera) * Math.min(1, dt * 5.5);
      }
