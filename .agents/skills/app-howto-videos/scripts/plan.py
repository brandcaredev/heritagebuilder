#!/usr/bin/env python3
"""Times every screen action to the word of the narration it illustrates.

  python3 plan.py clips.json transcript.json [--voice voice.wav] [-o takes.json]

clips.json:
  { "settings": {...},                      # passed through to record.mjs
    "takes": { "login": {
        "url": "http://localhost:3000/login",
        "from": "First, logging in",        # the take starts just before this phrase is spoken
        "until": "Second, the language",    # optional. Default: the next take's "from", or the end of the voice
        "steps": [ ["Type in your email", "type", "#email", {"text": "alex@example.com"}],
                   ["then click Send",    "click", "text=Send code", {"zoom": true}] ] } } }

A step is [phrase, action, selector, options]. The action lands `lead` seconds (default 0.9) before the phrase,
so the viewer sees it happen as the word is said. Options `lead` and `extra` (a shift in seconds) tune one step.
Use null as the selector for actions without one (key, scroll, goto) and put key / dy / url in the options.

transcript.json is a word list [{text, start, end}] (hyperframes transcribe) or a Whisper JSON with word timestamps.
Copy phrases from the transcript as it was transcribed, three or four words are enough.
"""
import argparse, json, re, subprocess, sys
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("clips")
ap.add_argument("transcript")
ap.add_argument("--voice", help="the voice file, to read the total length from")
ap.add_argument("-o", "--out")
ap.add_argument("--pre", type=float, default=0.6, help="seconds a take starts before its 'from' phrase")
a = ap.parse_args()

clips = json.loads(Path(a.clips).read_text())
raw = json.loads(Path(a.transcript).read_text())
if isinstance(raw, dict):  # Whisper: segments[].words[]
    raw = raw.get("words") or [w for s in raw.get("segments", []) for w in s.get("words", [])]
words = [{"text": w.get("text", w.get("word", "")), "start": float(w["start"]), "end": float(w["end"])} for w in raw]
if not words:
    sys.exit("no words with timestamps in the transcript")

if a.voice:
    total = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", a.voice]).decode())
else:
    total = words[-1]["end"] + 1.0


def norm(s):
    return re.sub(r"[\W_]", "", s.lower())


text, owner = "", []  # every letter of the transcript, and the word it belongs to
for i, w in enumerate(words):
    n = norm(w["text"])
    text += n
    owner += [i] * len(n)

errors = []


def find(phrase, lo, what):
    """(time the phrase starts, its position), searching from position lo."""
    p = norm(phrase)
    k = text.find(p, lo) if p else -1
    if k < 0:
        again = " (it does occur earlier, check the order of the steps)" if p and text.find(p) >= 0 else ""
        errors.append(f'{what}: "{phrase}" is not in the transcript after the previous cue{again}')
        return None, lo
    return words[owner[k]]["start"], k


names = list(clips["takes"])
starts, pos = {}, 0
for n in names:
    t, pos = find(clips["takes"][n]["from"], pos, f"{n} from")
    starts[n] = (max(0.0, (t or 0.0) - a.pre), pos)

out = {"settings": clips.get("settings", {}), "voice_total": round(total, 3), "takes": {}}
for i, n in enumerate(names):
    c = clips["takes"][n]
    start, pos = starts[n]
    if c.get("until"):
        t, _ = find(c["until"], pos, f"{n} until")
        end = (t or total) - a.pre
    else:
        end = starts[names[i + 1]][0] if i + 1 < len(names) else total
    steps = []
    for phrase, action, sel, *rest in c["steps"]:
        o = dict(rest[0]) if rest else {}
        lead, extra = o.pop("lead", 0.9), o.pop("extra", 0.0)
        t, pos = find(phrase, pos, f"{n} step")
        if t is None:
            continue
        step = {"at": round(max(0.0, t - start - lead + extra), 3), "do": action, **o}
        if sel:
            step["sel"] = sel
        steps.append(step)
    steps.sort(key=lambda s: s["at"])
    take = {k: v for k, v in c.items() if k not in ("from", "until", "steps")}
    out["takes"][n] = {**take, "start": round(start, 3), "len": round(end - start, 3), "steps": steps}

if errors:
    sys.exit("\n".join(["cues not found:"] + ["  " + e for e in errors]))

dest = Path(a.out) if a.out else Path(a.clips).with_name("takes.json")
dest.write_text(json.dumps(out, indent=1))
for n, t in out["takes"].items():
    print(f'{n}: starts {t["start"]}s, {t["len"]}s long')
    for s in t["steps"]:
        print(f'   {s["at"]:7.2f}  {s["do"]:6} {s.get("sel") or s.get("key") or ""}')
print("wrote", dest)
