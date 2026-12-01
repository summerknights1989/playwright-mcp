// One-time split of the Build 50 monolith into authoring parts (HEII: split source, ship one file).
import { readFileSync, writeFileSync } from 'node:fs';
const base = readFileSync(new URL('../base-build50.html', import.meta.url), 'utf8').split('\n');
// [file, firstLine, lastLine] 1-based inclusive.
const parts = [
  ['00-head.html', 1, 2082],
  ['10-core.js', 2083, 2459],
  ['20-roster.js', 2460, 2801],
  ['30-audio.js', 2802, 3610],
  ['40-game.js', 3611, 5390],
  ['50-combat.js', 5391, 6958],
  ['60-enemies.js', 6959, 8585],
  ['70-world.js', 8586, 12600],
  ['80-actors.js', 12601, 13673],
  ['90-frame.js', 13674, 14723],
  ['99-tail.html', 14724, base.length],
];
for (const [name, a, b] of parts) {
  writeFileSync(new URL('../src/' + name, import.meta.url), base.slice(a - 1, b).join('\n'));
  console.log(name, b - a + 1, 'lines');
}
