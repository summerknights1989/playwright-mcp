// Screenshot launcher. The headless-Chromium deps live isolated in /.scratch (see SCREENSHOTS.md).
// Usage: node aurel/tools/shot.mjs '<url>' <out.png> [waitMs] [evalJs]
try {
  await import('../../.scratch/shot.mjs');
} catch (e) {
  console.error('Screenshot deps not set up. See aurel/tools/SCREENSHOTS.md.\n' + e.message);
  process.exit(1);
}
