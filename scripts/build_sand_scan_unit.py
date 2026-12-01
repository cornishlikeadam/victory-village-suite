"""
Sand scanned-unit builder (12/1 walk: singles 1214, 1215, 1223, 1235).

Each unit is a measured SPEC read off its own Polycam scan (11_30_2026 OBJ, sliced at 1.5 m for wall lines and
rendered top-down with its photo texture; see scan_specs/<unit>.py). Materials, furniture pieces, lighting and
render settings come from the verified 1125 builder so every unit matches the same standard; the HQ Cycles pass
(render_kit/upgrade_render_quality.py) then runs on the saved UltraRealistic .blend exactly as for Floors 1-2.

Spec coordinates are metres in the scan's top view: x to the right, y DOWN the page (as the plan image reads).
They are flipped to Blender's y-up when building.

  UNIT=1214 Blender -b -P build_sand_scan_unit.py          (QUICK=1: small overhead check only)
"""
import importlib.util
import math
import os
import shutil
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
UNIT = os.environ["UNIT"]
QUICK = os.environ.get("QUICK") == "1"
FLOOR = {"1": "Sand 1st floor", "2": "Sand 2nd floor", "3": "Sand 3rd floor"}[UNIT[1]]

# Reuse the verified 1125 builder's helpers, materials and furniture (paths pointed at this unit).
source = open(os.path.join(HERE, "build_sand_1125_blender.py"), encoding="utf-8").read()
source = source.replace("Sand 1st floor/Sand 1125", f"{FLOOR}/Sand {UNIT}").replace("1125", UNIT)
source = source.replace('BRAIN_OUT = "', 'BRAIN_OUT = "/tmp/vv-brain-')
base = {"__name__": "vv_base", "__file__": os.path.join(HERE, "build_sand_1125_blender.py")}
exec(compile(source, "build_sand_1125_blender.py", "exec"), base)
g = base
INCH = g["INCH"]

spec_path = os.path.join(HERE, "scan_specs", f"{UNIT}.py")
loader = importlib.util.spec_from_file_location("unit_spec", spec_path)
S = importlib.util.module_from_spec(loader)
loader.loader.exec_module(S)
H = S.H                      # page height in metres; Blender y = H - page y


def Y(y):
    return H - y


def box(name, x0, y0, x1, y1, z0, z1, mat, col, bevel=0.0, parent=None):
    """Axis box from page coordinates."""
    return g["add_box"](name, min(x0, x1), max(x0, x1), Y(max(y0, y1)), Y(min(y0, y1)), z0, z1, mat, col,
                        parent=parent, bevel=bevel)


FACING = {"up": 0, "down": 180, "left": 90, "right": -90}   # front of the piece points this way on the page
DIRS = {"up": (0, 1), "down": (0, -1), "left": (-1, 0), "right": (1, 0)}


def build_shell(mats, col):
    xs = [w[0] for w in S.WALLS] + [w[2] for w in S.WALLS]
    ys = [w[1] for w in S.WALLS] + [w[3] for w in S.WALLS]
    cx, cy = 0.5 * (min(xs) + max(xs)), 0.5 * (min(ys) + max(ys))
    span = max(max(xs) - min(xs), max(ys) - min(ys)) + 8
    box("Studio_Backdrop_Plane", cx - span / 2, cy - span / 2, cx + span / 2, cy + span / 2, -0.04, -0.002,
        mats["studio_backdrop"], col)
    for i, (x0, y0, x1, y1, kind) in enumerate(S.FLOORS):
        name = f"Floor_Bath_{i}" if kind == "bath" else f"Floor_Wood_{i}"
        box(name, x0, y0, x1, y1, -0.08 if kind == "wood" else -0.075, 0.0 if kind == "wood" else 0.002,
            mats["floor_bath_wood" if kind == "bath" else "floor_wood"], col)
    for i, (x0, y0, x1, y1) in enumerate(S.WALLS):
        g["add_wall_segment"](f"Wall_{i:02d}", min(x0, x1), max(x0, x1), Y(max(y0, y1)), Y(min(y0, y1)), mats, col)
    for i, (x0, y0, x1, y1) in enumerate(S.WINDOWS):
        g["add_window_unit"](f"Window_{i}", min(x0, x1), max(x0, x1), Y(max(y0, y1)), Y(min(y0, y1)), mats, col)
    for i, (name, hx, hy, along, width, swing) in enumerate(S.DOORS):
        dx, dy = DIRS[along]
        g["add_door_assembly"](f"Door_{name}", hx, Y(hy), dx, dy, width, swing, mats, col)


