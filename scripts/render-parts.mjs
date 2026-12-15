import { spawn } from 'node:child_process';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Render the original SVG illustrations for Shopify's product image importer.
const executable = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const profile = await mkdtemp(join(tmpdir(), 'apex-render-'));
const browser = spawn(executable, [
  '--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { windowsHide: true, stdio: 'ignore' });
let socket;
try {
  let port;
  for (let attempt = 0; attempt < 100; attempt++) {
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break; }
    catch { await new Promise(resolve => setTimeout(resolve, 150)); }
  }
  if (!port) throw new Error('Edge did not start its local debugging endpoint.');
  const page = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let id = 0;
  const pending = new Map();
  socket.onmessage = async event => {
    const data = typeof event.data === 'string' ? event.data : await event.data.text();
    const message = JSON.parse(data);
    const request = pending.get(message.id);
    if (request) { pending.delete(message.id); message.error ? request.reject(message.error) : request.resolve(message.result); }
  };
  function evaluate(expression) {
    const requestId = ++id;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { pending.delete(requestId); reject(new Error('Browser evaluation timed out.')); }, 15000);
      pending.set(requestId, { resolve: value => { clearTimeout(timeout); resolve(value); }, reject: error => { clearTimeout(timeout); reject(error); } });
      socket.send(JSON.stringify({ id: requestId, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
    });
  }
  const names = (await readdir('client/public/parts')).filter(name => name.endsWith('.svg')).map(name => name.slice(0, -4));
  for (const name of names) {
    const svg = await readFile(`client/public/parts/${name}.svg`, 'utf8');
    const expression = `(async () => {
      const image = new Image();
      image.src = 'data:image/svg+xml;base64,' + ${JSON.stringify(Buffer.from(svg).toString('base64'))};
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 1200; canvas.height = 1200;
      const ctx = canvas.getContext('2d');
      const bg = ctx.createLinearGradient(0, 0, 1200, 1200);
      bg.addColorStop(0, '#f7f5ef'); bg.addColorStop(1, '#e0e3df');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 1200, 1200);
      ctx.drawImage(image, 0, 206, 1200, 788);
      return canvas.toDataURL('image/jpeg', .92).split(',')[1];
    })()`;
    const result = await evaluate(expression);
    if (result.exceptionDetails || !result.result?.value) throw new Error(`Could not render ${name}`);
    await writeFile(`client/public/parts/${name}.jpg`, Buffer.from(result.result.value, 'base64'));
  }
} finally {
  socket?.close();
  browser.kill();
}
