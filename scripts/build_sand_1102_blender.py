#!/usr/bin/env python3
"""Sand 1102 Ultra-HD 2D/3D Floor Plan + Colored/Textured Builder for Blender 5.3.0.

Follows the exact Sand 1101 Final Product Reference standard:
  - 2800x3360 primary overhead 3D view (Cam_Overhead_3D_Realistic, PERSP 46mm, AgX - Punchy)
  - Blender 5.3.0 EEVEE Next Raytracing + Fast GI (quality=1.0, distance=1.6, 64-sample TAA)
  - Soft 18m overhead studio softbox + 4 shadowless perimeter fills + shadowless sun
  - Rich wide-plank walnut-oak LVP flooring + warm stone-taupe bathroom tile
  - Crisp white beveled cutaway wall caps + warm cream interior walls
  - Beveled 3D furniture with edge-trim contrast, bare deep naval-blue Twin XL mattress
  - Zero 2D floor door-swing arcs, zero counter pendant discs, zero TV/bedding/curtains/clutter

Field-Verified Sand 1102 Architecture (1st Floor Unique 1BR Corner Unit, 11'8" ceiling):
  - NW Living Room / Study Den: 11'11" x 9'6" with NW corner structural pillar bump-out,
    SW study desk nook + stub wall, open cased SE doorway (no door leaf), North window,
    2-seat charcoal loveseat (52"x32.5"), coffee table (33.75"x21.75"), 2-tier media stand,
    and 36"x24" compact study desk + SCAD coral-red chair.
  - NE Private Corner Bedroom (-1): 11'11" x 9'2" with North single window + East wide window,
    SW inward-left door (34"), SE open wire-shelf closet alcove (60"x25"), Twin XL bed
    (38.5"x84.5" frame, 36"x80" bare navy mattress), and 2-drawer dresser/nightstand.
  - SE Common Kitchen / Dining / Entry Foyer: 13'6" x 10'1" main area + 28" recessed alcoves,
    East double-wide window (74.5"), 2-person compact square pedestal bistro table (26"x26")
    with 2 SCAD coral-red chairs, South single-row recessed kitchen (East->West: 27" fridge,
    30" 4-burner stove + 30" over-range microwave + upper cabinet, 24" dishwasher, 29.5" sink
    base with single-basin stainless sink under salt-and-pepper granite), and recessed South
    front entry alcove with 36" inward-swinging front door (hinged East).
  - SW Two-Zone Bathroom (BATH-1): 12'2" x 5'2" combined (Vanity Vestibule w/ open cased East
    entrance + 59"x22" cultured-marble double-sink vanity on North wall + 34" wet-room door
    hinged East; Wet Room w/ sculpted toilet on West wall facing East + full-width 60"x32"
    white acrylic bathtub/tub-shower combo along South wall with chrome controls on East wall).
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

REPO_RENDERS = "/Users/kjcornish/.gemini/antigravity/scratch/victory-village-suite/public/renders/sand-1102"
ICLOUD_ROOT = "/Users/kjcornish/Library/Mobile Documents/com~apple~CloudDocs/Victory village/Victory village sand /Sand 1st floor/Sand 1102"
ICLOUD_OUT = os.path.join(ICLOUD_ROOT, "Blender_Output")
SCRATCH_OUT = "/Users/kjcornish/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/c9329b27-ccec-41cd-8782-c326d024db8d/scratch/1102_renders"

for d in (REPO_RENDERS, ICLOUD_OUT, SCRATCH_OUT):
    os.makedirs(d, exist_ok=True)

# ---------------------------------------------------------------------------
# Verified Architectural Constants (Metric, True-Scale)
# ---------------------------------------------------------------------------
WALL_EXT_T = 0.150
WALL_INT_T = 5.0 * INCH     # 0.127 m
WALL_H_CUTAWAY = 1.65       # Clean cutaway height matching Sand 1101 reference
WALL_H_KITCHEN = 2.40       # Full height behind Stove / Over-Range Microwave / Upper Cabinet
DOOR_H = 80.0 * INCH        # 2.032 m
DOOR_STD_W = 34.0 * INCH    # 0.864 m
DOOR_ENTRY_W = 36.0 * INCH  # 0.914 m

# X-Axis (West -> East)
X_WEST_OUTER = 0.000
X_WEST_IN = WALL_EXT_T                         # 0.150
X_BATH_E = X_WEST_IN + 1.580                   # 1.730 (62.2" clear bath width -> fits 60" tub wall-to-wall)
X_ENTRY_W = X_BATH_E + WALL_INT_T              # 1.857 (Entry alcove West wall / Living desk stub East face)
X_ENTRY_E = X_ENTRY_W + 1.180                  # 3.037 (46.5" clear entry alcove width; aligns w/ Living East wall)
X_LIV_E = X_ENTRY_E                            # 3.037 (Living Room clear width = 2.887 m / 113.7")
X_BED_W = X_LIV_E + WALL_INT_T                 # 3.164 (Bedroom West wall & Kitchen alcove West face)
X_KITCH_W = X_BED_W                            # 3.164
X_EAST_IN = X_BED_W + 2.808                    # 5.972 (Bedroom & Kitchen alcove width = 2.808 m / 110.6")
X_EAST_OUTER = X_EAST_IN + WALL_EXT_T          # 6.122 (Total exterior width = 20' 1")

# Y-Axis (South -> North)
Y_SOUTH_OUTER = 0.000
Y_SOUTH_IN = WALL_EXT_T                        # 0.150 (South interior wall of Bath, Entry & Kitchen alcoves)
Y_KITCH_FRONT = Y_SOUTH_IN + 0.700             # 0.850 (27.6" recessed kitchen/entry alcove depth)
Y_BATH_WET_N = Y_SOUTH_IN + 2.220              # 2.370 (87.4" wet room N-S = 32" tub + 55.4" clear floor)
Y_BATH_VEST_S = Y_BATH_WET_N + WALL_INT_T      # 2.497
Y_MID_S = Y_BATH_VEST_S + 1.440                # 3.937 (56.7" vanity vestibule N-S; Common main N-S = 3.087 m)
Y_MID_N = Y_MID_S + WALL_INT_T                 # 4.064 (South interior wall of Living & Bedroom)
Y_NORTH_IN = Y_MID_N + 3.630                   # 7.694 (142.9" = 11'11" Living & Bedroom N-S)
Y_NORTH_OUTER = Y_NORTH_IN + WALL_EXT_T        # 7.844 (Total exterior length = 25' 9")

UNIT_CX = 0.5 * (X_WEST_OUTER + X_EAST_OUTER)  # 3.061
UNIT_CY = 0.5 * (Y_SOUTH_OUTER + Y_NORTH_OUTER)# 3.922


# ---------------------------------------------------------------------------
# Scene Reset & Photo-Matched Material Library (Exact Sand 1101 Shaders!)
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
    """Photorealistic wide-plank walnut-oak LVP shader (exact Sand 1101 reference)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.diffuse_color = (0.24, 0.145, 0.085, 1.0)
    mat.roughness = 0.42
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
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

    mul_plank = nodes.new("ShaderNodeMath")
    mul_plank.operation = "MULTIPLY"
    mul_plank.inputs[1].default_value = 0.55

    mul_grain = nodes.new("ShaderNodeMath")
    mul_grain.operation = "MULTIPLY"
    mul_grain.inputs[1].default_value = 0.45

    add_tone = nodes.new("ShaderNodeMath")
    add_tone.operation = "ADD"

    mul_seam = nodes.new("ShaderNodeMath")
    mul_seam.operation = "MULTIPLY"
    mul_seam.inputs[1].default_value = 0.38

    sub_seam = nodes.new("ShaderNodeMath")
    sub_seam.operation = "SUBTRACT"
    sub_seam.use_clamp = True

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.14
    ramp.color_ramp.elements[0].color = (0.13, 0.075, 0.042, 1.0)
    mid = ramp.color_ramp.elements.new(0.52)
    mid.color = (0.24, 0.145, 0.085, 1.0)
    ramp.color_ramp.elements[2].position = 0.88
    ramp.color_ramp.elements[2].color = (0.34, 0.215, 0.13, 1.0)

    bump_grain = nodes.new("ShaderNodeMath")
    bump_grain.operation = "MULTIPLY"
    bump_grain.inputs[1].default_value = 0.35

    bump_height = nodes.new("ShaderNodeMath")
    bump_height.operation = "SUBTRACT"

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.15
    bump.inputs["Distance"].default_value = 0.01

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
    """Warm travertine/stone-taupe bathroom tile shader (exact Sand 1101 reference)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.diffuse_color = (0.50, 0.44, 0.38, 1.0)
    mat.roughness = 0.46
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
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

    mix_col = nodes.new("ShaderNodeMix")
    mix_col.data_type = "RGBA"
    mix_col.blend_type = "OVERLAY"
    mix_col.inputs[0].default_value = 0.16

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.08
    bump.inputs["Distance"].default_value = 0.008

    links.new(tex_coord.outputs["Object"], brick.inputs["Vector"])
    links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
    links.new(brick.outputs["Color"], mix_col.inputs[6])
    links.new(noise.outputs["Color"], mix_col.inputs[7])
    links.new(mix_col.outputs[2], bsdf.inputs["Base Color"])
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    bsdf.inputs["Roughness"].default_value = 0.46
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.25
    return mat


def make_granite_mat(name="Mat_SaltPepper_Granite"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.diffuse_color = (0.42, 0.41, 0.39, 1.0)
    mat.roughness = 0.32
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")
    tex_coord = nodes.new("ShaderNodeTexCoord")
    vor = nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 110.0
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.24
    ramp.color_ramp.elements[0].color = (0.14, 0.14, 0.14, 1.0)
    ramp.color_ramp.elements[1].position = 0.72
    ramp.color_ramp.elements[1].color = (0.62, 0.60, 0.57, 1.0)
    links.new(tex_coord.outputs["Object"], vor.inputs["Vector"])
    links.new(vor.outputs["Distance"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.32
    return mat


def make_subway_tile_mat(name="Mat_White_Subway_Tile"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.diffuse_color = (0.94, 0.94, 0.93, 1.0)
    mat.roughness = 0.25
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")
    tex_coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (6.0, 6.0, 12.0)
    brick = nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.inputs["Scale"].default_value = 2.0
    brick.inputs["Mortar Size"].default_value = 0.025
    brick.inputs["Color1"].default_value = (0.96, 0.96, 0.95, 1.0)
    brick.inputs["Color2"].default_value = (0.91, 0.91, 0.90, 1.0)
    brick.inputs["Mortar"].default_value = (0.68, 0.68, 0.66, 1.0)
    links.new(tex_coord.outputs["Object"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], brick.inputs["Vector"])
    links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.22
    return mat


def make_marble_vein_mat(name="Mat_Cultured_Marble"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.diffuse_color = (0.76, 0.75, 0.73, 1.0)
    mat.roughness = 0.24
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")
    tex_coord = nodes.new("ShaderNodeTexCoord")
    wave = nodes.new("ShaderNodeTexWave")
    wave.inputs["Scale"].default_value = 2.5
    wave.inputs["Distortion"].default_value = 6.0
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = (0.64, 0.63, 0.61, 1.0)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = (0.88, 0.87, 0.85, 1.0)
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
        "subway_tile": make_subway_tile_mat(),
        "window_glass": make_mat("Mat_Window_Glass", (0.44, 0.76, 0.94, 1.0), roughness=0.14),
        "window_frame": make_mat("Mat_Window_Frame", (0.86, 0.87, 0.88, 1.0), roughness=0.40),
        "door_leaf": make_mat("Mat_Door_White", (0.91, 0.90, 0.87, 1.0), roughness=0.40),
        "furn_white": make_mat("Mat_Furniture_White", (0.91, 0.90, 0.87, 1.0), roughness=0.36),
        # 2026-11-27 field QA: 1102 bed frame, nightstand, desk & coffee-table tops are medium walnut wood (IMG_5716, 5725, 5726, 5729), not white.
        "furn_wood": make_mat("Mat_Furniture_Walnut", (0.36, 0.215, 0.115, 1.0), roughness=0.48),
        "furn_trim": make_mat("Mat_Furniture_Trim", (0.62, 0.58, 0.53, 1.0), roughness=0.45),
        "cabinet_seam": make_mat("Mat_Cabinet_Seam", (0.62, 0.58, 0.53, 1.0), roughness=0.45),
        "metal_frame": make_mat("Mat_Gunmetal_Steel", (0.28, 0.30, 0.33, 1.0), roughness=0.30, metallic=0.65),
        "navy_mattress": make_mat("Mat_Navy_Mattress", (0.025, 0.078, 0.25, 1.0), roughness=0.62),
        "mattress_piping": make_mat("Mat_Navy_Mattress_Trim", (0.015, 0.05, 0.17, 1.0), roughness=0.58),
        "charcoal_sofa": make_mat("Mat_Charcoal_Sofa", (0.11, 0.11, 0.125, 1.0), roughness=0.84),
        "charcoal_sofa_cushion": make_mat("Mat_Charcoal_Sofa_Cushion", (0.17, 0.17, 0.19, 1.0), roughness=0.82),
        "coral_chair": make_mat("Mat_Coral_Chair", (0.76, 0.105, 0.04, 1.0), roughness=0.36),
        "granite": make_granite_mat(),
        "stainless": make_mat("Mat_Brushed_Stainless", (0.72, 0.75, 0.79, 1.0), roughness=0.20, metallic=0.86),
        "stove_dark": make_mat("Mat_Appliance_BlackGlass", (0.05, 0.05, 0.07, 1.0), roughness=0.14, metallic=0.2),
        "appliance_white": make_mat("Mat_Appliance_White", (0.93, 0.94, 0.95, 1.0), roughness=0.22),
        "marble_vanity": make_marble_vein_mat(),
        "porcelain": make_mat("Mat_Porcelain_White", (0.95, 0.95, 0.95, 1.0), roughness=0.14),
        "shower_acrylic": make_mat("Mat_Shower_Fiberglass", (0.92, 0.92, 0.90, 1.0), roughness=0.24),
        "tub_basin_inner": make_mat("Mat_Tub_Basin_Inner", (0.85, 0.86, 0.87, 1.0), roughness=0.18),
        "mirror_glass": make_mat("Mat_Mirror_Chrome", (0.78, 0.83, 0.87, 1.0), roughness=0.06, metallic=0.92),
        "wire_shelf": make_mat("Mat_Wire_Shelf", (0.28, 0.30, 0.33, 1.0), roughness=0.32, metallic=0.65),
        "basin_shadow": make_mat("Mat_Basin_Shadow", (0.18, 0.19, 0.21, 1.0), roughness=0.25, metallic=0.5),
    }


# ---------------------------------------------------------------------------
# Low-level Geometry Helpers
# ---------------------------------------------------------------------------
def add_box(name, x0, x1, y0, y1, z0, z1, mat, col, parent=None, bevel=0.0, bevel_segs=3):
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

    did_bevel = False
    if bevel > 0.0:
        safe_bevel = min(bevel, sx * 0.32, sy * 0.32, sz * 0.32)
        if safe_bevel > 0.0005:
            bmesh.ops.bevel(
                bm,
                geom=list(bm.edges),
                offset=safe_bevel,
                segments=bevel_segs,
                profile=0.5,
                affect="EDGES",
            )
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
        sx = 0.5 * (x1 - x0)
        sy = 0.5 * (y1 - y0)
        add_box(
            name + "_Cap",
            -sx - 0.004,
            sx + 0.004,
            -sy - 0.004,
            sy + 0.004,
            h - 0.03,
            h + 0.006,
            mats["wall_cap"],
            col,
            parent=w_obj,
            bevel=0.004,
        )
    return w_obj


def add_window_unit(name, x0, x1, y0, y1, mats, col, sill_z=0.55, head_z=WALL_H_CUTAWAY):
    add_wall_segment(name + "_Apron", x0, x1, y0, y1, mats, col, z0=0.0, h=sill_z, cap=False)
    add_box(name + "_Frame", x0, x1, y0, y1, sill_z, sill_z + 0.05, mats["window_frame"], col, bevel=0.004)
    cx = 0.5 * (x0 + x1)
    cy = 0.5 * (y0 + y1)
    if (x1 - x0) > (y1 - y0):
        add_box(name + "_Glass", x0 + 0.02, x1 - 0.02, cy - 0.035, cy + 0.035, sill_z + 0.05, head_z, mats["window_glass"], col)
    else:
        add_box(name + "_Glass", cx - 0.035, cx + 0.035, y0 + 0.02, y1 - 0.02, sill_z + 0.05, head_z, mats["window_glass"], col)


def add_door_assembly(name, hinge_x, hinge_y, closed_dir_x, closed_dir_y, leaf_len, swing_angle_deg, mats, col):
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
    base_angle = math.atan2(closed_dir_y, closed_dir_x)
    leaf.rotation_euler = (0.0, 0.0, base_angle + math.radians(swing_angle_deg))
    leaf.data.materials.append(mats["door_leaf"])
    leaf.color = mats["door_leaf"].diffuse_color
    col.objects.link(leaf)
    mod = leaf.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
    mod.keep_sharp = False

    # 3D raised recessed door panel inset + chrome door handles on both faces (zero 2D floor CAD arcs!)
    add_box(name + "_PanelInset", 0.12, leaf_len - 0.12, -leaf_t * 0.5 - 0.004, leaf_t * 0.5 + 0.004, 0.16, leaf_h - 0.14, mats["furn_trim"], col, parent=leaf, bevel=0.003)
    add_box(name + "_Handle", leaf_len - 0.13, leaf_len - 0.05, -leaf_t * 0.5 - 0.035, leaf_t * 0.5 + 0.035, 0.90, 0.94, mats["stainless"], col, parent=leaf, bevel=0.004)


# ---------------------------------------------------------------------------
# Architectural Shell (Field-Verified Sand 1102 1BR Corner Unit)
# ---------------------------------------------------------------------------
def build_architecture_shell(mats, col):
    # Seamless studio ground plane catching soft outer perimeter drop-shadow halo
    add_box("Studio_Backdrop_Plane", -4.5, 11.0, -4.0, 12.5, -0.04, -0.002, mats["studio_backdrop"], col)

    # Floors (Wide-plank walnut-oak LVP in Living, Bedroom, Common, Entry + warm stone-taupe tile in Bath)
    add_box("Floor_Living_Wood", X_WEST_IN, X_LIV_E + WALL_INT_T, Y_MID_S, Y_NORTH_IN, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Bedroom_Wood", X_BED_W, X_EAST_IN, Y_MID_S, Y_NORTH_IN, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Common_Kitchen_Wood", X_ENTRY_W, X_EAST_IN, Y_SOUTH_IN, Y_MID_S + WALL_INT_T, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Bath_Stone", X_WEST_IN, X_ENTRY_W, Y_SOUTH_IN, Y_MID_S, -0.08, 0.0, mats["floor_bath_wood"], col)

    # ---- WEST EXTERIOR WALL ----
    add_wall_segment("Wall_West_Main", X_WEST_OUTER, X_WEST_IN, Y_SOUTH_OUTER, Y_NORTH_OUTER, mats, col)

    # NW Corner Structural Pillar Bump-Out inside Living Room (18" W x 16" D)
    pillar_w = 18.0 * INCH  # 0.457 m
    pillar_d = 16.0 * INCH  # 0.406 m
    add_wall_segment("Wall_NW_Pillar_BumpOut", X_WEST_IN, X_WEST_IN + pillar_w, Y_NORTH_IN - pillar_d, Y_NORTH_IN, mats, col)

    # ---- NORTH EXTERIOR WALL (Living Window + Bedroom North Window) ----
    win_std_w = 37.5 * INCH  # 0.953 m
    w_liv_n0 = X_WEST_IN + 1.20
    w_liv_n1 = w_liv_n0 + win_std_w
    w_bed_n0 = X_BED_W + 0.45
    w_bed_n1 = w_bed_n0 + win_std_w

    add_wall_segment("Wall_North_01", X_WEST_OUTER, w_liv_n0, Y_NORTH_IN, Y_NORTH_OUTER, mats, col)
    add_window_unit("Win_Living_North", w_liv_n0, w_liv_n1, Y_NORTH_IN, Y_NORTH_OUTER, mats, col)
    add_wall_segment("Wall_North_02", w_liv_n1, w_bed_n0, Y_NORTH_IN, Y_NORTH_OUTER, mats, col)
    add_window_unit("Win_Bedroom_North", w_bed_n0, w_bed_n1, Y_NORTH_IN, Y_NORTH_OUTER, mats, col)
    add_wall_segment("Wall_North_03", w_bed_n1, X_EAST_OUTER, Y_NORTH_IN, Y_NORTH_OUTER, mats, col)

    # ---- EAST EXTERIOR WALL (Common Double-Wide Window 74.5" + Bedroom Wide Window 58") ----
    win_comm_h = 74.5 * INCH  # 1.892 m
    win_bed_e_h = 58.0 * INCH # 1.473 m
    w_comm_y0 = Y_KITCH_FRONT + 0.65
    w_comm_y1 = w_comm_y0 + win_comm_h
    w_bed_ey0 = Y_MID_N + 1.38
    w_bed_ey1 = w_bed_ey0 + win_bed_e_h

    add_wall_segment("Wall_East_01", X_EAST_IN, X_EAST_OUTER, Y_SOUTH_OUTER, w_comm_y0, mats, col)
    add_window_unit("Win_Common_East", X_EAST_IN, X_EAST_OUTER, w_comm_y0, w_comm_y1, mats, col)
    add_wall_segment("Wall_East_02", X_EAST_IN, X_EAST_OUTER, w_comm_y1, w_bed_ey0, mats, col)
    add_window_unit("Win_Bedroom_East", X_EAST_IN, X_EAST_OUTER, w_bed_ey0, w_bed_ey1, mats, col)
    add_wall_segment("Wall_East_03", X_EAST_IN, X_EAST_OUTER, w_bed_ey1, Y_NORTH_OUTER, mats, col)

    # ---- SOUTH EXTERIOR WALL (Bath Wet Room + Front Entry Door 36" + Kitchen Row Backing Wall) ----
    # Entry door (36" W) in Entry Alcove, hinged on East jamb, swinging inward (+Y toward East)
    ed1 = X_ENTRY_E - 0.10
    ed0 = ed1 - DOOR_ENTRY_W
    add_wall_segment("Wall_South_Bath_EntryL", X_WEST_OUTER, ed0, Y_SOUTH_OUTER, Y_SOUTH_IN, mats, col)
    add_door_assembly("Door_Front_Entry", ed1, Y_SOUTH_IN, -1, 0, DOOR_ENTRY_W, -62, mats, col)
    add_wall_segment("Wall_South_EntryR_KitchW", ed1, X_KITCH_W + 1.36, Y_SOUTH_OUTER, Y_SOUTH_IN, mats, col)

    # Clean cutaway South Kitchen backing wall (flush at WALL_H_CUTAWAY so overhead perimeter is razor-clean!)
    x_stv0 = X_KITCH_W + 29.5 * INCH + 24.0 * INCH  # 4.523 m
    x_stv1 = x_stv0 + 30.0 * INCH                   # 5.285 m
    add_wall_segment("Wall_South_Kitchen_StoveBack", x_stv0 - 0.01, x_stv1 + 0.01, Y_SOUTH_OUTER, Y_SOUTH_IN, mats, col, h=WALL_H_CUTAWAY)
    add_wall_segment("Wall_South_Kitchen_FridgeBack", x_stv1 + 0.01, X_EAST_OUTER, Y_SOUTH_OUTER, Y_SOUTH_IN, mats, col)
    # Clean entry threshold plate flush with South exterior wall
    add_box("Entry_Door_Threshold", ed0, ed1, Y_SOUTH_OUTER + 0.01, Y_SOUTH_IN, -0.02, 0.012, mats["window_frame"], col, bevel=0.003)
    # White subway-tile backsplash along kitchen south wall above counter (0.88 .. 1.40 m)
    add_box("Kitchen_Subway_Backsplash", X_KITCH_W + 0.01, x_stv1, Y_SOUTH_IN, Y_SOUTH_IN + 0.014, 0.88, 1.40, mats["subway_tile"], col)

    # Short vertical divider wall between Entry Alcove (West) and Kitchen Alcove (East)
    add_wall_segment("Wall_Kitchen_Entry_Div", X_ENTRY_E, X_KITCH_W, Y_SOUTH_IN, Y_KITCH_FRONT, mats, col)

    # ---- INTERIOR LIVING / BEDROOM SPINE WALL ----
    add_wall_segment("Wall_Living_Bedroom_Div", X_LIV_E, X_BED_W, Y_MID_S, Y_NORTH_IN, mats, col)

    # ---- HORIZONTAL MID-UNIT PARTITION (Separates Bath/Common South from Living/Bedroom North) ----
    # 1. Living Room Desk Nook South Wall (x = X_WEST_IN .. X_ENTRY_W) + short vertical Desk Nook wing wall
    add_wall_segment("Wall_Mid_Bath_LivingNook", X_WEST_IN, X_ENTRY_W, Y_MID_S, Y_MID_N, mats, col)
    add_wall_segment("Wall_Living_Desk_Wing", X_BATH_E, X_ENTRY_W, Y_MID_N, Y_MID_N + 0.72, mats, col)
    # 2. Short West pier at Living Room open cased entrance (43" open doorway x = 1.92 .. 3.037, NO door leaf!)
    #    (X_ENTRY_W = 1.857 .. X_LIV_E = 3.037 gives 1.18m / 46.5" wide open cased archway; add 0.06m casing stub)
    add_wall_segment("Wall_Living_Entry_CasingW", X_ENTRY_W, X_ENTRY_W + 0.06, Y_MID_S, Y_MID_N, mats, col)

    # 3. Bedroom South Wall: SW Bedroom Door (34", hinged West, swings inward +Y) + SE Closet Back Wall + Closet Wing
    bd0 = X_BED_W + 0.08
    bd1 = bd0 + DOOR_STD_W
    add_wall_segment("Wall_Mid_Bed_DoorPre", X_BED_W, bd0, Y_MID_S, Y_MID_N, mats, col)
    add_door_assembly("Door_Bedroom_1", bd0, Y_MID_N, 1, 0, DOOR_STD_W, 58, mats, col)
    add_wall_segment("Wall_Mid_Bed_ClosetBack", bd1, X_EAST_IN, Y_MID_S, Y_MID_N, mats, col)
    # Bedroom SE Closet Wing Wall (25" deep, 60" wide closet alcove along East/South)
    closet_w = 60.0 * INCH  # 1.524 m
    closet_d = 25.0 * INCH  # 0.635 m
    x_cl_wing_e = X_EAST_IN - closet_w
    add_wall_segment("Wall_Bed_Closet_Wing", x_cl_wing_e - WALL_INT_T, x_cl_wing_e, Y_MID_N, Y_MID_N + closet_d, mats, col)

    # ---- BATHROOM (BATH-1) WALLS ----
    # Shared vertical wall between Bath Wet Room (West) and Entry Alcove / Common (East)
    # Runs from South wall up to bottom of Bath Vanity Vestibule open cased doorway (y = Y_BATH_VEST_S + 0.14)
    bath_open_y0 = Y_BATH_VEST_S
    bath_open_y1 = Y_MID_S - 0.58  # 0.86 m (34") clean open cased entrance; stub cleanly flanks the 22" vanity!
    add_wall_segment("Wall_Bath_East_Lower", X_BATH_E, X_ENTRY_W, Y_SOUTH_IN, bath_open_y0, mats, col)
    add_wall_segment("Wall_Bath_East_UpperStub", X_BATH_E, X_ENTRY_W, bath_open_y1, Y_MID_S, mats, col)

    # Horizontal Wet Room Wall + 34" Door (hinged on East jamb, swings inward South into Wet Room!)
    bw_d1 = X_BATH_E - 0.08
    bw_d0 = bw_d1 - DOOR_STD_W
    add_wall_segment("Wall_Bath_Wet_DivL", X_WEST_IN, bw_d0, Y_BATH_WET_N, Y_BATH_VEST_S, mats, col)
    add_wall_segment("Wall_Bath_Wet_DivR", bw_d1, X_BATH_E, Y_BATH_WET_N, Y_BATH_VEST_S, mats, col)
    add_door_assembly("Door_Bath_Wet", bw_d1, Y_BATH_WET_N, -1, 0, DOOR_STD_W, 56, mats, col)


# ---------------------------------------------------------------------------
# Fixed Kitchen (Single-Row Facing North) & Bathroom (Vanity + Bathtub) Fixtures
# ---------------------------------------------------------------------------
def build_fixtures(mats, col):
    # ---- Bedroom Wire Closet Shelf (SE Alcove along South Wall) ----
    closet_w = 60.0 * INCH
    shelf_d = 16.0 * INCH
    add_box(
        "Closet_Shelf_Bedroom",
        X_EAST_IN - closet_w + 0.04,
        X_EAST_IN - 0.04,
        Y_MID_N + 0.02,
        Y_MID_N + shelf_d,
        1.48,
        1.52,
        mats["wire_shelf"],
        col,
    )

    # ---- SINGLE-ROW RECESSED KITCHEN ALONG SOUTH WALL (Facing North +Y) ----
    # Order West -> East (x = X_KITCH_W 3.164 .. X_EAST_IN 5.972 = 2.808 m / 110.6"):
    #   1. Sink Base 2-Door Cabinet (29.5" = 0.750 m): 3.164 .. 3.914 (Single-Basin Stainless Sink + Granite)
    #   2. Built-In White Dishwasher (24.0" = 0.610 m): 3.914 .. 4.524 (Under Granite Countertop)
    #   3. 4-Burner Electric Stove / Oven (30.0" = 0.762 m): 4.524 .. 5.286 (+ Over-Range Microwave + Upper Cab)
    #   4. Top-Freezer White Refrigerator (27.0" = 0.686 m): 5.286 .. 5.972 (Doors facing North +Y)
    ctr_h = 34.5 * INCH  # 0.876 m
    y0 = Y_SOUTH_IN
    y1 = Y_KITCH_FRONT   # 0.850 m (27.6" counter depth)

    x_snk0, x_snk1 = X_KITCH_W, X_KITCH_W + 29.5 * INCH
    x_dw0, x_dw1 = x_snk1, x_snk1 + 24.0 * INCH
    x_stv0, x_stv1 = x_dw1, x_dw1 + 30.0 * INCH
    x_fr0, x_fr1 = x_stv1, X_EAST_IN

    # 1. Sink Base Cabinet + Continuous Salt-and-Pepper Granite Countertop (Sink + Dishwasher)
    add_box("Kitchen_Sink_Base", x_snk0 + 0.005, x_snk1, y0 + 0.01, y1 - 0.02, 0.0, ctr_h - 0.04, mats["furn_white"], col, bevel=0.006)
    add_box("Kitchen_Granite_Top", x_snk0, x_dw1, y0, y1 + 0.01, ctr_h - 0.04, ctr_h, mats["granite"], col, bevel=0.008)
    for hx in (0.5 * (x_snk0 + x_snk1) - 0.05, 0.5 * (x_snk0 + x_snk1) + 0.05):
        add_box(f"Kitchen_Pull_{hx:.2f}", hx - 0.01, hx + 0.01, y1 - 0.01, y1 + 0.015, 0.62, 0.74, mats["stainless"], col, bevel=0.003)

    # Single-Basin Brushed Stainless Steel Kitchen Sink + Gooseneck Faucet (Faucet on South edge, facing North!)
    sx0, sx1 = x_snk0 + 0.09, x_snk1 - 0.09
    sy0, sy1 = y0 + 0.11, y1 - 0.09
    mid_sx = 0.5 * (sx0 + sx1)
    add_box("Kitchen_Sink_Rim", sx0, sx1, sy0, sy1, ctr_h, ctr_h + 0.016, mats["stainless"], col, bevel=0.006)
    add_box("Kitchen_Sink_Basin", sx0 + 0.045, sx1 - 0.045, sy0 + 0.045, sy1 - 0.045, ctr_h + 0.015, ctr_h + 0.019, mats["basin_shadow"], col)
    add_cylinder("Kitchen_Sink_Drain", mid_sx, 0.5 * (sy0 + sy1), ctr_h + 0.018, 0.032, 0.005, 18, mats["stainless"], col)
    add_cylinder("Kitchen_Sink_Faucet", mid_sx, sy0 + 0.02, ctr_h + 0.015, 0.018, 0.24, 14, mats["stainless"], col)
    add_box("Kitchen_Sink_FaucetArm", mid_sx - 0.014, mid_sx + 0.014, sy0 + 0.01, sy0 + 0.14, ctr_h + 0.23, ctr_h + 0.255, mats["stainless"], col, bevel=0.005)

    # 2. Built-In 24" White Dishwasher (facing North +Y)
    add_box("Kitchen_Dishwasher_Body", x_dw0 + 0.004, x_dw1 - 0.004, y0 + 0.01, y1, 0.0, ctr_h - 0.04, mats["appliance_white"], col, bevel=0.008)
    add_box("Kitchen_Dishwasher_ControlStrip", x_dw0 + 0.03, x_dw1 - 0.03, y1, y1 + 0.012, ctr_h - 0.14, ctr_h - 0.06, mats["cabinet_seam"], col, bevel=0.003)

    # 3. 30" White 4-Burner Electric Stove / Oven (facing North +Y)
    add_box("Kitchen_Stove_Body", x_stv0 + 0.005, x_stv1 - 0.005, y0, y1, 0.0, ctr_h + 0.01, mats["appliance_white"], col, bevel=0.008)
    add_box("Kitchen_Stove_OvenWindow", x_stv0 + 0.14, x_stv1 - 0.14, y1, y1 + 0.012, 0.30, 0.56, mats["stove_dark"], col, bevel=0.004)
    add_box("Kitchen_Stove_OvenHandle", x_stv0 + 0.08, x_stv1 - 0.08, y1 + 0.01, y1 + 0.045, 0.68, 0.72, mats["appliance_white"], col, bevel=0.004)
    add_box("Kitchen_Stove_BackPanel", x_stv0 + 0.005, x_stv1 - 0.005, y0, y0 + 0.10, ctr_h + 0.01, ctr_h + 0.24, mats["appliance_white"], col, bevel=0.006)
    for bx in (x_stv0 + 0.21, x_stv1 - 0.21):
        for by in (y0 + 0.24, y1 - 0.18):
            add_cylinder(f"Stove_Burner_{bx:.2f}_{by:.2f}", bx, by, ctr_h + 0.01, 0.088, 0.012, 24, mats["stove_dark"], col)

    # 30" White Over-Range Microwave tucked cleanly at cutaway height (visible in eye/closeup, flush overhead!)
    mw_z0 = ctr_h + 0.42         # ~1.30 m
    mw_z1 = WALL_H_CUTAWAY - 0.02  # 1.63 m (flush inside cutaway exterior wall!)
    mw_y1 = y0 + 15.0 * INCH

    add_box("Kitchen_OverRange_Microwave_Body", x_stv0 + 0.005, x_stv1 - 0.005, y0, mw_y1, mw_z0, mw_z1, mats["appliance_white"], col, bevel=0.008)
    add_box("Kitchen_Microwave_Window", x_stv0 + 0.06, x_stv1 - 0.22, mw_y1, mw_y1 + 0.012, mw_z0 + 0.04, mw_z1 - 0.04, mats["stove_dark"], col, bevel=0.003)
    add_box("Kitchen_Microwave_Handle", x_stv1 - 0.20, x_stv1 - 0.18, mw_y1, mw_y1 + 0.035, mw_z0 + 0.06, mw_z1 - 0.06, mats["appliance_white"], col, bevel=0.003)

    # 4. White Top-Freezer Refrigerator (27" W x 28.5" D x 62" H, SE corner, facing North +Y)
    fr_d = 28.5 * INCH  # 0.724 m
    fr_h = 62.0 * INCH  # 1.575 m
    add_box("Kitchen_Fridge_Body", x_fr0 + 0.015, x_fr1 - 0.015, y0 + 0.01, y0 + 0.01 + fr_d, 0.0, min(fr_h, WALL_H_CUTAWAY - 0.05), mats["appliance_white"], col, bevel=0.012)
    add_box("Kitchen_Fridge_Seam", x_fr0 + 0.015, x_fr1 - 0.015, y0 + fr_d + 0.006, y0 + fr_d + 0.014, 1.12, 1.135, mats["cabinet_seam"], col)
    add_box("Kitchen_Fridge_Handle", x_fr0 + 0.055, x_fr0 + 0.085, y0 + 0.01 + fr_d, y0 + 0.01 + fr_d + 0.028, 0.74, 1.40, mats["metal_frame"], col, bevel=0.004)

    # ---- BATHROOM (BATH-1): SINGLE-SINK VANITY + TOILET + 60"x32" LOW-CURB SHOWER STALL ----
    van_len = 59.0 * INCH  # 1.499 m
    van_dep = 22.0 * INCH  # 0.559 m
    van_h = 34.0 * INCH    # 0.864 m

    # Double-Sink Vanity along North wall of Vestibule (y = Y_MID_S - van_dep .. Y_MID_S), facing South (-Y)!
    van_x0 = X_WEST_IN + 0.03
    van_x1 = min(van_x0 + van_len, X_BATH_E - 0.02)
    add_box("Bath1_Vanity_Base", van_x0, van_x1, Y_MID_S - van_dep, Y_MID_S, 0.0, van_h - 0.04, mats["furn_white"], col, bevel=0.006)
    add_box("Bath1_Vanity_Trim", van_x0 - 0.004, van_x1 + 0.004, Y_MID_S - van_dep - 0.005, Y_MID_S, 0.0, 0.09, mats["furn_trim"], col)
    add_box("Bath1_Vanity_MarbleTop", van_x0 - 0.01, van_x1 + 0.01, Y_MID_S - van_dep - 0.015, Y_MID_S, van_h - 0.04, van_h, mats["marble_vanity"], col, bevel=0.008)
    add_box("Bath1_Mirror", van_x0 + 0.02, van_x1 - 0.02, Y_MID_S - 0.02, Y_MID_S, van_h + 0.14, min(WALL_H_CUTAWAY - 0.04, 1.60), mats["mirror_glass"], col)

    # 2026-11-27 field QA: vanity has ONE sink (IMG_5678), not two.
    for idx, sx_off in enumerate([0.5 * (van_x1 - van_x0)]):
        cx = van_x0 + sx_off
        cy = Y_MID_S - 0.5 * van_dep
        prefix = f"Bath1_Sink_{idx+1}"
        add_cylinder(f"{prefix}_Rim", cx, cy, van_h, 0.20, 0.022, 28, mats["porcelain"], col)
        add_cylinder(f"{prefix}_Bowl", cx, cy, van_h + 0.014, 0.165, 0.010, 28, mats["basin_shadow"], col)
        add_cylinder(f"{prefix}_Drain", cx, cy, van_h + 0.018, 0.026, 0.008, 16, mats["stainless"], col)
        fy = Y_MID_S - 0.08
        add_cylinder(f"{prefix}_FaucetBase", cx, fy, van_h, 0.020, 0.11, 14, mats["stainless"], col)
        add_box(f"{prefix}_FaucetSpout", cx - 0.014, cx + 0.014, fy - 0.11, fy + 0.015, van_h + 0.09, van_h + 0.115, mats["stainless"], col, bevel=0.004)
        add_box(f"{prefix}_FaucetHandleL", cx - 0.08, cx - 0.04, fy - 0.012, fy + 0.012, van_h + 0.01, van_h + 0.045, mats["stainless"], col, bevel=0.003)
        add_box(f"{prefix}_FaucetHandleR", cx + 0.04, cx + 0.08, fy - 0.012, fy + 0.012, van_h + 0.01, van_h + 0.045, mats["stainless"], col, bevel=0.003)

    # Sculpted Porcelain Toilet on West Wall of Wet Room, facing East (+X)
    t_cy = Y_BATH_WET_N - 0.56
    tx0, tx1 = X_WEST_IN + 0.02, X_WEST_IN + 0.24
    ty0, ty1 = t_cy - 0.23, t_cy + 0.23
    add_box("Bath1_Toilet_Tank", tx0, tx1, ty0, ty1, 0.0, 0.72, mats["porcelain"], col, bevel=0.012)
    add_box("Bath1_Toilet_TankLid", tx0 - 0.012, tx1 + 0.012, ty0 - 0.012, ty1 + 0.012, 0.72, 0.76, mats["porcelain"], col, bevel=0.008)
    add_box("Bath1_Toilet_FlushHandle", tx1 - 0.01, tx1 + 0.02, ty1 - 0.015, ty1 + 0.025, 0.65, 0.68, mats["stainless"], col, bevel=0.003)
    add_box("Bath1_Toilet_Base", tx1 - 0.02, X_WEST_IN + 0.54, t_cy - 0.15, t_cy + 0.15, 0.0, 0.36, mats["porcelain"], col, bevel=0.010)
    add_cylinder("Bath1_Toilet_SeatRim", X_WEST_IN + 0.44, t_cy, 0.36, 0.195, 0.045, 28, mats["porcelain"], col)
    add_cylinder("Bath1_Toilet_BowlInner", X_WEST_IN + 0.44, t_cy, 0.37, 0.135, 0.040, 24, mats["basin_shadow"], col)

    # 2026-11-27 field QA: this is a fiberglass SHOWER STALL with a low curb and curtain (IMG_5679, 5719, 5720), not a bathtub.
    tub_x0, tub_x1 = X_WEST_IN + 0.01, X_BATH_E - 0.01
    tub_y0, tub_y1 = Y_SOUTH_IN + 0.01, Y_SOUTH_IN + 32.0 * INCH
    tub_cy = 0.5 * (tub_y0 + tub_y1)
    curb_h = 0.10
    add_box("Bath1_Shower_Pan", tub_x0, tub_x1, tub_y0, tub_y1, 0.0, 0.04, mats["shower_acrylic"], col, bevel=0.006)
    add_box("Bath1_Shower_Curb", tub_x0, tub_x1, tub_y1 - 0.07, tub_y1, 0.0, curb_h, mats["porcelain"], col, bevel=0.012)
    add_cylinder("Bath1_Shower_Drain", 0.5 * (tub_x0 + tub_x1), tub_cy - 0.04, 0.041, 0.045, 0.006, 20, mats["stainless"], col)
    add_box("Bath1_Shower_SurroundW", tub_x0, tub_x0 + 0.025, tub_y0, tub_y1, 0.04, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_box("Bath1_Shower_SurroundS", tub_x0, tub_x1, tub_y0, tub_y0 + 0.025, 0.04, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_box("Bath1_Shower_SurroundE", tub_x1 - 0.025, tub_x1, tub_y0, tub_y1, 0.04, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_cylinder("Bath1_Shower_Valve", tub_x1 - 0.04, tub_cy, 1.12, 0.048, 0.025, 18, mats["stainless"], col)
    add_box("Bath1_Shower_Arm", tub_x1 - 0.19, tub_x1 - 0.025, tub_cy - 0.015, tub_cy + 0.015, 1.50, 1.53, mats["stainless"], col, bevel=0.004)
    add_cylinder("Bath1_Shower_Head", tub_x1 - 0.20, tub_cy, 1.45, 0.048, 0.04, 18, mats["stainless"], col)
    add_box("Bath1_Shower_CurtainRod", tub_x0, tub_x1, tub_y1 - 0.04, tub_y1 - 0.02, WALL_H_CUTAWAY - 0.10, WALL_H_CUTAWAY - 0.08, mats["stainless"], col)

# ---------------------------------------------------------------------------
# Movable Clean Furniture Generators (Beveled 3D + Edge Trim Contrast)
# ---------------------------------------------------------------------------
def build_twin_xl_bed_asset(name, mats, col):
    """SCAD Twin XL Bed (38.5" W x 84.5" L frame, 36" x 80" bare naval-blue mattress)."""
    w, l = 38.5 * INCH, 84.5 * INCH
    deck_h, hb_h, mat_h = 22.0 * INCH, 46.5 * INCH, 8.5 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_Platform", -w * 0.5, w * 0.5, -l * 0.5, l * 0.5, 0.08, deck_h, mats["furn_wood"], col, parent=root, bevel=0.008)
    add_box(name + "_SideRailL", -w * 0.5 - 0.005, -w * 0.5 + 0.03, -l * 0.5 + 0.07, l * 0.5 - 0.05, deck_h - 0.10, deck_h + 0.02, mats["furn_trim"], col, parent=root, bevel=0.004)
    add_box(name + "_SideRailR", w * 0.5 - 0.03, w * 0.5 + 0.005, -l * 0.5 + 0.07, l * 0.5 - 0.05, deck_h - 0.10, deck_h + 0.02, mats["furn_trim"], col, parent=root, bevel=0.004)
    add_box(name + "_Headboard", -w * 0.5, w * 0.5, -l * 0.5, -l * 0.5 + 0.07, 0.0, hb_h, mats["furn_wood"], col, parent=root, bevel=0.008)
    add_box(name + "_HeadboardCap", -w * 0.5 - 0.008, w * 0.5 + 0.008, -l * 0.5 - 0.005, -l * 0.5 + 0.075, hb_h - 0.03, hb_h + 0.01, mats["furn_trim"], col, parent=root, bevel=0.005)
    add_box(name + "_Footboard", -w * 0.5, w * 0.5, l * 0.5 - 0.05, l * 0.5, 0.0, deck_h + 0.08, mats["furn_wood"], col, parent=root, bevel=0.008)
    add_box(name + "_FootboardCap", -w * 0.5 - 0.006, w * 0.5 + 0.006, l * 0.5 - 0.054, l * 0.5 + 0.004, deck_h + 0.05, deck_h + 0.09, mats["furn_trim"], col, parent=root, bevel=0.005)
    for px in (-w * 0.5 + 0.025, w * 0.5 - 0.025):
        add_box(f"{name}_PostHB_{px:.2f}", px - 0.03, px + 0.03, -l * 0.5 - 0.008, -l * 0.5 + 0.078, 0.0, hb_h + 0.02, mats["furn_trim"], col, parent=root, bevel=0.006)
        add_box(f"{name}_PostFB_{px:.2f}", px - 0.028, px + 0.028, l * 0.5 - 0.058, l * 0.5 + 0.008, 0.0, deck_h + 0.10, mats["furn_trim"], col, parent=root, bevel=0.006)
    # Bare Deep Naval-Blue SCAD Mattress (zero bedding/pillows)
    mw, ml = 36.0 * INCH, 80.0 * INCH
    add_box(name + "_NavyMattress", -mw * 0.5, mw * 0.5, -ml * 0.5 + 0.01, ml * 0.5 + 0.01, deck_h, deck_h + mat_h - 0.012, mats["navy_mattress"], col, parent=root, bevel=0.025)
    add_box(name + "_NavyMattressPiping", -mw * 0.49, mw * 0.49, -ml * 0.49 + 0.01, ml * 0.49 + 0.01, deck_h + mat_h - 0.018, deck_h + mat_h, mats["mattress_piping"], col, parent=root, bevel=0.012)
    return root


def build_dresser_asset(name, mats, col):
    w, d, h = 21.0 * INCH, 24.0 * INCH, 20.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_Body", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, 0.0, h - 0.025, mats["furn_wood"], col, parent=root, bevel=0.008)
    add_box(name + "_Top", -w * 0.5 - 0.008, w * 0.5 + 0.008, -d * 0.5 - 0.008, d * 0.5 + 0.008, h - 0.025, h, mats["furn_trim"], col, parent=root, bevel=0.006)
    add_box(name + "_DrawerTop", -w * 0.45, w * 0.45, d * 0.5, d * 0.5 + 0.016, h * 0.52, h * 0.92, mats["metal_frame"], col, parent=root, bevel=0.004)
    add_box(name + "_DrawerBot", -w * 0.45, w * 0.45, d * 0.5, d * 0.5 + 0.016, h * 0.06, h * 0.46, mats["metal_frame"], col, parent=root, bevel=0.004)
    return root


def build_compact_desk_asset(name, mats, col):
    """Sand 1102 Compact Study Desk (36" W x 24" D x 31" H, verified IMG_5713-5714)."""
    w, d, h = 36.0 * INCH, 24.0 * INCH, 31.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_EdgeBand", -w * 0.5 - 0.006, w * 0.5 + 0.006, -d * 0.5 - 0.006, d * 0.5 + 0.006, h - 0.036, h - 0.006, mats["furn_trim"], col, parent=root, bevel=0.006)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.032, h, mats["furn_wood"], col, parent=root, bevel=0.008)
    add_box(name + "_LegL", -w * 0.5 + 0.02, -w * 0.5 + 0.065, -d * 0.5 + 0.02, d * 0.5 - 0.02, 0.0, h - 0.035, mats["metal_frame"], col, parent=root, bevel=0.004)
    add_box(name + "_LegR", w * 0.5 - 0.065, w * 0.5 - 0.02, -d * 0.5 + 0.02, d * 0.5 - 0.02, 0.0, h - 0.035, mats["metal_frame"], col, parent=root, bevel=0.004)
    return root


def build_chair_asset(name, mats, col):
    w, d, h, seat_h = 18.0 * INCH, 20.0 * INCH, 31.5 * INCH, 18.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_Seat", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, seat_h - 0.045, seat_h, mats["coral_chair"], col, parent=root, bevel=0.012)
    add_box(name + "_Back", -w * 0.48, w * 0.48, -d * 0.5, -d * 0.5 + 0.055, seat_h, h, mats["coral_chair"], col, parent=root, bevel=0.012)
    for lx in (-w * 0.42, w * 0.42):
        for ly in (-d * 0.42, d * 0.42):
            add_cylinder(f"{name}_Leg_{lx:.2f}_{ly:.2f}", lx, ly, 0.0, 0.015, seat_h - 0.04, 14, mats["metal_frame"], col, parent=root)
    return root


def build_loveseat_asset(name, mats, col):
    """2-Seat Charcoal Upholstered Loveseat (52" W x 32.5" D x 23.5" arm / 29" back, verified IMG_5700-5704)."""
    w, d = 52.0 * INCH, 32.5 * INCH
    arm_h, seat_h, back_h = 23.5 * INCH, 17.5 * INCH, 29.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_Base", -w * 0.5 + 0.13, w * 0.5 - 0.13, -d * 0.5 + 0.14, d * 0.5, 0.05, seat_h - 0.09, mats["charcoal_sofa"], col, parent=root, bevel=0.010)
    seat_span = (w - 0.26) / 2.0
    for idx in range(2):
        cx0 = -w * 0.5 + 0.13 + idx * seat_span + 0.008
        cx1 = -w * 0.5 + 0.13 + (idx + 1) * seat_span - 0.008
        add_box(f"{name}_SeatCushion_{idx+1}", cx0, cx1, -d * 0.5 + 0.17, d * 0.5 + 0.01, seat_h - 0.09, seat_h, mats["charcoal_sofa_cushion"], col, parent=root, bevel=0.022)
        add_box(f"{name}_BackCushion_{idx+1}", cx0, cx1, -d * 0.5 + 0.14, -d * 0.5 + 0.26, seat_h, back_h - 0.02, mats["charcoal_sofa_cushion"], col, parent=root, bevel=0.022)
    add_box(name + "_Back", -w * 0.5, w * 0.5, -d * 0.5, -d * 0.5 + 0.15, 0.05, back_h, mats["charcoal_sofa"], col, parent=root, bevel=0.015)
    add_box(name + "_ArmL", -w * 0.5, -w * 0.5 + 0.13, -d * 0.5, d * 0.5, 0.05, arm_h, mats["charcoal_sofa"], col, parent=root, bevel=0.015)
    add_box(name + "_ArmR", w * 0.5 - 0.13, w * 0.5, -d * 0.5, d * 0.5, 0.05, arm_h, mats["charcoal_sofa"], col, parent=root, bevel=0.015)
    return root


def build_coffee_table_asset(name, mats, col):
    w, d, h = 33.75 * INCH, 21.75 * INCH, 18.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_EdgeBand", -w * 0.5 - 0.006, w * 0.5 + 0.006, -d * 0.5 - 0.006, d * 0.5 + 0.006, h - 0.034, h - 0.004, mats["furn_trim"], col, parent=root, bevel=0.006)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.03, h, mats["furn_wood"], col, parent=root, bevel=0.008)
    add_box(name + "_FrameL", -w * 0.5, -w * 0.5 + 0.03, -d * 0.5, d * 0.5, 0.0, h - 0.03, mats["metal_frame"], col, parent=root, bevel=0.004)
    add_box(name + "_FrameR", w * 0.5 - 0.03, w * 0.5, -d * 0.5, d * 0.5, 0.0, h - 0.03, mats["metal_frame"], col, parent=root, bevel=0.004)
    return root


def build_media_stand_asset(name, mats, col):
    w, d, h = 59.5 * INCH, 17.75 * INCH, 20.5 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_EdgeBand", -w * 0.5 - 0.006, w * 0.5 + 0.006, -d * 0.5 - 0.006, d * 0.5 + 0.006, h - 0.034, h - 0.004, mats["furn_trim"], col, parent=root, bevel=0.006)
    add_box(name + "_TopShelf", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.03, h, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_LowShelf", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, 0.14, 0.17, mats["metal_frame"], col, parent=root, bevel=0.004)
    for lx in (-w * 0.46, w * 0.46):
        for ly in (-d * 0.42, d * 0.42):
            add_cylinder(f"{name}_Post_{lx:.2f}_{ly:.2f}", lx, ly, 0.0, 0.02, h - 0.03, 14, mats["metal_frame"], col, parent=root)
    return root


def build_bistro_table_asset(name, mats, col):
    """2-Person Compact Bistro / Dining Table (26" x 26" x 30" H pedestal base, verified Comm_5666)."""
    w, d, h = 26.0 * INCH, 26.0 * INCH, 30.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_EdgeBand", -w * 0.5 - 0.006, w * 0.5 + 0.006, -d * 0.5 - 0.006, d * 0.5 + 0.006, h - 0.038, h - 0.005, mats["furn_trim"], col, parent=root, bevel=0.006)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.035, h, mats["furn_white"], col, parent=root, bevel=0.008)
    # Brushed metal center pedestal column & cross-foot base
    add_cylinder(name + "_Pedestal", 0.0, 0.0, 0.04, 0.032, h - 0.075, 18, mats["metal_frame"], col, parent=root)
    add_box(name + "_BaseBarX", -w * 0.42, w * 0.42, -0.028, 0.028, 0.0, 0.042, mats["metal_frame"], col, parent=root, bevel=0.006)
    add_box(name + "_BaseBarY", -0.028, 0.028, -d * 0.42, d * 0.42, 0.0, 0.042, mats["metal_frame"], col, parent=root, bevel=0.006)
    return root


def set_pose_keyframe(obj, frame, x, y, rot_deg):
    obj.location = (x, y, 0.0)
    obj.rotation_euler = (0.0, 0.0, math.radians(rot_deg))
    obj.keyframe_insert(data_path="location", frame=frame)
    obj.keyframe_insert(data_path="rotation_euler", frame=frame)


def build_movable_furniture(mats, col):
    # ---- Bedroom (-1) Furniture ----
    bed = build_twin_xl_bed_asset("Bed_Bedroom_1", mats, col)
    dresser = build_dresser_asset("Dresser_Bedroom_1", mats, col)

    # Frame 1 (As-Scanned Polycam state) & Frame 2 (Clean Standard StarRez state)
    # Twin XL Bed in NE corner: headboard against North wall (rot=180 -> headboard at +Y), flush near East wall
    bed_x = X_EAST_IN - 0.5 * (38.5 * INCH) - 0.04   # ~5.44 m
    bed_y = Y_NORTH_IN - 0.5 * (84.5 * INCH) - 0.04  # ~6.58 m
    set_pose_keyframe(bed, 1, bed_x, bed_y, 180)
    set_pose_keyframe(bed, 2, bed_x, bed_y, 180)

    # 2-Drawer Dresser/Nightstand against North wall beside headboard (drawers facing South = rot 180)
    drs_x = bed_x - 0.5 * (38.5 * INCH) - 0.5 * (21.0 * INCH) - 0.14  # ~4.55 m
    drs_y = Y_NORTH_IN - 0.5 * (24.0 * INCH) - 0.04                   # ~7.35 m
    set_pose_keyframe(dresser, 1, drs_x, drs_y, 180)
    set_pose_keyframe(dresser, 2, drs_x, drs_y, 180)

    # ---- Living Room / Study Den Furniture ----
    loveseat = build_loveseat_asset("Loveseat_Living", mats, col)
    coffee = build_coffee_table_asset("CoffeeTable_Living", mats, col)
    media = build_media_stand_asset("MediaStand_Living", mats, col)
    desk = build_compact_desk_asset("Desk_Living_Nook", mats, col)
    desk_chair = build_chair_asset("Chair_Living_Desk", mats, col)

    # Loveseat against East wall of Living Room facing West (rot=90 -> back at +X, facing -X)
    ls_x = X_LIV_E - 0.5 * (32.5 * INCH) - 0.04  # ~2.58 m
    ls_y = Y_MID_N + 2.28                        # ~6.34 m
    set_pose_keyframe(loveseat, 1, ls_x, ls_y, 90)
    set_pose_keyframe(loveseat, 2, ls_x, ls_y, 90)

    # Frame 1 Before (As-Scanned): Media stand & coffee table were moved into Bedroom by resident!
    set_pose_keyframe(media, 1, X_BED_W + 0.28, Y_MID_N + 2.25, -90)
    set_pose_keyframe(coffee, 1, X_BED_W + 1.08, Y_MID_N + 2.22, 86)

    # Frame 2 After (Clean Standard): Restored to Living Room in front of Loveseat & along West wall!
    set_pose_keyframe(coffee, 2, ls_x - 0.92, ls_y, 90)
    set_pose_keyframe(media, 2, X_WEST_IN + 0.5 * (17.75 * INCH) + 0.04, ls_y - 0.08, -90)

    # Compact Study Desk + Coral Chair in SW Living Desk Alcove (facing South against Y_MID_N)
    dsk_x = 0.5 * (X_WEST_IN + X_BATH_E)         # ~0.94 m (centered in 62" desk nook)
    dsk_y = Y_MID_N + 0.5 * (24.0 * INCH) + 0.04 # ~4.41 m
    set_pose_keyframe(desk, 1, dsk_x - 0.04, dsk_y, 180)
    set_pose_keyframe(desk_chair, 1, dsk_x - 0.02, dsk_y + 0.46, 168)
    set_pose_keyframe(desk, 2, dsk_x, dsk_y, 180)
    set_pose_keyframe(desk_chair, 2, dsk_x, dsk_y + 0.44, 180)

    # ---- Common Dining Area: 2-Person Compact Bistro Table + 2 Coral Chairs ----
    bistro = build_bistro_table_asset("BistroTable_Common", mats, col)
    bc1 = build_chair_asset("DiningChair_1", mats, col)
    bc2 = build_chair_asset("DiningChair_2", mats, col)

    # Frame 1 (As-Scanned near East window, slightly angled)
    set_pose_keyframe(bistro, 1, X_EAST_IN - 0.95, Y_MID_S - 1.05, 4)
    set_pose_keyframe(bc1, 1, X_EAST_IN - 0.95, Y_MID_S - 0.52, 174)
    set_pose_keyframe(bc2, 1, X_EAST_IN - 0.40, Y_MID_S - 1.08, 96)

    # Frame 2 (Clean Standard: neatly centered near East Common window, chairs opposite N/S)
    bt_x = X_EAST_IN - 1.05   # ~4.92 m
    bt_y = Y_MID_S - 1.12     # ~2.82 m
    set_pose_keyframe(bistro, 2, bt_x, bt_y, 0)
    set_pose_keyframe(bc1, 2, bt_x, bt_y + 0.52, 180)
    set_pose_keyframe(bc2, 2, bt_x, bt_y - 0.52, 0)


# ---------------------------------------------------------------------------
# Shadowless Studio Lighting & Cameras (Exact Sand 1101 Final Product Spec!)
# ---------------------------------------------------------------------------
def aim_camera_at(cam_obj, target):
    direction = Vector(target) - cam_obj.location
    rot_quat = direction.to_track_quat("-Z", "Y")
    cam_obj.rotation_euler = rot_quat.to_euler()


def setup_cameras_and_lighting(col):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Punchy"
    scene.view_settings.exposure = 0.32
    scene.view_settings.gamma = 1.0

    # EEVEE Next Raytracing + Fast GI + 64-Sample TAA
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

    world = bpy.data.worlds.new("Sand1102_World")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.94, 0.93, 0.92, 1.0)
        bg.inputs["Strength"].default_value = 0.72

    # Soft Overhead Studio Softbox + Shadowless Sun + 4 Shadowless Perimeter Fills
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

    fill_specs = [
        ("Area_Fill_South_Shadowless", (UNIT_CX, UNIT_CY - 9.0, 6.5), (UNIT_CX, UNIT_CY, 0.8), 150.0, 12.0),
        ("Area_Fill_North_Shadowless", (UNIT_CX, UNIT_CY + 9.0, 6.5), (UNIT_CX, UNIT_CY, 0.8), 150.0, 12.0),
        ("Area_Fill_East_Shadowless", (UNIT_CX + 8.5, UNIT_CY, 6.5), (UNIT_CX, UNIT_CY, 0.8), 175.0, 12.0),
        ("Area_Fill_West_Shadowless", (UNIT_CX - 8.5, UNIT_CY, 6.5), (UNIT_CX, UNIT_CY, 0.8), 145.0, 12.0),
    ]
    for lname, loc, tgt, energy, size in fill_specs:
        ad = bpy.data.lights.new(lname, type="AREA")
        ad.energy = energy
        ad.size = size
        ad.use_shadow = False
        ao = bpy.data.objects.new(lname, ad)
        ao.location = loc
        aim_camera_at(ao, tgt)
        col.objects.link(ao)

    # Primary Ultra-HD Overhead 3D Perspective Camera (matching Sand 1101 46mm framing proportions)
    cam_overhead3d_data = bpy.data.cameras.new("Cam_Overhead_3D_Realistic")
    cam_overhead3d_data.type = "PERSP"
    cam_overhead3d_data.sensor_fit = "HORIZONTAL"
    cam_overhead3d_data.lens = 46.0
    cam_overhead3d = bpy.data.objects.new("Cam_Overhead_3D_Realistic", cam_overhead3d_data)
    cam_overhead3d.location = (UNIT_CX, UNIT_CY, 11.45)
    cam_overhead3d.rotation_euler = (0.0, 0.0, 0.0)
    col.objects.link(cam_overhead3d)

    # Secondary Pure Orthographic 2D CAD Camera
    cam_ortho_data = bpy.data.cameras.new("Cam_Ortho_TopDown")
    cam_ortho_data.type = "ORTHO"
    cam_ortho_data.ortho_scale = 9.4
    cam_ortho = bpy.data.objects.new("Cam_Ortho_TopDown", cam_ortho_data)
    cam_ortho.location = (UNIT_CX, UNIT_CY, 10.5)
    cam_ortho.rotation_euler = (0.0, 0.0, 0.0)
    col.objects.link(cam_ortho)

    # Elevated 3D Dollhouse Isometric Overview (from SE looking NW into full unit)
    cam_doll_data = bpy.data.cameras.new("Cam_Dollhouse_3D")
    cam_doll_data.lens = 34.0
    cam_doll = bpy.data.objects.new("Cam_Dollhouse_3D", cam_doll_data)
    cam_doll.location = (UNIT_CX + 7.2, UNIT_CY - 8.4, 8.6)
    aim_camera_at(cam_doll, (UNIT_CX, UNIT_CY, 0.55))
    col.objects.link(cam_doll)

    # Dedicated Closeup Camera on Kitchen Row + Entry Alcove + Bathroom Bathtub/Double Vanity
    cam_fix_data = bpy.data.cameras.new("Cam_Closeup_Bath_Kitchen_Entry")
    cam_fix_data.lens = 28.0
    cam_fix = bpy.data.objects.new("Cam_Closeup_Bath_Kitchen_Entry", cam_fix_data)
    cam_fix.location = (4.95, 5.45, 4.95)
    aim_camera_at(cam_fix, (2.95, 1.55, 0.55))
    col.objects.link(cam_fix)

    # Eye-Level Verification Cameras
    eye_specs = [
        ("Cam_Eye_Entry_1102", (2.15, 1.25, 1.48), (4.55, 2.85, 0.85), 21.0),
        ("Cam_Eye_Kitchen_Stove_View", (3.65, 3.45, 1.48), (4.65, 0.55, 0.95), 24.0),
        ("Cam_Eye_Living", (2.45, 4.80, 1.48), (1.40, 6.30, 0.65), 21.0),
        ("Cam_Eye_Bedroom", (3.78, 5.05, 1.48), (5.20, 6.55, 0.65), 21.0),
        ("Cam_Eye_Bath", (1.28, 3.10, 1.48), (0.88, 0.85, 0.55), 20.0),
    ]
    cams = {
        "overhead_3d": cam_overhead3d,
        "ortho": cam_ortho,
        "dollhouse": cam_doll,
        "closeup_fix": cam_fix,
    }
    for cname, loc, tgt, lens in eye_specs:
        cd = bpy.data.cameras.new(cname)
        cd.lens = lens
        co = bpy.data.objects.new(cname, cd)
        co.location = loc
        aim_camera_at(co, tgt)
        col.objects.link(co)
        cams[cname] = co

    scene.camera = cam_overhead3d
    # 2026-11-27: top-down (orthographic) view of each sub-room on its own: (name, x0, x1, y0, y1)
    for rname, x0, x1, y0, y1 in [
        ("Common", X_ENTRY_W, X_EAST_IN, Y_SOUTH_IN, Y_MID_S),
        ("Living", X_WEST_IN, X_LIV_E, Y_MID_N, Y_NORTH_IN),
        ("Room_1", X_BED_W, X_EAST_IN, Y_MID_N, Y_NORTH_IN),
        ("Bath_1", X_WEST_IN, X_BATH_E, Y_SOUTH_IN, Y_MID_S),
    ]:
        cx, cy = 0.5 * (x0 + x1), 0.5 * (y0 + y1)
        cd = bpy.data.cameras.new(f"Cam_Top_{rname}")
        cd.type = "ORTHO"
        cd.ortho_scale = 1.12 * max(x1 - x0, y1 - y0)
        co = bpy.data.objects.new(f"Cam_Top_{rname}", cd)
        co.location = (cx, cy, 10.5)
        co.rotation_euler = (0.0, 0.0, 0.0)
        co["room_aspect"] = (x1 - x0) / (y1 - y0)
        col.objects.link(co)
        cams[f"Cam_Top_{rname}"] = co
    return cams


def write_clean_2d_dxf(dxf_path):
    lines = ["0", "SECTION", "2", "HEADER", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES"]

    def add_rect(x0, y0, x1, y1, layer):
        pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
        for i in range(4):
            a, b = pts[i], pts[(i + 1) % 4]
            lines.extend(["0", "LINE", "8", layer, "10", f"{a[0]:.4f}", "20", f"{a[1]:.4f}", "30", "0.0", "11", f"{b[0]:.4f}", "21", f"{b[1]:.4f}", "31", "0.0"])

    def add_text(x, y, text, layer="LABELS", height=0.20):
        lines.extend(["0", "TEXT", "8", layer, "10", f"{x:.4f}", "20", f"{y:.4f}", "30", "0.0", "40", f"{height:.3f}", "1", text])

    bpy.context.scene.frame_set(2)
    bpy.context.view_layer.update()

    for obj in bpy.data.objects:
        if obj.type != "MESH" or obj.name.endswith("_Cap") or "_Arc" in obj.name or obj.name.startswith(("Floor_", "Studio_Backdrop")):
            continue
        mat = obj.matrix_world
        xs = [(mat @ v.co).x for v in obj.data.vertices]
        ys = [(mat @ v.co).y for v in obj.data.vertices]
        if not xs:
            continue
        layer = "WALLS"
        if obj.name.startswith("Win_"):
            layer = "WINDOWS"
        elif obj.name.startswith("Door_"):
            layer = "DOORS"
        elif obj.name.startswith(("Kitchen_", "Bath", "Closet_")):
            layer = "FIXTURES"
        elif obj.parent or obj.name.startswith(("Bed_", "Desk_", "Chair_", "Dresser_", "Loveseat_", "Coffee", "Media", "Bistro", "Dining")):
            layer = "FURNITURE_AFTER"
        add_rect(min(xs), min(ys), max(xs), max(ys), layer)

    add_text(0.75, 5.80, "LIVING / STUDY DEN (11'11 x 9'6)")
    add_text(3.60, 5.80, "BEDROOM -1 (11'11 x 9'2)")
    add_text(3.30, 2.55, "COMMON / DINING (13'6 x 10'1)")
    add_text(3.35, 0.50, "SOUTH KITCHEN ROW (SINK+DW+STOVE+FRIDGE)")
    add_text(1.95, 0.50, "ENTRY (1-102)")
    add_text(0.40, 3.15, "VANITY")
    add_text(0.35, 1.40, "BATH-1 WET ROOM (TUB)")

    lines.extend(["0", "ENDSEC", "0", "EOF"])
    with open(dxf_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


def render_png_and_jpg(cam_obj, frame, res_x, res_y, base_path_no_ext):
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

    jpg_path = base_path_no_ext + ".jpg"
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 96
    scene.render.image_settings.color_mode = "RGB"
    scene.render.filepath = jpg_path
    bpy.ops.render.render(write_still=True)
    return png_path, jpg_path


def write_rich_color_spec_txt(spec_path):
    text = """SAND 1102 — ULTRA-HD FINAL PRODUCT REFERENCE 3D FLOOR PLAN SPECIFICATION
===========================================================================
Unit Type: First-Floor Unique 1-Bedroom / 1-Bathroom Corner Suite (1 Bed, 11'8" Ground-Floor Ceiling)
1. Bedroom (-1, NE Corner): 11'11" x 9'2" with North single window + East wide window (58"), SW inward-left 34" door, SE 60"x25" open wire-shelf closet alcove, SCAD Twin XL bed (38.5"x84.5" frame, 36"x80" bare deep naval-blue beveled mattress, zero bedding/pillows), and 2-drawer dresser/nightstand.
2. Living / Study Den (NW): 11'11" x 9'6" with NW 18"x16" structural pillar bump-out, North single window, SW 62"x29" study desk nook + stub wall, open cased SE doorway (no door leaf), 2-seat charcoal loveseat (52"x32.5"), coffee table (33.75"x21.75"), 2-tier media stand (no TV), and 36"x24" compact study desk + SCAD coral-red chair.
3. Common Kitchen / Dining / Entry Foyer (SE & Center): 13'6" x 10'1" open common + 28" recessed kitchen/entry alcoves, East double-wide window (74.5"), 2-person compact square pedestal bistro table (26"x26"x30") + 2 SCAD coral-red chairs, recessed South single-row kitchen (West->East: 29.5" sink base + single-basin stainless sink + gooseneck faucet under salt-and-pepper granite, 24" white dishwasher, 30" white 4-burner electric stove + 30" over-range microwave + upper cabinet + white subway backsplash, 27" white top-freezer refrigerator), zero counter pendant discs, and South recessed front entry alcove with 36" inward-swinging entry door (hinged East).
4. Bathroom (BATH-1, SW Two-Zone): Combined 12'2" x 5'2" — Vanity Vestibule with open cased East entrance, 59"x22" cultured-marble double-sink vanity along North wall, mirror, and 34" wet-room door (hinged East); Wet Room with sculpted porcelain toilet on West wall facing East and full-width 60"x32" white acrylic bathtub/tub-shower combo along South wall with chrome controls on East wall (zero shower curtain/bath mat).
5. Style & Render Standard (Matching Sand 1101 Final Product Reference):
   - Ultra-HD 2800x3360 primary overhead 3D view (Cam_Overhead_3D_Realistic, PERSP 46mm, sensor_fit=HORIZONTAL) with 64-sample TAA.
   - Blender 5.3.0 EEVEE Next Raytracing + Fast GI (quality=1.0) + soft 18m overhead studio softbox + 4 shadowless perimeter fills + shadowless sun.
   - AgX + AgX - Punchy color management (exposure=0.32), rich walnut-oak wide planks, stone-taupe bath floors, crisp white cutaway wall top caps, cream interior walls, beveled 3D furniture, zero 2D door-swing floor arcs, and PIL UnsharpMask + clean 4:4:4 JFIF post-pass.
   - Exported as StarRez 1102.png / 1102.jpg plus .blend files (Sand_1102_UltraRealistic_RichColor.blend, Sand_1102_Colored_Textured.blend, Sand_1102_Master.blend, Sand_1102_Masterv2.blend), Sand_1102_Clean.glb, Sand_1102_Clean.obj, and Sand_1102_2D_Blueprint.dxf.
"""
    with open(spec_path, "w", encoding="utf-8") as f:
        f.write(text)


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

    # Copy Polycam X-Ray Blueprint into repo renders
    p_poly_dst = os.path.join(REPO_RENDERS, "polycam-blueprint.png")
    p_poly_src = os.path.join(ICLOUD_ROOT, "11_22_2026_blueprint.png")
    if os.path.exists(p_poly_src):
        shutil.copy2(p_poly_src, p_poly_dst)

    render_jobs = [
        ("1102", cams["overhead_3d"], 2, 2800, 3360),
        ("Sand_1102_UltraRealistic_Overhead_3D", cams["overhead_3d"], 2, 2800, 3360),
        ("Sand_1102_Ortho_2D", cams["ortho"], 2, 2000, 2400),
        ("Sand_1102_TopDown_Before", cams["overhead_3d"], 1, 2000, 2400),
        ("Sand_1102_Dollhouse_3D", cams["dollhouse"], 2, 2200, 1650),
        ("Sand_1102_Closeup_Bath_Kitchen_Entry", cams["closeup_fix"], 2, 2200, 1650),
        ("Sand_1102_Eye_Entry_1102", cams["Cam_Eye_Entry_1102"], 2, 1600, 1200),
        ("Sand_1102_Eye_Kitchen_Stove_Microwave", cams["Cam_Eye_Kitchen_Stove_View"], 2, 1600, 1200),
        ("Sand_1102_Eye_Living", cams["Cam_Eye_Living"], 2, 1600, 1200),
        ("Sand_1102_Eye_Bedroom", cams["Cam_Eye_Bedroom"], 2, 1600, 1200),
        ("Sand_1102_Eye_Bath", cams["Cam_Eye_Bath"], 2, 1600, 1200),
    ]

    for rname in ("Common", "Living", "Room_1", "Bath_1"):
        c = cams[f"Cam_Top_{rname}"]
        asp = c["room_aspect"]
        rx, ry = (1600, max(400, int(1600 / asp))) if asp >= 1 else (max(400, int(1600 * asp)), 1600)
        render_jobs.append((f"Sand_1102_Top_{rname}", c, 2, rx, ry))

    exported_files = []
    for base_name, cam, frame, rx, ry in render_jobs:
        render_png_and_jpg(cam, frame, rx, ry, os.path.join(REPO_RENDERS, base_name))
        exported_files.extend([base_name + ".png", base_name + ".jpg"])

    # Reset active camera, Ultra-HD resolution, and lossless PNG settings before saving .blend files
    scene.camera = cams["overhead_3d"]
    scene.frame_set(2)
    scene.render.resolution_x = 2800
    scene.render.resolution_y = 3360
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"

    # Save 1st .blend: Master Architectural Model
    blend_master_out = os.path.join(ICLOUD_OUT, "Sand_1102_Master.blend")
    blend_master_root = os.path.join(ICLOUD_ROOT, "Sand_1102_Master.blend")
    set_viewport_shading_mode("SOLID")
    bpy.ops.wm.save_as_mainfile(filepath=blend_master_out)
    shutil.copy2(blend_master_out, blend_master_root)

    # Save 2nd .blend: Fully Colored & Textured Model
    set_viewport_shading_mode("MATERIAL")
    blend_colored_out = os.path.join(ICLOUD_OUT, "Sand_1102_Colored_Textured.blend")
    blend_colored_root = os.path.join(ICLOUD_ROOT, "Sand_1102_Colored_Textured.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_colored_out)
    shutil.copy2(blend_colored_out, blend_colored_root)

    # Save 3rd & 4th .blend: Ultra-Realistic Rich Color Overhead 3D + Masterv2
    blend_rich_out = os.path.join(ICLOUD_OUT, "Sand_1102_UltraRealistic_RichColor.blend")
    blend_rich_root = os.path.join(ICLOUD_ROOT, "Sand_1102_UltraRealistic_RichColor.blend")
    blend_v2_out = os.path.join(ICLOUD_OUT, "Sand_1102_Masterv2.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_rich_out)
    shutil.copy2(blend_rich_out, blend_rich_root)
    shutil.copy2(blend_rich_out, blend_v2_out)

    # Write Generation Spec text note
    spec_out = os.path.join(ICLOUD_OUT, "Sand_1102_RichColor_3D_Generation_Spec.txt")
    spec_root = os.path.join(ICLOUD_ROOT, "Sand_1102_RichColor_3D_Generation_Spec.txt")
    write_rich_color_spec_txt(spec_out)
    shutil.copy2(spec_out, spec_root)

    # Export .glb, .obj, .dxf
    glb_icloud = os.path.join(ICLOUD_OUT, "Sand_1102_Clean.glb")
    glb_repo = os.path.join(REPO_RENDERS, "Sand_1102_Clean.glb")
    obj_icloud = os.path.join(ICLOUD_OUT, "Sand_1102_Clean.obj")
    dxf_icloud = os.path.join(ICLOUD_OUT, "Sand_1102_2D_Blueprint.dxf")
    dxf_repo = os.path.join(REPO_RENDERS, "Sand_1102_2D_Blueprint.dxf")

    bpy.ops.export_scene.gltf(filepath=glb_icloud, export_format="GLB", export_apply=True)
    bpy.ops.wm.obj_export(filepath=obj_icloud, export_materials=True)
    write_clean_2d_dxf(dxf_icloud)

    shutil.copy2(glb_icloud, glb_repo)
    shutil.copy2(dxf_icloud, dxf_repo)

    for fname in exported_files:
        src = os.path.join(REPO_RENDERS, fname)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(ICLOUD_OUT, fname))
            shutil.copy2(src, os.path.join(SCRATCH_OUT, fname))

    shutil.copy2(os.path.join(REPO_RENDERS, "1102.png"), os.path.join(ICLOUD_ROOT, "1102.png"))
    shutil.copy2(os.path.join(REPO_RENDERS, "1102.jpg"), os.path.join(ICLOUD_ROOT, "1102.jpg"))
    shutil.copy2(
        os.path.join(REPO_RENDERS, "Sand_1102_UltraRealistic_Overhead_3D.jpg"),
        os.path.join(ICLOUD_ROOT, "Sand_1102_UltraRealistic_Overhead_3D.jpg"),
    )

    print("SAND_1102_ULTRAREALISTIC_RICHCOLOR_COMPLETE")


if __name__ == "__main__":
    main()
