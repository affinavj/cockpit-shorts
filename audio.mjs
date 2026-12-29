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

// Full soundtrack for a video: narration on top, then clicks, zoom whooshes, wind, engines and tyres.
import { buildTimeline, flight } from './src/timeline.js';
export function makeFilmAudio(name, file) {
  const j = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url))), tl = buildTimeline(j(`videos/${name}.json`), j(`voice/${name}.json`));
  const wav = readFileSync(new URL(`voice/${name}.wav`, import.meta.url)), at = wav.indexOf('data') + 8, vr = wav.readUInt32LE(24), V = new Float32Array((wav.length - at) / 2);
  let vp = 0; for (let i = 0; i < V.length; i++) { V[i] = wav.readInt16LE(at + i * 2) / 32768; vp = Math.max(vp, Math.abs(V[i])); }
  const SR = 48000, N = Math.round(tl.seconds * SR), L = new Float32Array(N), R = new Float32Array(N), S = tl.shots;
  let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 31 - 1);
  const lp = () => { let y = 0; return (x, k) => (y += k * (x - y)); }, K = (f) => 1 - Math.exp(-6.283 * f / SR);
  const air = [lp(), lp()], rum = [lp(), lp()], h1 = [lp(), lp()], h2 = [lp(), lp()], w1 = lp(), w2 = lp(), kA = K(380), kR = K(95), kH = K(5200), kL = K(700), kW = K(1500), kv = K(5), kl = K(6);
  let a1 = 0, a2 = 0, env = 0, si = 0, f = null, out = 0, n1 = 0, level = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR; while (si + 1 < S.length && t >= S[si + 1].start) si++;
    if (i % 240 === 0) f = flight(S[si], t);
    out += ((S[si].inside ? 0 : 1) - out) * kl * 4; n1 += (f.n1 - n1) * kl; level += (Math.min(1, f.n1 / 90) ** 1.3 - level) * kl;
    const a = rnd(), b = rnd(), hz = 90 + n1 * 7.2; a1 += hz / SR; a2 += hz * 2.71 / SR;
    const run = Math.min(1, n1 / 12), tone = (Math.sin(6.283 * a1) * .05 + Math.sin(6.283 * a2) * .028) * run, wind = Math.min(1, f.spd / 200) ** 1.5, g = .16 + .84 * out;
    const bed = (x, c) => air[c](x, kA) * (.10 * (1 - out) + .5 * wind) + g * (tone + (h1[c](x, kH) - h2[c](x, kL)) * .30 * level + rum[c](x, kR) * 2.0 * level);
    L[i] = bed(a, 0); R[i] = bed(b, 1);
    const sh = tl.moves[si][2], src = t - sh, end = si + 1 < S.length ? S[si + 1].start - tl.moves[si + 1][2] : 1e9; let v = 0;
    if (src < end) { const p = src * vr, q = Math.floor(p); if (q + 1 < V.length) v = (V[q] + (V[q + 1] - V[q]) * (p - q)) / vp; }
    env += (Math.min(1, Math.abs(v) * 6) - env) * kv; const duck = 1 - .55 * env; L[i] *= duck * .62; R[i] *= duck * .62;
    const say = Math.tanh(v * 1.9) * .80; L[i] += say; R[i] += say;
  }
  const put = (t0, len, fn) => { const s = Math.round(t0 * SR); for (let k = 0; k < len * SR && s + k < N; k++) { if (s + k < 0) continue; const [l, r] = fn(k / SR, k / SR / len); L[s + k] += l; R[s + k] += r; } };
  const HEAVY = { gear: 1, thr: 1, flaps: 1, spd: 1, rev: 1, park: 1 };
  for (const c of tl.cues) {
    if (c.type === 'act') {
      if (c.id === 'stick' || c.id === 'tiller') continue;
      const h = HEAVY[c.id], f0 = h ? 900 : 2100, g = h ? .34 : .30;
      for (const [d, k] of h ? [[0, .5], [.28, 1]] : [[.09, 1], [.125, .35]]) put(c.t + d, .14, (x) => { const n = rnd(), y = ((Math.sin(6.283 * f0 * x) * .5 + n * .6) * Math.exp(-x * (h ? 110 : 190)) + Math.sin(6.283 * (h ? 115 : 170) * x) * Math.exp(-x * 45) * .6) * g * k; return [y, y]; });
      if (c.id.startsWith('bat') || c.id === 'ap1') put(c.t + .2, .16, (x, q) => { const y = Math.sin(6.283 * 1320 * x) * .05 * Math.sin(Math.PI * q); return [y, y]; });
    } else put(c.t - .03, .36, (x, q) => { const m = Math.sin(Math.PI * q), n = rnd(), y = (w1(n, K(500 + 3600 * m)) - w2(n, K(200 + 1200 * m))) * m * m * (c.type === 'whip' ? .30 : .20); return [y * (1.2 - .5 * q), y * (.7 + .5 * q)]; });
  }
  const td = S.find((s) => s.out === 'touchdown'); // two chirps as the main wheels meet the runway
  if (td) for (const d of [0, .07]) put(td.start + (td.end - td.start) * .72 + d, .30, (x, q) => { const y = (Math.sin(6.283 * (1500 - 900 * q) * x + 3 * rnd()) * .16 + rnd() * .10) * Math.exp(-q * 3.5); return [y, y * .8]; });
  let peak = 0; for (let i = 0; i < N; i++) { const e = Math.min(1, i / SR / .05, (N - i) / SR / .4); L[i] = Math.tanh(L[i]) * e; R[i] = Math.tanh(R[i]) * e; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
  const o = Buffer.alloc(44 + N * 4); o.write('RIFF', 0); o.writeUInt32LE(36 + N * 4, 4); o.write('WAVEfmt ', 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(2, 22); o.writeUInt32LE(SR, 24); o.writeUInt32LE(SR * 4, 28); o.writeUInt16LE(4, 32); o.writeUInt16LE(16, 34); o.write('data', 36); o.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { o.writeInt16LE(Math.round(L[i] / peak * 30000), 44 + i * 4); o.writeInt16LE(Math.round(R[i] / peak * 30000), 46 + i * 4); }
  writeFileSync(file, o); return tl;
}
