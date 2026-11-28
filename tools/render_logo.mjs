// Renders the PNG icons and logos from the SVGs that make_logo.py writes.
// Needs a Chromium-based browser listening for DevTools, for example:
//   msedge --headless=new --remote-debugging-port=9334 --user-data-dir=<temp dir>
// Usage: node tools/render_logo.mjs [port]
import fs from 'node:fs';
import path from 'node:path';

const PORT = process.argv[2] || '9334';
const BRAND = path.join(import.meta.dirname, '..', 'public', 'assets', 'brand');
const read = (f) => fs.readFileSync(path.join(BRAND, f), 'utf8');
// App icons are "maskable": the tile's colour fills the whole square, the drawing stays in the safe zone.
const fullBleed = read('afyaslot-icon.svg')
  .replace('<clipPath id="as-clip"><rect x="180" y="115" width="512" height="440" rx="96"/>', '<clipPath id="as-clip"><rect x="170" y="100" width="540" height="540"/>')
  .replace('<rect x="180" y="115" width="512" height="440" rx="96" fill="url(#as-tile)"/>', '<rect x="170" y="100" width="540" height="540" fill="url(#as-tile)"/>');
if (!fullBleed.includes('width="540" height="540" fill')) throw new Error('icon template changed');

const JOBS = [
  ['icon-512.png', fullBleed, 512, 512],
  ['icon-192.png', fullBleed, 192, 192],
  ['apple-touch-icon.png', fullBleed, 180, 180],
  ['favicon-32.png', read('afyaslot-icon.svg'), 32, 32],
  ['afyaslot-mark-512.png', read('afyaslot-mark.svg'), 512, 512],
  ['afyaslot-logo.png', read('afyaslot-logo.svg'), null, 256],
  ['afyaslot-logo-reversed.png', read('afyaslot-logo-reversed.svg'), null, 212],
  ['afyaslot-logo-stacked.png', read('afyaslot-logo-stacked.svg'), null, 600],
  ...(process.env.COMPARE ? [['compare.png', read('afyaslot-logo.svg'), null, 570]] : []),
];

const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable');
await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });

for (const [name, svg, w0, h] of JOBS) {
  const vb = svg.match(/viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/);
  const w = w0 || Math.round(h * (Number(vb[1]) / Number(vb[2])));
  const sized = svg.replace(/ width="[\d.]+" height="[\d.]+"/, ` width="${w}" height="${h}"`);
  const html = `<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block}</style></head><body>${sized}</body></html>`;
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'data:text/html;base64,' + Buffer.from(html).toString('base64') });
  await new Promise((r) => setTimeout(r, 400));
  const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 1 } });
  fs.writeFileSync(path.join(BRAND, name), Buffer.from(shot.result.data, 'base64'));
  console.log(name.padEnd(30), `${w}x${h}`);
}
ws.close();
