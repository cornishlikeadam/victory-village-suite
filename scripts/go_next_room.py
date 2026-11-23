#!/usr/bin/env python3
"""Victory Village 'GO' Automation CLI.

Usage:
  python3 scripts/go_next_room.py --detect
  python3 scripts/go_next_room.py --clean "<ICLOUD_ROOM_FOLDER>"
  python3 scripts/go_next_room.py --propagate-clones sand 1101 --include-mirrors
  python3 scripts/go_next_room.py --status
"""

import argparse
import datetime
import json
import os
import re
import subprocess
import sys
import urllib.request
from collections import Counter
from PIL import Image, ImageOps

ICLOUD_BASE = "/Users/kjcornish/Library/Mobile Documents/com~apple~CloudDocs/Victory village"
API_STATE_URL = "https://victory-village-suite.vercel.app/api/state"
RAW_IMAGE_EXTS = {".heic", ".jpg", ".jpeg", ".png", ".webp"}
RAW_SCAN_EXTS = {".mp4", ".zip", ".glb", ".obj", ".dxf"}


def fetch_state():
    req = urllib.request.Request(API_STATE_URL, headers={"Cache-Control": "no-cache"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    if not payload.get("exists") or not payload.get("data"):
        raise RuntimeError("Cloud state is empty or unavailable.")
    data = payload["data"]
    if data.get("version") != 4:
        raise RuntimeError(f"Expected version 4 cloud state, got {data.get('version')}")
    return data


def post_state(data):
    data["updatedAt"] = datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z")
    body = json.dumps(data).encode("utf-8")
    req = urllib.request.Request(
        API_STATE_URL,
        data=body,
        method="POST",
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        res = json.loads(resp.read().decode("utf-8"))
    if not res.get("ok"):
        raise RuntimeError(f"Failed to POST state: {res}")
    return res


def parse_room_folder_name(folder_name):
    m = re.match(r"^(Sand|Sail|Surf)\s+(\d{3,4})$", folder_name.strip(), re.IGNORECASE)
    if not m:
        return None
    return m.group(1).lower(), m.group(2)


def detect_pending_rooms():
    if not os.path.isdir(ICLOUD_BASE):
        print(f"ERROR: iCloud base folder not found: {ICLOUD_BASE}", file=sys.stderr)
        sys.exit(1)

    pending = []
    completed = []
    for root, dirs, files in os.walk(ICLOUD_BASE):
        # Do not recurse into generated output folders
        dirs[:] = [d for d in dirs if d not in ("Blender_Output", "Cleaned_Source_Images", "Process_Slide_Deck")]
        parsed = parse_room_folder_name(os.path.basename(root))
        if not parsed:
            continue
        bldg, room_num = parsed

        # Count raw files inside root and its raw subfolders
        raw_images = 0
        raw_scans = 0
        has_polycam_png = False
        subfolders = []
        for sub_root, sub_dirs, sub_files in os.walk(root):
            rel_sub = os.path.relpath(sub_root, root)
            if any(p in rel_sub for p in ("Blender_Output", "Cleaned_Source_Images", "Process_Slide_Deck")):
                continue
            if rel_sub != ".":
                subfolders.append(rel_sub)
            for fname in sub_files:
                if fname.startswith("."):
                    continue
                ext = os.path.splitext(fname)[1].lower()
                if ext in RAW_IMAGE_EXTS:
                    raw_images += 1
                    if rel_sub == "." and ext == ".png" and not fname.startswith((room_num, f"{bldg.title()}_")):
                        has_polycam_png = True
                elif ext in RAW_SCAN_EXTS:
                    raw_scans += 1

        if raw_images == 0 and raw_scans == 0:
            continue

        blender_out_jpg = os.path.join(root, "Blender_Output", f"{room_num}.jpg")
        root_jpg = os.path.join(root, f"{room_num}.jpg")
        is_rendered = os.path.exists(blender_out_jpg) or os.path.exists(root_jpg)
        entry = {
            "building": bldg,
            "roomNumber": room_num,
            "path": root,
            "rawImages": raw_images,
            "rawScans": raw_scans,
            "hasPolycamPng": has_polycam_png,
            "subfolders": sorted(subfolders),
            "hasCleanedImages": os.path.isdir(os.path.join(root, "Cleaned_Source_Images")),
            "isRendered": is_rendered,
        }
        if is_rendered:
            completed.append(entry)
        else:
            pending.append(entry)

    print(f"=== VICTORY VILLAGE 'GO' DETECTOR ===")
    print(f"Completed rooms in iCloud: {len(completed)} ({', '.join(f'{c['building'].title()} {c['roomNumber']}' for c in completed)})")
    print(f"Pending rooms ready to process: {len(pending)}")
    for p in pending:
        print(json.dumps(p, indent=2))
    return pending


def clean_room_images(room_folder):
    if not os.path.isdir(room_folder):
        raise FileNotFoundError(f"Room folder not found: {room_folder}")

    out_base = os.path.join(room_folder, "Cleaned_Source_Images")
    os.makedirs(out_base, exist_ok=True)
    converted = 0
    skipped = 0

    for sub_root, sub_dirs, sub_files in os.walk(room_folder):
        sub_dirs[:] = [
            d for d in sub_dirs
            if d not in ("Blender_Output", "Cleaned_Source_Images", "Process_Slide_Deck") and not d.startswith(".")
        ]
        rel_sub = os.path.relpath(sub_root, room_folder)
        clean_sub = "Root" if rel_sub == "." else rel_sub.strip()
        dst_dir = os.path.join(out_base, clean_sub)

        for fname in sorted(sub_files):
            if fname.startswith("."):
                continue
            ext = os.path.splitext(fname)[1].lower()
            if ext not in RAW_IMAGE_EXTS:
                continue
            src_path = os.path.join(sub_root, fname)
            os.makedirs(dst_dir, exist_ok=True)
            stem = os.path.splitext(fname)[0]
            dst_path = os.path.join(dst_dir, f"{stem}.jpg")

            if os.path.exists(dst_path) and os.path.getmtime(dst_path) >= os.path.getmtime(src_path):
                skipped += 1
                continue

            if ext == ".heic":
                tmp_jpg = dst_path + ".tmp.jpg"
                subprocess.run(
                    ["sips", "-s", "format", "jpeg", "-s", "formatOptions", "92", src_path, "--out", tmp_jpg],
                    check=True,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                with Image.open(tmp_jpg) as im:
                    im = ImageOps.exif_transpose(im).convert("RGB")
                    im.thumbnail((1800, 1800), Image.Resampling.LANCZOS)
                    im.save(dst_path, format="JPEG", quality=92, subsampling=0, optimize=True)
                os.remove(tmp_jpg)
            else:
                with Image.open(src_path) as im:
                    im = ImageOps.exif_transpose(im).convert("RGB")
                    im.thumbnail((1800, 1800), Image.Resampling.LANCZOS)
                    im.save(dst_path, format="JPEG", quality=92, subsampling=0, optimize=True)
            converted += 1

    print(f"CLEANED_SOURCE_IMAGES_OK: converted={converted}, already_clean={skipped}, dir={out_base}")
    return out_base


def propagate_clones(building, room_number, include_mirrors=True, dry_run=False):
    bldg = building.lower()
    data = fetch_state()
    rooms = data["rooms"]
    source = next((r for r in rooms if r["building"] == bldg and r["roomNumber"] == str(room_number)), None)
    if not source:
        raise ValueError(f"Room {bldg} {room_number} not found in live state.")

    src_arch = source["archetype"]
    src_mir = source["isMirroredHorizontally"]
    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat().replace("+00:00", "Z")

    updated_std = []
    updated_mir = []
    noted_occupied = []

    for r in rooms:
        if r["building"] != bldg or r["roomNumber"] == source["roomNumber"]:
            continue
        if r["archetype"] != src_arch:
            continue
        if r.get("isFirstFloorUnique") and not source.get("isFirstFloorUnique"):
            continue
        is_same_orient = (r["isMirroredHorizontally"] == src_mir)
        if not is_same_orient and not include_mirrors:
            continue

        # Never overwrite an already fully rendered room
        if r["status"] == "rendered_uploaded":
            continue

        tag = (
            f"Auto-cloned from verified {bldg.title()} {source['roomNumber']} ({src_arch}, Exact Match)"
            if is_same_orient
            else f"Auto-cloned from verified {bldg.title()} {source['roomNumber']} ({src_arch}, Flip-X Mirror)"
        )

        # Copy verified spatial specs from master room
        r["subRooms"] = json.loads(json.dumps(source["subRooms"]))
        r["hasCouch"] = source["hasCouch"]
        r["bathType"] = source["bathType"]
        r["ceilingHeightFt"] = source["ceilingHeightFt"]
        r["ceilingHeightIn"] = source["ceilingHeightIn"]
        r["wallThicknessIn"] = source["wallThicknessIn"]
        r["updatedAt"] = now_iso

        if r["status"] == "occupied_skip":
            existing_note = r.get("occupantNote", "")
            if tag not in existing_note:
                r["occupantNote"] = f"{existing_note} | {tag}".strip(" |")
            noted_occupied.append(r["roomNumber"])
        else:
            r["status"] = "cloned_archetype"
            r["occupantNote"] = tag
            if is_same_orient:
                updated_std.append(r["roomNumber"])
            else:
                updated_mir.append(r["roomNumber"])

    print(f"SOURCE: {bldg.title()} {source['roomNumber']} ({src_arch}, mir={src_mir})")
    print(f"  Exact-Match Clones Updated ({len(updated_std)}): {', '.join(updated_std) or 'None'}")
    print(f"  Flip-X Mirror Clones Updated ({len(updated_mir)}): {', '.join(updated_mir) or 'None'}")
    print(f"  Occupied-Skip Rooms Linked ({len(noted_occupied)}): {', '.join(noted_occupied) or 'None'}")

    if not dry_run and (updated_std or updated_mir or noted_occupied):
        res = post_state(data)
        print(f"POSTED_TO_VERCEL_OK: savedAt={res.get('savedAt')}")
    elif dry_run:
        print("DRY_RUN: no changes posted.")


def print_status():
    data = fetch_state()
    rooms = data["rooms"]
    counts = Counter(r["status"] for r in rooms)
    print(f"=== VICTORY VILLAGE LIVE CLOUD STATUS ({len(rooms)} units) ===")
    for k in ("rendered_uploaded", "cloned_archetype", "measured", "occupied_skip", "unvisited"):
        print(f"  {k:>18}: {counts.get(k, 0)}")
    covered = counts.get("rendered_uploaded", 0) + counts.get("cloned_archetype", 0)
    print(f"  {'TOTAL COVERED':>18}: {covered} / {len(rooms)}")


def main():
    parser = argparse.ArgumentParser(description="Victory Village 'GO' Room Automation Helper")
    parser.add_argument("--detect", action="store_true", help="Detect newly uploaded iCloud room folders not yet rendered")
    parser.add_argument("--clean", type=str, help="Safely convert & clean all raw photos in a room folder into Cleaned_Source_Images/")
    parser.add_argument("--propagate-clones", nargs=2, metavar=("BUILDING", "ROOM"), help="Clone a verified room's dimensions/specs onto all matching rooms in Vercel Blob")
    parser.add_argument("--include-mirrors", action="store_true", help="Also populate Flip-X mirrored rooms of the same archetype")
    parser.add_argument("--dry-run", action="store_true", help="Preview clone propagation without posting")
    parser.add_argument("--status", action="store_true", help="Print live cloud completion status")
    args = parser.parse_args()

    if args.detect:
        detect_pending_rooms()
    if args.clean:
        clean_room_images(args.clean)
    if args.propagate_clones:
        propagate_clones(args.propagate_clones[0], args.propagate_clones[1], include_mirrors=args.include_mirrors, dry_run=args.dry_run)
    if args.status:
        print_status()


if __name__ == "__main__":
    main()
