# AUREL — GAME_SPEC

Single-file HTML game. Authoring source is split across `src/` parts; `node build.mjs`
concatenates them into the deliverable `AUREL.html`. One `BUILD` constant drives every label.

- **Current build:** 81 — "BOTTOM HUD ADJUSTMENT" (the four requested changes to the bottom HUD: the number
  under PWR is gone, HEAT is centred, the PWR/HEAT captions are larger, and the coins/threats UI is expanded —
  see the Build 81 section below). **Adopted base:** Build 80, the attached `AUREL_build80.html` (commit
  `b9404ea`). B78–B80 arrived as that attachment, so the only detail on record is what the source comments say:
  B78 = the main-menu rail runs down the LEFT of the button column, beside the plates; B80 = bigger HUD type +
  bars, green heart beside HP, plate widened up to 1.3× on height-limited screens; there is no B79 note in the
  source. On top of Build 77 "ONE HUD, ONE SCALE" (kills the recurring phone-squished / tablet-stretched HUD for
  good: the HUD is now **a single fixed-proportion module (design box 640×100, aspect 6.4:1) scaled UNIFORMLY**
  — `layoutHud` contain-fits it into `min(bandW/640, availH/100, 1.3)`, centres it, keeps it bottom-flush below
  the floor, and every internal size (fonts, heart, captions, gaps, paddings) is a **container-query unit
  (`cqw`)** of the plate, so phone/tablet/desktop are pixel-proportionally identical — verified by constant
  font/width and heart/width ratios across five viewports. The old vh-clamped fonts + fill-the-band width and
  the short-screen HUD override block are **deleted**. On short landscape phones (≤480px tall) the floor gap
  trims to ≤8px so the module stays readable; tall screens keep the full 5%. **Main menu: the B76 rail move is
  REVERTED in direction** — the vertical line stays at its original spot and the **button column moves onto
  it** (centred on the rail, clamped clear of the ship's nose); the rail now extends past the button stack so
  it reads as a line the buttons sit on). On top of Build 76 "UNIFIED PHONE/TABLET SCALING" (a dynamic-scaling pass: the **bottom HUD now anchors to
  the rendered floor** — its bottom edge sits flush to the screen edge and its top stays **5% of screen height
  below the floor line**, with the height derived from the real floor position (integer zoom ÷ dpr) so the same
  rule unifies phones, tablets and desktop, clamped to a usable minimum so it never crosses the floor; **How to
  Play fits inside 10% margins** on phones and tablets (an 80%×80% panel, 4×2 landscape / 2×4 portrait, all 8
  tiles scaled to fit with no scrolling); the **main-menu rail runs down the button midline** and the whole menu
  centres on portrait phones; **phone form factors keep the pre-B75 icon/text position** (the B75 right-shift is
  desktop/tablet only); the **pause column width scales with viewport height**; and the **PAUSED wordmark is
  centred** on its canvas midline). On top of Build 75 "HUD REBUILD, GUIDE TILES & INFECTED SPORES" (four UI/VFX passes: the **bottom HUD is
  rebuilt as four columns — 20% / 30% / 30% / 20%** — HP is a **numeric readout** under a heart sigil (no bar
  segments; green heart normally, **red heart + pulsing red plate at 1 HP**), PWR and HEAT each get their own
  bar column, and coins + threats stack centered in the last column; the HUD is **taller but shorter in
  length**, and the touch **Fire/Dash buttons sit further inward** from the screen edges for thumb reach, with
  zero overlap or edge clipping verified on desktop and landscape phones; **How to Play is a proper tile grid**
  with **MOVE & JUMP combined into one tile** (8 taller tiles, big centered pixel icons, clean text); **main &
  pause menu buttons gain left padding** so icons/text lift off the left edge; and the rejected **glyph-ring
  halo is replaced wholesale** — infected units now wear a rising **spore-cloud + glitch-flicker aura** seeded
  per enemy, with no ring at all). On top of Build 74 "GLITCH FIXES & ATTACK-INDICATOR CLEANUP" (four fixes: **a closed door now blocks the
  dash completely** — `dashTarget` clamps at any closed gate with no sealed-door exception and no 14px minimum,
  and the barrier loop's walk-through failsafe is gated to deliberate walking only (`!p.dash && launchTime===0`),
  so neither the dash nor its post-dash momentum slide can penetrate or pass a closed door, even while hugging it;
  **Rivet legs animate smoothly** — the leg/bob cycle is driven by the stable per-enemy `artSeed` and gated on
  actual movement (planted when idle), and the stable seed is extended to **all** clean legion + sentry units so
  their hover bob, hull hum, turret scan, breath and twitch no longer jitter chaotically while moving; **charge
  lanes and aim fans vanish the instant the attack executes** — `drawMachineChargeLane` early-returns once
  `chargeTime>0` and the sentry aim fan is gated on `intent` only, so no telegraph lingers while an enemy is
  attacking). On top of Build 73 "PER-ENEMY CORRUPTION HALOS" (the dotted **halo around every infected mob is no longer
  identical**: each enemy's stable `artSeed` now drives its own halo **spin direction + speed** (with a slow
  wobble), **glyph count**, **glyph motif** (dots+ticks / crosses / dashes), **radius**, **ellipse squash** and
  **anchor offset**, so same-tier infected no longer read as copies of one enemy — verified 6/6 species and 3/3
  same-species instances wear distinct halos. Attack-windup telegraph rings keep the original shared look so
  tells stay readable). On top of Build 72 "RING SIGNATURES, INDEX SCALE & PAUSE FIT" (three targeted fixes: **enemy rings keep
  full 360° coverage but gain direction variety and per-enemy VFX signatures** — each volley rotates by a
  per-enemy spin (seed-parity direction, ±0.42 rad) so consecutive rings spiral instead of repeating, and the
  bullet shape now matches the foe's nature: infected fire **spores**, airborne sentries **wisps**, machines
  **shards**, organics/bosses **orbs**, all in the foe's glow colour with a twin-mote trail and a muzzle
  ring-flash; the **Index scales up another 10%** (outer margins 17%→13.7%, image stage 66→72.6cq); and the
  **pause buttons are taller** so the 26px icons sit fully inside the stepped plates instead of spilling past
  the slanted corners). On top of Build 71 "COMBAT & FIELD FIXES + INDEX SCALE" (nine targeted fixes: the Index frame and its
  inner image stage each **scale up 10%** (outer margins 20%→17%, image stage 60→66cq); **HP drop chance +10
  points** (6%→16%); **omnidirectional rings now cover 360°** — the old player-facing "dodge gap" wedge that
  made ring attacks useless is removed (`eldRing`) and `bossRing` fires its player-facing bullet again;
  **hanging slimes stay pinned to the ceiling** when the field expands (`shiftGameY` skips ceiling-hangers);
  **charge-lane telegraphs freeze** at the dash-start origin instead of sliding with the robot; **burst-flung
  slimes launch farther and away from Aurel** with a brief no-contact guard so close-combat kills don't clip
  him; a **locked-out Aurel can phase back through a sealed entry door from the left side only** (anti-softlock,
  exit doors stay solid); and the **dark-room blackout now reaches the live floor** so no bright band shows at
  the bottom when a room's lights come on. The infected **glyph-ring halo is intentional** (Build 61 corruption
  kit), not a glitch — left as-is). On top of Build 70 "INDEX FRAMING, THREAT ORDER & DEPTH" — the Index frame sits at **20% margins on every
  side** over the menu scene; the enemy list is arranged **by tier, then by threat level within each tier**
  (ascending), with glowing TIER group headers and per-row threat pips. THREAT is now a real 1–5 danger rating
  derived from tier + behaviour flags + HP, not the tier number. The animated image lives in **its own framed
  inner stage with 20% inner margins** (square, gun-colour border, recessed well) so the sprite is no longer
  huge. Buttons, bookmarks, rows and the frame get **depth** — bevel highlights, hard drop shadows, press
  travel — and the **fonts pop** with dark outlines + colour glows. Portrait phones relax only the side margin
  to 5vw (20vw would crush the columns); top/bottom stay 20%. Short landscape screens compact the chrome so
  nothing clips). On top of Build 69 "INDEX MASTER/DETAIL REDESIGN" — the framed **master/detail browser over
  the main-menu scene** with columns **15% / 35% / 50%**: bookmark tab rail (ENEMIES / WEAPONS with pixel icons),
  scrollable name list, and a detail stage showing the **live animated enemy sprite** or a floating weapon icon.
  Enemy detail shows **only THREAT and HP — no dimensions**; weapons show their type tag + DMG/RNG/RATE/HEAT.
  BACK sits upper-right. Secrets stay locked `???` in normal play and reveal in Dev Mode. Reachable from
  main + pause; both render the clean menu backdrop with no logo clash. On
  top of Build 68 "MENU SPACING & EDGE-TO-EDGE BOOT" — the main-menu button
  column now centres in the band **below the AUREL wordmark** with an **equal gap** from the logo to the first
  button and from the last button to the screen edge, so the five-button RESUME state lifts off the bottom;
  the stray **grey horizontal scrollbar** in both menus is gone — the skewed holo buttons overflowed sideways
  and `overflow-y:auto` had silently enabled `overflow-x:auto`; the pause buttons get **roomier even gaps**
  instead of clumping; and the pre-splash **boot layer covers the whole screen** (`100lvh` + canvas sized to its
  own box) so the scene reaches the bottom edge on phones with no gesture-nav black bar. On top of Build 67
  "MAIN MENU INDEX & STYLIZED HOW TO PLAY" — a player-facing **Index** reachable from both
  the main menu and the pause menu catalogs every active enemy and weapon with stats — real procedural sprite
  thumbnails, tier/type, HP/size and a threat bar for enemies; icon, type tag, trait and DMG/RNG/RATE/HEAT for
  guns. Secret guns and dev-only bosses are gated as locked `???` entries in normal play and **all revealed in
  Dev Mode**. The **How to Play** screen is reworked from plain text squares into stylized icon cards with visual
  framing and clean hierarchy, and its stale slot-machine copy is replaced with the drone/case flow. A menu
  **layout guard** keeps the pinned AUREL titlecard clear of the buttons and nothing off-screen on phones. On top
  of Build 66 "HIT DAMAGE = 1 HP" — a hit removes 1 HP on the 10-cell bar, ten hits kill, heals `+2`; and Build 65
  "FLYBY DRONE & REWARD CASES" — drone + tiered reward cases, take-one, `?reward=slot` baseline)
- **Working base:** `base-build50.html` (the uploaded `Aurel CRITICAL 2.html`, Build 50). Kept byte-exact
  in `src/` history; the Build 50 enemy look + movesets remain reachable at `?mobs=classic`.
- **House style:** HEII V21 (`HEII_V21.txt`) — polished procedural neo-retro pixel art, no AI PNG assets.
- **HEII V21 (this update):** adds the unified menu system (§4) as the standing default — main/pause share
  one style, one uncramped single-column layout, and one background art; settings only in Settings; How to
  Play is a menu button; Android/iPhone/PC friendly. Also codifies the Playwright-repo visual path, the
  tier-ladder form-factor rule (Build 58), and table-gated secret content (PANOPTICON). AUREL's existing
  title/pause predate §4 (pause already shares the title backdrop, Build 41–42); a dedicated menu-compliance
  pass is available on request, not yet authorized. Game artifact unchanged by this docs update (BUILD 58).

## Roster target — the grid (now 6 columns × 5 tiers, 27 species keys)

One mob of each category per tier. Categories: **Slime** (done, Builds 53–55), **Sentry** (uninfected air,
done Build 57), **Uninfected robot** (ground; T4/T5 thruster-hover, done Build 57), **Infected robot**
(done Build 61), **Infected sentry** (done Build 61). Build 61 added the two infected columns: the infected
reuse the new robot/sentry silhouettes but are corrupted in color/attacks/aura/details/VFX/SFX, and read
scarier and more ominous than the clean legion. The uninfected sentry column itself stays uninfected.

| Tier | Slime | Sentry (clean) | Robot (clean) | Infected robot | Infected sentry |
|------|-------|----------------|---------------|----------------|-----------------|
| T1 | GRAVE MILK | OCULUS MK.I | RIVET MK.I | **HOLLOW RIVET** | **DIRGE OCULUS** |
| T2 | FEVER APOSTLE | VECTOR MK.II | PISTON MK.II | **GRIEF HUSK** | **SUTURE KITE** |
| T3 | BROOD CHANCEL | PRISM MK.III | BULWARK MK.III | **OSSUARY BULWARK** | **THRENODY PRISM** |
| T4 | SPINE THRONE | HALO MK.IV | REGENT MK.IV (hover) | **PYRE REGENT** (hover) | **REQUIEM HALO** |
| T5 | MOTHER BELOW | PANOPTICON MK.V (dev-only) | MARSHAL MK.V (hover) | **CHIASM ENGINE** (boss, new model) | **VIGIL PANOPTICON** |

27 species keys = the original 20 + 7 new (`husk`, `ossuary`, `pyre`, `dirge`, `threnody`, `requiem`, `vigil`);
`infected`/`infectedSentry` are the overhauled T2 robots/sentries; `amalgam` is the T5 infected boss. The mob
catalog (`?dev=mobs`) now pages 10-per-page (tap advances page, then wraps to the next deck).

## Build 81 — BOTTOM HUD ADJUSTMENT (this pass)

User request, verbatim (sent twice, identical): "AUREL BOTTOM HUD ADJUSTMENT — 1. Remove the numerical below
PWR. 2. Center the HEAT text. 3. Larger HEAT and PWR text on the HUD. 4. Expand the smaller UI to utilize
space, because the coins and threats UI is too small on mobile."

Base: Build 80 (the attached `AUREL_build80.html`, adopted as commit `b9404ea`). Scope: the bottom HUD only.

**What changed**

