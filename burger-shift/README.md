# Burger Shift

A first-person 3D burger-counter game in one HTML file. WebGL2, no libraries, no image or audio assets — every material, mesh, sound and menu is generated in code.

**Play:** open `index.html` (or the preview server in this folder).

## What you do

Read the tickets on the right, cook to order, hand it over before patience runs out.

| Station | Action |
| --- | --- |
| Grill | `E` lays a raw patty, `F` flips every patty, `E` again takes it off |
| Fryer | `E` drops the basket, `E` pulls it, `E` bags the fries |
| Soda tower | `E` takes a cup, `E` pours, `E` stops |
| Bun tray → board | `E` grabs a bun, `E` on the board places it |
| Toppings | `1` cheese, `2` lettuce, `3` tomato (board must hold a patty) |
| Board | `E` wraps the finished burger |
| Counter | face the customer and `E` to serve |

`WASD` move · mouse look · `Q` bin the held item · `Esc`/`P` pause.

**On phones (Chrome/Safari, Android or iOS):** left thumb stick moves, drag anywhere to look, on-screen buttons for USE / FLIP / CHZ / LET / TOM / BIN. The ⛶ button (top-left, next to pause) goes fullscreen and asks for landscape. Phones start on the cheap render path (1× pixel density, no supersampling) — Settings → Quality raises it if your device can take it.

Perfect patty is about 8–11 s a side; fries go golden at ~7 s; fill drinks to 90%. Burnt or raw food still sells, but scores low. A customer who walks out costs one of five reputation hearts.

Six shifts, four upgrades (pro grill, turbo fryer, heat lamps, neon sign), saved wallet/upgrades in `localStorage`.

## Build

```sh
./build.sh          # concatenates src/ into index.html, minifies if terser is on PATH
```

Source parts, in load order:

| File | Contents |
| --- | --- |
| `src/10_core.js` | mat4 math, procedural geometry (rounded boxes, lathes, leaves, fries), batch builder |
| `src/15_mats.js` | material table (albedo, roughness, metalness, texture id, emissive) |
| `src/20_world.js` | the restaurant: kitchen line, dining room, dressing, stations |
| `src/30_render.js` | GLSL (PBR + procedural textures + shadow map + bloom) and the renderer |
| `src/40_audio.js` | Web Audio: ambience, sizzle, fryer, fizz, SFX, jazz loop |
| `src/50_game.js` | cooking/order/serving simulation, shifts, upgrades |
| `src/60_ui.js` | shared menu system, HUD, tickets |
| `src/65_vfx.js` | particles (steam, smoke, oil, soda, cash, dust) |
| `src/70_boot.js` | camera, input, held props, customers, main loop |
| `src/00_head.html`, `src/99_tail.html` | markup, CSS, wrapper |

## Checks

```sh
node tools/glsl-check.mjs                 # compiles all 7 shaders with glslang (npm i glslang-wasm)
node tools/smoke.mjs                      # 39 logic assertions, no browser needed
node tools/gl-smoke.mjs                   # runs shipped index.html against a validating fake WebGL2
node tools/scene-preview.mjs out.png serve  # software raster of the real draw list (layout/scale check)
node tools/softpreview.mjs out.png 0 1.62 1.0 0 -6   # static geometry only
```

The sandbox used to build this has no browser (browser downloads are blocked), so the GLSL is now checked by compiling it with Khronos glslang in WASM (`tools/glsl-check.mjs`) instead of only parsing it — that check is what caught Build 1's `sampler2DShadow` precision bug, which stopped the renderer dead in Chrome. If the 3D view still fails to start, the page shows a card with the exact shader/driver log and a **Copy details** button instead of a black screen.
