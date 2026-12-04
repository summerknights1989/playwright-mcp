#!/usr/bin/env python3
"""W7: a stun no longer locks a body, and four looks (patch 30).

Reads  "AUREL APEX 29.html"  ->  writes  "AUREL APEX 30.html".

1  Stun.  A stunned body used to be skipped whole: it could not act, but it also could not fall and
         could not be thrown, so a body zapped in mid-air hung there for the whole second. Now the
         species update runs its physics and returns before its AI: a stunned body still falls, the
         Counter Snap still throws it, its own timers stand still, and it cannot hurt. A body held by
         an Event Horizon stays put (that hold is the orb's own lock).
2  Spark. The streak and tracers behind a pellet are only as long as the pellet has flown, so nothing
         is drawn behind the gun.
3  Heat.  A charged beam (and the Sweep Lance) only shimmers: 1.6px at 96px, not 5px at 56px.
4  Acid. The spiral is gone: a glob flies its lobbed arc and lands where the plain arc does.
5  Red.   The wake behind a bolt, and the faint trace its tail leaves, stop at least 20px short of the
         bolt behind it (at Power 15 they ran into it).

Nothing here changes a damage number or a hit test: the Heat beam still tests the points it draws, the
Acid box is the plain arc, the Red wake is art only, and the Spark tail is art only.

6  W6 decisions (mine to make). The Snap's throw overrides a stun: a stunned body is flung at once and
   falls (1 above), so there is no late throw and no hang. The Horizon's cooldown no longer blocks the
   other gun: the Void's own 1.25 s recharge is kept on the Void alone. The Snap's contact hit is kept
   as it is (the W4 rule: the Counter Snap covers enemy shots only).
"""
from w7lib import Patch

P = Patch(29, 30, 'W7', 'stun physics and four looks')

GUARD = "        if (e.stun > 0) return; // W7: a stun stops a body from acting; the physics above still runs (it falls, the Snap still throws it)"
TIMERS = "        if (!(e.stun > 0)) { // W7: a stun stops a body from acting: its own timers stand still while the physics below still runs"

# ---------------------------------------------------------------- 1. stun
P.edit('stun: run the physics, skip the AI', P.replace_block,
       "            if (e.stun > 0) {", 4,
       """            // W7: a stun stops a body from acting, it no longer freezes it. The species update below runs
            // its physics (a stunned body still falls, and the Snap still throws it) and returns before its
            // AI. A body held by an Event Horizon stays put: that hold is the orb's own lock, not a stun.
            if (e.stun > 0) e.stun -= dt;
            if (e.horizon) continue;""")

P.edit('stun: a stunned body cannot hurt', P.replace_line,
       "            if (!(e.spawnGuard > 0) && overlap(p, enemyBox(e))) hurt(p.x + p.w / 2 < e.x ? -1 : 1);",
       "            if (!(e.stun > 0) && !(e.spawnGuard > 0) && overlap(p, enemyBox(e))) hurt(p.x + p.w / 2 < e.x ? -1 : 1); // W7: a stunned body cannot hurt",
       after="            if (!MOBS_CLASSIC && ELDRITCH.update) ELDRITCH.update(e, dt, p);")

# classic roster (updateRobot, updateSlime, updateSentry, updateCeiling, updateBoss)
P.edit('robot: timers stand still', P.replace_block,
       "        e.jumpCd = Math.max(0, e.jumpCd - dt);", 3,
       TIMERS + """
          e.jumpCd = Math.max(0, e.jumpCd - dt);
          e.dropTime = Math.max(0, e.dropTime - dt);
          e.recover = Math.max(0, (e.recover || 0) - dt);
        }""",
       after="      function updateRobot(e, dt, p) {")
P.edit('robot: no AI while stunned', P.insert_before,
       "        const [lo, hi] = robotBounds(e);", GUARD,
       after="      function updateRobot(e, dt, p) {")

P.edit('slime: timers stand still', P.replace_block,
       "        e.jumpCd = Math.max(0, e.jumpCd - dt);", 4,
       """        e.squash = Math.max(0, e.squash - dt * 4);
""" + TIMERS + """
          e.jumpCd = Math.max(0, e.jumpCd - dt);
          e.recover = Math.max(0, e.recover - dt);
          if (!e.intent) e.attackTimer -= dt;
        }""",
       after="      function updateSlime(e, dt, p) {")