1. **The number under PWR is gone** in the v44 HUD (`body.ui-v44 #hud #powerValue { display: none }`).
   `syncHud` still writes it, so the `?ui=classic` baseline keeps its number (verified `display=block`,
   text `"01"`), and the meter keeps `role="meter"` + `aria-valuenow`/`aria-valuetext`, so the value is still
   exposed to assistive tech. Three dead `#powerValue` size rules from earlier builds went with it.
2. **HEAT is centred** — and so is PWR, so the pair matches. `.hud-pwr-head` / `.hud-heat-head` are single
   centred rows with an equal `min-height: 28u`, so both bars keep one top edge. Off-centre 0px at all five
   viewports; `OVERHEAT` / `COOL` are centred the same way.
3. **Larger PWR/HEAT captions**: `max(10px, 20u)` (was `max(8px, 14u)`).
4. **Coins + threats expanded**: one type scale — coins `30u` (was 26u), threats `20u` (was 13u), long threats
   `16u`. Both boxes fill the side column (width 100%; the caption box takes the height the coins box does not
   use), so the coins box can no longer be pushed out of the plate.
   **Column split 20/28/28/24** (was 20/30/30/20). The caption box is width-limited, so at the old 20% the
   long captions came out *smaller* than B80 on tablets (11.4 vs 12.9px); the split is what makes every
   caption larger than B80 on every play viewport. It is one value (`grid-template-columns` in the Build 81
   block) if the bars should keep 30% each — they are 8% shorter (210px vs 228px on desktop).

**Fitting rules** (the part that needed care)

- The objective caption sizes itself to its box: at most one line (`16cqw` of the box) for short captions, two
  lines (`11cqw`) for long ones, and never taller than the box's padding box (`--obj-h`, measured by
  `layoutHud` *after* the plate has its new size). The 8px/7px legibility floors yield when even they would
  not fit, so a caption is never clipped.
- `11cqw` is set by word wrapping, not total width: the longest caption's first two words ("INSPECT SEALED")
  need ~12.4cqw on one line, and 13cqw already wraps it to three lines (caught by the harness's
  `lines <= 2` assert).
- Long captions (> 10 chars) go through one writer, `setObjective(text)`, which toggles `.long`; every
  objective site (floor, circuit, relay, deck/lift captions) calls it.
- No pixel floor on the coins: on a tiny plate it starved the caption box, and it only ever engaged there
  (30u is already 14.6px on the smallest real plate).
- `.obj-tight` (set by `layoutHud` when the caption box is under 13.2px): long captions become one line at
  ≥7px with an ellipsis instead of two lines shrunk to a smudge.
- `?hudtext=X` (0.25 < X < 3) multiplies the three sizes for a feel pass; the caption box shrinks rather than
  clips. Verified at 0.8 and 1.2 with nothing clipped.

**Measured (B80 → B81, CSS px; "overflow" = side-column overflow on the longest caption)**

| viewport | plate | PWR/HEAT | coins | threats (short) | threats (long) | overflow |
|---|---|---|---|---|---|---|
| desk 1280×720@1 | 849×102 | 14.3 → 20.4 | 26.5 → 30.6 | 13.3 → 20.4 | 13.3 → 16.3 | 0 → 0 |
| phoneLand 844×390@3 touch | 508×61 | 8.5 → 12.2 | 15.9 → 18.3 | 8 → 12.2 | 8 → 9.3 | 0 → 0 |
| tabletLand 1024×768@2 touch | 634×99 | 13.9 → 19.8 | 25.8 → 29.7 | 12.9 → 19.8 | 12.9 → 14.0 | 1 → 0 |
| phonePort 390×844@3 | 312×49 | 8 → 10 | 12.7 → 14.6 | 8 → 9.6 | 8 → 6.6 | 6 → 0 |
| tabletPort 768×1024@2 | 614×96 | 13.4 → 19.2 | 25 → 28.8 | 12.5 → 19.2 | 12.5 → 13.6 | 1 → 0 |

**Verification:** smokes 242/242 + 181/181; CSS check (brace depth 0, 664 rules, no problems);
`aurel/.scratch/b81-ui.mjs` in headless Chrome — the five viewports, the short-window family, a pure resize
path (a single layout pass matches a fresh load), the `?ui=classic` baseline and the `?hudtext` knob:
ALL PASS, 0 page errors. Frames: `shots/b81-*.png`. `build.mjs` now reports real bytes (it printed a UTF-16
count; the file has non-ASCII comments and strings).

**Known limits**

- A touch phone in portrait is rotate-gated by the game (pre-existing), so phone landscape is the mobile play
  case; `phonePort` in the table is a 390px-wide desktop window, where the long captions are 6.6px (B80's 8px
  needed three lines and pushed the column 6px out of the plate).
- Non-touch windows 240–479px tall (dpr 1) get a 38px plate, because the floor sits near the bottom. B80's
  caption box grew to 30px and spilled 10px out of the plate there; B81 fits (coins 11.4px, short captions
  8px, long captions one 7px line with an ellipsis). Making that family comfortable needs a taller plate,
  which is the floor/`availH` rule, not the HUD internals.
- The ordering fix in `layoutHud` (measure after the plate size is applied) is defensive: browsers fire both
  `window.resize` and `visualViewport.resize`, so a second pass would correct a stale measurement anyway.

## Build 77 — ONE HUD, ONE SCALE (previous pass)

User evidence: Android phone screenshot showed the HUD internals **squished**; tablet screenshot showed them
**too wide**. Verbatim intent: (1) main menu — "The line in main menu you made it midline behind the buttons.
I wanted the buttons to line up the middle of the line. Revert, and fix." (2) HUD — "This has been a developing
hurdle. The next prompt should kill this problem."

Root cause (finally killed): the HUD box width came from the band (vw-driven) while every internal used
`vh` clamps, so a short-wide phone produced a wide-flat plate with tiny internals and a tall tablet produced
over-long bars with big internals — two different shapes, not one HUD scaled. Patching per-band clamps could
never converge; the model itself was wrong.

- **Uniform-scale HUD** (`50-combat.js layoutHud` + `00-head.html` v44 block):
  - Design box **640×100** (aspect 6.4). `scale = min(bandW/640, availH/100, 1.3)`; plate width/height =
    design × scale, centred in the band, `bottom: 0`. `availH = clamp(cssH − floorCss − gap, 36, 132)` with
    `gap = cssH ≤ 480 ? min(5%, 8px) : 5%` (short landscape phones trim the gap so the module stays readable;
    never crosses the floor).
  - `#hud` gets `container-type: inline-size`; **all internals are `cqw`** of the plate: HP number 4.8cqw,
    heart 3.6cqw, PWR value 3cqw, credits 2.6cqw, labels max(7px,1.5cqw), objective max(6px,1.4cqw),
    gaps/paddings ~1–1.4cqw. Tiny px floors only on the two smallest captions.
  - Meter canvases: `px = hudH ≥ 80 ? 3 : 2`, `meterH = clamp(round(hudH*.12), 4, 13)`; PWR/HEAT bar length
    fills the (uniformly scaled) column content box — the old fixed 36..220-cell clamp is gone.
  - **Deleted** the `@media (max-width:720px),(max-height:480px)` HUD override block (fixed heights, vh fonts,
    horizontal column grids) — it fought the uniform model. Only its D-pad rune rule remains.
  - Proof (`b77-ui.mjs`): aspect ≈6.4 on all five viewports; column ratios 20/30/30/20; **hpFont/width ≈0.045
    and heart/width ≈0.034 constant** desk↔phone↔tablet; flush bottom; noCross; no Fire/Dash overlap.
    desk 653×102 gap 5% · phoneLand 387×61 gap 1.9% · tabletLand 621×97 gap 5% · phonePort 404×63 ·
    tabletPort 784×123.
