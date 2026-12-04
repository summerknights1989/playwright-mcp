# W7 checklist — AUREL APEX 30 (one pass: Stun, Spark, Heat, Acid, Red + Void)

Build: `AUREL APEX 30.html` from `AUREL APEX 29.html` (21,021 lines, 1,266,411 bytes,
sha256 `c29a78e8b8aa…`, commit pending). Script `w7_patch.py` (40 edits, 35 `W7` markers),
diff `w7.diff` (230 hunks, +≈340/-≈110), browser check `w1-browser/w7.cjs` (47 checks).

Scope: all five user requests plus the three W6 delegations, single pass anchored on
`AUREL APEX 29.html`. No other files changed. The work is cosmetic/physics only;
enemies, damage and sounds unchanged except as noted.

## What the patch does

1. **Stun no longer freezes** (`if (e.stun>0) move` → `if (e.stun>0) e.stun-=dt; if(e.horizon) continue;
   if(!(e.stun>0)&&overlap) hurt`; each walker/slime/sentry/ceiling/boss species block
   wraps timers in `if(!(e.stun>0))` and returns early only after physics: the body still
   falls, lands and can be flung; contact damage disabled while stunned; ceiling climb
   and pyre/foreman thrusters cut on stun so they drop; stun still drops the lance's
   knock-back to .35s.
2. **Spark starts at the gun** (`s` measured from `b.startX`; draw length = flown, not `P`).
3. **Heat shimmers, not snakes** (`CURVE.heat` amp 5→1.6, wave 56→96: full charge 1.6px).
4. **Acid lobs** (`CURVE.acid` amp 2.5→0: plain parabola; collision box offset 0, landX = puddleX).
5. **Red wake stops short** (`gap=speed*.15/fireRateMul()` per bolt; wake `wakeEnd=min(trail+1+wake,gap-25)`
   with `wake=10+tier*5`; tail streak `life=min(.14,room/speed)` with `room=gap-25-tail-10`: 28px
   of clear air before the tip (was inside its glow); 15px wake.
6. **Void's own recharge** (W6 delegation): `p.fireCd=.15; p.voidCd=1.25` on fire, charge/release
   on `ready=p.fireCd<=0&&!(p.voidCd>0)`, `p.voidCd` runs down at `fireRateMul()`, test room
   zeroes it. Other guns fire 10 steps after release (was 75); Void itself still 76.

## Checks (all on the shipped file unless noted)

- [x] Every anchor occurred at least once (40 edits, `w7_patch.py` reports +1/+0 per hunk);
      `node --check` on extracted script: exit 0; brace-depth vs 29: 0 mismatches;
      load probe `load.cjs` → `{build:"game",enemies:18,p:142,hasW7:true}`, 0 page errors.
- [x] `w7.cjs`: **47 passed, 0 failed**, no page errors (stun 30 checks across eldritch/classic,
      spark 5, heat 3, acid 4, red 4 incl. clear-air pixel check, void 3). `w7.cjs` on 29:
      25/22 failed as expected.
- [x] `w7.cjs` screenshots viewed: Spark starts at muzzle, Heat straight with shimmer, Acid
      fan, Red bolts with air between, stun scenes normal (`/tmp/w7/shots/`).
- [x] `w4.cjs` 43/0, `w5.cjs` 68/0, no page errors.
- [x] `w6.cjs` 51 held / 15 findings / 12 notes, no page errors (timing 5/0: other guns 10 steps,
      Void 10; snap-stun 5/1 now airborne from step 1, not 19/60; void-stun 3/0).
- [x] Ten smokes 0 failed: w1 120, w2a 70, w2b 91, w2c 175, w3a 330 (+8 for wake gap), w3b 301,
      w3c 331, pass3 201, pass4 367, pass5 85. Updated smokes fail on 29 (w2a crash, w1 3, etc.).
- [x] `w3a` smoke now checks streak life `room/speed` and no-streak at P15/trail28+gap68.4.
- [x] Real loop `real.cjs` seed 29: 80 rows vs 29 identical except 7 expected Void rows
      (voidFull/voidTap ttk and dps10s): no other regression. Draw off, errors 0.
- [x] Screenshots: `w5-shots` still valid; no new visual regression noted.
- [x] Download page will list build 30; `ship.sh` verifies blob via API.

## Found and fixed while building

1. `w5lib.Patch.find` uniqueness vs `w7lib` first-after-anchor: 4 anchors failed.
2. Slime timer `replace_block` ate `settleRobotPatrol`; fixed anchor, caught by brace-depth.
3. One-line Eldritch climb branch dropped `CEIL_Y` tail; re-appended.
4. `replace_block` on `pixelLine(sx,sy)` left old line with undef `sx/sy`.
5. Void edits reported +0 lines (duplicate anchor); fixed indent.
6. Smokes `fireRateMul` undefined; `redBullet` missing `gap`; wake limit `gap-25`.
7. `w7.cjs` vigil feet 72→124, Acid sorted puddles, Void earliest+step offset.
8. Red wake harness: world vs screen cam, missing gap, offscreen scene canvas, 1x1 rect
   clustering (old streak dots), clear sign; game trace `life>0` not `>=1/60`.
9. Build loads probe vs `node --check`: Prism Burst earlier taught to always probe.

## Not verified (same as W6)

- Sounds by ear; human play-test; touch/mouse/gamepad lance; `curve.cjs`/`look.cjs`;
  preview host; phone tap on GitHub link. Boss stun .15s flinch only; Latch sticks to bosses;
  Snap covers shots only; Point Blank on Spark, Sweep on Heat; Red no gimmick; lance via y.
  Spark pellet touches floor at full power accepted; plasma filament faint in strips accepted.
