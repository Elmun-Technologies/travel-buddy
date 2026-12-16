#!/usr/bin/env python3
"""Sayohatdosh Reels renderer: scene spec JSON (+ optional voice WAV) -> 1080x1920 MP4.

Dependencies: Python 3, Pillow, numpy, ffmpeg/ffprobe on PATH. No network, no secrets.

    python3 render.py spec.json out.mp4             # full render
    python3 render.py spec.json out.mp4 --frames 0,1.5,17,33   # PNG stills only (fast check)

Spec (paths are relative to the spec file):
{
  "width": 1080, "height": 1920, "fps": 30,
  "voice": "voice.wav" | null,          # optional; loudness-normalised to -14 LUFS
  "words": "words.json" | null,         # optional STT word timings [{"w","t0","t1"}]; overrides scene captions
  "highlight": ["qizlar", ...],         # words drawn in the accent colour (case-insensitive, prefix match)
  "music": {"style": "pad", "under_voice_db": 18, "bpm": 84} | null,
  "scenes": [
    {"start": 0, "end": 2.6,
     "media": "img.jpg", "fit": "cover"|"card"|"blur",
     "motion": "push_in"|"push_out"|"pan_left"|"pan_right"|"still",
     "focus": [0.5, 0.4], "darken": 0.3,
     "card_y": 700,                                    # card mode: vertical centre of the photo card
     "headline": {"text": "DADANG “YO‘Q” DEYAPTIMI?", "highlight": ["YO‘Q"], "y": 330},
     "caption": "Voice text shown word by word", "captions": true,
     "overlays": [{"image": "cards/x.png", "start": 0.3, "end": null, "x": 540, "y": 700,
                   "anchor": "center"|"top", "scale": 1.0, "scale_to": null,
                   "anim": "pop"|"slide_up"|"fade"|"none", "sfx": "pop"|"whoosh"|null}],
     "sfx": [{"t": 0.0, "type": "hit"}]}
  ]
}
Every scene start gets a soft whoosh automatically (blur-zoom transition), every overlay with
"sfx" gets its cue; a low "hit" marks t=0.
"""
from __future__ import annotations

import json
import math
import os
import re
import subprocess
import sys
import tempfile
import wave

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONT_DIR = os.environ.get("CONTENT_FONT_DIR", "/usr/share/fonts/opentype/inter")
YELLOW = (238, 255, 31)
BLUE = (31, 91, 255)
SR = 48000
SAFE_TOP, SAFE_BOTTOM, SAFE_RIGHT = 220, 420, 140
TRANS = 0.16
CX = (1080 - SAFE_RIGHT) // 2 + 35  # horizontal centre of the text-safe area  # seconds of blur-zoom on each side of a cut

_fonts: dict = {}


def F(name: str, size: int) -> ImageFont.FreeTypeFont:
    key = (name, size)
    if key not in _fonts:
        _fonts[key] = ImageFont.truetype(os.path.join(FONT_DIR, name), size)
    return _fonts[key]


def ease(x: float) -> float:
    x = min(1.0, max(0.0, x))
    return 1 - (1 - x) ** 3


def ease_back(x: float) -> float:
    x = min(1.0, max(0.0, x))
    c1, c3 = 1.70158, 2.70158
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2