- **Main menu rail — buttons move to the line** (`70-world.js drawTitleScene` + rail pseudo-elements):
  - B76 moved the LINE to the button midline; user wanted the BUTTONS moved to the line. Reverted in
    direction: `railX = baseCol − menuHalf − 14` (the line's original spot), column centre =
    `max(railX, cssW*.55 + menuHalf + 12)` so the buttons sit on the rail but never overlap the ship's nose.
    Portrait phones stay dead-centre (50%).
  - Rail `::before/::after` extend ±30px beyond the stack so the line visibly runs THROUGH the buttons.
    Verified: railAtMid true on desk + phone; desk column centre 67.7% (was 76.6%), phone-land 75.3%,
    portrait 50%.
- Regressions: smokes 242/242 + 181/181 (`?ui=classic` untouched — inline box cleared); b76-ui (one assert
  updated: phone-land gap now ≥1.5% by design), b75-ui, b74-fixes, b71-fixes, b72-ring ALL PASS, 0 page errors.

## Build 76 — UNIFIED PHONE/TABLET SCALING

User proposal, verbatim intent: (1) "the bottom hud must touch the edge of the screen. On both android phones
and tablets the HUD must leave 5% space on the upper part before it goes past the floor." (2) "rescale and
alignment fix of the how to play UI, main menu buttons and pause menu buttons especially on mobile." (3) "In the
phone all 8 tiles in how to play should fit in a margin. 10% away from all sides." (4) "Main menu buttons should
be midline that vertical line." (5) "Icons and text is not affected by the move to the right adjustment in phone
factors." (6) "Paused text is not midline." (7) "better dynamic scaling for phone factors and tablets."

- **Floor-anchored HUD** (`50-combat.js layoutHud` + `00-head.html` v44 block):
  - The v44 HUD bottom edge is flush to the screen (`bottom: 0`, set inline per resize). Height is computed from
    the RENDERED floor: `z = max(1, floor(canvas.height / 240))`, `floorCss = FLOOR * z / dpr`,
    `h = clamp(round(cssH - floorCss - cssH*0.05), 40, 132)`. So the top sits 5% of screen height below the floor
    line and the plate never covers the walkable floor. Deriving from the real floor (not device guesses) is what
    unifies phones / tablets / desktop. The 40px minimum keeps it usable on thin low-dpr ground bands (the 5% gap
    shrinks gracefully there); the 132px cap stops it ballooning on tall tablets (gap grows past 5%).
  - `?ui=classic` clears the inline height/bottom and keeps its own bottom-5vh segmented strip.
  - Portrait touch keeps the full-width band but is now bottom-flush too (portrait play is rotate-gated, so the
    plate sits behind the "rotate to landscape" notice).
  - Verified: desk 1280×720 HUD 1024×102 top 618 / floor 582 / gap 5.0%; phone-land 800×400@2x HUD 468×49 gap
    4.9%; tablet-land 1280×800@2x HUD gap 5.0%; phone-port 420×800@2x gap 5.0%; tablet-port 800×1280@2x gap 7.7%
    (132px cap). All flush + noCross + exact 20/30/30/20 ratios; landscape no 2D overlap with Fire/Dash/D-pad.
- **How to Play inside 10% margins** (`00-head.html` B76 block, scoped `body.touch-device.pause-v2`):
  - Help panel `width: 80vw; max-height: 80dvh` on touch (phones + tablets); tiles scale with the viewport
    (icon `clamp(26px,6.2vh,44px)`, title/copy clamps) so all 8 fit without scrolling. Portrait phones get a
    compact override (icon 30, title 11, copy 9) so the 2×4 stack fits the narrow 80% band. Desktop keeps the
    wider 640px card. Verified margins exactly 10% L/R and ≥10% T/B, `noScroll`, all tiles inside the panel, on
    phone-land (4×2), phone-port (2×4) and tablet-land (4×2).
- **Main-menu midline rail + portrait centring** (`00-head.html` + `70-world.js drawTitleScene`):
  - The rail (`#titleMenu::before`) and pulsing diamond (`::after`) moved from the column's left edge to its
    horizontal centre (`left: calc(50% - 1px)` / `- 3px`), so the buttons read as centred on the line.
  - The title scene sets `--col` inline each frame; on a portrait phone (`cssH > cssW && cssW <= 640`) it now
    centres the wordmark (`cx = W/2`) and the column (`colPx = cssW/2`, 72vw wide) instead of jamming the right
    edge. Non-touch narrow portrait (tablets/windows) gets the same centring; touch portrait phones are
    rotate-gated and use the landscape menu.
- **Phone icon/text position** (`00-head.html`): the B75 `.holo` left-padding bump (32px) is reverted to 20px on
  phone form factors (`(max-width:640px) and (orientation:portrait)`, `(max-height:520px) and
  (orientation:landscape)`); desktop/tablet keep 32px. Verified padLeft 16-18 phone vs 28-30 desktop.
- **Pause column width** scales with height: `min(72vw, clamp(280px, 46vh, 360px))` (was a flat 300px cap that
  looked small on tablets).
- **PAUSED midline** (`70-world.js`): the wordmark mask origin moved 2→4px so its visual mass (glyphs + outline +
  drop shadow) centres on x=36 of the 72px canvas. Verified pixel bounding-box centre offset 0.0px.
- **Verified:** smokes 242/242 + 181/181; `b76-ui.mjs` ALL B76 CHECKS PASS (0 page errors); `b75-ui` (assertions
  updated for the bottom-flush portrait HUD + compact touch help), `b74-fixes`, `b71-fixes`, `b72-ring`
  regressions ALL PASS. Proofs: `aurel/shots/b76-*.png` (12: hud desk/phone-land/phone-port/tablet-land/
  tablet-port, help phone-land/phone-port/tablet-land, menu phone-port/phone-land/desk, paused).

## Build 75 — HUD REBUILD, GUIDE TILES & INFECTED SPORES (previous pass)

User requests, verbatim intent: (1) bottom HUD: extend vertically for breathing room but compact its overall
length so Fire/Dash sit slightly inward from the edges; four columns at 20/30/30/20 — numeric HP (no segments)
with a green heart that turns red with visual GFX at 1 HP; PWR bar; Heat bar; coins + threats stacked and
centered; clean mobile scaling, zero overlap/edge clipping. (2) How to Play: proper UI, combine Move and Jump
into one tile, taller tiles, clean icon/text alignment. (3) Main & pause menu buttons: shift icons/text right
off the left edge. (4) "Overhaul completely the Glyph Ring visual presentation/effects. Its not for me." —
replace the ring entirely; infected units need a new distinct, clearly readable VFX.

- **HUD v44 four-column rebuild** (`00-head.html` markup + `ui-v44` CSS block):
  - `#hud` grid `2fr 3fr 3fr 2fr` (exact 20/30/30/20), height `clamp(62px, 13.5vh, 116px)` — taller than the old
    strip but max-width compacted so the plate ends well inside the touch buttons. Four octagon plates.
  - Col 1 `.hud-hp`: heart sigil + **`#hpValue` numeric HP** + "HP" caption; `#hpCanvas` (segments) is
    `display:none` in v44 — `drawHpBar` still runs for `?ui=classic`, which keeps the segmented bar.
  - Col 2 `.hud-power`: PWR label + value + bar. Col 3 `.hud-heat` (new): HEAT label + bar. Both canvases are
    sized to the narrower column content box (`50-combat.js drawHudMeters`: `colW = min(pwr,heat clientWidth)`,
    `powerW = clamp(floor((colW-24)/px), 36, 220)`) so the bars align and never overflow their plates.
  - Col 4 `.hud-side`: coins row + threats row, stacked, centered.
  - **1-HP critical state** (`40-game.js syncHud` toggles `.hp-critical` at `hp === 1`): heart turns `#ff3b44`
    with `vitalBeat`, the number flashes (`hpFlash`), and the plate pulses red (`hpPlatePulse`).
  - Touch insets moved inward: `--edge-x/--edge-right` body 36/22, media 34/20, compact 30/18 (was 16/8-ish) —
    Fire right inset 18px, Dash 38px on an 800×400 phone. Portrait touch keeps a full-width HUD band above the
    D-pad (portrait play is gated to "rotate to landscape" anyway).
- **How to Play tiles:** MOVE and JUMP merged into one **MOVE & JUMP** tile (new `movejump` guide symbol in
  `10-core.js GUIDE_SYMBOLS`); 8 tiles total in a taller 2-col grid (portrait) / 4-col grid (landscape), each
  with a large centered rasterized pixel icon and title + copy cleanly stacked. Verified tile height 161px,
  icon 44px, panel fits 800×400 with no clipping.
- **Menu button padding:** `.holo` left padding raised to 32px so skewed main/pause button icons + labels sit
  clear of the slanted left edge (measured padLeft 30px effective).
- **Infected VFX replacement** (`85-eldritch-render.js`): the glyph-ring halo (B61 kit, re-varied B73) is
  **gone**. Infected units now emit a per-enemy **spore cloud** — drifting glow motes rising off the body with
  artSeed-driven phase/offsets — plus an occasional **glitch flicker** slice and a soft under-glow. No ring,
  no orbiting glyphs; same-tier infected still read as individuals (B73 intent preserved via the new medium).
  Telegraph rings (attack windups) are untouched — they are tells, not the rejected halo.
- **Verified:** smokes 242/242 + 181/181; `b75-ui.mjs` ALL B75 CHECKS PASS (desktop cols 191/287/287/191 = exact
  20/30/30/20 at 1024px plate; landscape 800×400 HUD 468×40, cols 90/136/136/90, Fire inset 18 / Dash 38, fits +
  no 2D overlap with Fire or D-pad; hp=1 ⇒ hp-critical + red heart; 8 guide tiles, first "MOVE & JUMP"; menu
  padLeft 30). `b74-fixes`, `b71-fixes`, `b72-ring` regressions ALL PASS. `?ui=classic` HUD verified unchanged
  (segments visible, numeric hidden). 0 page errors. Proofs: `aurel/shots/b75-*.png` (9 incl. legacy).

## Build 74 — GLITCH FIXES & ATTACK-INDICATOR CLEANUP (previous pass)

User requests, verbatim intent: (1) "Closed Door Dash Collision: Prevent Aurel from dashing through or into the
door once it is closed, including when hugging or standing directly next to the door." (2) "Rivets Leg Animation
Bug: Fix the frantic leg visual glitch on Rivets so movement and idle frames animate smoothly." (3) "Charge
Attack Indicators: Remove or hide attack telegraph/charge indicators as soon as the enemy begins performing the
charge attack. Indicators must never remain visible once enemies start attacking." (4) "Find any other indicator
and frantic enemy movement visual glitches."

- **Closed-door dash block:** three coordinated changes.
  - `dashTarget` (40-game.js): removed the Build 71 sealed-door dash exception, so **any** closed gate clamps the
    dash reach. Removed the `Math.max(14, reach)` floor (a door closer than 14px used to be bulldozed) →
    `Math.max(0, reach)`, plus a hard endpoint clamp `ex = min(ex, gt.x - p.w/2 - 1)` against any closed gate ahead
    of the player centre, so the dash target can never aim into/through a closed door even when hugging it.
  - Barrier loop (60-enemies.js): the B71 walk-through failsafe is now gated `!p.dash && p.launchTime === 0` — a
    dash never phases a closed door, and neither does the post-dash momentum slide (`launchTime` is the 0.34s
    recovery). Once recovery ends, a deliberate walk can still phase a sealed entry door (B71 anti-softlock kept).
  - Verified: executed dashes at a 4px gap and hugging (0.5px) a sealed door, and hugging a non-sealed exit door,
    all stop flush (`right edge == gate.x`, no penetration, no pass). Walk-phase regression still passes.
- **Rivet legs (and all clean-unit motion):** root cause was `eldPose` giving clean legion/sentry units a
  **position-derived** seed (`eldSeed = x*13.7 + y*7.3`), so every `+ seed` oscillator's phase jumped ~14 rad per
  pixel moved → frantic legs/bob/hum/scan/breath/twitch while moving. Fix: `eldPose` now uses the stable
  per-instance `artSeed` for **all** enemies (infected already did). `drawRivet` additionally gates its leg swing
  and body bob on actual movement (`|mvx| > 6`) with a stable `t*9 + artSeed` walk phase — planted when idle, a
  smooth cycle when moving. Verified: artSeed stable, old position-seed phase jump 411 rad / 30px → new 0.
- **Attack indicators hidden on execution:**
  - `drawMachineChargeLane` (80-actors.js) early-returns when `e.chargeTime > 0` — the lane is a windup tell only
    and vanishes the instant the charge executes. Covers all 7 callers (classic + eld robot/boss).
  - Classic sentry aim fan was gated `e.intent || e.volley > 0`; `volley > 0` persists while firing, so the fan
    lingered mid-burst. Now gated on `e.intent` only. (Eld telegraphs were already intent-gated.)
  - Verified: charge lane present during windup, absent during execution; sentry fan present during windup,
    absent while the volley fires. Screenshots confirm both.
- **Other glitches audited:** all eld telegraphs (`eldTelegraph`) are intent-gated and vanish on fire; lob
  arcs/targets are intent-gated; the global stable-seed fix removes the remaining frantic-motion sources
  (Piston hull hum + turret scan, Bulwark stomp, Regent/Marshal hover bob, all five sentry hover bobs).
- **Verified:** smokes 242/242 + 181/181; `b74-fixes.mjs` ALL B74 CHECKS PASS; `b71-fixes.mjs` regression green
  (dash-block expectation updated); 0 page errors. Proofs: `aurel/shots/b74-*.png` (8).

## Build 73 — PER-ENEMY CORRUPTION HALOS (previous pass)

User request, verbatim intent: "The rings are still constant, and in the same position as all infected mobs.
They must not be always constant. People will assume they are the same enemies." (This is the decorative
**halo** around infected mobs — the Build 61 `glyphRing` in `corruptionOverlay` — not the bullet rings.)

- **Root cause:** `corruptionOverlay` (85-eldritch-render.js) drew every infected halo with the same centre
  `(0, -H*.5)`, the same rotation `t*1.3` (global clock → all halos spin in lockstep), the same glyph count
  `7+tier*2`, and the same dot+tick motif. Only the ±2 radius pulse used the per-enemy seed, so same-tier
  infected looked like one shared effect.
- **Fix — per-enemy halo signature from the stable `artSeed`** (assigned once at spawn, 20-roster.js:330):
  - spin **direction** ±1 (seed parity) and **speed** `.5 + (seed%5)*.22` rad/s, plus a slow wobble
    `sin(t*.9+seed)*.3` so the motion isn't metronomic; phase offset by the seed itself.
  - **glyph count** `6 + tier*2 + (seed%3)`; **radius** `W*(.54 + (seed%4)*.055) + 2`.
  - **motif** `(seed>>2)%3`: 0 = dots+ticks (original), 1 = crosses, 2 = dashes+tick.
  - **ellipse squash** `.45 + (seed%3)*.16`; **white-accent cadence** `3 + (seed%3)`; **dot size** 1–2px.
  - **anchor offset** `hx = sin(seed*2.3)*W*.08`, `hy = cy + cos(seed*1.7)*H*.1` so the ring no longer sits at
    the identical body-centre point on every mob.
  - `glyphRing` gained an optional `style {squash, motif, accent, dot}` argument; **omitted for attack-windup
    telegraphs** (the 7 intent callers) so those keeps the original shared, readable look.
- **Coverage:** all nine infected species (husk, infected, ossuary, pyre, dirge, infectedSentry, threnody,
  requiem, vigil) route through `drawInfectedMech → corruptionOverlay`, so one change covers every infected mob.
- **Verified:** smokes 242/242 + 181/181; `b73-halo.mjs` ALL HALO CHECKS PASS, 0 page errors — **6/6 species**
  and **3/3 same-species (husk) instances** produce distinct signatures; screenshots show crosses/dashes on the
  dirge vs varied dot rings on the husk trio. Proofs: `aurel/shots/b73-halo-*.png` (7).

## Build 72 — RING SIGNATURES, INDEX SCALE & PAUSE FIT (previous pass)

User requests, verbatim intent: (1) "if ring had variety of directions, vfx distinctions on the enemies then it
would be good." (2) "Index ui is still small, increase scaling by another 10%." (3) "Widen the pause menu buttons
vertically because the icons overlap outside it."

- **Ring direction variety:** `eldRing` (65-eldritch-enemies.js) keeps the Build 71 full-360° coverage but adds
  `e.ringRot`, advanced by **±0.42 rad per volley** (direction from the enemy's `artSeed` parity, fallback
  species-name hash; bosses can override via `o.spin`). Consecutive rings from the same foe spiral instead of
  stamping the same angles. Organic foes also get a small per-bullet angle scatter (infected 0.14 rad, other
  organics 0.07; machines stay precise). Proof: foreman volley 1 vs volley 2 angle sets differ.
- **Per-enemy ring VFX signature:** ring bullets now match the foe's nature — `infected → spore`,
  `air → wisp`, `mech → shard`, else `orb` — fired in the foe's glow colour, flagged `b.ringSig` so
  `ELDRITCH.drawBullet` (85-eldritch-render.js) adds a **twin-mote trail** (two 2×2 px motes behind each bullet).
  `eldRing` also emits a `type:'ring'` muzzle **ring-flash particle** (existing renderer, 90-frame.js:1084;
  size 30 boss / 20 normal, life .26s). Proof: foreman=shard (orange needles), sentry=wisp (cyan rings),
  dirge=spore (green stars), nullCantor=orb (violet spiral), all `ringSig`, ring-flash present, 0 errors.
- **Index +10% again:** `#indexPanel` margins 17vh/17vw → **13.7vh/13.7vw**; inner image stage
  `min(66cqw,66cqh)` → **`min(72.6cqw,72.6cqh)`**. Portrait sides stay 5vw, top/bottom 13.7vh. Verified margins
  13.7/13.7 desk (99px/175px at 1280×720), 5/13.7 portrait (21px/110px at 420×800); square stage 193→**247px**
  desk, 101→**121px** portrait; nothing offscreen.
- **Pause buttons taller:** pause-v2 `.holo` height `clamp(34px,8.6vh,46px)` → **`clamp(44px,9.6vh,56px)`**;
  short screens (max-height 480px) `clamp(26px,6.4vh,34px)` → **`clamp(40px,8vh,48px)`**. The 26px icons now sit
  with ≥7px clearance above/below inside the stepped clip-path (was 0px at 26px height — icons spilled past the
  slants). Verified at 1280×720 (56px buttons, 15px gaps), 800×400 and 640×360 (40px buttons, 7px gaps): all six
  icons contained, panel fits the viewport, hidden-scrollbar scroll still guards tiny screens.
- **Verified:** smokes 242/242 + 181/181; `b72-ring.mjs` ALL RING CHECKS PASS; `b72-ui.mjs` ALL UI CHECKS PASS;
  0 page errors. Proofs: `aurel/shots/b72-ring-*.png` (4 signatures) + `b72-*-index.png` + `b72-*-pause.png`.

## Build 71 — COMBAT & FIELD FIXES + INDEX SCALE (previous pass)

User requests, verbatim intent: (1) "Index UI scaling increase by 10% and 10% on the image UI." (2) "HP drop
chance increase by 10%." (3) "Omnidirectional bullet attacks … empty space directed towards aurel … making the
attack useless." (4) "hanging slimes have a visual glitch." (5) "land robot charge indicators … moves with the
robot when charging." (6) "All infected have dotted ring halos … is this a visual glitch?" (7) "Slimes from
defeated enemies fling farther to not accidentally hit aurel in close combat." (8) "If locked out of door to a
room, aurel may phase through as precautionary solution. Only on the left side." (9) "Fix the turning on lights,
visual bug on the bottom after the expansion of field."

- **Index +10% scale:** `#indexPanel` margins 20vh/20vw → **17vh/17vw** (frame 60%→66% of the viewport, +10%
  linear). Inner image stage `min(60cqw,60cqh)` → **`min(66cqw,66cqh)`** (+10% of its container). Portrait sides
  stay 5vw, top/bottom 17vh. Verified margins 17/17 desk+land, 5/17 portrait; image stage 149→193px desk,
  92→101px portrait, 65→87px land; cols 15/35/50, tier→threat order, infoFits, 0 errors all viewports.
