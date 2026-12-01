# AUREL CRITICAL 2 — GAME_SPEC

- Title: AUREL CRITICAL 2
- Stage: 5 - Ship Polish (live iteration on an existing shipped build)
- Build: 51 "Eldritch Roster"
- Designated working base: `Aurel-CRITICAL-2.html` (single-file deliverable, from the user's "Aurel CRITICAL 2.html")
- Genre/hook: run-and-gun platform shooter vs an eldritch infestation; slot-machine gun economy
- Orientation/perspective: landscape, 2D side view, pixel-precise canvas
- House style: procedural neo-retro pixel art; hard edges; cached glow layers; one family look
- Core loop: clear 5 rooms per floor -> slot machine -> next floor; 3 decks x 3 floors; 3 bosses
- Controls: keyboard + touch + gamepad; tap-first HUD; auto-pause on blur
- Audio: procedural Web Audio only; separate music/SFX levels; state-based music

## Build 51 — mob overhaul (this pass)

- Scope: all 15 mobs get new looks, movesets, animations, VFX and SFX (user-directed)
- Theme: Lovecraftian / ominous / xenophobia-inducing; HD procedural pixel art
- Bullet-hell-ready design: every attack telegraphed, arena-bounded, with a dodge lane
- `?mobs=classic` restores the Build 50 roster looks and shot colours (known-good baseline)
- Baseline note: Build 50 behaviour logic (locomotion, fairness gates, HP tables) is unchanged
- `BUILD` constant = 51 (drives title label; bumped on this handoff)
- Names/titles changed (see roster); species keys, tiers, HP, w/h hitboxes, spawn pools,
  tier bands, and attacker caps stay at Build 50 values (fairness preserved)
- Boss phase banner text changed: "IT REMEMBERS YOU." / "THE SHAPE IS FAILING."

## Roster (key -> name -> tier / family)

- robot -> GAZER HOUND -> T1 machine (walker) — eye-stalk hound; needle gaze bursts, blink spread
- slime -> SILT LARVA -> T1 organic — tar slug with drowning faces; ichor lobs, drifting spores
- sentry -> VIGIL EYE -> T1 machine (flyer) — iris in bone socket; dart volleys, blink sweep
- ceiling -> CHANCEL DRIP -> T2 organic (ceiling) — hanging censer choir; drips, hymn spread, drop
- infected -> MIMIC HUSK -> T2 organic (walker) — crew shape worn wrong; false-face spore fan, weeps
- infectedSentry -> WOUND KITE -> T2 organic (flyer) — stitched skin wings; suture needles, cross lobs
- bigslime -> MAW WELL -> T3 organic — well of half-born bodies; ichor fan, 8-eye ring (rotating gap)
- warden -> JAW BULWARK -> T3 machine (walker) — walking portcullis; lance burst, floor crest, charge
- hunter -> FEVER STALKER -> T3 organic — hand-legged leaper; fever ring, long pounces
- wardenPrime -> ASH REGENT -> T4 machine (walker) — furnace knight; cinder rain (safe corridor), waves
- alphaHunter -> SPINE TYRANT -> T4 organic — two-faced quill leaper; spine bursts, chained leaps
- foreman -> THE PALE MARSHAL -> boss machine — 5-lance fans, eye rings (gap), lance spiral, slams; calls hounds at 50%
- tarmother -> THE DROWNED MOTHER -> boss organic — drowning rain (safe column), song-spore streams, sheds larvae; faster <40%
- amalgam -> THE CHIASM -> boss void — wrong-geometry crosses, folding rings, axis rains, pull+slam; calls husks at 60/30%
- nullCantor -> THE HOLLOW CANTOR* -> boss void (dev-only test) — double rings, hymn pulses; never in floor pools

## Systems

- MOVES table: per-design `choose` / `fire` / `volleyShot` / `fireBoss` / `tick` hooks
- Hooks own `e.intent` / `e.aimLock` / `e.lob` after `fire`; false falls through to classic behaviour
- Sustained patterns (spiral / song / wrong / hymn) run via `tick` between attacks
- New projectiles: `orb` (staring eye), `spore` (wobbling face-mote), `needle` (barbed dart),
  restyled `tar` / `wave` / lance; `family: bone | ichor | void` drives colour, trail, impact, light
- New SFX (14): eldritchCharge, wail, eyeBurst, needleShot, ichorLob, sporePuff, ringPulse,
  hymn, mawBite, spineBurst, boneLance, drownSong, voidChant, crestWave
- Death: machine sheds bone shards, organic bursts ichor, void dissolves; per-family colours
- Scenery: organic ichor pools w/ spores, machine bone dust, void sigils under bosses
- Telegraphs: aim fans, lob arcs + landing sigils, ring sigils, lane columns w/ cyan safe corridor

## Verification (Build 51)

- `node --check` on the extracted game script: passes
- `test/eldritch-smoke.js` (mocked execution): 355 draw-state renders, 9 bullet archetypes,
  30 scenery states, 90 moveset hook executions, all finite outputs — passes
- HTTP preview serves the file (200, all 15 draws present)
- Real-browser visuals and device feel: UNVERIFIED this pass (no browser in sandbox)

## Current next step

- Playtest one floor each on the new T1/T2/T3 mobs; report feel notes (pace, readability)
