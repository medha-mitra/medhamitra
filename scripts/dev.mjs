// Dev server: builds the site, serves it at http://localhost:5173, rebuilds when
// anything in src/ changes and reloads the browser automatically.
import http from 'node:http';
import fs from 'node:fs';
import { buildSite, paths } from './build.mjs';

const PORT = Number(process.env.PORT) || 5173;
const clients = new Set();
const reloadSnippet = `<script>(() => { const es = new EventSource('/__reload'); es.onmessage = () => location.reload(); })();</script>`;

let html = '';
let lastError = null;

async function rebuild(reason) {
  const t = Date.now();
  try {
    ({ html } = await buildSite({ prod: false, extraHead: reloadSnippet }));
    lastError = null;
    console.log(`✓ built in ${Date.now() - t} ms${reason ? ` (${reason})` : ''}`);
  } catch (e) {
    lastError = e;
    console.error(`✗ build failed${reason ? ` (${reason})` : ''}:\n${e.message}`);
  }
  for (const res of clients) res.write('data: reload\n\n');
}

function errorPage(e) {
  const msg = String(e?.message ?? e).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  return `<!DOCTYPE html><html><body style="font:14px/1.5 ui-monospace,monospace;padding:24px;background:#fbecee;color:#7a1626">
<h2 style="font-family:system-ui">Build error</h2><pre style="white-space:pre-wrap">${msg}</pre>${reloadSnippet}</body></html>`;
}

await rebuild('startup');

http.createServer((req, res) => {
  if (req.url === '/__reload') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(': connected\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  // Single-page app: every path serves index.html (routing lives in the URL hash).
  res.writeHead(lastError ? 500 : 200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(lastError ? errorPage(lastError) : html);
}).listen(PORT, () => {
  console.log(`\n  Medha Mitra running at  http://localhost:${PORT}\n  Watching src/ for changes. Press Ctrl+C to stop.\n`);
});

let timer;
fs.watch(paths.src, { recursive: true }, (_event, file) => {
  clearTimeout(timer);
  timer = setTimeout(() => rebuild(file ? `changed ${file}` : 'change'), 120);
});