- **HP drop +10 points:** `50-combat.js` kill loot roll `.06` → **`.16`** (6%→16%). Read as +10 percentage points
  (a relative ×1.1 would be 6%→6.6%, imperceptible); flagged to the user with the alternative.
- **Omnidirectional rings = full 360°:** `eldRing` (65-eldritch-enemies.js) no longer skips the wedge within
  `gapSize/2` of `gapAngle` (callers aimed that gap straight at the player → a permanent safe hole). Params kept
  for call-site compatibility. `bossRing` (60-enemies.js) loop `i=1`→**`i=0`** restores the player-facing bullet.
  Proof: foreman hover ring = 10 bullets, nearest **12.9°** to Aurel (was a ~80° hole).
- **Hanging slimes anchored:** `shiftGameY` (20-roster.js) now `if (e.hanging) return;` — ceiling-hangers stay at
  CEIL_Y=37 when the field expands downward instead of dropping with the floor (which detached them mid-wall on
  stretched strands). Proof: 4 hangers stay y=37 across two portrait resizes (was 37→79).
- **Charge-lane freeze:** dash-start sites set `e.chargeLaneX = e.x` (classic robot/boss 60-enemies.js, eld
  robot/boss 65-eldritch-enemies.js). `drawMachineChargeLane` (80-actors.js) draws from `chargeLaneX` during the
  dash (tracks live `e.x` only while winding up). Proof: lane frozen at x=360 while body moved to 402.
- **Death fling farther + away + guard:** `burstSpawn` (60-enemies.js) launches kids with `away = sign(corpse -
  player)`, stronger vy (infected −190−i·40, big −240) and jumpVx (away·120/140 + side spread), plus
  `spawnGuard=.6`. Contact checks skip guarded slimes; guard decrements in `updateEnemies`. Proof: 2 kids,
  jumpVx [95,185] (both away from a player on the left), vy −240, all guarded.
- **Door phase (anti-softlock):** the 1.6s entry-seal fallback can seal a door (`gate.sealed=true`) while Aurel
  is still left of it, locking him out of a begun encounter (sealed doors never reopen). The barrier loop
  (60-enemies.js) lets him phase a **sealed** door initiated from the **left** (`prevX+p.w <= gate.x+2`), latched
  via `p.phaseGate` until fully clear so he doesn't stall mid-doorway. `dashTarget` (40-game.js) matches for
  dashes. Exit doors are never `sealed`, so fights can't be skipped; entering from the right stays blocked.
  Proof: walk + dash both pass a sealed door; a non-sealed exit door (live enemy present) still blocks.
- **Dark-room bottom band:** `ROOM_WALL_BOTTOM = FLOOR` captured the load-time floor (194); after the field
  expanded on taller screens the blackout stopped at the old floor line, leaving a bright bottom band when lights
  came on. Removed the constant; `drawDarkRooms` (50-combat.js) reads live `FLOOR`. Proof: fully-dark portrait
  room, lower-band/upper-band luminance ratio **0.94** (covered; was a bright seam).
- **Infected halo = intentional:** the dotted ring is `glyphRing` in `corruptionOverlay` (85-eldritch-render.js,
  Build 61 HOLLOW CHOIR corruption kit) — rotating choir glyphs marking consumed chassis. NOT a glitch; left
  unchanged (offered to remove/subtle on request).
- **Verified:** smokes 242/242 + 181/181; `b71-fixes.mjs` ALL FIX CHECKS PASS, 0 page errors; Index geometry
  green at desk/port/land/dev. Proofs: `aurel/shots/b71-fix-*.png` + `b71-*-index-*.png`.

## Build 70 — INDEX FRAMING, THREAT ORDER & DEPTH (previous pass)

User requests, verbatim intent: (1) "The margin on the UI make it 20% on each side." (2) "Arrange the index by
tiers of enemies, within the tiers its threat level." (3) "The UI where the animated image is need its own UI
too with 20% margins on each side because the image is too huge." (4) "Stylize the buttons and ui give more
depth and to the font make it pop."

- **Outer margins:** `#indexPanel` padding is `20vh` top/bottom + `20vw` left/right (plus safe-area insets) —
  the frame occupies the central 60% × 60% on desktop and landscape (verified exactly 20/20 at 1280×720 and
  844×390). **Portrait exception (≤760px wide):** sides relax to `5vw` because 20vw of a 390px phone leaves a
  234px frame whose 35% name column (~82px) is unreadable; top/bottom remain 20vh. Columns stay 15/35/50 inside.
- **Threat rating:** `enemyThreatScore(sp)` in `85-eldritch-render.js` = `sp.tier` + boss +2, armored +0.6,
  hunter +0.5, big +0.5, hover +0.4, doubleLeap +0.3, infected +0.25, air/ceilDrop +0.15 each, + `sp.hp/1000`
  (HP breaks ties between T5 bosses). `enemyStats` returns `threat` = clamp(round(score), 1, 5) and the raw
  `threatScore`. Detail THREAT pips now show `st.threat` (was tier).
- **Ordering:** enemy `buildIndex` sorts by `tier` asc, then `threatScore` asc (gentlest first within a tier —
  the ladder reads as a difficulty ramp). Glowing `TIER n` separator headers group the list; each row carries
  mini threat pips on the right (hidden ≤760px to save width). Weapons keep their unlock order.
- **Inner image stage:** the canvas/icon sits in `.index-stage`, a square framed well inside
  `.index-stage-wrap` (a CSS size container). Stage size = `min(60cqw, 60cqh)` ⇒ **≥20% inner margin on every
  side, exactly 20% on the constraining axis**, always square (no sprite stretch). Gun-colour gradient border,
  radial recessed background, inner shadow + hard drop shadow, 7% inner padding. Weapon icons float inside it.
- **Depth + font pop:** frame gets a layered drop shadow + top bevel; BACK, bookmarks and name rows get hard
  bottom shadows (`0 3–5px 0`), inset top highlights, hover brighten/lift and press-travel (`translateY` with
  shadow collapse); tier headers and all display text get dark outlines + colour glows; stat pips get lit
  tops. Selected rows glow in the entry's gun colour.
- **Layout guard:** `.index-body` rows pinned to `minmax(0, 1fr)` — the implicit auto row previously overflowed
  the shortened landscape frame and clipped the THREAT/HP line; a `max-height: 480px` compact-chrome pass keeps
  short landscape roomy. Proof probe asserts `infoFits` (info bottom inside frame) at all four viewports.
- **Verified:** smokes 242/242 + 181/181; shots at 1280×720, 390×844, 844×390, dev 1280×720 — margins 20/20
  (portrait 5/20), cols 15/35/50, tier headers [1..5], tier→threat order true, 26 rows scrollable, BACK
  upper-right, canvas painted (14994–23968 px), inner stage square with ≥20% margins, infoFits true, no
  offscreen, 0 page errors; pause-origin opens clean; Dev reveals RAINBOW STARS / VOID GUN.

## Build 69 — INDEX MASTER/DETAIL REDESIGN (previous pass)

User: the Index is bare; rebuild it over the main-menu background with margins, beautified and appropriately
sized. Divide the UI **15% / 35% / 50%**: 15% = ENEMIES + WEAPONS bookmark tabs with icons; 35% = scrollable name
buttons; 50% = the animated enemy image with **only threat level and HP (no dimensions)**. BACK upper-right.

1. **Framed master/detail over the scene.** `#indexPanel` is inset by `clamp(12px,3vmin,30px)` + safe-area on all
   sides; `.index-frame` is a semi-transparent holo-bordered panel so the main-menu space scene shows through the
   margins. `indexOpen` makes `drawWorld` render the title backdrop (ship at rest, **no logo**) for both main- and
   pause-origin, so the Index always sits on the clean menu background.
2. **15% bookmark rail.** Vertical ENEMIES / WEAPONS tabs styled as notched bookmark ribbons with procedural pixel
   icons (`guideIcon('foe')` skull, `guideIcon('guns')`). Selected tab glows teal. Labels hide on narrow screens.
3. **35% scrollable names.** A single scrollable list of all entries (no pagination), colour-coded by species/gun
   glow with a tier tag; the selected row is highlighted and keyboard selection scrolls into view. Locked secrets
   show `???`.
4. **50% animated detail.** Enemies render **live** into `#indexDetailCanvas` each frame via `renderIndexDetail()`
   (`withContext` + `eldPose`, which reads `visualTime`) — the sprite breathes/twitches/glows exactly as in-game.
   Detail shows name, `T# · TYPE [· INFECTED]`, and **THREAT pips + HP only**. Weapons show a floating glowing icon
   (`weaponIcon`) + type tag + DMG/RNG/RATE/HEAT. Locked entries show a dashed `?` placeholder + "Reveal in Dev Mode".
5. **BACK upper-right**, Esc/Backspace close, Tab/←/→ switch category, ↑/↓ move selection.

Verified: smokes **242/242 + 181/181** (data layer unchanged); real-browser probes at 1280×720, 390×844, 844×390
confirm columns exactly **15/35/50**, equal margins, scrollable 26-entry list, BACK upper-right, **detail canvas
actually painted** (animated), nothing off-screen, **0 page errors**, from both main and pause. Dev Mode reveals
the secret guns. Proofs: `shots/b69-desk-index-enemies.png`, `b69-desk-index-enemies-detail.png`,
`b69-desk-index-weapons.png`, `b69-port-index-enemies.png`, `b69-land-index-enemies.png`,
`b69-dev-index-weapons.png`, `b69-desk-index-from-pause.png`.

## Build 68 — MENU SPACING & EDGE-TO-EDGE BOOT (previous pass)

User (with phone screenshots): the main-menu EXIT GAME button touches the bottom edge in the five-button RESUME
state; a grey bar artifact sits in both menus; the pause buttons are cramped despite spare space; and the
pre-splash boot screens leave a black bar at the bottom. Vision: *"move the 5 buttons up… give the bottom screen
and the lower part of AUREL equal space."*

1. **Main menu — logo-balanced column.** The title scene now exposes the wordmark's bottom edge as `--logo-bottom`
   (CSS px) each frame. `#titleMenu` is a flex band from `--logo-bottom` to the screen edge with
   `justify-content:center`, so the button column centres with an **equal gap** above the first button (below the
   logo) and below the last button (above the screen edge). Verified by probe at 844×390 (gap 43/45), 390×844
   (155/157) and 1280×720 (76/78) — no logo overlap, nothing off-screen, in both the 4-button START and 5-button
   RESUME states. Settings re-anchors to centre its rows in the same band. Proof: `shots/b68fix-land-main-resume.png`,
   `shots/b68fix-port-main-resume.png`, `shots/b68fix-desk-main-resume.png`, `shots/b68fix-land-main-settings.png`.
2. **Grey bar removed.** The skewed/animated holo buttons overflow horizontally (~155px); the B67 `overflow-y:auto`
   computed `overflow-x:auto`, drawing a horizontal scrollbar (hidden in earlier proofs by `--hide-scrollbars`).
   The main menu is no longer a scroll container (`overflow:visible`, buttons fit by centring); the pause view keeps
   vertical scroll for How to Play but clips horizontal overflow and hides scrollbars (`overflow-x:hidden`,
   `scrollbar-width:none`, `::-webkit-scrollbar{display:none}`).
3. **Pause — roomier gaps.** Pause-list gap raised to `clamp(8px,2.6vh,20px)` (short screens `clamp(7px,2.2vh,14px)`),
   replacing the old 4px clamp. Probe gaps went from `[4,4,5,5,4]` to `[8,9,9,9,9]` on phone landscape and ~20px on
   portrait/desktop. Proof: `shots/b68fix-land-pause.png`, `shots/b68fix-port-pause.png`.
4. **Edge-to-edge boot.** `#bootLayer` uses `100lvh` (large viewport) so it covers the full screen incl. the
   gesture-nav strip, and `sizeBootCanvas` sizes from the canvas's own client box (not `innerHeight`) so the scene
   stays aspect-correct and reaches the bottom edge — no black bar on the pre-splash rotate/fullscreen screens.
   (Headless can't reproduce the device chrome strip; verified the scene still fills with 0 errors, device re-test
   pending.)

Verified: smokes **242/242 + 181/181**; real-browser frames 0 page errors at phone portrait, short landscape and
desktop, scrollbars ON; Index + How to Play unchanged (`shots/b68reg-how-to-play.png`). The boot black-bar fix is
the standard large-viewport remedy and awaits the user's on-device confirmation.

## Build 67 — MAIN MENU INDEX & STYLIZED HOW TO PLAY (previous pass)

User: *"Add an Index to the main menu cataloging all enemies (with stats) and all weapons (with stats). Rework
How to Play to be stylized and visually engaging — icons, visual framing, clean hierarchy — not plain squares of
text."* Follow-ups: Index reachable from the **pause menu too**; secrets **all revealed in Dev Mode**; and the
added buttons must never overlap the AUREL titlecard or run off-screen on phones.

1. **Index screen.** A standalone fixed panel (`#indexPanel`) with two tabs (ENEMIES / WEAPONS), paged 8-per-page,
   reached from a new INDEX button on both the main menu (`#titleIndex`) and pause menu (`#pauseIndexButton`).
   Each enemy card shows a **real sprite thumbnail**, name, `T# · TYPE` (GROUND/AIR/GOO/CEILING/BOSS, +INFECTED),
   `HP · W×H`, and a tier threat bar. Each weapon card shows its icon, a type tag (BOLT/BEAM/SPREAD/CHAIN/PUDDLE/
   HOMING/RICOCHET/ORB), its trait line, and `DMG ×mul · RNG · RATE · HEAT` pip stats grounded in the gun tables.
   Thumbnails are baked offscreen by `withContext()` redirecting the shared draw helpers (`g` is now `let`) to a
   small canvas via the catalog draw dispatch — no scene corruption, no PNG assets. Keyboard: Esc/Back close,
   Tab switches category, Left/Right page, Up/Down move focus. Proofs: `shots/b67-index-enemies.png`,
   `shots/b67-index-weapons.png`, `shots/b67-phone-index-enemies.png`.