P.edit('slime: no AI while stunned', P.insert_before,
       "        const [lo, hi] = robotBounds(e);", GUARD,
       after="      function updateSlime(e, dt, p) {")

P.edit('sentry: no AI while stunned', P.insert_before,
       "        const want = e.intent || e.volley > 0 ? 2 :", GUARD,
       after="      function updateSentry(e, dt, p) {")

P.edit('ceiling: a stun cuts the climb', P.replace_line,
       "        if (e.climb) {",
       """        if (e.climb) {
          if (e.stun > 0) { e.climb = false; e.falling = true; e.vy = 0; return; } // W7: a stun cuts the climb, so it falls like any other body""",
       after="      function updateCeiling(e, dt, p) {")
P.edit('ceiling: no AI while stunned', P.insert_before,
       "        const below = p.y > e.y + H;", GUARD,
       after="      function updateCeiling(e, dt, p) {")

P.edit('boss: no AI while stunned', P.insert_before,
       "        e.awareness = active ? 2 : 0;", GUARD,
       after="      function updateBoss(e, dt, p) {")

# eldritch roster (eldWalker, eldSlime, eldSentry, eldCeiling, eldBoss): the default one
P.edit('eld walker: timers stand still', P.replace_block,
       "        e.jumpCd = Math.max(0, e.jumpCd - dt);", 3,
       TIMERS + """
          e.jumpCd = Math.max(0, e.jumpCd - dt);
          e.dropTime = Math.max(0, e.dropTime - dt);
          e.recover = Math.max(0, (e.recover || 0) - dt);
        }""",
       after="      function eldWalker(e, dt, p) {")
P.edit('eld walker: a stun cuts the thrusters', P.replace_line,
       "        if (sp.hover && e.kind === 'walker') {",
       """        if (sp.hover && e.kind === 'walker' && e.stun > 0 && e.hovering) { e.hovering = false; e.hoverCd = 4; e.vy = 20; } // W7: a stun cuts the thrusters, so it drops
        if (sp.hover && e.kind === 'walker' && !(e.stun > 0)) {""")
P.edit('eld walker: no AI while stunned', P.insert_before,
       "        const [lo, hi] = robotBounds(e);", GUARD,
       after="      function eldWalker(e, dt, p) {")

P.edit('eld slime: timers stand still', P.replace_block,
       "        e.jumpCd = Math.max(0, e.jumpCd - dt);", 5,
       """        e.squash = Math.max(0, e.squash - dt * 4);
""" + TIMERS + """
          e.jumpCd = Math.max(0, e.jumpCd - dt);
          e.recover = Math.max(0, e.recover - dt);
          e.retreatT = Math.max(0, (e.retreatT || 0) - dt);
          if (!e.intent) e.attackTimer -= dt;
        }""",
       after="      function eldSlime(e, dt, p) {")
P.edit('eld slime: a stunned body that hangs stays up', P.insert_after,
       "        if (e.hanging) {",
       "          if (e.stun > 0) return; // W7: a stunned body that hangs stays where it is",
       after="      function eldSlime(e, dt, p) {")
P.edit('eld slime: no apex shot while stunned', P.replace_line,
       "          if (e.leap && (sp.hunter) && !e.apexDone && e.vy > -20) {",
       "          if (e.leap && (sp.hunter) && !e.apexDone && e.vy > -20 && !(e.stun > 0)) { // W7: no apex shot while stunned")
P.edit('eld slime: no AI while stunned', P.insert_before,
       "        const [lo, hi] = robotBounds(e);", GUARD,
       after="      function eldSlime(e, dt, p) {")

P.edit('eld sentry: no AI while stunned', P.insert_before,
       "        const want = e.intent || e.volley > 0 ? 2 :", GUARD,
       after="      function eldSentry(e, dt, p) {")

P.edit('eld ceiling: a stun cuts the climb', P.replace_line,
       "        if (e.climb) { e.grounded = false; e.surface = null; e.y -= 95 * dt;",
       "        if (e.climb) { if (e.stun > 0) { e.climb = false; e.falling = true; e.vy = 0; return; } e.grounded = false; e.surface = null; e.y -= 95 * dt; if (e.y <= CEIL_Y) { e.y = CEIL_Y; e.climb = false; e.hanging = true; } return; } // W7: a stun cuts the climb, so it falls like any other body",
       after="      function eldCeiling(e, dt, p) {")
