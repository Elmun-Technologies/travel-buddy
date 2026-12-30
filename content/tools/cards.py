#!/usr/bin/env python3
"""Product-illustration cards for Sayohatdosh Reels (Pillow only).

Every card is a *product illustration*: generic labels taken from the app's
own UI strings (messages/uz.json), no invented names, reviews or prices.

Usage as a module:
    from cards import chat_card, trip_card, badges_card, family_card, toast, end_card
    chat_card(...).save("chat.png")

CLI (renders a JSON list of card specs to PNG files):
    python3 cards.py cards.json OUT_DIR
    cards.json = [{"name": "chat", "type": "chat", "args": {...}}, ...]
"""
from __future__ import annotations

import json
import os
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONT_DIR = os.environ.get("CONTENT_FONT_DIR", "/usr/share/fonts/opentype/inter")
BLUE = (31, 91, 255)
YELLOW = (238, 255, 31)
GREEN = (22, 163, 74)
INK = (11, 11, 11)
MUTED = (95, 95, 95)
LINE = (218, 218, 218)
PINK = (236, 72, 153)

_font_cache: dict[tuple[str, int], ImageFont.FreeTypeFont] = {}


def font(weight: str, size: int, display: bool = False) -> ImageFont.FreeTypeFont:
    name = f"{'InterDisplay' if display else 'Inter'}-{weight}.otf"
    key = (name, size)
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(os.path.join(FONT_DIR, name), size)
    return _font_cache[key]


def _shadowed(card: Image.Image, radius: int = 28, offset: int = 14, alpha: int = 90) -> Image.Image:
    """Add a soft drop shadow around an RGBA card (returns a bigger canvas)."""
    pad = radius * 2
    w, h = card.size
    out = Image.new("RGBA", (w + pad * 2, h + pad * 2), (0, 0, 0, 0))
    mask = card.split()[3].point(lambda a: alpha if a > 0 else 0)
    sh = Image.new("RGBA", out.size, (0, 0, 0, 0))
    sh.paste((0, 0, 0, 255), (pad, pad + offset), mask)
    sh = sh.filter(ImageFilter.GaussianBlur(radius))
    out.alpha_composite(sh)
    out.alpha_composite(card, (pad, pad))
    return out


def _panel(w: int, h: int, r: int = 40, fill=(255, 255, 255, 245)) -> Image.Image:
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(im).rounded_rectangle((0, 0, w - 1, h - 1), r, fill=fill)
    return im


