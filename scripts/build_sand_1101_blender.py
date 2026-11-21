#!/usr/bin/env python3
"""Sand 1101 Complete 2D/3D Floor Plan Builder for Blender 5.3.0.

Cross-checked against:
  - Polycam 2D X-Ray Blueprint (11_21_2026.png)
  - Polycam 3D Walkthrough Video (11_21_2026.mp4) & ARKit Keyframes (11_21_2026.zip)
  - 37 Room Photos (Room C, Room D, Room e, Room f, Bathroom A, Bathroom B, Common space)
  - 122 Tape-Measure Photos (Measurements/IMG_5405-5527)
  - SCADhome Visual Standard (shadowless direct-overhead orthographic + 3D dollhouse,
    clutter-stripped, bare navy mattresses, white cabinetry/desks, coral chairs, charcoal sofa).
"""

import math
import os
import shutil
import bpy
import bmesh
from mathutils import Vector

# ---------------------------------------------------------------------------
# Unit helpers & Output Paths
# ---------------------------------------------------------------------------
INCH = 0.0254
FT = 0.3048

REPO_RENDERS = "/Users/kjcornish/.gemini/antigravity/scratch/victory-village-suite/public/renders/sand-1101"
ICLOUD_ROOT = "/Users/kjcornish/Library/Mobile Documents/com~apple~CloudDocs/Victory village/Victory village sand /Sand 1st floor/Sand 1101"
ICLOUD_OUT = os.path.join(ICLOUD_ROOT, "Blender_Output")
BRAIN_OUT = "/Users/kjcornish/.gemini/antigravity/brain/2642401d-7d36-495e-b502-087f2618ab2e"

for d in (REPO_RENDERS, ICLOUD_OUT, BRAIN_OUT):
    os.makedirs(d, exist_ok=True)

# ---------------------------------------------------------------------------
# Key Architectural Constants (Verified Metric from Tape Photos + Polycam)
# ---------------------------------------------------------------------------
WALL_EXT_T = 0.150          # Exterior wall thickness (~6 in)
WALL_INT_T = 5.0 * INCH     # 0.127 m (5 in interior partition wall)
WALL_H_CUTAWAY = 1.65       # Cutaway height for clean top-down & dollhouse visibility
DOOR_H = 80.0 * INCH        # 2.032 m standard door height
DOOR_STD_W = 34.0 * INCH    # 0.864 m interior bedroom/bath door
DOOR_ENTRY_W = 36.0 * INCH  # 0.914 m main apartment entry door

BED_ROOM_W = 147.0 * INCH   # 3.734 m (12' 3") E-W interior bedroom span
BED_ROOM_L = 116.0 * INCH   # 2.946 m (9' 8") N-S interior bedroom length
RIGHT_WING_W = 149.0 * INCH # 3.785 m (12' 5") E-W interior Common/Kitchen/Bath span

X_WEST_OUTER = 0.0
X_WEST_IN = WALL_EXT_T                                  # 0.150
X_SPINE_W = X_WEST_IN + BED_ROOM_W                      # 3.884
X_SPINE_E = X_SPINE_W + WALL_INT_T                      # 4.011
X_EAST_IN = X_SPINE_E + RIGHT_WING_W                    # 7.796
X_EAST_OUTER = X_EAST_IN + WALL_EXT_T                   # 7.946
X_HALL_END = X_EAST_OUTER + 2.15                        # 10.096 (Entry vestibule East extension)

# Stacked Left Wing Y Coordinates (South -> North: C, D, E, F)
Y_SOUTH_OUTER = 0.0
Y_SOUTH_IN = WALL_EXT_T                                 # 0.150

YC_0 = Y_SOUTH_IN                                       # 0.150
YC_1 = YC_0 + BED_ROOM_L                                # 3.096
YD_0 = YC_1 + WALL_INT_T                                # 3.223
YD_1 = YD_0 + BED_ROOM_L                                # 6.169
YE_0 = YD_1 + WALL_INT_T                                # 6.296
YE_1 = YE_0 + BED_ROOM_L                                # 9.242
YF_0 = YE_1 + WALL_INT_T                                # 9.369
YF_1 = YF_0 + BED_ROOM_L                                # 12.315
Y_NORTH_OUTER = YF_1 + WALL_EXT_T                       # 12.465

# Right Wing Y Bands
Y_KITCHEN_DIV = 4.700
Y_BATH_SOUTH = 8.550
Y_BATH_WET_DIV = 10.420
Y_ENTRY_S = 8.550
Y_ENTRY_N = 10.420

X_BATH_A_W = 4.920
X_BATH_DIV = 5.950


# ---------------------------------------------------------------------------
# Scene Reset & Material Library (Rich Contrast under Standard Tone Mapping)
# ---------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)