P.edit('eld ceiling: no AI while stunned', P.insert_before,
       "        const below = p.y > e.y + H;", GUARD,
       after="      function eldCeiling(e, dt, p) {")

P.edit('eld boss: a stun cuts the thrusters', P.replace_line,
       "        if (sp.hover && e.species === 'foreman') {",
       """        if (sp.hover && e.species === 'foreman' && e.stun > 0 && e.hovering) { e.hovering = false; e.hoverCd = 4; e.vy = 30; } // W7: a stun cuts the thrusters, so it drops
        if (sp.hover && e.species === 'foreman' && !(e.stun > 0)) {""")
P.edit('eld boss: no AI while stunned', P.insert_before,
       "        e.awareness = active ? 2 : 0;", GUARD,
       after="      function eldBoss(e, dt, p) {")

# ---------------------------------------------------------------- 2. Spark: nothing behind the gun
P.edit('spark: the streak and tracers start at the muzzle', P.replace_block,
       "            const [sx, sy] = P(-4, 0);", 2,
       """            // W7: nothing is drawn behind the gun. The streak and the tracers are only as long as the pellet
            // has flown since the muzzle, so at the muzzle they have no length and never reach back past Aurel.
            const flown = b.startX === undefined ? 1e9 : Math.hypot(b.x - b.startX, b.y - b.startY) / s;
            if (flown > 4) { const [sx, sy] = P(-4, 0); pixelLine(sx, sy, ...P(-Math.min(7 + pulse, flown), 0), '#d3b53a', 1); }""")
P.edit('spark: the tracer is clipped to the flight', P.replace_line,
       "            const tr = 6 + tier * 3;",
       "            const tr = 6 + tier * 3, back = Math.min(8 + tr, flown), mid = Math.min(8 + tr * .5, flown);")
P.edit('spark: draw what is left of it', P.replace_span,
       "            pixelLine(...P(-8, 0), ...P(-8 - tr * .5, 0), '#ffe95a', 1);",
       "            pixelLine(...P(-8 - tr * .5, 0), ...P(-8 - tr, 0), '#b89a1a', 1);",
       """            if (back > 8) {
              pixelLine(...P(-8, 0), ...P(-mid, 0), '#ffe95a', 1);
              g.globalAlpha = .35;
              if (mid < back) pixelLine(...P(-mid, 0), ...P(-back, 0), '#b89a1a', 1);
            }""")
P.edit('spark: the white-hot tracer too', P.replace_line,
       "              pixelLine(...P(-8, 0), ...P(-8 - (4 + 10 * pb), 0), '#ffffff', 1);",
       "              if (flown > 8) pixelLine(...P(-8, 0), ...P(-Math.min(12 + 10 * pb, flown), 0), '#ffffff', 1);")

# ---------------------------------------------------------------- 3. Heat: a shimmer, not a snake
P.edit('heat: 1.6px at 96px', P.replace_line,
       "        heat: { amp: 5, wave: 56, taper: 16 },",
       "        heat: { amp: 1.6, wave: 96, taper: 16 },      // W7: a charged beam only shimmers (was 5px at 56px: it snaked); a tap stays straight")

# ---------------------------------------------------------------- 4. Acid: a lob, not a spiral
P.edit('acid: no spiral', P.replace_line,
       "        acid: { amp: 2.5, span: 4, wave: 72, fade: 7 },",
       "        acid: { amp: 0, span: 0, wave: 72, fade: 7 },  // W7: no spiral (was 2.5 + 4px by power): the glob flies its lobbed arc and lands on it")
P.edit('acid: why', P.replace_block,
       "              // W2b: the glob spirals wider as it flies (full depth at 40% of its range) and straightens to land.", 3,
       """              // W2b: the glob spirals wider as it flies and straightens to land. W7: the spiral is gone
              // (amp 0): the box is the plain lobbed arc, which lands and leaves its puddle exactly there.""")

# ---------------------------------------------------------------- 5. Red: the wake stops short of the next bolt
P.edit('red: the bolt knows the gap behind it', P.replace_line,
       "            trail: 12 + Math.min(16, Math.round((P - 1) * 1.15)), life: range / speed + .05, startX: x, startY: y, range, surface: reach.surface, age: 0, kind: 'red',",
       "            trail: 12 + Math.min(16, Math.round((P - 1) * 1.15)), life: range / speed + .05, startX: x, startY: y, range, surface: reach.surface, age: 0, kind: 'red',\n            gap: speed * .15 / fireRateMul(), // W7: the distance to the bolt behind it")