2. **Secret gating.** Secret guns (`rainbow`, `void`) and dev-only/test bosses (`sentryBoss`, `nullCantor`) render
   as locked `??? — UNDISCOVERED · Reveal in Dev Mode` cards in normal play; `dev.on` reveals them with full stats.
   Retired species are excluded from the active roster. Proof: `shots/b67-dev-index-weapons.png` vs the locked
   cards in `shots/b67-index-weapons.png`.
3. **Stylized How to Play.** The pause guide is now icon cards (Move/Jump/Fire/Dash/Heat/Guns/Rewards/Coins/
   Objective), each with a procedural pixel glyph (`guideIcon`), a bold teal label and one tight line, in framed
   holo cards with clean hierarchy (4-col landscape, stacks on phone). The stale **SLOTS** card is replaced by
   **REWARDS** with the drone/case copy; **COINS** reads as score; **OBJECTIVE** notes the ten HP cells (Build 66).
   Proof: `shots/b67-how-to-play.png`.
4. **Menu layout guard.** The pause panel is a height-budgeted flex column (`max-height: 100dvh − safe-area`):
   the logo is pinned (`flex:none`), the view scrolls only if space is tight, the overlay uses `place-items: safe
   center` so the top never clips, and a `max-height:480px` query shrinks the logo + buttons so all six fit a
   short landscape phone without scrolling. The main menu column is height-capped too. Verified by numeric
   geometry probe (first button top ≥ logo bottom; last button bottom ≤ viewport) on desktop 1280×720, phone
   portrait 390×844, and short landscape 844×390 — **no overlap, nothing off-screen**. Proofs:
   `shots/b67-pause-menu.png`, `shots/b67-phone-pause-menu.png`, `shots/b67-land-pause-menu.png`,
   `shots/b67-main-menu.png`.

Verified: smokes **242/242 + 181/181** (new "Index (Build 67)" section: roster/weapon lists, secret flags,
grounded stats, thumbnail + guide-icon baking, retired exclusion). Real-browser frames 0 page errors across
desktop/phone/short-landscape, normal and Dev Mode. Deferred unchanged: bullet-pattern polish (Build 63),
optional phone-contrast pass.

## Build 66 — HIT DAMAGE = 1 HP (previous pass)

User: *"On hit reduces 1 not 2, HP."* A balance correction to Build 64's option A. The single damage entry
`hurt()` now does `p.hp -= 1` (was `-= 2`) and the pop-up reads `-1 HP` / `-1 HP  -1 PWR`. `maxHp` stays **10**,
so a hit chips exactly one of ten cells and **ten hits kill** (was five). Heals remain `+2` (HP cell, FIELD KIT,
suit patch), PWR loss on hit remains `-1`, invuln `1.15s`, and the low-HP warning/heartbeat still fires at
`hp <= 2`. All hazards (including `pitFall`) route through `hurt()`, so the change is global. Verified: smokes
**231/231 + 170/170** (no player-damage assertion to update; FIELD KIT `+2 HP` test unchanged).

## Build 65 — FLYBY DRONE & REWARD CASES (previous pass)

User: *"Replace the slot-machine reward system with Aurel's personal flyby drone + reward cases. The drone must
read visually distinct from enemies, with smooth animations and a beautified, minimal / less-wordy UI. It enters
swiftly from the left or right, locks and drops the case onto the floor at Aurel's current horizontal center.
Three colored cases — Bronze, Silver, Gold. Bronze and Silver drop from enemies on a balanced probability; Silver
is a mandatory guarantee on Room 3; Gold only drops after Room 5. Bronze = 1–3 items, Silver = 2–3 (PWR/HP/Weapon),
Gold = 3 items: PWR+HP combined as one choice plus two weapon choices."* Decisions locked via ask: **take ONE**
item per case; **retire** the jackpot bonus and coin re-spins (coins become score-only).

1. **Flyby drone.** A new courier entity (`floor.drones`) enters from off-screen left or right at 340 px/s, banks
   toward its travel direction, trails teal engine light, spins twin rotor pods and blinks a gold belly beacon —
   a teal/gold signal palette that never uses the enemy red. It locks above `player.x + w/2` (clamped inside the
   room), holds ~0.28 s, releases the case from a cargo claw, then exits upward at 440 px/s. New SFX: `droneIn`,
   `droneLock`, `caseRelease`, `caseLand`. Proofs: `shots/b65-clean-drone-enter.png`, `shots/b65-clean-drone-lock.png`.
2. **Reward cases.** A new crate entity (`floor.cases`) falls with gravity, lands at `FLOOR − 12` with a contact
   shadow, dust ring and a small thud, then auto-opens after ~0.5 s. Three tier materials read by look, not label:
   warm **bronze**, cool steel **silver**, radiant **gold** (`casePalette`), each with a lit lid band, recessed
   emblem panel, lit corners/latches and a tier glow; the lid lifts with a glow spill while the offer is open.
   Proof: `shots/b65-clean-case-landed.png`.
3. **Contents + take-one UI.** `caseContents(tier)`: Bronze 1–3, Silver 2–3 unique picks from {HP, PWR, weapon,
   weapon}; Gold = `['both', weaponA, weaponB]` with two distinct non-held weapons. A new **FIELD KIT** item key
   `both` (9×9 symbol + `SLOT_ITEMS` entry) grants **+2 HP and +1 PWR** through the shared `equipWeapon` path. The
   existing DOM choice panel is reused but trimmed for cases: title `"<TIER> CASE"`, subtitle `"Take one."`, a
   single `SKIP` button, no reel strip, no coin counter, no ROLL AGAIN; bonus cards show short stat lines
   (`+2 HP`, `+1 PWR`, `+2 HP · +1 PWR`). Keyboard/gamepad/orb/equip paths are unchanged. On narrow windows the
   cards stack one-per-row so nothing clips. Proofs: `shots/b65-clean-{gold,bronze,silver}-panel.png`,
   `shots/b65-phone-gold-panel.png`, `shots/b65-clean-kit-orb.png`.
4. **Drop rules.** The enemy `mini` token (4%/kill, once per room) now summons a flyby case: it rolls **silver**
   with probability `CASE_SILVER_CHANCE` (default 0.30, `?silverchance=X`) else **bronze**; the token itself is
   redrawn as a palm-sized steel summon beacon with a blinking teal light. Room-clear guarantees are unchanged and
   now route through the drone: **Room 3 → silver**, **Room 5 → gold**. Proofs: smoke "Room 3/5 guarantees".
5. **Retire what we replace.** The slot machine, jackpot re-roll and coin re-spins are removed from the default
   flow; coins remain as score (a sink may come later). `spawnReward`/`updateReward` dispatch on `REWARD_MODE`;
   `?reward=slot` keeps the original machine, jackpot and re-spins fully reachable as the rollback baseline
   (verified: `shots/b65-slot-baseline.png`). The dev tier buttons also route through `spawnReward`.

Verified: smokes **231/231 + 170/170** (new "reward cases (Build 65)" section: contents tables, flyby lifecycle,
take-one FIELD KIT math, weapon equip + discard, Room 3/5 guarantees, tier materials). Real-browser frames
0 page errors on desktop (1280×720) and phone (420×800), default case mode and `?reward=slot` baseline.
Deferred unchanged: bullet-pattern polish for tall headroom (Build 63), optional phone-contrast pass.

## Build 64 — AUREL OVERHAUL & BOTTOM HUD REDESIGN (previous pass)

User: *"Aurel overhaul — character looks/design, animations, VFX and SFX brought up to the sharpened visual
standard. Bottom HUD complete overhaul — enlarge it with stronger depth and visual harmony; leave ~5% empty
space between the HUD and the bottom edge; PWR and Overheat bars must line up; upgrade HP/PWR/Overheat into
dynamic animated bars; HP max/scale = 10; remove the room number; show Coins and Threats Remaining in two
separate rows, each inside its own smaller GUI container."* HP scale chosen as **option A** (true `maxHp = 10`,
damage/heals doubled ⇒ identical hits-to-die).

1. **HP rescale (option A).** `maxHp = 10`; the single damage entry `hurt()` now does `p.hp -= 2` and every heal
   `+2` (jackpot gun-card heal `6`), so five hits still kill and balance is unchanged. Low-HP gates moved to
   `hp <= 2` (HUD class, bar heartbeat, heartbeat SFX). Pre-64 saves migrate to the 10-cell scale on resume.
   Pop-ups/item text updated to the new scale (`-2 HP`, `+2 HP`, "Repairs two health cells"); PWR is unchanged
   (1–20). The HP renderer already supported ten cells.
2. **Bottom HUD redesign.** The plate is larger (`clamp(56px,11vh,96px)`, base `clamp(48px,11vh,100px)`) with
   layered bevel/rims/gradient border and floats at `bottom: calc(5vh + safe-area)` — a ~5% gap above the screen
   edge (verified 36px @720, 19.5px @390). The touch safe-band between D-pad and FIRE is preserved. The room
   number (`#sector`) is removed. **Coins** and **Threats Remaining** each live in their own framed mini-container,
   stacked in a right-hand side panel. **PWR and Overheat are now both canvas meters** (`#powerMeter`, `#heatMeter`)
   in one grid column at one shared width (`M.powerW`) and the same `drawBarFrame`, so they align pixel-exactly
   (the old DOM clip-path heat bar was the root cause of the misalignment). Width math drops the room block and
   measures the side panel; meters are 11px tall on big screens, 7px on short/landscape phones so both rows fit.
3. **Dynamic animated bars.** HP: ten cells with a travelling glint, shatter/heal FX and a low-HP heartbeat.
   PWR: per-weapon flow skins + ignite/crack FX (kept). Overheat: a new `drawHeatConduit` with a fill that tweens
   up fast / cools smooth, ember ticks, a bright leading edge, a travelling shimmer, warn pulse, overheat alarm
   stripes, the heat-weapon charge overlay and a per-shot recoil flash. Proof: `shots/b64-hud-desktop.png`,
   `shots/b64-hud-phone.png`, `shots/b64-hud-heat.png`.
4. **Aurel overhaul.** New default `aurelParts` renderer + sharpened `AUREL` palette at the same 16×26 hitbox,
   keeping the blonde + royal-cobalt cape identity: teal visor sensor, pulsing chest core, gold belt + buckle,
   sculpted pauldrons, boot thruster vents, gold-hemmed cape, extra highlight tiers. Fuller animation: idle
   breath/core pulse, run lean + stride, jump stretch / apex / fall poses, **landing squash**, **turn skid**
   (lean + dust + scuff), fire recoil, dash ghosts. **Per-weapon muzzle flashes** (laser star, heat flame, arc
   fork, spark fan, acid splash, plasma orb, void implosion, rainbow spectrum, pulse ring). New VFX: landing ring,
   turn-skid dust, hurt spark (ring + flecks), heal glint (ring + rising sparkles). Refined SFX: landing cape
   rustle, a warm `heal` chime, a `skid` scrape. `?hero=classic` keeps the original Royal Cobalt baseline reachable
   (mirrors `?mobs=classic`); `?hero=ice` / `?hero=d` keep the earlier explorations. Proof:
   `shots/b64-hero-aurel.png` vs `shots/b64-hero-classic.png`, `shots/b64-hero-land.png` (squash),
   `shots/b64-hero-action.png` (running + firing + new HUD).

Verified: smokes **205/205 + 144/144**; HUD geometry probe (PWR/HEAT aligned, ~5% bottom gap, no room number,
two mini-containers) PASS on desktop + phone; hero portrait/action probes 0 page errors. `?mobs=classic` and
`?hero=classic` baselines reachable. Bullet-pattern polish remains deferred (Build 63 note).

## Build 63 — FULL-FRAME PLAYFIELD

User: *"The elements need to be moved now since the screen has been expanded. Like the edge of the planet in
main menu is exposed. In game the floor below has space — clear that gap below to expand the playing field.
Adjust assets accordingly. Look for more elements needing adjustments."*

1. **Playfield grows with the screen.** Build 62's edge-to-edge integer zoom left extra rows below the floor
   rendered as ground. Now `relayoutVertical()` (called from `resize`) drops the floor and everything tied to it
   by `dy = scene.height − 240`: `FLOOR`, `L1/L2`, `PLATFORM_LOW`, `PLATFORM_TOP_LIMIT`, the ground/stitch
   surfaces, the fallback platform map, and spawn heights. The platform band shifts *with* the floor, so
   floor→ledge jump distances are unchanged (reachability preserved); the extra rows become playable headroom
   above. At `scene.height === 240`, `dy = 0` and every value is byte-identical to Build 62 (baseline + classic
   preserved). `shiftGameY(dy)` moves an active run's geometry (ground, platforms, surfaces, player, enemies,
   pickups, circuit) when the height changes mid-run (mobile URL bar / rotation); surfaces are rebuilt, not
   double-shifted. Proof: `shots/b63-playfield-expanded.png` (floor 224 @540px) vs
   `shots/b63-playfield-baseline.png` (floor 194 @480px, identical to B62).
2. **Title/menu space art fills the frame.** The space cache (nebula + planet) was built at the fixed 240px
   height, so on taller screens the planet's bottom edge was exposed. `buildSpaceCache` now sizes the nebula and
   planet to `scene.height`, places the planet centre at `scene.height + 120` (a bottom horizon that always
   fills to the edge), and rebuilds when width OR height changes. Stars, asteroids, and the lower small planet
   map to `scene.height` too. Proof: `shots/b63-menu-planet.png` (planet fills the bottom-left, no cutoff).
3. **Other bounds already track the live height** (from B62): ground face, backgrounds, lift shaft, foreground
   edge, hurt-flash border, dark overlay, sky, bottom labels. Touch controls + HUD are CSS/DOM-anchored to the
   viewport, independent of `FLOOR`, so they stay put.

