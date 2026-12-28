// node join.mjs <vehicle>: joins locally rendered frames and the generated sound into out/<vehicle>.mp4
import { execFileSync } from 'node:child_process';
import { makeAudio } from './audio.mjs';
const v = process.argv[2] ?? 'airliner';
if (!/^[a-z0-9_]+$/.test(v)) throw new Error('Bad vehicle name');
makeAudio(v, `out/${v}.wav`);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '30', '-i', `out/${v}/%05d.jpg`, '-i', `out/${v}.wav`, '-vf', 'scale=1080:1920:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', `out/${v}.mp4`], { stdio: 'inherit' });
console.log(`out/${v}.mp4`);
