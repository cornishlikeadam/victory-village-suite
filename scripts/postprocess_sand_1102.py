#!/usr/bin/env python3
import os
import shutil
from PIL import Image, ImageDraw, ImageFont, ImageFilter

REPO_RENDERS = "/Users/kjcornish/.gemini/antigravity/scratch/victory-village-suite/public/renders/sand-1102"
ICLOUD_ROOT = "/Users/kjcornish/Library/Mobile Documents/com~apple~CloudDocs/Victory village/Victory village sand /Sand 1st floor/Sand 1102"
ICLOUD_OUT = os.path.join(ICLOUD_ROOT, "Blender_Output")
SCRATCH_OUT = "/Users/kjcornish/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/c9329b27-ccec-41cd-8782-c326d024db8d/scratch/1102_renders"

render_bases = [
    "1102",
    "Sand_1102_UltraRealistic_Overhead_3D",
    "Sand_1102_Ortho_2D",
    "Sand_1102_TopDown_Before",
    "Sand_1102_Dollhouse_3D",
    "Sand_1102_Closeup_Bath_Kitchen_Entry",
    "Sand_1102_Eye_Entry_1102",
    "Sand_1102_Eye_Kitchen_Stove_Microwave",
    "Sand_1102_Eye_Living",
    "Sand_1102_Eye_Bedroom",
    "Sand_1102_Eye_Bath",
]

for base in render_bases:
    png_p = os.path.join(REPO_RENDERS, base + ".png")
    jpg_p = os.path.join(REPO_RENDERS, base + ".jpg")
    if os.path.exists(png_p):
        img = Image.open(png_p).convert("RGB")
        sharp = img.filter(ImageFilter.UnsharpMask(radius=1.1, percent=60, threshold=2))
        sharp.save(png_p, format="PNG", optimize=True)
        sharp.save(jpg_p, format="JPEG", quality=96, subsampling=0, optimize=True)
        for dst_dir in (ICLOUD_OUT, SCRATCH_OUT):
            shutil.copy2(png_p, os.path.join(dst_dir, base + ".png"))
            shutil.copy2(jpg_p, os.path.join(dst_dir, base + ".jpg"))

for fname in ("1102.png", "1102.jpg", "Sand_1102_UltraRealistic_Overhead_3D.jpg"):
    shutil.copy2(os.path.join(REPO_RENDERS, fname), os.path.join(ICLOUD_ROOT, fname))

W, H = 2400, 1600
sheet = Image.new("RGB", (W, H), (22, 24, 30))
draw = ImageDraw.Draw(sheet)

try:
    font_title = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 34)
    font_sub = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 22)
    font_lbl = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 24)
except Exception:
    font_title = font_sub = font_lbl = ImageFont.load_default()

draw.text((40, 22), "SAND 1102 — 4-PANEL SPATIAL DISTILLATION & 3D VERIFICATION SHEET", fill=(248, 250, 252), font=font_title)
draw.text((40, 64), "Unique 1st-Floor 1BR Corner Unit (11'8\" Ceiling) • Twin XL Bed • 2-Seat Loveseat • 26\" Bistro • South Kitchen Row • 60\"x32\" Bathtub", fill=(245, 158, 11), font=font_sub)

panels = [
    ("1. Polycam 2D X-Ray Scan (11_22_2026)", os.path.join(REPO_RENDERS, "polycam-blueprint.png"), (40, 115, 1180, 835), True),
    ("2. Frame 1 — Before (As-Scanned Furniture Positions)", os.path.join(REPO_RENDERS, "Sand_1102_TopDown_Before.jpg"), (1220, 115, 2360, 835), False),
    ("3. Frame 2 — Ultra-HD Overhead 3D Clean Standard (1102.jpg)", os.path.join(REPO_RENDERS, "1102.jpg"), (40, 865, 1180, 1575), False),
    ("4. Blender 5.3.0 EEVEE Next 3D Dollhouse Cutaway", os.path.join(REPO_RENDERS, "Sand_1102_Dollhouse_3D.jpg"), (1220, 865, 2360, 1575), False),
]

for title, path, (x0, y0, x1, y1), white_bg in panels:
    draw.rectangle([x0, y0, x1, y1], fill=(32, 36, 46), outline=(72, 82, 100), width=2)
    draw.rectangle([x0, y0, x1, y0 + 42], fill=(24, 28, 36))
    draw.text((x0 + 16, y0 + 8), title, fill=(248, 250, 252), font=font_lbl)
    if os.path.exists(path):
        im = Image.open(path)
        if im.mode == "RGBA":
            bg = Image.new("RGB", im.size, (255, 255, 255) if white_bg else (232, 230, 226))
            bg.paste(im, mask=im.split()[3])
            im = bg
        else:
            im = im.convert("RGB")
        box_w = (x1 - x0) - 24
        box_h = (y1 - y0 - 42) - 20
        scale = min(box_w / im.width, box_h / im.height)
        nw, nh = int(im.width * scale), int(im.height * scale)
        im_r = im.resize((nw, nh), Image.Resampling.LANCZOS)
        px = x0 + 12 + (box_w - nw) // 2
        py = y0 + 42 + 10 + (box_h - nh) // 2
        if white_bg:
            draw.rectangle([px - 6, py - 6, px + nw + 6, py + nh + 6], fill=(255, 255, 255))
        sheet.paste(im_r, (px, py))

comp_png = os.path.join(REPO_RENDERS, "Sand_1102_Comparison_Sheet.png")
comp_jpg = os.path.join(REPO_RENDERS, "Sand_1102_Comparison_Sheet.jpg")
sheet.save(comp_png, format="PNG", optimize=True)
sheet.save(comp_jpg, format="JPEG", quality=95, subsampling=0, optimize=True)
for dst_dir in (ICLOUD_OUT, SCRATCH_OUT):
    shutil.copy2(comp_png, os.path.join(dst_dir, "Sand_1102_Comparison_Sheet.png"))
    shutil.copy2(comp_jpg, os.path.join(dst_dir, "Sand_1102_Comparison_Sheet.jpg"))

print("POSTPASS_AND_COMPARISON_SHEET_V2_COMPLETE")
