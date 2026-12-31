// Tiny static server for local play: npm start, then open http://localhost:8080
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

export function serve(port = 8080) {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      let file = join(ROOT, normalize(decodeURIComponent(req.url.split('?')[0])));
      if (!file.startsWith(ROOT)) return res.writeHead(403).end();
      if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
      if (!existsSync(file)) return res.writeHead(404).end();
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
      createReadStream(file).pipe(res);
    });
    server.listen(port, () => resolve(server));
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) serve(Number(process.env.PORT) || 8080).then((s) => console.log(`http://localhost:${s.address().port}`));
