# AUREL — GAME_SPEC

Single-file HTML game. Authoring source is split across `src/` parts; `node build.mjs`
concatenates them into the deliverable `AUREL.html`. One `BUILD` constant drives every label.

- **Current build:** 51 — "ELDRITCH ROSTER"
- **Working base:** `base-build50.html` (the uploaded `Aurel CRITICAL 2.html`, Build 50). Kept byte-exact
  in `src/` history; the Build 50 enemy look + movesets remain reachable at `?mobs=classic`.
- **House style:** HEII V16.6 (`HEII_V18.txt`) — polished procedural neo-retro pixel art, no AI PNG assets.

## Build 51 — full overhaul of all 15 mobs (this pass)

Direction (user): *new looks, movesets, animations; new VFX and SFX; high definition; Lovecraftian,
ominous, xenophobia-inducing (cosmic dread of the alien/other); bullet-hell-ready design.* One pass.

The ship has been colonized by a single invading presence — **THE CHOIR BELOW**. Every mob is one
manifestation of it: bone-white chitin over void-black gaps, wet translucent flesh, too many eyes or
none, mouths where eyes should be, bioluminescent lures, rings that turn against each other. Hazard
readability is preserved: enemy fire stays hot (amber / blood / violet) against the cool ship steel,
and every attack telegraphs.

### What is preserved from Build 50 (do not drift)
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
| ceiling | CHOIR OF ONE | 2 | 3-note falling hymn + drop; landing ring |
| infected | HUSK CANTOR | 2 | aimed fan + toll-bell (rings on impact) |
| infectedSentry | SUTURE SERAPH | 2 | twin cross-bells + needle halo (gap-ring) |
| bigslime | BROOD CHANCEL | 3 | 5-orb fan + contraction gap-ring; splits on death |
| warden | JAW BULWARK | 3 | aimed burst + gnash charge → twin waves (front armor) |
| hunter | FEVER APOSTLE | 3 | telegraphed leap; apex spit + landing diagonal orbs |
| wardenPrime | PYRE HIEROPHANT | 4 | 5-shard fan + pyre lobs + slam wave + charge |
| alphaHunter | SPINE THRONE | 4 | double leap; landing gap-ring + crossed apex shards |
| foreman | OSSUARY LANCE | 5 | 5-lance fan, safe-lane verdict rain, charge, slam ring; calls at 50% |
| tarmother | MOTHER BELOW | 5 | silt rain (safe lane), spawn, pounce, wail double-ring |
| amalgam | THE CHIASM | 5 | machine/tar phases; schism counter-rotating rings; pull→slam |
| nullCantor | THE UNCHOIR* | 5 | dev-only pattern bed: ring / spiral / gap-ring cycle |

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
- `node tools/smoke.mjs` — runs the full IIFE in a recording DOM/Audio stub; asserts load, 15 species,
  geometry/HP preserved, per-species spawn→attack→render→death, telegraph floors, and that every eldritch
  SFX voice synthesizes audio nodes. `--classic` runs the baseline path.
- Live preview: `node tools/serve.mjs` (port 8080). Real-device feel / visuals remain user-verified.

### Feature truth
- Build 51 mobs: **playable** (update + render + lighting + dark state + hit/death + sound + HUD + smoke).
- Baseline Build 50 mobs: **reachable** via `?mobs=classic`.
