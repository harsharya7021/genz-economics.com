// A tiny static server that behaves like GitHub Pages: folder → index.html, missing → 404.html.
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".xml": "application/xml", ".ics": "text/calendar", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff": "font/woff", ".woff2": "font/woff2", ".mp4": "video/mp4", ".txt": "text/plain" };

export function serve(dir, port = 0) {
  const root = path.resolve(dir);
  const server = http.createServer((req, res) => {
    let file = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    let status = 200;
    if (!fs.existsSync(file)) { status = 404; file = path.join(root, "404.html"); }
    res.writeHead(status, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() })));
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  serve(process.argv[2] || "_site", Number(process.argv[3] || 4000)).then((s) => console.log(s.url));
}
