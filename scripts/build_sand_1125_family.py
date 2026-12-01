"""
Sand 1125-family builder: every 2-bed / 1-bath unit the 11/30 + 12/1 walks matched to Sand 1125.

Runs the verified 1125 builder (build_sand_1125_blender.py) for another unit, optionally mirrored left-right,
with its own furniture arrangement, and writes that unit's renders / .blend / .glb / .obj / .dxf.

  UNIT=1237 FLIP=1 ARRANGE=standard  Blender -b -P build_sand_1125_family.py
  QUICK=1 ...   renders only a small overhead check to /tmp/vv-quick/<unit>.png and stops

Walk results (12/1):
  1202  straight (bathroom LEFT of the entry)  - architecture right; furniture arranged more creatively
  1216  straight (bathroom LEFT of the entry, furniture right, kitchen on the front wall)
  1207  mirrored (bathroom RIGHT of the entry)
  1217  mirrored, set up just like 1237
  1237  mirrored (kitchen front-left, couch in front, everything on the right)
"""
import math
import os
import sys

import bpy
from mathutils import Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
UNIT = os.environ["UNIT"]
FLIP = os.environ.get("FLIP") == "1"
ARRANGE = os.environ.get("ARRANGE", "standard")
QUICK = os.environ.get("QUICK") == "1"
FLOOR = {"1": "Sand 1st floor", "2": "Sand 2nd floor", "3": "Sand 3rd floor"}[UNIT[1]]

source = open(os.path.join(HERE, "build_sand_1125_blender.py"), encoding="utf-8").read()
source = source.replace("Sand 1st floor/Sand 1125", f"{FLOOR}/Sand {UNIT}")
source = source.replace("1125", UNIT)
source = source.replace('BRAIN_OUT = "', 'BRAIN_OUT = "/tmp/vv-brain-')  # the 1125 agent's scratch folder is not ours
ns = {"__name__": "vv_family", "__file__": os.path.join(HERE, "build_sand_1125_blender.py")}
exec(compile(source, "build_sand_1125_blender.py", "exec"), ns)


# ---------------------------------------------------------------------------
# Furniture arrangements (same verified pieces, different placement)
# ---------------------------------------------------------------------------
def creative_furniture(mats, col):
    """Bedrooms: B gets the bed centred on the window wall with walk space both sides; A turns the bed against the
    north wall and puts the desk under the window. Living: the sofa floats as a room divider facing a media wall on
    the south side, so the entry walkway stays open; the bistro table turns to seat two along the bath wall."""
    g = ns
    pose = g["set_pose_keyframe"]
    xe, xs = g["X_EAST_IN"], g["X_SPINE_E"]
    yb0, yb1, ya0, ya1 = g["YB_0"], g["YB_1"], g["YA_0"], g["YA_1"]
    bed_b, dsk_b, chr_b = (g["build_bed_asset"]("Bed_Room_B", mats, col), g["build_desk_asset"]("Desk_Room_B", mats, col),
                           g["build_chair_asset"]("Chair_Room_B", mats, col))
    bed_a, dsk_a, chr_a = (g["build_bed_asset"]("Bed_Room_A", mats, col), g["build_desk_asset"]("Desk_Room_A", mats, col),
                           g["build_chair_asset"]("Chair_Room_A", mats, col))
    for fr, off in [(1, 8), (2, 0)]:
        pose(bed_b, fr, xe - 1.04, 0.5 * (yb0 + yb1) + 0.15, 90)
        pose(dsk_b, fr, xs + 1.10, yb0 + 0.34, 180)
        pose(chr_b, fr, xs + 1.10, yb0 + 0.80, 180 - off)
        pose(bed_a, fr, xe - 1.55, ya1 - 1.04, 180)
        pose(dsk_a, fr, xe - 0.34, ya0 + 0.95, 90)
        pose(chr_a, fr, xe - 0.80, ya0 + 0.95, 90 + off)

    sofa = g["build_sofa_asset"]("Sofa_Living", mats, col)
    coffee = g["build_coffee_table_asset"]("CoffeeTable_Living", mats, col)
    media = g["build_media_stand_asset"]("MediaStand_Living", mats, col)
    bistro = g["build_bistro_table_asset"]("DiningTable_Bistro", mats, col)
    dc1, dc2 = g["build_chair_asset"]("DiningChair_1", mats, col), g["build_chair_asset"]("DiningChair_2", mats, col)
    ysi = g["Y_SOUTH_IN"]
    for fr, off in [(1, 8), (2, 0)]:
        pose(sofa, fr, 2.55, 2.30, 180)
        pose(coffee, fr, 2.55, 1.35, 0)
        pose(media, fr, 2.70, ysi + 0.25, 0)
        pose(bistro, fr, 1.35, 5.10, 90)
        pose(dc1, fr, 1.35, 4.52, off)
        pose(dc2, fr, 1.35, 5.62, 180 - off)


if ARRANGE == "creative":
    ns["build_movable_furniture"] = creative_furniture


# ---------------------------------------------------------------------------
# Mirroring: geometry and lights flip left-right inside the same footprint; cameras are re-placed so every
# render shows the mirrored room (not an unchanged picture from a mirrored camera).
# ---------------------------------------------------------------------------
original_cameras = ns["setup_cameras_and_lighting"]


def mirrored_cameras(col):
    cams = original_cameras(col)
    if not FLIP:
        return cams
    bpy.context.view_layer.update()  # camera matrices are stale until the scene is evaluated
    width = ns["X_EAST_OUTER"] + ns["X_WEST_OUTER"]
    mirror = Matrix.Translation((width, 0, 0)) @ Matrix.Diagonal((-1, 1, 1, 1))
    local = Matrix.Diagonal((-1, 1, 1, 1))
    pivot = bpy.data.objects.new("Mirror_Pivot", None)
    pivot.matrix_world = mirror
    bpy.context.scene.collection.objects.link(pivot)
    for obj in list(bpy.context.scene.objects):
        if obj is pivot or obj.parent is not None:
            continue
        if obj.type == "CAMERA":
            obj.matrix_world = mirror @ obj.matrix_world @ local
            obj.data.shift_x = -obj.data.shift_x
        else:
            obj.parent = pivot
            obj.matrix_parent_inverse = Matrix.Identity(4)
    return cams


ns["setup_cameras_and_lighting"] = mirrored_cameras

if QUICK:
    original_render = ns["render_png"]

    def quick_render(cam, frame, rx, ry, base):
        os.makedirs("/tmp/vv-quick", exist_ok=True)
        scene = bpy.context.scene
        scene.eevee.taa_render_samples = 16
        original_render(cam, frame, rx * 3 // 10, ry * 3 // 10, f"/tmp/vv-quick/{UNIT}_{ARRANGE}")
        print("QUICK_DONE")
        sys.stdout.flush()
        os._exit(0)

    ns["render_png"] = quick_render

ns["main"]()
print(f"SAND_{UNIT}_FAMILY_COMPLETE flip={FLIP} arrange={ARRANGE}")
