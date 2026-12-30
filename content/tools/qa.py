#!/usr/bin/env python3
"""QA for a rendered Reel: ffprobe checks, key-frame stills with safe-zone guides, loudness.

    python3 qa.py video.mp4 OUT_DIR [--expect-voice]

Writes OUT_DIR/qa_*.png (0 s, 1.5 s, middle, last-2 s; red = Reels safe zones)
and OUT_DIR/qa.json, prints a human summary. Exit code 1 if a hard check fails.
Dependencies: ffmpeg/ffprobe, Pillow.
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys

from PIL import Image, ImageDraw

SAFE_TOP, SAFE_BOTTOM, SAFE_RIGHT = 220, 420, 140


def probe(path: str) -> dict:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path],
                         capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def loudness(path: str) -> dict:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True)
    txt = r.stderr[r.stderr.rfind("Summary:"):]
    g = lambda pat: float(re.search(pat, txt).group(1)) if re.search(pat, txt) else None
    return {"integrated_lufs": g(r"I:\s+(-?[\d.]+) LUFS"), "lra_lu": g(r"LRA:\s+(-?[\d.]+) LU"),
            "true_peak_dbfs": g(r"Peak:\s+(-?[\d.]+) dBFS")}


def still(path: str, t: float, out: str) -> None:
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", path, "-frames:v", "1", out], check=True)
    im = Image.open(out).convert("RGB")
    d = ImageDraw.Draw(im)
    W, H = im.size
    for box in ((0, 0, W - 1, SAFE_TOP), (0, H - SAFE_BOTTOM, W - 1, H - 1), (W - SAFE_RIGHT, 0, W - 1, H - 1)):
        d.rectangle(box, outline=(255, 0, 0), width=3)
    im.save(out.replace(".png", "_guides.png"))


def main() -> None:
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    video, outdir = sys.argv[1], sys.argv[2]
    os.makedirs(outdir, exist_ok=True)
    info = probe(video)
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    a = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    dur = float(info["format"]["duration"])
    num, den = map(int, v["r_frame_rate"].split("/"))
    fps = num / den
    res = {
        "duration_s": round(dur, 2), "width": v["width"], "height": v["height"], "fps": round(fps, 3),
        "video_codec": v["codec_name"], "pix_fmt": v.get("pix_fmt"),
        "audio_codec": a["codec_name"] if a else None, "audio_rate": a.get("sample_rate") if a else None,
        "size_mb": round(int(info["format"]["size"]) / 1e6, 2),
    }
    res.update(loudness(video))
    stamps = {"0s": 0.0, "1.5s": 1.5, "middle": dur / 2, "last2s": max(0, dur - 1.5)}
    for k, t in stamps.items():
        still(video, t, os.path.join(outdir, f"qa_{k}.png"))
    fails = []
    if (res["width"], res["height"]) != (1080, 1920):
        fails.append("resolution is not 1080x1920")
    if abs(fps - 30) > 0.01:
        fails.append("fps is not 30")
    if res["video_codec"] != "h264" or res["audio_codec"] != "aac":
        fails.append("codec is not H.264 + AAC")
    if not 15 <= dur <= 60:
        fails.append("duration outside 15-60 s")
    if res["integrated_lufs"] is None or not -16 <= res["integrated_lufs"] <= -12:
        fails.append("integrated loudness outside -16..-12 LUFS")
    if res["true_peak_dbfs"] is not None and res["true_peak_dbfs"] > -0.5:
        fails.append("true peak above -0.5 dBFS (clipping risk)")
    res["fails"] = fails
    json.dump(res, open(os.path.join(outdir, "qa.json"), "w"), indent=1)
    for k, val in res.items():
        print(f"{k:16} {val}")
    print("stills:", ", ".join(f"qa_{k}_guides.png" for k in stamps))
    print("RESULT:", "OK" if not fails else "FAIL")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
