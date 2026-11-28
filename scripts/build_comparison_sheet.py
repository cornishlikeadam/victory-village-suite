#!/usr/bin/env python3
"""Build the 4-panel comparison sheet for a Sand/Sail/Surf unit.

Panels: 1. Polycam scan  2. Frame 1 (as scanned)  3. Ultra-HD overhead 3D  4. 3D dollhouse cutaway.

Fix (2026-11-27): Polycam blueprint PNGs are mostly transparent and their transparent pixels
carry the colour (40,20,255). The old one-off snippet did Image.open(p).convert("RGB"), which
dropped the alpha and filled panel 1 with solid blue. Here every image is flattened onto white
using its own alpha channel first.

Usage:
  python3 scripts/build_comparison_sheet.py 1211 "2BR SIDE-WALL KITCHEN" --scan-date 11_25_2026 [--copy-to DIR ...]
"""
import argparse
import os
import shutil

from PIL import Image, ImageDraw, ImageFilter, ImageFont

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 1800, 2200
GUTTER, BAR = 30, 44
BG = (242, 238, 234)
BAR_BG = (28, 28, 34)
BAR_FG = (232, 190, 120)


def flatten(path):
    im = Image.open(path)
    if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
        im = im.convert("RGBA")
        white = Image.new("RGBA", im.size, (255, 255, 255, 255))
        white.alpha_composite(im)
        return white.convert("RGB")
    return im.convert("RGB")


def font(size):
    for f in ("/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/System/Library/Fonts/Helvetica.ttc"):
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def first(d, *names):
    for n in names:
        p = os.path.join(d, n)
        if os.path.exists(p):
            return p
    raise FileNotFoundError(f"none of {names} in {d}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("unit")
    ap.add_argument("label", help='layout label, e.g. "2BR SIDE-WALL KITCHEN"')
    ap.add_argument("--building", default="sand")
    ap.add_argument("--scan-date", default="")
    ap.add_argument("--copy-to", nargs="*", default=[])
    a = ap.parse_args()

    u, B = a.unit, a.building.capitalize()
    d = os.path.join(REPO, "public", "renders", f"{a.building}-{u}")
    panels = [
        (f"1. Polycam Scan{f' ({a.scan_date})' if a.scan_date else ''}", first(d, "polycam-blueprint.png")),
        ("2. Frame 1 (As-Scanned)", first(d, f"{B}_{u}_TopDown_Before.png", f"{B}_{u}_TopDown_Before.jpg")),
        (f"3. Ultra-HD Overhead 3D ({u}.jpg)", first(d, f"{B}_{u}_UltraRealistic_Overhead_3D.png", f"{u}.png")),
        ("4. 3D Dollhouse Cutaway", first(d, f"{B}_{u}_Dollhouse_3D.png", f"{B}_{u}_Dollhouse_3D.jpg")),
    ]

    sheet = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(sheet)
    f = font(20)
    cw = (W - 3 * GUTTER) // 2
    ch = (H - 3 * GUTTER) // 2
    for i, (title, path) in enumerate(panels):
        x = GUTTER + (i % 2) * (cw + GUTTER)
        y = GUTTER + (i // 2) * (ch + GUTTER)
        draw.rectangle([x, y, x + cw, y + BAR], fill=BAR_BG)
        draw.text((x + 12, y + 11), f"{B.upper()} {u} ({a.label})  |  {title}", fill=BAR_FG, font=f)
        im = flatten(path)
        im.thumbnail((cw - 20, ch - BAR - 20), Image.LANCZOS)
        sheet.paste(im, (x + (cw - im.width) // 2, y + BAR + 10 + (ch - BAR - 20 - im.height) // 2))

    sheet = sheet.filter(ImageFilter.UnsharpMask(radius=1.1, percent=60, threshold=2))
    outs = [os.path.join(d, f"{B}_{u}_Comparison_Sheet.png"), os.path.join(d, f"{B}_{u}_Comparison_Sheet.jpg")]
    sheet.save(outs[0], optimize=True)
    sheet.save(outs[1], quality=96, subsampling=0, optimize=True)
    for dest in a.copy_to:
        os.makedirs(dest, exist_ok=True)
        for o in outs:
            shutil.copy2(o, os.path.join(dest, os.path.basename(o)))
    print("wrote", *outs, *a.copy_to, sep="\n  ")


if __name__ == "__main__":
    main()
