#!/usr/bin/env python3
"""Sand 1127 (SAND_4BR_INLINE Master) Ultra-HD 2D/3D Floor Plan Builder for Blender 5.3.0.

Photo & Polycam-Verified Architecture (11_25_2026.1127.blueprint.png + 34 Cleaned Photos):
  - 4-Bedroom Inline Apartment (~26'1" W x 45'3" L, 7.946m x 13.800m):
    * Right Wing (East): 4 stacked single-window bedrooms (South -> North: C, D, E, F),
      each ~12'3" x 9'8" with single East window, Full/Double white bed + bare naval-blue
      mattress, white 48"x24" desk + coral chair, and 68"x30" open wire-shelf closet alcove.
    * Left Wing (West, South -> North):
      1. SW Bathroom A: Enclosed wet room (58" walk-in shower + porcelain toilet) +
         59" double-sink cultured-marble vanity vestibule opening into the South hallway.
      2. 2-Wall Galley / Peninsula Kitchen:
         - South Back Wall: 27" White Fridge (East) + 30" 4-Burner Stove/Oven & Over-Range
           Microwave + Upper Cabinets (Center) + Narrow Counter/Cabinet (West).
         - North Peninsula Bar: Speckled granite counter + Stainless Sink + 24" Dishwasher
           + 2 Lime-Yellow/Chartreuse SCAD Bar Stools facing Living/Dining (zero pendants).
      3. Recessed West Entry Door (1-127) directly North of the kitchen peninsula.
      4. Long Central Living & Dining Room (12'4.5" W x 19'0" L):
         - 60"x30" White Rectangular Dining Table + 4 Coral Perforated Chairs (East spine).
         - Charcoal 3-Seat Sofa + Charcoal 1-Seat Armchair + White 2-Tier Rolling Media Cart (NO TV).
      5. NW Bathroom B: Open 59" double-sink vanity vestibule + enclosed wet room
         (58" walk-in shower + porcelain toilet).
  - Exact Final Product Reference Visual Standard:
    * Blender 5.3.0 EEVEE Next (AgX + AgX - Punchy, exposure=0.32, TAA=64, Raytracing + Fast GI).
    * Wide-plank N-S walnut-oak flooring + warm stone-taupe bathroom tile + white beveled wall caps.
    * Ultra-HD 2800x3360 primary overhead 3D render + 2000x2400 ortho/before + 2200x1650 dollhouse/closeup + 1600x1200 eye-level views.
"""

import math
import os
import shutil
import bpy
import bmesh
from mathutils import Vector

INCH = 0.0254
FT = 0.3048

REPO_RENDERS = "/Users/kjcornish/.gemini/antigravity/scratch/victory-village-suite/public/renders/sand-1127"
ICLOUD_ROOT = "/Users/kjcornish/Library/Mobile Documents/com~apple~CloudDocs/Victory village/Victory village sand /Sand 1st floor/Sand 1127"
ICLOUD_OUT = os.path.join(ICLOUD_ROOT, "Blender_Output")
BRAIN_OUT = "/Users/kjcornish/.gemini/antigravity/brain/5ed4c8de-cdae-4ca3-a750-e82937e9c5a0"

for d in (REPO_RENDERS, ICLOUD_OUT, BRAIN_OUT):
    os.makedirs(d, exist_ok=True)

# ---------------------------------------------------------------------------
# Verified Architectural Constants (Metric, True-Scale)
# ---------------------------------------------------------------------------
WALL_EXT_T = 0.150
WALL_INT_T = 5.0 * INCH     # 0.127 m
WALL_H_CUTAWAY = 1.65
WALL_H_KITCHEN = 2.40
DOOR_H = 80.0 * INCH        # 2.032 m
DOOR_STD_W = 34.0 * INCH    # 0.864 m
DOOR_ENTRY_W = 36.0 * INCH  # 0.914 m

LEFT_WING_W = 148.5 * INCH  # 3.772 m (12'4.5" tape-verified IMG_5742!)
BED_ROOM_W = 147.0 * INCH   # 3.734 m (12'3")
BED_ROOM_L = 116.0 * INCH   # 2.946 m (9'8")

X_WEST_OUTER = 0.000
X_WEST_IN = WALL_EXT_T                                  # 0.150
X_SPINE_W = X_WEST_IN + LEFT_WING_W                     # 3.922
X_SPINE_E = X_SPINE_W + WALL_INT_T                      # 4.049
X_EAST_IN = X_SPINE_E + BED_ROOM_W                      # 7.783
X_EAST_OUTER = X_EAST_IN + WALL_EXT_T                   # 7.933

# Vertical Y-Axis (South -> North, Total = 13.780 m / 45'2.5")
Y_SOUTH_OUTER = 0.000
Y_SOUTH_IN = WALL_EXT_T                                 # 0.150

# Left Wing Zones (South -> North):
# 1. SW Bathroom A (Tight Wall-to-Wall Shower Wet Room y=0.150..1.670, x=0.150..2.250 — FLUSH with Kitchen back wall, ZERO void!)
Y_BATHA_WET_N = 1.670                                   # Exact 5'0" (58" shower wall-to-wall, zero side gap!)
Y_BATHA_N = Y_BATHA_WET_N                               # Shared plumbing wall between Bath A Wet Room & Kitchen Back Row!
X_BATH_DIV = 2.250                                      # Tighter wet room (~6'11" E-W)
# 2. 2-Wall Galley / Peninsula Kitchen (y = 1.797 .. 4.600) — flush against Bath A, longer stove/fridge back wall!
Y_KITCH_BACK_S = Y_BATHA_N + WALL_INT_T                 # 1.797
Y_KITCH_BACK_N = Y_KITCH_BACK_S + 0.72                  # 2.517
Y_PENIN_S = 3.820
Y_PENIN_N = Y_PENIN_S + 0.780                           # 4.600 (Granite bar overhang)
# 3. Entry Door (1-127) + Long Living & Dining Room (y = 4.600 .. 11.983)
Y_ENTRY_S = 5.050
Y_ENTRY_N = Y_ENTRY_S + DOOR_ENTRY_W                    # 5.964
Y_BATHB_S = 11.983
# 4. NW Bathroom B (Tight Wall-to-Wall Shower Wet Room y=12.110..13.630, x=0.150..2.250; Vertical East Vanity Corridor)
Y_BATHB_WET_S = 12.110                                  # Exact 5'0" (58" shower wall-to-wall, zero side gap!)
Y_NORTH_IN = 13.630
Y_NORTH_OUTER = Y_NORTH_IN + WALL_EXT_T                 # 13.780

# Right Wing 4 Stacked Bedrooms (South -> North: C, D, E, F)
YC_0 = 1.350
YC_1 = YC_0 + BED_ROOM_L                                # 4.296
YD_0 = YC_1 + WALL_INT_T                                # 4.423
YD_1 = YD_0 + BED_ROOM_L                                # 7.369
YE_0 = YD_1 + WALL_INT_T                                # 7.496
YE_1 = YE_0 + BED_ROOM_L                                # 10.442
YF_0 = YE_1 + WALL_INT_T                                # 10.569
YF_1 = Y_NORTH_IN                                       # 13.630 (10'0.5")

UNIT_CX = 0.5 * (X_WEST_OUTER + X_EAST_OUTER)           # 3.967
UNIT_CY = 0.5 * (Y_SOUTH_OUTER + Y_NORTH_OUTER)         # 6.890


# ---------------------------------------------------------------------------
# Scene Reset & Final Product Reference Materials (Exact Sand 1101/1102 Standard)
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


