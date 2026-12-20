"""Vygeneruje ikony PWA do icons/. Spuštění: python tools/make_icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "icons"
OUT.mkdir(exist_ok=True)

def icon(size, maskable=False):
    img = Image.new("RGB", (size, size), "#0b5c7e")
    d = ImageDraw.Draw(img)
    pad = int(size * (0.18 if maskable else 0.06))
    r = int(size * 0.18)
    d.rounded_rectangle([pad, pad, size - pad, size - pad], radius=r, fill="#0aa6dc", outline="#ffd21f", width=max(2, size // 40))
    font = ImageFont.truetype("arialbd.ttf", int((size - 2 * pad) * 0.42))
    text = "1+2"
    box = d.textbbox((0, 0), text, font=font)
    w, h = box[2] - box[0], box[3] - box[1]
    d.text(((size - w) / 2 - box[0], (size - h) / 2 - box[1]), text, font=font, fill="white")
    return img

icon(192).save(OUT / "icon-192.png", optimize=True)
icon(512).save(OUT / "icon-512.png", optimize=True)
icon(512, maskable=True).save(OUT / "icon-maskable-512.png", optimize=True)
print("ok")
