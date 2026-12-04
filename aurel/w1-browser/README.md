# Real-browser harness (W1 and later)

Runs the real game in headless Chromium through the game's own `?harness=1` hook.

    mkdir -p /tmp/w1-browser && cd /tmp/w1-browser
    npm install --prefix /tmp/w1-browser playwright-core @sparticuz/chromium
    AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node real.cjs   # hits-to-kill + sustained DPS, writes real.json
    AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node shots.cjs  # Index card screenshots
    AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node curve.cjs  # curved shots at 4x, writes curves.json

`AWS_EXECUTION_ENV` makes the package unpack its bundled libraries. `lib.cjs` launches with `--disable-gpu`:
the package's swiftshader flags make page screenshots hang, and the game is canvas 2D.

`real.cjs` takes the game file as its first argument and the output folder as its second (`W1_GAME`
and `W1_SHOTS` do the same). `curve.cjs` and `look.cjs` take any number of game files and take their
output folder from `W2A_SHOTS` / `W3A_OUT`: a second argument to `curve.cjs` is read as another game
file, not as a folder. `W1_LIB` points at `lib.cjs`. All of them load `lib.cjs` from `/tmp/w1-browser`
by default, so copy this folder there after a reset.

`real.cjs` steps the real `update()` at 1/60 s with fire held, against a RIVET HOUND (100 HP) level with the
player. The floor level shifts per level, so it is read from the grounded player (`p.y + p.h`), not
hard-coded. Since W2a the player is invulnerable for the whole run: otherwise the hound's contact hits knock
the player up and cost a Power level, and the numbers move a few percent from run to run.
`W1_GUNS=red,heat,spark`, `W1_DISTS=60,100`, `W1_POWERS=1,15` narrow the grid.

`real.cjs` reports `bullets` (the player's shots in that row), `enemyShots` (the hound's own bursts),
`hitSteps` and `drift` (how far the hound moved inside a step: hits are tested against that position, which
is the main source of run-to-run jitter). `W1_VERBOSE=1` prints those columns.

`curve.cjs` stops the game's own frame loop, steps it by hand, and copies a 4x zoom of the game canvas for
each shot (a shot can ask for its own crop and zoom, e.g. Acid and Arc at 8x). It is run on two builds to
get a before/after pair. `-trace` frames add the plain path, the box centre on every step and the boxes.
`W2C_SHOTS=plasma-p15,void-p15` limits the run to some shots.

Since W3a `real.cjs` can be made repeatable, to compare two builds that should differ only in looks:
`W1_SEED=1` replaces `Math.random` with a seeded generator (re-seeded at the start of every row) and
starts every row from `visualTime = 0` (some enemy movement reads that clock; W3b found that without
the reset 13 to 14 rows moved between two runs of the same build), and `W1_DRAW=1` also draws every
step (`A.visualTime += STEP; A.drawWorld()`). With both set, patches 17, 18, 19 and 20 give the same
80 rows on every key.

`look.cjs` (W3) saves the art as the player sees it: one strip per family at Power 1 / 5 / 10 / 15, the
muzzle flash, the moment of a hit, and the Void pull and collapse. `W3A_SHOTS=red,void:pull` limits the
run, `W3A_OUT` is the output folder; frames are named `p<build>-<shot>.png`. W3b added the Heat and Arc
frames (`heat-t0..t3`, `heat-tap`, `heat-charge`, `heat-muzzle`, `heat-hit`, `arc-t0..t3`, `arc-muzzle`,
`arc-free`, `arc-hit`); W3c added the Acid frames (`acid-muzzle`, `acid-muzzle-p1`, `acid-t0..t3`,
`acid-glob-t3`, `acid-glob-t0`, `acid-hit`, `acid-crown`, `acid-puddle`, `acid-burn`, the last three
stopping a few steps after the first `splat` drop appears: `afterHit: { type: 'splat', steps }`);
every shot starts from `visualTime = 0` so two builds show the same frame.

W2c shot options:

