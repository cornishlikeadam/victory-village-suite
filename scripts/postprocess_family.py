#!/usr/bin/env python3
"""Sharpen every PNG render of a unit into a clean 4:4:4 JFIF .jpg (no EXIF/ICC markers) and copy the whole
render pack into the unit's iCloud Blender_Output folder.  Usage: python3 postprocess_family.py 1237"""
import os, shutil, sys
from PIL import Image, ImageFilter
unit = sys.argv[1]
floor = {"1": "Sand 1st floor", "2": "Sand 2nd floor", "3": "Sand 3rd floor"}[unit[1]]
repo = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public/renders/sand-" + unit)
icloud = f"/Users/kjcornish/Library/Mobile Documents/com~apple~CloudDocs/Victory village/Victory village sand /{floor}/Sand {unit}/Blender_Output"
os.makedirs(icloud, exist_ok=True)
for name in sorted(os.listdir(repo)):
    path = os.path.join(repo, name)
    if name.endswith(".png") and name != "polycam-blueprint.png":
        img = Image.open(path).convert("RGB").filter(ImageFilter.UnsharpMask(radius=1.1, percent=60, threshold=2))
        jpg = path[:-4] + ".jpg"
        img.save(jpg, "JPEG", quality=96, subsampling=0, optimize=True)
        shutil.copy2(jpg, icloud)
    if not name.endswith(".jpg"):
        shutil.copy2(path, icloud)
print("POSTPROCESSED", unit, len(os.listdir(repo)), "files ->", icloud)