def make_mat(name, rgba, roughness=0.72, metallic=0.0, alpha=1.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.diffuse_color = (rgba[0], rgba[1], rgba[2], alpha)
    mat.metallic = metallic
    mat.roughness = roughness
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (rgba[0], rgba[1], rgba[2], 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Alpha" in bsdf.inputs:
            bsdf.inputs["Alpha"].default_value = alpha
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.24
    return mat


def make_wood_lvp_mat(name="Mat_GrayOak_LVP"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.diffuse_color = (0.24, 0.145, 0.085, 1.0)
    mat.roughness = 0.42
    nt = mat.node_tree
    nodes, links = nt.nodes, nt.links
    bsdf = nodes.get("Principled BSDF")
    tex_coord = nodes.new("ShaderNodeTexCoord")

    map_plank = nodes.new("ShaderNodeMapping")
    map_plank.inputs["Rotation"].default_value = (0.0, 0.0, math.radians(90.0))
    brick = nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.inputs["Scale"].default_value = 1.6
    brick.inputs["Brick Width"].default_value = 1.8
    brick.inputs["Row Height"].default_value = 0.24
    brick.inputs["Mortar Size"].default_value = 0.005
    brick.inputs["Mortar Smooth"].default_value = 0.65
    brick.inputs["Color1"].default_value = (0.82, 0.82, 0.82, 1.0)
    brick.inputs["Color2"].default_value = (0.48, 0.48, 0.48, 1.0)
    brick.inputs["Mortar"].default_value = (0.05, 0.05, 0.05, 1.0)

    map_grain = nodes.new("ShaderNodeMapping")
    map_grain.inputs["Scale"].default_value = (16.0, 1.2, 1.0)
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 5.0
    noise.inputs["Detail"].default_value = 10.0
    noise.inputs["Roughness"].default_value = 0.65

    mul_plank = nodes.new("ShaderNodeMath"); mul_plank.operation = "MULTIPLY"; mul_plank.inputs[1].default_value = 0.55
    mul_grain = nodes.new("ShaderNodeMath"); mul_grain.operation = "MULTIPLY"; mul_grain.inputs[1].default_value = 0.45
    add_tone = nodes.new("ShaderNodeMath"); add_tone.operation = "ADD"
    mul_seam = nodes.new("ShaderNodeMath"); mul_seam.operation = "MULTIPLY"; mul_seam.inputs[1].default_value = 0.38
    sub_seam = nodes.new("ShaderNodeMath"); sub_seam.operation = "SUBTRACT"; sub_seam.use_clamp = True

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.14
    ramp.color_ramp.elements[0].color = (0.13, 0.075, 0.042, 1.0)
    mid = ramp.color_ramp.elements.new(0.52)
    mid.color = (0.24, 0.145, 0.085, 1.0)
    ramp.color_ramp.elements[2].position = 0.88
    ramp.color_ramp.elements[2].color = (0.34, 0.215, 0.13, 1.0)

    bump_grain = nodes.new("ShaderNodeMath"); bump_grain.operation = "MULTIPLY"; bump_grain.inputs[1].default_value = 0.35
    bump_height = nodes.new("ShaderNodeMath"); bump_height.operation = "SUBTRACT"
    bump = nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.15; bump.inputs["Distance"].default_value = 0.01

    links.new(tex_coord.outputs["Object"], map_plank.inputs["Vector"])
    links.new(map_plank.outputs["Vector"], brick.inputs["Vector"])
    links.new(tex_coord.outputs["Object"], map_grain.inputs["Vector"])
    links.new(map_grain.outputs["Vector"], noise.inputs["Vector"])
    links.new(brick.outputs["Color"], mul_plank.inputs[0])
    links.new(noise.outputs["Fac"], mul_grain.inputs[0])
    links.new(mul_plank.outputs["Value"], add_tone.inputs[0])
    links.new(mul_grain.outputs["Value"], add_tone.inputs[1])
    links.new(brick.outputs["Factor"], mul_seam.inputs[0])
    links.new(add_tone.outputs["Value"], sub_seam.inputs[0])
    links.new(mul_seam.outputs["Value"], sub_seam.inputs[1])
    links.new(sub_seam.outputs["Value"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(noise.outputs["Fac"], bump_grain.inputs[0])
    links.new(bump_grain.outputs["Value"], bump_height.inputs[0])
    links.new(brick.outputs["Factor"], bump_height.inputs[1])
    links.new(bump_height.outputs["Value"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Roughness"].default_value = 0.42
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.35
    return mat


def make_bath_stone_mat(name="Mat_Bath_Stone_LVP"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.diffuse_color = (0.50, 0.44, 0.38, 1.0)
    mat.roughness = 0.46
    nt = mat.node_tree
    nodes, links = nt.nodes, nt.links
    bsdf = nodes.get("Principled BSDF")
    tex_coord = nodes.new("ShaderNodeTexCoord")
    brick = nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.inputs["Scale"].default_value = 2.4
    brick.inputs["Brick Width"].default_value = 0.9
    brick.inputs["Row Height"].default_value = 0.9
    brick.inputs["Mortar Size"].default_value = 0.008
    brick.inputs["Mortar Smooth"].default_value = 0.45
    brick.inputs["Color1"].default_value = (0.54, 0.48, 0.42, 1.0)
    brick.inputs["Color2"].default_value = (0.47, 0.41, 0.35, 1.0)
    brick.inputs["Mortar"].default_value = (0.35, 0.30, 0.26, 1.0)
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 14.0
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Roughness"].default_value = 0.6
    mix_col = nodes.new("ShaderNodeMix"); mix_col.data_type = "RGBA"; mix_col.blend_type = "OVERLAY"; mix_col.inputs[0].default_value = 0.16
    bump = nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.08; bump.inputs["Distance"].default_value = 0.008
    links.new(tex_coord.outputs["Object"], brick.inputs["Vector"])
    links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    links.new(brick.outputs["Color"], mix_col.inputs[6])
    links.new(noise.outputs["Color"], mix_col.inputs[7])
    links.new(mix_col.outputs[2], bsdf.inputs["Base Color"])
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Roughness"].default_value = 0.46
    return mat


def make_granite_mat(name="Mat_SaltPepper_Granite"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.diffuse_color = (0.42, 0.41, 0.39, 1.0)
    mat.roughness = 0.32
    nt = mat.node_tree
    nodes, links = nt.nodes, nt.links
    bsdf = nodes.get("Principled BSDF")
    tex_coord = nodes.new("ShaderNodeTexCoord")
    vor = nodes.new("ShaderNodeTexVoronoi"); vor.inputs["Scale"].default_value = 110.0
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.24; ramp.color_ramp.elements[0].color = (0.14, 0.14, 0.14, 1.0)
    ramp.color_ramp.elements[1].position = 0.72; ramp.color_ramp.elements[1].color = (0.62, 0.60, 0.57, 1.0)
    links.new(tex_coord.outputs["Object"], vor.inputs["Vector"])
    links.new(vor.outputs["Distance"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.32
    return mat


def make_marble_vein_mat(name="Mat_Cultured_Marble"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.diffuse_color = (0.76, 0.75, 0.73, 1.0)
    mat.roughness = 0.24
    nt = mat.node_tree
    nodes, links = nt.nodes, nt.links
    bsdf = nodes.get("Principled BSDF")
    tex_coord = nodes.new("ShaderNodeTexCoord")
    wave = nodes.new("ShaderNodeTexWave"); wave.inputs["Scale"].default_value = 2.5; wave.inputs["Distortion"].default_value = 6.0
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25; ramp.color_ramp.elements[0].color = (0.64, 0.63, 0.61, 1.0)
    ramp.color_ramp.elements[1].position = 0.78; ramp.color_ramp.elements[1].color = (0.88, 0.87, 0.85, 1.0)
    links.new(tex_coord.outputs["Object"], wave.inputs["Vector"])
    links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.24
    return mat


def create_materials():
    return {
        "wall_body": make_mat("Mat_Wall_Cream", (0.80, 0.75, 0.67, 1.0), roughness=0.78),
        "wall_cap": make_mat("Mat_Wall_Cap_White", (0.96, 0.96, 0.95, 1.0), roughness=0.50),
        "studio_backdrop": make_mat("Mat_Studio_Backdrop", (0.91, 0.90, 0.89, 1.0), roughness=0.90),
        "floor_wood": make_wood_lvp_mat(),
        "floor_bath_wood": make_bath_stone_mat("Mat_Bath_Stone_LVP"),
        "window_glass": make_mat("Mat_Window_Glass", (0.44, 0.76, 0.94, 1.0), roughness=0.14),
        "window_frame": make_mat("Mat_Window_Frame", (0.86, 0.87, 0.88, 1.0), roughness=0.40),
        "door_leaf": make_mat("Mat_Door_White", (0.91, 0.90, 0.87, 1.0), roughness=0.40),
        "furn_white": make_mat("Mat_Furniture_White", (0.91, 0.90, 0.87, 1.0), roughness=0.36),
        "furn_trim": make_mat("Mat_Furniture_Trim", (0.62, 0.58, 0.53, 1.0), roughness=0.45),
        "cabinet_seam": make_mat("Mat_Cabinet_Seam", (0.62, 0.58, 0.53, 1.0), roughness=0.45),
        "metal_frame": make_mat("Mat_Gunmetal_Steel", (0.28, 0.30, 0.33, 1.0), roughness=0.30, metallic=0.65),
        "navy_mattress": make_mat("Mat_Navy_Mattress", (0.025, 0.078, 0.25, 1.0), roughness=0.62),
        "mattress_piping": make_mat("Mat_Navy_Mattress_Trim", (0.015, 0.05, 0.17, 1.0), roughness=0.58),
        "charcoal_sofa": make_mat("Mat_Charcoal_Sofa", (0.11, 0.11, 0.125, 1.0), roughness=0.84),
        "charcoal_sofa_cushion": make_mat("Mat_Charcoal_Sofa_Cushion", (0.17, 0.17, 0.19, 1.0), roughness=0.82),
        "coral_chair": make_mat("Mat_Coral_Chair", (0.76, 0.105, 0.04, 1.0), roughness=0.36),
        "lime_barstool": make_mat("Mat_Lime_BarStool", (0.78, 0.18, 0.08, 1.0), roughness=0.36),
        "granite": make_granite_mat(),
        "stainless": make_mat("Mat_Brushed_Stainless", (0.72, 0.75, 0.79, 1.0), roughness=0.20, metallic=0.86),
        "stove_dark": make_mat("Mat_Appliance_BlackGlass", (0.05, 0.05, 0.07, 1.0), roughness=0.14, metallic=0.2),
        "appliance_white": make_mat("Mat_Appliance_White", (0.93, 0.94, 0.95, 1.0), roughness=0.22),
        "marble_vanity": make_marble_vein_mat(),
        "porcelain": make_mat("Mat_Porcelain_White", (0.95, 0.95, 0.95, 1.0), roughness=0.14),
        "shower_acrylic": make_mat("Mat_Shower_Fiberglass", (0.92, 0.92, 0.90, 1.0), roughness=0.24),
        "mirror_glass": make_mat("Mat_Mirror_Chrome", (0.78, 0.83, 0.87, 1.0), roughness=0.06, metallic=0.92),
        "wire_shelf": make_mat("Mat_Wire_Shelf", (0.28, 0.30, 0.33, 1.0), roughness=0.32, metallic=0.65),
        "basin_shadow": make_mat("Mat_Basin_Shadow", (0.18, 0.19, 0.21, 1.0), roughness=0.25, metallic=0.5),
    }


# ---------------------------------------------------------------------------
# Geometry Helpers (Beveled + WeightedNormal)
# ---------------------------------------------------------------------------
def add_box(name, x0, x1, y0, y1, z0, z1, mat, col, parent=None, bevel=0.0, bevel_segs=3):
    cx, cy, cz = 0.5 * (x0 + x1), 0.5 * (y0 + y1), z0
    sx, sy, sz = max(0.002, x1 - x0), max(0.002, y1 - y0), max(0.002, z1 - z0)
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z = (v.co.z + 0.5) * sz
    did_bevel = False
    if bevel > 0.0:
        safe_bevel = min(bevel, sx * 0.32, sy * 0.32, sz * 0.32)
        if safe_bevel > 0.0005:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=safe_bevel, segments=bevel_segs, profile=0.5, affect="EDGES")
            for f in bm.faces:
                f.smooth = True
            did_bevel = True
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = (cx, cy, cz)
    if mat:
        obj.data.materials.append(mat)
        obj.color = mat.diffuse_color
    col.objects.link(obj)
    if did_bevel:
        mod = obj.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
        mod.keep_sharp = False
    if parent:
        obj.parent = parent
    return obj


def add_cylinder(name, cx, cy, z0, radius, height, segs, mat, col, parent=None):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius, radius2=radius, depth=height)
    for v in bm.verts:
        v.co.z += height * 0.5
    for f in bm.faces:
        f.smooth = len(f.verts) == 4
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = (cx, cy, z0)
    if mat:
        obj.data.materials.append(mat)
        obj.color = mat.diffuse_color
    col.objects.link(obj)
    if parent:
        obj.parent = parent
    return obj


def add_wall_segment(name, x0, x1, y0, y1, mats, col, z0=0.0, h=WALL_H_CUTAWAY, cap=True):
    w_obj = add_box(name, x0, x1, y0, y1, z0, z0 + h, mats["wall_body"], col)
    if cap:
        sx, sy = 0.5 * (x1 - x0), 0.5 * (y1 - y0)
        add_box(name + "_Cap", -sx - 0.004, sx + 0.004, -sy - 0.004, sy + 0.004, h - 0.03, h + 0.006, mats["wall_cap"], col, parent=w_obj, bevel=0.004)
    return w_obj


def add_window_unit(name, x0, x1, y0, y1, mats, col, sill_z=0.55, head_z=WALL_H_CUTAWAY):
    add_wall_segment(name + "_Apron", x0, x1, y0, y1, mats, col, z0=0.0, h=sill_z, cap=False)
    add_box(name + "_Frame", x0, x1, y0, y1, sill_z, sill_z + 0.05, mats["window_frame"], col, bevel=0.004)
    cx, cy = 0.5 * (x0 + x1), 0.5 * (y0 + y1)
    if (x1 - x0) > (y1 - y0):
        add_box(name + "_Glass", x0 + 0.02, x1 - 0.02, cy - 0.035, cy + 0.035, sill_z + 0.05, head_z, mats["window_glass"], col)
    else:
        add_box(name + "_Glass", cx - 0.035, cx + 0.035, y0 + 0.02, y1 - 0.02, sill_z + 0.05, head_z, mats["window_glass"], col)


def add_door_assembly(name, hinge_x, hinge_y, open_dir_x, open_dir_y, leaf_len, swing_angle_deg, mats, col):
    leaf_t = 0.045
    leaf_h = min(DOOR_H, WALL_H_CUTAWAY - 0.02)
    mesh = bpy.data.meshes.new(name + "_Leaf_mesh")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x = (v.co.x + 0.5) * leaf_len
        v.co.y *= leaf_t
        v.co.z = (v.co.z + 0.5) * leaf_h
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.004, segments=2, profile=0.5, affect="EDGES")
    for f in bm.faces:
        f.smooth = True
    bm.to_mesh(mesh)
    bm.free()
    leaf = bpy.data.objects.new(name + "_Leaf", mesh)
    leaf.location = (hinge_x, hinge_y, 0.0)
    base_angle = math.atan2(open_dir_y, open_dir_x)
    leaf.rotation_euler = (0.0, 0.0, base_angle + math.radians(swing_angle_deg))
    leaf.data.materials.append(mats["door_leaf"])
    leaf.color = mats["door_leaf"].diffuse_color
    col.objects.link(leaf)
    mod = leaf.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
    mod.keep_sharp = False
    add_box(name + "_PanelInset", 0.12, leaf_len - 0.12, -leaf_t * 0.5 - 0.004, leaf_t * 0.5 + 0.004, 0.16, leaf_h - 0.14, mats["furn_trim"], col, parent=leaf, bevel=0.003)
    add_box(name + "_Handle", leaf_len - 0.13, leaf_len - 0.05, -leaf_t * 0.5 - 0.035, leaf_t * 0.5 + 0.035, 0.90, 0.94, mats["stainless"], col, parent=leaf, bevel=0.004)


# ---------------------------------------------------------------------------
# Architectural Shell (Sand 1127 4BR Inline)
# ---------------------------------------------------------------------------
def build_architecture_shell(mats, col):
    add_box("Studio_Backdrop_Plane", -4.5, 13.0, -3.5, 17.5, -0.04, -0.002, mats["studio_backdrop"], col)

    # Floors: Wide-plank walnut-oak across Common/Hallway/Kitchen/Bedrooms + Compact Stone-Taupe only inside Bath A & B alcoves
    add_box("Floor_Left_Common_Wood", X_WEST_IN, X_SPINE_E, Y_SOUTH_IN, Y_NORTH_IN, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Right_Bedrooms_Wood", X_SPINE_E, X_EAST_IN, YC_0, Y_NORTH_IN, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Bath_A_Wet_Stone", X_WEST_IN, X_BATH_DIV + WALL_INT_T, Y_SOUTH_IN, Y_BATHA_WET_N + WALL_INT_T, -0.075, 0.002, mats["floor_bath_wood"], col)
    add_box("Floor_Bath_A_Vanity_Stone", X_BATH_DIV, X_SPINE_W, Y_SOUTH_IN, Y_BATHA_WET_N + 0.25, -0.075, 0.002, mats["floor_bath_wood"], col)
    add_box("Floor_Bath_B_Wet_Stone", X_WEST_IN, X_BATH_DIV + WALL_INT_T, Y_BATHB_WET_S - WALL_INT_T, Y_NORTH_IN, -0.075, 0.002, mats["floor_bath_wood"], col)
    add_box("Floor_Bath_B_Vanity_Stone", X_BATH_DIV, X_SPINE_W, Y_BATHB_WET_S - 0.25, Y_NORTH_IN, -0.075, 0.002, mats["floor_bath_wood"], col)

    # Exterior Perimeter
    # South Exterior Wall (Bath A South + East setback under Bedroom C)
    add_wall_segment("Wall_South_BathA", X_WEST_OUTER, X_SPINE_E, Y_SOUTH_OUTER, Y_SOUTH_IN, mats, col)
    add_wall_segment("Wall_South_BedC_Setback", X_SPINE_W, X_EAST_OUTER, YC_0 - WALL_EXT_T, YC_0, mats, col)
    add_wall_segment("Wall_East_BathA_Lower", X_SPINE_W, X_SPINE_E, Y_SOUTH_OUTER, YC_0, mats, col)

    # North Exterior Wall (Bath B + Bedroom F)
    add_wall_segment("Wall_North_Main", X_WEST_OUTER, X_EAST_OUTER, Y_NORTH_IN, Y_NORTH_OUTER, mats, col)

    # West Exterior Wall (with Recessed Entry Door 1-127 at y = 5.82 .. 6.734)
    add_wall_segment("Wall_West_Lower", X_WEST_OUTER, X_WEST_IN, Y_SOUTH_OUTER, Y_ENTRY_S, mats, col)
    add_wall_segment("Wall_West_Upper", X_WEST_OUTER, X_WEST_IN, Y_ENTRY_N, Y_NORTH_OUTER, mats, col)
    add_door_assembly("Door_Front_Entry_1103", X_WEST_IN, Y_ENTRY_N, 0, -1, DOOR_ENTRY_W, 65, mats, col)
    # Short entry foyer framing stub wall (seen on right of IMG_5767 & left of IMG_5762!)
    add_wall_segment("Wall_Entry_Nib_N", X_WEST_IN, X_WEST_IN + 0.56, Y_ENTRY_N + 0.12, Y_ENTRY_N + 0.12 + WALL_INT_T, mats, col)

    # East Exterior Wall (4 Single Bedroom Windows: C, D, E, F)
    win_h_span = 0.953  # 37.5" single_std
    cur_y = YC_0 - WALL_EXT_T
    for code, (y0, y1) in [("C", (YC_0, YC_1)), ("D", (YD_0, YD_1)), ("E", (YE_0, YE_1)), ("F", (YF_0, YF_1))]:
        yc_mid = 0.5 * (y0 + y1)
        wy0, wy1 = yc_mid - 0.5 * win_h_span, yc_mid + 0.5 * win_h_span
        add_wall_segment(f"Wall_East_{code}_S", X_EAST_IN, X_EAST_OUTER, cur_y, wy0, mats, col)
        add_window_unit(f"Win_Room{code}_East", X_EAST_IN, X_EAST_OUTER, wy0, wy1, mats, col)
        cur_y = wy1
    add_wall_segment("Wall_East_Top", X_EAST_IN, X_EAST_OUTER, cur_y, Y_NORTH_OUTER, mats, col)

    # Right Wing Bedroom Dividers (C/D, D/E, E/F)
    add_wall_segment("Wall_Div_C_D", X_SPINE_E, X_EAST_IN, YC_1, YD_0, mats, col)
    add_wall_segment("Wall_Div_D_E", X_SPINE_E, X_EAST_IN, YD_1, YE_0, mats, col)
    add_wall_segment("Wall_Div_E_F", X_SPINE_E, X_EAST_IN, YE_1, YF_0, mats, col)

    # Central N-S Spine Wall + Alternating Bedroom Doors & Open Wire-Shelf Closets
    # CRITICAL CLEARANCE: Room F door MUST be on SOUTH end (y=10.71..11.57) so it opens into open hallway, NEVER behind Bath B's vanity!
    closet_depth = 30.0 * INCH
    closet_span = 68.0 * INCH
    bed_specs = [
        ("C", YC_0, YC_1, "north_door"),
        ("D", YD_0, YD_1, "north_door"),
        ("E", YE_0, YE_1, "south_door"),
        ("F", YF_0, YF_1, "south_door"),
    ]
    spine_cur = YC_0
    for code, y0, y1, hand in bed_specs:
        if hand == "north_door":
            d1 = y1 - 0.14
            d0 = d1 - DOOR_STD_W
            add_wall_segment(f"Wall_Spine_Pre_{code}", X_SPINE_W, X_SPINE_E, spine_cur, d0, mats, col)
            add_door_assembly(f"Door_Room_{code}", X_SPINE_E, d1, 0, -1, DOOR_STD_W, 55, mats, col)
            add_wall_segment(f"Wall_Closet_Wing_{code}", X_SPINE_E, X_SPINE_E + closet_depth, y0 + closet_span, y0 + closet_span + WALL_INT_T, mats, col)
            spine_cur = d1
        else:
            d0 = y0 + 0.14
            d1 = d0 + DOOR_STD_W
            add_wall_segment(f"Wall_Spine_Pre_{code}", X_SPINE_W, X_SPINE_E, spine_cur, d0, mats, col)
            add_door_assembly(f"Door_Room_{code}", X_SPINE_E, d0, 0, 1, DOOR_STD_W, -55, mats, col)
            add_wall_segment(f"Wall_Closet_Wing_{code}", X_SPINE_E, X_SPINE_E + closet_depth, y1 - closet_span - WALL_INT_T, y1 - closet_span, mats, col)
            spine_cur = d1
    add_wall_segment("Wall_Spine_Top", X_SPINE_W, X_SPINE_E, spine_cur, Y_NORTH_IN, mats, col)

    # ---- SW BATHROOM A (FLUSH SHARED WALL WITH KITCHEN — ZERO VOID BETWEEN KITCHEN & BATH A!) ----
    # Shared wall separates Bath A Wet Room (South y=0.15..1.67) directly from Kitchen Back Wall (North y=1.797..2.517), running x=0.15..2.72
    add_wall_segment("Wall_Kitchen_Back_South", X_WEST_IN, 2.72, Y_BATHA_WET_N, Y_KITCH_BACK_S, mats, col, h=WALL_H_KITCHEN)
    # Tight Bath A Wet Room East Divider Wall + Door (x = 2.25, y = 0.15 .. 1.67)
    ba_dy0 = Y_SOUTH_IN + 0.42
    ba_dy1 = ba_dy0 + DOOR_STD_W
    add_wall_segment("Wall_BathA_Div_S", X_BATH_DIV, X_BATH_DIV + WALL_INT_T, Y_SOUTH_IN, ba_dy0, mats, col)
    add_wall_segment("Wall_BathA_Div_N", X_BATH_DIV, X_BATH_DIV + WALL_INT_T, ba_dy1, Y_BATHA_WET_N, mats, col)
    add_door_assembly("Door_Bath_A_Wet", X_BATH_DIV, ba_dy1, 0, -1, DOOR_STD_W, -24, mats, col)
    # Short step-stool nib wall on East side framing Bath A vertical vanity corridor
    add_wall_segment("Wall_BathA_Vanity_NibN", X_SPINE_W - 0.62, X_SPINE_W, Y_BATHA_WET_N + 0.18, Y_BATHA_WET_N + 0.18 + WALL_INT_T, mats, col)

    # ---- NW BATHROOM B (EXACT N-S MIRROR — WALL-TO-WALL 58" SHOWER WET ROOM + VERTICAL EAST VANITY CORRIDOR) ----
    add_wall_segment("Wall_BathB_Wet_S", X_WEST_IN, X_BATH_DIV + WALL_INT_T, Y_BATHB_WET_S - WALL_INT_T, Y_BATHB_WET_S, mats, col)
    bb_dy1 = Y_NORTH_IN - 0.42
    bb_dy0 = bb_dy1 - DOOR_STD_W
    add_wall_segment("Wall_BathB_Div_S", X_BATH_DIV, X_BATH_DIV + WALL_INT_T, Y_BATHB_WET_S, bb_dy0, mats, col)
    add_wall_segment("Wall_BathB_Div_N", X_BATH_DIV, X_BATH_DIV + WALL_INT_T, bb_dy1, Y_NORTH_IN, mats, col)
    add_door_assembly("Door_Bath_B_Wet", X_BATH_DIV, bb_dy0, 0, 1, DOOR_STD_W, 24, mats, col)
    add_wall_segment("Wall_BathB_Vanity_NibS", X_SPINE_W - 0.62, X_SPINE_W, Y_BATHB_WET_S - 0.30, Y_BATHB_WET_S - 0.30 + WALL_INT_T, mats, col)


# ---------------------------------------------------------------------------
# Fixed 2-Wall Galley/Peninsula Kitchen & Bathroom A/B Fixtures
# ---------------------------------------------------------------------------
def build_fixtures(mats, col):
    # Bedroom Wire Closet Shelves (Alternating: C/D/F South closet; E North closet)
    shelf_depth = 16.0 * INCH
    closet_span = 65.0 * INCH
    for code, y0, y1, hand in [
        ("C", YC_0, YC_1, "north_door"),
        ("D", YD_0, YD_1, "north_door"),
        ("E", YE_0, YE_1, "south_door"),
        ("F", YF_0, YF_1, "south_door"),
    ]:
        sy0 = (y0 + 0.05) if hand == "north_door" else (y1 - closet_span - 0.05)
        add_box(f"Closet_Shelf_{code}", X_SPINE_E + 0.02, X_SPINE_E + shelf_depth, sy0, sy0 + closet_span, 1.48, 1.52, mats["wire_shelf"], col)

    # ---- 2-WALL GALLEY / PENINSULA KITCHEN (Verified IMG_5767, 5768, 5769) ----
    ctr_h = 34.5 * INCH  # 0.876 m
    # 1. Back Wall (y = Y_KITCH_BACK_S .. Y_KITCH_BACK_N, longer run: West Cabinet -> 30" Stove/Microwave -> Counter -> 29" White Fridge)
    x_wcab0, x_wcab1 = X_WEST_IN, X_WEST_IN + 0.70
    x_stv0, x_stv1 = x_wcab1, x_wcab1 + 30.0 * INCH
    x_ecab0, x_ecab1 = x_stv1, x_stv1 + 0.30
    x_fr0, x_fr1 = x_ecab1 + 0.03, x_ecab1 + 0.03 + 29.0 * INCH

    add_box("Kitchen_Back_WestCab_Base", x_wcab0, x_wcab1, Y_KITCH_BACK_S, Y_KITCH_BACK_N, 0.0, ctr_h - 0.04, mats["furn_white"], col, bevel=0.006)
    add_box("Kitchen_Back_WestCab_Granite", x_wcab0, x_wcab1, Y_KITCH_BACK_S, Y_KITCH_BACK_N + 0.02, ctr_h - 0.04, ctr_h, mats["granite"], col, bevel=0.008)
    add_box("Kitchen_Back_UpperCab_W", x_wcab0, x_wcab1, Y_KITCH_BACK_S, Y_KITCH_BACK_S + 0.34, ctr_h + 0.50, ctr_h + 1.28, mats["furn_white"], col, bevel=0.006)
    add_box("Kitchen_Back_EastCab_Base", x_ecab0, x_ecab1, Y_KITCH_BACK_S, Y_KITCH_BACK_N, 0.0, ctr_h - 0.04, mats["furn_white"], col, bevel=0.006)
    add_box("Kitchen_Back_EastCab_Granite", x_ecab0, x_ecab1, Y_KITCH_BACK_S, Y_KITCH_BACK_N + 0.02, ctr_h - 0.04, ctr_h, mats["granite"], col, bevel=0.008)
    add_box("Kitchen_Back_UpperCab_E", x_ecab0, x_ecab1, Y_KITCH_BACK_S, Y_KITCH_BACK_S + 0.34, ctr_h + 0.50, ctr_h + 1.28, mats["furn_white"], col, bevel=0.006)

    # 30" 4-Burner Stove + Over-Range Microwave + Upper Cabinet (facing North toward peninsula!)
    add_box("Kitchen_Stove_Body", x_stv0, x_stv1, Y_KITCH_BACK_S, Y_KITCH_BACK_N, 0.0, ctr_h + 0.01, mats["appliance_white"], col, bevel=0.008)
    add_box("Kitchen_Stove_BackPanel", x_stv0, x_stv1, Y_KITCH_BACK_S, Y_KITCH_BACK_S + 0.10, ctr_h + 0.01, ctr_h + 0.24, mats["appliance_white"], col, bevel=0.006)
    for bx in (x_stv0 + 0.21, x_stv1 - 0.21):
        for by in (Y_KITCH_BACK_S + 0.24, Y_KITCH_BACK_N - 0.18):
            add_cylinder(f"Stove_Burner_{bx:.2f}_{by:.2f}", bx, by, ctr_h + 0.01, 0.088, 0.012, 24, mats["stove_dark"], col)
    mw_z0, mw_z1 = ctr_h + 0.50, ctr_h + 0.50 + 16.5 * INCH
    add_box("Kitchen_OverRange_Microwave", x_stv0, x_stv1, Y_KITCH_BACK_S, Y_KITCH_BACK_S + 16.0 * INCH, mw_z0, mw_z1, mats["appliance_white"], col, bevel=0.008)
    add_box("Kitchen_Upper_Cabinet_Stove", x_stv0, x_stv1, Y_KITCH_BACK_S, Y_KITCH_BACK_S + 12.5 * INCH, mw_z1 + 0.01, mw_z1 + 15.0 * INCH, mats["furn_white"], col, bevel=0.008)

    # White Top-Freezer Refrigerator (East side of galley back wall, facing North!)
    add_box("Kitchen_Fridge_Body", x_fr0, x_fr1, Y_KITCH_BACK_S, Y_KITCH_BACK_S + 28.5 * INCH, 0.0, min(62.0 * INCH, WALL_H_CUTAWAY - 0.05), mats["appliance_white"], col, bevel=0.012)
    add_box("Kitchen_Fridge_Handle", x_fr1 - 0.08, x_fr1 - 0.05, Y_KITCH_BACK_S + 28.5 * INCH, Y_KITCH_BACK_S + 28.5 * INCH + 0.025, 0.72, 1.38, mats["metal_frame"], col, bevel=0.004)

    # 2. North Peninsula Bar Counter (x = X_WEST_IN .. 2.76, y = Y_PENIN_S .. Y_PENIN_N)
    px0, px1 = X_WEST_IN, 2.76
    add_box("Kitchen_Peninsula_Base", px0, px1 - 0.04, Y_PENIN_S, Y_PENIN_N - 0.24, 0.0, ctr_h - 0.04, mats["furn_white"], col, bevel=0.006)
    add_box("Kitchen_Peninsula_GraniteTop", px0, px1, Y_PENIN_S - 0.02, Y_PENIN_N, ctr_h - 0.04, ctr_h, mats["granite"], col, bevel=0.008)
    # Stainless Sink + Gooseneck Faucet in Peninsula (center-west)
    sx0, sx1 = 0.75, 1.48
    sy0, sy1 = Y_PENIN_S + 0.08, Y_PENIN_S + 0.52
    add_box("Kitchen_Sink_Rim", sx0, sx1, sy0, sy1, ctr_h, ctr_h + 0.016, mats["stainless"], col, bevel=0.006)
    mid_sx = 0.5 * (sx0 + sx1)
    add_box("Kitchen_Sink_BasinL", sx0 + 0.04, mid_sx - 0.015, sy0 + 0.04, sy1 - 0.04, ctr_h + 0.015, ctr_h + 0.019, mats["basin_shadow"], col)
    add_box("Kitchen_Sink_BasinR", mid_sx + 0.015, sx1 - 0.04, sy0 + 0.04, sy1 - 0.04, ctr_h + 0.015, ctr_h + 0.019, mats["basin_shadow"], col)
    add_cylinder("Kitchen_Sink_Faucet", mid_sx, sy1 - 0.02, ctr_h + 0.015, 0.018, 0.24, 14, mats["stainless"], col)
    add_box("Kitchen_Sink_FaucetArm", mid_sx - 0.014, mid_sx + 0.014, sy1 - 0.14, sy1 - 0.01, ctr_h + 0.23, ctr_h + 0.255, mats["stainless"], col, bevel=0.005)
    # 24" White Dishwasher next to sink on East side of peninsula
    add_box("Kitchen_Dishwasher_Front", 1.56, 2.17, Y_PENIN_S - 0.01, Y_PENIN_S + 0.02, 0.02, ctr_h - 0.05, mats["appliance_white"], col, bevel=0.004)

    # ---- BATHROOM A (SW) & BATHROOM B (NW) FIXTURES (VERTICAL EAST-WALL VANITY + WEST WET ROOM — IMG_5768, 5770, 5771, 5759, 5761) ----
    van_len, van_dep, van_h = 59.0 * INCH, 22.0 * INCH, 34.0 * INCH
    shw_d = 33.5 * INCH  # E-W depth along West back wall (0.851 m)
    shw_w = 58.0 * INCH  # N-S span of walk-in shower (1.473 m)

    def build_vanity_sink_west_facing(prefix, cx, cy, wall_x):
        add_cylinder(f"{prefix}_Rim", cx, cy, van_h, 0.20, 0.022, 28, mats["porcelain"], col)
        add_cylinder(f"{prefix}_Bowl", cx, cy, van_h + 0.014, 0.165, 0.010, 28, mats["basin_shadow"], col)
        add_cylinder(f"{prefix}_Drain", cx, cy, van_h + 0.018, 0.026, 0.008, 16, mats["stainless"], col)
        fx = wall_x - 0.08
        add_cylinder(f"{prefix}_FaucetBase", fx, cy, van_h, 0.020, 0.11, 14, mats["stainless"], col)
        add_box(f"{prefix}_FaucetSpout", fx - 0.11, fx + 0.015, cy - 0.014, cy + 0.014, van_h + 0.09, van_h + 0.115, mats["stainless"], col, bevel=0.004)

    # Bathroom A Double Vanity (IMG_5768 & 5770: runs NORTH-SOUTH along EAST wall X_SPINE_W, facing WEST opposite wet-room door!)
    va_y0, va_y1 = Y_SOUTH_IN + 0.16, Y_SOUTH_IN + 0.16 + van_len
    add_box("BathA_Vanity_Base", X_SPINE_W - van_dep, X_SPINE_W, va_y0, va_y1, 0.0, van_h - 0.04, mats["furn_white"], col, bevel=0.006)
    add_box("BathA_Vanity_MarbleTop", X_SPINE_W - van_dep - 0.015, X_SPINE_W, va_y0 - 0.01, va_y1 + 0.01, van_h - 0.04, van_h, mats["marble_vanity"], col, bevel=0.008)
    add_box("BathA_Mirror", X_SPINE_W - 0.02, X_SPINE_W, va_y0 + 0.02, va_y1 - 0.02, van_h + 0.14, WALL_H_CUTAWAY - 0.05, mats["mirror_glass"], col)
    for idx, yo in enumerate([0.40, 1.10]):
        build_vanity_sink_west_facing(f"BathA_Sink_{idx+1}", X_SPINE_W - 0.5 * van_dep, va_y0 + yo, X_SPINE_W)

    # Bathroom A Wet Room (Wall-to-wall 58" shower spanning FULL Y_SOUTH_IN..Y_BATHA_WET_N, ZERO side gaps!)
    shw_x1 = X_WEST_IN + shw_d
    add_box("BathA_Shower_Floor", X_WEST_IN + 0.02, shw_x1 - 0.04, Y_SOUTH_IN + 0.02, Y_BATHA_WET_N - 0.02, 0.0, 0.06, mats["shower_acrylic"], col)
    add_box("BathA_Shower_CurbE_ADA", shw_x1 - 0.05, shw_x1, Y_SOUTH_IN, Y_BATHA_WET_N, 0.0, 0.03, mats["porcelain"], col, bevel=0.005)
    add_box("BathA_ADA_GrabBar_W", X_WEST_IN + 0.03, X_WEST_IN + 0.08, Y_SOUTH_IN + 0.25, Y_BATHA_WET_N - 0.25, 0.92, 0.96, mats["stainless"], col)
    add_box("BathA_ADA_GrabBar_S", X_WEST_IN + 0.15, shw_x1 - 0.10, Y_SOUTH_IN + 0.03, Y_SOUTH_IN + 0.08, 0.92, 0.96, mats["stainless"], col)
    add_box("BathA_Shower_BackW", X_WEST_IN, X_WEST_IN + 0.03, Y_SOUTH_IN, Y_BATHA_WET_N, 0.06, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_box("BathA_Shower_BackS", X_WEST_IN, shw_x1, Y_SOUTH_IN, Y_SOUTH_IN + 0.03, 0.06, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_box("BathA_Shower_BackN", X_WEST_IN, shw_x1, Y_BATHA_WET_N - 0.03, Y_BATHA_WET_N, 0.06, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_box("BathA_Shower_Drain", X_WEST_IN + 0.5 * shw_d - 0.05, X_WEST_IN + 0.5 * shw_d + 0.05, 0.5 * (Y_SOUTH_IN + Y_BATHA_WET_N) - 0.05, 0.5 * (Y_SOUTH_IN + Y_BATHA_WET_N) + 0.05, 0.06, 0.066, mats["metal_frame"], col)
    tx = 1.52
    add_box("BathA_Toilet_Tank", tx - 0.23, tx + 0.23, Y_SOUTH_IN + 0.02, Y_SOUTH_IN + 0.23, 0.0, 0.72, mats["porcelain"], col, bevel=0.012)
    add_cylinder("BathA_Toilet_SeatRim", tx, Y_SOUTH_IN + 0.43, 0.36, 0.195, 0.045, 28, mats["porcelain"], col)
    add_cylinder("BathA_Toilet_BowlInner", tx, Y_SOUTH_IN + 0.43, 0.37, 0.135, 0.040, 24, mats["basin_shadow"], col)

    # Bathroom B Double Vanity (IMG_5761: runs NORTH-SOUTH along EAST wall X_SPINE_W, facing WEST opposite wet-room door!)
    vb_y1 = Y_NORTH_IN - 0.16
    vb_y0 = vb_y1 - van_len
    add_box("BathB_Vanity_Base", X_SPINE_W - van_dep, X_SPINE_W, vb_y0, vb_y1, 0.0, van_h - 0.04, mats["furn_white"], col, bevel=0.006)
    add_box("BathB_Vanity_MarbleTop", X_SPINE_W - van_dep - 0.015, X_SPINE_W, vb_y0 - 0.01, vb_y1 + 0.01, van_h - 0.04, van_h, mats["marble_vanity"], col, bevel=0.008)
    add_box("BathB_Mirror", X_SPINE_W - 0.02, X_SPINE_W, vb_y0 + 0.02, vb_y1 - 0.02, van_h + 0.14, WALL_H_CUTAWAY - 0.05, mats["mirror_glass"], col)
    for idx, yo in enumerate([0.40, 1.10]):
        build_vanity_sink_west_facing(f"BathB_Sink_{idx+1}", X_SPINE_W - 0.5 * van_dep, vb_y0 + yo, X_SPINE_W)

    # Bathroom B Wet Room (Wall-to-wall 58" shower spanning FULL Y_BATHB_WET_S..Y_NORTH_IN, ZERO side gaps!)
    add_box("BathB_Shower_Floor", X_WEST_IN + 0.02, shw_x1 - 0.04, Y_BATHB_WET_S + 0.02, Y_NORTH_IN - 0.02, 0.0, 0.06, mats["shower_acrylic"], col)
    add_box("BathB_Shower_CurbE_ADA", shw_x1 - 0.05, shw_x1, Y_BATHB_WET_S, Y_NORTH_IN, 0.0, 0.03, mats["porcelain"], col, bevel=0.005)
    add_box("BathB_ADA_GrabBar_W", X_WEST_IN + 0.03, X_WEST_IN + 0.08, Y_BATHB_WET_S + 0.25, Y_NORTH_IN - 0.25, 0.92, 0.96, mats["stainless"], col)
    add_box("BathB_ADA_GrabBar_N", X_WEST_IN + 0.15, shw_x1 - 0.10, Y_NORTH_IN - 0.08, Y_NORTH_IN - 0.03, 0.92, 0.96, mats["stainless"], col)
    add_box("BathB_Shower_BackW", X_WEST_IN, X_WEST_IN + 0.03, Y_BATHB_WET_S, Y_NORTH_IN, 0.06, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_box("BathB_Shower_BackS", X_WEST_IN, shw_x1, Y_BATHB_WET_S, Y_BATHB_WET_S + 0.03, 0.06, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_box("BathB_Shower_BackN", X_WEST_IN, shw_x1, Y_NORTH_IN - 0.03, Y_NORTH_IN, 0.06, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_box("BathB_Shower_Drain", X_WEST_IN + 0.5 * shw_d - 0.05, X_WEST_IN + 0.5 * shw_d + 0.05, 0.5 * (Y_BATHB_WET_S + Y_NORTH_IN) - 0.05, 0.5 * (Y_BATHB_WET_S + Y_NORTH_IN) + 0.05, 0.06, 0.066, mats["metal_frame"], col)
    add_box("BathB_Toilet_Tank", tx - 0.23, tx + 0.23, Y_NORTH_IN - 0.23, Y_NORTH_IN - 0.02, 0.0, 0.72, mats["porcelain"], col, bevel=0.012)
    add_cylinder("BathB_Toilet_SeatRim", tx, Y_NORTH_IN - 0.43, 0.36, 0.195, 0.045, 28, mats["porcelain"], col)
    add_cylinder("BathB_Toilet_BowlInner", tx, Y_NORTH_IN - 0.43, 0.37, 0.135, 0.040, 24, mats["basin_shadow"], col)


# ---------------------------------------------------------------------------
# Movable Clean Furniture Generators (Including New Bar Stools & 1-Seat Armchair!)
# ---------------------------------------------------------------------------
def build_bed_asset(name, mats, col):
    w, l = 54.5 * INCH, 80.0 * INCH
    deck_h, hb_h, mat_h = 22.0 * INCH, 46.5 * INCH, 8.5 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_Platform", -w * 0.5, w * 0.5, -l * 0.5, l * 0.5, 0.08, deck_h, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_Headboard", -w * 0.5, w * 0.5, -l * 0.5, -l * 0.5 + 0.07, 0.0, hb_h, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_HeadboardCap", -w * 0.5 - 0.008, w * 0.5 + 0.008, -l * 0.5 - 0.005, -l * 0.5 + 0.075, hb_h - 0.03, hb_h + 0.01, mats["furn_trim"], col, parent=root, bevel=0.005)
    add_box(name + "_Footboard", -w * 0.5, w * 0.5, l * 0.5 - 0.05, l * 0.5, 0.0, deck_h + 0.08, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_NavyMattress", -w * 0.46, w * 0.46, -l * 0.5 + 0.08, l * 0.5 - 0.06, deck_h, deck_h + mat_h - 0.012, mats["navy_mattress"], col, parent=root, bevel=0.025)
    add_box(name + "_NavyMattressPiping", -w * 0.452, w * 0.452, -l * 0.5 + 0.088, l * 0.5 - 0.068, deck_h + mat_h - 0.018, deck_h + mat_h, mats["mattress_piping"], col, parent=root, bevel=0.012)
    return root


def build_desk_asset(name, mats, col):
    w, d, h = 48.0 * INCH, 24.0 * INCH, 31.0 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_EdgeBand", -w * 0.5 - 0.006, w * 0.5 + 0.006, -d * 0.5 - 0.006, d * 0.5 + 0.006, h - 0.036, h - 0.006, mats["furn_trim"], col, parent=root, bevel=0.006)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.032, h, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_LegL", -w * 0.5 + 0.02, -w * 0.5 + 0.065, -d * 0.5 + 0.02, d * 0.5 - 0.02, 0.0, h - 0.035, mats["metal_frame"], col, parent=root, bevel=0.004)
    add_box(name + "_LegR", w * 0.5 - 0.065, w * 0.5 - 0.02, -d * 0.5 + 0.02, d * 0.5 - 0.02, 0.0, h - 0.035, mats["metal_frame"], col, parent=root, bevel=0.004)
    return root


def build_chair_asset(name, mats, col):
    w, d, h, seat_h = 18.0 * INCH, 20.0 * INCH, 31.5 * INCH, 18.0 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_Seat", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, seat_h - 0.045, seat_h, mats["coral_chair"], col, parent=root, bevel=0.012)
    add_box(name + "_Back", -w * 0.48, w * 0.48, -d * 0.5, -d * 0.5 + 0.055, seat_h, h, mats["coral_chair"], col, parent=root, bevel=0.012)
    for lx in (-w * 0.42, w * 0.42):
        for ly in (-d * 0.42, d * 0.42):
            add_cylinder(f"{name}_Leg_{lx:.2f}_{ly:.2f}", lx, ly, 0.0, 0.015, seat_h - 0.04, 14, mats["metal_frame"], col, parent=root)
    return root


def build_bar_stool_asset(name, mats, col):
    """SCAD Lime-Yellow/Chartreuse Bar Stool (Verified IMG_5767, ~18"W x 18"D x 38"H, 29" seat)."""
    w, d, seat_h, back_h = 18.0 * INCH, 18.0 * INCH, 29.0 * INCH, 38.5 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_Seat", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, seat_h - 0.04, seat_h, mats["lime_barstool"], col, parent=root, bevel=0.014)
    add_box(name + "_Back", -w * 0.48, w * 0.48, -d * 0.5, -d * 0.5 + 0.05, seat_h, back_h, mats["lime_barstool"], col, parent=root, bevel=0.012)
    for lx in (-w * 0.42, w * 0.42):
        for ly in (-d * 0.42, d * 0.42):
            add_cylinder(f"{name}_Leg_{lx:.2f}_{ly:.2f}", lx, ly, 0.0, 0.013, seat_h - 0.04, 12, mats["stainless"], col, parent=root)
    return root


def build_sofa_asset(name, mats, col):
    w, d = 80.0 * INCH, 32.5 * INCH
    arm_h, seat_h, back_h = 23.5 * INCH, 17.5 * INCH, 29.0 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_Base", -w * 0.5 + 0.14, w * 0.5 - 0.14, -d * 0.5 + 0.14, d * 0.5, 0.05, seat_h - 0.09, mats["charcoal_sofa"], col, parent=root, bevel=0.010)
    seat_span = (w - 0.28) / 3.0
    for idx in range(3):
        cx0 = -w * 0.5 + 0.14 + idx * seat_span + 0.008
        cx1 = -w * 0.5 + 0.14 + (idx + 1) * seat_span - 0.008
        add_box(f"{name}_SeatCushion_{idx+1}", cx0, cx1, -d * 0.5 + 0.17, d * 0.5 + 0.01, seat_h - 0.09, seat_h, mats["charcoal_sofa_cushion"], col, parent=root, bevel=0.022)
        add_box(f"{name}_BackCushion_{idx+1}", cx0, cx1, -d * 0.5 + 0.14, -d * 0.5 + 0.26, seat_h, back_h - 0.02, mats["charcoal_sofa_cushion"], col, parent=root, bevel=0.022)
    add_box(name + "_Back", -w * 0.5, w * 0.5, -d * 0.5, -d * 0.5 + 0.15, 0.05, back_h, mats["charcoal_sofa"], col, parent=root, bevel=0.015)
    add_box(name + "_ArmL", -w * 0.5, -w * 0.5 + 0.14, -d * 0.5, d * 0.5, 0.05, arm_h, mats["charcoal_sofa"], col, parent=root, bevel=0.015)
    add_box(name + "_ArmR", w * 0.5 - 0.14, w * 0.5, -d * 0.5, d * 0.5, 0.05, arm_h, mats["charcoal_sofa"], col, parent=root, bevel=0.015)
    return root


def build_armchair_asset(name, mats, col):
    """SCAD 1-Seat Charcoal Armchair (Verified IMG_5762, ~34"W x 32.5"D x 29"H)."""
    w, d = 34.0 * INCH, 32.5 * INCH
    arm_h, seat_h, back_h = 23.5 * INCH, 17.5 * INCH, 29.0 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_Base", -w * 0.5 + 0.13, w * 0.5 - 0.13, -d * 0.5 + 0.13, d * 0.5, 0.05, seat_h - 0.09, mats["charcoal_sofa"], col, parent=root, bevel=0.010)
    add_box(name + "_SeatCushion", -w * 0.5 + 0.14, w * 0.5 - 0.14, -d * 0.5 + 0.17, d * 0.5 + 0.01, seat_h - 0.09, seat_h, mats["charcoal_sofa_cushion"], col, parent=root, bevel=0.022)
    add_box(name + "_BackCushion", -w * 0.5 + 0.14, w * 0.5 - 0.14, -d * 0.5 + 0.14, -d * 0.5 + 0.26, seat_h, back_h - 0.02, mats["charcoal_sofa_cushion"], col, parent=root, bevel=0.022)
    add_box(name + "_Back", -w * 0.5, w * 0.5, -d * 0.5, -d * 0.5 + 0.14, 0.05, back_h, mats["charcoal_sofa"], col, parent=root, bevel=0.015)
    add_box(name + "_ArmL", -w * 0.5, -w * 0.5 + 0.13, -d * 0.5, d * 0.5, 0.05, arm_h, mats["charcoal_sofa"], col, parent=root, bevel=0.015)
    add_box(name + "_ArmR", w * 0.5 - 0.13, w * 0.5, -d * 0.5, d * 0.5, 0.05, arm_h, mats["charcoal_sofa"], col, parent=root, bevel=0.015)
    return root


def build_media_stand_asset(name, mats, col):
    w, d, h = 59.5 * INCH, 17.75 * INCH, 20.5 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_EdgeBand", -w * 0.5 - 0.006, w * 0.5 + 0.006, -d * 0.5 - 0.006, d * 0.5 + 0.006, h - 0.034, h - 0.004, mats["furn_trim"], col, parent=root, bevel=0.006)
    add_box(name + "_TopShelf", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.03, h, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_LowShelf", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, 0.14, 0.17, mats["metal_frame"], col, parent=root, bevel=0.004)
    for lx in (-w * 0.46, w * 0.46):
        for ly in (-d * 0.42, d * 0.42):
            add_cylinder(f"{name}_Post_{lx:.2f}_{ly:.2f}", lx, ly, 0.0, 0.02, h - 0.03, 14, mats["metal_frame"], col, parent=root)
    return root


def build_dining_table_asset(name, mats, col):
    w, d, h = 60.0 * INCH, 30.0 * INCH, 30.0 * INCH  # Verified 60" tape IMG_5743!
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_EdgeBand", -w * 0.5 - 0.006, w * 0.5 + 0.006, -d * 0.5 - 0.006, d * 0.5 + 0.006, h - 0.038, h - 0.005, mats["furn_trim"], col, parent=root, bevel=0.006)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.035, h, mats["furn_white"], col, parent=root, bevel=0.008)
    for lx in (-w * 0.45, w * 0.45):
        for ly in (-d * 0.42, d * 0.42):
            add_cylinder(f"{name}_Leg_{lx:.2f}_{ly:.2f}", lx, ly, 0.0, 0.022, h - 0.035, 14, mats["metal_frame"], col, parent=root)
    return root


def set_pose_keyframe(obj, frame, x, y, rot_deg):
    obj.location = (x, y, 0.0)
    obj.rotation_euler = (0.0, 0.0, math.radians(rot_deg))
    obj.keyframe_insert(data_path="location", frame=frame)
    obj.keyframe_insert(data_path="rotation_euler", frame=frame)


def build_movable_furniture(mats, col):
    # Right Wing 4 Stacked Bedrooms (C, D, E, F) — Alternating Hands Verified from IMG_5763, 5772, 5774, 5776 & Polycam!
    # D & F: Door North, Closet South, Bed South (headboard East), Desk North
    # E: Mirrored! Door South, Closet North, Bed North (headboard East), Desk South
    # C: Door North, Closet South, Bed SE corner (headboard South), Desk South foreground
    for code, y0, y1, hand in [
        ("C", YC_0, YC_1, "c_south_hb"),
        ("D", YD_0, YD_1, "north_door"),
        ("E", YE_0, YE_1, "south_door"),
        ("F", YF_0, YF_1, "south_door"),
    ]:
        bed = build_bed_asset(f"Bed_Room_{code}", mats, col)
        dsk = build_desk_asset(f"Desk_Room_{code}", mats, col)
        chr_ = build_chair_asset(f"Chair_Room_{code}", mats, col)
        if hand == "c_south_hb":
            set_pose_keyframe(bed, 1, X_EAST_IN - 0.74, y0 + 1.04, 0)
            set_pose_keyframe(dsk, 1, X_EAST_IN - 2.15, y0 + 0.34, 180)
            set_pose_keyframe(chr_, 1, X_EAST_IN - 2.10, y0 + 0.78, 168)
            set_pose_keyframe(bed, 2, X_EAST_IN - 0.74, y0 + 1.04, 0)
            set_pose_keyframe(dsk, 2, X_EAST_IN - 2.15, y0 + 0.34, 180)
            set_pose_keyframe(chr_, 2, X_EAST_IN - 2.15, y0 + 0.76, 180)
        elif hand == "north_door":
            # D: Door North -> Bed South (headboard East), Desk pushed East against North wall clear of door!
            set_pose_keyframe(bed, 1, X_EAST_IN - 1.04, y0 + 0.74, 90)
            set_pose_keyframe(dsk, 1, X_EAST_IN - 1.15, y1 - 0.34, 0)
            set_pose_keyframe(chr_, 1, X_EAST_IN - 1.12, y1 - 0.78, 12)
            set_pose_keyframe(bed, 2, X_EAST_IN - 1.04, y0 + 0.74, 90)
            set_pose_keyframe(dsk, 2, X_EAST_IN - 1.15, y1 - 0.34, 0)
            set_pose_keyframe(chr_, 2, X_EAST_IN - 1.15, y1 - 0.76, 0)
        else:
            # E & F: Door South -> Bed North (headboard East), Desk pushed East against South wall clear of door!
            set_pose_keyframe(bed, 1, X_EAST_IN - 1.04, y1 - 0.74, 90)
            set_pose_keyframe(dsk, 1, X_EAST_IN - 1.15, y0 + 0.34, 180)
            set_pose_keyframe(chr_, 1, X_EAST_IN - 1.12, y0 + 0.78, 168)
            set_pose_keyframe(bed, 2, X_EAST_IN - 1.04, y1 - 0.74, 90)
            set_pose_keyframe(dsk, 2, X_EAST_IN - 1.15, y0 + 0.34, 180)
            set_pose_keyframe(chr_, 2, X_EAST_IN - 1.15, y0 + 0.76, 180)

    # Common Living, Dining & Peninsula Bar Stools — FULL 50" CLEAR WALKWAY ALONG BEDROOM SPINE (ZERO DOOR BLOCKAGE!)
    sofa = build_sofa_asset("Sofa_Living", mats, col)
    armchair = build_armchair_asset("Armchair_Living", mats, col)
    media = build_media_stand_asset("MediaStand_Living", mats, col)
    dining = build_dining_table_asset("DiningTable_Common", mats, col)
    dc1, dc2, dc3, dc4 = [build_chair_asset(f"DiningChair_{i}", mats, col) for i in range(1, 5)]
    bs1 = build_bar_stool_asset("BarStool_1", mats, col)
    bs2 = build_bar_stool_asset("BarStool_2", mats, col)
    bs3 = build_bar_stool_asset("BarStool_3", mats, col)

    # Frame 1 (As-Scanned) & Frame 2 (Clean Standard) — Dining table centered at x=2.35, y=6.35 (clear of ALL bedroom doors!)
    for fr, ang in [(1, 8), (2, 0)]:
        set_pose_keyframe(sofa, fr, 1.95, 9.20, 90)
        set_pose_keyframe(armchair, fr, 1.35, 10.95, 180)
        set_pose_keyframe(media, fr, X_WEST_IN + 0.25, 9.20, -90)
        set_pose_keyframe(dining, fr, 2.38, 6.45, 90)
        set_pose_keyframe(dc1, fr, 1.92, 6.05, -90 + ang)
        set_pose_keyframe(dc2, fr, 1.92, 6.85, -90 - ang)
        set_pose_keyframe(dc3, fr, 2.38, 5.42, -ang)
        set_pose_keyframe(dc4, fr, 2.38, 7.48, 180 - ang)
        set_pose_keyframe(bs1, fr, 0.92, Y_PENIN_N + 0.24, 180 - ang)
        set_pose_keyframe(bs2, fr, 1.56, Y_PENIN_N + 0.24, 180)
        set_pose_keyframe(bs3, fr, 2.20, Y_PENIN_N + 0.24, 180 + ang)


# ---------------------------------------------------------------------------
# EEVEE Next Raytracing + Fast GI + AgX Punchy Studio Lighting & Cameras
# ---------------------------------------------------------------------------
def aim_camera_at(cam_obj, target):
    direction = Vector(target) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def setup_cameras_and_lighting(col):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Punchy"
    scene.view_settings.exposure = 0.32
    scene.view_settings.gamma = 1.0

    scene.eevee.taa_render_samples = 64
    scene.eevee.use_raytracing = True
    scene.eevee.use_fast_gi = True
    scene.eevee.fast_gi_quality = 1.0
    scene.eevee.fast_gi_ray_count = 4
    scene.eevee.fast_gi_step_count = 12
    scene.eevee.fast_gi_distance = 1.6
    scene.eevee.use_shadows = True
    scene.eevee.shadow_ray_count = 4
    scene.eevee.shadow_step_count = 12
    scene.eevee.shadow_resolution_scale = 1.0

    world = bpy.data.worlds.new("Sand1103_World")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.94, 0.93, 0.92, 1.0)
        bg.inputs["Strength"].default_value = 0.72

    sun_data = bpy.data.lights.new("Sun_Main_Shadowless", type="SUN")
    sun_data.energy = 0.75
    sun_data.use_shadow = False
    sun_obj = bpy.data.objects.new("Sun_Main_Shadowless", sun_data)
    sun_obj.location = (UNIT_CX, UNIT_CY, 16.0)
    sun_obj.rotation_euler = (math.radians(4), math.radians(-3), 0.0)
    col.objects.link(sun_obj)

    top_data = bpy.data.lights.new("Area_Fill_Top_Softbox", type="AREA")
    top_data.energy = 680.0
    top_data.size = 18.0
    top_data.use_shadow = True
    top_obj = bpy.data.objects.new("Area_Fill_Top_Softbox", top_data)
    top_obj.location = (UNIT_CX, UNIT_CY, 12.5)
    aim_camera_at(top_obj, (UNIT_CX, UNIT_CY, 0.0))
    col.objects.link(top_obj)

    for lname, loc, energy in [
        ("Area_Fill_South", (UNIT_CX, -3.5, 6.5), 150.0),
        ("Area_Fill_North", (UNIT_CX, 17.5, 6.5), 150.0),
        ("Area_Fill_East", (13.0, UNIT_CY, 6.5), 165.0),
        ("Area_Fill_West", (-4.5, UNIT_CY, 6.5), 155.0),
    ]:
        ad = bpy.data.lights.new(lname, type="AREA")
        ad.energy = energy
        ad.size = 12.0
        ad.use_shadow = False
        ao = bpy.data.objects.new(lname, ad)
        ao.location = loc
        aim_camera_at(ao, (UNIT_CX, UNIT_CY, 0.8))
        col.objects.link(ao)

    cam_ov_data = bpy.data.cameras.new("Cam_Overhead_3D_Realistic")
    cam_ov_data.type = "PERSP"
    cam_ov_data.sensor_fit = "HORIZONTAL"
    cam_ov_data.lens = 46.0
    cam_ov = bpy.data.objects.new("Cam_Overhead_3D_Realistic", cam_ov_data)
    cam_ov.location = (UNIT_CX, UNIT_CY, 19.6)
    cam_ov.rotation_euler = (0.0, 0.0, 0.0)
    col.objects.link(cam_ov)

    cam_ortho_data = bpy.data.cameras.new("Cam_Ortho_TopDown")
    cam_ortho_data.type = "ORTHO"
    cam_ortho_data.ortho_scale = 15.2
    cam_ortho = bpy.data.objects.new("Cam_Ortho_TopDown", cam_ortho_data)
    cam_ortho.location = (UNIT_CX, UNIT_CY, 12.0)
    cam_ortho.rotation_euler = (0.0, 0.0, 0.0)
    col.objects.link(cam_ortho)

    cam_doll_data = bpy.data.cameras.new("Cam_Dollhouse_3D")
    cam_doll_data.lens = 34.0
    cam_doll = bpy.data.objects.new("Cam_Dollhouse_3D", cam_doll_data)
    cam_doll.location = (-5.5, -5.2, 11.6)
    aim_camera_at(cam_doll, (UNIT_CX, UNIT_CY, 0.65))
    col.objects.link(cam_doll)

    cam_fix_data = bpy.data.cameras.new("Cam_Closeup_Galley_Entry")
    cam_fix_data.lens = 28.0
    cam_fix = bpy.data.objects.new("Cam_Closeup_Galley_Entry", cam_fix_data)
    cam_fix.location = (5.2, 9.8, 5.4)
    aim_camera_at(cam_fix, (1.8, 4.4, 0.70))
    col.objects.link(cam_fix)

    eye_specs = [
        ("Cam_Eye_Living_Kitchen", (2.4, 10.6, 1.58), (1.8, 4.5, 0.85), 22.0),
        ("Cam_Eye_Galley_Kitchen", (2.9, 5.1, 1.50), (1.3, 3.4, 1.05), 22.0),
        ("Cam_Eye_Entry_1103", (0.55, 6.25, 1.52), (3.2, 7.6, 0.90), 20.0),
        ("Cam_Eye_Bedroom_D", (4.55, 5.10, 1.52), (6.8, 6.4, 0.60), 22.0),
    ]
    cams = {"overhead_3d": cam_ov, "ortho": cam_ortho, "dollhouse": cam_doll, "closeup_fix": cam_fix}
    for cname, loc, tgt, lens in eye_specs:
        cd = bpy.data.cameras.new(cname); cd.lens = lens
        co = bpy.data.objects.new(cname, cd); co.location = loc
        aim_camera_at(co, tgt); col.objects.link(co)
        cams[cname] = co

    # 2026-11-27: top-down orthographic view of each sub-room on its own (name, x0, x1, y0, y1)
    for rname, x0, x1, y0, y1 in [
        ("Common", X_WEST_IN, X_SPINE_W, Y_KITCH_BACK_S, Y_BATHB_S),
        ("Room_C", X_SPINE_E, X_EAST_IN, YC_0, YC_1),
        ("Room_D", X_SPINE_E, X_EAST_IN, YD_0, YD_1),
        ("Room_E", X_SPINE_E, X_EAST_IN, YE_0, YE_1),
        ("Room_F", X_SPINE_E, X_EAST_IN, YF_0, YF_1),
        ("Bath_A", X_WEST_IN, X_SPINE_E + 0.30, Y_SOUTH_IN, Y_BATHA_N + 0.15),
        ("Bath_B", X_WEST_IN, X_SPINE_E + 0.30, Y_BATHB_S - 0.15, Y_NORTH_IN),
    ]:
        cx, cy = 0.5 * (x0 + x1), 0.5 * (y0 + y1)
        td = bpy.data.cameras.new(f"Cam_Top_{rname}")
        td.type = "ORTHO"
        td.ortho_scale = 1.12 * max(x1 - x0, y1 - y0)
        to = bpy.data.objects.new(f"Cam_Top_{rname}", td)
        to.location = (cx, cy, 12.0)
        to.rotation_euler = (0.0, 0.0, 0.0)
        to["room_aspect"] = (x1 - x0) / (y1 - y0)
        col.objects.link(to)
        cams[f"Cam_Top_{rname}"] = to

    scene.camera = cam_ov
    return cams


def write_clean_2d_dxf(dxf_path):
    lines = ["0", "SECTION", "2", "HEADER", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES"]

    def add_rect(x0, y0, x1, y1, layer):
        pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        for i in range(4):
            a, b = pts[i], pts[(i + 1) % 4]
            lines.extend(["0", "LINE", "8", layer, "10", f"{a[0]:.4f}", "20", f"{a[1]:.4f}", "30", "0.0", "11", f"{b[0]:.4f}", "21", f"{b[1]:.4f}", "31", "0.0"])

    bpy.context.scene.frame_set(2)
    bpy.context.view_layer.update()
    for obj in bpy.data.objects:
        if obj.type != "MESH" or obj.name.endswith("_Cap") or obj.name.startswith(("Floor_", "Studio_Backdrop")):
            continue
        mat = obj.matrix_world
        xs = [(mat @ v.co).x for v in obj.data.vertices]
        ys = [(mat @ v.co).y for v in obj.data.vertices]
        if not xs:
            continue
        layer = "WALLS"
        if obj.name.startswith("Win_"): layer = "WINDOWS"
        elif obj.name.startswith("Door_"): layer = "DOORS"
        elif obj.name.startswith(("Kitchen_", "Bath", "Closet_")): layer = "FIXTURES"
        elif obj.parent or obj.name.startswith(("Bed_", "Desk_", "Chair_", "BarStool_", "Sofa_", "Armchair_", "Media", "Dining")): layer = "FURNITURE_AFTER"
        add_rect(min(xs), min(ys), max(xs), max(ys), layer)
    lines.extend(["0", "ENDSEC", "0", "EOF"])
    with open(dxf_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


def render_png(cam_obj, frame, res_x, res_y, base_path_no_ext):
    scene = bpy.context.scene
    scene.camera = cam_obj
    scene.frame_set(frame)
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    png_path = base_path_no_ext + ".png"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.filepath = png_path
    bpy.ops.render.render(write_still=True)
    return png_path


def set_viewport_shading_mode(shading_type="MATERIAL"):
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                for space in area.spaces:
                    if space.type == "VIEW_3D":
                        space.shading.type = shading_type
                        space.shading.color_type = "MATERIAL"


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

    p_poly_src = os.path.join(ICLOUD_ROOT, "11_25_2026.1127.blueprint.png")
    if os.path.exists(p_poly_src):
        shutil.copy2(p_poly_src, os.path.join(REPO_RENDERS, "polycam-blueprint.png"))

    render_jobs = [
        ("1127", cams["overhead_3d"], 2, 2800, 3360),
        ("Sand_1127_Ortho_2D", cams["ortho"], 2, 2000, 2400),
        ("Sand_1127_TopDown_Before", cams["overhead_3d"], 1, 2000, 2400),
        ("Sand_1127_Dollhouse_3D", cams["dollhouse"], 2, 2200, 1650),
        ("Sand_1127_Closeup_Galley_Entry", cams["closeup_fix"], 2, 2200, 1650),
        ("Sand_1127_Eye_Living_Kitchen", cams["Cam_Eye_Living_Kitchen"], 2, 1600, 1200),
        ("Sand_1127_Eye_Galley_Kitchen", cams["Cam_Eye_Galley_Kitchen"], 2, 1600, 1200),
        ("Sand_1127_Eye_Entry_1103", cams["Cam_Eye_Entry_1103"], 2, 1600, 1200),
        ("Sand_1127_Eye_Bedroom_D", cams["Cam_Eye_Bedroom_D"], 2, 1600, 1200),
    ]
    for rname in ("Common", "Room_C", "Room_D", "Room_E", "Room_F", "Bath_A", "Bath_B"):
        c = cams[f"Cam_Top_{rname}"]
        asp = c["room_aspect"]
        rx, ry = (1600, max(400, int(1600 / asp))) if asp >= 1 else (max(400, int(1600 * asp)), 1600)
        render_jobs.append((f"Sand_1127_Top_{rname}", c, 2, rx, ry))
    for base_name, cam, frame, rx, ry in render_jobs:
        render_png(cam, frame, rx, ry, os.path.join(REPO_RENDERS, base_name))

    shutil.copy2(os.path.join(REPO_RENDERS, "1127.png"), os.path.join(REPO_RENDERS, "Sand_1127_UltraRealistic_Overhead_3D.png"))

    # Reset camera/resolution defaults before saving .blend files
    scene.camera = cams["overhead_3d"]
    scene.frame_set(2)
    scene.render.resolution_x = 2800
    scene.render.resolution_y = 3360
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"

    for fname, mode in [
        ("Sand_1127_Master.blend", "SOLID"),
        ("Sand_1127_Colored_Textured.blend", "MATERIAL"),
        ("Sand_1127_UltraRealistic_RichColor.blend", "MATERIAL"),
    ]:
        set_viewport_shading_mode(mode)
        out_path = os.path.join(ICLOUD_OUT, fname)
        bpy.ops.wm.save_as_mainfile(filepath=out_path)
        shutil.copy2(out_path, os.path.join(ICLOUD_ROOT, fname))
    shutil.copy2(os.path.join(ICLOUD_OUT, "Sand_1127_UltraRealistic_RichColor.blend"), os.path.join(ICLOUD_OUT, "Sand_1127_Masterv2.blend"))

    glb_icloud = os.path.join(ICLOUD_OUT, "Sand_1127_Clean.glb")
    obj_icloud = os.path.join(ICLOUD_OUT, "Sand_1127_Clean.obj")
    dxf_icloud = os.path.join(ICLOUD_OUT, "Sand_1127_2D_Blueprint.dxf")
    bpy.ops.export_scene.gltf(filepath=glb_icloud, export_format="GLB", export_apply=True)
    bpy.ops.wm.obj_export(filepath=obj_icloud, export_materials=True)
    write_clean_2d_dxf(dxf_icloud)
    shutil.copy2(glb_icloud, os.path.join(REPO_RENDERS, "Sand_1127_Clean.glb"))
    shutil.copy2(dxf_icloud, os.path.join(REPO_RENDERS, "Sand_1127_2D_Blueprint.dxf"))

    print("SAND_1127_ULTRAREALISTIC_COMPLETE")


if __name__ == "__main__":
    main()