# ----------------------------------------------------------------------------- media
class Scene:
    def __init__(self, d: dict, base: str, W: int, H: int):
        self.d, self.W, self.H = d, W, H
        self.start, self.end = float(d["start"]), float(d["end"])
        self.fit = d.get("fit", "cover")
        self.motion = d.get("motion", "push_in")
        self.focus = d.get("focus", [0.5, 0.5])
        self.darken = float(d.get("darken", 0.25))
        img = Image.open(os.path.join(base, d["media"])).convert("RGB")
        k = 1.25
        r = max(W * k / img.width, H * k / img.height)
        self.cover = img.resize((max(1, round(img.width * r)), max(1, round(img.height * r))), Image.LANCZOS)
        if self.fit in ("card", "blur"):
            small = self.cover.resize((self.cover.width // 4, self.cover.height // 4), Image.BILINEAR)
            small = small.filter(ImageFilter.GaussianBlur(10 if self.fit == "card" else 7))
            self.cover = small.resize(self.cover.size, Image.BILINEAR)
        if self.fit == "card":
            cw = W - 2 * 70
            r2 = cw * 1.18 / img.width
            self.card_src = img.resize((round(img.width * r2), round(img.height * r2)), Image.LANCZOS)
            self.card_w = cw
            self.card_h = min(round(img.height * cw / img.width), int(H * 0.42))
            m = Image.new("L", (self.card_w, self.card_h), 0)
            ImageDraw.Draw(m).rounded_rectangle((0, 0, self.card_w - 1, self.card_h - 1), 44, fill=255)
            self.card_mask = m
            sh = Image.new("RGBA", (self.card_w + 120, self.card_h + 120), (0, 0, 0, 0))
            sh.paste((0, 0, 0, 150), (60, 76), m)
            self.card_shadow = sh.filter(ImageFilter.GaussianBlur(26))
        self.overlays = []
        for o in d.get("overlays", []):
            im = Image.open(os.path.join(base, o["image"])).convert("RGBA")
            self.overlays.append((o, im))

    def progress(self, t: float) -> float:
        return (t - self.start) / max(1e-6, self.end - self.start)

    def _window(self, src: Image.Image, z: float, p: float, outw: int, outh: int) -> Image.Image:
        """Crop a window of src (zoom z relative to 1.25x cover) and resize to out size."""
        k = 1.25
        # window keeps output aspect; base dimension taken from the limiting side
        scale = min(src.width / (outw * k), src.height / (outh * k))
        ww, wh = outw * k * scale / z, outh * k * scale / z
        fx, fy = self.focus
        cx, cy = fx * src.width, fy * src.height
        if self.motion == "pan_left":
            cx += (0.5 - p) * (src.width - ww) * 0.8
        elif self.motion == "pan_right":
            cx -= (0.5 - p) * (src.width - ww) * 0.8
        x0 = min(max(0, cx - ww / 2), src.width - ww)
        y0 = min(max(0, cy - wh / 2), src.height - wh)
        return src.resize((outw, outh), Image.BILINEAR, box=(x0, y0, x0 + ww, y0 + wh))

    def zoom(self, p: float) -> float:
        if "zoom" in self.d:
            z0, z1 = self.d["zoom"]
            return z0 + (z1 - z0) * ease(p)
        if self.motion == "push_in":
            return 1.0 + 0.14 * ease(p)
        if self.motion == "push_out":
            return 1.14 - 0.14 * ease(p)
        if self.motion in ("pan_left", "pan_right"):
            return 1.12
        if self.motion == "end":
            return 1.0 + 0.03 * ease(p)
        return 1.04

    def background(self, t: float) -> Image.Image:
        p = self.progress(t)
        z = self.zoom(p) if self.fit == "cover" else 1.0 + 0.05 * p
        frame = self._window(self.cover, z, p, self.W, self.H)
        if self.fit == "card":
            frame = frame.point(lambda v: int(v * 0.62))
            cz = 1.0 + 0.1 * ease(p) if self.motion != "push_out" else 1.1 - 0.1 * ease(p)
            k = 1.18
            scale = min(self.card_src.width / (self.card_w * k), self.card_src.height / (self.card_h * k))
            ww, wh = self.card_w * k * scale / cz, self.card_h * k * scale / cz
            fx, fy = self.focus
            cx, cy = fx * self.card_src.width, fy * self.card_src.height
            if self.motion == "pan_left":
                cx += (0.5 - p) * (self.card_src.width - ww) * 0.8
            elif self.motion == "pan_right":
                cx -= (0.5 - p) * (self.card_src.width - ww) * 0.8
            x0 = min(max(0, cx - ww / 2), self.card_src.width - ww)
            y0 = min(max(0, cy - wh / 2), self.card_src.height - wh)
            card = self.card_src.resize((self.card_w, self.card_h), Image.BILINEAR, box=(x0, y0, x0 + ww, y0 + wh))
            cyc = int(self.d.get("card_y", 700) + 30 * (1 - ease(min(1, (t - self.start) / 0.5))))
            x = (self.W - self.card_w) // 2
            frame = frame.convert("RGBA")
            frame.alpha_composite(self.card_shadow, (x - 60, cyc - self.card_h // 2 - 60))
            frame.paste(card, (x, cyc - self.card_h // 2), self.card_mask)
            frame = frame.convert("RGB")
        elif self.darken > 0:
            frame = frame.point(lambda v, d=self.darken: int(v * (1 - d)))
        return frame


# ----------------------------------------------------------------------------- text
def tokenize_highlight(words: list[str], hl: list[str]) -> list[bool]:
    hl_n = [norm(h) for h in hl]
    out = []
    for w in words:
        n = norm(w)
        out.append(any(n.startswith(h) and len(h) >= 3 or n == h for h in hl_n if h))
    return out


def norm(s: str) -> str:
    s = s.lower().replace("‘", "'").replace("’", "'").replace("ʻ", "'").replace("`", "'")
    return re.sub(r"[^\w']", "", s)


def gradient_overlay(W: int, H: int) -> Image.Image:
    a = np.zeros((H, W), dtype=np.float32)
    y = np.arange(H, dtype=np.float32)[:, None]
    a += np.clip((520 - y) / 520, 0, 1) ** 1.6 * 120
    a += np.clip((y - (H - 760)) / 760, 0, 1) ** 1.4 * 150
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    im.putalpha(Image.fromarray(a.astype(np.uint8)))
    return im


def draw_glass_headline(frame: Image.Image, text: str, hl: list[str], cy: int, alpha: float, dy: float) -> None:
    W = frame.width
    maxw = 2 * (W - SAFE_RIGHT - 5 - CX) - 96  # panel stays inside the right safe margin
    f = F("InterDisplay-Black.otf", 88)
    for size in (78, 70, 64, 58):  # prefer a single line before wrapping
        if f.getlength(text) <= maxw:
            break
        if F("InterDisplay-Black.otf", size).getlength(text) <= maxw:
            f = F("InterDisplay-Black.otf", size)
            break
    words = text.split()
    lines, cur = [], []
    for w in words:
        test = " ".join(cur + [w])
        if f.getlength(test) <= maxw or not cur:
            cur.append(w)
        else:
            lines.append(cur)
            cur = [w]
    lines.append(cur)
    lh = int(f.size * 1.14)
    tw = max(f.getlength(" ".join(l)) for l in lines)
    pw, ph = int(tw + 96), int(len(lines) * lh + 56)
    cx = CX
    x0, y0 = int(cx - pw / 2), int(cy - ph / 2 + dy)
    y0 = max(SAFE_TOP + 10, y0)
    region = frame.crop((x0, y0, x0 + pw, y0 + ph)).filter(ImageFilter.GaussianBlur(22))
    region = Image.blend(region, Image.new("RGB", region.size, (255, 255, 255)), 0.16)
    mask = Image.new("L", (pw, ph), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, pw - 1, ph - 1), 34, fill=int(255 * alpha))
    frame.paste(region, (x0, y0), mask)
    layer = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.rounded_rectangle((0, 0, pw - 1, ph - 1), 34, outline=(255, 255, 255, int(110 * alpha)), width=3)
    flags_all = tokenize_highlight(words, hl)
    i = 0
    for li, l in enumerate(lines):
        lw = f.getlength(" ".join(l))
        x = (pw - lw) / 2
        y = 28 + li * lh
        for w in l:
            col = YELLOW if flags_all[i] else (255, 255, 255)
            d.text((x + 2, y + 4), w, font=f, fill=(0, 0, 0, int(90 * alpha)))
            d.text((x, y), w, font=f, fill=col + (int(255 * alpha),))
            x += f.getlength(w + " ")
            i += 1
    frame.paste(layer, (x0, y0), layer)


def layout_chunk(words: list[str], f: ImageFont.FreeTypeFont, maxw: int) -> list[list[int]]:
    lines, cur = [], []
    for i, w in enumerate(words):
        test = " ".join([words[j] for j in cur] + [w])
        if f.getlength(test) <= maxw or not cur:
            cur.append(i)
        else:
            lines.append(cur)
            cur = [i]
    if cur:
        lines.append(cur)
    return lines


def chunk_words(items: list[dict], max_chars: int = 40) -> list[list[dict]]:
    """Group timed words into caption chunks (<= 2 lines): break at clause punctuation, at
    scene boundaries / pauses, then split long clauses into balanced parts."""
    clauses, cur = [], []
    for i, it in enumerate(items):
        cur.append(it)
        w = it["w"]
        nxt = items[i + 1] if i + 1 < len(items) else None
        brk = (w[-1:] in ".?!,:;…—" or w.endswith("...") or it.get("brk")
               or (nxt is not None and nxt["t0"] - it["t1"] > 0.25))
        if brk:
            clauses.append(cur)
            cur = []
    if cur:
        clauses.append(cur)
    clen = lambda c: sum(len(x["w"]) + 1 for x in c)
    # merge very short clauses into the following one (same scene, fits)
    merged = []
    for c in clauses:
        if merged and clen(merged[-1]) < 12 and not merged[-1][-1].get("brk") \
                and clen(merged[-1]) + clen(c) <= max_chars:
            merged[-1] = merged[-1] + c
        else:
            merged.append(c)
    out = []
    for c in merged:
        L = clen(c)
        k = max(1, math.ceil(L / max_chars))
        if k == 1:
            out.append(c)
            continue
        target, part, acc = L / k, [], 0
        for x in c:
            part.append(x)
            acc += len(x["w"]) + 1
            if acc >= target and len(part) > 1:
                out.append(part)
                part, acc = [], 0
        if part:
            if len(part) == 1 and out:
                out[-1].append(part[0])
            else:
                out.append(part)
    return out


def scene_caption_words(sc: dict) -> list[dict]:
    text = sc.get("caption", "")
    if not text:
        return []
    ws = text.split()
    s, e = float(sc["start"]) + 0.12, float(sc["end"]) - 0.12
    total = sum(len(w) + 2 for w in ws)
    out, t = [], s
    for w in ws:
        dur = (e - s) * (len(w) + 2) / total
        out.append({"w": w, "t0": t, "t1": t + dur})
        t += dur
    out[-1]["brk"] = True
    return out


class Captions:
    def __init__(self, spec: dict, base: str, hl: list[str]):
        if spec.get("words"):
            items = json.load(open(os.path.join(base, spec["words"]), encoding="utf-8"))
        else:
            items = []
            for sc in spec["scenes"]:
                items += scene_caption_words(sc)
        hidden = [(float(s["start"]), float(s["end"])) for s in spec["scenes"] if s.get("captions") is False]
        self.chunks = []
        for ch in chunk_words(items):
            t0, t1 = ch[0]["t0"], ch[-1]["t1"]
            if any(a <= (t0 + t1) / 2 < b for a, b in hidden):
                continue
            self.chunks.append(ch)
        # each chunk stays until the next one starts (max +0.6 s)
        for i, ch in enumerate(self.chunks):
            nxt = self.chunks[i + 1][0]["t0"] if i + 1 < len(self.chunks) else ch[-1]["t1"] + 0.6
            ch[-1]["hold"] = min(nxt, ch[-1]["t1"] + (0.1 if ch[-1].get("brk") else 0.6))
        self.hl = hl

    def draw(self, frame: Image.Image, t: float, y: int) -> None:
        ch = next((c for c in self.chunks if c[0]["t0"] - 0.05 <= t < c[-1]["hold"]), None)
        if not ch:
            return
        W = frame.width
        base_size = 66
        f = F("Inter-ExtraBold.otf", base_size)
        words = [c["w"] for c in ch]
        flags = tokenize_highlight(words, self.hl)
        maxw = W - 2 * 80 - SAFE_RIGHT + 40
        lines = layout_chunk(words, f, maxw)[:2]
        lh = 84
        layer = Image.new("RGBA", (W, lh * 2 + 60), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        cx = CX
        for li, idxs in enumerate(lines):
            lw = f.getlength(" ".join(words[i] for i in idxs))
            x = cx - lw / 2
            yy = 30 + li * lh + (lh // 2 if len(lines) == 1 else 0)
            for i in idxs:
                w = words[i]
                ww = f.getlength(w)
                k = (t - ch[i]["t0"]) / 0.14
                if k < 0:
                    x += f.getlength(w + " ")
                    continue
                s = 0.78 + 0.22 * ease_back(k)
                a = int(255 * ease(k * 1.4))
                fs = max(10, int(base_size * s))
                fw = F("Inter-ExtraBold.otf", fs)
                col = YELLOW if flags[i] else (255, 255, 255)
                cxw, cyw = x + ww / 2, yy + lh / 2 - 8
                d.text((cxw, cyw), w, font=fw, fill=col + (a,), anchor="mm",
                       stroke_width=7, stroke_fill=(10, 10, 14, int(a * 0.85)))
                x += f.getlength(w + " ")
        sh = layer.filter(ImageFilter.GaussianBlur(10))
        sh_a = sh.split()[3].point(lambda v: int(v * 0.5))
        top = y - layer.height // 2
        frame.paste((0, 0, 0), (0, top), sh_a)
        frame.paste(layer, (0, top), layer)


# ----------------------------------------------------------------------------- audio
def _env(n: int, a: int, r: int) -> np.ndarray:
    e = np.ones(n, dtype=np.float32)
    if a:
        e[:a] = np.linspace(0, 1, a)
    if r:
        e[-r:] *= np.linspace(1, 0, r)
    return e


def sfx_whoosh(dur: float = 0.5, seed: int = 0) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(SR * dur)
    noise = rng.standard_normal(n).astype(np.float32)
    out = np.zeros(n, dtype=np.float32)
    y = 0.0
    cut = 0.02 + 0.25 * np.sin(np.linspace(0, math.pi, n)) ** 2
    for i in range(n):  # one-pole low-pass with swept coefficient
        y += cut[i] * (noise[i] - y)
        out[i] = y
    env = np.sin(np.linspace(0, math.pi, n)) ** 2
    out *= env
    pan = np.linspace(-0.6, 0.6, n)
    st = np.stack([out * (1 - pan) / 2, out * (1 + pan) / 2], axis=1)
    return st / (np.abs(st).max() + 1e-9)


def sfx_pop() -> np.ndarray:
    n = int(SR * 0.09)
    t = np.arange(n) / SR
    f = 1100 - 500 * t / t[-1]
    ph = 2 * math.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t * 55)
    s[: int(SR * 0.002)] *= np.linspace(0, 1, int(SR * 0.002))
    st = np.stack([s, s], axis=1).astype(np.float32)
    return st / np.abs(st).max()


def sfx_hit() -> np.ndarray:
    n = int(SR * 0.9)
    t = np.arange(n) / SR
    s = np.sin(2 * math.pi * (52 + 30 * np.exp(-t * 18)) * t) * np.exp(-t * 4.5)
    rng = np.random.default_rng(3)
    s += rng.standard_normal(n) * np.exp(-t * 40) * 0.15
    st = np.stack([s, s], axis=1).astype(np.float32)
    return st / np.abs(st).max()


def music_pad(dur: float, bpm: float = 84) -> np.ndarray:
    """Soft warm pad + gentle pluck arpeggio, synthesised (royalty-free by construction)."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    out = np.zeros((n, 2), dtype=np.float32)
    # D major-ish progression: Dmaj9 - Bm7 - Gmaj7 - A6
    chords = [[50, 57, 62, 66, 69, 76], [47, 54, 62, 66, 69, 74], [43, 55, 59, 62, 66, 71], [45, 57, 61, 64, 66, 69]]
    bar = 4 * 60 / bpm
    seg = bar * 2
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    for ci in range(int(math.ceil(dur / seg)) + 1):
        notes = chords[ci % 4]
        s0 = int(ci * seg * SR)
        L = int((seg + 1.2) * SR)
        if s0 >= n:
            break
        L = min(L, n - s0)
        tt = np.arange(L) / SR
        env = np.minimum(1, tt / 0.9) * np.minimum(1, np.maximum(0, (seg + 1.2 - tt) / 1.2))
        for k, m in enumerate(notes):
            fr = hz(m)
            v = (np.sin(2 * math.pi * fr * tt) + 0.35 * np.sin(2 * math.pi * fr * 2.003 * tt)
                 + 0.12 * np.sin(2 * math.pi * fr * 3.01 * tt))
            v *= env * (0.9 if k == 0 else 0.42) * (1 + 0.15 * np.sin(2 * math.pi * 0.23 * tt + k))
            pan = (k / (len(notes) - 1) - 0.5) * 0.8
            out[s0:s0 + L, 0] += v * (1 - pan) / 2
            out[s0:s0 + L, 1] += v * (1 + pan) / 2
        # pluck arpeggio on 8th notes
        step = 60 / bpm / 2
        arp = [notes[2], notes[3], notes[4], notes[5], notes[4], notes[3]]
        for j in range(int(seg / step)):
            p0 = s0 + int(j * step * SR)
            pl = min(int(0.6 * SR), n - p0)
            if pl <= 0:
                break
            tp = np.arange(pl) / SR
            fr = hz(arp[j % len(arp)] + 12)
            v = np.sin(2 * math.pi * fr * tp) * np.exp(-tp * 7) * 0.16
            out[p0:p0 + pl, 0] += v * (0.6 if j % 2 else 0.4)
            out[p0:p0 + pl, 1] += v * (0.4 if j % 2 else 0.6)
    # soft low-pass (moving average) for warmth
    k = 9
    ker = np.ones(k, dtype=np.float32) / k
    for c in range(2):
        out[:, c] = np.convolve(out[:, c], ker, mode="same")
    fade = _env(n, int(SR * 1.2), int(SR * 1.5))
    out *= fade[:, None]
    return out / (np.abs(out).max() + 1e-9)


def write_wav(path: str, x: np.ndarray) -> None:
    x = np.clip(x, -1, 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())


def read_wav(path: str) -> np.ndarray:
    tmp = tempfile.mktemp(suffix=".wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-ac", "2", "-ar", str(SR), "-sample_fmt", "s16", tmp],
                   check=True)
    with wave.open(tmp) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float32) / 32768
    os.unlink(tmp)
    return a.reshape(-1, 2)


def lufs(path: str) -> float:
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af", "ebur128", "-f", "null", "-"],
                       capture_output=True, text=True)
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr)
    return float(m[-1]) if m else -70.0


def gain_to(x: np.ndarray, target: float, tmpdir: str) -> np.ndarray:
    p = os.path.join(tmpdir, "measure.wav")
    write_wav(p, x * 0.5)
    cur = lufs(p) + 6.02
    return x * 10 ** ((target - cur) / 20)


def build_audio(spec: dict, base: str, dur: float, tmpdir: str) -> str:
    n = int(SR * dur)
    mix = np.zeros((n, 2), dtype=np.float32)
    voice = None
    if spec.get("voice"):
        voice = read_wav(os.path.join(base, spec["voice"]))[:n]
        vpath = os.path.join(tmpdir, "voice_norm.wav")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(base, spec["voice"]), "-af",
                        "loudnorm=I=-14:TP=-1.5:LRA=11", "-ac", "2", "-ar", str(SR), vpath], check=True)
        voice = read_wav(vpath)[:n]
        mix[: len(voice)] += voice
    m = spec.get("music")
    if m:
        mus = music_pad(dur, m.get("bpm", 84))
        target = (-14 - m.get("under_voice_db", 18)) if voice is not None else m.get("solo_lufs", -16)
        mix += gain_to(mus, target, tmpdir)
    # SFX cues
    cues = [(0.0, "hit")]
    for i, sc in enumerate(spec["scenes"]):
        if i > 0:
            cues.append((float(sc["start"]) - 0.22, "whoosh"))
        for o in sc.get("overlays", []):
            if o.get("sfx"):
                cues.append((float(sc["start"]) + float(o.get("start", 0)), o["sfx"]))
        for c in sc.get("sfx", []):
            cues.append((float(sc["start"]) + float(c["t"]), c["type"]))
    lib = {"whoosh": [sfx_whoosh(0.45, s) for s in range(4)], "pop": [sfx_pop()], "hit": [sfx_hit()]}
    lvl = {"whoosh": 0.16, "pop": 0.12, "hit": 0.30}
    if voice is None:
        lvl = {k: v * 1.6 for k, v in lvl.items()}
    for j, (t, kind) in enumerate(cues):
        s = lib[kind][j % len(lib[kind])] * lvl[kind]
        i0 = max(0, int(t * SR))
        i1 = min(n, i0 + len(s))
        mix[i0:i1] += s[: i1 - i0]
    raw = os.path.join(tmpdir, "mix_raw.wav")
    peak = np.abs(mix).max()
    write_wav(raw, mix / max(1.0, peak))
    out = os.path.join(tmpdir, "mix.wav")
    if voice is None:
        af = "loudnorm=I=-14:TP=-1.5:LRA=11"
    else:
        af = "alimiter=limit=0.84:level=false"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", af, "-ar", str(SR), out], check=True)
    return out


# ----------------------------------------------------------------------------- render
class Renderer:
    def __init__(self, spec_path: str):
        self.base = os.path.dirname(os.path.abspath(spec_path))
        self.spec = json.load(open(spec_path, encoding="utf-8"))
        s = self.spec
        self.W, self.H, self.fps = s.get("width", 1080), s.get("height", 1920), s.get("fps", 30)
        self.scenes = [Scene(d, self.base, self.W, self.H) for d in s["scenes"]]
        self.dur = self.scenes[-1].end
        self.grad = gradient_overlay(self.W, self.H)
        self.captions = Captions(s, self.base, s.get("highlight", []))
        self.caption_y = s.get("caption_y", 1110)

    def scene_at(self, t: float) -> tuple[int, Scene]:
        for i, sc in enumerate(self.scenes):
            if sc.start <= t < sc.end:
                return i, sc
        return len(self.scenes) - 1, self.scenes[-1]

    def frame(self, t: float) -> Image.Image:
        i, sc = self.scene_at(t)
        img = sc.background(t)
        # transition: blur + zoom around cuts
        tin, tout = t - sc.start, sc.end - t
        amt = 0.0
        if i > 0 and tin < TRANS:
            amt = 1 - tin / TRANS
        if i < len(self.scenes) - 1 and tout < TRANS:
            amt = max(amt, 1 - tout / TRANS)
        img = img.convert("RGBA")
        if sc.d.get("gradient", True):
            img.alpha_composite(self.grad)
        # headline
        h = sc.d.get("headline")
        if h:
            k = (t - sc.start - float(h.get("delay", 0.05))) / 0.32
            if k > 0:
                a = ease(k) * min(1.0, max(0.0, (sc.end - t) / 0.12))
                rgb = img.convert("RGB")
                draw_glass_headline(rgb, h["text"], h.get("highlight", []), h.get("y", 330), a, 40 * (1 - ease(k)))
                img = rgb.convert("RGBA")
        # overlays
        for o, im in sc.overlays:
            st = sc.start + float(o.get("start", 0))
            en = sc.start + float(o["end"]) if o.get("end") is not None else sc.end
            if not (st <= t < en):
                continue
            k = (t - st) / 0.35
            anim = o.get("anim", "pop")
            s0 = float(o.get("scale", 1.0))
            s1 = float(o.get("scale_to") or s0)
            sc_ = s0 + (s1 - s0) * ease((t - st) / max(0.01, en - st))
            dy = 0.0
            a = 1.0
            if anim == "pop":
                sc_ *= 0.86 + 0.14 * ease_back(k)
                a = ease(k * 1.6)
            elif anim == "slide_up":
                dy = 120 * (1 - ease(k))
                a = ease(k * 1.4)
            elif anim == "fade":
                a = ease(k)
            if o.get("fade_out", True) and en - t < 0.12 and en < sc.end - 0.01:
                a *= max(0, (en - t) / 0.12)
            ow, oh = max(1, int(im.width * sc_)), max(1, int(im.height * sc_))
            layer = im.resize((ow, oh), Image.BILINEAR) if (ow, oh) != im.size else im
            if a < 1:
                al = layer.split()[3].point(lambda v, a=a: int(v * a))
                layer = layer.copy()
                layer.putalpha(al)
            x = int(o.get("x", CX) - ow / 2)
            y = int(o.get("y", 700) + dy - (oh / 2 if o.get("anchor", "center") == "center" else 0))
            img.alpha_composite(layer, (max(-ow + 1, min(self.W - 1, x)), max(-oh + 1, min(self.H - 1, y))))
        rgb = img.convert("RGB")
        if sc.d.get("captions", True):
            self.captions.draw(rgb, t, sc.d.get("caption_y", self.caption_y))
        if amt > 0:
            z = 1 + 0.10 * amt
            w2, h2 = self.W / z, self.H / z
            rgb = rgb.resize((self.W, self.H), Image.BILINEAR,
                             box=((self.W - w2) / 2, (self.H - h2) / 2, (self.W + w2) / 2, (self.H + h2) / 2))
            rgb = rgb.filter(ImageFilter.GaussianBlur(14 * amt))
        return rgb

    def render(self, out: str) -> None:
        tmpdir = tempfile.mkdtemp(prefix="render_")
        audio = build_audio(self.spec, self.base, self.dur, tmpdir)
        nfr = int(round(self.dur * self.fps))
        cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{self.W}x{self.H}",
               "-r", str(self.fps), "-i", "-", "-i", audio, "-map", "0:v", "-map", "1:a",
               "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
               "-profile:v", "high", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
               "-movflags", "+faststart", "-shortest", out]
        p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        for f in range(nfr):
            t = f / self.fps
            p.stdin.write(self.frame(t).tobytes())
            if f % 150 == 0:
                print(f"frame {f}/{nfr}", flush=True)
        p.stdin.close()
        if p.wait() != 0:
            sys.exit("ffmpeg failed")
        print("wrote", out)


def main() -> None:
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    r = Renderer(sys.argv[1])
    if "--frames" in sys.argv:
        ts = [float(x) for x in sys.argv[sys.argv.index("--frames") + 1].split(",")]
        os.makedirs(sys.argv[2], exist_ok=True)
        for t in ts:
            p = os.path.join(sys.argv[2], f"still_{t:06.2f}.png")
            r.frame(t).save(p)
            print(p)
        return
    r.render(sys.argv[2])


if __name__ == "__main__":
    main()