Verified: smokes **205/205 + 144/144**; gameplay probe (exit walk + aim) PASS; mid-run **resize probe** PASS
(floor 224→194→254, player + platforms track, stays grounded); 0 page errors. `?mobs=classic` baseline reachable.

**Deferred (user, next pass):** bullet-pattern polish. Because the playfield height now follows the screen, tall
displays give enemy fire more vertical air to travel; the bullet-hell patterns are to be tuned/rebalanced for the
expanded headroom in a later pass. The dynamic playfield stays as shipped (no fixed-height cap).

## Build 62 — CORE RENDERING, DASH OVERHAUL & DEV MODE

User: *"Apply the following updates: 1. Overall Game Sharpening — unify visual sharpness/crispness across all
sprites, tiles, VFX, UI. 2. Projectile Layering — enemy bullets in FRONT of the MC's bullets so thick weapons
(like the Arc) never hide incoming enemy attacks. 3. Room Layout Spacing — exit door further right, away from
the last large door. 4. UI Naming — 'Dev build' → 'Dev Mode'. 5. Dash Mechanic Overhaul as a core gameplay
pillar — improve movement responsiveness/feel; upgrade Dash GFX/VFX/SFX so startup, active dash, and recovery
feel crisp and impactful."* Defaults approved: dash i-frames on, ground+air, short cooldown, cancel-into-attack.

1. **Pixel-perfect sharpening.** The scene now blits at a whole-number device-pixels-per-game-pixel zoom
   (`z = floor(canvas.height / BASE_H)`), sized in `resize` and presented in `presentFrame`. Every game pixel
   is exactly z×z device pixels — uniform, crisp, no fractional shimmer. The scene is sized UP to whole
   rows/columns (`ceil`) so the blit fills the screen **edge-to-edge with no letterbox band**; `scene.height`
   stays ≥ `BASE_H` so the floor + top HUD never crop, and the extra rows below the floor render as ground
   (renderers bound at `scene.height`, not `BASE_H`). Text labels + pointer aim map through the same integer
   zoom. Intentional soft glow (auras, bloom, VFX) is preserved. Proofs: `shots/b62-sharpening.png` (gameplay),
   `shots/b62-fill-title.png` (title) — both fill to the bottom edge.
2. **Projectile layering.** `drawBullets` runs in two passes: player bullets (incl. the thick Arc beam) draw
   before the player; enemy bullets draw after the player/heat/arc/orbs. Incoming enemy fire is always legible
   on top of the MC's own projectiles. Proof: `shots/b62-projectile-layering.png` (spores in front of the Arc).
3. **Exit vestibule.** A 150px bare vestibule separates the last room-separating gate from the exit door
   (`EXIT_VESTIBULE=150`, `WORLD_W` 6400→6550, last gate = `EXIT_X−72−150` = 6198, exit = 6420 ⇒ ~222px
   separation, was ~72). The exit reads as its own space. Proof: `shots/b62-exit-spacing.png`.
4. **Dev Mode naming.** All "Dev build" labels/aria/comments renamed "Dev Mode". Code 2468 / `?dev=1` unchanged.
5. **Dash overhaul (core pillar).** Recharge 3s→**1.3s**; duration .2s with an ease-out burst curve
   (`k=1−(1−t/dur)^2.6`, vx `360→110`); **i-frames** for the dash + a short recovery window; **cancel-into-attack**
   (firing mid-dash drops the dash and keeps momentum). Distinct phases: **startup** coil + flash + `dashStart`
   chirp, **active** tapered ribbon + speed lines + bright ghosts + glow head + `dash` zip, **recovery** landing
   shockwave pop + reticle + `dashEnd` thud. Guide text updated to "1.3s recharge" in HUD and pause panel.
   Proofs: `shots/b62-dash-active.png`, `shots/b62-dash-pop.png`.

Smoke: **205/205 eldritch + 144/144 classic** (adds 16 dash/exit-spacing checks per mode). Dash correctness is
asserted numerically (engage, cooldown, i-frames, trail, landing accuracy, cancel-into-attack); the stills are
supplementary. `?mobs=classic` baseline still reachable.

## Build 61 — HOLLOW CHOIR

User: *"Add the new 5 infected sentries, and overhaul the 5 infected robots. Use the new sentry and robot
models (except amalgam it must be a new model) but a distinct change on their color, atks, aura, sprites,
details, vfx, and sfx; overall design and feel. They feel more scary and ominous than the uninfected ones.
Some drop 1-2 T1 slimes but uncommon."*

1. **Two full infected columns (T1–T5).** Robot: HOLLOW RIVET → GRIEF HUSK → OSSUARY BULWARK → PYRE REGENT
   (hover) → CHIASM ENGINE (boss). Sentry: DIRGE OCULUS → SUTURE KITE → THRENODY PRISM → REQUIEM HALO →
   VIGIL PANOPTICON. T1 infected are MC-height (26px); each ladder's size strictly increases; five distinct
   form factors per column (reusing the clean robot/sentry models, not scaled variants).
2. **Corruption kit (`85-eldritch-render.js`).** `drawInfectedMech` wraps the clean model draw with a
   `corruptMap` hex remap (oxidized green-black chassis, red aggression eyes) applied in `lookColor`
   (`10-core`) and `lightSprite` (`70-world`) *before* tint/cache so infected palettes never poison the
   clean cache. `corruptionOverlay` adds a miasma aura, glyph ring, tier-scaled goo growths, red goo-eyes,
   tentacles (≥T2) and ichor drips — so every tier differs in color, aura, sprite details and VFX.
3. **New amalgam model.** `drawAmalgam` is an entirely new fused boss: half broken chassis / half goo mass,
   toothed goo maw, four-eye crown, tentacles, counter-rotating rings and a four-thruster hover skirt.
4. **Distinct attacks + SFX.** Infected fire weaving `spore` projectiles (`eldSpore`, drip trail) plus
   tier-scaled fan/toll/pyre/halo/crossbells/mine intents. Two new parametric voices — `infSpore` (wet
   squelch) and `infWail` (dissonant choir wail) — registered in `SFX_KEYS` and synthesized per-species in
   `30-audio.js`, so each infected unit sounds like the same organism in a lower, wetter register.
5. **Uncommon slime drop.** On death, infected have a ~24% chance (`burstSpawn`, `60-enemies`) to release
   1–2 T1 GRAVE MILK slimes (`slime`), most kills drop nothing. Verified uncommon (some-but-not-all) and
   capped at 2 in the smoke.
6. **Baseline + catalog.** `?mobs=classic` stays reachable (infected overhaul is eldritch-only). The mob
   catalog pages 10-per-page to fit 27 keys on the fixed 240px scene.

Proofs: `shots/b61-infected-robot-ladder.png`, `shots/b61-infected-sentry-ladder.png`,
`shots/b61-infected-vs-clean.png`, `shots/b61-amalgam-new-model.png`, `shots/b61-spore-attack.png`,
`shots/b61-catalog-paging.png`. Smokes: 186/186 eldritch + 128/128 classic.

**Follow-up fix — frantic eyes.** The infected goo-eyes/growths jittered frantically while moving. Root
cause: `eldSeed(e)` derives the art seed from position (`e.x*13.7 + e.y*7.3`), and the corruption kit uses
that seed as a direct *angle* for eye/growth placement — so a 2px move teleported them (measured eye offset
6 → −3 → −7 → 7 per frame). Fix: every enemy now carries a stable `artSeed` (assigned once in `initEnemy`),
and `eldPose` uses it for infected units (`sp.infected`), so placement/blink no longer depend on position.
The clean legion and slimes keep their existing position-seed look (unchanged). Verified: infected eye offset
is now constant across movement for robots, sentries and the amalgam (`shots/b61-eyes-fixed.png`). Added a
regression guard asserting infected art-seed invariance under movement. Smokes: 189/189 eldritch + 128/128 classic.

## Build 60 — POLISH CORRECTIONS

User clarified three Build 59 items; corrected and verified:

1. **The doors that seal are the large room-separating gates, not the floor airlock.** Added a per-room
   entry seal: walking forward into room R (>0) starts `floor.entry`; the gate behind (rooms[R-1].gate)
   seals once Aurel is **10% of the room width past it** (`gate.x + ROOM_W*.10`), with a 1.6s fallback so
   lingering can't stall the room. The gate closes (`open=false`, `sealed=true`, animated `openT→0`),
   shows a dim lock + **SEALED** label and no "ready" chevrons, and won't re-open. Room R's enemies stay
   dormant until the seal, then activate. The Build 59 airlock entrance is kept as the floor-entry
   animation (room 0). Verified: enter R1 at aware 0 → seal at px≈1391 (gate.x 1260 + 128) → aware 2
   after; visual `aurel/shots/gate-sealed.png`. (`60-enemies.js`, `40-game.js`, `70-world.js`)
2. **Elevator: wiring in the cabin MIDLINE, solid metal side rails.** Reverted the Build 59 side-rail
   removal — the tube's side guide rails are defined metal again. The traveling-cable wiring
   (`drawLiftWiring`) now runs down the cabin **midline (cx), top to bottom**, behind the glass car,
   visible above and below it (replacing the old 2-line central cable). Visual
   `aurel/shots/elevator-wiring.png`. (`50-combat.js`)
3. **Ship flies in from fully off-screen on return-from-pause.** `toMainMenu()` now sets `menuClock = 0`
   (was 1.5, which left the ship midway on screen) and lets the entrance cues play in order, so the ship
   enters from the left edge and glides to rest. Visual `aurel/shots/title-flyin-offscreen.png` (early
   frame shows only the nose tip at the left edge). (`70-world.js`)

### Verification
- Smoke green: **143/143 eld + 100/100 classic ALL GREEN**.
- Behavioural harness: inter-room seal position + dormant-until-seal + post-seal aggro; real-frame proofs
  for the sealed gate, the corrected elevator, and the off-screen ship start.
- **Unverified on a real device:** feel of the gate seal pacing and the ship fly-in motion.

## Build 59 — POLISH BATCH

User feedback list (7 items), all landed and verified:

1. **Room door seals by position; encounter starts on seal.** The entry airlock now closes once Aurel has
   walked **10% of the room width** past the door (`SPAWN_X + ROOM_W*.10` ≈ x278), not on a fixed timer.
   Enemy AI + contact damage are gated dormant while `floor.intro && !intro.closed`; the room "level"
   begins the instant the door seals. `scripted()`/`scriptedInput()`/`airlockOpen()` re-driven off
   `intro.closed`/`closeT`. Verified: door-check shows Aurel walks in at awareness 0, seals at px≈279,
   combat unlocks after. (`40-game.js`, `60-enemies.js`)
2. **UNLI life also shields PWR.** `hurt()` now gates power loss behind `!dev.life` (same as HP); the hit
   popup reads "UNLI LIFE" while the toggle is on. Verified: OFF hp5→4/pwr8→7, ON hp5→5/pwr8→8.
   (`50-combat.js`)
3. **HUD never overlaps the D-pad.** The touch HUD now fills exactly the safe band between D-pad and FIRE
   (`width:auto` + left/right calc + max-width cap + `min-width:0`), so the box can never grow past the
   band; modules shrink inside it on narrow phones. Measured clear at 844/667/568/480 landscape.
   (`00-head.html`)
4. **Elevator shaft: wiring instead of 2 metal bars.** Removed the solid guide rails (tube frame + cabin
   sides); added `drawLiftWiring` — swaying traveling-cable bundles with scrolling junction clips behind
   the glass car, like a real elevator. (`50-combat.js`)
5. **Elevator down-arrow, no text.** Replaced the cabin's "LIFT 01 / TRANSFER" label with a pair of
   down-chevrons (direction only; the manifest carries the words). (`50-combat.js`)
6. **Bigger rider in the elevator.** Aurel is drawn at 1.7× about his planted feet inside the cabin window
   so he reads clearly instead of tiny. (`50-combat.js`)
7. **Cleaner title fly-in + RESUME label.** Ship entrance damps the idle bob until arrival and eases thrust
   from a bright entry burn to idle (glides in, settles). Main-menu resume button reads **"RESUME"** only
   (no deck/floor suffix). Verified: label="RESUME", New Run appears with a save. (`70-world.js`,
   `40-game.js`)

Also exposed `startLift` + `lift` on the `?harness=1` hook for elevator verification.

### Verification
- Smoke unchanged and green: **143/143 eld + 100/100 classic ALL GREEN**.
- Real headless-Chromium frames: `aurel/shots/elevator-wiring.png` (wiring + bigger rider + down-arrow),
  `hud-no-overlap.png` (HUD clears D-pad/FIRE), `title-entrance.png` (settled menu ship).
- Behavioural harness checks: door seal position + dormant-until-seal, UNLI hp/pwr block, RESUME label.
- **Unverified on a real device:** touch feel of the HUD gutter and the title fly-in motion smoothness.

## Build 58 — FORM FACTORS: ground-robot variety pass

Direction (user feedback on Build 57): the ground robots read as *"scaled and added a few details"* — they
wanted genuinely different **forms, shapes and form factors**, especially on the ground tiers.

### What changed (render-only; hitboxes, HP, sizes, movesets, balance untouched)
- **T2 PISTON MK.II** — rebuilt from a biped into a **low tracked assault chassis with a turret torso**:
  no legs; scrolling tread links + road wheels (tread roll follows actual travel), sloped glacis hull,
  rear exhaust stack, a turret whose visor scans when calm and whose barrel elevates on the windup and
  kicks on the volley.
- **T3 BULWARK MK.III** — rebuilt from a slab biped into a **heavy tripod siege walker**: two braced side
  legs (hip → outward knee → planted foot, slow stomp cycle) plus a rear center leg, an elevated armored
  casemate, an angled siege mortar, rear heat vents, and a tall frontal shield slab that raises on the
  burst windup — its frontal-armor mechanic made visible.
- **T1 RIVET** stays the light biped scout (the simple baseline).

