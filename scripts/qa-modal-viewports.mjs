import { mkdir, writeFile } from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';

const outputDir = process.argv[2] ?? 'tmp/qa-modal-viewports';
const port = 4173;
const url = `http://127.0.0.1:${port}/`;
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

const userDataDir = path.join(os.tmpdir(), `codex-qa-browser-${Date.now()}`);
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

async function setViewport(width, height, mobile) {
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile,
  });
}

async function reloadPage() {
  await send('Page.reload', { ignoreCache: true });
  await delay(2200);
}

async function openModal(selector) {
  const target = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const nodes = Array.from(document.querySelectorAll(${JSON.stringify(selector)}));
        const node = nodes.find((item) => {
          const rect = item.getBoundingClientRect();
          const style = getComputedStyle(item);
          return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
        });
        if (!node) return null;
        node.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        const rect = node.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      })()
    `,
    returnByValue: true,
    awaitPromise: true,
  });

  if (!target.result.value) {
    return false;
  }

  const { x, y } = target.result.value;
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left' });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  await delay(900);
  return true;
}

async function collectState() {
  const result = await send('Runtime.evaluate', {
    expression: `
      (() => {
        const modal = document.querySelector('.album-page--modal');
        const well = document.querySelector('.album-photo-well');
        const board = document.querySelector('.album-photo-board');
        const mat = document.querySelector('.album-photo-mat');
        const image = document.querySelector('.album-photo-image') || document.querySelector('.album-photo-mat img');
        const copy = document.querySelector('.album-page-copy');

        const rect = (node) => {
          if (!node) return null;
          const { left, top, width, height } = node.getBoundingClientRect();
          return { left, top, width, height };
        };

        const style = (node) => (node ? getComputedStyle(node) : null);

        return {
          modalOpen: Boolean(modal),
          well: rect(well),
          board: rect(board),
          mat: rect(mat),
          copy: rect(copy),
          boardStyle: style(board)
            ? {
                transform: style(board).transform,
                paddingTop: style(board).paddingTop,
                paddingRight: style(board).paddingRight,
                paddingBottom: style(board).paddingBottom,
                paddingLeft: style(board).paddingLeft,
              }
            : null,
          matStyle: style(mat)
            ? {
                background: style(mat).backgroundColor,
                borderTopWidth: style(mat).borderTopWidth,
                boxShadow: style(mat).boxShadow,
                transform: style(mat).transform,
              }
            : null,
          wellStyle: style(well)
            ? {
                transform: style(well).transform,
                paddingTop: style(well).paddingTop,
                paddingRight: style(well).paddingRight,
                paddingBottom: style(well).paddingBottom,
                paddingLeft: style(well).paddingLeft,
              }
            : null,
          imageStyle: style(image)
            ? {
                transform: style(image).transform,
                objectPosition: style(image).objectPosition,
              }
            : null,
          hasStrayBottomRightImage: Boolean(document.querySelector('.album-page-copy::after')),
        };
      })()
    `,
    returnByValue: true,
    awaitPromise: true,
  });

  return result.result.value;
}

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('DOM.enable');

  const viewports = [
    { name: 'mobile', width: 390, height: 844, mobile: true, selector: '[data-mobile-photo-id], [data-photo-id]' },
    { name: 'tablet', width: 768, height: 1024, mobile: true, selector: '[data-mobile-photo-id], [data-photo-id]' },
    { name: 'desktop', width: 1440, height: 900, mobile: false, selector: '[data-photo-id]' },
  ];

  const summary = {};

  for (const viewport of viewports) {
    await setViewport(viewport.width, viewport.height, viewport.mobile);
    await reloadPage();
    await openModal(viewport.selector);
    await screenshotTo(path.join(outputDir, `${viewport.name}-modal.png`));
    summary[viewport.name] = await collectState();
  }

  console.log(JSON.stringify(summary, null, 2));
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
