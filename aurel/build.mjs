// Concatenates src/ parts into the single-file deliverable AUREL.html.
// Parts are contiguous line ranges of the original; joining with '\n' reconstructs exact bytes.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const dir = new URL('./src/', import.meta.url);
const files = readdirSync(dir).filter(f => /^\d\d-/.test(f)).sort();
const out = files.map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n');
writeFileSync(new URL('./AUREL.html', import.meta.url), out);
// out.length counts UTF-16 units; the file has non-ASCII comments/strings, so report real bytes.
console.log('AUREL.html', Buffer.byteLength(out, 'utf8'), 'bytes,', files.length, 'parts');
