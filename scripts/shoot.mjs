#!/usr/bin/env node
/**
 * Takes a screenshot of the running site in headless Edge/Chrome at a real
 * device size, optionally after clicking or pressing keys. Dev tool only.
 *
 *   node scripts/shoot.mjs <out.png> <url> [--size 1440x900] [--mobile] [--full]
 *        [--reduced-motion]   (as on a device with animations switched off)
 *        [--click "<css>"] [--hover "<css>"] [--key ArrowRight] [--wait 1500]
 *        [--scroll 800] [--eval "<js expression>"]   (prints the result)
 *
 * Actions run in the order given. No dependencies: it talks to the browser's
 * DevTools port directly.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [out, url, ...rest] = process.argv.slice(2);
if (!out || !url) {
  console.error('usage: shoot.mjs <out.png> <url> [options]');
  process.exit(2);
}

let size = [1440, 900];
let mobile = false;
let full = false;
let reducedMotion = false;
const actions = [];
for (let i = 0; i < rest.length; i++) {
  const flag = rest[i];
  if (flag === '--size') size = rest[++i].split('x').map(Number);
  else if (flag === '--mobile') mobile = true;
  else if (flag === '--full') full = true;
  else if (flag === '--reduced-motion') reducedMotion = true;
  else if (['--click', '--key', '--hover', '--wait', '--eval', '--scroll'].includes(flag))
    actions.push([flag.slice(2), rest[++i]]);
  else throw new Error('unknown option ' + flag);
}

const browser = [
  process.env.BROWSER_BIN,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
].find((p) => p && existsSync(p));
if (!browser) throw new Error('no Chrome or Edge found; set BROWSER_BIN');

const port = 9300 + Math.floor(Math.random() * 500);
const child = spawn(
  browser,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--mute-audio',
    // Keep the page in front for the whole run: an extension's welcome tab or
    // the window-covered check would otherwise hide it and pause every clip.
    '--disable-extensions',
    '--disable-features=CalculateNativeWinOcclusion',
    '--autoplay-policy=no-user-gesture-required',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + mkdtempSync(join(tmpdir(), 'shoot-')),
    'about:blank'
  ],
  { stdio: 'ignore' }
);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // not up yet
    }
    await sleep(150);
  }
  throw new Error('browser did not start');
}

const ws = new WebSocket(await target());
await new Promise((r) => (ws.onopen = r));
let seq = 0;
const pending = new Map();
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  }
};
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const { result, exceptionDetails } = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true
  });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
};

const KEY_CODES = { ArrowRight: 39, ArrowLeft: 37, Escape: 27, Enter: 13, Tab: 9, Home: 36, End: 35 };

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: size[0],
    height: size[1],
    deviceScaleFactor: mobile ? 2 : 1,
    mobile
  });
  if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  // Stands in for a device with its animation setting switched off.
  if (reducedMotion)
    await send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
    });
  await send('Page.navigate', { url });
  for (let i = 0; i < 80; i++) {
    if ((await evaluate('document.readyState')) === 'complete') break;
    await sleep(150);
  }
  await evaluate('document.fonts.ready.then(() => true)');
  await sleep(1200);

  const point = async (selector) => {
    const box = await evaluate(
      '(() => { const el = document.querySelector(' +
        JSON.stringify(selector) +
        "); if (!el) return null; el.scrollIntoView({ block: 'center' });" +
        ' const r = el.getBoundingClientRect();' +
        ' return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()'
    );
    if (!box) throw new Error('no element matches ' + selector);
    return box;
  };

  for (const [kind, value] of actions) {
    if (kind === 'wait') await sleep(Number(value));
    else if (kind === 'eval') console.log(JSON.stringify(await evaluate(value)));
    else if (kind === 'scroll') await evaluate('window.scrollTo(0, ' + Number(value) + ')');
    else if (kind === 'hover') {
      const { x, y } = await point(value);
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    } else if (kind === 'click') {
      const { x, y } = await point(value);
      if (mobile) {
        await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
        await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
        await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
      }
    } else if (kind === 'key') {
      const base = { key: value, code: value, windowsVirtualKeyCode: KEY_CODES[value] ?? 0 };
      await send('Input.dispatchKeyEvent', { type: 'keyDown', ...base });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
    }
    await sleep(450);
  }

  let clip;
  if (full) {
    const { cssContentSize } = await send('Page.getLayoutMetrics');
    clip = { x: 0, y: 0, width: cssContentSize.width, height: Math.min(cssContentSize.height, 12000), scale: 1 };
  }
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full, clip });
  writeFileSync(out, Buffer.from(shot.data, 'base64'));
  console.log('wrote ' + out);
} finally {
  ws.close();
  child.kill();
}
