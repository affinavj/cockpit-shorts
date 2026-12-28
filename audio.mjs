// Synthesised sound for a vehicle spec: whoosh on the zoom, switch click, cabin air, engine spool-up.
import { readFileSync, writeFileSync } from 'node:fs';
export function makeAudio(vehicle, file) {
  const s = JSON.parse(readFileSync(new URL(`vehicles/${vehicle}.json`, import.meta.url)));
  const SR = 48000, cut = s.shot.seconds, len = cut + (s.exterior ? s.exterior_seconds : 0), N = Math.round(len * SR), L = new Float32Array(N), R = new Float32Array(N);
  let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 31 - 1);
  const lp = () => { let y = 0; return (x, f) => (y += (1 - Math.exp(-6.283 * f / SR)) * (x - y)); };
  const air = [lp(), lp()], wl = lp(), wh = lp(), rumble = [lp(), lp()], hiss = lp(), hiss2 = lp();
  let p1 = 0, p2 = 0; const click = s.shot.act + .11;
  for (let i = 0; i < N; i++) {
    const t = i / SR, n = rnd(), m = rnd(); let l = 0, r = 0;
    if (t < cut) {
      l += air[0](n, 420) * .10; r += air[1](m, 420) * .10;
      const w = (t - s.shot.snap + .06) / .42;
      if (w > 0 && w < 1) { const f = 500 + 3800 * Math.sin(Math.PI * w), x = wl(n, f) - wh(n, f * .35), g = Math.sin(Math.PI * w) ** 2 * .55; l += x * g * (1.1 - .5 * w); r += x * g * (.6 + .5 * w); }
      for (const [at, g, f] of [[click - .05, .22, 3100], [click, .75, 1900], [click + .035, .2, 2600]]) { const d = t - at; if (d >= 0 && d < .12) { const x = (Math.sin(6.283 * f * d) * .5 + Math.sin(6.283 * f * 1.73 * d) * .25 + n * .6) * Math.exp(-d * 190) + Math.sin(6.283 * 170 * d) * Math.exp(-d * 60) * .5; l += x * g; r += x * g; } }
    }
    if (s.exterior === 'turbofan') { // faint inside after the click, full outside
      const u = Math.max(0, t - click - .1), out = t >= cut, g = (out ? 1 : .10) * Math.min(1, u / .6), f = 180 + 620 * (1 - Math.exp(-u * .55));
      p1 += f / SR; p2 += f * 2.71 / SR;
      const tone = Math.sin(6.283 * p1) * .10 + Math.sin(6.283 * p2) * .06, h = (hiss(n, 5200) - hiss2(n, 700)) * .22, pow = Math.min(1, u / 3.2);
      l += g * (tone + h * pow + rumble[0](n, 95) * 1.5 * pow); r += g * (tone + h * pow + rumble[1](m, 95) * 1.5 * pow);
    }
    const fade = Math.min(1, t / .05, (len - t) / .25); L[i] = Math.tanh(l * 1.5) * fade; R[i] = Math.tanh(r * 1.5) * fade;
  }
  const peak = Math.max(...[L, R].map((c) => c.reduce((a, x) => Math.max(a, Math.abs(x)), 0))), b = Buffer.alloc(44 + N * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { b.writeInt16LE(Math.round(L[i] / peak * 29000), 44 + i * 4); b.writeInt16LE(Math.round(R[i] / peak * 29000), 46 + i * 4); }
  writeFileSync(file, b);
}
import { pathToFileURL } from 'node:url';
if (import.meta.url === pathToFileURL(process.argv[1]).href) makeAudio(process.argv[2] ?? 'airliner', process.argv[3] ?? 'audio.wav');
