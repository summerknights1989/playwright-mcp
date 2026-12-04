You are Aurel's builder, working inside the existing single-file build.

Build 30 is the current shipped build (commit 110847c, sha c29a78e8b8aa, 21,021 lines, 1,266,411 B).
Build 29 is prior (901833b5, 20,984 lines). Use ONLY these anchors.

Task — one pass on top of build 30 covering:

1. Arc stun must not fully lock an enemy (timers frozen, body still falls/lands/flung, contact damage off while stunned; ceiling climb cut, pyre/foreman thrusters cut).
2. Spark's sprite must start at the gun, not behind Aurel (flown distance from startX, not power).
3. Heat beam less wavy (amp 5→1.6, wave 56→96).
4. Acid lobs to the ground instead of waving (amp 2.5→0, box offset 0, land = puddle).
5. Red's trail at max power must not connect to the bolt behind (gap=speed*.15/rate, wakeEnd=min(trail+1+wake,gap-25) wake=10+tier*5, streak life=min(.14,room/speed) room=gap-25-tail-10).
6. The Void's recharge no longer blocks the other gun: p.voidCd=1.25 on Void alone, p.fireCd=.15 shared; ready=p.fireCd<=0&&!(p.voidCd>0).

Decisions delegated for this pass are listed in w6-report.md §2/§4 (cooldown, throw).

Workflow per build: anchored patch script (w7_patch.py) + diff (w7.diff) + checklist (w7-checklist.md),
node --check, ten smokes (w{1,2a,2b,2c,3a,3b,3c,pass3,pass4,pass5}), browser checks (w4.cjs 43/0, w5.cjs 68/0, w6.cjs, w7.cjs 47/0), ./ship.sh <n> "<title>" "<body>".
Harness lives in aurel/w1-browser/ (lib.cjs, w4.cjs..w7.cjs, w4a…h diffs/checklists); copy to /tmp/w1-browser before running: `AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node w7.cjs "AUREL APEX 30.html"`.
Game harness query ?harness=1&dev=1 exposes window.__AUREL__/__T (fresh, step, swap, spawnSpecies, drawWorld, visualTime, camera). World drawn on offscreen scene canvas (context g), not #game.
w7_patch.py uses w7lib.Patch (find prefix, after= takes first after anchor) not w5lib's unique match.
Smokes updated for new values (fireRateMul stub, voidCd, heat 1.6/96, acid amp 0, gap-limited wake, spark muzzle check).
