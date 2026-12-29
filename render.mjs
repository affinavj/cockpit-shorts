// node render.mjs --vehicle airliner --part 0 --parts 8 [--frames 5,70] [--width 1080] [--samples 32]
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';

const { values: a } = parseArgs({ options: { vehicle: { type: 'string', default: 'airliner' }, part: { type: 'string', default: '0' }, parts: { type: 'string', default: '1' }, frames: { type: 'string' }, width: { type: 'string', default: '1080' }, samples: { type: 'string', default: '32' }, out: { type: 'string', default: 'out/frames' }, video: { type: 'string' }, stills: { type: 'boolean', default: false }, only: { type: 'string', default: '' } } });
mkdirSync(a.out, { recursive: true });
const server = await serve(5199);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('console', (m) => m.type() === 'error' && console.log('page:', m.text()));
page.on('pageerror', (e) => { console.error(e); process.exit(1); });
await page.goto(`http://localhost:5199/?${a.video ? 'video' : 'vehicle'}=${encodeURIComponent(a.video ?? a.vehicle)}&w=${+a.width}&samples=${+a.samples}`);
await page.waitForFunction('window.ready', null, { timeout: 180000 });
const total = await page.evaluate('window.info.frames');
// Interleaved split, so every machine gets the same mix of cheap and expensive frames.
// --stills: one frame from each shot, three quarters of the way through.
const stills = a.stills ? await page.evaluate(`window.shots.map((s, i) => [i, s]).filter(([i]) => !${JSON.stringify(a.only)} || ${JSON.stringify(a.only)}.split(",").includes(String(i))).map(([, s]) => Math.floor((s[1] + (s[2] - s[1]) * .75) * 30))`) : null;
const list = stills ? stills.filter((_, i) => i % +a.parts === +a.part) : a.frames ? a.frames.split(',').map(Number) : Array.from({ length: total }, (_, i) => i).filter((i) => i % +a.parts === +a.part);
page.setDefaultTimeout(0);
for (const f of list) {
  const t = Date.now();
  const url = await page.evaluate((n) => { window.renderFrame(n); return document.getElementById('out').toDataURL('image/jpeg', .96); }, f);
  writeFileSync(`${a.out}/${String(f).padStart(5, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`frame ${f} of ${total}: ${((Date.now() - t) / 1000).toFixed(1)}s`);
}
await browser.close(); server.close();