def get_or_create_collection(name, parent=None):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def make_mat(name, rgba, roughness=0.78, metallic=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (rgba[0], rgba[1], rgba[2], 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.2
    return mat


def make_wood_lvp_mat(name="Mat_GrayOak_LVP"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")

    tex_coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (3.5, 18.0, 1.0)

    brick = nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.inputs["Scale"].default_value = 3.5
    brick.inputs["Mortar Size"].default_value = 0.015
    brick.inputs["Mortar Smooth"].default_value = 0.1
    brick.inputs["Color1"].default_value = (0.28, 0.24, 0.20, 1.0)
    brick.inputs["Color2"].default_value = (0.22, 0.185, 0.155, 1.0)
    brick.inputs["Mortar"].default_value = (0.14, 0.12, 0.10, 1.0)

    links.new(tex_coord.outputs["Object"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], brick.inputs["Vector"])
    links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.65
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.15
    return mat


def make_granite_mat(name="Mat_SaltPepper_Granite"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")
    tex_coord = nodes.new("ShaderNodeTexCoord")
    vor = nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 95.0
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = (0.15, 0.145, 0.14, 1.0)
    ramp.color_ramp.elements[1].position = 0.72
    ramp.color_ramp.elements[1].color = (0.58, 0.56, 0.53, 1.0)
    links.new(tex_coord.outputs["Object"], vor.inputs["Vector"])
    links.new(vor.outputs["Distance"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.35
    return mat


def create_materials():
    return {
        "wall_body": make_mat("Mat_Wall_White", (0.93, 0.91, 0.87, 1.0), roughness=0.88),
        "wall_cap": make_mat("Mat_Wall_Cap_Dark", (0.12, 0.14, 0.18, 1.0), roughness=0.92),
        "floor_wood": make_wood_lvp_mat(),
        "floor_tile": make_mat("Mat_Bath_Tile", (0.68, 0.64, 0.59, 1.0), roughness=0.58),
        "window_glass": make_mat("Mat_Window_Glass", (0.48, 0.74, 0.90, 1.0), roughness=0.22),
        "window_frame": make_mat("Mat_Window_Frame", (0.82, 0.83, 0.85, 1.0), roughness=0.45),
        "door_leaf": make_mat("Mat_Door_White", (0.96, 0.96, 0.95, 1.0), roughness=0.5),
        "swing_arc": make_mat("Mat_Door_Swing_Arc", (0.86, 0.86, 0.86, 1.0), roughness=0.8),
        "furn_white": make_mat("Mat_Furniture_White", (0.96, 0.96, 0.95, 1.0), roughness=0.45),
        "metal_frame": make_mat("Mat_White_Metal", (0.78, 0.80, 0.82, 1.0), roughness=0.35, metallic=0.25),
        "navy_mattress": make_mat("Mat_Navy_Mattress", (0.04, 0.11, 0.28, 1.0), roughness=0.85),
        "charcoal_sofa": make_mat("Mat_Charcoal_Sofa", (0.09, 0.10, 0.12, 1.0), roughness=0.9),
        "coral_chair": make_mat("Mat_Coral_Chair", (0.78, 0.15, 0.08, 1.0), roughness=0.42),
        "granite": make_granite_mat(),
        "stainless": make_mat("Mat_Stainless_Steel", (0.65, 0.68, 0.72, 1.0), roughness=0.25, metallic=0.85),
        "stove_dark": make_mat("Mat_Stove_Cooktop", (0.06, 0.06, 0.07, 1.0), roughness=0.28, metallic=0.2),
        "appliance_white": make_mat("Mat_Appliance_White", (0.91, 0.92, 0.94, 1.0), roughness=0.28),
        "marble_vanity": make_mat("Mat_Cultured_Marble", (0.82, 0.81, 0.78, 1.0), roughness=0.28),
        "porcelain": make_mat("Mat_Porcelain", (0.98, 0.98, 0.99, 1.0), roughness=0.2),
        "shower_acrylic": make_mat("Mat_Shower_Acrylic", (0.89, 0.89, 0.88, 1.0), roughness=0.32),
        "pendant_green": make_mat("Mat_Green_Pendant", (0.08, 0.45, 0.38, 1.0), roughness=0.35),
        "wire_shelf": make_mat("Mat_Wire_Shelf", (0.85, 0.86, 0.88, 1.0), roughness=0.45, metallic=0.2),
    }


# ---------------------------------------------------------------------------
# Low-level Geometry Builders (Parent-safe!)
# ---------------------------------------------------------------------------
def add_box(name, x0, x1, y0, y1, z0, z1, mat, col, parent=None):
    """Create prism in world bounds if parent is None, or in local coords if parent is provided."""
    cx = 0.5 * (x0 + x1)
    cy = 0.5 * (y0 + y1)
    cz = z0
    sx = max(0.002, x1 - x0)
    sy = max(0.002, y1 - y0)
    sz = max(0.002, z1 - z0)

    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z = (v.co.z + 0.5) * sz
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = (cx, cy, cz)
    if mat:
        obj.data.materials.append(mat)
    col.objects.link(obj)
    if parent:
        obj.parent = parent
    return obj


def add_cylinder(name, cx, cy, z0, radius, height, segs, mat, col, parent=None):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=radius,
        radius2=radius,
        depth=height,
    )
    for v in bm.verts:
        v.co.z += height * 0.5
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = (cx, cy, z0)
    if mat:
        obj.data.materials.append(mat)
    col.objects.link(obj)
    if parent:
        obj.parent = parent
    return obj


def add_wall_segment(name, x0, x1, y0, y1, mats, col, z0=0.0, h=WALL_H_CUTAWAY, cap=True):
    """Build wall segment plus dark top cap at exact local origin (0, 0) so alignment never shifts."""
    w_obj = add_box(name, x0, x1, y0, y1, z0, z0 + h, mats["wall_body"], col)
    if cap:
        sx = 0.5 * (x1 - x0)
        sy = 0.5 * (y1 - y0)
        add_box(name + "_Cap", -sx, sx, -sy, sy, h - 0.015, h + 0.005, mats["wall_cap"], col, parent=w_obj)
    return w_obj


def add_window_unit(name, x0, x1, y0, y1, mats, col, sill_z=0.55, head_z=WALL_H_CUTAWAY):
    add_wall_segment(name + "_Apron", x0, x1, y0, y1, mats, col, z0=0.0, h=sill_z, cap=False)
    add_box(name + "_Frame", x0, x1, y0, y1, sill_z, sill_z + 0.05, mats["window_frame"], col)
    cx = 0.5 * (x0 + x1)
    cy = 0.5 * (y0 + y1)
    if (x1 - x0) > (y1 - y0):
        add_box(name + "_Glass", x0 + 0.02, x1 - 0.02, cy - 0.035, cy + 0.035, sill_z + 0.05, head_z, mats["window_glass"], col)
    else:
        add_box(name + "_Glass", cx - 0.035, cx + 0.035, y0 + 0.02, y1 - 0.02, sill_z + 0.05, head_z, mats["window_glass"], col)


def add_door_assembly(name, hinge_x, hinge_y, open_dir_x, open_dir_y, leaf_len, swing_angle_deg, mats, col):
    leaf_t = 0.04
    mesh = bpy.data.meshes.new(name + "_Leaf_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x = (v.co.x + 0.5) * leaf_len
        v.co.y *= leaf_t
        v.co.z = (v.co.z + 0.5) * min(DOOR_H, WALL_H_CUTAWAY - 0.02)
    bm.to_mesh(mesh)
    bm.free()

    leaf = bpy.data.objects.new(name + "_Leaf", mesh)
    leaf.location = (hinge_x, hinge_y, 0.0)
    base_angle = math.atan2(open_dir_y, open_dir_x)
    leaf.rotation_euler = (0.0, 0.0, base_angle + math.radians(swing_angle_deg))
    leaf.data.materials.append(mats["door_leaf"])
    col.objects.link(leaf)

    arc_mesh = bpy.data.meshes.new(name + "_Arc_mesh")
    bm = bmesh.new()
    steps = 18
    r_in = leaf_len - 0.022
    r_out = leaf_len
    sign = 1.0 if swing_angle_deg >= 0 else -1.0
    a0 = base_angle
    a1 = base_angle + sign * math.pi * 0.5
    prev_in = prev_out = None
    for i in range(steps + 1):
        t = i / steps
        ang = a0 + t * (a1 - a0)
        vi = bm.verts.new((r_in * math.cos(ang), r_in * math.sin(ang), 0.008))
        vo = bm.verts.new((r_out * math.cos(ang), r_out * math.sin(ang), 0.008))
        if prev_in is not None:
            bm.faces.new((prev_in, prev_out, vo, vi))
        prev_in, prev_out = vi, vo
    bm.to_mesh(arc_mesh)
    bm.free()

    arc = bpy.data.objects.new(name + "_Arc", arc_mesh)
    arc.location = (hinge_x, hinge_y, 0.0)
    arc.data.materials.append(mats["swing_arc"])
    col.objects.link(arc)


# ---------------------------------------------------------------------------
# Architectural Shell
# ---------------------------------------------------------------------------
def build_architecture_shell(mats, col):
    add_box("Floor_LeftWing_Wood", X_WEST_IN, X_SPINE_W, Y_SOUTH_IN, YF_1, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Common_Kitchen_Wood", X_SPINE_E, X_EAST_IN, Y_SOUTH_IN, Y_BATH_SOUTH, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Hall_Entry_Wood", X_SPINE_E, X_HALL_END - WALL_EXT_T, Y_ENTRY_S, Y_ENTRY_N, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Bath_A_Tile", X_SPINE_E, X_BATH_DIV, Y_BATH_SOUTH, YF_1, -0.075, 0.004, mats["floor_tile"], col)
    add_box("Floor_Bath_B_Tile", X_BATH_DIV, X_EAST_IN, Y_BATH_SOUTH, YF_1, -0.075, 0.004, mats["floor_tile"], col)

    # South Exterior Wall
    w_c_s_0, w_c_s_1 = 1.35, 1.35 + 0.953
    w_liv_0, w_liv_1 = 5.05, 5.05 + 1.892
    add_wall_segment("Wall_South_01", X_WEST_OUTER, w_c_s_0, Y_SOUTH_OUTER, Y_SOUTH_IN, mats, col)
    add_window_unit("Win_RoomC_South", w_c_s_0, w_c_s_1, Y_SOUTH_OUTER, Y_SOUTH_IN, mats, col)
    add_wall_segment("Wall_South_02", w_c_s_1, w_liv_0, Y_SOUTH_OUTER, Y_SOUTH_IN, mats, col)
    add_window_unit("Win_Living_South", w_liv_0, w_liv_1, Y_SOUTH_OUTER, Y_SOUTH_IN, mats, col)
    add_wall_segment("Wall_South_03", w_liv_1, X_EAST_OUTER, Y_SOUTH_OUTER, Y_SOUTH_IN, mats, col)

    # North Exterior Wall
    add_wall_segment("Wall_North_Main", X_WEST_OUTER, X_EAST_OUTER, YF_1, Y_NORTH_OUTER, mats, col)

    # West Exterior Wall (with windows in C, D, E, F)
    win_h_span = 0.953
    cur_y = Y_SOUTH_OUTER
    for code, (y0, y1) in [("C", (YC_0, YC_1)), ("D", (YD_0, YD_1)), ("E", (YE_0, YE_1)), ("F", (YF_0, YF_1))]:
        yc_mid = 0.5 * (y0 + y1)
        wy0 = yc_mid - 0.5 * win_h_span
        wy1 = yc_mid + 0.5 * win_h_span
        add_wall_segment(f"Wall_West_{code}_S", X_WEST_OUTER, X_WEST_IN, cur_y, wy0, mats, col)
        add_window_unit(f"Win_Room{code}_West", X_WEST_OUTER, X_WEST_IN, wy0, wy1, mats, col)
        cur_y = wy1
    add_wall_segment("Wall_West_Top", X_WEST_OUTER, X_WEST_IN, cur_y, Y_NORTH_OUTER, mats, col)

    # East Exterior Wall
    add_wall_segment("Wall_East_Main_Lower", X_EAST_IN, X_EAST_OUTER, Y_SOUTH_OUTER, Y_ENTRY_S, mats, col)
    add_wall_segment("Wall_East_BathB_Upper", X_EAST_IN, X_EAST_OUTER, Y_ENTRY_N, Y_NORTH_OUTER, mats, col)

    # Entry Corridor Extensions
    add_wall_segment("Wall_Entry_South", X_EAST_IN, X_HALL_END, Y_ENTRY_S - WALL_EXT_T, Y_ENTRY_S, mats, col)
    add_wall_segment("Wall_Entry_North", X_EAST_IN, X_HALL_END, Y_ENTRY_N, Y_ENTRY_N + WALL_EXT_T, mats, col)
    ed0 = Y_ENTRY_S + 0.52
    ed1 = ed0 + DOOR_ENTRY_W
    add_wall_segment("Wall_Entry_End_S", X_HALL_END - WALL_EXT_T, X_HALL_END, Y_ENTRY_S, ed0, mats, col)
    add_wall_segment("Wall_Entry_End_N", X_HALL_END - WALL_EXT_T, X_HALL_END, ed1, Y_ENTRY_N, mats, col)
    add_door_assembly("Door_Front_Entry", X_HALL_END - WALL_EXT_T, ed0, -1, 0, DOOR_ENTRY_W, -25, mats, col)

    # Bedroom Dividers
    add_wall_segment("Wall_Div_C_D", X_WEST_IN, X_SPINE_W, YC_1, YD_0, mats, col)
    add_wall_segment("Wall_Div_D_E", X_WEST_IN, X_SPINE_W, YD_1, YE_0, mats, col)
    add_wall_segment("Wall_Div_E_F", X_WEST_IN, X_SPINE_W, YE_1, YF_0, mats, col)

    # Central Spine Wall + Doors + Closets
    closet_depth = 30.0 * INCH
    closet_span = 68.0 * INCH
    spine_cur = Y_SOUTH_IN

    cd_0 = YC_1 - 0.96
    cd_1 = cd_0 + DOOR_STD_W
    add_wall_segment("Wall_Spine_C1", X_SPINE_W, X_SPINE_E, spine_cur, cd_0, mats, col)
    add_door_assembly("Door_Room_C", X_SPINE_W, cd_1, 0, -1, DOOR_STD_W, -55, mats, col)
    add_wall_segment("Wall_Closet_Wing_C", X_SPINE_W - closet_depth, X_SPINE_W, YC_0 + closet_span, YC_0 + closet_span + WALL_INT_T, mats, col)
    spine_cur = cd_1

    for code, (y0, y1) in [("D", (YD_0, YD_1)), ("E", (YE_0, YE_1)), ("F", (YF_0, YF_1))]:
        d0 = y0 + 0.08
        d1 = d0 + DOOR_STD_W
        add_wall_segment(f"Wall_Spine_Pre_{code}", X_SPINE_W, X_SPINE_E, spine_cur, d0, mats, col)
        add_door_assembly(f"Door_Room_{code}", X_SPINE_W, d0, 0, 1, DOOR_STD_W, 55, mats, col)
        add_wall_segment(f"Wall_Closet_Wing_{code}", X_SPINE_W - closet_depth, X_SPINE_W, y1 - closet_span - WALL_INT_T, y1 - closet_span, mats, col)
        spine_cur = d1

    add_wall_segment("Wall_Spine_Top", X_SPINE_W, X_SPINE_E, spine_cur, YF_1, mats, col)

    # Kitchen South Refrigerator Wing Wall
    add_wall_segment("Wall_Kitchen_Fridge_Wing", X_EAST_IN - 0.88, X_EAST_IN, Y_KITCHEN_DIV, Y_KITCHEN_DIV + WALL_INT_T, mats, col)

    # Bathrooms A & B Structural Partitions
    add_wall_segment("Wall_BathA_South_Stub", 5.20, X_BATH_DIV, Y_BATH_SOUTH, Y_BATH_SOUTH + WALL_INT_T, mats, col)
    add_wall_segment("Wall_BathA_West_Upper", X_BATH_A_W - WALL_INT_T, X_BATH_A_W, Y_BATH_WET_DIV - 0.35, YF_1, mats, col)
    add_wall_segment("Wall_Bath_A_B_Div", X_BATH_DIV - 0.5 * WALL_INT_T, X_BATH_DIV + 0.5 * WALL_INT_T, Y_BATH_SOUTH, YF_1, mats, col)

    ba_d0 = X_BATH_A_W + 0.06
    ba_d1 = ba_d0 + 0.78
    add_wall_segment("Wall_BathA_Wet_R", ba_d1, X_BATH_DIV - 0.5 * WALL_INT_T, Y_BATH_WET_DIV, Y_BATH_WET_DIV + WALL_INT_T, mats, col)
    add_door_assembly("Door_Bath_A_Wet", ba_d0, Y_BATH_WET_DIV + WALL_INT_T, 1, 0, 0.78, 60, mats, col)

    add_wall_segment("Wall_BathB_South_Stub", X_BATH_DIV + 0.5 * WALL_INT_T, 7.12, Y_BATH_SOUTH, Y_BATH_SOUTH + WALL_INT_T, mats, col)
    bb_d0 = X_BATH_DIV + 0.12
    bb_d1 = bb_d0 + 0.78
    add_wall_segment("Wall_BathB_Wet_R", bb_d1, X_EAST_IN, Y_BATH_WET_DIV, Y_BATH_WET_DIV + WALL_INT_T, mats, col)
    add_door_assembly("Door_Bath_B_Wet", bb_d0, Y_BATH_WET_DIV + WALL_INT_T, 1, 0, 0.78, 60, mats, col)


# ---------------------------------------------------------------------------
# Fixed Kitchen, Bathroom & Closet Fixtures
# ---------------------------------------------------------------------------
def build_fixtures(mats, col):
    shelf_depth = 16.0 * INCH
    closet_span = 65.0 * INCH
    for code, y0, y1, is_south in [
        ("C", YC_0, YC_1, True),
        ("D", YD_0, YD_1, False),
        ("E", YE_0, YE_1, False),
        ("F", YF_0, YF_1, False),
    ]:
        sy0 = y0 + 0.05 if is_south else y1 - closet_span - 0.05
        sy1 = sy0 + closet_span
        add_box(f"Closet_Shelf_{code}", X_SPINE_W - shelf_depth, X_SPINE_W - 0.02, sy0, sy1, 1.48, 1.52, mats["wire_shelf"], col)

    fr_w, fr_d, fr_h = 27.0 * INCH, 28.5 * INCH, 62.0 * INCH
    add_box("Kitchen_Fridge_Body", X_EAST_IN - fr_d, X_EAST_IN - 0.03, Y_KITCHEN_DIV + 0.18, Y_KITCHEN_DIV + 0.18 + fr_w, 0.0, min(fr_h, WALL_H_CUTAWAY - 0.05), mats["appliance_white"], col)

    ctr_d = 27.5 * INCH
    ctr_h = 30.5 * INCH
    stove_w = 30.0 * INCH
    add_box("Kitchen_East_Counter_S", X_EAST_IN - ctr_d, X_EAST_IN, 5.65, 6.20, 0.0, ctr_h, mats["granite"], col)
    add_box("Kitchen_Stove_Body", X_EAST_IN - 0.80, X_EAST_IN, 6.20, 6.20 + stove_w, 0.0, ctr_h + 0.02, mats["appliance_white"], col)
    add_box("Kitchen_Stove_Top", X_EAST_IN - 0.76, X_EAST_IN - 0.04, 6.23, 6.20 + stove_w - 0.03, ctr_h + 0.02, ctr_h + 0.04, mats["stove_dark"], col)
    for bx in (X_EAST_IN - 0.56, X_EAST_IN - 0.24):
        for by in (6.20 + 0.20, 6.20 + stove_w - 0.20):
            add_cylinder(f"Stove_Burner_{bx:.2f}_{by:.2f}", bx, by, ctr_h + 0.04, 0.085, 0.008, 20, mats["wall_cap"], col)

    pen_len = 105.5 * INCH
    pen_y0 = 7.05
    pen_y1 = pen_y0 + ctr_d
    pen_x0 = X_EAST_IN - pen_len
    add_box("Kitchen_Peninsula_Base", pen_x0 + 0.05, X_EAST_IN, pen_y0 + 0.04, pen_y1 - 0.04, 0.0, ctr_h - 0.04, mats["furn_white"], col)
    add_box("Kitchen_Peninsula_GraniteTop", pen_x0, X_EAST_IN, pen_y0, pen_y1, ctr_h - 0.04, ctr_h, mats["granite"], col)

    sx0, sx1 = pen_x0 + 0.55, pen_x0 + 1.38
    sy0, sy1 = pen_y0 + 0.12, pen_y1 - 0.14
    add_box("Kitchen_Sink_Rim", sx0, sx1, sy0, sy1, ctr_h, ctr_h + 0.015, mats["stainless"], col)
    mid_sx = 0.5 * (sx0 + sx1)
    add_box("Kitchen_Sink_BasinL", sx0 + 0.04, mid_sx - 0.02, sy0 + 0.04, sy1 - 0.04, ctr_h + 0.015, ctr_h + 0.018, mats["stove_dark"], col)
    add_box("Kitchen_Sink_BasinR", mid_sx + 0.02, sx1 - 0.04, sy0 + 0.04, sy1 - 0.04, ctr_h + 0.015, ctr_h + 0.018, mats["stove_dark"], col)
    add_box("Kitchen_Dishwasher_Front", sx1 + 0.06, sx1 + 0.67, pen_y0 - 0.01, pen_y0 + 0.04, 0.05, ctr_h - 0.06, mats["appliance_white"], col)

    for i, px in enumerate([pen_x0 + 0.45, pen_x0 + 1.25, pen_x0 + 2.05]):
        add_cylinder(f"Kitchen_Pendant_{i+1}", px, 0.5 * (pen_y0 + pen_y1), WALL_H_CUTAWAY - 0.10, 0.09, 0.06, 24, mats["pendant_green"], col)

    van_len = 59.0 * INCH
    van_dep = 22.0 * INCH
    van_h = 34.0 * INCH
    shw_w = 58.0 * INCH
    shw_d = 33.5 * INCH

    ba_e = X_BATH_DIV - 0.5 * WALL_INT_T
    add_box("BathA_Vanity_Base", ba_e - van_dep, ba_e, Y_BATH_SOUTH + 0.22, Y_BATH_SOUTH + 0.22 + van_len, 0.0, van_h - 0.04, mats["furn_white"], col)
    add_box("BathA_Vanity_Top", ba_e - van_dep - 0.01, ba_e, Y_BATH_SOUTH + 0.21, Y_BATH_SOUTH + 0.23 + van_len, van_h - 0.04, van_h, mats["marble_vanity"], col)
    for idx, sy_off in enumerate([0.42, 1.08]):
        add_cylinder(f"BathA_Basin_{idx+1}", ba_e - 0.5 * van_dep, Y_BATH_SOUTH + 0.22 + sy_off, van_h, 0.19, 0.015, 24, mats["porcelain"], col)
    add_box("BathA_Shower_Pan", X_BATH_A_W + 0.02, X_BATH_A_W + 1.02, YF_1 - shw_d, YF_1, 0.0, 0.14, mats["shower_acrylic"], col)
    add_box("BathA_Shower_Curb", X_BATH_A_W + 0.02, X_BATH_A_W + 1.02, YF_1 - shw_d, YF_1 - shw_d + 0.08, 0.14, 0.22, mats["porcelain"], col)
    add_box("BathA_Toilet_Tank", ba_e - 0.24, ba_e - 0.02, Y_BATH_WET_DIV + 0.72, Y_BATH_WET_DIV + 1.18, 0.0, 0.74, mats["porcelain"], col)
    add_cylinder("BathA_Toilet_Bowl", ba_e - 0.42, Y_BATH_WET_DIV + 0.95, 0.0, 0.20, 0.40, 24, mats["porcelain"], col)

    bb_w = X_BATH_DIV + 0.5 * WALL_INT_T
    add_box("BathB_Vanity_Base", bb_w, bb_w + van_dep, Y_BATH_SOUTH + 0.22, Y_BATH_SOUTH + 0.22 + van_len, 0.0, van_h - 0.04, mats["furn_white"], col)
    add_box("BathB_Vanity_Top", bb_w, bb_w + van_dep + 0.01, Y_BATH_SOUTH + 0.21, Y_BATH_SOUTH + 0.23 + van_len, van_h - 0.04, van_h, mats["marble_vanity"], col)
    for idx, sy_off in enumerate([0.42, 1.08]):
        add_cylinder(f"BathB_Basin_{idx+1}", bb_w + 0.5 * van_dep, Y_BATH_SOUTH + 0.22 + sy_off, van_h, 0.19, 0.015, 24, mats["porcelain"], col)
    add_box("BathB_Shower_Pan", X_EAST_IN - shw_w, X_EAST_IN, YF_1 - shw_d, YF_1, 0.0, 0.14, mats["shower_acrylic"], col)
    add_box("BathB_Shower_Curb", X_EAST_IN - shw_w, X_EAST_IN, YF_1 - shw_d, YF_1 - shw_d + 0.08, 0.14, 0.22, mats["porcelain"], col)
    add_box("BathB_Toilet_Tank", X_EAST_IN - 0.24, X_EAST_IN - 0.02, Y_BATH_WET_DIV + 0.30, Y_BATH_WET_DIV + 0.76, 0.0, 0.74, mats["porcelain"], col)
    add_cylinder("BathB_Toilet_Bowl", X_EAST_IN - 0.42, Y_BATH_WET_DIV + 0.53, 0.0, 0.20, 0.40, 24, mats["porcelain"], col)


# ---------------------------------------------------------------------------
# Movable Clean Furniture Generators
# ---------------------------------------------------------------------------
def build_bed_asset(name, mats, col):
    w = 54.5 * INCH
    l = 80.0 * INCH
    deck_h = 22.0 * INCH
    hb_h = 46.5 * INCH
    mat_h = 8.5 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_Platform", -w * 0.5, w * 0.5, -l * 0.5, l * 0.5, 0.08, deck_h, mats["furn_white"], col, parent=root)
    add_box(name + "_Headboard", -w * 0.5, w * 0.5, -l * 0.5, -l * 0.5 + 0.07, 0.0, hb_h, mats["furn_white"], col, parent=root)
    add_box(name + "_Footboard", -w * 0.5, w * 0.5, l * 0.5 - 0.05, l * 0.5, 0.0, deck_h + 0.08, mats["furn_white"], col, parent=root)
    add_box(name + "_NavyMattress", -w * 0.46, w * 0.46, -l * 0.5 + 0.08, l * 0.5 - 0.06, deck_h, deck_h + mat_h, mats["navy_mattress"], col, parent=root)
    return root


def build_dresser_asset(name, mats, col):
    w, d, h = 21.0 * INCH, 24.0 * INCH, 20.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_Body", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, 0.0, h, mats["furn_white"], col, parent=root)
    add_box(name + "_DrawerTop", -w * 0.45, w * 0.45, d * 0.5, d * 0.5 + 0.015, h * 0.52, h * 0.94, mats["metal_frame"], col, parent=root)
    add_box(name + "_DrawerBot", -w * 0.45, w * 0.45, d * 0.5, d * 0.5 + 0.015, h * 0.06, h * 0.48, mats["metal_frame"], col, parent=root)
    return root


def build_desk_asset(name, mats, col):
    w, d, h = 48.0 * INCH, 24.0 * INCH, 31.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.035, h, mats["furn_white"], col, parent=root)
    add_box(name + "_LegL", -w * 0.5 + 0.02, -w * 0.5 + 0.06, -d * 0.5 + 0.02, d * 0.5 - 0.02, 0.0, h - 0.035, mats["metal_frame"], col, parent=root)
    add_box(name + "_LegR", w * 0.5 - 0.06, w * 0.5 - 0.02, -d * 0.5 + 0.02, d * 0.5 - 0.02, 0.0, h - 0.035, mats["metal_frame"], col, parent=root)
    return root


def build_chair_asset(name, mats, col):
    w, d, h = 18.0 * INCH, 20.0 * INCH, 31.5 * INCH
    seat_h = 18.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_Seat", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, seat_h - 0.04, seat_h, mats["coral_chair"], col, parent=root)
    add_box(name + "_Back", -w * 0.48, w * 0.48, -d * 0.5, -d * 0.5 + 0.05, seat_h, h, mats["coral_chair"], col, parent=root)
    for lx in (-w * 0.42, w * 0.42):
        for ly in (-d * 0.42, d * 0.42):
            add_cylinder(f"{name}_Leg_{lx:.2f}_{ly:.2f}", lx, ly, 0.0, 0.015, seat_h - 0.04, 12, mats["coral_chair"], col, parent=root)
    return root


def build_sofa_asset(name, mats, col):
    w, d = 75.0 * INCH, 32.5 * INCH
    arm_h, seat_h, back_h = 23.5 * INCH, 17.5 * INCH, 29.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_Base", -w * 0.5 + 0.14, w * 0.5 - 0.14, -d * 0.5 + 0.14, d * 0.5, 0.05, seat_h, mats["charcoal_sofa"], col, parent=root)
    add_box(name + "_Back", -w * 0.5, w * 0.5, -d * 0.5, -d * 0.5 + 0.18, 0.05, back_h, mats["charcoal_sofa"], col, parent=root)
    add_box(name + "_ArmL", -w * 0.5, -w * 0.5 + 0.14, -d * 0.5, d * 0.5, 0.05, arm_h, mats["charcoal_sofa"], col, parent=root)
    add_box(name + "_ArmR", w * 0.5 - 0.14, w * 0.5, -d * 0.5, d * 0.5, 0.05, arm_h, mats["charcoal_sofa"], col, parent=root)
    return root


def build_coffee_table_asset(name, mats, col):
    w, d, h = 33.75 * INCH, 21.75 * INCH, 18.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.03, h, mats["furn_white"], col, parent=root)
    add_box(name + "_FrameL", -w * 0.5, -w * 0.5 + 0.03, -d * 0.5, d * 0.5, 0.0, h - 0.03, mats["metal_frame"], col, parent=root)
    add_box(name + "_FrameR", w * 0.5 - 0.03, w * 0.5, -d * 0.5, d * 0.5, 0.0, h - 0.03, mats["metal_frame"], col, parent=root)
    return root


def build_media_stand_asset(name, mats, col):
    w, d, h = 59.5 * INCH, 17.75 * INCH, 20.5 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_TopShelf", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.03, h, mats["furn_white"], col, parent=root)
    add_box(name + "_LowShelf", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, 0.14, 0.17, mats["metal_frame"], col, parent=root)
    for lx in (-w * 0.46, w * 0.46):
        for ly in (-d * 0.42, d * 0.42):
            add_cylinder(f"{name}_Post_{lx:.2f}_{ly:.2f}", lx, ly, 0.0, 0.02, h - 0.03, 12, mats["metal_frame"], col, parent=root)
    return root


def build_dining_table_asset(name, mats, col):
    w, d, h = 48.5 * INCH, 30.0 * INCH, 30.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.035, h, mats["furn_white"], col, parent=root)
    for lx in (-w * 0.45, w * 0.45):
        for ly in (-d * 0.42, d * 0.42):
            add_cylinder(f"{name}_Leg_{lx:.2f}_{ly:.2f}", lx, ly, 0.0, 0.022, h - 0.035, 12, mats["metal_frame"], col, parent=root)
    return root


def set_pose_keyframe(obj, frame, x, y, rot_deg):
    obj.location = (x, y, 0.0)
    obj.rotation_euler = (0.0, 0.0, math.radians(rot_deg))
    obj.keyframe_insert(data_path="location", frame=frame)
    obj.keyframe_insert(data_path="rotation_euler", frame=frame)


def build_movable_furniture(mats, col):
    # Room C
    bed_c = build_bed_asset("Bed_Room_C", mats, col)
    drs_c = build_dresser_asset("Dresser_Room_C", mats, col)
    dsk_c = build_desk_asset("Desk_Room_C", mats, col)
    chr_c = build_chair_asset("Chair_Room_C", mats, col)
    set_pose_keyframe(bed_c, 1, X_WEST_IN + 1.03, YC_1 - 0.72, -90)
    set_pose_keyframe(drs_c, 1, X_WEST_IN + 2.48, YC_1 - 0.34, 180)
    set_pose_keyframe(dsk_c, 1, 1.82, YC_0 + 0.34, 180)
    set_pose_keyframe(chr_c, 1, 1.85, YC_0 + 0.78, 170)

    set_pose_keyframe(bed_c, 2, X_WEST_IN + 1.03, YC_1 - 0.74, -90)
    set_pose_keyframe(drs_c, 2, X_WEST_IN + 1.05, YC_1 - 0.74, 0)
    set_pose_keyframe(dsk_c, 2, X_WEST_IN + 2.48, YC_0 + 0.34, 180)
    set_pose_keyframe(chr_c, 2, X_WEST_IN + 2.48, YC_0 + 0.76, 180)

    # Room D
    bed_d = build_bed_asset("Bed_Room_D", mats, col)
    drs_d = build_dresser_asset("Dresser_Room_D", mats, col)
    dsk_d = build_desk_asset("Desk_Room_D", mats, col)
    chr_d = build_chair_asset("Chair_Room_D", mats, col)
    set_pose_keyframe(bed_d, 1, X_WEST_IN + 1.03, YD_1 - 0.73, -90)
    set_pose_keyframe(drs_d, 1, X_WEST_IN + 2.42, YD_0 + 0.34, 0)
    set_pose_keyframe(dsk_d, 1, 1.80, YD_0 + 0.34, 180)
    set_pose_keyframe(chr_d, 1, 1.84, YD_0 + 0.80, 155)

    set_pose_keyframe(bed_d, 2, X_WEST_IN + 1.03, YD_1 - 0.74, -90)
    set_pose_keyframe(drs_d, 2, X_WEST_IN + 1.05, YD_1 - 0.74, 0)
    set_pose_keyframe(dsk_d, 2, X_WEST_IN + 1.85, YD_0 + 0.34, 180)
    set_pose_keyframe(chr_d, 2, X_WEST_IN + 1.85, YD_0 + 0.76, 180)

    # Room E
    bed_e = build_bed_asset("Bed_Room_E", mats, col)
    drs_e = build_dresser_asset("Dresser_Room_E", mats, col)
    dsk_e = build_desk_asset("Desk_Room_E", mats, col)
    chr_e = build_chair_asset("Chair_Room_E", mats, col)
    set_pose_keyframe(bed_e, 1, X_WEST_IN + 1.03, YE_0 + 0.74, -90)  # Scanned SW corner!
    set_pose_keyframe(drs_e, 1, 2.38, YE_1 - 0.36, 180)
    set_pose_keyframe(dsk_e, 1, 1.85, YE_1 - 0.34, 0)
    set_pose_keyframe(chr_e, 1, 1.88, YE_1 - 0.78, 18)

    set_pose_keyframe(bed_e, 2, X_WEST_IN + 1.03, YE_1 - 0.74, -90)  # Standardized NW corner!
    set_pose_keyframe(drs_e, 2, X_WEST_IN + 1.05, YE_1 - 0.74, 0)
    set_pose_keyframe(dsk_e, 2, X_WEST_IN + 1.85, YE_0 + 0.34, 180)
    set_pose_keyframe(chr_e, 2, X_WEST_IN + 1.85, YE_0 + 0.76, 180)

    # Room F
    bed_f = build_bed_asset("Bed_Room_F", mats, col)
    drs_f = build_dresser_asset("Dresser_Room_F", mats, col)
    dsk_f = build_desk_asset("Desk_Room_F", mats, col)
    chr_f = build_chair_asset("Chair_Room_F", mats, col)
    set_pose_keyframe(bed_f, 1, X_WEST_IN + 1.03, YF_1 - 0.72, -90)
    set_pose_keyframe(drs_f, 1, X_WEST_IN + 1.05, YF_1 - 0.72, 0)
    set_pose_keyframe(dsk_f, 1, 1.85, YF_0 + 0.34, 180)
    set_pose_keyframe(chr_f, 1, 1.88, YF_0 + 0.78, 175)

    set_pose_keyframe(bed_f, 2, X_WEST_IN + 1.03, YF_1 - 0.74, -90)
    set_pose_keyframe(drs_f, 2, X_WEST_IN + 1.05, YF_1 - 0.74, 0)
    set_pose_keyframe(dsk_f, 2, X_WEST_IN + 1.85, YF_0 + 0.34, 180)
    set_pose_keyframe(chr_f, 2, X_WEST_IN + 1.85, YF_0 + 0.76, 180)

    # Common Space
    sofa = build_sofa_asset("Sofa_Living", mats, col)
    coffee = build_coffee_table_asset("CoffeeTable_Living", mats, col)
    media = build_media_stand_asset("MediaStand_Living", mats, col)
    dining = build_dining_table_asset("DiningTable_Common", mats, col)
    dc1 = build_chair_asset("DiningChair_1", mats, col)
    dc2 = build_chair_asset("DiningChair_2", mats, col)
    dc3 = build_chair_asset("DiningChair_3", mats, col)
    dc4 = build_chair_asset("DiningChair_4", mats, col)

    set_pose_keyframe(sofa, 1, 6.28, Y_SOUTH_IN + 0.44, 0)
    set_pose_keyframe(coffee, 1, 6.18, Y_SOUTH_IN + 1.25, 4)
    set_pose_keyframe(media, 1, X_EAST_IN - 0.25, 1.78, 90)
    set_pose_keyframe(dining, 1, 5.95, 3.68, 0)
    set_pose_keyframe(dc1, 1, 5.65, 4.18, 174)
    set_pose_keyframe(dc2, 1, 6.25, 4.18, 185)
    set_pose_keyframe(dc3, 1, 5.65, 3.18, -6)
    set_pose_keyframe(dc4, 1, 6.25, 3.18, 8)

    set_pose_keyframe(sofa, 2, 6.00, Y_SOUTH_IN + 0.45, 0)
    set_pose_keyframe(coffee, 2, 6.00, Y_SOUTH_IN + 1.28, 0)
    set_pose_keyframe(media, 2, X_EAST_IN - 0.25, 1.80, 90)
    set_pose_keyframe(dining, 2, 6.32, 3.65, 0)
    set_pose_keyframe(dc1, 2, 6.02, 4.15, 180)
    set_pose_keyframe(dc2, 2, 6.62, 4.15, 180)
    set_pose_keyframe(dc3, 2, 6.02, 3.15, 0)
    set_pose_keyframe(dc4, 2, 6.62, 3.15, 0)


# ---------------------------------------------------------------------------
# Shadowless Studio Lighting & Cameras (Crisp Standard Color Management)
# ---------------------------------------------------------------------------
def aim_camera_at(cam_obj, target):
    direction = Vector(target) - cam_obj.location
    rot_quat = direction.to_track_quat("-Z", "Y")
    cam_obj.rotation_euler = rot_quat.to_euler()


def setup_cameras_and_lighting(col):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = -0.35

    world = bpy.data.worlds.new("Sand1101_World")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.88, 0.86, 0.82, 1.0)
        bg.inputs["Strength"].default_value = 0.72

    sun_data = bpy.data.lights.new("Sun_Main_Shadowless", type="SUN")
    sun_data.energy = 1.65
    sun_data.use_shadow = False
    sun_obj = bpy.data.objects.new("Sun_Main_Shadowless", sun_data)
    sun_obj.location = (5.0, 6.0, 15.0)
    sun_obj.rotation_euler = (math.radians(10), math.radians(-6), 0.0)
    col.objects.link(sun_obj)

    area_data = bpy.data.lights.new("Area_Fill_Shadowless", type="AREA")
    area_data.energy = 260.0
    area_data.size = 14.0
    area_data.use_shadow = False
    area_obj = bpy.data.objects.new("Area_Fill_Shadowless", area_data)
    area_obj.location = (4.8, 6.2, 8.5)
    col.objects.link(area_obj)

    cam_ortho_data = bpy.data.cameras.new("Cam_Ortho_TopDown")
    cam_ortho_data.type = "ORTHO"
    cam_ortho_data.ortho_scale = 14.0
    cam_ortho = bpy.data.objects.new("Cam_Ortho_TopDown", cam_ortho_data)
    cam_ortho.location = (5.05, 6.23, 12.0)
    cam_ortho.rotation_euler = (0.0, 0.0, 0.0)
    col.objects.link(cam_ortho)

    cam_doll_data = bpy.data.cameras.new("Cam_Dollhouse_3D")
    cam_doll_data.lens = 35.0
    cam_doll = bpy.data.objects.new("Cam_Dollhouse_3D", cam_doll_data)
    cam_doll.location = (13.6, -5.6, 11.0)
    aim_camera_at(cam_doll, (4.8, 6.1, 0.65))
    col.objects.link(cam_doll)

    eye_specs = [
        ("Cam_Eye_Living_Kitchen", (4.55, 4.95, 1.62), (6.15, 0.90, 0.55), 24.0),
        ("Cam_Eye_Room_C", (3.55, 2.55, 1.58), (1.40, 1.35, 0.55), 24.0),
        ("Cam_Eye_Room_D", (3.55, 3.65, 1.58), (1.40, 4.90, 0.55), 24.0),
        ("Cam_Eye_Room_E", (3.55, 6.72, 1.58), (1.40, 7.95, 0.55), 24.0),
        ("Cam_Eye_Room_F", (2.95, 9.85, 1.48), (1.15, 11.15, 0.50), 22.0),
        ("Cam_Eye_Bath_A", (4.35, 8.65, 1.58), (5.55, 11.20, 0.65), 24.0),
    ]
    cams = {"ortho": cam_ortho, "dollhouse": cam_doll}
    for cname, loc, tgt, lens in eye_specs:
        cd = bpy.data.cameras.new(cname)
        cd.lens = lens
        co = bpy.data.objects.new(cname, cd)
        co.location = loc
        aim_camera_at(co, tgt)
        col.objects.link(co)
        cams[cname] = co

    scene.camera = cam_ortho
    return cams


# ---------------------------------------------------------------------------
# AutoCAD R12 DXF Exporter
# ---------------------------------------------------------------------------
def write_clean_2d_dxf(dxf_path):
    lines = ["0", "SECTION", "2", "HEADER", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES"]

    def add_rect(x0, y0, x1, y1, layer):
        pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        for i in range(4):
            a, b = pts[i], pts[(i + 1) % 4]
            lines.extend(["0", "LINE", "8", layer, "10", f"{a[0]:.4f}", "20", f"{a[1]:.4f}", "30", "0.0", "11", f"{b[0]:.4f}", "21", f"{b[1]:.4f}", "31", "0.0"])

    def add_text(x, y, text, layer="LABELS", height=0.22):
        lines.extend(["0", "TEXT", "8", layer, "10", f"{x:.4f}", "20", f"{y:.4f}", "30", "0.0", "40", f"{height:.3f}", "1", text])

    bpy.context.scene.frame_set(2)
    bpy.context.view_layer.update()

    for obj in bpy.data.objects:
        if obj.type != "MESH" or obj.name.endswith("_Cap") or "_Arc" in obj.name or obj.name.startswith("Floor_"):
            continue
        mat = obj.matrix_world
        xs = [ (mat @ v.co).x for v in obj.data.vertices ]
        ys = [ (mat @ v.co).y for v in obj.data.vertices ]
        if not xs:
            continue
        layer = "WALLS"
        if obj.name.startswith("Win_"):
            layer = "WINDOWS"
        elif obj.name.startswith("Door_"):
            layer = "DOORS"
        elif obj.name.startswith(("Kitchen_", "Bath", "Closet_")):
            layer = "FIXTURES"
        elif obj.parent or obj.name.startswith(("Bed_", "Desk_", "Chair_", "Dresser_", "Sofa_", "Coffee", "Media", "Dining")):
            layer = "FURNITURE_AFTER"
        add_rect(min(xs), min(ys), max(xs), max(ys), layer)

    add_text(1.5, 1.6, "ROOM C (12'3 x 9'8)")
    add_text(1.5, 4.7, "ROOM D (12'3 x 9'8)")
    add_text(1.5, 7.8, "ROOM E (12'3 x 9'8)")
    add_text(1.5, 10.8, "ROOM F (12'3 x 9'8)")
    add_text(5.3, 1.6, "LIVING ROOM")
    add_text(5.4, 3.6, "DINING AREA")
    add_text(5.4, 6.2, "PENINSULA KITCHEN")
    add_text(4.6, 11.1, "BATH A")
    add_text(6.6, 11.1, "BATH B")
    add_text(8.2, 9.4, "ENTRY HALL")

    lines.extend(["0", "ENDSEC", "0", "EOF"])
    with open(dxf_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


def render_to_file(cam_obj, frame, res_x, res_y, filepath):
    scene = bpy.context.scene
    scene.camera = cam_obj
    scene.frame_set(frame)
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = filepath
    bpy.ops.render.render(write_still=True)


def main():
    clear_scene()
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = 2

    mats = create_materials()
    col_arch = get_or_create_collection("01_Architecture_Shell")
    col_fix = get_or_create_collection("02_Fixtures")
    col_furn = get_or_create_collection("03_Movable_Furniture")
    col_cam = get_or_create_collection("04_Cameras_Lights")

    build_architecture_shell(mats, col_arch)
    build_fixtures(mats, col_fix)
    build_movable_furniture(mats, col_furn)
    cams = setup_cameras_and_lighting(col_cam)

    p_after = os.path.join(REPO_RENDERS, "1101.png")
    p_before = os.path.join(REPO_RENDERS, "Sand_1101_TopDown_Before.png")
    p_doll = os.path.join(REPO_RENDERS, "Sand_1101_Dollhouse_3D.png")
    p_eye_liv = os.path.join(REPO_RENDERS, "Sand_1101_Eye_Living_Kitchen.png")
    p_eye_f = os.path.join(REPO_RENDERS, "Sand_1101_Eye_Room_F.png")
    p_poly_dst = os.path.join(REPO_RENDERS, "polycam-blueprint.png")
    p_poly_src = os.path.join(ICLOUD_ROOT, "11_21_2026.png")

    if os.path.exists(p_poly_src):
        shutil.copy2(p_poly_src, p_poly_dst)

    render_to_file(cams["ortho"], 2, 1600, 1920, p_after)
    render_to_file(cams["ortho"], 1, 1600, 1920, p_before)
    render_to_file(cams["dollhouse"], 2, 1800, 1350, p_doll)
    render_to_file(cams["Cam_Eye_Living_Kitchen"], 2, 1280, 960, p_eye_liv)
    render_to_file(cams["Cam_Eye_Room_F"], 2, 1280, 960, p_eye_f)

    scene.camera = cams["ortho"]
    scene.frame_set(2)

    blend_path = os.path.join(ICLOUD_OUT, "Sand_1101_Master.blend")
    glb_icloud = os.path.join(ICLOUD_OUT, "Sand_1101_Clean.glb")
    glb_repo = os.path.join(REPO_RENDERS, "Sand_1101_Clean.glb")
    obj_icloud = os.path.join(ICLOUD_OUT, "Sand_1101_Clean.obj")
    dxf_icloud = os.path.join(ICLOUD_OUT, "Sand_1101_2D_Blueprint.dxf")
    dxf_repo = os.path.join(REPO_RENDERS, "Sand_1101_2D_Blueprint.dxf")

    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    bpy.ops.export_scene.gltf(filepath=glb_icloud, export_format="GLB", export_apply=True)
    bpy.ops.wm.obj_export(filepath=obj_icloud, export_materials=True)
    write_clean_2d_dxf(dxf_icloud)

    shutil.copy2(glb_icloud, glb_repo)
    shutil.copy2(dxf_icloud, dxf_repo)
    shutil.copy2(p_after, os.path.join(ICLOUD_ROOT, "1101.png"))
    for fname in (
        "1101.png",
        "Sand_1101_TopDown_Before.png",
        "Sand_1101_Dollhouse_3D.png",
        "Sand_1101_Eye_Living_Kitchen.png",
        "Sand_1101_Eye_Room_F.png",
    ):
        src = os.path.join(REPO_RENDERS, fname)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(ICLOUD_OUT, fname))
            shutil.copy2(src, os.path.join(BRAIN_OUT, fname))

    print("SAND_1101_BLENDER_V2_COMPLETE")


if __name__ == "__main__":
    main()
