#!/usr/bin/env python3
"""Lays the recorded takes under the voice, each at the moment it was planned for. Plain cut, no zooms or titles.

  python3 rough_cut.py takes.json voice.wav [--takes DIR] [-o rough.mp4]

Between two takes the next take's first frame is held, after the last take its last frame is held.
Use it to check that every click matches its word before spending time on the edit.
"""
import argparse, json, subprocess
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("takes")
ap.add_argument("voice")
ap.add_argument("--takes", dest="dir", help="folder with the recorded mp4 files (default: takes/ next to takes.json)")
ap.add_argument("-o", "--out", default="rough.mp4")
a = ap.parse_args()

plan = json.loads(Path(a.takes).read_text())
folder = Path(a.dir) if a.dir else Path(a.takes).parent / "takes"
total = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", a.voice]).decode())
takes = sorted(plan["takes"].items(), key=lambda kv: kv[1]["start"])

cmd, parts, cursor = ["ffmpeg", "-nostdin", "-y", "-v", "error"], [], 0.0
for i, (name, t) in enumerate(takes):
    nxt = takes[i + 1][1]["start"] if i + 1 < len(takes) else total
    hold = max(0.0, t["start"] - cursor)                # freeze before the take starts
    play = max(0.1, min(t["len"], nxt - t["start"]))    # a take never runs into the next one
    tail = max(0.0, total - t["start"] - play) if i + 1 == len(takes) else 0.0
    cmd += ["-i", str(folder / f"{name}.mp4")]
    parts.append(f"[{i}:v]trim=0:{play:.3f},setpts=PTS-STARTPTS,fps=30,scale=1920:1080,"
                 f"tpad=start_mode=clone:start_duration={hold:.3f}:stop_mode=clone:stop_duration={tail:.3f}[v{i}]")
    cursor = t["start"] + play
graph = ";".join(parts) + ";" + "".join(f"[v{i}]" for i in range(len(takes))) + f"concat=n={len(takes)}:v=1:a=0[v]"
cmd += ["-i", a.voice, "-filter_complex", graph, "-map", "[v]", "-map", f"{len(takes)}:a", "-t", f"{total:.3f}",
        "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", a.out]
# Pass argv directly to the fixed ffmpeg executable without invoking a shell.
# nosemgrep: python.lang.security.audit.dangerous-subprocess-use-tainted-env-args.dangerous-subprocess-use-tainted-env-args
subprocess.run(cmd, check=True, shell=False)
print("wrote", a.out, f"{total:.1f}s")
