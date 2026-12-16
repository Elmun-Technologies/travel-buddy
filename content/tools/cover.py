#!/usr/bin/env python3
"""Reels cover (1080x1920): photo with a face + big 3-5 word headline + product chip.

    python3 cover.py IMAGE OUT.png --lines "DADANG" "“YO‘Q” DESA?" --hl "“YO‘Q”" \
        --chip "Faqat qizlar guruhi" [--focus-x 0.535] [--top 0.02] [--zoom 1.35]

The headline sits inside the 3:4 grid crop (y 240..1680) and the Reels safe zones.
"""
from __future__ import annotations

import argparse
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cards import YELLOW, font, toast  # noqa: E402

W, H, CX = 1080, 1920, 505


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("image")
    ap.add_argument("out")
    ap.add_argument("--lines", nargs="+", required=True)
    ap.add_argument("--hl", nargs="*", default=[])
    ap.add_argument("--chip", default="")
    ap.add_argument("--footer", default="Sayohatdosh · Telegram")
    ap.add_argument("--focus-x", type=float, default=0.5)
    ap.add_argument("--top", type=float, default=0.02)
    ap.add_argument("--zoom", type=float, default=1.35)
    ap.add_argument("--size", type=int, default=124)
    a = ap.parse_args()

    im = Image.open(a.image).convert("RGB")
    r = max(H * a.zoom / im.height, W / im.width)
    im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
    cx = min(max(W // 2, int(im.width * a.focus_x)), im.width - W // 2)
    top = min(int(im.height * a.top), im.height - H)
    base = im.crop((cx - W // 2, top, cx + W // 2, top + H)).convert("RGBA")
    y = np.arange(H)[:, None] * np.ones((1, W))
    alpha = np.clip((y - 820) / 700, 0, 1) ** 1.2 * 215 + np.clip((300 - y) / 300, 0, 1) * 90
    g = Image.new("RGBA", (W, H), (8, 10, 30, 0))
    g.putalpha(Image.fromarray(alpha.astype(np.uint8)))
    base.alpha_composite(g)
    d = ImageDraw.Draw(base)
    f = font("Black", a.size, True)
    while max(f.getlength(l) for l in a.lines) > 800 and f.size > 70:
        f = font("Black", f.size - 6, True)
    yy = 1040
    hl = set(a.hl)
    for line in a.lines:
        words = line.split()
        x = CX - f.getlength(line) / 2
        for w in words:
            d.text((x + 4, yy + 6), w, font=f, fill=(0, 0, 0, 120))
            d.text((x, yy), w, font=f, fill=YELLOW if w in hl else (255, 255, 255))
            x += f.getlength(w + " ")
        yy += int(f.size * 1.13)
    if a.chip:
        t = toast(a.chip, icon="check")
        base.alpha_composite(t, (int(CX - t.width / 2), yy + 10))
        yy += 200
    if a.footer:
        d.text((CX, yy + 15), a.footer, font=font("SemiBold", 40), fill=(230, 235, 255), anchor="mt")
    base.convert("RGB").save(a.out)
    print(a.out)


if __name__ == "__main__":
    main()