def _check(d: ImageDraw.ImageDraw, cx: int, cy: int, r: int, color=GREEN) -> None:
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=color)
    w = max(3, r // 4)
    d.line([(cx - r * 0.45, cy + r * 0.02), (cx - r * 0.1, cy + r * 0.38), (cx + r * 0.5, cy - r * 0.35)],
           fill="white", width=w, joint="curve")


def _wrap(text: str, f: ImageFont.FreeTypeFont, maxw: int) -> list[str]:
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if f.getlength(t) <= maxw or not cur:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def _avatar(d: ImageDraw.ImageDraw, x: int, y: int, s: int, color=(200, 210, 230)) -> None:
    """Neutral person silhouette (no face, no identity)."""
    d.ellipse((x, y, x + s, y + s), fill=color)
    head = s * 0.34
    d.ellipse((x + s / 2 - head / 2, y + s * 0.18, x + s / 2 + head / 2, y + s * 0.18 + head), fill="white")
    d.pieslice((x + s * 0.2, y + s * 0.58, x + s * 0.8, y + s * 1.18), 180, 360, fill="white")


def chat_card(title: str, messages: list[dict], width: int = 820, subtitle: str = "") -> Image.Image:
    """Telegram-like chat. messages: [{"side": "in"|"out", "text": "...", "label": ""}]"""
    fb, fm, fs = font("SemiBold", 40), font("Medium", 38), font("Medium", 28)
    rows = []
    for m in messages:
        lines = _wrap(m["text"], fm, int(width * 0.62))
        rows.append((m, lines))
    head_h = 130
    body_h = sum(40 + len(ls) * 50 + (34 if m.get("label") else 0) for m, ls in rows) + 30
    card = _panel(width, head_h + body_h)
    d = ImageDraw.Draw(card)
    _avatar(d, 32, 28, 74)
    d.text((126, 34), title, font=fb, fill=INK)
    if subtitle:
        d.text((126, 82), subtitle, font=fs, fill=MUTED)
    d.line((0, head_h - 1, width, head_h - 1), fill=LINE, width=2)
    y = head_h + 24
    for m, lines in rows:
        tw = max(fm.getlength(t) for t in lines)
        bw, bh = int(tw + 56), len(lines) * 50 + 26
        if m.get("label"):
            lx = 32 if m["side"] == "in" else width - 32 - fs.getlength(m["label"])
            d.text((lx, y), m["label"], font=fs, fill=MUTED)
            y += 34
        x = 28 if m["side"] == "in" else width - 28 - bw
        fill = (240, 242, 246) if m["side"] == "in" else (225, 236, 255)
        d.rounded_rectangle((x, y, x + bw, y + bh), 26, fill=fill)
        for i, t in enumerate(lines):
            d.text((x + 28, y + 12 + i * 50), t, font=fm, fill=INK)
        y += bh + 14
    return _shadowed(card)


def trip_card(dest: str, sub: str, chips: list[dict], rows: list[str], width: int = 820,
              photo: str | None = None) -> Image.Image:
    """Trip listing illustration. chips: [{"text": "Faqat ayollar", "tone": "pink|blue|yellow"}]"""
    ft, fsub, fc, fr = font("Bold", 54, True), font("Medium", 32), font("SemiBold", 32), font("Medium", 34)
    ph = 300 if photo else 0
    h = ph + 150 + 78 + len(rows) * 66 + 40
    card = _panel(width, h)
    if photo:
        im = Image.open(photo).convert("RGB")
        r = max(width / im.width, ph / im.height)
        im = im.resize((int(im.width * r) + 1, int(im.height * r) + 1), Image.LANCZOS)
        im = im.crop(((im.width - width) // 2, (im.height - ph) // 2, (im.width - width) // 2 + width,
                      (im.height - ph) // 2 + ph))
        m = Image.new("L", (width, ph), 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, width - 1, ph + 60), 40, fill=255)
        card.paste(im, (0, 0), m)
    d = ImageDraw.Draw(card)
    y = ph + 30
    d.text((40, y), dest, font=ft, fill=INK)
    d.text((40, y + 72), sub, font=fsub, fill=MUTED)
    y += 150
    x = 40
    tones = {"pink": ((253, 232, 243), (190, 24, 93)), "blue": ((232, 240, 255), (10, 63, 176)),
             "yellow": (YELLOW, INK), "green": ((233, 246, 238), (21, 128, 61))}
    for c in chips:
        bg, fg = tones.get(c.get("tone", "blue"))
        tw = fc.getlength(c["text"])
        d.rounded_rectangle((x, y, x + tw + 48, y + 58), 29, fill=bg)
        d.text((x + 24, y + 10), c["text"], font=fc, fill=fg)
        x += tw + 64
    y += 78
    for r in rows:
        _check(d, 62, y + 24, 20)
        d.text((100, y + 4), r, font=fr, fill=INK)
        y += 66
    return _shadowed(card)


def badges_card(badges: list[str], label: str = "Profil namunasi", width: int = 820) -> Image.Image:
    fl, fb = font("Medium", 30), font("SemiBold", 40)
    h = 200 + len(badges) * 96 + 20
    card = _panel(width, h)
    d = ImageDraw.Draw(card)
    _avatar(d, 40, 40, 120)
    d.rounded_rectangle((190, 62, 190 + 330, 62 + 34), 17, fill=(232, 232, 232))
    d.rounded_rectangle((190, 112, 190 + 220, 112 + 28), 14, fill=(240, 240, 240))
    d.text((width - 40 - fl.getlength(label), 44), label, font=fl, fill=MUTED)
    y = 200
    for b in badges:
        d.rounded_rectangle((40, y, width - 40, y + 80), 24, fill=(233, 246, 238))
        _check(d, 88, y + 40, 24)
        d.text((134, y + 17), b, font=fb, fill=(21, 101, 52))
        y += 96
    return _shadowed(card)


def family_card(title: str = "Yaqinlar uchun sahifa", trip: str = "Istanbul safari",
                status: str = "Hammasi joyida", rows: list[str] | None = None, width: int = 760) -> Image.Image:
    """Phone frame showing the family page (generic, no names)."""
    rows = rows or ["Qayerda va qachon", "Kim bilan", "Favqulodda raqamlar"]
    ft, fh, fst, fr = font("Medium", 30), font("Bold", 50, True), font("Bold", 44), font("Medium", 34)
    h = 980
    frame = Image.new("RGBA", (width, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(frame)
    d.rounded_rectangle((0, 0, width - 1, h - 1), 70, fill=(18, 18, 22))
    d.rounded_rectangle((18, 18, width - 19, h - 19), 56, fill=(246, 247, 250))
    d.rounded_rectangle((width / 2 - 80, 34, width / 2 + 80, 64), 15, fill=(18, 18, 22))
    y = 110
    d.text((56, y), title.upper(), font=ft, fill=BLUE)
    d.text((56, y + 46), trip, font=fh, fill=INK)
    y += 150
    d.rounded_rectangle((44, y, width - 44, y + 170), 36, fill=(233, 246, 238))
    _check(d, 120, y + 85, 44)
    d.text((190, y + 30), status, font=fst, fill=(21, 101, 52))
    d.text((190, y + 92), "bugun belgiladi", font=fr, fill=(60, 120, 80))
    y += 210
    for r in rows:
        d.rounded_rectangle((44, y, width - 44, y + 104), 28, fill="white")
        d.ellipse((76, y + 34, 112, y + 70), fill=(232, 240, 255))
        d.text((140, y + 32), r, font=fr, fill=INK)
        d.text((width - 92, y + 26), "›", font=font("Medium", 48), fill=MUTED)
        y += 124
    return _shadowed(frame, radius=36, offset=20, alpha=120)


def toast(text: str, icon: str = "link", width: int | None = None) -> Image.Image:
    f = font("SemiBold", 40)
    tw = f.getlength(text)
    w = width or int(tw + 150)
    card = _panel(w, 104, r=52, fill=(255, 255, 255, 250))
    d = ImageDraw.Draw(card)
    if icon == "check":
        _check(d, 58, 52, 28)
    else:
        d.ellipse((30, 24, 86, 80), fill=BLUE)
        d.arc((42, 38, 64, 60), 120, 300, fill="white", width=6)
        d.arc((52, 44, 74, 66), 300, 120, fill="white", width=6)
    d.text((110, 26), text, font=f, fill=INK)
    return _shadowed(card, radius=20, offset=8)


def end_card(w: int, h: int, brand: str, line: str, handle: str, tagline: str,
             bg: str | None = None) -> Image.Image:
    """Full-frame end card. Text kept inside Reels safe zones."""
    if bg:
        im = Image.open(bg).convert("RGB")
        r = max(w / im.width, h / im.height)
        im = im.resize((int(im.width * r) + 1, int(im.height * r) + 1), Image.LANCZOS)
        im = im.crop(((im.width - w) // 2, (im.height - h) // 2, (im.width - w) // 2 + w, (im.height - h) // 2 + h))
        im = im.filter(ImageFilter.GaussianBlur(24))
        base = Image.blend(im, Image.new("RGB", (w, h), BLUE), 0.72).convert("RGBA")
    else:
        base = Image.new("RGBA", (w, h), BLUE + (255,))
    d = ImageDraw.Draw(base)
    cx = (w - 140) // 2 + 35  # centre of the safe area (right 140 px reserved)
    fb, fl, fh, ft = font("Black", 112, True), font("SemiBold", 54), font("Bold", 60), font("Medium", 44)
    y = 690
    # placeholder mark (replace with the real logo PNG when the brand mark is final)
    d.ellipse((cx - 70, y - 190, cx + 70, y - 50), fill="white")
    d.text((cx, y - 120), "S", font=font("Black", 96, True), fill=BLUE, anchor="mm")
    d.text((cx, y), brand, font=fb, fill="white", anchor="mt")
    d.text((cx, y + 150), line, font=fl, fill="white", anchor="mt")
    hw = fh.getlength(handle) + 90
    d.rounded_rectangle((cx - hw / 2, y + 250, cx + hw / 2, y + 360), 55, fill=YELLOW)
    d.text((cx, y + 305), handle, font=fh, fill=INK, anchor="mm")
    d.text((cx, y + 420), tagline, font=ft, fill=(225, 232, 255), anchor="mt")
    return base


TYPES = {"chat": chat_card, "trip": trip_card, "badges": badges_card, "family": family_card,
         "toast": toast, "end": end_card}


def main() -> None:
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    specs = json.load(open(sys.argv[1], encoding="utf-8"))
    os.makedirs(sys.argv[2], exist_ok=True)
    for s in specs:
        im = TYPES[s["type"]](**s.get("args", {}))
        p = os.path.join(sys.argv[2], s["name"] + ".png")
        im.save(p)
        print(p, im.size)


if __name__ == "__main__":
    main()