def build_kitchen(mats, col):
    for k in (S.KITCHEN if isinstance(S.KITCHEN, list) else [S.KITCHEN]):
        build_run(k, mats, col)


def build_run(k, mats, col):
    """One run: items laid out from `start` along `dir`, backs against the wall line `wall`."""
    ctr_h, ctr_d = 34.5 * INCH, 26.5 * INCH
    side = k["side"]                       # which wall the run is on: left / right / up / down
    pos = k["start"]
    for kind, length in k["items"]:
        a0, a1 = pos, pos + k["dir"] * length
        pos = a1
        lo, hi = min(a0, a1), max(a0, a1)
        if side in ("left", "right"):
            w = k["wall"]
            d0, d1 = (w, w - ctr_d) if side == "right" else (w, w + ctr_d)
            rect = lambda d_from, d_to, a_from=lo, a_to=hi: (min(d_from, d_to), a_from, max(d_from, d_to), a_to)
        else:
            w = k["wall"]
            d0, d1 = (w, w - ctr_d) if side == "down" else (w, w + ctr_d)
            rect = lambda d_from, d_to, a_from=lo, a_to=hi: (a_from, min(d_from, d_to), a_to, max(d_from, d_to))
        sgn = 1 if d1 > d0 else -1
        if kind == "fridge":
            r = rect(d0, d0 + sgn * 29 * INCH)
            box("Kitchen_Fridge_Body", *r, 0.0, min(66 * INCH, g["WALL_H_CUTAWAY"] - 0.05), mats["appliance_white"], col, bevel=0.012)
        elif kind == "stove":
            r = rect(d0, d1)
            box("Kitchen_Stove_Body", *r, 0.0, ctr_h + 0.01, mats["appliance_white"], col, bevel=0.008)
            box("Kitchen_Stove_Back", *rect(d0, d0 + sgn * 0.10), ctr_h + 0.01, ctr_h + 0.24, mats["appliance_white"], col, bevel=0.006)
            box("Kitchen_OverRange_Microwave", *rect(d0, d0 + sgn * 16 * INCH), ctr_h + 0.50,
                min(g["WALL_H_CUTAWAY"] - 0.04, ctr_h + 0.92), mats["appliance_white"], col, bevel=0.008)
            for fa in (0.25, 0.75):
                for fd in (0.40, 0.75):
                    a = lo + fa * (hi - lo)
                    dd = d0 + sgn * fd * ctr_d
                    px, py = (dd, a) if side in ("left", "right") else (a, dd)
                    g["add_cylinder"](f"Stove_Burner_{fa}_{fd}", px, Y(py), ctr_h + 0.01, 0.085, 0.012, 24, mats["stove_dark"], col)
        else:
            box(f"Kitchen_Counter_Base_{a0:.2f}", *rect(d0, d1 - sgn * 0.03), 0.0, ctr_h - 0.04, mats["furn_white"], col, bevel=0.006)
            box(f"Kitchen_Counter_Granite_{a0:.2f}", *rect(d0, d1 + sgn * 0.02), ctr_h - 0.04, ctr_h, mats["granite"], col, bevel=0.008)
            if kind == "sink":
                m0, m1 = lo + 0.5 * (hi - lo) - 0.38, lo + 0.5 * (hi - lo) + 0.38
                r = rect(d0 + sgn * 0.10, d1 - sgn * 0.10, m0, m1)
                box("Kitchen_Sink_Rim", *r, ctr_h, ctr_h + 0.016, mats["stainless"], col, bevel=0.006)
                mid = 0.5 * (m0 + m1)
                box("Kitchen_Sink_BasinA", *rect(d0 + sgn * 0.14, d1 - sgn * 0.14, m0 + 0.04, mid - 0.015), ctr_h + 0.015, ctr_h + 0.019, mats["basin_shadow"], col)
                box("Kitchen_Sink_BasinB", *rect(d0 + sgn * 0.14, d1 - sgn * 0.14, mid + 0.015, m1 - 0.04), ctr_h + 0.015, ctr_h + 0.019, mats["basin_shadow"], col)
                fx, fy = (d0 + sgn * 0.06, mid) if side in ("left", "right") else (mid, d0 + sgn * 0.06)
                g["add_cylinder"]("Kitchen_Sink_Faucet", fx, Y(fy), ctr_h + 0.015, 0.018, 0.24, 14, mats["stainless"], col)
            if kind == "dishwasher":
                box("Kitchen_Dishwasher_Front", *rect(d1 - sgn * 0.02, d1 + sgn * 0.01, lo + 0.02, hi - 0.02), 0.02, ctr_h - 0.05, mats["appliance_white"], col, bevel=0.004)


