// Gameplay screenshot launcher (spawns mobs via the ?harness=1 hook). Deps in /.scratch.
// Usage: node aurel/tools/shot-game.mjs '<url?harness=1&boot=0>' <out.png> [goo|boss|hang]
try {
  await import('../../.scratch/shot-game.mjs');
} catch (e) {
  console.error('Screenshot deps not set up. See aurel/tools/SCREENSHOTS.md.\n' + e.message);
  process.exit(1);
}
