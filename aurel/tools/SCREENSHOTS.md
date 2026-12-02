# Visual verification (screenshots) — giving the agent eyes

The smoke harness (`smoke.mjs`) verifies game **logic** (hitboxes, attacks, spawn rules, telegraphs)
but records draw calls without rasterizing — it cannot tell whether the art *looks* right. That blind
spot is why visual/animation tweaks needed many user-feedback rounds.

A real headless Chromium fixes this. It is installed isolated in `/.scratch` (git-ignored scratch,
not part of the single-file deliverable). With it we can render actual frames of `AUREL.html` and
inspect them before shipping.

## One-time setup (per sandbox)
```bash
cd .scratch
# package.json already exists (name "aurel-raster", type module) so npm won't walk up to the repo root
npm install @sparticuz/chromium puppeteer-core --no-audit --no-fund
# Extract the bundled system libs (only auto-extract on Amazon Linux; Debian needs this manually):
node extract-libs.mjs        # inflates al2023.tar.br -> /tmp/al2023/lib (libnss3, libnspr4, ...)
```
The Chromium binary inflates to `/tmp/chromium` on first launch. The loader needs
`LD_LIBRARY_PATH=/tmp/al2023/lib` and `FONTCONFIG_PATH=/tmp/fonts` (the shot scripts set these).

## Run (preview server must be up on :8080)
```bash
node aurel/tools/shot.mjs      'http://127.0.0.1:8080/AUREL.html?dev=mobs' out.png 2200
node aurel/tools/shot-game.mjs 'http://127.0.0.1:8080/AUREL.html?harness=1&boot=0' out.png goo
# setups: goo (4 ground goos), boss (T5), hang (ceiling goos)
```
- `?boot=0` skips the fullscreen boot gate so gameplay renders headlessly.
- `?harness=1` exposes `window.__AUREL__` for spawning/positioning via `page.evaluate`.
- `?dev=mobs` renders the mob catalog directly.

Proof shots from Build 53 are in `aurel/shots/`.

## Going forward
Before shipping a visual change, capture a frame (or a short frame sequence for animation), read it,
and self-critique against the request. This closes the feedback loop that was previously broken.