def build_bath(mats, col):
    b = S.BATH
    van_h = 34 * INCH
    x0, y0, x1, y1 = b["shower"]
    box("Bath_Shower_Floor", x0, y0, x1, y1, 0.0, 0.06, mats["shower_acrylic"], col)
    for name, r in b.get("shower_walls", []):
        box(f"Bath_Shower_{name}", *r, 0.06, g["WALL_H_CUTAWAY"] - 0.05, mats["shower_acrylic"], col)
    if b.get("curb"):
        box("Bath_Shower_Curb", *b["curb"], 0.0, 0.10 if b.get("roll_in") else 0.18, mats["porcelain"], col, bevel=0.008)
    cxs, cys = 0.5 * (x0 + x1), 0.5 * (y0 + y1)
    box("Bath_Shower_Drain", cxs - 0.05, cys - 0.05, cxs + 0.05, cys + 0.05, 0.06, 0.066, mats["metal_frame"], col)
    tx, ty, face = b["toilet"]
    dx, dy = DIRS[face]
    dy = -dy                                   # page direction
    # tank against the wall behind, bowl toward `face`
    box("Bath_Toilet_Tank", tx - (0.23 if dx == 0 else 0.105), ty - (0.105 if dx == 0 else 0.23),
        tx + (0.23 if dx == 0 else 0.105), ty + (0.105 if dx == 0 else 0.23), 0.0, 0.72, mats["porcelain"], col, bevel=0.012)
    bx, by = tx + dx * 0.32, ty + dy * 0.32
    g["add_cylinder"]("Bath_Toilet_SeatRim", bx, Y(by), 0.36, 0.195, 0.045, 28, mats["porcelain"], col)
    g["add_cylinder"]("Bath_Toilet_BowlInner", bx, Y(by), 0.37, 0.135, 0.040, 24, mats["basin_shadow"], col)
    vx0, vy0, vx1, vy1, wall = b["vanity"]
    box("Bath_Vanity_Base", vx0, vy0, vx1, vy1, 0.0, van_h - 0.04, mats["furn_white"], col, bevel=0.006)
    box("Bath_Vanity_MarbleTop", vx0, vy0, vx1, vy1, van_h - 0.04, van_h, mats["marble_vanity"], col, bevel=0.008)
    mirror = {"left": (vx0, vy0, vx0 + 0.02, vy1), "right": (vx1 - 0.02, vy0, vx1, vy1),
              "up": (vx0, vy0, vx1, vy0 + 0.02), "down": (vx0, vy1 - 0.02, vx1, vy1)}[wall]
    box("Bath_Mirror", *mirror, van_h + 0.14, g["WALL_H_CUTAWAY"] - 0.05, mats["mirror_glass"], col)
    cx, cy = 0.5 * (vx0 + vx1), 0.5 * (vy0 + vy1)
    g["add_cylinder"]("Bath_Sink_Rim", cx, Y(cy), van_h, 0.20, 0.022, 28, mats["porcelain"], col)
    g["add_cylinder"]("Bath_Sink_Bowl", cx, Y(cy), van_h + 0.014, 0.165, 0.010, 28, mats["basin_shadow"], col)
    g["add_cylinder"]("Bath_Sink_Drain", cx, Y(cy), van_h + 0.018, 0.026, 0.008, 16, mats["stainless"], col)
    for i, (x0, y0, x1, y1) in enumerate(b.get("grab_bars", [])):
        box(f"Bath_GrabBar_{i}", x0, y0, x1, y1, 0.86, 0.90, mats["stainless"], col, bevel=0.01)


