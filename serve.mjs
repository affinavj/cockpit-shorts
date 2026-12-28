// Static server for the preview page and the renderer. No dependencies.
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };

export function serve(port = 5173) {
  const server = createServer(async (req, res) => {
    // The preview page saves rendered frames here (same-origin pages only, fixed folder, checked names).
    const save = req.method === 'POST' && /^\/save\/([a-z0-9_]+)\/(\d{5})$/.exec(req.url);
    if (save) {
      if (req.headers.origin !== `http://${req.headers.host}`) return res.writeHead(403).end();
      const chunks = []; let size = 0;
      for await (const c of req) { size += c.length; if (size > 2e7) return res.writeHead(413).end(); chunks.push(c); }
      await mkdir(join(root, 'out', save[1]), { recursive: true });
      await writeFile(join(root, 'out', save[1], `${save[2]}.jpg`), Buffer.concat(chunks));
      return res.writeHead(204).end();
    }
    const path = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    const file = path.endsWith(sep) ? join(path, 'index.html') : path;
    if (!file.startsWith(root) || !types[extname(file)]) return res.writeHead(404).end();
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[extname(file)], 'cache-control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { await serve(); console.log('http://localhost:5173'); }
