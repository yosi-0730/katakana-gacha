import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname, sep } from 'node:path';
const root = fileURLToPath(new URL('.', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const allowed = new Set(['index.html', 'style.css', 'main.mjs', 'game.mjs', 'data.mjs', 'rule-art.mjs', 'rule-review.html', 'icon.svg', 'manifest.webmanifest', 'sw.js', 'assets/rule-icons.png', 'assets/story-scroll.png', 'assets/words.svg', 'review.html', 'review.css', 'review.mjs', 'review-state.mjs']);
allowed.add('assets/new-rule-icons-review-v1.png');
createServer(async (req, res) => {
  try {
    const name = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\/+/, '') || 'index.html';
    const path = resolve(root, name);
    if (!path.startsWith(root.endsWith(sep) ? root : root + sep) || !allowed.has(name)) { res.writeHead(404).end(); return; }
    const content = await readFile(path);
    res.writeHead(200, { 'Content-Type': types[extname(path)], 'Cache-Control': 'no-cache' }).end(content);
  } catch { res.writeHead(404).end(); }
}).listen(Number(process.env.PORT || 5173), '0.0.0.0', () => console.log('カタカナ単語ガチャ: http://localhost:' + (process.env.PORT || 5173)));