def build_fixtures(mats, col):
    for i, (x0, y0, x1, y1) in enumerate(S.CLOSETS):
        box(f"Closet_Shelf_{i}", x0, y0, x1, y1, 1.48, 1.52, mats["wire_shelf"], col)
        box(f"Closet_Rod_{i}", x0, y0, x1, y1, 1.42, 1.44, mats["metal_frame"], col)
    build_kitchen(mats, col)
    build_bath(mats, col)


def build_furniture(mats, col):
    makers = {"bed": "build_bed_asset", "desk": "build_desk_asset", "chair": "build_chair_asset",
              "sofa": "build_sofa_asset", "coffee": "build_coffee_table_asset", "media": "build_media_stand_asset",
              "table": "build_bistro_table_asset"}
    count = {}
    for kind, x, y, face in S.FURNITURE:
        count[kind] = count.get(kind, 0) + 1
        obj = g[makers[kind]](f"{kind.title()}_{count[kind]}", mats, col)
        for fr, off in [(1, 8), (2, 0)]:
            g["set_pose_keyframe"](obj, fr, x, Y(y), FACING[face] + (off if kind == "chair" else 0))


def setup_cameras(col):
    """Same engine, colour management and studio lighting as 1125; cameras placed from this unit's extents."""
    xs = [w[0] for w in S.WALLS] + [w[2] for w in S.WALLS]
    ys = [Y(w[1]) for w in S.WALLS] + [Y(w[3]) for w in S.WALLS]
    g["UNIT_CX"], g["UNIT_CY"] = 0.5 * (min(xs) + max(xs)), 0.5 * (min(ys) + max(ys))
    cams = g["setup_cameras_and_lighting"](col)
    width, depth = max(xs) - min(xs), max(ys) - min(ys)
    for name in [n for n in list(cams) if n not in ("overhead_3d", "ortho")]:
        bpy.data.objects.remove(cams.pop(name), do_unlink=True)
    cx, cy = g["UNIT_CX"], g["UNIT_CY"]
    over = cams["overhead_3d"]
    over.location = (cx, cy, 2.05 * max(width, depth * 0.84) + 1.0)
    cams["ortho"].data.ortho_scale = 1.12 * max(width, depth)
    aspect = width / depth
    add_cam = lambda name, loc, target, lens: _cam(col, name, loc, target, lens)
    cams["dollhouse"] = add_cam("Cam_Dollhouse_3D", (min(xs) - 4.0, min(ys) - 4.6, 8.4), (cx, cy, 0.5), 34.0)
    for name, (px, py, pz), (tx, ty, tz), lens in S.EYE:
        cams[name] = add_cam(name, (px, Y(py), pz), (tx, Y(ty), tz), lens)
    for rname, x0, y0, x1, y1 in S.ROOMS:
        rx, ry = 0.5 * (x0 + x1), Y(0.5 * (y0 + y1))
        c = _cam(col, f"Cam_Top_{rname}", (rx, ry, 19.0), (rx, ry, 0.0), ortho=1.12 * max(abs(x1 - x0), abs(y1 - y0)))
        c["room_aspect"] = abs(x1 - x0) / abs(y1 - y0)
        cams[f"Cam_Top_{rname}"] = c
    return cams, aspect


