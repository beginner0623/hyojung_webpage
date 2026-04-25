import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';

const url = process.argv[2];
const outputDir = process.argv[3] ?? 'tmp/browser-check';

if (!url) {
  throw new Error('Usage: node scripts/verify-remote-modal.mjs <url> [outputDir]');
}

const chromeCandidates = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];

const chromePath = chromeCandidates.find((candidate) => existsSync(candidate));

if (!chromePath) {
  throw new Error('No compatible Chrome/Edge executable found.');
}

await mkdir(outputDir, { recursive: true });
const userDataDir = path.join(os.tmpdir(), `codex-browser-${Date.now()}`);
const debuggingPort = 9300 + Math.floor(Math.random() * 400);

const browser = spawn(
  chromePath,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--mute-audio',
    '--disable-extensions',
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
      const response = await fetch(`http://127.0.0.1:${debuggingPort}/json/version`);
      if (response.ok) {
        return;
      }
    } catch {}

    await delay(250);
  }

  throw new Error('Timed out waiting for browser debugger.');
}

await waitForDebugger();

const pagesResponse = await fetch(`http://127.0.0.1:${debuggingPort}/json/list`);
const pages = await pagesResponse.json();
const pageTarget =
  pages.find((item) => item.type === 'page' && item.url?.startsWith(url)) ??
  pages.find((item) => item.type === 'page');

if (!pageTarget?.webSocketDebuggerUrl) {
  throw new Error('No debuggable page target found.');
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

await send('Page.enable');
await send('Runtime.enable');
await send('DOM.enable');
await send('Emulation.setDeviceMetricsOverride', {
  width: 1440,
  height: 1200,
  deviceScaleFactor: 1,
  mobile: false,
});
await delay(3000);

const pageState = await send('Runtime.evaluate', {
  expression: `
    (() => {
      const buttons = Array.from(document.querySelectorAll('button')).slice(0, 12).map((button) => ({
        text: button.textContent?.trim() ?? '',
        photoId: button.getAttribute('data-photo-id'),
        mobilePhotoId: button.getAttribute('data-mobile-photo-id'),
        className: button.className,
      }));

      return {
        href: location.href,
        title: document.title,
        innerWidth: window.innerWidth,
        isMobile: window.matchMedia('(max-width: 1023px)').matches,
        hasDesktopCard: Boolean(document.querySelector('[data-photo-id]')),
        hasGalleryPanel: Boolean(document.querySelector('.album-panel--gallery')),
        rootSnippet: document.querySelector('#root')?.textContent?.slice(0, 300) ?? '',
        buttons,
      };
    })()
  `,
  returnByValue: true,
  awaitPromise: true,
});

await screenshotTo(path.join(outputDir, 'desktop-home.png'));

const clickTarget = await send('Runtime.evaluate', {
  expression: `
    (() => {
      const target = document.querySelector('[data-photo-id]');
      if (!target) {
        return null;
      }

      const rect = target.getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
        width: rect.width,
        height: rect.height,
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

const modalCheck = await send('Runtime.evaluate', {
  expression: `
    (() => {
      const modal = document.querySelector('.album-page--modal');
      const well = document.querySelector('.album-photo-well');
      const mat = document.querySelector('.album-photo-mat');

      const rect = (node) => {
        if (!node) return null;
        const { left, top, width, height } = node.getBoundingClientRect();
        return {
          left,
          top,
          width,
          height,
          centerX: left + width / 2,
          centerY: top + height / 2,
        };
      };

      const wellRect = rect(well);
      const matRect = rect(mat);

      return {
        pageState: ${JSON.stringify(pageState.result.value)},
        modalOpen: Boolean(modal),
        wellRect,
        matRect,
        deltaX: wellRect && matRect ? matRect.centerX - wellRect.centerX : null,
        deltaY: wellRect && matRect ? matRect.centerY - wellRect.centerY : null,
      };
    })()
  `,
  returnByValue: true,
  awaitPromise: true,
});

console.log(JSON.stringify(modalCheck.result.value, null, 2));

socket.close();
browser.kill();
