# BURGER SHIFT — GAME SPEC

Build: 3
Stage: 4/5 (depth & balance in place; touch/polish pass pending a device playtest)
Base: `burger-shift/index.html` (built from `src/` by `build.sh`)
Branch: `arena/156cc2cc-playwright-mcp`

## Contract
- Genre: first-person cooking / service sim. No pixel art, no retro rendering — smooth-shaded 3D, PBR-ish materials, shadows, bloom.
- Orientation: landscape desktop + touch; portrait works but is cramped (landscape recommended on phones).
- Perspective: first person behind the counter, mouse/pointer-lock look or drag-look.
- Single-file deliverable: one `index.html`, no external requests, no fonts, no textures, no libraries.
- Size: ~103 KB raw / ~35 KB gzip; 23,466 baked world triangles.

## Art direction
- Night diner: warm tungsten + amber neon against cool window dusk; stainless, quarry tile, oak, red vinyl.
- All materials procedural in the fragment shader (tile, wood grain, brushed steel, bun crust + sesame, char, lettuce, terrazzo, fabric, plaster, dusk city with bokeh windows).
- Renderer: WebGL2, half-float HDR target, GGX direct spec, analytic interior probe for reflections, 2048² PCF shadow map from the window wall, procedural-height normal perturbation via screen-space derivatives, bloom (bright pass + separable blur) and ACES composite with vignette/grain.
- Palette: floor #33261c, steel #b8bcc0, oak #57381f, vinyl #8c1719, amber #ffb347, night sky #0d1020 → #6b3a20 horizon.

## Core loop
1. Ticket appears (right column) with a patience bar.
2. Cook: grill patties (8.4 s/side, flip with F), fryer baskets (~7.2 s), soda fill (stop at ~90%).
3. Assemble on the board: bun → patty → toppings (1/2/3) → wrap.
4. Serve at the counter, facing the right customer.
5. Pay + tip scale with quality and remaining patience; upgrades between days.

## Mechanics & numbers
- Doneness 0–1.45 per side; perfect band 0.78–1.12 (score 1.0), rare 0.62, raw 0.25, burnt 0.12.
- Fries golden 0.72–1.12; burnt past 1.32.
- Cup fill: 0.85–1.06 perfect; overflow >1.06 spills and scores 0.5.
- Prices: Classic 6, Cheeseburger 7, Deluxe 9, Double 10, Fries 3, Soda 2.
- Pay = price × (0.62 + 0.42q); tip = price × 0.45 × q × mood × 1.0/1.3 (neon upgrade).
- 6 shifts: 5/6/8/9/11/13 customers, patience 78→50 s (+22 s per extra item), targets 22→100.
- Reputation 5 hearts; a walk-out costs 1 heart; 0 = fired (wallet + upgrades kept).
- Upgrades: pro grill $25, turbo fryer $20, warm heat lamps $30, neon sign $18.

## Controls
- WASD / arrows move · mouse look (pointer lock on click, drag-look fallback) · E use · F flip all · 1/2/3 cheese/lettuce/tomato · Q bin · Esc/P pause.
- Touch (Chrome Android / iOS): left stick moves, drag anywhere looks, USE / FLIP / CHZ / LET / TOM / BIN buttons; circle ⛶ = fullscreen + landscape lock; portrait shows a rotate hint. Touch devices default to quality FAST with a 1.4× pixel-density cap (desktop 1.75×).

## Screen regions (owner)
- Top-left: day, wallet, shift pips. Top-right: reputation + served tally.
- Right column (below HUD): tickets. Centre: crosshair + interaction prompt. Bottom-left: held item.
- Bottom-left/right on touch: stick and action cluster. Centre-top: toasts. Bottom-centre: transient hint.
- Menus: one modal panel, one column, shared backdrop (the live 3D scene), title/pause/settings/help/result all reuse it.

## Verification status
- Logic: `node tools/smoke.mjs` — 39 assertions green (cooking, flip, assembly, serve, rejection, fryer, soda, burn, walk-out, lifecycle, shift end).
- Runtime: `node tools/gl-smoke.mjs` — shipped `index.html` executed against a validating fake DOM/WebGL2: 21k+ draw calls, no JS/GL-argument errors.
- Movement: walking/footsteps exercised headlessly (`gl-smoke`), plus an invariant check that every public
  method on Snd/UI/Boot/Game is still a function after init — that is what catches the Build 2 bug where the
  music sequencer counter (`Snd.step = 0`) overwrote the footstep method and threw on the first step.
- Shaders: **compiled** with Khronos glslang (WASM) via `node tools/glsl-check.mjs` — 7/7 clean. (Build 1 shipped a shader that no conformant WebGL2 driver would accept: `sampler2DShadow` has no default precision in ESSL 3.00, so `FS_MAIN` failed to compile and the renderer never started. Fixed, and the shadow path now uses a plain NEAREST depth texture with manual 3x3 PCF, which is the most widely supported form.)
- Composition: `node tools/scene-preview.mjs out.png [kitchen|board|serve]` rasterizes the real draw list in software (flat colours, no shadows) — used to fix scale, wall orientation, and prop placement.
- **Unverified:** actual GL frames on a device (no browser available here), audio timbre, touch feel, real frame rate.

## Next step
Device playtest: confirm exposure/lighting read, then tune grill/fryer times and ticket pacing; add a rush-hour customer cluster and a bell-to-serve flourish.
