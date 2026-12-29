"""Narration with the open Kokoro voice model, plus the exact time of every word. Runs on GitHub, see voice.yml."""
import json, os, re, sys
import numpy as np, soundfile as sf
from kokoro import KPipeline

name = sys.argv[1]
spec = json.load(open(f"videos/{name}.json", encoding="utf-8"))
v, SR = spec["voice"], 24000
pipe = KPipeline(lang_code=v["model"][0])
paras = []
for s in spec["shots"]:
    if s.get("p") or not paras: paras.append([])
    paras[-1] += re.sub(r"\{[^}]*\}", "", s["say"]).split()
old = f"voice/{name}.json"
if os.path.exists(old): # same text and voice: keep the recording, so the timing never shifts under rendered frames
    o = json.load(open(old))
    if [w["w"] for w in o["words"]] == sum(paras, []) and o.get("voice", v) == v: sys.exit(0)
audio, words, t = [np.zeros(int(.25 * SR), np.float32)], [], .25
for want in paras:
    got = []
    for r in pipe(" ".join(want), voice=v["model"], speed=v["speed"], split_pattern=None):
        glue = False
        for k in r.tokens:
            if k.start_ts is not None:
                a, b = t + k.start_ts, t + (k.end_ts or k.start_ts)
                if glue: got[-1]["w"] += k.text; got[-1]["e"] = b
                else: got.append({"w": k.text, "s": a, "e": b})
            elif got: got[-1]["w"] += k.text
            glue = not k.whitespace
        a = r.audio.numpy(); audio.append(a); t += len(a) / SR
    if [g["w"] for g in got] != want:
        print("WANT", want); print("GOT ", [g["w"] for g in got]); sys.exit("words do not line up")
    words += [{"w": g["w"], "s": round(g["s"], 3), "e": round(g["e"], 3)} for g in got]
    audio.append(np.zeros(int(v["gap"] * SR), np.float32)); t += int(v["gap"] * SR) / SR
sf.write(f"voice/{name}.wav", np.concatenate(audio), SR, subtype="PCM_16")
json.dump({"voice": v, "seconds": round(t, 3), "words": words}, open(f"voice/{name}.json", "w"), indent=0)
print(len(words), "words,", round(t, 1), "seconds")
