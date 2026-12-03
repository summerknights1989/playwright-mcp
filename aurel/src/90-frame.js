      function rangerParts(p, weaponColor) {
        const parts = [];
        const R = (x, y, w, h, c, bare = false) => parts.push([0, Math.round(x), Math.round(y), w, h, c, bare]);
        const L = (x0, y0, x1, y1, w, c) => parts.push([1, Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), w, c]);
        const t = visualTime;
        const run = p.grounded ? p.animMove : 0;
        const phase = p.animPhase;
        const stride = Math.sin(phase) * run;
        const launch = p.launchTime > 0;
        const air = !p.grounded;
        const hurtT = Math.max(0, p.invuln - .85);
        const breath = p.grounded && run < .2 && Math.sin(t * 2.4) > .3 ? 1 : 0;
        const bob = p.grounded ? Math.round((1 - Math.abs(Math.cos(phase))) * run * 1.6) : 0;
        // Forward lean while running: hips trail, torso leads them, the head leads the torso.
        const hipShift = Math.round(run * .6);
        const ux = Math.round(run * 2.2 + (launch ? 2 : 0) - p.turn * 1.5 - p.recoil - (hurtT > 0 ? 2 : 0));
        const uy = Math.round(p.landing * 2) + bob - breath;
        const aimOn = p.aim > .18 || p.muzzle > 0;
        const aimLocalX = aimOn ? clamp(p.aimX * p.face, -1, 1) : 0;
        const aimY = aimOn ? clamp(p.aimY, -1, 1) : 0;
        const hx = ux + Math.round(run * 1.6) + (hurtT > 0 ? -1 : 0) + Math.round(aimLocalX * 1.25);
        const hy = uy + (run > .5 ? 1 : 0) + Math.round(aimY * 1.6);

        // Cape: hangs from the back shoulder and shears with its spring.
        const cockpit = p.pose === 'cockpit';
        const capeLen = cockpit ? -1 : RANGER.capeLen;
        const stream = Math.min(.6, Math.abs(p.capeX) / 14);
        for (let i = 0; i <= capeLen; i++) {
          const k = i / capeLen;
          const cx = 4 + ux + p.capeX * k * k - k * 1.5;
          const cy = 8 + uy + i * (1 - stream) + p.capeY * k * k;
          const w = 2 + Math.round(k * 2);
          R(cx - w + 1, cy, w, 2, i < 3 ? RANGER.capeLight : i > capeLen - 2 ? RANGER.capeShade : RANGER.cape);
          if (i > 2) R(cx - w + 1, cy, 1, 2, RANGER.lining);
        }
        if (!cockpit) R(4 + ux + p.capeX - 1.5 - 3, 9 + uy + capeLen * (1 - stream) + p.capeY, 4, 1, RANGER.gold);

        // Long hair flowing behind the shoulders (the original three strands).
        for (const [bx, by, rx, ry, wt] of [[5, 1, -2, 5, 1], [5, 3, -2, 8, .85], [6, 5, -1, 9, .7]]) {
          const tx = bx + rx + p.hairX * wt;
          const ty = by + ry + p.hairY * wt;
          L(bx + hx, by + hy, tx + hx, ty + hy, 2, RANGER.hair);
          L(bx + hx, by + hy + 1, tx + hx, ty + hy + 1, 1, RANGER.hairShade);
        }
        R(4 + hx + p.hairX * .4, 5 + hy + p.hairY * .4, 1, 1, RANGER.hairLight);

        // Back arm.
        if (cockpit) {
          L(4 + ux, 10 + uy, 6 + ux, 15 + uy, 2, RANGER.suitShade);
        } else if (air && !launch) {
          L(4 + ux, 10 + uy, 2 + ux, 6 + uy, 2, RANGER.suitShade);
          R(1 + ux, 5 + uy, 2, 2, RANGER.armorShade);
        } else {
          const swing = Math.round(-stride * 2.6);
          L(4 + ux, 10 + uy, 3 + ux + swing, 15 + uy, 2, RANGER.suitShade);
          R(2 + ux + swing, 16 + uy, 2, 2, RANGER.armorShade);
        }

        // Legs: stride from the run phase, tuck on the way up, reach on the way down.
        const hipY = 16 + Math.min(uy, 1);
        let back = [5, 25];
        let front = [10, 25];
        if (launch) {
          back = [2, 23];
          front = [7, 24];
        } else if (air) {
          back = p.vy < -40 ? [5, 22] : [4, 24];
          front = p.vy < -40 ? [11, 21] : [10, 25];
        } else if (run > .12) {
          const lift = 3.2 * run;
          front = [9 + stride * 4, 25 - Math.max(0, Math.cos(phase)) * lift];
          back = [6 - stride * 4, 25 - Math.max(0, -Math.cos(phase)) * lift];
        }
        const leg = (hipX, foot, near) => {
          const fx = Math.round(foot[0]);
          const fy = Math.round(foot[1]);
          const kx = Math.round((hipX + fx) / 2 + 1.5);
          const ky = Math.round((hipY + fy) / 2);
          L(hipX, hipY, kx, ky, 3, near ? RANGER.suit : RANGER.suitShade);
          L(kx, ky, fx, fy - 3, 3, near ? RANGER.armor : RANGER.armorShade);
          R(fx - 1, fy - 2, 5, 2, near ? RANGER.boot : RANGER.bootShade);
          R(fx - 1, fy - 2, 5, 1, near ? RANGER.gold : RANGER.goldShade);
          R(fx - 1, fy, 6, 1, near ? RANGER.bootShade : '#6e7590');
          if (near) R(kx + 1, ky + 1, 1, 1, RANGER.glow);
        };
        if (!cockpit) leg(6 + hipShift, back, false);

        // Torso: white chest plate, gold chevron with a teal gem, broad shoulders.
        const tx = 5 + ux;
        const ty = 8 + uy;
        R(tx, ty, 6, 8, RANGER.suit);
        R(tx + 1, ty + 1, 5, 4, RANGER.armor);
        R(tx + 1, ty + 4, 5, 1, RANGER.armorShade);
        R(tx, ty + 1, 1, 3, RANGER.suitShade);
        for (const [dx, dy] of [[1, 1], [2, 2], [3, 3], [4, 2], [5, 1]]) R(tx + dx, ty + dy, 1, 1, RANGER.gold);
        R(tx + 3, ty + 1, 1, 1, RANGER.glow);
        R(tx + 2, ty + 5, 1, 2, RANGER.suitShade);
        R(tx + 1, ty - 1, 1, 1, RANGER.armor);
        R(tx + 5, ty - 1, 1, 1, RANGER.gold);
        R(tx, ty + 7, 6, 1, RANGER.gold);
        R(tx + 4, ty + 7, 1, 1, RANGER.glow);
        R(tx - 2, ty, 3, 3, RANGER.armorShade);
        R(tx - 1, ty, 1, 1, RANGER.gold);
        if (!cockpit) leg(9 + hipShift, front, true);
        R(tx + 5, ty, 4, 3, RANGER.armor);
        R(tx + 5, ty, 4, 1, RANGER.gold);
        R(tx + 6, ty + 2, 3, 1, RANGER.armorShade);

        // Head: strong jaw, straight nose, swept blond crown with a lock over the brow.
        R(6 + hx, hy, 6, 6, RANGER.skin);
        R(7 + hx, 6 + hy, 5, 1, RANGER.skin);
        R(12 + hx, 2 + hy, 1, 2, RANGER.skin);
        R(7 + hx, 6 + hy, 2, 1, RANGER.skinShade);
        R(6 + hx, 4 + hy, 1, 2, RANGER.skinShade);
        R(7 + hx, 4 + hy, 1, 1, RANGER.skinShade);
        R(11 + hx, 5 + hy, 1, 1, RANGER.skinShade);
        R(7 + hx, 7 + hy, 4, 1, RANGER.skinShade);
        const eyeX = aimOn ? Math.round(aimLocalX * .65) : 0;
        const eyeY = aimOn ? Math.round(aimY * .65) : 0;
        const blink = t % 3.6 < .12 || hurtT > 0;
        R(10 + hx + eyeX, 3 + hy + eyeY, 1, 1, blink ? RANGER.skinShade : RANGER.eye);
        R(10 + hx + eyeX, 2 + hy + eyeY, 2, 1, RANGER.hairShade);
        R(6 + hx, hy - 2, 5, 1, RANGER.hair);
        R(5 + hx, hy - 1, 7, 1, RANGER.hair);
        R(4 + hx, hy - 1, 1, 2, RANGER.hair);
        R(8 + hx, hy, 3, 1, RANGER.hair);
        R(4 + hx, hy, 3, 6, RANGER.hair);
        R(6 + hx, 1 + hy, 1, 1, RANGER.hair);
        const lockX = Math.round(p.hairX * .15);
        const lockY = Math.round(p.hairY * .2);
        R(11 + hx, hy - 1, 1, 1, RANGER.hair);
        R(12 + hx + lockX, hy - 1 + lockY, 1, 1, RANGER.hairLight);
        R(12 + hx + lockX, hy + lockY, 1, 1, RANGER.hair);
        R(11 + hx, 1 + hy, 1, 1, RANGER.hair);
        R(7 + hx, hy - 2, 2, 1, RANGER.hairLight);
        R(9 + hx, hy - 1, 1, 1, RANGER.hairLight);
        R(6 + hx, hy - 1, 1, 1, RANGER.hairLight);
        R(5 + hx, 1 + hy, 1, 1, RANGER.hairLight);
        R(4 + hx, 3 + hy, 1, 3, RANGER.hairShade);
        R(5 + hx, 4 + hy, 1, 1, RANGER.hairShade);

        // Front arm and the laser pistol: aims anywhere, otherwise held low and ready.
        const sx = 11 + ux;
        const sy = 11 + uy;
        if (cockpit) {
          L(sx, sy, 15 + ux, 14 + uy, 2, RANGER.suit);
          R(14 + ux, 13 + uy, 3, 3, RANGER.armor);
          R(14 + ux, 13 + uy, 3, 1, RANGER.gold);
          return parts;
        }
        if (aimOn) {
          const ax = Math.abs(p.aimX);
          const ay = p.aimY;
          const handX = sx + ax * 4;
          const handY = sy + ay * 4;
          const tipX = handX + ax * 6;
          const tipY = handY + ay * 6;
          L(sx, sy, handX, handY, 2, RANGER.suit);
          L(handX, handY, tipX, tipY, 2, RANGER.gun);
          R(handX - 1, handY - 1, 3, 3, RANGER.armor);
          R(handX - 1, handY - 1, 3, 1, RANGER.gold);
          R(tipX, tipY, 2, 2, weaponColor, true);
          if (p.muzzle > 0) {
            const flicker = Math.floor(t * 42) % 2;
            const fx = tipX + ax * 3;
            const fy = tipY + ay * 3;
            R(fx - 2, fy - 2 - flicker, 4 + flicker, 4 + flicker, weaponColor, true);
            R(fx + ax * 3, fy + ay * 3, 2, 2, PAL.cream, true);
          }
        } else {
          L(sx, sy, 12 + ux, 14 + uy, 2, RANGER.suit);
          R(12 + ux, 14 + uy, 2, 2, RANGER.armor);
          R(13 + ux, 15 + uy, 4, 2, RANGER.gun);
          R(13 + ux, 17 + uy, 1, 1, RANGER.gun);
          R(16 + ux, 15 + uy, 1, 1, weaponColor, true);
        }
        return parts;
      }

      // Build 64 AUREL: the sharpened default hero. Same 16x26 hitbox and blonde + cobalt-cape identity
      // as the classic Ranger, but sculpted pauldrons, a teal visor sensor, a pulsing chest core, a gold
      // belt, boot thruster vents and extra highlight tiers so she reads crisply at integer zoom.
      function aurelParts(p, weaponColor) {
        const parts = [];
        const A = AUREL;
        const R = (x, y, w, h, c, bare = false) => parts.push([0, Math.round(x), Math.round(y), w, h, c, bare]);
        const L = (x0, y0, x1, y1, w, c) => parts.push([1, Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), w, c]);
        const t = visualTime;
        const run = p.grounded ? p.animMove : 0;
        const phase = p.animPhase;
        const stride = Math.sin(phase) * run;
        const launch = p.launchTime > 0;
        const air = !p.grounded;
        const hurtT = Math.max(0, p.invuln - .85);
        const breath = p.grounded && run < .2 && Math.sin(t * 2.4) > .3 ? 1 : 0;
        const bob = p.grounded ? Math.round((1 - Math.abs(Math.cos(phase))) * run * 1.6) : 0;
        const hipShift = Math.round(run * .6);
        // Turn skid leans the torso back against the momentum; recoil and hurt kick it the other way.
        const skid = p.turn > 0 && p.grounded && run > .3 ? p.turn : 0;
        const ux = Math.round(run * 2.2 + (launch ? 2 : 0) - p.turn * 1.5 - skid * 1.2 - p.recoil - (hurtT > 0 ? 2 : 0));
        const uy = Math.round(p.landing * 2) + bob - breath;
        const aimOn = p.aim > .18 || p.muzzle > 0;
        const aimLocalX = aimOn ? clamp(p.aimX * p.face, -1, 1) : 0;
        const aimY = aimOn ? clamp(p.aimY, -1, 1) : 0;
        const hx = ux + Math.round(run * 1.6) + (hurtT > 0 ? -1 : 0) + Math.round(aimLocalX * 1.25);
        const hy = uy + (run > .5 ? 1 : 0) + Math.round(aimY * 1.6);
        const core = .6 + Math.max(0, Math.sin(t * 3.2)) * .4; // chest-core pulse

        // Cape: hangs from the back shoulder, shears with its spring, gold-trmed hem.
        const cockpit = p.pose === 'cockpit';
        const capeLen = cockpit ? -1 : A.capeLen;
        const stream = Math.min(.6, Math.abs(p.capeX) / 14);
        for (let i = 0; i <= capeLen; i++) {
          const k = i / capeLen;
          const cx = 4 + ux + p.capeX * k * k - k * 1.5;
          const cy = 8 + uy + i * (1 - stream) + p.capeY * k * k;
          const w = 2 + Math.round(k * 2);
          R(cx - w + 1, cy, w, 2, i < 3 ? A.capeLight : i > capeLen - 2 ? A.capeShade : A.cape);
          if (i > 2) R(cx - w + 1, cy, 1, 2, A.lining);
          if (i === capeLen) R(cx - w + 1, cy + 1, w, 1, A.goldShade); // gold hem
        }
        if (!cockpit) R(4 + ux + p.capeX - 1.5 - 3, 9 + uy + capeLen * (1 - stream) + p.capeY, 4, 1, A.gold);

        // Long hair flowing behind the shoulders, with a bright highlight strand.
        for (const [bx, by, rx, ry, wt] of [[5, 1, -2, 5, 1], [5, 3, -2, 8, .85], [6, 5, -1, 9, .7]]) {
          const tx = bx + rx + p.hairX * wt;
          const ty = by + ry + p.hairY * wt;
          L(bx + hx, by + hy, tx + hx, ty + hy, 2, A.hair);
          L(bx + hx, by + hy + 1, tx + hx, ty + hy + 1, 1, A.hairShade);
        }
        R(4 + hx + p.hairX * .4, 5 + hy + p.hairY * .4, 1, 1, A.hairLight);
        R(5 + hx + p.hairX * .6, 7 + hy + p.hairY * .6, 1, 1, A.hairLight);

        // Back arm.
        if (cockpit) {
          L(4 + ux, 10 + uy, 6 + ux, 15 + uy, 2, A.suitShade);
        } else if (air && !launch) {
          L(4 + ux, 10 + uy, 2 + ux, 6 + uy, 2, A.suitShade);
          R(1 + ux, 5 + uy, 2, 2, A.armorShade);
        } else {
          const swing = Math.round(-stride * 2.6);
          L(4 + ux, 10 + uy, 3 + ux + swing, 15 + uy, 2, A.suitShade);
          R(2 + ux + swing, 16 + uy, 2, 2, A.armorShade);
        }

        // Legs: stride from the run phase, tuck on the way up, reach on the way down.
        const hipY = 16 + Math.min(uy, 1);
        let back = [5, 25];
        let front = [10, 25];
        if (launch) {
          back = [2, 23];
          front = [7, 24];
        } else if (air) {
          back = p.vy < -40 ? [5, 22] : [4, 24];
          front = p.vy < -40 ? [11, 21] : [10, 25];
        } else if (run > .12) {
          const lift = 3.2 * run;
          front = [9 + stride * 4, 25 - Math.max(0, Math.cos(phase)) * lift];
          back = [6 - stride * 4, 25 - Math.max(0, -Math.cos(phase)) * lift];
        }
        const leg = (hipX, foot, near) => {
          const fx = Math.round(foot[0]);
          const fy = Math.round(foot[1]);
          const kx = Math.round((hipX + fx) / 2 + 1.5);
          const ky = Math.round((hipY + fy) / 2);
          L(hipX, hipY, kx, ky, 3, near ? A.suit : A.suitShade);
          L(kx, ky, fx, fy - 3, 3, near ? A.armor : A.armorShade);
          if (near) L(kx, ky, fx, fy - 3, 1, A.suitLight); // shin highlight
          R(fx - 1, fy - 2, 5, 2, near ? A.boot : A.bootShade);
          R(fx - 1, fy - 2, 5, 1, near ? A.gold : A.goldShade);
          R(fx - 1, fy, 6, 1, near ? A.bootShade : '#6e7590');
          // Boot thruster vent: a teal glow at the heel while airborne or launching.
          if (air || launch) R(fx - 1, fy - 1, 2, 1, A.glow, true);
          if (near) R(kx + 1, ky + 1, 1, 1, A.glow);
        };
        if (!cockpit) leg(6 + hipShift, back, false);

        // Torso: white chest plate, gold chevron, broad sculpted shoulders, a pulsing teal core.
        const tx = 5 + ux;
        const ty = 8 + uy;
        R(tx, ty, 6, 8, A.suit);
        R(tx + 1, ty + 1, 5, 4, A.armor);
        R(tx + 1, ty + 1, 5, 1, '#ffffff'); // crisp top highlight
        R(tx + 1, ty + 4, 5, 1, A.armorShade);
        R(tx, ty + 1, 1, 3, A.suitShade);
        R(tx + 5, ty + 1, 1, 3, A.suitLight); // lit side
        for (const [dx, dy] of [[1, 1], [2, 2], [3, 3], [4, 2], [5, 1]]) R(tx + dx, ty + dy, 1, 1, A.gold);
        // Chest core gem: pulses brighter on a slow beat.
        R(tx + 3, ty + 2, 1, 1, core > .85 ? '#ffffff' : A.glow, true);
        R(tx + 2, ty + 5, 1, 2, A.suitShade);
        R(tx + 1, ty - 1, 1, 1, A.armor);
        R(tx + 5, ty - 1, 1, 1, A.gold);
        // Gold belt with a teal buckle.
        R(tx, ty + 7, 6, 1, A.gold);
        R(tx + 2, ty + 7, 2, 1, A.goldLight);
        R(tx + 3, ty + 7, 1, 1, A.glow, true);
        // Back pauldron.
        R(tx - 2, ty, 3, 3, A.armorShade);
        R(tx - 2, ty, 3, 1, A.armor);
        R(tx - 1, ty, 1, 1, A.gold);
        if (!cockpit) leg(9 + hipShift, front, true);
        // Front pauldron: sculpted plate with gold trim and a highlight.
        R(tx + 5, ty, 4, 3, A.armor);
        R(tx + 5, ty, 4, 1, A.gold);
        R(tx + 5, ty, 1, 2, '#ffffff');
        R(tx + 6, ty + 2, 3, 1, A.armorShade);
        R(tx + 8, ty + 1, 1, 1, A.goldLight);

        // Head: strong jaw, straight nose, swept blond crown, a teal visor sensor over the brow.
        R(6 + hx, hy, 6, 6, A.skin);
        R(7 + hx, 6 + hy, 5, 1, A.skin);
        R(12 + hx, 2 + hy, 1, 2, A.skin);
        R(7 + hx, 6 + hy, 2, 1, A.skinShade);
        R(6 + hx, 4 + hy, 1, 2, A.skinShade);
        R(7 + hx, 4 + hy, 1, 1, A.skinShade);
        R(11 + hx, 5 + hy, 1, 1, A.skinShade);
        R(7 + hx, 7 + hy, 4, 1, A.skinShade);
        if (A.cheek) R(8 + hx, 5 + hy, 1, 1, A.cheek);
        const eyeX = aimOn ? Math.round(aimLocalX * .65) : 0;
        const eyeY = aimOn ? Math.round(aimY * .65) : 0;
        const blink = t % 3.6 < .12 || hurtT > 0;
        R(10 + hx + eyeX, 3 + hy + eyeY, 1, 1, blink ? A.skinShade : A.eye);
        R(10 + hx + eyeX, 2 + hy + eyeY, 2, 1, A.hairShade);
        // Visor sensor: a slim teal band across the brow that glints.
        R(8 + hx, 2 + hy, 4, 1, A.gun);
        R(9 + hx + eyeX, 2 + hy + eyeY, 2, 1, Math.sin(t * 2.1) > .7 ? '#ffffff' : A.glow, true);
        R(6 + hx, hy - 2, 5, 1, A.hair);
        R(5 + hx, hy - 1, 7, 1, A.hair);
        R(4 + hx, hy - 1, 1, 2, A.hair);
        R(8 + hx, hy, 3, 1, A.hair);
        R(4 + hx, hy, 3, 6, A.hair);
        R(6 + hx, 1 + hy, 1, 1, A.hair);
        const lockX = Math.round(p.hairX * .15);
        const lockY = Math.round(p.hairY * .2);
        R(11 + hx, hy - 1, 1, 1, A.hair);
        R(12 + hx + lockX, hy - 1 + lockY, 1, 1, A.hairLight);
        R(12 + hx + lockX, hy + lockY, 1, 1, A.hair);
        R(11 + hx, 1 + hy, 1, 1, A.hair);
        R(7 + hx, hy - 2, 2, 1, A.hairLight);
        R(9 + hx, hy - 1, 1, 1, A.hairLight);
        R(6 + hx, hy - 1, 1, 1, A.hairLight);
        R(5 + hx, 1 + hy, 1, 1, A.hairLight);
        R(4 + hx, 3 + hy, 1, 3, A.hairShade);
        R(5 + hx, 4 + hy, 1, 1, A.hairShade);

        // Front arm and the laser pistol: aims anywhere, otherwise held low and ready.
        const sx = 11 + ux;
        const sy = 11 + uy;
        if (cockpit) {
          L(sx, sy, 15 + ux, 14 + uy, 2, A.suit);
          R(14 + ux, 13 + uy, 3, 3, A.armor);
          R(14 + ux, 13 + uy, 3, 1, A.gold);
          return parts;
        }
        if (aimOn) {
          const ax = Math.abs(p.aimX);
          const ay = p.aimY;
          const handX = sx + ax * 4;
          const handY = sy + ay * 4;
          const tipX = handX + ax * 6;
          const tipY = handY + ay * 6;
          L(sx, sy, handX, handY, 2, A.suit);
          L(handX, handY, tipX, tipY, 2, A.gun);
          L(handX, handY, tipX, tipY, 1, A.gunLight); // barrel highlight
          R(handX - 1, handY - 1, 3, 3, A.armor);
          R(handX - 1, handY - 1, 3, 1, A.gold);
          R(tipX, tipY, 2, 2, weaponColor, true);
          if (p.muzzle > 0) {
            const flicker = Math.floor(t * 42) % 2;
            const fx = tipX + ax * 3;
            const fy = tipY + ay * 3;
            R(fx - 2, fy - 2 - flicker, 4 + flicker, 4 + flicker, weaponColor, true);
            R(fx + ax * 3, fy + ay * 3, 2, 2, PAL.cream, true);
          }
        } else {
          L(sx, sy, 12 + ux, 14 + uy, 2, A.suit);
          R(12 + ux, 14 + uy, 2, 2, A.armor);
          R(13 + ux, 15 + uy, 4, 2, A.gun);
          R(13 + ux, 15 + uy, 4, 1, A.gunLight);
          R(13 + ux, 17 + uy, 1, 1, A.gun);
          R(16 + ux, 15 + uy, 1, 1, weaponColor, true);
        }
        return parts;
      }

      const HERO_SCALE = 1.18;
      const heroX = v => Math.round((v - 8) * HERO_SCALE + 8);
      const heroY = v => Math.round((v - 26) * HERO_SCALE + 26);
      function scaleHeroPart(part) {
        if (part[0] === 0) {
          const x0 = heroX(part[1]);
          const y0 = heroY(part[2]);
          return [0, x0, y0, Math.max(1, heroX(part[1] + part[3]) - x0), Math.max(1, heroY(part[2] + part[4]) - y0), part[5], part[6]];
        }
        return [1, heroX(part[1]), heroY(part[2]), heroX(part[3]), heroY(part[4]), Math.max(1, Math.round(part[5] * HERO_SCALE)), part[6]];
      }

      // Build 62 DASH: fading afterimage ghosts along the dash path (under Aurel) plus a crisp recovery
      // pop ring at the landing point. Additive teal so it reads as a fast, committed burst.
      function drawDashTrail(cam) {
        const p = game.player;
        if (p.dash) {
          const dsh = p.dash, tr = dsh.trail || [];
          g.save();
          g.globalCompositeOperation = 'lighter';
          // Startup flash kicked back at the launch point for the first few frames.
          if (dsh.t < .07) {
            const fx = Math.round(dsh.x0 + p.w / 2 - cam), fy = Math.round(dsh.y0 + 14);
            g.globalAlpha = (1 - dsh.t / .07) * .8;
            g.imageSmoothingEnabled = true;
            g.drawImage(lightSprite('#eafff7'), fx - 18, fy - 18, 36, 36);
            g.imageSmoothingEnabled = false;
          }
          // Bold afterimage silhouettes with bright edges, oldest faintest.
          for (let i = 0; i < tr.length; i++) {
            const gh = tr[i], x = Math.round(gh.x - cam), y = Math.round(gh.y), a = (i + 1) / (tr.length + 1);
            g.globalAlpha = a * .6;
            rect(x + 2, y + 4, 12, 22, PAL.pulse);
            rect(x + 3, y - 4, 10, 9, '#b6ffe2');
            g.globalAlpha = a * .95;
            rect(x + 2, y + 4, 1, 22, '#eafff7'); rect(x + 13, y + 4, 1, 22, '#eafff7');
            rect(x + (gh.face > 0 ? 13 : 0), y + 8, 3, 7, '#7ff0e0');
          }
          // Glow head travelling with Aurel.
          g.globalAlpha = .55;
          g.imageSmoothingEnabled = true;
          g.drawImage(lightSprite('#9fffe0'), p.x - cam - 14, p.y - 10, 44, 44);
          g.imageSmoothingEnabled = false;
          g.restore();
        }
        const pop = game.floor && game.floor.dashPop;
        if (pop) {
          const k = clamp(pop.life / (pop.max || .18), 0, 1);
          const x = Math.round(pop.x - cam), y = Math.round(pop.y), r = (1 - k) * 20 + 3;
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = k * .6;
          g.imageSmoothingEnabled = true;
          g.drawImage(lightSprite('#b6ffe2'), x - 22, y - 22, 44, 44);
          g.imageSmoothingEnabled = false;
          g.globalAlpha = k;
          for (let a = 0; a < 20; a++) { const an = a * Math.PI / 10; rect(Math.round(x + Math.cos(an) * r), Math.round(y + Math.sin(an) * r), 2, 2, '#eafff7'); }
          rect(x - r - 3, y, 4, 2, PAL.pulse); rect(x + r, y, 4, 2, PAL.pulse);
          rect(x, y - r - 3, 2, 4, PAL.pulse); rect(x, y + r, 2, 4, PAL.pulse);
          g.restore();
        }
      }
      function drawPlayer(cam) {
        const p = game.player;
        const x = Math.round(p.x - cam);
        const y = Math.round(p.y);
        const weaponColor = WEAPONS[p.weapon]?.color || (p.weapon === 'pulse' ? PAL.pulse : PAL.warm);
        if (p.grounded) {
          rect(x - 4, y + p.h + 1, 25, 2, '#0a1223');
          rect(x + 1, y + p.h + 1, 16, 1, '#344359');
        }
        if (p.launchTime > 0) {
          const trailX = p.face > 0 ? x - 8 : x + p.w + 2;
          rect(trailX, y + 15, 6, 2, PAL.pulse);
          rect(trailX + (p.face > 0 ? -6 : 8), y + 19, 4, 2, '#4b9d9a');
        }
        g.save();
        if (p.invuln > 0 && Math.floor(visualTime * 18) % 2 === 0) g.globalAlpha = .55;
        if (game.floor?.outro && mode !== 'lift') g.globalAlpha *= clamp(1 - (game.floor.outro.t - .55) / .3, 0, 1);
        if (HERO_MODEL === 'd') {
          // Model D: the 48px body, drawn at the hitbox's feet and flipped by facing.
          const aimOn = p.aim > .18 || p.muzzle > 0;
          const aimDir = aimOn ? { x: p.aimX * p.face, y: p.aimY } : null;
          g.translate(x + p.w / 2, y + p.h);
          g.scale(p.face, 1);
          drawHeroCandidate(-8, 0, HERO_PROPS.real, 'idle', visualTime, {
            run: p.grounded ? p.animMove : 0, phase: p.animPhase, air: !p.grounded, aim: aimDir, hurt: p.invuln > .85, landing: p.landing > .5,
            blink: visualTime % 3.6 < .12 || p.invuln > .85 });
        } else {
          const HP = HERO_MODEL === 'aurel' ? AUREL : RANGER;
          const parts = (HERO_MODEL === 'aurel' ? aurelParts : rangerParts)(p, weaponColor).map(scaleHeroPart);
          g.translate(x + (p.face < 0 ? p.w : 0), y);
          g.scale(p.face, 1);
          // Weight: squash on landing, a slight stretch while rising. Pivot at the feet (local 8,26)
          // so the boots stay planted while the body compresses/extends.
          const sq = p.landing;
          if (sq > 0) { g.translate(8, 26); g.scale(1 + sq * .1, 1 - sq * .14); g.translate(-8, -26); }
          else if (!p.grounded && p.vy < -60) { g.translate(8, 26); g.scale(.95, 1.07); g.translate(-8, -26); }
          for (const part of parts) {
            if (part[0] === 0) {
              if (!part[6]) rect(part[1] - 1, part[2] - 1, part[3] + 2, part[4] + 2, HP.outline);
            } else pixelLine(part[1] - 1, part[2] - 1, part[3] - 1, part[4] - 1, HP.outline, part[5] + 2);
          }
          for (const part of parts) {
            if (part[0] === 0) rect(part[1], part[2], part[3], part[4], part[5]);
            else pixelLine(part[1], part[2], part[3], part[4], part[6], part[5]);
          }
        }
        g.restore();
        if (game.floor && p.muzzle > 0) {
          // Per-weapon nozzle flash: each gun spits a signature shape in its own colour, shrinking as it
          // fades, over a soft additive glow. Keeps the white-hot heart so every shot reads as a discharge.
          const k = clamp(p.muzzle / .09, 0, 1);
          const mx = x + p.w / 2 + p.face * 4 + p.aimX * 17;
          const my = y + 8 + p.aimY * 14;
          const r = 2 + Math.round(k * 4);
          const aimA = Math.atan2(p.aimY, p.aimX || p.face);
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.imageSmoothingEnabled = true;
          g.globalAlpha = .5 * k;
          g.drawImage(lightSprite(weaponColor), mx - r * 3, my - r * 3, r * 6, r * 6);
          g.restore();
          g.imageSmoothingEnabled = false;
          g.save();
          g.globalAlpha = clamp(k * 1.2, 0, 1);
          const w = p.weapon;
          if (w === 'heat') {
            // Flame teardrop licking forward along the aim.
            g.translate(mx, my); g.rotate(aimA);
            fillPoly([[0, -r * .5], [r * 1.8, -r * .2], [r * 2.4, 0], [r * 1.8, r * .2], [0, r * .5]], '#ff8a2a');
            fillPoly([[0, -r * .3], [r * 1.4, 0], [0, r * .3]], '#ffd08a');
          } else if (w === 'arc') {
            // A jagged lightning fork.
            pixelLine(mx, my, mx + Math.cos(aimA) * r * 1.6, my + Math.sin(aimA) * r * 1.6 - r, '#bfe6ff', 1);
            pixelLine(mx + Math.cos(aimA) * r * 1.6, my + Math.sin(aimA) * r * 1.6 - r, mx + Math.cos(aimA) * r * 2.4, my + Math.sin(aimA) * r * 2.4, '#4aa8ff', 1);
          } else if (w === 'spark') {
            // A spread of pellet sparks in a forward fan.
            for (let i = -2; i <= 2; i++) { const a = aimA + i * .22; rect(mx + Math.cos(a) * r * 1.8, my + Math.sin(a) * r * 1.8, 2, 2, i === 0 ? '#fff7b0' : '#ffe95a'); }
          } else if (w === 'acid') {
            // A splash of globs.
            for (const [dx, dy] of [[1.6, -.6], [2, .3], [1.2, .9], [2.4, -.2]]) rect(mx + dx * r * .7, my + dy * r * .7, 2, 2, '#5fe36b');
          } else if (w === 'plasma') {
            // A contained orb with a bright halo ring.
            pixelCircle(mx, my, r, '#b07cff');
            for (let a = 0; a < 10; a++) rect(mx + Math.cos(a * Math.PI / 5) * (r + 1), my + Math.sin(a * Math.PI / 5) * (r + 1), 1, 1, '#e2ccff');
          } else if (w === 'void') {
            // A dark core collapsing inward behind a bright rim.
            pixelCircle(mx, my, r, '#18181f');
            for (let a = 0; a < 12; a++) rect(mx + Math.cos(a * Math.PI / 6) * r, my + Math.sin(a * Math.PI / 6) * r, 1, 1, '#d8d8e0');
          } else if (w === 'rainbow') {
            const spec = ['#ff5a64', '#ffd36c', '#5fe36b', '#4aa8ff', '#b07cff', '#ffffff'];
            const pts = [];
            for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * .4 : r; const a = i * Math.PI / 5 + aimA; pts.push([mx + Math.cos(a) * rr, my + Math.sin(a) * rr]); }
            fillPoly(pts, spec[Math.floor(visualTime * 12) % 6]);
          } else if (w === 'pulse') {
            // An expanding teal ring.
            for (let a = 0; a < 14; a++) rect(mx + Math.cos(a * Math.PI / 7) * r, my + Math.sin(a * Math.PI / 7) * r, 1, 1, PAL.pulse);
          } else {
            // Red laser / blaster: a tight four-point star.
            const pts = [];
            for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * .35 : r; const a = i * Math.PI / 4 + aimA; pts.push([mx + Math.cos(a) * rr, my + Math.sin(a) * rr]); }
            fillPoly(pts, weaponColor);
          }
          rect(mx - 1, my - 1, 2, 2, '#ffffff');
          g.restore();
        }
        if (game.floor && (p.overheated || p.heat >= HEAT_WARN)) drawHeatWarning(x + 8, y - 14, p);
      }

      function drawHeatWarning(cx, top, p) {
        const hot = p.overheated;
        const flash = Math.floor(visualTime * (hot ? 10 : 6)) % 2;
        const edge = hot ? '#4a0d18' : '#4a2a0a';
        const core = hot ? (flash ? '#ff4d5e' : '#ffd0c0') : (flash ? '#ffd27a' : PAL.warm);
        const glow = .2 + .25 * (hot ? flash : (Math.sin(visualTime * 12) + 1) / 2);
        const y0 = top - 15 + Math.round(Math.sin(visualTime * (hot ? 18 : 9)) * (hot ? 1 : .6));
        g.save();
        g.globalAlpha = glow;
        rect(cx - 5, y0 - 2, 10, 17, hot ? '#ff4d5e' : '#ffb35a');
        rect(cx - 7, y0 + 2, 14, 9, hot ? '#ff4d5e' : '#ffb35a');
        g.restore();
        rect(cx - 3, y0, 6, 10, edge);
        rect(cx - 2, y0 + 1, 4, 8, core);
        rect(cx - 2, y0 + 1, 1, 8, '#fff3dc');
        rect(cx - 3, y0 + 11, 6, 5, edge);
        rect(cx - 2, y0 + 12, 4, 3, core);
        rect(cx - 2, y0 + 12, 1, 1, '#fff3dc');
        const ratio = clamp(hot ? p.heat / HEAT_MAX : (p.heat - HEAT_WARN) / (HEAT_MAX - HEAT_WARN), 0, 1);
        const fillW = Math.max(1, Math.round(16 * ratio));
        rect(cx - 9, top + 1, 18, 5, '#0b1426');
        rect(cx - 8, top + 2, fillW, 3, hot ? (flash ? '#ff5a64' : '#ffb3a0') : (flash ? PAL.warm : '#ffd08a'));
        rect(cx - 8, top + 2, fillW, 1, '#fff1dc');
      }

      function drawBullets(cam, enemyPass = false) {
        for (const b of game.bullets) {
          // Two passes: the MC's bolts draw under Aurel, enemy projectiles draw ON TOP of the MC's
          // bolts and weapon effects (Arc/orbs) so thick weapons never hide incoming fire.
          if ((b.kind === 'enemy') !== enemyPass) continue;
          const x = Math.round(b.x - cam);
          if (x < -40 || x > scene.width + 40) continue;
          if (b.kind === 'enemy' && b.eld && !MOBS_CLASSIC && ELDRITCH.drawBullet) { ELDRITCH.drawBullet(b, cam); continue; }
          if (b.kind === 'red') {
            // Spear bolt: a needle tip, a diamond head with swept fins, a white-hot spine, and a
            // tapering tail in four heats of red. Pulses ripple down the body as it flies.
            const pulse = Math.floor(b.age * 35) % 3;
            const ux = b.dirX ?? Math.sign(b.vx);
            const uy = b.dirY ?? 0;
            const nx = -uy;
            const ny = ux;
            const hx = b.x + b.w / 2 - cam;
            const hy = b.y + b.h / 2;
            const half = b.w / 2;
            const trail = Math.max(4, Math.min(b.trail || 12, Math.hypot(b.x - b.startX, b.y - b.startY) + 3));
            const P = (d, off) => [hx + ux * d + nx * off, hy + uy * d + ny * off];
            g.save();
            g.globalCompositeOperation = 'lighter';
            g.imageSmoothingEnabled = true;
            g.globalAlpha = .35 + (pulse === 0 ? .1 : 0);
            g.drawImage(lightSprite(PAL.danger), hx - half * 4 - 4, hy - half * 4 - 4, half * 8 + 8, half * 8 + 8);
            g.restore();
            g.imageSmoothingEnabled = false;
            // Rim, body, hot core, each a narrower spear.
            fillPoly([P(5, 0), P(-1, half + 2), P(-trail * .35, half + 1), P(-trail - 1, 0), P(-trail * .35, -half - 1), P(-1, -half - 2)], '#5a1428');
            fillPoly([P(4, 0), P(-1, half + 1), P(-trail * .35, half), P(-trail, 0), P(-trail * .35, -half), P(-1, -half - 1)], PAL.danger);
            fillPoly([P(3, 0), P(-1, half), P(-trail * .3, half * .6), P(-trail * .7, 0), P(-trail * .3, -half * .6), P(-1, -half)], '#ff8f80');
            fillPoly([P(2, 0), P(-1, half * .5), P(-trail * .45, 0), P(-1, -half * .5)], '#fff2df');
            // Swept fins at the shoulders and a bright tip.
            fillPoly([P(-2, half + 1), P(-6 - pulse, half + 3 + half), P(-7, half + .5)], '#ffb4a2');
            fillPoly([P(-2, -half - 1), P(-6 - pulse, -half - 3 - half), P(-7, -half - .5)], '#ffb4a2');
            const [tx, ty] = P(4, 0);
            rect(tx - 1, ty - 1, 2, 2, '#ffffff');
            if (b.visualTier >= 1) for (let i = 2; i < trail * .6; i += 3) {
              const [sx, sy] = P(-i - pulse, (i % 2 ? 1 : -1) * (half + 2));
              rect(sx, sy, 1, 1, '#ffddad');
            }
            if (b.visualTier >= 3) {
              g.save();
              g.globalAlpha = .5;
              fillPoly([P(7, 0), P(0, half + 3), P(-trail * .5, 0), P(0, -half - 3)], '#fff2df');
              g.restore();
            }
          } else if (b.kind === 'heat') {
            // Fireball: a white-hot core wrapped in flame tongues that lick back and flicker, embers
            // peeling off the sides, and a shock crescent ahead of a full charge.
            const cx = b.x + b.w / 2 - cam;
            const cy = b.y + b.h / 2;
            const ux = b.dirX ?? (Math.sign(b.vx) || 1);
            const uy = b.dirY ?? 0;
            const nx = -uy;
            const ny = ux;
            const r = b.w / 2;
            const flick = Math.floor((b.age || 0) * 30) % 3;
            const P = (d, off) => [cx + ux * d + nx * off, cy + uy * d + ny * off];
            g.save();
            g.globalCompositeOperation = 'lighter';
            g.imageSmoothingEnabled = true;
            g.globalAlpha = b.pierce ? .6 : .4;
            g.drawImage(lightSprite('#ff9a3c'), cx - r * 4, cy - r * 4, r * 8, r * 8);
            g.restore();
            g.imageSmoothingEnabled = false;
            // Tier 1: more tongues. Tier 2: a blue-white heart with orbiting embers. Tier 3: comet tail.
            const tier = b.tier || 0;
            const tongues = 3 + (tier >= 1 ? 2 : 0);
            for (let i = 0; i < tongues; i++) {
              const off = (i - (tongues - 1) / 2) * r * (tongues > 3 ? .6 : .9);
              const len = r * (2.2 + (flick + i) % 3 * .5 + (tier >= 3 ? 1.6 : 0)) * (i === Math.floor(tongues / 2) ? 1.3 : 1);
              fillPoly([P(-r * .2, off + r * .55), P(-len, off * .4), P(-r * .2, off - r * .55)], i === Math.floor(tongues / 2) ? '#ff7a28' : '#a8461e');
              fillPoly([P(-r * .3, off + r * .3), P(-len * .6, off * .4), P(-r * .3, off - r * .3)], tier >= 2 ? '#ffe08a' : '#ffc04a');
            }
            sunRows(cx, cy, r + (flick === 1 ? .5 : 0), '#ff7a28');
            sunRows(cx + ux, cy + uy, Math.max(1, r - 1.5), '#ffc04a');
            sunRows(cx + ux * 1.5, cy + uy * 1.5, Math.max(.8, r - 3), tier >= 2 ? '#dff4ff' : b.pierce ? '#ffffff' : '#fff1c4');
            if (tier >= 2) for (let i = 0; i < 3; i++) {
              const a = b.age * 14 + i * 2.09;
              rect(cx + Math.cos(a) * (r + 3), cy + Math.sin(a) * (r + 2), 1, 1, '#ffe08a');
            }
            if (b.pierce || tier >= 3) {
              g.save();
              g.globalAlpha = .7;
              fillPoly([P(r + 3, 0), P(r, r + 2), P(r + 1, 0), P(r, -r - 2)], '#ffffff');
              g.restore();
            }
          } else if (b.kind === 'spark') {
            // A short, directional shotgun pellet: dark jacket, brass body, and a hot yellow tip.
            const cx = Math.round(b.x + b.w / 2 - cam);
            const cy = Math.round(b.y + b.h / 2);
            const ux = b.dirX ?? (Math.sign(b.vx) || 1);
            const uy = b.dirY ?? 0;
            const nx = -uy;
            const ny = ux;
            const P = (d, off) => [cx + ux * d + nx * off, cy + uy * d + ny * off];
            const pulse = Math.floor(b.age * 32 + (b.salvo || 0)) % 2;
            g.save();
            g.globalCompositeOperation = 'lighter';
            g.imageSmoothingEnabled = true;
            g.globalAlpha = .32;
            g.drawImage(lightSprite('#ffe95a'), cx - 6, cy - 6, 12, 12);
            g.restore();
            g.imageSmoothingEnabled = false;
            fillPoly([P(3, 0), P(1, 1.7), P(-3, 1.35), P(-5, 0), P(-3, -1.35), P(1, -1.7)], '#5a4411');
            fillPoly([P(2.5, 0), P(.7, 1), P(-3.2, .8), P(-4, 0), P(-3.2, -.8), P(.7, -1)], '#b89a1a');
            fillPoly([P(2, 0), P(.5, .5), P(-2.5, .45), P(-3.2, 0), P(-2.5, -.45), P(.5, -.5)], pulse ? '#fff7b0' : '#ffe95a');
            const [tx, ty] = P(2.5, 0);
            rect(tx - 1, ty - 1, 2, 2, '#ffffff');
            const [sx, sy] = P(-4, 0);
            pixelLine(sx, sy, ...P(-7 - pulse, 0), '#d3b53a', 1);
          } else if (b.kind === 'acid') {
            // Fat glossy glob with an uneven skin, sticky strings, trailing beads, and a toxic halo.
            const cx = b.x + b.w / 2 - cam;
            const cy = b.y + b.h / 2;
            const len = Math.hypot(b.vx, b.vy) || 1;
            const ux = b.vx / len;
            const uy = b.vy / len;
            const nx = -uy;
            const ny = ux;
            const P = (d, off) => [cx + ux * d + nx * off, cy + uy * d + ny * off];
            const tier = b.tier || 0;
            const sz = 1 + tier * .18;
            const wobble = Math.sin(b.age * 17) * .65;
            const wobble2 = Math.cos(b.age * 13) * .55;
            if (tier >= 3) {
              g.save();
              g.globalCompositeOperation = 'lighter';
              g.imageSmoothingEnabled = true;
              g.globalAlpha = .4 + .15 * Math.sin(b.age * 20);
              g.drawImage(lightSprite('#5fe36b'), cx - 9, cy - 9, 18, 18);
              g.restore();
              g.imageSmoothingEnabled = false;
            }
            for (let i = 2; i >= 0; i--) {
              const d = 7 + i * 2.5;
              const off = Math.sin(b.age * 15 - i * 2.1) * (1.2 + i * .45);
              const [dx, dy] = P(-d, off);
              rect(dx - 1, dy - 1, 3, 2, '#0f3a1c');
              rect(dx, dy, 1, 1, i % 2 ? '#5fe36b' : '#2a8a3a');
            }
            fillPoly([P(3 * sz, 0), P(1 * sz, (2.7 + wobble) * sz), P(-2 * sz, (2.3 - wobble2) * sz), P(-7 * sz, 0), P(-2 * sz, (-2.4 - wobble2) * sz), P(1 * sz, (-2.8 + wobble) * sz)], '#0f3a1c');
            fillPoly([P(2 * sz, 0), P(1 * sz, (1.9 + wobble * .6) * sz), P(-2 * sz, (1.5 - wobble2 * .6) * sz), P(-5 * sz, 0), P(-2 * sz, (-1.5 - wobble2 * .6) * sz), P(1 * sz, (-1.9 + wobble * .6) * sz)], '#2a8a3a');
            fillPoly([P(2 * sz, 0), P(0, (1 + wobble * .3) * sz), P(-3 * sz, 0), P(0, (-1 - wobble2 * .3) * sz)], '#5fe36b');
            const [gx, gy] = P(0, -1);
            rect(gx, gy, 1, 1, '#c8ffc0');
            rect(gx + nx * 1.5, gy + ny * 1.5, 1, 1, '#9cff8a');
            if (tier >= 1) rect(gx - 1, gy + 2, 1, 1, '#c8ffc0');
            if (tier >= 2) for (let i = 0; i < 2; i++) {
              const a = b.age * 12 + i * Math.PI;
              const [sx, sy] = P(-4 + Math.cos(a) * 2, Math.sin(a) * 4);
              rect(sx, sy, 2, 2, '#2a8a3a');
              rect(sx, sy, 1, 1, '#9cff8a');
            }
          } else if (b.kind === 'plasma') {
            // Compact, high-contrast orb. Rays are decorative only: collisions stay on the 6x6 bullet box.
            const cx = b.x + b.w / 2 - cam;
            const cy = b.y + b.h / 2;
            const tier = b.tier || 0;
            const coreR = 3 + (tier >= 2 ? 1 : 0);
            if (b.hist) {
              const trail = b.hist.slice(-6);
              g.save();
              trail.forEach(([hx, hy], i) => {
                const u = (i + 1) / trail.length;
                g.globalAlpha = u * .3;
                sunRows(hx - cam, hy, Math.max(1, Math.round(u * 2)), i % 2 ? '#b07cff' : '#382052');
                if (i % 2 === 0) rect(hx - cam + Math.round(Math.sin(i * 2 + b.age * 20) * 2), hy - 1, 1, 1, '#e2ccff');
              });
              g.restore();
            }
            g.save();
            g.globalCompositeOperation = 'lighter';
            g.imageSmoothingEnabled = true;
            g.globalAlpha = .24;
            g.drawImage(lightSprite('#b07cff'), cx - 7, cy - 7, 14, 14);
            g.restore();
            g.imageSmoothingEnabled = false;
            // Short, sparse spines stop at about 12px from the center instead of reading as a sun.
            const rayCount = 5 + (tier >= 2 ? 1 : 0);
            const rays = [];
            for (let i = 0; i < rayCount; i++) {
              const a = b.age * (i % 2 ? -.85 : .7) + i * Math.PI * 2 / rayCount + Math.sin(b.age * 11 + i * 3.7) * .08;
              const nx = -Math.sin(a);
              const ny = Math.cos(a);
              const len = 3 + ((i * 5 + Math.floor(b.age * 16)) % 4);
              const bend = Math.sin(b.age * 19 + i * 4.3) * .8;
              const sx = cx + Math.cos(a) * (coreR - .5);
              const sy = cy + Math.sin(a) * (coreR - .5);
              const mx = cx + Math.cos(a) * (coreR + 1.5 + len * .35) + nx * bend * .4;
              const my = cy + Math.sin(a) * (coreR + 1.5 + len * .35) + ny * bend * .4;
              const ex = cx + Math.cos(a) * (coreR + 2 + len) + nx * bend;
              const ey = cy + Math.sin(a) * (coreR + 2 + len) + ny * bend;
              rays.push({ sx, sy, mx, my, ex, ey, bright: Math.sin(b.age * 27 + i * 5.1) > -.15 });
            }
            for (const ray of rays) {
              g.globalAlpha = ray.bright ? .8 : .45;
              pixelLine(ray.sx, ray.sy, ray.mx, ray.my, '#25103f', 2);
              pixelLine(ray.mx, ray.my, ray.ex, ray.ey, ray.bright ? '#e2ccff' : '#b07cff', 1);
              if (ray.bright) rect(ray.ex, ray.ey, 1, 1, '#ffffff');
            }
            g.globalAlpha = .95;
            // A dark rim and purple body keep the small orb legible on both bright and dark backgrounds.
            sunRows(cx, cy, coreR + 1, '#160a2e');
            sunRows(cx, cy, coreR, '#5a3aa8');
            sunRows(cx, cy, coreR - 1, '#2a1a50');
            const blades = 2 + (tier >= 2 ? 1 : 0);
            for (let k = 0; k < blades; k++) {
              const a = b.age * 8 + k * Math.PI * 2 / blades;
              fillPoly([[cx, cy], [cx + Math.cos(a) * (coreR - 1), cy + Math.sin(a) * (coreR - 1)], [cx + Math.cos(a + .9) * (coreR - 1.5), cy + Math.sin(a + .9) * (coreR - 1.5)]], '#b07cff');
            }
            rect(cx - 1, cy - 1, 2, 2, '#ffffff');
            const flare = tier >= 3 ? 3 : 2;
            g.save();
            g.globalAlpha = .62;
            rect(cx - flare, cy, flare * 2 + 1, 1, '#e2ccff');
            rect(cx, cy - flare, 1, flare * 2 + 1, '#e2ccff');
            g.restore();
          } else if (b.kind === 'star') {
            // Compact rainbow bullet with a staggered, gently snaking chain of recent shot sprites.
            const cx = b.x + b.w / 2 - cam;
            const cy = b.y + b.h / 2;
            const ux = b.dirX ?? (Math.sign(b.vx) || 1);
            const uy = b.dirY ?? 0;
            const nx = -uy;
            const ny = ux;
            const hue = (b.hue || 0) % 6;
            const headDrift = Math.sin(b.age * 18 + hue * .8) * 1.5;
            const headX = cx + nx * headDrift;
            const headY = cy + ny * headDrift;
            const P = (d, off) => [headX + ux * d + nx * off, headY + uy * d + ny * off];
            if (b.hist) {
              g.save();
              for (let i = 0; i < b.hist.length - 1; i += 2) {
                const [hx, hy] = b.hist[i];
                const lag = 1 - i / Math.max(1, b.hist.length - 1);
                const bend = Math.sin(b.age * 18 - lag * 7 + hue * .8) * (1 + lag * 3.2);
                const sx = hx - cam + nx * bend;
                const sy = hy + ny * bend;
                const bead = RAINBOW[(hue - (b.hist.length - 1 - i) + 12) % 6];
                g.globalAlpha = .68 * (1 - lag * .28);
                rect(sx - 2, sy - 1, 4, 3, '#29143d');
                rect(sx - 1, sy, 3, 1, bead);
                rect(sx, sy, 1, 1, '#fff6a0');
              }
              g.restore();
            }
            g.save();
            g.globalCompositeOperation = 'lighter';
            g.imageSmoothingEnabled = true;
            g.globalAlpha = .48;
            g.drawImage(lightSprite('#ffffff'), headX - 9, headY - 9, 18, 18);
            g.restore();
            g.imageSmoothingEnabled = false;
            // A small pointed round, not an oversized star; the colored wake sells the rapid stream.
            fillPoly([P(4.5, 0), P(1.5, 2.2), P(-3.8, 1.9), P(-6, 0), P(-3.8, -1.9), P(1.5, -2.2)], '#38234f');
            fillPoly([P(4, 0), P(1.2, 1.5), P(-3.5, 1.2), P(-5, 0), P(-3.5, -1.2), P(1.2, -1.5)], RAINBOW[hue]);
            fillPoly([P(2.6, 0), P(.8, .8), P(-2.7, .65), P(-3.8, 0), P(-2.7, -.65), P(.8, -.8)], RAINBOW[(hue + 2) % 6]);
            fillPoly([P(2, 0), P(-2.5, .35), P(-3.1, 0), P(-2.5, -.35)], '#fff6a0');
            const [tx, ty] = P(4, 0);
            rect(tx - 1, ty - 1, 2, 2, '#ffffff');
          } else if (b.kind === 'void') {
            // Void orb: a black sphere inside a bright event horizon, a tilted accretion ring, three
            // motes caught in orbit, a dark wake behind it, and lensing streaks while it pulls.
            const cx = b.x + b.w / 2 - cam;
            const cy = b.y + b.h / 2;
            g.save();
            g.globalAlpha = .35;
            pixelCircle(cx - (b.dirX || 0) * 5, cy - (b.dirY || 0) * 5, 6, '#06060c');
            g.globalAlpha = .22;
            pixelCircle(cx, cy, 9, '#3a3a60');
            g.globalAlpha = .12;
            pixelCircle(cx, cy, 12, '#1a1a30');
            g.restore();
            for (let i = 0; i < 3; i++) {
              const a = b.age * (5 + i) + i * 2.1;
              const rr = 7 + i;
              rect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .6, 1, 1, i ? '#8a8ab0' : '#ffffff');
            }
            if (b.phase === 'pull') {
              g.save();
              g.globalAlpha = .5;
              for (let i = 0; i < 8; i++) {
                const a = i * Math.PI / 4 + b.t * 3;
                const r0 = 24 - ((b.t * 40 + i * 3) % 14);
                pixelLine(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * (r0 - 6), cy + Math.sin(a) * (r0 - 6), '#c8c8ff', 1);
              }
              g.restore();
            }
            const ring = (rx, ry, a, color, half = 0) => {
              const pts = [];
              for (let i = 0; i <= 14; i++) {
                const q = i / 14 * Math.PI * 2;
                const lx = Math.cos(q) * rx;
                const ly = Math.sin(q) * ry;
                if (half && Math.sign(Math.sin(q)) !== half && Math.sin(q) !== 0) continue;
                pts.push([cx + lx * Math.cos(a) - ly * Math.sin(a), cy + lx * Math.sin(a) + ly * Math.cos(a)]);
              }
              if (pts.length > 2) fillPoly(pts, color);
            };
            if (b.phase === 'pull') {
              const r = 14 + Math.round(Math.sin(b.t * 18) * 3) - Math.round(b.t * 6);
              g.save();
              g.globalAlpha = .3;
              pixelCircle(cx, cy, r, '#3a3a60');
              g.globalAlpha = .15;
              pixelCircle(cx, cy, r + 10, '#1a1a30');
              g.restore();
              for (let i = 0; i < 7; i++) {
                const a = i * Math.PI * 2 / 7 + b.t * 5;
                const d = 7 + ((b.t * 70 + i * 6) % 16);
                rect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2, 1, '#c8c8ff');
              }
            }
            // Two broken, rotating rings made from tiny black sprite segments around the event horizon.
            const blackSpriteRing = (rx, ry, angle, phase, count) => {
              for (let i = 0; i < count; i++) {
                if ((i + Math.floor(b.age * 18)) % 13 === 0) continue;
                const q = i / count * Math.PI * 2 + phase;
                const lx = Math.cos(q) * rx;
                const ly = Math.sin(q) * ry;
                const sx = cx + lx * Math.cos(angle) - ly * Math.sin(angle);
                const sy = cy + lx * Math.sin(angle) + ly * Math.cos(angle);
                const width = i % 5 === 0 ? 3 : 2;
                rect(sx - width / 2, sy - 1, width, 2, '#303047');
                rect(sx - width / 2, sy, width, 1, '#05050a');
                if (i % 4 === 0) rect(sx, sy - 1, 1, 1, '#55556d');
              }
            };
            g.save();
            g.globalAlpha = .92;
            blackSpriteRing(13, 4.5, b.age * .25, b.age * 1.15, 24);
            blackSpriteRing(17, 5.5, -.72 - b.age * .17, -b.age * .9, 30);
            g.restore();
            // Tier 1: a wider ring. Tier 2: two crossed rings. Tier 3: a white corona.
            const tier = b.tier || 0;
            const tilt = b.age * 2.4;
            const rr = 9 + (tier >= 1 ? 2 : 0);
            if (tier >= 3) {
              g.save();
              g.globalAlpha = .35 + .15 * Math.sin(b.age * 12);
              pixelCircle(cx, cy, 8, '#c8c8ff');
              g.restore();
            }
            ring(rr, 3, .5, '#6a6ab0');
            ring(rr - 1, 2.2, .5, '#2a2a50');
            if (tier >= 2) ring(rr, 3, -.6 + tilt * .3, '#6a6ab0');
            pixelCircle(cx, cy, 5, '#e8e8ff');
            pixelCircle(cx, cy, 4, '#06060c');
            ring(rr, 3, .5, '#8a8ad0', 1);
            for (let i = 0; i < 3; i++) {
              const a = tilt + i * 2.09;
              rect(cx + Math.cos(a) * 7, cy + Math.sin(a) * 3.5 - 1, 1, 1, '#ffffff');
            }
          } else if (b.kind === 'enemy' && b.tar) {
            // Tar glob: a ragged lump that tumbles, trailing a thread of its own ooze.
            const cx = b.x + b.w / 2 - cam;
            const cy = b.y + b.h / 2;
            const a0 = b.age * 6;
            const lump = (r, color) => fillPoly(Array.from({ length: 7 }, (_, i) => {
              const a = a0 + i * Math.PI * 2 / 7;
              const rr = r * (1 + .3 * Math.sin(i * 2.7 + b.age * 9));
              return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
            }), color);
            g.save();
            g.globalCompositeOperation = 'lighter';
            g.imageSmoothingEnabled = true;
            g.globalAlpha = .3;
            g.drawImage(lightSprite('#a86aff'), cx - 10, cy - 10, 20, 20);
            g.restore();
            g.imageSmoothingEnabled = false;
            lump(5, '#05040a');
            lump(3.4, '#1d1830');
            // Violet veins and a blinking core.
            pixelLine(cx - 2, cy - 1, cx + 1, cy + 2, '#6d5486', 1);
            pixelLine(cx + 2, cy - 2, cx, cy, '#6d5486', 1);
            rect(cx - 1, cy - 1, 2, 2, Math.floor(b.age * 10) % 2 ? PAL.alien : '#f0e4ff');
            const ux = Math.sign(b.vx) || 0;
            rect(cx - ux * 4 - 1, cy - Math.sign(b.vy || 1) * 3, 1, 2, '#12101c');
          } else if (b.kind === 'enemy' && b.wave) {
            // Shockwave: a crest of torn floor plating rolling along the active deck surface.
            const cx = b.x + b.w / 2 - cam;
            const waveY = b.waveY || FLOOR;
            const dir = Math.sign(b.vx) || 1;
            const ph = Math.floor(b.age * 20) % 3;
            g.save();
            g.globalAlpha = .4;
            pixelCircle(cx, waveY - 4, 9, '#ff7a3d');
            g.restore();
            fillPoly([[cx - dir * 8, waveY], [cx + dir * 7, waveY], [cx + dir * 4, waveY - 9 - ph], [cx - dir * 2, waveY - 6]], '#0a1425');
            fillPoly([[cx - dir * 6, waveY], [cx + dir * 5, waveY], [cx + dir * 3, waveY - 7 - ph], [cx - dir * 1, waveY - 4]], '#6d8191');
            rect(cx + dir * 2, waveY - 8 - ph, 2, 2, '#ffd27a');
            for (let i = 1; i < 4; i++) rect(cx - dir * (6 + i * 4), waveY - 2 - (i + ph) % 3, 2, 2, '#4a5a6c');
          } else if (b.kind === 'enemy' && b.small) {
            // Sentry dart: a black-rimmed needle with a hot tip and a red glow.
            const ux = b.dirX ?? (Math.sign(b.vx) || 1);
            const uy = b.dirY ?? 0;
            const nx = -uy;
            const ny = ux;
            const cx = b.x + b.w / 2 - cam;
            const cy = b.y + b.h / 2;
            const P = (d, off) => [cx + ux * d + nx * off, cy + uy * d + ny * off];
            g.save();
            g.globalCompositeOperation = 'lighter';
            g.imageSmoothingEnabled = true;
            g.globalAlpha = .35;
            g.drawImage(lightSprite('#ff3a2a'), cx - 9, cy - 9, 18, 18);
            g.restore();
            g.imageSmoothingEnabled = false;
            fillPoly([P(7, 0), P(1, 3), P(-7, 2), P(-9, 0), P(-7, -2), P(1, -3)], '#120306');
            fillPoly([P(6, 0), P(1, 1.6), P(-6, 1), P(-7, 0), P(-6, -1), P(1, -1.6)], '#c93a3a');
            fillPoly([P(5, 0), P(2, .7), P(-3, .5), P(-3, -.5), P(2, -.7)], '#ffd27a');
            const [tx, ty] = P(5, 0);
            rect(tx - 1, ty - 1, 2, 1, '#fff4d6');
          } else if (b.kind === 'pulse') {
            rect(x - 2, b.y - 2, b.w + 4, b.h + 4, '#326f74');
            rect(x, b.y, b.w, b.h, PAL.pulse);
            rect(x + 2, b.y + 1, b.w - 4, 2, '#e3ffe5');
          } else if (b.kind === 'enemy') {
            // Robot lance: a long black-rimmed dark-plasma spear with a blood-red body, a white-hot tip,
            // black fins at the back, a blinking eye in the middle and a smouldering halo around it.
            const flick = Math.floor((b.age || 0) * 26) % 2;
            const ux = b.dirX ?? (Math.sign(b.vx) || 1);
            const uy = b.dirY ?? 0;
            const nx = -uy;
            const ny = ux;
            const cx = b.x + b.w / 2 - cam;
            const cy = b.y + b.h / 2;
            const P = (d, off) => [cx + ux * d + nx * off, cy + uy * d + ny * off];
            g.save();
            g.globalCompositeOperation = 'lighter';
            g.imageSmoothingEnabled = true;
            g.globalAlpha = .4 + flick * .1;
            g.drawImage(lightSprite('#ff2a1a'), cx - 16, cy - 16, 32, 32);
            g.restore();
            g.imageSmoothingEnabled = false;
            g.save();
            g.globalAlpha = .22;
            pixelCircle(cx, cy, 8 + flick, '#4a0a10');
            g.restore();
            fillPoly([P(11, 0), P(3, 5), P(-10, 4), P(-16, 0), P(-10, -4), P(3, -5)], '#120306');
            fillPoly([P(9, 0), P(2, 3.5), P(-9, 2.5), P(-13, 0), P(-9, -2.5), P(2, -3.5)], '#7a1f22');
            fillPoly([P(8, 0), P(2, 2), P(-6, 1.5), P(-9, 0), P(-6, -1.5), P(2, -2)], '#d4543a');
            fillPoly([P(7, 0), P(3, 1), P(-3, .5), P(-4, 0), P(-3, -.5), P(3, -1)], '#ffd27a');
            const [tx, ty] = P(8, 0);
            rect(tx - 1, ty - 1, 2, 2, '#fff4d6');
            fillPoly([P(-9, 3), P(-15 - flick, 7), P(-13, 2)], '#120306');
            fillPoly([P(-9, -3), P(-15 - flick, -7), P(-13, -2)], '#120306');
            const [ex, ey] = P(-2, 0);
            rect(ex - 1, ey - 1, 2, 2, Math.floor(b.age * 8) % 3 ? '#ff2a3a' : '#120306');
          } else {
            rect(x, b.y, b.w, b.h, PAL.warm);
            rect(x + 1, b.y, Math.max(1, b.w - 2), 1, PAL.cream);
          }
        }
      }

      function drawParticles(cam, back) {
        for (const p of game.particles) {
          const behind = p.type === 'smoke' || p.type === 'streak' || p.type === 'ooze';
          if (behind !== back || p.x < cam - 14 || p.x > cam + scene.width + 14) continue;
          const t = clamp(p.life / p.maxLife, 0, 1);
          const x = p.x - cam;
          if (p.type === 'smoke') {
            const r = Math.max(1, Math.round((p.size + p.grow * (1 - t)) / 2));
            g.globalAlpha = .48 * t;
            pixelCircle(x, p.y, r, p.color);
            if (t > .6) {
              g.globalAlpha = .4 * t;
              pixelCircle(x, p.y, Math.max(1, r - 2), p.inner || '#9a5a44');
            }
          } else if (p.type === 'streak') {
            g.globalAlpha = .7 * t;
            for (let i = 0; i < p.len; i++)
              rect(x - p.ux * i - p.size / 2, p.y - p.uy * i - p.size / 2, p.size, p.size, i < 2 && !p.plain ? '#ffc4b4' : p.color);
          } else if (p.type === 'ooze') {
            g.globalAlpha = .85 * t;
            rect(x - p.size / 2 - Math.round((1 - t) * 2), p.y, p.size + Math.round((1 - t) * 4), 1, p.color);
          } else if (p.type === 'part') {
            g.save();
            g.globalAlpha = Math.min(1, t * 3);
            g.translate(Math.round(x), Math.round(p.y));
            g.rotate(p.rot);
            rect(-p.w / 2 - 1, -p.h / 2 - 1, p.w + 2, p.h + 2, '#0a1425');
            rect(-p.w / 2, -p.h / 2, p.w, Math.ceil(p.h / 2), p.colors[0]);
            rect(-p.w / 2, 0, p.w, Math.floor(p.h / 2), p.colors[1]);
            if (p.colors[2]) rect(-p.w / 2 + 2, -p.h / 2 + 2, Math.max(1, p.w - 4), 2, p.colors[2]);
            g.restore();
          } else if (p.type === 'chunk') {
            g.globalAlpha = Math.min(1, t * 3);
            rect(x - p.size / 2, p.y - p.size / 2, p.size, p.size, p.color);
          } else if (p.type === 'twinkle') {
            const on = Math.sin(t * 40 + x) > 0;
            g.globalAlpha = t;
            rect(x, p.y, 1, 1, '#ffffff');
            if (on) { rect(x - 1, p.y, 3, 1, p.color); rect(x, p.y - 1, 1, 3, p.color); }
          } else if (p.type === 'zig') {
            g.globalAlpha = t * 1.2;
            const d = p.size;
            pixelLine(x, p.y, x + d * .5, p.y - d * .4, p.color, 1);
            pixelLine(x + d * .5, p.y - d * .4, x + d, p.y + d * .3, p.color, 1);
          } else if (p.type === 'ring') {
            g.globalAlpha = t;
            const r = Math.round(p.size * (1 - t) + 2);
            for (let a = 0; a < 16; a++) rect(x + Math.cos(a * Math.PI / 8) * r, p.y + Math.sin(a * Math.PI / 8) * r, 1, 1, p.color);
          } else if (p.type === 'blast') {
            const len = p.len * (.55 + .45 * t);
            const spread = p.spread * (.45 + .55 * t);
            g.save();
            g.globalAlpha = .86 * t;
            g.translate(Math.round(x), Math.round(p.y));
            g.rotate(p.angle);
            fillPoly([[0, -1], [len * .48, -spread * .34], [len, 0], [len * .48, spread * .34], [0, 1]], '#75601a');
            fillPoly([[1, -1], [len * .5, -spread * .23], [len * .82, 0], [len * .5, spread * .23], [1, 1]], '#ffe95a');
            fillPoly([[2, -.6], [len * .43, -spread * .1], [len * .68, 0], [len * .43, spread * .1], [2, .6]], '#fff7b0');
            rect(2, -1, 2, 2, '#ffffff');
            g.restore();
          } else if (p.type === 'flash') {
            const r = Math.round(2 + p.size * (1 - t));
            const d = Math.round(r * .7);
            g.globalAlpha = t;
            rect(x - r, p.y, r * 2 + 1, 1, p.color);
            rect(x, p.y - r, 1, r * 2 + 1, p.color);
            for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rect(x + sx * d, p.y + sy * d, 1, 1, p.color);
            if (t > .45) rect(x - 1, p.y - 1, 3, 3, '#ffffff');
          } else {
            g.globalAlpha = t;
            rect(x, p.y, p.size, p.size, p.color);
          }
        }
        g.globalAlpha = 1;
      }

      function drawForeground(cam) {
        rect(0, 19, scene.width, 2, T('#0b1729'));
        rect(0, 21, scene.width, 1, T('#43546d'));
        for (const s of game.ground) {
          const x = Math.max(s.x - cam, -2);
          const right = Math.min(s.x + s.w - cam, scene.width + 2);
          if (right <= x) continue;
          rect(x, scene.height - 5, right - x, 5, T('#08101e'));
          rect(x, scene.height - 5, right - x, 1, T('#24344b'));
        }
      }

      // Numeric health readout is deliberately limited to the dev test room, so hit counts can be
      // compared without adding combat HUD noise to the normal run.
      function drawTestEnemyHealth(e, cam) {
        const maxHp = Math.max(1, e.maxHp || SPECIES[e.species]?.hp || 1);
        const currentHp = Math.max(0, e.hp);
        const shownHp = Number.isInteger(currentHp) ? currentHp : currentHp.toFixed(1);
        const ratio = clamp(e.hp / maxHp, 0, 1);
        const box = enemyBox(e);
        const width = Math.max(24, Math.min(54, Math.round(box.w)));
        const x = Math.round(box.x + box.w / 2 - width / 2 - cam);
        const y = Math.max(26, Math.round(box.y - 10));
        rect(x - 1, y - 2, width + 2, 5, '#0b0814');
        rect(x, y - 1, width, 3, '#31405a');
        if (ratio > 0) rect(x, y - 1, Math.max(1, width * ratio), 3, ratio > .5 ? '#7ff0e0' : '#ff8a7a');
        label(`${shownHp}/${maxHp}`, x + width / 2, y - 3, '#fff6dc', 5, 'center');
      }

      function drawWorld() {
        const cam = Math.round(camera);
        let shakeX = 0;
        let shakeY = 0;
        worldLabels.length = 0;
        g.save();
        const pauseTitleBg = mode === 'paused' && urlParams.get('ui') !== 'classic';
        const indexBg = indexOpen && urlParams.get('ui') !== 'classic';
        if (mode === 'catalog' || TITLE_MODES.has(mode) || mode === 'lift' || pauseTitleBg || indexBg) {
          if (mode === 'catalog') (mobCatalog && ELDRITCH.catalog ? ELDRITCH.catalog : heroCatalog ? drawHeroCatalog : uiCatalog ? drawUiCatalog : drawCatalog)();
          else if (mode === 'lift') drawLiftScene();
          else if (pauseTitleBg || indexBg) {
            // Build 41-42/69: pause + Index show the main-menu backdrop (space, planet, ship at rest), no logo.
            const savedClock = menuClock;
            menuClock = 3;
            drawTitleScene();
            menuClock = savedClock;
          } else drawTitleScene();
          g.restore();
          presentFrame(0, 0);
          return;
        }
        if (game.shake > 0 && mode === 'playing') {
          shakeX = Math.round((Math.random() - .5) * game.shake * 2);
          shakeY = Math.round((Math.random() - .5) * game.shake * 2);
          g.translate(shakeX, shakeY);
        }
        drawBackground(cam);
        drawFloor(cam);
        drawShipDecor(cam, 'grates');
        dimSet();
        if (game.floor) {
          drawFloorDoors(cam);
          drawNextArrow(cam);
          drawExit(cam);
          drawFloorDrops(cam);
          drawSlotMachine(cam);
          drawCases(cam);
          drawFloorStitch(cam);
        } else if (game.circuit) {
          drawExit(cam);
          drawCircuit(cam);
          drawCircuitDoor(cam);
        } else {
          drawExit(cam);
          drawGate(cam);
          drawUpgrade(cam);
          drawHeals(cam);
        }
        if (game.floor) {
          drawPuddles(cam);
          drawCorpses(cam);
        }
        for (const e of game.enemies) {
          if (!e.alive) continue;
          const hit = e.hitT > 0;
          if (hit) {
            e.hitT -= 1 / 60;
            const k = clamp(e.hitT / (e.hitMax || .12), 0, 1);
            const gun = e.hitGun || 'red';
            const b = enemyBox(e);
            g.save();
            if (gun === 'plasma') {
              const sc = 1 + .14 * k;
              g.translate(b.x + b.w / 2 - cam, b.y + b.h);
              g.scale(sc, sc);
              g.translate(-(b.x + b.w / 2 - cam), -(b.y + b.h));
            } else if (gun === 'void') g.translate(Math.round(-e.hitDir * 2 * k), 0);
            else g.translate(Math.round(e.hitDir * (k > .5 ? 1 : 0)), 0);
            tintColor = gun === 'star' ? RAINBOW[Math.floor(visualTime * 20) % 6] : e.hitColor || '#ffffff';
            tintK = gun === 'arc' ? (Math.floor(visualTime * 30) % 2 ? .85 : .15) : gun === 'acid' ? .5 * k : .8 * k;
          }
          (e.species && SPECIES[e.species]?.design ? drawOverhauledEnemy
            : e.kind === 'walker' ? drawWalker : e.kind === 'slime' ? drawSlime : e.kind === 'sentry' ? drawSentry : e.kind === 'ceiling' ? drawCeilingSlime
              : e.kind === 'boss' ? drawBoss : e.kind === 'drone' ? drawDrone : e.kind === 'ooze' ? drawOoze : drawInfected)(e, cam);
          if (e.intent && e.windup > e.windupMax * .55 && e.kind !== 'boss') {
            // Incoming: a bright bang above the head for the first part of every windup.
            const b = enemyBox(e);
            const bx = Math.round(b.x + b.w / 2 - cam);
            const by = Math.round(b.y) - 10 - Math.round(Math.sin(visualTime * 20) * 1.5);
            const tar = e.kind === 'slime' || e.kind === 'ceiling';
            rect(bx - 3, by - 7, 7, 10, '#0b0814');
            rect(bx - 2, by - 6, 5, 8, tar ? PAL.alien : '#ff5a64');
            rect(bx - 1, by - 5, 3, 4, '#ffffff');
            rect(bx - 1, by + 1, 3, 1, '#ffffff');
          }
          if (hit) {
            tintK = 0;
            tintColor = null;
            const b = enemyBox(e);
            g.globalCompositeOperation = 'lighter';
            g.imageSmoothingEnabled = true;
            g.globalAlpha = clamp(e.hitT / (e.hitMax || .12), 0, 1) * .3;
            g.drawImage(lightSprite(e.hitColor || '#ffffff'), b.x + b.w / 2 - b.h - cam, b.y + b.h / 2 - b.h, b.h * 2, b.h * 2);
            g.restore();
            g.imageSmoothingEnabled = false;
          }
          if (dev.on && game.testRoom && e.species) drawTestEnemyHealth(e, cam);
        }
        drawParticles(cam, true);
        drawBullets(cam, false);
        if (game.floor) drawBeams(cam);
        drawDashTrail(cam);
        drawPlayer(cam);
        if (game.floor) {
          drawHeatCharge(cam);
          drawArc(cam);
          drawWeaponOrbs(cam);
          drawDrones(cam);
          drawCrosshair(cam);
        }
        drawBullets(cam, true);
        drawHeadPopups(cam);
        if (game.floor) drawSnapGuide(cam);
        drawParticles(cam, false);
        collectLights(cam);
        drawLights(cam);
        drawForeground(cam);
        if (game.floor) {
          drawDarkRooms(cam);
          drawDarkEyes(cam);
        }
        rect(0, 0, scene.width, 17, T('#0b1020'));
        rect(0, 17, scene.width, 2, T('#35445e'));
        if (game.floor) drawBossBar();
        if (game.hurtFlash > 0) {
          // Red edge pulse on a hit, fading over 0.3s.
          game.hurtFlash -= 1 / 60;
          const a = clamp(game.hurtFlash / .3, 0, 1) * .55;
          g.save();
          for (let i = 0; i < 4; i++) {
            g.globalAlpha = a * (1 - i / 4);
            rect(i * 3, i * 3, scene.width - i * 6, 3, '#ff3a4a');
            rect(i * 3, scene.height - 3 - i * 3, scene.width - i * 6, 3, '#ff3a4a');
            rect(i * 3, i * 3, 3, scene.height - i * 6, '#ff3a4a');
            rect(scene.width - 3 - i * 3, i * 3, 3, scene.height - i * 6, '#ff3a4a');
          }
          g.restore();
        }
        if (game.floor && urlParams.get('dev') === '1') {
          const room = game.floor.rooms[game.floor.active];
          const A = aggression(room.diff);
          label(`${DECKS[run.deck].name} F${run.floor + 1} R${game.floor.active + 1} ${room.name} ${Math.round(room.diff * 100)}%  BASIC ${Math.round(bandedDifficulty('robot', room.diff) * 100)}% MOD ${Math.round(bandedDifficulty('ceiling', room.diff) * 100)}% HARD ${Math.round(bandedDifficulty('warden', room.diff) * 100)}%  SEED ${run.seed}`, 6, 12, '#7ff0e0', 5);
        }
        g.restore();
        presentFrame(shakeX, shakeY);
      }

      function presentFrame(shakeX, shakeY) {
        // Integer-zoom blit: each game pixel is exactly z×z device pixels (uniform, crisp). The scene is
        // sized up to whole rows/columns in resize, so this fills the screen edge-to-edge with NO letterbox;
        // the few rows below the floor are rendered as ground, and any sub-zoom overflow is clipped.
        const z = Math.max(1, Math.floor(canvas.height / BASE_H));
        const dw = scene.width * z, dh = scene.height * z;
        const ox = Math.round((canvas.width - dw) / 2), oy = 0;
        screen.imageSmoothingEnabled = false;
        screen.drawImage(scene, 0, 0, scene.width, scene.height, ox, oy, dw, dh);
        textContext.clearRect(0, 0, textCanvas.width, textCanvas.height);
        textContext.textBaseline = 'alphabetic';
        for (const item of worldLabels) {
          const x = Math.round((item.x + shakeX) * z + ox);
          const y = Math.round((item.y + shakeY) * z + oy);
          textContext.font = `800 ${Math.max(9, Math.round(item.size * z))}px ${fontFamily}`;
          textContext.textAlign = item.align;
          textContext.globalAlpha = item.alpha ?? 1;
          textContext.fillStyle = '#081324';
          textContext.fillText(item.text, x + Math.max(1, Math.round(dpr)), y + Math.max(1, Math.round(dpr)));
          textContext.fillStyle = item.color;
          textContext.fillText(item.text, x, y);
        }
        textContext.globalAlpha = 1;
      }

      function frame(now) {
        const dt = lastFrame ? Math.min((now - lastFrame) / 1000, .05) : 0;
        lastFrame = now;
        if (window.innerWidth !== cssW || window.innerHeight !== cssH || Math.min(2, window.devicePixelRatio || 1) !== dpr) resize();
        if (cssW > 0 && cssH > 0) {
          visualTime += dt;
          if (!planetTex.ready) buildPlanetRows(10);
          const pad = pollGamepad();
          syncBoot();
          if (boot.stage) {
            accumulator = 0;
            updateBoot(dt);
          } else {
            if (mode === 'playing') {
              accumulator += dt;
              let steps = 0;
              while (accumulator >= STEP && steps < 3 && mode === 'playing') {
                update(STEP, pad);
                accumulator -= STEP;
                steps++;
              }
              if (steps === 3) accumulator = 0;
            } else accumulator = 0;
            if (mode === 'lift') updateLift(dt);
            if (TITLE_MODES.has(mode)) updateTitle(dt);
            if (TITLE_MODES.has(mode)) drawLogo(visualTime);
            if (mode === 'paused') drawPauseLogo(visualTime);
            drawWorld();
            if (indexOpen) renderIndexDetail();
            if (!ui.hud.hidden) drawHudMeters(dt);
          }
          Sound.update(dt, boot.phase !== 'done' ? 'off' : musicState());
        }
        requestAnimationFrame(frame);
      }

      game = makeGame();
      resize();
      camera = clamp(game.player.x - scene.width * .4, 0, Math.max(0, WORLD_W - scene.width));
      if (catalogMode) {
        measureCatalog();
        canvas.addEventListener('pointerdown', () => {
          const pages = ELDRITCH.catalogPages ? ELDRITCH.catalogPages() : 1;
          catalogPage++;
          if (catalogPage >= pages) { catalogPage = 0; deckTheme = THEME_NAMES[(THEME_NAMES.indexOf(deckTheme) + 1) % THEME_NAMES.length]; }
        });
      }
      setMode(catalogMode ? 'catalog' : 'splash');
      syncFullscreenUI();
      requestAnimationFrame(frame);
      // Headless verification hook (only with ?harness=1). Exposes the live internals the smoke
      // harness drives; normal play never sees it. See aurel/tools/smoke.mjs.
      if (urlParams.has('harness')) {
        window.__AUREL__ = {
          BUILD, SPECIES, WEAPONS, PAL, DECKS, GOO_TEMPER,
          get game() { return game; }, set game(v) { game = v; },
          get mode() { return mode; }, set mode(v) { mode = v; },
          get camera() { return camera; }, set camera(v) { camera = v; },
          get visualTime() { return visualTime; }, set visualTime(v) { visualTime = v; },
          get run() { return run; },
          makeGame, newRun, initEnemy, spawnSpecies, enemyDef, generateFloor, aggression,
          update, updateEnemies, updateBullets, updateCorpses, drawWorld, drawBullets,
          damageEnemy, startDeath, burstSpawn, enemyBox, enemyCenter, awakeEnemies, eldPose,
          useStitch, dashTarget, shoot, SNAP_CD, DASH_REACH, EXIT_X, GATE_XS, WORLD_W,
          startTestRoom, setMode, setObjective, dev, Sound, knockBack, startLift,
          spawnReward, caseContents, pickSlot, discardSlot, casePalette,
          get rewardMode() { return REWARD_MODE; }, get caseSilverChance() { return CASE_SILVER_CHANCE; },
          indexEnemyKeys, indexWeaponKeys, enemyStats, weaponStats, enemySecret, weaponSecret, speciesIcon, guideIcon,
          get lift() { return lift; }, set lift(v) { lift = v; },
          get eldritch() { return typeof ELDRITCH !== 'undefined' ? ELDRITCH : null; },
          get mobsClassic() { return typeof MOBS_CLASSIC !== 'undefined' ? MOBS_CLASSIC : false; }
        };
      }
    })();