def _cam(col, name, loc, target, lens=35.0, ortho=None):
    cd = bpy.data.cameras.new(name + "_Data")
    cd.type = "ORTHO" if ortho else "PERSP"
    if ortho:
        cd.ortho_scale = ortho
    else:
        cd.lens = lens
    cd.clip_start, cd.clip_end = 0.05, 120.0
    obj = bpy.data.objects.new(name, cd)
    obj.location = loc
    col.objects.link(obj)
    g["aim_camera_at"](obj, target)
    return obj


def main():
    g["clear_scene"]()
    scene = bpy.context.scene
    scene.frame_start, scene.frame_end = 1, 2
    mats = g["create_materials"]()
    cols = [g["get_or_create_collection"](n) for n in
            ("01_Architecture_Shell", "02_Fixtures", "03_Movable_Furniture", "04_Cameras_Lights")]
    build_shell(mats, cols[0])
    build_fixtures(mats, cols[1])
    build_furniture(mats, cols[2])
    cams, aspect = setup_cameras(cols[3])
    repo, icloud = g["REPO_RENDERS"], g["ICLOUD_OUT"]
    oh_w = 2800 if aspect >= 0.84 else int(3360 * aspect)
    oh_h = int(oh_w / aspect) if aspect >= 0.84 else 3360
    if QUICK:
        os.makedirs("/tmp/vv-quick", exist_ok=True)
        scene.eevee.taa_render_samples = 16
        g["render_png"](cams["overhead_3d"], 2, oh_w * 3 // 10, oh_h * 3 // 10, f"/tmp/vv-quick/{UNIT}_scan")
        return
    jobs = [(UNIT, cams["overhead_3d"], 2, oh_w, oh_h),
            (f"Sand_{UNIT}_Ortho_2D", cams["ortho"], 2, 2000, int(2000 / max(aspect, 0.5))),
            (f"Sand_{UNIT}_TopDown_Before", cams["overhead_3d"], 1, oh_w * 5 // 7, oh_h * 5 // 7),
            (f"Sand_{UNIT}_Dollhouse_3D", cams["dollhouse"], 2, 2200, 1650)]
    jobs += [(f"Sand_{UNIT}_{n[4:]}", cams[n], 2, 1600, 1200) for n, *_ in S.EYE]
    for rname, *_ in S.ROOMS:
        c = cams[f"Cam_Top_{rname}"]
        asp = c["room_aspect"]
        rx, ry = (1600, max(400, int(1600 / asp))) if asp >= 1 else (max(400, int(1600 * asp)), 1600)
        jobs.append((f"Sand_{UNIT}_Top_{rname}", c, 2, rx, ry))
    for name, cam, frame, rx, ry in jobs:
        g["render_png"](cam, frame, rx, ry, os.path.join(repo, name))
    shutil.copy2(os.path.join(repo, f"{UNIT}.png"), os.path.join(repo, f"Sand_{UNIT}_UltraRealistic_Overhead_3D.png"))
    scene.camera = cams["overhead_3d"]
    scene.frame_set(2)
    scene.render.resolution_x, scene.render.resolution_y = oh_w, oh_h
    for fname, mode in [(f"Sand_{UNIT}_Master.blend", "SOLID"), (f"Sand_{UNIT}_Colored_Textured.blend", "MATERIAL"),
                        (f"Sand_{UNIT}_UltraRealistic_RichColor.blend", "MATERIAL")]:
        g["set_viewport_shading_mode"](mode)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(icloud, fname))
    bpy.ops.export_scene.gltf(filepath=os.path.join(icloud, f"Sand_{UNIT}_Clean.glb"), export_format="GLB", export_apply=True)
    bpy.ops.wm.obj_export(filepath=os.path.join(icloud, f"Sand_{UNIT}_Clean.obj"), export_materials=True)
    g["write_clean_2d_dxf"](os.path.join(icloud, f"Sand_{UNIT}_2D_Blueprint.dxf"))
    shutil.copy2(os.path.join(icloud, f"Sand_{UNIT}_Clean.glb"), repo)
    shutil.copy2(os.path.join(HERE, "scan_specs", f"{UNIT}.py"), os.path.join(icloud, f"Sand_{UNIT}_scan_spec.py"))
    print(f"SAND_{UNIT}_SCAN_UNIT_COMPLETE")


main()