P.edit('red: the wake ends 20px before the next bolt', P.replace_line,
       "            const wake = 10 + tier * 5;",
       """            const wake = 10 + tier * 5;
            // W7: the wake stops short of the bolt behind. That bolt's tip is (gap - 5)px behind this centre,
            // so the line ends at least 20px before it (a .15 s cooldown is ten steps at 60 fps, so the real
            // gap is a little wider): at Power 15 the wake and the tail's trace used to run into the next bolt.
            const gap = b.gap || Math.hypot(b.vx, b.vy) * .15, wakeEnd = Math.min(trail + 1 + wake, gap - 25);""")
P.edit('red: draw to that end', P.replace_line,
       "            for (let d = Math.ceil(trail) + 2; d <= trail + 1 + wake; d++) {",
       "            for (let d = Math.ceil(trail) + 2; d <= wakeEnd; d++) {")
P.edit('red: fade over the length it has', P.replace_line,
       "              const k = 1 - (d - trail - 2) / wake;",
       "              const k = 1 - (d - trail - 2) / Math.max(1, wakeEnd - trail - 2);")

P.edit('red: the tail trace stops there too', P.replace_block,
       "          game.particles.push({ type: 'streak', x: tx, y: ty, ux, uy, len: 10, vx: 0, vy: 0,", 2,
       """          // W7: the trace stops short of the bolt behind, like the drawn wake. It is left where the tail was
          // and lives only as long as it stays inside the wake's end (gap - 25 behind the bolt's centre).
          const speed = Math.hypot(b.vx, b.vy) || 1, room = (b.gap || speed * .15) - 25 - tail - 10, life = Math.min(.14, room / speed);
          if (life > 0) game.particles.push({ type: 'streak', x: tx, y: ty, ux, uy, len: 10, vx: 0, vy: 0,
            life, maxLife: life, color: PAL.danger, size: b.w >= 7 ? 2 : 1 });""")

# ---------------------------------------------------------------- 6. W6 decision: the Horizon's cooldown
# The Void's recharge (1.25 s) was longer than its own hold, so after a swap nothing but the Arc could land
# inside the hold. The recharge is now kept on the Void alone: the orb still cannot be re-fired for 1.25 s,
# but the other gun waits only the swap's own .15 s.
P.edit('void: the recharge is the Void\'s own', P.replace_line,
       "          p.fireCd = 1.25;",
       """          p.fireCd = .15; // W7: the orb no longer blocks the other gun (the swap's own .15s)
          p.voidCd = 1.25; // W7: the Void's own recharge is unchanged; it is kept on the Void alone""")
P.edit('void: charge on that clock', P.insert_after,
       "        if (p.weapon === 'void') {",
       "          const ready = p.fireCd <= 0 && !(p.voidCd > 0); // W7: the Void charges and fires on its own recharge")
P.edit('void: charge start', P.replace_line,
       "          if (fire && !locked && (p.charge > 0 || p.fireCd <= 0)) {",
       "          if (fire && !locked && (p.charge > 0 || ready)) {",
       after="        if (p.weapon === 'void') {")
P.edit('void: release', P.replace_line,
       "            if (!locked && p.fireCd <= 0) { p.voidCh = p.charge; fireGun('void'); p.voidCh = 0; }",
       "            if (!locked && ready) { p.voidCh = p.charge; fireGun('void'); p.voidCh = 0; }")
P.edit('void: the recharge runs down', P.replace_line,
       "        p.fireCd = Math.max(0, p.fireCd - dt * fireRateMul());",
       """        p.fireCd = Math.max(0, p.fireCd - dt * fireRateMul());
        p.voidCd = Math.max(0, (p.voidCd || 0) - dt * fireRateMul()); // W7: the Void's own recharge""")
P.edit('void: the test room starts clean', P.replace_line,
       "        if (game.testRoom) { p.heat = 0; p.overheated = false; p.overheatTime = 0; p.fireCd = 0; }",
       "        if (game.testRoom) { p.heat = 0; p.overheated = false; p.overheatTime = 0; p.fireCd = 0; p.voidCd = 0; }")

P.write(min_markers=25)
