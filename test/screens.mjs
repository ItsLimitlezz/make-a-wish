// Plays the whole cake in practice mode and takes pictures. Usage: node test/screens.mjs <folder with playwright-core> <chrome> <output folder>
import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import { mkdirSync, writeFileSync } from 'fs';
const [, , tools, chrome, out] = process.argv; mkdirSync(out, { recursive: true });
const { chromium } = createRequire(tools + '/')('playwright-core'); const b = await chromium.launch({ executablePath: chrome, args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } }), errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await p.goto(pathToFileURL('index.html').href); const shot = (n) => p.screenshot({ path: `${out}/${n}.png` }), big = (t) => p.waitForFunction((x) => document.getElementById('big').textContent.includes(x), t, { timeout: 20000 });
await p.fill('#name', 'Sam'); await p.waitForTimeout(900); await shot('1-start'); await p.click('#practice'); await p.waitForTimeout(4500); await shot('2-lighting');
await big('Close your eyes'); await p.waitForTimeout(700); await shot('3-wish'); await p.keyboard.down('c'); await big('Big breath'); await p.keyboard.up('c'); await p.waitForTimeout(900);
await p.keyboard.down(' '); await p.waitForTimeout(1500); await shot('4-inhale'); await p.keyboard.up(' '); await p.waitForTimeout(420); await shot('5-blow'); await big('straight face'); await shot('6-out');
await p.keyboard.down('l'); await big('You laughed'); await p.keyboard.up('l'); await p.waitForTimeout(500); await shot('7-relit'); await p.keyboard.down(' '); await p.waitForTimeout(1700); await p.keyboard.up(' ');
await p.waitForSelector('#end:not([hidden])', { timeout: 15000 }); await p.waitForTimeout(1300); await shot('8-end'); console.log('result:', await p.textContent('#result'), '| errors:', JSON.stringify(errors)); const right = (await p.textContent('#result')).startsWith('2 breaths'); await b.close(); process.exit(errors.length || !right ? 1 : 0);
