import { mkdir, writeFile } from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';

const outputDir = process.argv[3] ?? 'tmp/local-browser-check';
const port = 4173;
const url = process.argv[2] ?? `http://127.0.0.1:${port}/`;
const distDir = path.resolve('dist');
const chromeCandidates = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];

const chromePath = chromeCandidates.find((candidate) => existsSync(candidate));

if (!chromePath) {
  throw new Error('No compatible browser executable found.');
}

await mkdir(outputDir, { recursive: true });

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  const requestPath = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  const filePath = path.join(distDir, requestPath);

  if (!filePath.startsWith(distDir) || !existsSync(filePath)) {
    res.statusCode = 404;
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.setHeader('Content-Type', mimeTypes[ext] ?? 'application/octet-stream');
  createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));

const userDataDir = path.join(os.tmpdir(), `codex-local-browser-${Date.now()}`);
const debuggingPort = 9300 + Math.floor(Math.random() * 400);

const browser = spawn(
  chromePath,
  [
    '--headless=new',
    '--disable-gpu',
    '--disable-extensions',
    '--hide-scrollbars',
    '--mute-audio',
    '--window-size=1440,1200',
    '--force-device-scale-factor=1',
    `--remote-debugging-port=${debuggingPort}`,
    `--user-data-dir=${userDataDir}`,
    url,
  ],
  { stdio: 'ignore' },
);

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForDebugger() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${debuggingPort}/json/list`);
      if (response.ok) {
        return;
      }
    } catch {}

    await delay(250);
  }

  throw new Error('Timed out waiting for browser debugger.');
}

await waitForDebugger();

const targets = await (await fetch(`http://127.0.0.1:${debuggingPort}/json/list`)).json();
const pageTarget =
  targets.find((item) => item.type === 'page' && item.url.startsWith(url)) ??
  targets.find((item) => item.type === 'page');

if (!pageTarget?.webSocketDebuggerUrl) {
  throw new Error('No page target found.');
}

const socket = new WebSocket(pageTarget.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

let commandId = 0;
const pending = new Map();

socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data.toString());

  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);

    if (message.error) {
      reject(new Error(message.error.message));
      return;
    }

    resolve(message.result);
  }
});

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    commandId += 1;
    pending.set(commandId, { resolve, reject });
    socket.send(JSON.stringify({ id: commandId, method, params }));
  });
}

async function screenshotTo(filePath) {
  const result = await send('Page.captureScreenshot', { format: 'png' });
  await writeFile(filePath, Buffer.from(result.data, 'base64'));
}

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('DOM.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1200,
    deviceScaleFactor: 1,
    mobile: false,
  });

  await delay(2500);
  await screenshotTo(path.join(outputDir, 'desktop-home.png'));

  const clickTarget = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const target = document.querySelector('[data-photo-id]');
        if (!target) return null;
        const rect = target.getBoundingClientRect();
        return {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        };
      })()
    `,
    returnByValue: true,
    awaitPromise: true,
  });

  if (clickTarget.result.value) {
    await send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: clickTarget.result.value.x,
      y: clickTarget.result.value.y,
      button: 'left',
    });
    await send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: clickTarget.result.value.x,
      y: clickTarget.result.value.y,
      button: 'left',
      clickCount: 1,
    });
    await send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: clickTarget.result.value.x,
      y: clickTarget.result.value.y,
      button: 'left',
      clickCount: 1,
    });
  }

  await delay(1200);
  await screenshotTo(path.join(outputDir, 'desktop-modal.png'));

  const result = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const well = document.querySelector('.album-photo-well');
        const mat = document.querySelector('.album-photo-mat');
        const modal = document.querySelector('.album-page--modal');
        const rect = (node) => {
          if (!node) return null;
          const { left, top, width, height } = node.getBoundingClientRect();
          return { left, top, width, height };
        };

        return {
          modalOpen: Boolean(modal),
          well: rect(well),
          mat: rect(mat),
        };
      })()
    `,
    returnByValue: true,
    awaitPromise: true,
  });

  console.log(JSON.stringify(result.result.value, null, 2));
} finally {
  try {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  } catch {}

  try {
    socket.close();
  } catch {}

  try {
    browser.kill('SIGKILL');
  } catch {}

  setTimeout(() => process.exit(0), 50);
}