The robot ladder now spans five distinct chassis types: **biped → tracked turret → tripod siege →
hover-jet (T4) → hover-capital (T5)**.

### Verification
- Real headless-Chromium frames read back: the family shot (`aurel/shots/robot-family.png`) shows all five
  distinct silhouettes with red aggression lamps; idle tracked form in `robot-ladder.png`.
- Smoke unchanged and green: **143/143 eld + 100/100 classic ALL GREEN** (render-only pass).

## Build 57 — STEEL LEGION: uninfected robot + sentry families

Direction (user): *"Overhaul the 5 uninfected robot mobs. One for each tier. All ground units except T4/T5
which can have a hover skill using thrusters. All 5 scale in size, T1 as tall as the MC. Different looks
(shape and form), appropriate colors, no animal themes. Sci-fi / terminator vibes, red light indicators on
body/eyes/hands when aggressive. Complete SFX + GFX fitting the bullet-hell theme, compatible with the
level scenery art style."*

### The five chassis (one per tier, size ladder, T1 = MC height 26)
- **T1 RIVET MK.I** (`robot`, 20×26) — light bipedal scout, cyclops optic, arm cannon.
- **T2 PISTON MK.II** (`enforcer`, 26×32, **new species**) — medium assault frame, twin shoulder pistons,
  visor slit, arm rifle; burst / fan attacks.
- **T3 BULWARK MK.III** (`warden`, 32×40) — heavy armored slab, big shoulder plates, recessed head, shield
  arm; keeps frontal armor.
- **T4 REGENT MK.IV** (`wardenPrime`, 36×46) — elite hover frame, thruster legs, heat-sink fins, crown
  sensor array, dual arm cannons. **Thruster hover skill.**
- **T5 MARSHAL MK.V** (`foreman`, 56×64) — command boss, thruster skirt (4 nozzles), massive torso,
  shoulder cannons, command crown. **Thruster hover skill** (lifts, rains a radial barrage, settles).

### Design language
- Shared **mech toolkit** (`85-eldritch-render.js`): beveled armor plates (dark recess + lit top-left
  bevel), rivets, piston limbs, a cyan environment glint and ambient occlusion — the same material
  language as the hull scenery (HEII V21 §1, carried from V20). Gunmetal steel ramp per chassis; no animal forms.
- **Red aggression indicators** (`mechAggro` + `mechLight`): recessed lamps on eyes / body cores / hands
  idle dim and blaze **red with bloom** when the unit is aggressive (intent / windup / charge / awareness).
- **Thruster hover** (T4/T5): a periodic skill — lift on thrusters (`mechThrust` SFX + animated exhaust
  plume), hold altitude, strafe and fire aerial fans / radial barrages, then settle back to the deck.
  T1–T3 stay ground-bound.
- **SFX:** dry mechanical voice configs (square/saw, low wetness, metallic formants) drive the existing
  fire/windup/aggro voices; a new `mechThrust` voice covers the hover ignition + burn.
- Hitbox sizes now follow the visible ladder (T1 = MC height). HP, tiers, spawn pools and attacker caps
  preserved; `enforcer` added to Orange/Purple pools. `?mobs=classic` still reachable.

### The five sentries (uninfected air watchers, size ladder, all hover)
- **T1 OCULUS MK.I** (`sentry`, 30×26) — small recon drone, single central optic, stub wings.
- **T2 VECTOR MK.II** (`sentry2`, 34×30, **new**) — twin-optic interceptor, swept wings, forward cannons.
- **T3 PRISM MK.III** (`sentry3`, 38×34, **new**) — armored hexagonal hull, central optic, side sensor pods.
- **T4 HALO MK.IV** (`sentry4`, 42×38, **new**) — multi-optic halo ring, central core, orbiting sensor pods.
- **T5 PANOPTICON MK.V** (`sentryBoss`, 62×56, **new, dev-only secret boss**) — a giant ring of watching
  optics around a core eye; holds altitude and rains ring / spiral / cross barrages. `testOnly: true`, so it
  never appears in normal floor generation — only via the dev spawn panel ("PROVISIONAL · DEV ONLY").

Sentries share the mech material language but read as drones (no animal forms): cyan/amber optics that blaze
**red** when aggressive, anti-grav hover plumes at every tier. Attack ladder: T1 volley/mine → T2 adds halo →
T3/T4 add cross-bells. `sentry2/3` join Orange/Purple pools; `sentry4` arrives via the Purple special upgrade.

### Verification (agent self-verification)
- Real headless-Chromium frames read back: all five robot chassis in-scene with red aggression lights and
  T4/T5 hovering on thrusters (`aurel/shots/robot-family.png`); all five sentries hovering with red optics
  (`aurel/shots/sentry-family.png`); size ladders in the catalog (`robot-ladder.png`, `sentry-ladder.png`).
- Smoke **143/143 eld + 100/100 classic ALL GREEN**. "steel legion" + "sentry family" sections assert the
  family flags, T1 = MC height (robots), strictly increasing T1→T5 size ladders, T4/T5 robot hover vs T1–T3
  ground, sentries are air, `enforcer`/`sentry2` attack, REGENT hover lift, PANOPTICON holds altitude,
  PANOPTICON is `testOnly` and never leaks into normal floor generation. `mechThrust` in the SFX voice sweep.

### Next pass
Infected-robot column (T1–T5) to complete the 20-enemy grid.

## Build 56 — projectile telegraph match

Direction (user): *"Enemy projectile targeting bugged. Some attacks show an outline but go in a different
direction. Fix."*

