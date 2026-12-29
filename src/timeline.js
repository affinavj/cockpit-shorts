// Turns a video script plus word times into shots, control movements, captions and sound cues.
// No three.js here: the page and the sound maker both use it.
const num = (v) => (Array.isArray(v) ? v : [v, v]);
export const FLY = { x: 0, y: 0, alt: 0, pitch: 0, roll: 0, spd: 0, n1: 0, gear: 1, flaps: 0, spoil: 0 };

export function buildTimeline(video, voice) {
  const shots = [], events = {}, cues = [], words = voice.words;
  let k = 0;
  for (const s of video.shots) {
    const first = k, acts = []; let pending = [];
    for (const part of s.say.split(/(\{[^}]*\})/)) {
      if (part[0] === '{') { pending.push(part.slice(1, -1)); continue; }
      const n = part.trim() ? part.trim().split(/\s+/).length : 0;
      if (n) { for (const a of pending) acts.push([a, words[k].s]); pending = []; }
      k += n;
    }
    shots.push({ ...s, first, last: k - 1, start: Math.max(0, words[first].s - .16), acts, inside: !s.out });
  }
  if (k !== words.length) throw new Error(`Script has ${k} words but the narration has ${words.length}`);
  shots[0].start = 0;
  // "hold" keeps a shot on screen after its last word; later times move back by the same amount.
  // A control needs at least 0.42 s on screen after it moves, so very quick shots get a short hold too.
  shots.forEach((s, i) => { const last = s.acts.filter(([a]) => a.includes(':')).at(-1); if (s.inside && last && i + 1 < shots.length) s.hold = Math.max(s.hold ?? 0, .42 - (shots[i + 1].start - last[1])); });
  let shift = 0; const moves = [];
  shots.forEach((s, i) => {
    s.start += shift; s.acts = s.acts.map(([a, t]) => [a, t + shift]); moves.push([s.first, s.last, shift]);
    shift += s.hold ?? 0;
    s.rawEnd = i + 1 < shots.length ? shots[i + 1].start + shift : voice.seconds + shift;
  });
  shots.forEach((s) => { s.end = s.rawEnd; });
  const timed = words.map((w, i) => { const d = moves.find(([a, b]) => i >= a && i <= b)[2]; return { w: w.w, s: w.s + d, e: w.e + d }; });

  for (const s of shots) {
    s.fly = Object.fromEntries(Object.entries(FLY).map(([key, v]) => [key, num(s.fly?.[key] ?? v)]));
    const move = (s.fly.spd[0] + s.fly.spd[1]) / 2 * .5144 * (s.end - s.start); // knots to metres
    s.fly.y = [s.fly.y[0], s.fly.y[0] + move];
    s.focus = [];
    for (const [a, t] of s.acts) {
      const [id, value] = a.split(':');
      if (s.focus.at(-1)?.[0] !== id) s.focus.push([id, s.focus.length || s.out || id === 'k_spd' && s.at === 'fcu' ? t : Math.min(t, s.start + .3)]); // the control lights up as the camera lands
      if (value !== undefined) { (events[id] ??= []).push([t, isNaN(value) ? value : +value]); cues.push({ t, type: 'act', id, value }); }
    }
  }
  shots.forEach((s, i) => { const p = shots[i - 1]; s.whip = i > 0 && s.inside && p.inside && p.at !== s.at; if (s.inside && i && !s.same) cues.push({ t: s.start, type: s.whip ? 'whip' : 'snap' }); });

  // Captions: short groups that never cross a sentence or a shot.
  const captions = []; let g = null;
  timed.forEach((w, i) => {
    const text = w.w.replace(/[.,?!]+$/, ''), stop = /[.,?!]$/.test(w.w);
    if (g && !g.stop && g.text.length + text.length < 15) { g.text += ' ' + text; g.e = w.e; } else captions.push(g = { text, s: w.s, e: w.e });
    g.stop = stop || shots.some((s) => s.last === i);
  });
  captions.forEach((c, i) => { c.e = Math.min(c.e + .25, captions[i + 1]?.s ?? 1e9); c.text = c.text.replace(/\bA P U\b/g, 'APU'); });
  return { shots, events, cues, captions, seconds: shots.at(-1).end, moves, words: timed };
}

const ease = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
export function flight(shot, T) {
  const q = (T - shot.start) / (shot.end - shot.start), o = {};
  for (const [k, [a, b]] of Object.entries(shot.fly)) o[k] = a + (b - a) * (k === 'y' || k === 'alt' ? q : ease(q));
  if (shot.out === 'touchdown') { // main wheels meet the runway at 55%, then the nose comes down
    o.alt = shot.fly.alt[0] * Math.max(0, 1 - q / .55); o.pitch = shot.fly.pitch[0] * (1 - ease((q - .6) / .38));
  }
  return o;
}
// Position of a control at time T: quick, with a tiny mechanical overshoot.
export function controlValue(list, T, start, speed = .16) {
  let v = start;
  for (const [t, to] of list ?? []) {
    if (T < t) break;
    const k = (T - t) / speed, q = k < 1 ? k * k * (3 - 2 * k) : 1 + .05 * Math.sin((k - 1) * 3.4) * Math.exp(-(k - 1) * 1.5);
    v += (to - v) * q;
  }
  return v;
}
