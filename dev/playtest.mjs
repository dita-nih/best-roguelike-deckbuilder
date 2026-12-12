// playtest.mjs — drive the real game in headless Chrome over CDP.
// Clicks through title -> map -> combat -> reward like a player would,
// asserting the loop works end to end and the console stays clean.
// Run: node dev/playtest.mjs
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const chromeBin = join(process.env.HOME, '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const servePort = 8421;
const debugPort = 9223;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let msgId = 0;
const pending = new Map();
const consoleErrors = [];
let ws;

function send(method, params = {}) {
  const id = ++msgId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error(`eval failed: ${res.exceptionDetails.text} :: ${expression.slice(0, 80)}`);
  return res.result.value;
}

async function click(selector) {
  return evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return true; })()`);
}

async function key(k) {
  return evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true }))`);
}

/** Snapshot of what is on screen, for the auto-player's decisions. */
async function readState() {
  return evaluate(`(() => {
    const q = (s) => document.querySelector(s);
    const qa = (s) => [...document.querySelectorAll(s)];
    return {
      title: !!q('.title-screen'),
      map: !!q('.map-screen'),
      combat: !!q('.combat-screen'),
      reward: !!q('.reward-screen'),
      shop: !!q('.shop-screen'),
      rest: !!q('.rest-screen'),
      event: !!q('.event-screen'),
      treasure: !!q('.treasure-screen'),
      picker: !!q('.picker-screen'),
      end: !!q('.end-screen'),
      overlay: !!q('.overlay'),
      targeting: !!q('.targeting-hint'),
      endTurnDisabled: q('.btn-end-turn') ? q('.btn-end-turn').disabled : null,
      playableCards: qa('.hand-slot .card.playable').length,
      handCards: qa('.hand-slot .card').length,
      targetable: qa('.enemy-targetable').length,
      availableNodes: qa('.node-available').length,
      floor: (q('.top-bar')?.textContent.match(/Floor (\\d+)/) || [])[1] || null,
      hp: (q('.top-hp')?.textContent || '').trim(),
      turn: (q('.turn-label')?.textContent || '').trim(),
    };
  })()`);
}

async function main() {
  const server = spawn('node', ['serve.ts', '--port', String(servePort)], { cwd: root, stdio: 'pipe' });
  const chrome = spawn(chromeBin, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    '--window-size=1280,720', `--remote-debugging-port=${debugPort}`, 'about:blank',
  ], { stdio: 'pipe' });
  try {
    let targets = null;
    for (let i = 0; i < 40 && !targets; i++) {
      await sleep(250);
      try {
        const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
        targets = await res.json();
      } catch { /* chrome not up yet */ }
    }
    if (!targets || !targets.length) throw new Error('chrome debugging target never appeared');
    ws = new WebSocket(targets[0].webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    ws.onmessage = (msg) => {
      const data = JSON.parse(msg.data);
      if (data.id && pending.has(data.id)) {
        pending.get(data.id).resolve(data.result);
        pending.delete(data.id);
      } else if (data.method === 'Runtime.consoleAPICalled' && data.params.type === 'error') {
        consoleErrors.push(data.params.args.map((a) => a.value || a.description || '').join(' '));
      } else if (data.method === 'Runtime.exceptionThrown') {
        consoleErrors.push(data.params.exceptionDetails.text || 'exception');
      }
    };
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Page.navigate', { url: `http://127.0.0.1:${servePort}/index.html?seed=PLAYTEST-1` });
    await sleep(1200);

    let state = await readState();
    if (!state.title) throw new Error('title screen did not render');
    console.log('ok - title screen');

    // Help overlay via keyboard, then close it.
    await key('h');
    await sleep(200);
    state = await readState();
    if (!state.overlay) throw new Error('help overlay did not open on H');
    await key('Escape');
    await sleep(200);
    console.log('ok - help overlay opens and closes');

    await click('[data-action="new-run"]');
    await sleep(400);
    state = await readState();
    if (!state.map) throw new Error('new run did not reach the map');
    console.log('ok - new run reaches the map');

    // Deck overlay check.
    await key('d');
    await sleep(200);
    state = await readState();
    if (!state.overlay) throw new Error('deck overlay did not open on D');
    await key('Escape');
    await sleep(200);
    console.log('ok - deck overlay opens and closes');

    let rewards = 0;
    let battles = 0;
    let maxFloor = 0;
    let sawTargeting = false;
    let sawEndTurn = false;
    const deadline = Date.now() + 240000;
    while (Date.now() < deadline) {
      state = await readState();
      if (state.floor) maxFloor = Math.max(maxFloor, Number(state.floor));
      if (state.end) { console.log(`run ended on floor ${state.floor}`); break; }
      if (rewards >= 3 && maxFloor >= 4) break;
      if (state.overlay) { await key('Escape'); await sleep(150); continue; }
      if (state.map) {
        await click('.node-available');
        await sleep(500);
        continue;
      }
      if (state.reward) {
        rewards++;
        await click('.reward-cards .card');
        await sleep(400);
        continue;
      }
      if (state.shop) { await click('[data-action="leave-shop"]'); await sleep(300); continue; }
      if (state.rest) { await click('[data-action="rest-heal"]'); await sleep(300); continue; }
      if (state.event) { await click('.event-screen .choice-card:not(:disabled)'); await sleep(400); continue; }
      if (state.treasure) { await click('[data-action="treasure-take"]'); await sleep(300); continue; }
      if (state.picker) { await click('.picker-grid .card'); await sleep(400); continue; }
      if (state.combat) {
        if (state.targeting) {
          sawTargeting = true;
          await click('.enemy-targetable');
          await sleep(600);
          continue;
        }
        if (state.endTurnDisabled) { await sleep(400); continue; } // animation playing
        if (state.playableCards > 0) {
          // Prefer skills/powers first (they need no target), then attacks.
          const played = await evaluate(`(() => {
            const cards = [...document.querySelectorAll('.hand-slot .card.playable')];
            const pickCard = cards.find((c) => !c.classList.contains('type-attack')) || cards[0];
            pickCard.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
            return true;
          })()`);
          if (played) { await sleep(650); continue; }
        }
        sawEndTurn = true;
        battles = Math.max(battles, rewards + 1);
        await click('[data-action="end-turn"]');
        await sleep(900);
        continue;
      }
      await sleep(400);
    }

    state = await readState();
    console.log(`progress: floor ${maxFloor}, rewards claimed ${rewards}, hp ${state.hp}, turn ${state.turn}`);
    if (!sawTargeting) throw new Error('targeting mode never engaged');
    if (!sawEndTurn) throw new Error('end turn never used');
    if (rewards < 2) throw new Error(`only ${rewards} reward screens reached — combat loop may be broken`);
    if (maxFloor < 3) throw new Error(`only reached floor ${maxFloor}`);
    if (consoleErrors.length) throw new Error(`console errors: ${consoleErrors.join(' | ')}`);
    console.log('ok - autoplay loop: map, combat, targeting, end turn, rewards all work');
    console.log('Playtest passed.');
  } finally {
    try { ws?.close(); } catch { /* already closed */ }
    chrome.kill();
    server.kill();
  }
}

main().catch((err) => {
  console.error('PLAYTEST FAILED:', err.message);
  process.exitCode = 1;
});
