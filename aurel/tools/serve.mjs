// Tiny static server for the live preview. Binds 0.0.0.0 so the platform proxy can reach it.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
const root = new URL('..', import.meta.url).pathname;
const port = Number(process.env.PORT || 8080);
const LOG = !!process.env.LOG; // LOG=1 prints one line per request (method, URL, Sec-Fetch-Dest, status, bytes)
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };
const gameFile = join(root, 'AUREL.html');
const buildOf = buf => { const m = /\bconst BUILD = (\d+)/.exec(buf.toString('latin1')); return m ? m[1] : 'latest'; };

// A small page with a real link to the game file. A click downloads it in a normal tab; where a
// preview pane blocks downloads, the link can still be right-clicked -> "Save link as...".
function downloadPage(build, bytes) {
  const name = `AUREL_build${build}.html`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Download AUREL</title>
<style>
  html,body{margin:0;min-height:100%;background:#0b1020;color:#e8ecff;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  main{max-width:34rem;margin:0 auto;padding:3rem 1.25rem;text-align:center}
  h1{font-size:1.4rem;margin:0 0 .5rem}
  p{margin:.5rem 0;color:#b9c2e8}
  a.btn{display:inline-block;margin:1.25rem 0 .5rem;padding:.9rem 1.4rem;border-radius:.6rem;background:#4f7cff;color:#fff;font-weight:600;text-decoration:none}
  a.btn:hover{background:#3d6cf0}
  small{display:block;color:#8d97c4;margin-top:1rem}
  small a{color:#9db8ff}
</style></head>
<body><main>
  <h1>AUREL — Build ${build}</h1>
  <p>Single-file HTML5 game, ${bytes.toLocaleString('en-US')} bytes. Save it, then open it in any modern browser.</p>
  <a class="btn" href="download/AUREL.html" download="${name}">Download ${name}</a>
  <small>If the button does nothing, right-click it and choose “Save link as…”.<br>
  Alternative link: <a href="AUREL.html?download=1">AUREL.html?download=1</a></small>
</main></body></html>
`;
}

createServer((req, res) => {
  const [rawPath, query = ''] = (req.url || '/').split('?');
  let path = decodeURIComponent(rawPath);
  let sent = 0;
  if (LOG) console.log(`${new Date().toISOString()} ${req.method} ${req.url} dest=${req.headers['sec-fetch-dest'] || '-'} site=${req.headers['sec-fetch-site'] || '-'} ua=${String(req.headers['user-agent'] || '-').slice(0, 140)}`);
  res.on('finish', () => { if (LOG) console.log(`  -> ${res.statusCode} ${sent} bytes${res.getHeader('content-disposition') ? ' attachment' : ''}`); });
  if (path === '/download.html') {
    const game = readFileSync(gameFile);
    const page = Buffer.from(downloadPage(buildOf(game), game.length), 'utf8');
    sent = page.length;
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    res.end(page);
    return;
  }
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
    headers['content-disposition'] = `attachment; filename="AUREL_build${buildOf(body)}.html"`;
  }
  sent = body.length;
  res.writeHead(200, headers);
  res.end(body);
}).listen(port, '0.0.0.0', () => console.log('AUREL preview on http://0.0.0.0:' + port + (LOG ? ' (request log on)' : '')));
