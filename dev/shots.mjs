// shots.mjs — capture the four staged screenshots and check the console.
// Serves game/ on a scratch port, renders ?shot=1..4 in headless Chrome at
// 1280x720, converts to JPEG under 256 KiB with PIL, and fails loudly if the
// page logs a console error on any staged screen (or the title screen).
// Run: node dev/shots.mjs
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const chrome = join(process.env.HOME, '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const port = 8417;
const base = `http://127.0.0.1:${port}`;

const SHOTS = [
  { n: 1, file: '01-cover-combat.jpg', must: ['Ember Strike', 'ENERGY', 'Attack 7', 'Cinder Hound'] },
  { n: 2, file: '02-map.jpg', must: ['The Burning Stacks', 'Room guide', 'THE VELLUM TYRANT'] },
  { n: 3, file: '03-reward.jpg', must: ['Victory!', 'Ashfall', 'Skip card'] },
  { n: 4, file: '04-boss.jpg', must: ['The Vellum Tyrant', 'Attack 7×3', 'Closing Chapter'] },
];

function runChrome(args) {
  const result = spawnSync(chrome, args, { encoding: 'utf8', timeout: 60000 });
  return result;
}

function consoleErrors(stderr) {
  return (stderr || '')
    .split('\n')
    .filter((line) => /CONSOLE|Uncaught|SyntaxError|ReferenceError|TypeError/.test(line))
    .filter((line) => !/GPU|dbus|bluez|EGL|vaapi|ozone/i.test(line));
}

async function main() {
  const server = spawn('node', ['serve.ts', '--port', String(port)], { cwd: root, stdio: 'pipe' });
  try {
    await new Promise((resolve) => setTimeout(resolve, 900));
    mkdirSync(join(root, 'screenshots'), { recursive: true });
    let failures = 0;

    // Title screen console check (no screenshot kept).
    const title = runChrome([
      '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
      '--window-size=1280,720', '--virtual-time-budget=3500', '--enable-logging=stderr',
      '--dump-dom', `${base}/index.html`,
    ]);
    const titleErrors = consoleErrors(title.stderr);
    if (!title.stdout.includes('EMBER ARCHIVE')) { console.error('FAIL title: game title missing from DOM'); failures++; }
    if (titleErrors.length) { console.error('FAIL title console:', titleErrors.join('\n')); failures++; }
    else console.log('ok - title screen renders, console clean');

    for (const shot of SHOTS) {
      const png = join(root, 'screenshots', `.tmp-${shot.n}.png`);
      const shotRun = runChrome([
        '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
        '--window-size=1280,720', '--virtual-time-budget=4000', '--enable-logging=stderr',
        `--screenshot=${png}`, `${base}/index.html?shot=${shot.n}`,
      ]);
      const errors = consoleErrors(shotRun.stderr);
      if (errors.length) { console.error(`FAIL shot ${shot.n} console:`, errors.join('\n')); failures++; }

      const dom = runChrome([
        '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
        '--window-size=1280,720', '--virtual-time-budget=4000', '--enable-logging=stderr',
        '--dump-dom', `${base}/index.html?shot=${shot.n}`,
      ]);
      for (const needle of shot.must) {
        if (!dom.stdout.includes(needle)) {
          console.error(`FAIL shot ${shot.n}: expected "${needle}" in DOM`);
          failures++;
        }
      }
      const out = join(root, 'screenshots', shot.file);
      const convert = spawnSync('python3', ['-c', `
import sys
from PIL import Image
img = Image.open(sys.argv[1]).convert('RGB')
for quality in (88, 82, 76, 70, 64, 58):
    img.save(sys.argv[2], 'JPEG', quality=quality, optimize=True)
    import os
    if os.path.getsize(sys.argv[2]) <= 262144:
        break
print(img.size, quality)
`, png, out], { encoding: 'utf8' });
      if (convert.status !== 0) { console.error(`FAIL shot ${shot.n} convert:`, convert.stderr); failures++; }
      else console.log(`ok - shot ${shot.n} -> ${shot.file} (${convert.stdout.trim()})`);
      spawnSync('rm', ['-f', png]);
    }
    if (failures) { console.error(`${failures} failure(s)`); process.exitCode = 1; }
    else console.log('All screenshots captured, console clean on every screen.');
  } finally {
    server.kill();
  }
}

main();
