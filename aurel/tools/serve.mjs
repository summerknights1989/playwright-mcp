// Tiny static server for the live preview. Binds 0.0.0.0 so the platform proxy can reach it.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
const root = new URL('..', import.meta.url).pathname;
const port = Number(process.env.PORT || 8080);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };
const gameFile = join(root, 'AUREL.html');
createServer((req, res) => {
  const [rawPath, query = ''] = (req.url || '/').split('?');
  let path = decodeURIComponent(rawPath);
  // Download mode: /download/AUREL.html, or ?download on the game URL, sends the game as a
  // file instead of a page. The saved copy is named AUREL_buildNN.html after the BUILD
  // constant inside the file, so it carries its version.
  const downloadRoute = path === '/download/AUREL.html';
  if (path === '/') path = '/AUREL.html';
  const file = downloadRoute ? gameFile : join(root, normalize(path));
  if (!file.startsWith(root) || !existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
  const body = readFileSync(file);
  const headers = { 'content-type': MIME[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' };
  if (downloadRoute || (file === gameFile && /(?:^|&)download(?:=|&|$)/.test(query))) {
    const m = /\bconst BUILD = (\d+)/.exec(body.toString('latin1'));
    headers['content-disposition'] = `attachment; filename="AUREL_build${m ? m[1] : 'latest'}.html"`;
  }
  res.writeHead(200, headers);
  res.end(body);
}).listen(port, '0.0.0.0', () => console.log('AUREL preview on http://0.0.0.0:' + port));
