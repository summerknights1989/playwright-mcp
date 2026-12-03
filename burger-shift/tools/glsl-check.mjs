#!/usr/bin/env node
/* Real GLSL compile check: runs the shipped shader sources (with GLSL_COMMON expanded)
 * through Khronos glslang compiled to WASM. Catches semantic errors that a parser or a
 * fake-GL harness cannot — e.g. a shadow sampler missing a default precision qualifier,
 * which is a hard compile error in WebGL2 and makes the whole renderer fail to start.
 *
 * Requires: npm i glslang-wasm  (dev-only, never part of the shipped file)
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const here = path.dirname(new URL(import.meta.url).pathname);
const srcPath = path.join(here, '..', 'src', '30_render.js');

async function loadGlslang() {
  const tries = ['glslang-wasm', path.join(here, '..', 'node_modules', 'glslang-wasm')];
  for (const t of tries) {
    try { return await import(t.startsWith('/') ? pathToFileURL(t + '/dist/index.js').href : t); } catch (e) { }
  }
  try { return await import(pathToFileURL('/tmp/pwtest/node_modules/glslang-wasm/dist/index.js').href); } catch (e) { }
  return null;
}

const src = fs.readFileSync(srcPath, 'utf8');
const grab = name => {
  const m = src.match(new RegExp('const ' + name + ' = `([\\s\\S]*?)`;'));
  if (!m) throw new Error('shader ' + name + ' not found in src/30_render.js');
  return m[1];
};
const common = grab('GLSL_COMMON');
const shaders = [
  ['VS_MAIN', 'vertex'], ['FS_SHADOW', 'fragment'], ['FS_MAIN', 'fragment'],
  ['VS_PART', 'vertex'], ['FS_PART', 'fragment'], ['VS_QUAD', 'vertex'], ['FS_QUAD', 'fragment']
];

const mod = await loadGlslang();
if (!mod) {
  console.log('glslang-wasm not installed — skipping GLSL compile check (npm i glslang-wasm)');
  process.exit(0);
}
const glslang = await mod.createGlslang();
let bad = 0;
for (const [name, stage] of shaders) {
  const code = grab(name).replace(/\$\{GLSL_COMMON\}/g, common);
  const { diagnostics } = await glslang.check(code, { stage, client: 'none', name });
  const list = diagnostics || [];
  const errors = list.filter(d => /error/i.test(String(d.severity || '')));
  if (errors.length) {
    bad++;
    console.log(`  FAIL ${name} (${stage})`);
    for (const d of errors.slice(0, 12)) console.log(`       line ${d.line}: ${d.message}`);
  } else {
    console.log(`  ok   ${name} (${stage})`);
  }
}
console.log(bad ? `\n${bad} shader(s) failed to compile` : `\nall ${shaders.length} shaders compile`);
process.exit(bad ? 1 : 0);