- `kind`: the bullet kind when it differs from the weapon key (`rainbow` fires `star` bullets).
- `onion: { every }`: the same window is drawn again every few steps and merged with `lighten`, so one image
  shows the whole path (Plasma's swing, Rainbow's chevrons, Void's corkscrew). These are the `-path-` shots.
- `aim`: the shot is turned as it leaves the muzzle (the game's own aim path is inside its IIFE).
- `gate` / `roomGate`: the test room's exit gate / room 0's gate is moved here and closed for this shot only.
- `afterSplit`: stop a fixed number of steps after a Plasma split, whenever it happens.

## W4: gimmick checks (`w4.cjs`)

`w4.cjs` drives each W4 gimmick through the real game (`?harness=1&dev=1`), one scenario per gimmick, and
prints one line per check. Run it on the build before the gimmick to see the checks fail there.

    AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node w4.cjs "AUREL APEX 28.html"            # every gimmick (43 checks)
    AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x W4=bomb,horizon node w4.cjs "AUREL APEX 28.html"

`W4` takes a comma list of: `counter` (W4a, patch 21), `point` (W4b, 22), `prism` (W4c, 23), `stun` (W4d, 24),
`merge` (W4e, 25), `bomb` (W4f, 26), `lance` (W4g, 27), `horizon` (W4h, 28). It exits 1 if any check fails.

Page helpers (`window.__T`): `fresh({ power, gun, hp })` starts a clean test room with the player at (300,198)
and re-seeds `Math.random` (20240229) so every run and every build sees the same volley; `step(n, fire, pad)`
steps the game's `update()` at 1/60 s with a synthetic pad (`{ jump, down, ... }` for the lance sweep);
`shot(...)` adds an enemy shot; `enemyShots()` counts them. Robots are spawned with
`A.spawnSpecies('robot', x, feetY, room, .6, extra)`; a scenario pins their position between steps where the
geometry matters (robots walk and jump on their own, and a robot in the air when the Void pull starts is
pulled sideways only). The seeded real-loop tables for patches 21 to 28 are in
`../w3-shots/real-seed-21.json` ... `real-seed-28.json`.

## W5: gimmick effect and sound checks (`w5.cjs`)

`w5.cjs` drives each W5 gimmick through the real game (`?harness=1&dev=1`) on three pages: with its
layer on, with `?novfx=<layer>` and with `?nosfx=<layer>`. Effects are counted as particles and as
drawn pixels, sounds as the oscillators and noise sources the hook really creates and as the
`Math.random` numbers it spends (a gimmick sound must spend none). It ends with the dev HUD's LAYERS
row, clicked in the page.

    AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node w5.cjs "AUREL APEX 29.html"                 # 68 checks
    AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x W5=counter,hud node w5.cjs "AUREL APEX 29.html"
    AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x W5_SHOTS=<dir> node w5.cjs "AUREL APEX 29.html"  # also saves w5-<gimmick>-<n>[-off].png

`W5` takes a comma list of: `counter`, `point`, `prism`, `stun`, `merge`, `bomb`, `lance`, `horizon`,
`hud`. On build 28 every one of them fails (20 passed, 48 failed). It exits 1 if any check fails.

Page helpers (`window.__T`): the ones `w4.cjs` uses (`fresh`, `step`, `shot`, `enemyShots`) plus
`sfx` (every sound the game asks for, with its voice count), `clearSfx`, `spent`, `still()` (one
frame from a fixed seed with no shake, so two pages in the same state draw the same picture) and
`region(x, y, w, h)` (the visible canvas's pixels for a rectangle in world coordinates).

`real.cjs` takes `W1_QUERY` (for example `?harness=1&dev=1&novfx=all&nosfx=all`) to run the same
seeded loop with layers off. An all-layers-off run must be compared with the previous build run the
same way: the existing sounds and hit sparks spend random numbers too. The tables for patch 29 are in
`../w3-shots/real-seed-29.json`, `real-seed-28-all-off.json` and `real-seed-29-all-off.json`; the
screenshots of every effect are in `../w5-shots/`.

## W6: gimmick pairings (`w6.cjs`)

`w6.cjs` drives the eight gimmicks two at a time through the real game (`?harness=1&dev=1`), 28 pairs
plus a timing survey (what the swap and the cooldowns allow to meet) and a Snap-contact survey. No game
code is changed. Robots are kept passive, the swap is the real `swapLoadout()`, fire is held the way a
player holds it and the Snap sections run with contact damage live, so every cooldown and every
position is the real one. A line that does not hold is printed as a FINDING (it is either a real
interaction or a check written for the wrong expectation); a `note` is a measurement that is reported
but not judged. The findings on build 29 are written up in `../w6-report.md`.

    AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node w6.cjs "AUREL APEX 29.html"                    # 66 checks + 12 notes
    AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x W6=snap-merge,void-bomb node w6.cjs "AUREL APEX 29.html"
    AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x W6_JSON=<file> node w6.cjs "AUREL APEX 29.html"    # every measurement as JSON

`W6` takes a comma list of section names: `timing`, `snap-contact`, `snap-<gimmick>`,
`lance-<gimmick>`, `void-<gimmick>`, `bomb-<gimmick>`, `stun-<gimmick>`, `merge-<gimmick>`,
`point-<gimmick>`, `prism-<gimmick>` (`gimmick` is one of stun, horizon, bomb, merge, point, lance,
prism). It exits 1 if any check fails. The same 19 findings come out on build 28: none of them is a
regression of patch 29.

## W7: pass 30 — Stun/Spark/Heat/Acid/Red + Void (five user asks + three W6 delegations)

`w7.cjs` drives the five asks and the Void delegation through the real game
(`?harness=1&dev=1`, two rosters for Stun: `eldritch` and `&mobs=classic`).

    AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x node w7.cjs "AUREL APEX 30.html"                 # 47 checks
    AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x W7=stun,red node w7.cjs "AUREL APEX 30.html"
    AWS_EXECUTION_ENV=AWS_Lambda_nodejs22.x W7_SHOTS=<dir> node w7.cjs "AUREL APEX 30.html"  # also saves w7-<section>-<n>.png

`W7` takes a comma list of: `stun`, `spark`, `heat`, `acid`, `red`, `void`. On build 29
25 pass and 22 fail. It exits 1 if any check fails. `install()` (injected into the page)
adds `window.__T` with `fresh`, `step`, `swap`, `fireUntil`, `still`, `region`, `spawn`
and the game's random seed; the Red check reads the offscreen `scene` canvas so
`fillRect` is intercepted on the prototype.

Checks: Stun 30 (frozen-timer stand-still, airborne fling at step 1, contact-damage
disabled, Horizon not flung, ceiling/pyre/foreman drop), Spark 5 (sprite starts at
muzzle, no pixels behind Aurel, per-frame draw bounds), Heat 3 (tap straight, .8/1.6px
shimmer), Acid 4 (plain arc offset 0, parabola .8px, land=puddle 69/95/134px),
Red 4 (gap=speed·.15/rate 68.4px, wake 15px ending 28px before tip, clear-air pixel
run 21px), Void 3 (shared .15s, own 1.25s, other gun 10 steps, Void itself 76).
The patch is `w7_patch.py` (40 edits, 35 `W7` markers), diff `w7.diff`,
checklist `w7-checklist.md`; seeded `real.cjs` vs 29 differs only in 7 Void rows.