### Root cause
The eldritch **goo spit** (T1–T4) drew a ballistic lob telegraph (`drawLobArc` / `drawLobTarget` — an arc
landing at the player's feet) but fired a **straight** `eldOrb` along the lob's *initial tangent*. A lob's
initial angle points upward to compensate for gravity, so the straight orb sailed up-and-over the player
while the outline landed at their feet — outline and projectile disagreed. Two compounding issues:
1. **Trajectory:** `eldOrb` has no gravity; the spit fired `cos/sin(lobAngle) * speed` straight, not the arc.
2. **Origin:** the spit telegraph was drawn from the toll/pyre muzzle offset (`e.x+dir*12, e.y+10`) instead
   of the goo's actual mouth (`e.x, e.y+4`).
Classic spit (`spitTar`) and eld toll/pyre (`eldBell`) were already ballistic and correct — the goo spit was
the outlier. No other attack fires straight along a lob angle (verified by search).

### Fix
- **`eldLob` helper** (`65-eldritch-enemies.js`): fires an orb with the locked lob's exact `vx/vy/g`, so it
  follows the same ballistic arc the telegraph draws (bullet update already applies `b.g`).
- **Goo spit firing** now uses `eldLob` for the single spit and each fan lob (T3), from `e.x, e.y+4`.
- **Spit telegraph origin** corrected to `e.x, e.y+4` with a landing target; toll/pyre keep their own offset.
- Hitboxes, damage, windup/telegraph floors, intervals and the Build 55 temper are all unchanged — only the
  projectile's flight path now matches its outline.

### Verification (agent self-verification)
- Real headless-Chromium frame read back: the spit orb visibly arcs down toward the player
  (`aurel/shots/spit-projectile-arc.png`); telegraph reference `spit-telegraph.png`.
- Smoke **108/108 eld + 80/80 classic ALL GREEN**. New regression checks force a spit and assert the fired
  projectile **has gravity**, its **horizontal velocity equals the locked lob**, and it **lands at the
  telegraphed target** (within 20px).

## Build 55 — goo trail fix + aggression temper

Direction (user): *the underside of the slimes has ~4 vertical thin lines that follow the model
everywhere and go past the floor (looked like a jump trail). Fix it: slime residue must never pass the
floor, and a trail should show only when moving and jumping, respecting floor/air physics. Also nerf the
slimes' aggression — they're always near and attacking with no room to recuperate; add attack-interval
balancing and let them keep distance. T4 may stay aggressive but T1 must be basic.*

### Baseline recorded before the change (HEII rule)
Build 54 goo drew `gooFolds` with a sign bug (positive `H` → folds rendered *below* the feet anchor, past
the floor) and `gooDrips` always-on (also poking below the floor) — the "4 vertical lines everywhere."
Behavior: all goo tiers shared the global `A.interval` (~1.6–4s by difficulty) with **no standoff, no
retreat, no pack spacing**, and always hopped straight at the player → constant contact pressure.
Baseline look captured in `.scratch/final-family.png` (Build 54, lines visible below floor).

### Visual fix — residue respects the floor, trail only on motion
- **`gooFolds` sign corrected** (`85-eldritch-render.js`): folds now use `-h` so they sit *inside* the mass
  (above the feet for a mound, below the anchor for a hanging sac) — never past the floor. This removes
  the permanent below-floor lines.
- **`gooDrips` is now a motion trail**: returns early when the goo is idle on the ground. Airborne
  (jump/fall) it hangs drips from the underside **clamped to the surface below** (`surfaceBelow`), so
  residue stops above the floor. Grounded + sliding it draws a short residue smear behind the motion,
  sitting on the floor. Idle = clean.

### Behavior nerf — per-tier interval + spacing (eldritch only; classic baseline untouched)
- **`GOO_TEMPER` table** (`20-roster.js`), read by `eldSlime`: per-tier attack `interval [min,max]`,
  `standoff` gap, `hop` pace multiplier, `chase` range, post-attack `retreat`/`pause`.
  - T1 GRAVE MILK: interval 3.4–4.8s, standoff 80, chase 150, retreats — **basic**.
  - T2 FEVER APOSTLE: 2.6–3.6s, standoff 58. T3 BROOD CHANCEL: 2.2–3.2s, standoff 66.
  - T4 SPINE THRONE: 1.3–2.0s, standoff 26, chase ∞, no retreat — **stays aggressive**.
  - T5 MOTHER BELOW keeps her own boss pattern timer (untouched).
- **`gooInterval`** scales the tier interval by `?pace` and mildly by difficulty (never below the tier's
  basic floor). Telegraph/windup floors are unchanged.
- **Spacing in the hop logic**: keep the standoff gap (back off when too close), don't chase past the
  tier's chase range, **hold back when ≥2 other goos are already on the player** (`gooCrowd`), and retreat
  after a ranged attack. Hop pace slowed by the tier `hop` multiplier. This gives room to recuperate.

### Verification (agent self-verification)
- Real headless-Chromium frames read back: idle goo sit clean on the floor (no below-floor lines);
  airborne goo show clamped drip trails; sliding goo show a ground smear. Proof shots in `aurel/shots/`.
- Smoke **105/105 eld + 80/80 classic ALL GREEN**. New checks read `GOO_TEMPER` (T1 interval floor > T4
  ceiling; T1 standoff > T4; T1 chase < T4; T1 retreats / T4 presses; monotone T1→T4) **and run the real
  update loop**: over 15s T1 attacks fewer times than T4 (4 vs 7) and keeps a larger average gap.

## Build 54 — volumetric goo, matched to the scenery

Direction (user): *"a complete revamp again on the scary alien slimes. Models with depth, complexity
that is matching with the levels scenery artstyle."*

### Baseline recorded before the redesign (HEII rule)
Captured real gameplay frames of the Build 53 goo **before** any edit, at gameplay scale, via the
standing headless-Chromium path (`aurel/tools/shot-game.mjs`): `.scratch/before-family.png`,
`.scratch/before-boss.png`, plus `.scratch/scenery.png` as the style target. Diagnosis from those
frames: the goo was **flat** next to the hull — T5 read as a spiky star (not liquid), eyes were white
stickers, the maw a flat tooth strip, and bodies had none of the scenery's depth language. The Build 53
look stays reachable at its pinned commit (`3a28c30`) download; replaced render paths were retired in
this same pass (no dead old renderer kept behind a knob).

### The scenery's depth language (extracted from `70-world.js` drawBackground)
Every hull form reads as depth because it pairs a **dark recess + a lit bevel**, adds **screws/rivets**,
is lit from the **top-left ceiling fixtures** with **cyan glints**, uses **vertical gradients** and
**ambient occlusion**. The goo now speaks the same language.

### What changed (visual only — all hitboxes, sizes, behaviors, tuned numbers preserved)
- **New shared material system** in `85-eldritch-render.js`: `gooRamp()` derives an occlusion→deep→mid→
  skin→lit ramp plus a cyan rim, specular, pore and glow tone from each species' `body`/`ichor`.
  `gooVolume()` shades any outline as a lit 3D glob — layered insets biased toward the top-left light,
  a cyan environment rim on the upper-left silhouette, and a soft wet sheen with one bright glint.
- **Beveled detail** to match the hull: `gooPores()` (recess + lit lip, the goo's "screws"),
  `gooFolds()` (flowing dark-recess + lit-bevel currents), `gooAO()` (contact shadow), and a subsurface
  `lightSprite()` ichor glow welling through the mass.
- **Embedded eyes** — `gooEye()` replaces `eldEye()` inside the five goo renderers only: a recessed
  socket, shaded eyeball (lit top / shadowed base), iris, pupil and cyan glint, so eyes read as organs
  set into the goo, not stickers. Non-goo mobs keep `eldEye()`.
- **Recessed maw** — `gooMaw()` gains a dark throat + deep gullet, a lit gum ridge, beveled fangs with
  shaded roots, and an inner glow when it opens.
- **Rounded liquid T4/T5** — `gooBlob()` now uses angle-based broad lobes (20 / 24 samples, amp .08 /
  .07) instead of per-vertex spikes, so both read as thick rounded Muk-like globs with real volume.
  T5 keeps ten scattered embedded eyes, no headpiece, 2× size; internal currents are recess+bevel folds.
- **Volumetric hang + drips** — `gooHang()` is a rounded sac shaded by `gooVolume()`; `gooDrips()` and
  hang drips get a lit left edge, shaded right edge and a specular bead. T2 fever-spines and the T4
  spine-crown get lit/shaded faces; T3 brood sacs get socket + highlight.

### Verification (agent self-verification, real frames at gameplay scale)
Captured and **read back** after frames: `.scratch/final-family.png` (T1–T4 ladder), `after2-boss.png`
(T5), `final-hang.png` (T2/T3 hanging). Confirmed: rounded volumetric bodies with light-direction
shading + cyan rim, embedded eyes, recessed fanged maws, beveled pores/folds, subsurface glow — the goo
now matches the hull's depth and detail. Escalation T1→T5 preserved. Proof shots saved to `aurel/shots/`.

## Build 53 — ceiling goo + liquid T4/T5

Direction (user): *alien jumps need dynamic animated undersides, rounded bottoms when jumping; remove
CHOIR OF ONE; rework T4/T5 — big, so more animated angles and curves, a glob of liquid like Muk; remove
the T5 boss's small-slime headpieces, eyes in many parts of the body instead of all at the head; T5
twice as big; T2/T3/T4 slimes can spawn on the ceiling and drop when aggro, T4 can jump back up to the
ceiling — animated, with liquid droops and jump animations.*

### What changed
- **Rounded animated undersides in the air.** `gooMass()` gains an `air` mode: when a goo is airborne
  (pounce / drop / reclimb) the flat puddle is replaced by a rounded sagging underside with three
  animated liquid droops that stretch and bead; rising stretches the mass, falling broadens it. T4/T5
  use `gooBlob()`, whose morphing polygon outline is rounded at the bottom by construction.
- **CHOIR OF ONE removed** from the eldritch roster. The `ceiling` key stays in `SPECIES` only so
  `?mobs=classic` keeps its ceiling slime; in eld it is flagged `retired`, excluded from spawn pools,
  the dev spawn buttons, and the `?dev=mobs` catalog. The goo family takes the ceiling niche.
- **T4 SPINE THRONE / T5 MOTHER BELOW reworked** as true globs of liquid: `gooBlob()` draws a
  continuously morphing outline (14 / 18 vertices, dual-sine radius modulation → many animated angles
  and curves), layered dark/mid/light, moving wet sheen, and thick pseudopod arms (`tentacle()`).
  T4's bone-spine crown rides the moving surface; T5 has **no headpieces** — ten eyes scattered across
  the whole body, drifting with the goo flow and blinking independently, plus internal flow currents.
- **T5 MOTHER BELOW doubled:** hitbox 72×46 → **144×92** (hp unchanged at 1000). Dark-room eyes and
  glow spread across the larger body; the catalog scales her cell to fit.
- **Ceiling goo (T2 hunter / T3 bigslime / T4 alphaHunter):** `ceilDrop` flag; up to 2 per room spawn
  hanging at `CEIL_Y` (35% chance each, eld only). While hanging they drip (animated `gooHang()`),
  creep toward the player, and fire **no bullets**. When aggro and the player is below within 46px they
  telegraph a **drop** (≥ .5s windup + a dashed lane marker to the floor) and fall as a contact hazard;
  landing splashes (squash + burst + shake). **T4 can reclimb:** when the player is > 130px away it
  telegraphs a crouch (≥ .5s + glyph ring) and leaps back to the ceiling to re-hang (cooldown 7–11s).
  All three render a distinct hanging form (fever spines / brood patches / spine crown) with liquid
  droops, and a stretched rounded form while falling or climbing.

### Compensating changes (named explicitly)
- `ceiling` retired in eld (classic unchanged); spawn pools replace it with `hunter` (deck 0/1) or
  `bigslime` (deck 2). `TIER_CLASS` / attacker caps / bands unchanged.
- `tarmother` hitbox doubled (both paths share `SPECIES`, so classic also gets the larger box; classic
  *look/moveset* unchanged). Smoke `BASE` updated; new checks cover retirement, `ceilDrop` flags,
  hang→drop telegraph floor + landing, no-fire-while-hanging, and T4 reclimb→re-hang.
- Fairness floors intact: drop/reclimb windups ≥ .5s, attacker caps and global spacing unchanged,
  every ring keeps its dodge gap. Movesets otherwise unchanged.

## Build 52 — the goo ladder

Direction (user): *there should be 5 slimes, one for each tier; alien slime should be dark purple,
shape dynamic — thick liquidy goo like Muk; each bigger and scarier than the previous; remodel all
5, distinct from one another.* Build 51 was approved overall; this pass remodels the slime family
only, category-by-category iteration.

### Family mapping (one goo per tier)
| tier | key | name (kept) | hitbox | dread motif |
|---|---|---|---|---|
| 1 | slime | GRAVE MILK | 26×18 | small wrong puddle; two sunken eyes, simple maw |
| 2 | hunter | FEVER APOSTLE | 32×24 | leaner/taller fever goo; bristling spines, lunges |
| 3 | bigslime | BROOD CHANCEL | 40×30 | brood sac; unborn silhouettes in translucent patches, many eyes |
| 4 | alphaHunter | SPINE THRONE | 50×36 | huge regal mound crowned with a throne of tall bone spines |
| 5 | tarmother | MOTHER BELOW | 72×46 | colossal goo queen; goo arms, crown of drowned heads, vast maw |

Ceiling CHOIR OF ONE stays a separate ceiling species, not part of the goo ladder.

### Shared goo renderer (dynamic, Muk-like)
- `gooMass()` in `85-eldritch-render.js`: spreading puddle base + undulating lumpy mound (per-bump
  sine phases from `seed`, so every individual wobbles differently), rim light + moving wet sheen.
- `gooDrips()`: thick drips that stretch, bead, and fall on a slow cycle. `gooMaw()`: shared toothed
  mouth that opens with the attack windup. All five share these so they read as one organism growing
  tier by tier; palettes darken with tier (`25-eldritch-roster.js`), all dark purple, eyes pale violet.
- Geometry comes from `SPECIES` tables; squash/stretch/air states preserved from Build 51 brains.

### Compensating changes (user-approved restructure — named explicitly)
- **hunter retiered 3 → 2**: hp 240 → 180 (`TIER2_HP`), hitbox 29×21 → 32×24, glow → `#b06aff`.
  `TIER_CLASS` hunter 2 → 1 (attacker cap 2, difficulty band [.4, .65]); hunter now in deck 1's base
  species pool (was floor ≥ 1 only); deck 2 pool unchanged.
- **bigslime** 40×29 → 40×30; **alphaHunter** 29×21 → 50×36 (glow `#b87aff`); **tarmother** 72×44 → 72×46.
- Smoke harness `BASE` table updated to these approved values (test follows the tables, not literals).
- Movesets, telegraphs, fairness floors, brains, SFX voices, and all non-slime mobs unchanged.
- `?mobs=classic` still reaches the Build 50 look + movesets. Both paths share the `SPECIES` table,
  so the hunter retier / new hitboxes apply in classic too; only the *look and movesets* are baseline.

## Build 51 — full overhaul of all 15 mobs

Direction (user): *new looks, movesets, animations; new VFX and SFX; high definition; Lovecraftian,
ominous, xenophobia-inducing (cosmic dread of the alien/other); bullet-hell-ready design.* One pass.

The ship has been colonized by a single invading presence — **THE CHOIR BELOW**. Every mob is one
manifestation of it: bone-white chitin over void-black gaps, wet translucent flesh, too many eyes or
none, mouths where eyes should be, bioluminescent lures, rings that turn against each other. Hazard
readability is preserved: enemy fire stays hot (amber / blood / violet) against the cool ship steel,
and every attack telegraphs.

### What is preserved from Build 50 (do not drift)
- (Build 52 note: tier/hitbox/hp for the five goo mobs and hunter's pool placement were changed by
  explicit user direction — see above. Everything else below still holds.)
- Species keys, `kind`, `tier`, `w`, `h`, `hp`, spawn pools, tier bands, attacker caps (2 / 3),
  `aggression()` curve, 1 HP per hit, coin / loot economy, warden front-armor rule, darkness / hidden
  states, test room, dev spawn buttons, boss phase thresholds (66% / 33%), boss reinforcements.
- All weapon behaviour, player kit (snap dash i-frames), HUD, slot machine, decks, music states.

### What is new
- 15 new names / titles, palettes, procedural HD pixel bodies + animation systems (`85-eldritch-render.js`).
- 15 new bullet-hell movesets with telegraphs (`65-eldritch-enemies.js`): aimed shard fans, gap-rings,
  sine wisps, lobbed bells that ring on impact, fused mines, safe-lane rain, ground waves, charges.
- New per-species VFX (ambient spores / ichor, glyph-ring windups, muzzle flashes, deaths) and SFX
  (parametric `eldVoice` per species + one-off tolls / drones, all procedural Web Audio).
- New enemy bullet archetypes rendered / trailed / lit through the existing bullet pipeline.

### Roster (key → new name · tier · signature pattern)
| key | name | tier | signature |
|---|---|---|---|
| robot | PALE AUGUR | 1 | aimed 3-shard fan + skitter lunge |
| slime | GRAVE MILK | 1 | slow spit orb + pounce; touch wail cross |
| sentry | WICK SENTINEL | 1 | locked 3-dart volley |
| ceiling | CHOIR OF ONE | 2 | **retired in eld (Build 53)** — classic only; goo family takes the ceiling niche |
| infected | HUSK CANTOR | 2 | aimed fan + toll-bell (rings on impact) |
| infectedSentry | SUTURE SERAPH | 2 | twin cross-bells + needle halo (gap-ring) |
| bigslime | BROOD CHANCEL | 3 | 5-orb fan + contraction gap-ring; splits on death |
| warden | JAW BULWARK | 3 | aimed burst + gnash charge → twin waves (front armor) |
| hunter | FEVER APOSTLE | 2* | telegraphed leap; apex spit + landing diagonal orbs |
| wardenPrime | PYRE HIEROPHANT | 4 | 5-shard fan + pyre lobs + slam wave + charge |
| alphaHunter | SPINE THRONE | 4 | double leap; landing gap-ring + crossed apex shards |
| foreman | OSSUARY LANCE | 5 | 5-lance fan, safe-lane verdict rain, charge, slam ring; calls at 50% |
| tarmother | MOTHER BELOW | 5 | silt rain (safe lane), spawn, pounce, wail double-ring |
| amalgam | THE CHIASM | 5 | machine/tar phases; schism counter-rotating rings; pull→slam |
| nullCantor | THE UNCHOIR* | 5 | dev-only pattern bed: ring / spiral / gap-ring cycle |

\* hunter tier 2 since Build 52 (was 3); see the goo-ladder section above for all geometry changes.

### Bullet-hell fairness floors
- Every pattern telegraphs: locked aim fans, lane markers, glyph rings, charge lanes. Minimum windups
  from `aggression()` (shot ≥ .45s, charge ≥ .5s) are never shortened.
- Attacker caps (2 basic/moderate, 3 hard/special/boss) + global attack spacing unchanged.
- Every ring has a dodge gap; orb speeds stay in the Build 50 band (~78–142 px/s). Snap dash i-frames
  let the player phase through fire. Soft enemy-bullet cap (`?bullets=`, default 240) protects frame rate.

### Dev knobs (declared)
- `?mobs=classic` — Build 50 baseline look + movesets (kept reachable until retired).
- `?pace=N` — multiplies attack interval / spacing (default 1). Telegraph floors unaffected.
- `?bullets=N` — soft cap on simultaneous enemy bullets (default 240).
- `?dev=1` — dev HUD + test room + per-species spawn buttons (names auto-update from SPECIES).
- `?dev=mobs` — tiled mob catalog: all 15 at native pixel scale, name + pixel count, tap to switch deck.
- `?harness=1` — exposes `window.__AUREL__` for the headless smoke harness only.

### Verification
- `node tools/smoke.mjs` — runs the full IIFE in a recording DOM/Audio stub; asserts load, 20 species,
  geometry/HP tables, per-species spawn→attack→render→death, telegraph floors, and that every eldritch
  SFX voice synthesizes audio nodes. `--classic` runs the baseline path. Build 58: **143/143 eld + 100/100
  classic ALL GREEN** (adds "steel legion" robot-family + "sentry family" checks: family flags, size ladders,
  T1 = MC height, T4/T5 robot hover vs T1–T3 ground, sentries are air, enforcer/sentry2 attack, REGENT hover
  lift, PANOPTICON holds altitude + is dev-only and never leaks into floor generation, mechThrust voice).
- Live preview: `node tools/serve.mjs` (port 8080).
- Visual verification: `node tools/shot.mjs` / `shot-game.mjs` render real headless-Chromium frames
  (isolated install in `/.scratch`; see `tools/SCREENSHOTS.md`). Visual/animation changes are
  self-judged from captured frames before handoff — this is **real-browser visual evidence**, not a
  device playtest. Proof shots live in `aurel/shots/`. Real-device feel, balance, and performance
  remain user-verified.

### Feature truth
- Build 58 mobs: **playable** (update + render + lighting + dark state + hit/death + sound + HUD + smoke).
  Active eld roster = 19 (CHOIR OF ONE retired; +enforcer, sentry2/3/4, sentryBoss). Goo family T1–T5
  volumetric with floor-respecting trail, per-tier temper, true-arc spit. **Uninfected robot family T1–T5**
  (RIVET / PISTON / BULWARK / REGENT / MARSHAL): five distinct form factors — biped scout, tracked turret,
  tripod siege walker, hover-jet, hover-capital — size ladder (T1 = MC height), red aggression lamps,
  T4/T5 thruster-hover. **Sentry family T1–T5** (OCULUS / VECTOR / PRISM / HALO /
  PANOPTICON): uninfected watcher drones, size ladder, red optics, hover at all tiers; PANOPTICON is a
  dev-only secret boss. Infected-robot column is the next pass.
- Baseline Build 50 mobs: **reachable** via `?mobs=classic` (15 species incl. the ceiling slime); classic
  slimes keep the original aggression (the Build 55 temper is eldritch-only).
- Build 53 goo look: **reachable** at its pinned commit `3a28c30` download (baseline preserved per HEII).
