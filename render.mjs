// node render.mjs --vehicle airliner --part 0 --parts 8 [--frames 5,70] [--width 1080] [--samples 32]
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';

const { values: a } = parseArgs({ options: { vehicle: { type: 'string', default: 'airliner' }, part: { type: 'string', default: '0' }, parts: { type: 'string', default: '1' }, frames: { type: 'string' }, width: { type: 'string', default: '1080' }, samples: { type: 'string', default: '32' }, out: { type: 'string', default: 'out/frames' } } });
mkdirSync(a.out, { recursive: true });
const server = await serve(5199);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('console', (m) => m.type() === 'error' && console.log('page:', m.text()));
page.on('pageerror', (e) => { console.error(e); process.exit(1); });
await page.goto(`http://localhost:5199/?vehicle=${encodeURIComponent(a.vehicle)}&w=${+a.width}&samples=${+a.samples}`);
await page.waitForFunction('window.ready', null, { timeout: 180000 });
const total = await page.evaluate('window.info.frames');
// Interleaved split, so every machine gets the same mix of cheap and expensive frames.
const list = a.frames ? a.frames.split(',').map(Number) : Array.from({ length: total }, (_, i) => i).filter((i) => i % +a.parts === +a.part);
page.setDefaultTimeout(0);
for (const f of list) {
  const t = Date.now();
  const url = await page.evaluate((n) => { window.renderFrame(n); return document.getElementById('out').toDataURL('image/png'); }, f);
  writeFileSync(`${a.out}/${String(f).padStart(5, '0')}.png`, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`frame ${f} of ${total}: ${((Date.now() - t) / 1000).toFixed(1)}s`);
}
await browser.close(); server.close();
