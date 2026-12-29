// node join.mjs <vehicle>        joins the frames of a short test shot into out/<vehicle>.mp4
// node join.mjs <video> film     the same for a full video: out/<video>_film.mp4
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { makeAudio, makeFilmAudio } from './audio.mjs';
const v = process.argv[2] ?? 'airliner', film = process.argv[3] === 'film', o = film ? `${v}_film` : v;
if (!/^[a-z0-9_]+$/.test(v)) throw new Error('Bad vehicle name');
if (film) { const n = Math.round(makeFilmAudio(v, `out/${o}.wav`).seconds * 30), gaps = []; for (let i = 0; i < n; i++) if (!existsSync(`out/${o}/${String(i).padStart(5, '0')}.jpg`)) gaps.push(i); if (gaps.length) throw new Error(`${gaps.length} of ${n} frames are missing, first ${gaps[0]}`); } else makeAudio(v, `out/${o}.wav`);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '30', '-i', `out/${o}/%05d.jpg`, '-i', `out/${o}.wav`, '-vf', 'scale=1080:1920:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', `out/${o}.mp4`], { stdio: 'inherit' });
console.log(`out/${o}.mp4`);
