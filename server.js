/* Zero-dependency local server: serves the static site and mounts api/rsvp.js (same handler Vercel runs). */
const http = require("http"), fs = require("fs"), path = require("path");
const root = __dirname;
try { fs.readFileSync(path.join(root, ".env"), "utf8").split(/\r?\n/).forEach(l => { const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(l); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ""); }); } catch (e) {}
const rsvp = require("./api/rsvp.js");
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".webp": "image/webp", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".svg": "image/svg+xml", ".png": "image/png", ".md": "text/plain" };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/api/rsvp") {
    if (req.method === "POST") {
      let raw = ""; for await (const c of req) { raw += c; if (raw.length > 20000) break; }
      try { req.body = JSON.parse(raw || "{}"); } catch (e) { req.body = undefined; }
    }
    return rsvp(req, res);
  }
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith("/")) p += "index.html";
  const file = path.join(root, p);
  if (!file.startsWith(root) || /\/(\.env|api|src|tools|tests|node_modules)\b/.test(p)) { res.statusCode = 404; return res.end("Not found"); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { if (!path.extname(p)) { res.statusCode = 301; res.setHeader("Location", p + "/"); return res.end(); } res.statusCode = 404; return res.end("Not found"); }
    const type = types[path.extname(file)] || "application/octet-stream";
    const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
    res.setHeader("Content-Type", type); res.setHeader("Accept-Ranges", "bytes");
    if (range) { const s = +range[1] || 0, e = range[2] ? +range[2] : st.size - 1; res.statusCode = 206; res.setHeader("Content-Range", `bytes ${s}-${e}/${st.size}`); res.setHeader("Content-Length", e - s + 1); return fs.createReadStream(file, { start: s, end: e }).pipe(res); }
    res.setHeader("Content-Length", st.size); fs.createReadStream(file).pipe(res);
  });
});
const port = process.env.PORT || 3000;
if (require.main === module) server.listen(port, () => console.log("Invitation running at http://localhost:" + port + "/  (en: /en/  ar: /ar/)"));
module.exports = server;
