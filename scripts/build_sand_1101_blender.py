#!/usr/bin/env python3
"""Sand 1101 Corrected 2D/3D Floor Plan + Colored/Textured Builder for Blender 5.3.0.

Fixes applied from user screenshots & photo verification:
  1. Bathroom A (North-Middle): Removed extra vertical partition wall & south trap
     so Wet Room is ONE single full-width room behind Door_Bath_A_Wet (Toilet NW +
     58"x33.5" Walk-In Shower along East dividing wall), with the 59" Double-Sink
     Vanity in the open vestibule directly facing Room F's door.
  2. Bathroom B (North-East): 58" Walk-In Shower along North wall, Toilet against
     East wall facing West, 59" Double-Sink Vanity against East vestibule wall,
     and cased entrance off the NE Entry Hallway.
  3. Kitchen Single Straight Row: Dishwasher (24") + Double Sink Base (31") +
     Base Drawer/Cabinet (12.5") + 4-Burner Electric Stove/Oven (30") + East Narrow
     Cabinet (12.2") aligned in ONE continuous East-West row facing South, with
     backing wall (subway-tile backsplash), 30" Hotpoint Over-Range Microwave,
     30" 2-Door Upper Cabinet + exhaust chase directly above the Stove, and the
     27"x28.5"x62" White Fridge in its East alcove south of the row.
  4. Saves BOTH:
     - Sand_1101_Master.blend (Clean CAD/architectural master with Frame 1/2 keyframes)
     - Sand_1101_Colored_Textured.blend (Full photo-matched colors, procedural LVP wood,
       granite, subway tile, cultured marble, glass/chrome details + viewport colors active)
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
# Verified Architectural Constants (Metric, True-Scale)
# ---------------------------------------------------------------------------
WALL_EXT_T = 0.150
WALL_INT_T = 5.0 * INCH     # 0.127 m
WALL_H_CUTAWAY = 1.65       # Clean cutaway height for top-down & dollhouse visibility
WALL_H_KITCHEN = 2.40       # Full wall height behind Stove / Over-Range Microwave / Upper Cabinet
DOOR_H = 80.0 * INCH        # 2.032 m
DOOR_STD_W = 34.0 * INCH    # 0.864 m
DOOR_ENTRY_W = 36.0 * INCH  # 0.914 m

BED_ROOM_W = 147.0 * INCH   # 3.734 m (12' 3")
BED_ROOM_L = 116.0 * INCH   # 2.946 m (9' 8")
RIGHT_WING_W = 149.0 * INCH # 3.785 m (12' 5")

X_WEST_OUTER = 0.0
X_WEST_IN = WALL_EXT_T                                  # 0.150
X_SPINE_W = X_WEST_IN + BED_ROOM_W                      # 3.884
X_SPINE_E = X_SPINE_W + WALL_INT_T                      # 4.011
X_EAST_IN = X_SPINE_E + RIGHT_WING_W                    # 7.796
X_EAST_OUTER = X_EAST_IN + WALL_EXT_T                   # 7.946
X_HALL_END = X_EAST_OUTER + 1.45                        # 9.396 (Proper protruding 1-101 East Entry Hallway)

# Stacked Left Wing Bedrooms (South -> North: C, D, E, F)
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

# Right Wing Kitchen + Proper East Entry Hallway (1-101) + Bathrooms A & B
Y_FRIDGE_WING = 4.950
Y_KITCHEN_FRONT = 6.950
CTR_DEPTH = 27.5 * INCH                                 # 0.6985 m
Y_KITCHEN_BACK = Y_KITCHEN_FRONT + CTR_DEPTH            # 7.6485 m
Y_ENTRY_S = Y_KITCHEN_BACK                              # 7.6485 m (Aligned with Kitchen Counter Walkway)
Y_ENTRY_N = 8.820                                       # 8.820 m (South wall of Bathrooms A & B)
Y_BATH_SOUTH = Y_ENTRY_N                                # 8.820 m
Y_BATH_WET_DIV = 10.500

# Bathroom A (85" W) + Dividing Wall (5") + Bathroom B (59" W) = 149" Right Wing!
X_BATH_DIV = X_SPINE_E + 85.0 * INCH                    # 6.170 m
X_BATH_B_W = X_BATH_DIV + WALL_INT_T                    # 6.297 m (~59.0" clear width to X_EAST_IN!)


# ---------------------------------------------------------------------------
# Scene Reset & Photo-Matched Material Library (Viewport + Render Colored!)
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
    # Set Viewport Display Solid Color so Solid mode shows true colors too!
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
    """Photorealistic wide-plank walnut-oak LVP shader (zero moire, longitudinal grain + bump)."""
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

    # Planks oriented North-South (rotated 90 deg) at realistic architectural plank scale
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

    # Longitudinal wood grain noise stretched vertically along N-S planks
    map_grain = nodes.new("ShaderNodeMapping")
    map_grain.inputs["Scale"].default_value = (16.0, 1.2, 1.0)

    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 5.0
    noise.inputs["Detail"].default_value = 10.0
    noise.inputs["Roughness"].default_value = 0.65

    # Combine plank variation + grain
    mul_plank = nodes.new("ShaderNodeMath")
    mul_plank.operation = "MULTIPLY"
    mul_plank.inputs[1].default_value = 0.55

    mul_grain = nodes.new("ShaderNodeMath")
    mul_grain.operation = "MULTIPLY"
    mul_grain.inputs[1].default_value = 0.45

    add_tone = nodes.new("ShaderNodeMath")
    add_tone.operation = "ADD"

    # Subtle darkening along plank seam mortar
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

    # Bump map from wood grain + plank seams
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
    """Warm travertine/stone-taupe bathroom tile shader matching the reference contrast."""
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

    # 3D raised recessed door panel inset + chrome door handles on both faces (no 2D floor CAD arcs!)
    add_box(name + "_PanelInset", 0.12, leaf_len - 0.12, -leaf_t * 0.5 - 0.004, leaf_t * 0.5 + 0.004, 0.16, leaf_h - 0.14, mats["furn_trim"], col, parent=leaf, bevel=0.003)
    add_box(name + "_Handle", leaf_len - 0.13, leaf_len - 0.05, -leaf_t * 0.5 - 0.035, leaf_t * 0.5 + 0.035, 0.90, 0.94, mats["stainless"], col, parent=leaf, bevel=0.004)


# ---------------------------------------------------------------------------
# Architectural Shell (Corrected Bathroom A, Bathroom B & Kitchen Backing)
# ---------------------------------------------------------------------------
def build_architecture_shell(mats, col):
    # Seamless studio ground plane catching soft outer perimeter drop-shadow halo
    add_box("Studio_Backdrop_Plane", -4.0, 13.5, -3.5, 16.0, -0.04, -0.002, mats["studio_backdrop"], col)

    # Floors (Continuous rich walnut-oak plank across bedrooms/common/entryway + warm stone-taupe in baths)
    add_box("Floor_LeftWing_Wood", X_WEST_IN, X_SPINE_E, Y_SOUTH_IN, YF_1, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Common_Kitchen_Wood", X_SPINE_E, X_EAST_IN, Y_SOUTH_IN, Y_BATH_SOUTH + WALL_INT_T, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Hall_Entry_Wood", X_EAST_IN, X_HALL_END - WALL_EXT_T, Y_ENTRY_S, Y_ENTRY_N, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Bath_A_Wood", X_SPINE_E, X_BATH_DIV, Y_BATH_SOUTH + WALL_INT_T, YF_1, -0.08, 0.0, mats["floor_bath_wood"], col)
    add_box("Floor_Bath_B_Wood", X_BATH_B_W, X_EAST_IN, Y_BATH_SOUTH + WALL_INT_T, YF_1, -0.08, 0.0, mats["floor_bath_wood"], col)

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

    # West Exterior Wall (with Bedroom C, D, E, F windows)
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

    # East Exterior Wall split cleanly around the 1-101 East Entry Hallway (Bathroom B stays North of Entry!)
    add_wall_segment("Wall_East_Main_Lower", X_EAST_IN, X_EAST_OUTER, Y_SOUTH_OUTER, Y_ENTRY_S, mats, col)
    add_wall_segment("Wall_East_BathB_Upper", X_EAST_IN, X_EAST_OUTER, Y_ENTRY_N, Y_NORTH_OUTER, mats, col)

    # Proper Protruding East Entry Hallway (x = 7.796 .. 9.396, y = 7.6485 .. 8.820)
    add_wall_segment("Wall_Entry_South", X_EAST_IN, X_HALL_END, Y_ENTRY_S - WALL_EXT_T, Y_ENTRY_S, mats, col)
    add_wall_segment("Wall_Entry_North", X_EAST_IN, X_HALL_END, Y_ENTRY_N, Y_ENTRY_N + WALL_EXT_T, mats, col)
    ed0 = Y_ENTRY_S + 0.13
    ed1 = ed0 + DOOR_ENTRY_W
    add_wall_segment("Wall_Entry_End_S", X_HALL_END - WALL_EXT_T, X_HALL_END, Y_ENTRY_S, ed0, mats, col)
    add_wall_segment("Wall_Entry_End_N", X_HALL_END - WALL_EXT_T, X_HALL_END, ed1, Y_ENTRY_N, mats, col)
    add_door_assembly("Door_Front_Entry", X_HALL_END - WALL_EXT_T, ed0, 0, 1, DOOR_ENTRY_W, 75, mats, col)

    # Bedroom Dividers
    add_wall_segment("Wall_Div_C_D", X_WEST_IN, X_SPINE_W, YC_1, YD_0, mats, col)
    add_wall_segment("Wall_Div_D_E", X_WEST_IN, X_SPINE_W, YD_1, YE_0, mats, col)
    add_wall_segment("Wall_Div_E_F", X_WEST_IN, X_SPINE_W, YE_1, YF_0, mats, col)

    # Spine Wall + Bedroom Doors + Closets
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

    # Kitchen South Refrigerator Wing Wall & Stove/Microwave Backing Wall
    add_wall_segment("Wall_Kitchen_Fridge_Wing", X_EAST_IN - 0.88, X_EAST_IN, Y_FRIDGE_WING - WALL_INT_T, Y_FRIDGE_WING, mats, col)
    # Full-height backing wall behind the East half of the single kitchen row (Stove + Microwave + Upper Cabinet)
    kb_x0 = X_SPINE_E + 2.68  # 6.691 m (starts cleanly at the West edge of the 30" stove & upper microwave)
    kb_y0 = Y_KITCHEN_BACK
    kb_y1 = kb_y0 + WALL_INT_T
    add_wall_segment("Wall_Kitchen_Stove_Back", kb_x0, X_EAST_IN, kb_y0, kb_y1, mats, col, h=WALL_H_KITCHEN)
    # White subway-tile backsplash panel on South face above counter height (0.88 .. 1.40 m)
    add_box("Kitchen_Subway_Backsplash", kb_x0 + 0.02, X_EAST_IN - 0.01, kb_y0 - 0.012, kb_y0, 0.88, 1.40, mats["subway_tile"], col)

    # ---- BATHROOM A & BATHROOM B (FIXED: Cased openings on North side of Entry Walkway) ----
    # Shared dividing wall between Bathroom A (West) and Bathroom B (East), running cleanly from Y_BATH_SOUTH to YF_1
    add_wall_segment("Wall_Bath_A_B_Div", X_BATH_DIV, X_BATH_B_W, Y_BATH_SOUTH, YF_1, mats, col)

    # South corridor wall separating Entry Walkway (South) from Bathrooms A & B (North):
    # - Open cased entrance into Bathroom A: x = 4.011 .. 5.050 (opposite open Kitchen walkthrough & Room F spine)
    # - Solid vanity-backing + AC grille wall: x = 5.050 .. 6.480 (bridges Bath A vanity, divider wall, and Bath B casing stub)
    # - Open cased entrance into Bathroom B: x = 6.460 .. 7.650 (34"+ clear opening before Bath B vanity)
    # - Short East entryway pier: x = 7.650 .. 7.796 (connects cleanly to North Entry Hallway wall)
    add_wall_segment("Wall_Bath_South_MidPier", 5.050, 6.460, Y_BATH_SOUTH, Y_BATH_SOUTH + WALL_INT_T, mats, col)
    add_wall_segment("Wall_BathB_Entry_EastPier", 7.650, X_EAST_IN, Y_BATH_SOUTH, Y_BATH_SOUTH + WALL_INT_T, mats, col)

    # Bathroom A:
    # - Open front vanity vestibule right across from Room F's door (NO Wall_BathA_West_Upper!)
    # - Wet room spans FULL WIDTH from X_SPINE_E (4.011) to X_BATH_DIV (6.170) behind y = Y_BATH_WET_DIV!
    # - Door_Bath_A_Wet is directly ahead of Room F / hallway on the West side of y = Y_BATH_WET_DIV!
    ba_door_x0 = X_SPINE_E + 0.14
    ba_door_x1 = ba_door_x0 + DOOR_STD_W
    add_wall_segment("Wall_BathA_Wet_L", X_SPINE_E, ba_door_x0, Y_BATH_WET_DIV, Y_BATH_WET_DIV + WALL_INT_T, mats, col)
    add_wall_segment("Wall_BathA_Wet_R", ba_door_x1, X_BATH_DIV, Y_BATH_WET_DIV, Y_BATH_WET_DIV + WALL_INT_T, mats, col)
    add_door_assembly("Door_Bath_A_Wet", ba_door_x0, Y_BATH_WET_DIV + WALL_INT_T, 1, 0, DOOR_STD_W, 55, mats, col)

    # Bathroom B:
    # - Wet Room horizontal wall + 34" door on West side of Bath B (matching Bathroom_B__IMG_5393.jpg!)
    bb_door_x0 = X_BATH_B_W + 0.08
    bb_door_x1 = bb_door_x0 + 0.78
    add_wall_segment("Wall_BathB_Wet_R", bb_door_x1, X_EAST_IN, Y_BATH_WET_DIV, Y_BATH_WET_DIV + WALL_INT_T, mats, col)
    add_door_assembly("Door_Bath_B_Wet", bb_door_x0, Y_BATH_WET_DIV + WALL_INT_T, 1, 0, 0.78, 55, mats, col)


# ---------------------------------------------------------------------------
# Fixed Kitchen (Single Straight E-W Row + Microwave) & Bathroom Fixtures
# ---------------------------------------------------------------------------
def build_fixtures(mats, col):
    # ---- Bedroom Wire Closet Shelves ----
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

    # ---- Kitchen Fixtures: SINGLE STRAIGHT EAST-WEST ROW (y = Y_KITCHEN_FRONT .. Y_KITCHEN_BACK) ----
    # Order from West end (x = 4.98 m, leaving ~0.97 m hallway past Room E) to East Exterior Wall (7.796 m):
    #   1. Kenmore Dishwasher (24" W = 0.610 m): 4.98 .. 5.59
    #   2. Sink Base 2-Door Cabinet (31" W = 0.787 m): 5.59 .. 6.38 (with Double Sink on Granite Counter)
    #   3. Mid 1-Drawer/1-Door Cabinet (12.5" W = 0.318 m): 6.38 .. 6.70
    #   4. 4-Burner Electric Stove / Oven (30" W = 0.762 m): 6.70 .. 7.46
    #   5. East 1-Drawer/1-Door Cabinet (13" W = 0.336 m): 7.46 .. 7.796
    ctr_h = 34.5 * INCH       # 0.876 m standard counter height (IMG_5441/5442!)
    y0, y1 = Y_KITCHEN_FRONT, Y_KITCHEN_BACK

    x_dw0, x_dw1 = 4.980, 4.980 + 24.0 * INCH
    x_snk0, x_snk1 = x_dw1, x_dw1 + 31.0 * INCH
    x_mid0, x_mid1 = x_snk1, x_snk1 + 12.5 * INCH
    x_stv0, x_stv1 = x_mid1, x_mid1 + 30.0 * INCH
    x_ecab0, x_ecab1 = x_stv1, X_EAST_IN

    # 1. Dishwasher (Kenmore 24" White, facing South)
    add_box("Kitchen_Dishwasher_Body", x_dw0, x_dw1, y0, y1, 0.0, ctr_h - 0.04, mats["appliance_white"], col, bevel=0.008)
    add_box("Kitchen_Dishwasher_ControlStrip", x_dw0 + 0.03, x_dw1 - 0.03, y0 - 0.012, y0, ctr_h - 0.14, ctr_h - 0.06, mats["cabinet_seam"], col, bevel=0.003)

    # 2 & 3. Sink + Mid Base Cabinets + Continuous Granite Top Left of Stove
    add_box("Kitchen_Peninsula_Base", x_snk0, x_mid1, y0 + 0.02, y1 - 0.02, 0.0, ctr_h - 0.04, mats["furn_white"], col, bevel=0.006)
    add_box("Kitchen_Peninsula_GraniteTop", x_dw0 - 0.02, x_mid1, y0 - 0.01, y1 + 0.01, ctr_h - 0.04, ctr_h, mats["granite"], col, bevel=0.008)
    # Brushed stainless cabinet door pulls on South face
    for hx in (x_snk0 + 0.34, x_snk0 + 0.44, x_mid0 + 0.16):
        add_box(f"Kitchen_Pull_{hx:.2f}", hx - 0.01, hx + 0.01, y0 - 0.02, y0, 0.62, 0.74, mats["stainless"], col, bevel=0.003)

    # Double Stainless Steel Kitchen Sink + Gooseneck Faucet
    sx0, sx1 = x_snk0 + 0.06, x_snk1 - 0.06
    sy0, sy1 = y0 + 0.09, y1 - 0.11
    add_box("Kitchen_Sink_Rim", sx0, sx1, sy0, sy1, ctr_h, ctr_h + 0.016, mats["stainless"], col, bevel=0.006)
    mid_sx = 0.5 * (sx0 + sx1)
    add_box("Kitchen_Sink_BasinL", sx0 + 0.04, mid_sx - 0.015, sy0 + 0.04, sy1 - 0.04, ctr_h + 0.015, ctr_h + 0.019, mats["basin_shadow"], col)
    add_box("Kitchen_Sink_BasinR", mid_sx + 0.015, sx1 - 0.04, sy0 + 0.04, sy1 - 0.04, ctr_h + 0.015, ctr_h + 0.019, mats["basin_shadow"], col)
    add_cylinder("Kitchen_Sink_DrainL", 0.5 * (sx0 + 0.04 + mid_sx - 0.015), 0.5 * (sy0 + sy1), ctr_h + 0.018, 0.028, 0.004, 16, mats["stainless"], col)
    add_cylinder("Kitchen_Sink_DrainR", 0.5 * (mid_sx + 0.015 + sx1 - 0.04), 0.5 * (sy0 + sy1), ctr_h + 0.018, 0.028, 0.004, 16, mats["stainless"], col)
    add_cylinder("Kitchen_Sink_Faucet", mid_sx, sy1 - 0.02, ctr_h + 0.015, 0.018, 0.24, 14, mats["stainless"], col)
    add_box("Kitchen_Sink_FaucetArm", mid_sx - 0.014, mid_sx + 0.014, sy1 - 0.14, sy1 - 0.01, ctr_h + 0.23, ctr_h + 0.255, mats["stainless"], col, bevel=0.005)

    # 4. 4-Burner White Electric Stove / Oven IN THE EXACT SAME ROW facing South (30" W)
    add_box("Kitchen_Stove_Body", x_stv0 + 0.005, x_stv1 - 0.005, y0, y1, 0.0, ctr_h + 0.01, mats["appliance_white"], col, bevel=0.008)
    # Oven front black glass window + white oven handle (South face)
    add_box("Kitchen_Stove_OvenWindow", x_stv0 + 0.14, x_stv1 - 0.14, y0 - 0.012, y0, 0.30, 0.56, mats["stove_dark"], col, bevel=0.004)
    add_box("Kitchen_Stove_OvenHandle", x_stv0 + 0.08, x_stv1 - 0.08, y0 - 0.045, y0 - 0.01, 0.68, 0.72, mats["appliance_white"], col, bevel=0.004)
    # Rear stove control backsplash
    add_box("Kitchen_Stove_BackPanel", x_stv0 + 0.005, x_stv1 - 0.005, y1 - 0.10, y1, ctr_h + 0.01, ctr_h + 0.24, mats["appliance_white"], col, bevel=0.006)
    # 4 Black Coil Burners on cooktop
    for bx in (x_stv0 + 0.21, x_stv1 - 0.21):
        for by in (y0 + 0.18, y1 - 0.24):
            add_cylinder(f"Stove_Burner_{bx:.2f}_{by:.2f}", bx, by, ctr_h + 0.01, 0.088, 0.012, 24, mats["stove_dark"], col)

    # 5. East Narrow Cabinet + Granite Top between Stove & East Wall
    add_box("Kitchen_East_Cabinet_Base", x_ecab0, x_ecab1, y0 + 0.02, y1, 0.0, ctr_h - 0.04, mats["furn_white"], col, bevel=0.006)
    add_box("Kitchen_East_Cabinet_GraniteTop", x_ecab0, x_ecab1, y0 - 0.01, y1, ctr_h - 0.04, ctr_h, mats["granite"], col, bevel=0.008)

    # ---- HOTPOINT WHITE OVER-RANGE MICROWAVE & UPPER CABINET (Directly above the 30" Stove!) ----
    mw_z0 = ctr_h + 0.50       # ~1.38 m bottom above range
    mw_z1 = mw_z0 + 16.5 * INCH  # ~1.80 m top of microwave
    cab_z1 = mw_z1 + 15.0 * INCH # ~2.18 m top of upper cabinet
    mw_y0 = y1 - 16.0 * INCH
    uc_y0 = y1 - 12.5 * INCH

    add_box("Kitchen_OverRange_Microwave_Body", x_stv0 + 0.005, x_stv1 - 0.005, mw_y0, y1, mw_z0, mw_z1, mats["appliance_white"], col, bevel=0.008)
    add_box("Kitchen_Microwave_Window", x_stv0 + 0.06, x_stv1 - 0.22, mw_y0 - 0.012, mw_y0, mw_z0 + 0.05, mw_z1 - 0.05, mats["stove_dark"], col, bevel=0.003)
    add_box("Kitchen_Microwave_Handle", x_stv1 - 0.20, x_stv1 - 0.18, mw_y0 - 0.035, mw_y0, mw_z0 + 0.08, mw_z1 - 0.08, mats["appliance_white"], col, bevel=0.003)

    add_box("Kitchen_Upper_Cabinet_Stove", x_stv0 + 0.005, x_stv1 - 0.005, uc_y0, y1, mw_z1 + 0.01, cab_z1, mats["furn_white"], col, bevel=0.008)
    for hx in (0.5 * (x_stv0 + x_stv1) - 0.04, 0.5 * (x_stv0 + x_stv1) + 0.04):
        add_box(f"Kitchen_UpperCab_Pull_{hx:.2f}", hx - 0.008, hx + 0.008, uc_y0 - 0.025, uc_y0, mw_z1 + 0.05, mw_z1 + 0.18, mats["stainless"], col, bevel=0.003)

    # Drywall Vent Chase column next to East wall/cabinet (seen in IMG_5380/5437)
    add_box("Kitchen_Upper_Chase_East", x_ecab0, x_ecab1, y1 - 0.34, y1, ctr_h, WALL_H_KITCHEN, mats["wall_body"], col)

    # White Top-Freezer Refrigerator (27" W x 28.5" D x 62" H) in South Kitchen Alcove facing West
    fr_w, fr_d, fr_h = 27.0 * INCH, 28.5 * INCH, 62.0 * INCH
    add_box("Kitchen_Fridge_Body", X_EAST_IN - fr_d, X_EAST_IN - 0.02, Y_FRIDGE_WING + 0.12, Y_FRIDGE_WING + 0.12 + fr_w, 0.0, min(fr_h, WALL_H_CUTAWAY - 0.05), mats["appliance_white"], col, bevel=0.012)
    add_box("Kitchen_Fridge_Handle", X_EAST_IN - fr_d - 0.025, X_EAST_IN - fr_d, Y_FRIDGE_WING + 0.16, Y_FRIDGE_WING + 0.19, 0.72, 1.38, mats["metal_frame"], col, bevel=0.004)

    # ---- BATHROOM A & BATHROOM B FIXTURES (Recessed Sinks, Sculpted Walk-In Showers & Toilets) ----
    van_len = 59.0 * INCH    # 1.499 m
    van_dep = 22.0 * INCH    # 0.559 m
    van_h = 34.0 * INCH      # 0.864 m
    shw_w = 58.0 * INCH      # 1.473 m
    shw_d = 33.5 * INCH      # 0.851 m

    def build_vanity_sink(prefix, cx, cy, wall_x, facing_west=True):
        # Raised beveled porcelain outer rim + recessed darker bowl + chrome drain & 3D faucet spout
        add_cylinder(f"{prefix}_Rim", cx, cy, van_h, 0.20, 0.022, 28, mats["porcelain"], col)
        add_cylinder(f"{prefix}_Bowl", cx, cy, van_h + 0.014, 0.165, 0.010, 28, mats["basin_shadow"], col)
        add_cylinder(f"{prefix}_Drain", cx, cy, van_h + 0.018, 0.026, 0.008, 16, mats["stainless"], col)
        fx = wall_x - 0.08 if facing_west else wall_x + 0.08
        sx0, sx1 = (fx - 0.11, fx + 0.015) if facing_west else (fx - 0.015, fx + 0.11)
        add_cylinder(f"{prefix}_FaucetBase", fx, cy, van_h, 0.020, 0.11, 14, mats["stainless"], col)
        add_box(f"{prefix}_FaucetSpout", sx0, sx1, cy - 0.014, cy + 0.014, van_h + 0.09, van_h + 0.115, mats["stainless"], col, bevel=0.004)
        add_box(f"{prefix}_FaucetHandleL", fx - 0.012, fx + 0.012, cy - 0.08, cy - 0.04, van_h + 0.01, van_h + 0.045, mats["stainless"], col, bevel=0.003)
        add_box(f"{prefix}_FaucetHandleR", fx - 0.012, fx + 0.012, cy + 0.04, cy + 0.08, van_h + 0.01, van_h + 0.045, mats["stainless"], col, bevel=0.003)

    # Bathroom A Double Vanity (against East dividing wall X_BATH_DIV, facing West toward Room F door!)
    van_y0 = Y_BATH_SOUTH + WALL_INT_T + 0.04
    van_y1 = van_y0 + van_len
    add_box("BathA_Vanity_Base", X_BATH_DIV - van_dep, X_BATH_DIV, van_y0, van_y1, 0.0, van_h - 0.04, mats["furn_white"], col, bevel=0.006)
    add_box("BathA_Vanity_Trim", X_BATH_DIV - van_dep - 0.005, X_BATH_DIV, van_y0 - 0.004, van_y1 + 0.004, 0.0, 0.09, mats["furn_trim"], col)
    add_box("BathA_Vanity_MarbleTop", X_BATH_DIV - van_dep - 0.015, X_BATH_DIV, van_y0 - 0.01, van_y1 + 0.01, van_h - 0.04, van_h, mats["marble_vanity"], col, bevel=0.008)
    add_box("BathA_Mirror", X_BATH_DIV - 0.02, X_BATH_DIV, van_y0 + 0.02, van_y1 - 0.02, van_h + 0.14, min(WALL_H_CUTAWAY - 0.04, 1.60), mats["mirror_glass"], col)
    for idx, sy_off in enumerate([0.40, 1.10]):
        build_vanity_sink(f"BathA_Sink_{idx+1}", X_BATH_DIV - 0.5 * van_dep, van_y0 + sy_off, X_BATH_DIV, facing_west=True)

    # Bathroom A Single Full-Width Wet Room:
    # - Sculpted Porcelain Toilet (beveled tank + lid + chrome flush handle + contoured seat + dark bowl shadow)
    tx0, tx1, ty0, ty1 = X_SPINE_E + 0.42, X_SPINE_E + 0.88, YF_1 - 0.24, YF_1 - 0.02
    add_box("BathA_Toilet_Tank", tx0, tx1, ty0, ty1, 0.0, 0.72, mats["porcelain"], col, bevel=0.012)
    add_box("BathA_Toilet_TankLid", tx0 - 0.012, tx1 + 0.012, ty0 - 0.012, ty1 + 0.012, 0.72, 0.76, mats["porcelain"], col, bevel=0.008)
    add_box("BathA_Toilet_FlushHandle", tx0 - 0.025, tx0 + 0.015, ty0 - 0.015, ty0 + 0.01, 0.65, 0.68, mats["stainless"], col, bevel=0.003)
    add_box("BathA_Toilet_Base", X_SPINE_E + 0.50, X_SPINE_E + 0.80, YF_1 - 0.54, ty0 + 0.02, 0.0, 0.36, mats["porcelain"], col, bevel=0.010)
    add_cylinder("BathA_Toilet_SeatRim", X_SPINE_E + 0.65, YF_1 - 0.44, 0.36, 0.195, 0.045, 28, mats["porcelain"], col)
    add_cylinder("BathA_Toilet_BowlInner", X_SPINE_E + 0.65, YF_1 - 0.44, 0.37, 0.135, 0.040, 24, mats["basin_shadow"], col)

    # - Sculpted Walk-In Shower (58" N-S x 33.5" E-W) along East wall (recessed pan + 4 beveled curbs + center drain + chrome valve/head)
    sa_x0, sa_x1 = X_BATH_DIV - shw_d, X_BATH_DIV
    sa_y0, sa_y1 = YF_1 - shw_w, YF_1
    add_box("BathA_Shower_Floor", sa_x0 + 0.07, sa_x1 - 0.04, sa_y0 + 0.07, sa_y1 - 0.04, 0.0, 0.06, mats["shower_acrylic"], col)
    add_box("BathA_Shower_CurbW", sa_x0, sa_x0 + 0.08, sa_y0, sa_y1, 0.0, 0.20, mats["porcelain"], col, bevel=0.008)
    add_box("BathA_Shower_CurbS", sa_x0, sa_x1, sa_y0, sa_y0 + 0.08, 0.0, 0.20, mats["porcelain"], col, bevel=0.008)
    add_box("BathA_Shower_CurbE", sa_x1 - 0.05, sa_x1, sa_y0, sa_y1, 0.0, 0.20, mats["shower_acrylic"], col, bevel=0.008)
    add_box("BathA_Shower_CurbN", sa_x0, sa_x1, sa_y1 - 0.05, sa_y1, 0.0, 0.20, mats["shower_acrylic"], col, bevel=0.008)
    add_box("BathA_Shower_BackWallE", X_BATH_DIV - 0.03, X_BATH_DIV, sa_y0, sa_y1, 0.20, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_box("BathA_Shower_BackWallN", sa_x0, sa_x1, sa_y1 - 0.03, sa_y1, 0.20, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_box("BathA_Shower_Drain", 0.5 * (sa_x0 + sa_x1) - 0.055, 0.5 * (sa_x0 + sa_x1) + 0.055, 0.5 * (sa_y0 + sa_y1) - 0.055, 0.5 * (sa_y0 + sa_y1) + 0.055, 0.06, 0.066, mats["metal_frame"], col, bevel=0.002)
    add_cylinder("BathA_Shower_Valve", X_BATH_DIV - 0.04, 0.5 * (sa_y0 + sa_y1), 1.12, 0.045, 0.025, 18, mats["stainless"], col)
    add_box("BathA_Shower_Arm", X_BATH_DIV - 0.18, X_BATH_DIV - 0.03, 0.5 * (sa_y0 + sa_y1) - 0.015, 0.5 * (sa_y0 + sa_y1) + 0.015, 1.50, 1.53, mats["stainless"], col, bevel=0.004)
    add_cylinder("BathA_Shower_Head", X_BATH_DIV - 0.19, 0.5 * (sa_y0 + sa_y1), 1.45, 0.048, 0.04, 18, mats["stainless"], col)

    # Bathroom B Double Vanity (against East exterior wall X_EAST_IN, facing West)
    add_box("BathB_Vanity_Base", X_EAST_IN - van_dep, X_EAST_IN, van_y0, van_y1, 0.0, van_h - 0.04, mats["furn_white"], col, bevel=0.006)
    add_box("BathB_Vanity_Trim", X_EAST_IN - van_dep - 0.005, X_EAST_IN, van_y0 - 0.004, van_y1 + 0.004, 0.0, 0.09, mats["furn_trim"], col)
    add_box("BathB_Vanity_MarbleTop", X_EAST_IN - van_dep - 0.015, X_EAST_IN, van_y0 - 0.01, van_y1 + 0.01, van_h - 0.04, van_h, mats["marble_vanity"], col, bevel=0.008)
    add_box("BathB_Mirror", X_EAST_IN - 0.02, X_EAST_IN, van_y0 + 0.02, van_y1 - 0.02, van_h + 0.14, min(WALL_H_CUTAWAY - 0.04, 1.60), mats["mirror_glass"], col)
    for idx, sy_off in enumerate([0.40, 1.10]):
        build_vanity_sink(f"BathB_Sink_{idx+1}", X_EAST_IN - 0.5 * van_dep, van_y0 + sy_off, X_EAST_IN, facing_west=True)

    # Bathroom B Wet Room (59" wide): Walk-in Shower across North wall + Sculpted Toilet on East wall
    sb_x0, sb_x1 = X_BATH_B_W + 0.01, X_EAST_IN - 0.01
    sb_y0, sb_y1 = YF_1 - shw_d, YF_1
    add_box("BathB_Shower_Floor", sb_x0 + 0.04, sb_x1 - 0.04, sb_y0 + 0.07, sb_y1 - 0.04, 0.0, 0.06, mats["shower_acrylic"], col)
    add_box("BathB_Shower_CurbS", sb_x0, sb_x1, sb_y0, sb_y0 + 0.08, 0.0, 0.20, mats["porcelain"], col, bevel=0.008)
    add_box("BathB_Shower_CurbW", sb_x0, sb_x0 + 0.05, sb_y0, sb_y1, 0.0, 0.20, mats["shower_acrylic"], col, bevel=0.008)
    add_box("BathB_Shower_CurbE", sb_x1 - 0.05, sb_x1, sb_y0, sb_y1, 0.0, 0.20, mats["shower_acrylic"], col, bevel=0.008)
    add_box("BathB_Shower_CurbN", sb_x0, sb_x1, sb_y1 - 0.05, sb_y1, 0.0, 0.20, mats["shower_acrylic"], col, bevel=0.008)
    add_box("BathB_Shower_BackWallN", sb_x0, sb_x1, sb_y1 - 0.03, sb_y1, 0.20, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_box("BathB_Shower_BackWallE", sb_x1 - 0.03, sb_x1, sb_y0, sb_y1, 0.20, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_box("BathB_Shower_Drain", 0.5 * (sb_x0 + sb_x1) - 0.055, 0.5 * (sb_x0 + sb_x1) + 0.055, 0.5 * (sb_y0 + sb_y1) - 0.055, 0.5 * (sb_y0 + sb_y1) + 0.055, 0.06, 0.066, mats["metal_frame"], col, bevel=0.002)
    add_cylinder("BathB_Shower_Valve", 0.5 * (sb_x0 + sb_x1), sb_y1 - 0.04, 1.12, 0.045, 0.025, 18, mats["stainless"], col)
    add_box("BathB_Shower_Arm", 0.5 * (sb_x0 + sb_x1) - 0.015, 0.5 * (sb_x0 + sb_x1) + 0.015, sb_y1 - 0.18, sb_y1 - 0.03, 1.50, 1.53, mats["stainless"], col, bevel=0.004)
    add_cylinder("BathB_Shower_Head", 0.5 * (sb_x0 + sb_x1), sb_y1 - 0.19, 1.45, 0.048, 0.04, 18, mats["stainless"], col)

    tbx0, tbx1 = X_EAST_IN - 0.24, X_EAST_IN - 0.02
    tby0, tby1 = Y_BATH_WET_DIV + WALL_INT_T + 0.22, Y_BATH_WET_DIV + WALL_INT_T + 0.68
    add_box("BathB_Toilet_Tank", tbx0, tbx1, tby0, tby1, 0.0, 0.72, mats["porcelain"], col, bevel=0.012)
    add_box("BathB_Toilet_TankLid", tbx0 - 0.012, tbx1 + 0.012, tby0 - 0.012, tby1 + 0.012, 0.72, 0.76, mats["porcelain"], col, bevel=0.008)
    add_box("BathB_Toilet_FlushHandle", tbx0 - 0.015, tbx0 + 0.01, tby0 - 0.025, tby0 + 0.015, 0.65, 0.68, mats["stainless"], col, bevel=0.003)
    add_box("BathB_Toilet_Base", X_EAST_IN - 0.54, tbx0 + 0.02, tby0 + 0.08, tby1 - 0.08, 0.0, 0.36, mats["porcelain"], col, bevel=0.010)
    add_cylinder("BathB_Toilet_SeatRim", X_EAST_IN - 0.44, 0.5 * (tby0 + tby1), 0.36, 0.195, 0.045, 28, mats["porcelain"], col)
    add_cylinder("BathB_Toilet_BowlInner", X_EAST_IN - 0.44, 0.5 * (tby0 + tby1), 0.37, 0.135, 0.040, 24, mats["basin_shadow"], col)


# ---------------------------------------------------------------------------
# Movable Clean Furniture Generators (Beveled 3D + Edge Trim Contrast)
# ---------------------------------------------------------------------------
def build_bed_asset(name, mats, col):
    w, l = 54.5 * INCH, 80.0 * INCH
    deck_h, hb_h, mat_h = 22.0 * INCH, 46.5 * INCH, 8.5 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_Platform", -w * 0.5, w * 0.5, -l * 0.5, l * 0.5, 0.08, deck_h, mats["furn_white"], col, parent=root, bevel=0.008)
    # Distinct side-rail & corner-post trim so bed frame edges read crisply overhead
    add_box(name + "_SideRailL", -w * 0.5 - 0.005, -w * 0.5 + 0.03, -l * 0.5 + 0.07, l * 0.5 - 0.05, deck_h - 0.10, deck_h + 0.02, mats["furn_trim"], col, parent=root, bevel=0.004)
    add_box(name + "_SideRailR", w * 0.5 - 0.03, w * 0.5 + 0.005, -l * 0.5 + 0.07, l * 0.5 - 0.05, deck_h - 0.10, deck_h + 0.02, mats["furn_trim"], col, parent=root, bevel=0.004)
    add_box(name + "_Headboard", -w * 0.5, w * 0.5, -l * 0.5, -l * 0.5 + 0.07, 0.0, hb_h, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_HeadboardCap", -w * 0.5 - 0.008, w * 0.5 + 0.008, -l * 0.5 - 0.005, -l * 0.5 + 0.075, hb_h - 0.03, hb_h + 0.01, mats["furn_trim"], col, parent=root, bevel=0.005)
    add_box(name + "_Footboard", -w * 0.5, w * 0.5, l * 0.5 - 0.05, l * 0.5, 0.0, deck_h + 0.08, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_FootboardCap", -w * 0.5 - 0.006, w * 0.5 + 0.006, l * 0.5 - 0.054, l * 0.5 + 0.004, deck_h + 0.05, deck_h + 0.09, mats["furn_trim"], col, parent=root, bevel=0.005)
    for px in (-w * 0.5 + 0.025, w * 0.5 - 0.025):
        add_box(f"{name}_PostHB_{px:.2f}", px - 0.03, px + 0.03, -l * 0.5 - 0.008, -l * 0.5 + 0.078, 0.0, hb_h + 0.02, mats["furn_trim"], col, parent=root, bevel=0.006)
        add_box(f"{name}_PostFB_{px:.2f}", px - 0.028, px + 0.028, l * 0.5 - 0.058, l * 0.5 + 0.008, 0.0, deck_h + 0.10, mats["furn_trim"], col, parent=root, bevel=0.006)
    # Bare Deep Naval-Blue SCAD Mattress (no bedding/pillows) with smooth rounded bevel
    add_box(name + "_NavyMattress", -w * 0.46, w * 0.46, -l * 0.5 + 0.08, l * 0.5 - 0.06, deck_h, deck_h + mat_h - 0.012, mats["navy_mattress"], col, parent=root, bevel=0.025)
    add_box(name + "_NavyMattressPiping", -w * 0.452, w * 0.452, -l * 0.5 + 0.088, l * 0.5 - 0.068, deck_h + mat_h - 0.018, deck_h + mat_h, mats["mattress_piping"], col, parent=root, bevel=0.012)
    return root


def build_dresser_asset(name, mats, col):
    w, d, h = 21.0 * INCH, 24.0 * INCH, 20.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_Body", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, 0.0, h - 0.025, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_Top", -w * 0.5 - 0.008, w * 0.5 + 0.008, -d * 0.5 - 0.008, d * 0.5 + 0.008, h - 0.025, h, mats["furn_trim"], col, parent=root, bevel=0.006)
    add_box(name + "_DrawerTop", -w * 0.45, w * 0.45, d * 0.5, d * 0.5 + 0.016, h * 0.52, h * 0.92, mats["metal_frame"], col, parent=root, bevel=0.004)
    add_box(name + "_DrawerBot", -w * 0.45, w * 0.45, d * 0.5, d * 0.5 + 0.016, h * 0.06, h * 0.46, mats["metal_frame"], col, parent=root, bevel=0.004)
    return root


def build_desk_asset(name, mats, col):
    w, d, h = 48.0 * INCH, 24.0 * INCH, 31.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_EdgeBand", -w * 0.5 - 0.006, w * 0.5 + 0.006, -d * 0.5 - 0.006, d * 0.5 + 0.006, h - 0.036, h - 0.006, mats["furn_trim"], col, parent=root, bevel=0.006)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.032, h, mats["furn_white"], col, parent=root, bevel=0.008)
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


def build_sofa_asset(name, mats, col):
    w, d = 75.0 * INCH, 32.5 * INCH
    arm_h, seat_h, back_h = 23.5 * INCH, 17.5 * INCH, 29.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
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


def build_coffee_table_asset(name, mats, col):
    w, d, h = 33.75 * INCH, 21.75 * INCH, 18.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_EdgeBand", -w * 0.5 - 0.006, w * 0.5 + 0.006, -d * 0.5 - 0.006, d * 0.5 + 0.006, h - 0.034, h - 0.004, mats["furn_trim"], col, parent=root, bevel=0.006)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.03, h, mats["furn_white"], col, parent=root, bevel=0.008)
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


def build_dining_table_asset(name, mats, col):
    w, d, h = 48.5 * INCH, 30.0 * INCH, 30.0 * INCH
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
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
    # Rooms C, D, E, F
    bed_c, drs_c, dsk_c, chr_c = build_bed_asset("Bed_Room_C", mats, col), build_dresser_asset("Dresser_Room_C", mats, col), build_desk_asset("Desk_Room_C", mats, col), build_chair_asset("Chair_Room_C", mats, col)
    set_pose_keyframe(bed_c, 1, X_WEST_IN + 1.03, YC_1 - 0.72, -90)
    set_pose_keyframe(drs_c, 1, X_WEST_IN + 2.48, YC_1 - 0.34, 180)
    set_pose_keyframe(dsk_c, 1, 1.82, YC_0 + 0.34, 180)
    set_pose_keyframe(chr_c, 1, 1.85, YC_0 + 0.78, 170)
    set_pose_keyframe(bed_c, 2, X_WEST_IN + 1.03, YC_1 - 0.74, -90)
    set_pose_keyframe(drs_c, 2, X_WEST_IN + 1.05, YC_1 - 0.74, 0)
    set_pose_keyframe(dsk_c, 2, X_WEST_IN + 2.48, YC_0 + 0.34, 180)
    set_pose_keyframe(chr_c, 2, X_WEST_IN + 2.48, YC_0 + 0.76, 180)

    bed_d, drs_d, dsk_d, chr_d = build_bed_asset("Bed_Room_D", mats, col), build_dresser_asset("Dresser_Room_D", mats, col), build_desk_asset("Desk_Room_D", mats, col), build_chair_asset("Chair_Room_D", mats, col)
    set_pose_keyframe(bed_d, 1, X_WEST_IN + 1.03, YD_1 - 0.73, -90)
    set_pose_keyframe(drs_d, 1, X_WEST_IN + 2.42, YD_0 + 0.34, 0)
    set_pose_keyframe(dsk_d, 1, 1.80, YD_0 + 0.34, 180)
    set_pose_keyframe(chr_d, 1, 1.84, YD_0 + 0.80, 155)
    set_pose_keyframe(bed_d, 2, X_WEST_IN + 1.03, YD_1 - 0.74, -90)
    set_pose_keyframe(drs_d, 2, X_WEST_IN + 1.05, YD_1 - 0.74, 0)
    set_pose_keyframe(dsk_d, 2, X_WEST_IN + 1.85, YD_0 + 0.34, 180)
    set_pose_keyframe(chr_d, 2, X_WEST_IN + 1.85, YD_0 + 0.76, 180)

    bed_e, drs_e, dsk_e, chr_e = build_bed_asset("Bed_Room_E", mats, col), build_dresser_asset("Dresser_Room_E", mats, col), build_desk_asset("Desk_Room_E", mats, col), build_chair_asset("Chair_Room_E", mats, col)
    set_pose_keyframe(bed_e, 1, X_WEST_IN + 1.03, YE_0 + 0.74, -90)
    set_pose_keyframe(drs_e, 1, 2.38, YE_1 - 0.36, 180)
    set_pose_keyframe(dsk_e, 1, 1.85, YE_1 - 0.34, 0)
    set_pose_keyframe(chr_e, 1, 1.88, YE_1 - 0.78, 18)
    set_pose_keyframe(bed_e, 2, X_WEST_IN + 1.03, YE_1 - 0.74, -90)
    set_pose_keyframe(drs_e, 2, X_WEST_IN + 1.05, YE_1 - 0.74, 0)
    set_pose_keyframe(dsk_e, 2, X_WEST_IN + 1.85, YE_0 + 0.34, 180)
    set_pose_keyframe(chr_e, 2, X_WEST_IN + 1.85, YE_0 + 0.76, 180)

    bed_f, drs_f, dsk_f, chr_f = build_bed_asset("Bed_Room_F", mats, col), build_dresser_asset("Dresser_Room_F", mats, col), build_desk_asset("Desk_Room_F", mats, col), build_chair_asset("Chair_Room_F", mats, col)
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
    dc1, dc2, dc3, dc4 = build_chair_asset("DiningChair_1", mats, col), build_chair_asset("DiningChair_2", mats, col), build_chair_asset("DiningChair_3", mats, col), build_chair_asset("DiningChair_4", mats, col)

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
    set_pose_keyframe(dining, 2, 6.28, 3.65, 0)
    set_pose_keyframe(dc1, 2, 5.98, 4.15, 180)
    set_pose_keyframe(dc2, 2, 6.58, 4.15, 180)
    set_pose_keyframe(dc3, 2, 5.98, 3.15, 0)
    set_pose_keyframe(dc4, 2, 6.58, 3.15, 0)


# ---------------------------------------------------------------------------
# Shadowless Studio Lighting & Cameras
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

    # EEVEE Next Raytracing + Fast GI + High-Sample TAA for zero pixelation & soft ambient contact depth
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

    world = bpy.data.worlds.new("Sand1101_World")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.94, 0.93, 0.92, 1.0)
        bg.inputs["Strength"].default_value = 0.72

    # Soft Overhead Studio Softbox (gentle ambient contact shadows, NO harsh wall shadows) + Perimeter Fill
    sun_data = bpy.data.lights.new("Sun_Main_Shadowless", type="SUN")
    sun_data.energy = 0.75
    sun_data.use_shadow = False
    sun_obj = bpy.data.objects.new("Sun_Main_Shadowless", sun_data)
    sun_obj.location = (4.7, 6.2, 16.0)
    sun_obj.rotation_euler = (math.radians(4), math.radians(-3), 0.0)
    col.objects.link(sun_obj)

    top_data = bpy.data.lights.new("Area_Fill_Top_Softbox", type="AREA")
    top_data.energy = 680.0
    top_data.size = 18.0
    top_data.use_shadow = True
    top_obj = bpy.data.objects.new("Area_Fill_Top_Softbox", top_data)
    top_obj.location = (4.7, 6.2, 12.5)
    aim_camera_at(top_obj, (4.7, 6.2, 0.0))
    col.objects.link(top_obj)

    fill_specs = [
        ("Area_Fill_South_Shadowless", (4.7, -3.5, 6.5), (4.7, 6.2, 0.8), 150.0, 12.0),
        ("Area_Fill_North_Shadowless", (4.7, 16.0, 6.5), (4.7, 6.2, 0.8), 150.0, 12.0),
        ("Area_Fill_East_Shadowless", (13.5, 6.2, 6.5), (4.7, 6.2, 0.8), 175.0, 12.0),
        ("Area_Fill_West_Shadowless", (-4.5, 6.2, 6.5), (4.7, 6.2, 0.8), 145.0, 12.0),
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

    # Primary Ultra-HD Overhead 3D Perspective Camera (Single Overhead View w/ Subtle 3D Depth)
    cam_overhead3d_data = bpy.data.cameras.new("Cam_Overhead_3D_Realistic")
    cam_overhead3d_data.type = "PERSP"
    cam_overhead3d_data.sensor_fit = "HORIZONTAL"
    cam_overhead3d_data.lens = 46.0
    cam_overhead3d = bpy.data.objects.new("Cam_Overhead_3D_Realistic", cam_overhead3d_data)
    cam_overhead3d.location = (4.65, 6.23, 18.2)
    cam_overhead3d.rotation_euler = (0.0, 0.0, 0.0)
    col.objects.link(cam_overhead3d)

    # Secondary Pure Orthographic 2D CAD Camera
    cam_ortho_data = bpy.data.cameras.new("Cam_Ortho_TopDown")
    cam_ortho_data.type = "ORTHO"
    cam_ortho_data.ortho_scale = 14.2
    cam_ortho = bpy.data.objects.new("Cam_Ortho_TopDown", cam_ortho_data)
    cam_ortho.location = (4.70, 6.23, 12.0)
    cam_ortho.rotation_euler = (0.0, 0.0, 0.0)
    col.objects.link(cam_ortho)

    cam_doll_data = bpy.data.cameras.new("Cam_Dollhouse_3D")
    cam_doll_data.lens = 34.0
    cam_doll = bpy.data.objects.new("Cam_Dollhouse_3D", cam_doll_data)
    cam_doll.location = (13.6, -5.2, 11.2)
    aim_camera_at(cam_doll, (4.7, 6.2, 0.65))
    col.objects.link(cam_doll)

    # Dedicated Closeup Camera on Protruding Entry Hallway (1-101) + Bathroom A/B + Single-Row Kitchen
    cam_fix_data = bpy.data.cameras.new("Cam_Closeup_BathA_Kitchen")
    cam_fix_data.lens = 28.0
    cam_fix = bpy.data.objects.new("Cam_Closeup_BathA_Kitchen", cam_fix_data)
    cam_fix.location = (10.60, 4.10, 6.20)
    aim_camera_at(cam_fix, (6.45, 8.85, 0.70))
    col.objects.link(cam_fix)

    eye_specs = [
        ("Cam_Eye_Living_Kitchen", (4.55, 4.95, 1.62), (6.15, 0.90, 0.55), 24.0),
        ("Cam_Eye_Kitchen_Stove_View", (4.60, 4.45, 1.52), (6.60, 7.35, 1.25), 24.0),
        ("Cam_Eye_Entry_1101", (8.32, 8.32, 1.52), (4.40, 7.65, 1.00), 20.0),
        ("Cam_Eye_Room_C", (3.55, 2.55, 1.58), (1.40, 1.35, 0.55), 24.0),
        ("Cam_Eye_Room_D", (3.55, 3.65, 1.58), (1.40, 4.90, 0.55), 24.0),
        ("Cam_Eye_Room_E", (3.55, 6.72, 1.58), (1.40, 7.95, 0.55), 24.0),
        ("Cam_Eye_Room_F", (2.95, 9.85, 1.48), (1.15, 11.15, 0.50), 22.0),
        ("Cam_Eye_Bath_A", (4.55, 8.35, 1.55), (5.20, 11.10, 0.75), 22.0),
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
        ("Common", X_SPINE_E, X_EAST_IN, Y_SOUTH_IN, Y_BATH_SOUTH),
        ("Room_C", X_WEST_IN, X_SPINE_W, YC_0, YC_1),
        ("Room_D", X_WEST_IN, X_SPINE_W, YD_0, YD_1),
        ("Room_E", X_WEST_IN, X_SPINE_W, YE_0, YE_1),
        ("Room_F", X_WEST_IN, X_SPINE_W, YF_0, YF_1),
        ("Bath_A", X_SPINE_E, X_BATH_DIV, Y_BATH_SOUTH, YF_1),
        ("Bath_B", X_BATH_B_W, X_EAST_IN, Y_BATH_SOUTH, YF_1),
    ]:
        cx, cy = 0.5 * (x0 + x1), 0.5 * (y0 + y1)
        cd = bpy.data.cameras.new(f"Cam_Top_{rname}")
        cd.type = "ORTHO"
        cd.ortho_scale = 1.12 * max(x1 - x0, y1 - y0)
        co = bpy.data.objects.new(f"Cam_Top_{rname}", cd)
        co.location = (cx, cy, 12.0)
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

    def add_text(x, y, text, layer="LABELS", height=0.22):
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
        elif obj.parent or obj.name.startswith(("Bed_", "Desk_", "Chair_", "Dresser_", "Sofa_", "Coffee", "Media", "Dining")):
            layer = "FURNITURE_AFTER"
        add_rect(min(xs), min(ys), max(xs), max(ys), layer)

    add_text(1.5, 1.6, "ROOM C (12'3 x 9'8)")
    add_text(1.5, 4.7, "ROOM D (12'3 x 9'8)")
    add_text(1.5, 7.8, "ROOM E (12'3 x 9'8)")
    add_text(1.5, 10.8, "ROOM F (12'3 x 9'8)")
    add_text(5.3, 1.6, "LIVING ROOM")
    add_text(5.4, 3.6, "DINING AREA")
    add_text(5.4, 7.2, "SINGLE-ROW KITCHEN (SINK+STOVE+MICROWAVE)")
    add_text(4.8, 11.2, "BATH A")
    add_text(6.6, 11.2, "BATH B")
    add_text(8.05, 8.20, "ENTRY HALLWAY (1-101)")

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
    text = """SAND 1101 — ULTRA-HD FINAL PRODUCT REFERENCE 3D FLOOR PLAN SPECIFICATION
===========================================================================
1. Beds: Deep naval dark-blue beveled SCAD mattress surfaces restored in all four bedrooms (Rooms C, D, E, F) with crisp white/trim frames and zero bedding or pillows.
2. Kitchen: Zero blue/teal circular objects on or over the countertop; clean salt-and-pepper granite, double stainless steel sink with 3D faucet arm, white 24" dishwasher, white cabinetry, 30" 4-burner electric stove/oven, and 30" over-range microwave + upper cabinet.
3. Suite Entrance (1-101): Proper protruding East entry hallway (x = 7.796m .. 9.396m, y = 7.6485m .. 8.820m) leading straight into the apartment along the kitchen counter walkway; Bathrooms A & B sit cleanly North (y >= 8.820m) with recessed porcelain sinks, sculpted walk-in showers, and sculpted toilets.
4. Style & Render Standard (Room 1101 & All Future Victory Village Suites):
   - Ultra-HD 2800x3360 primary overhead 3D view (Cam_Overhead_3D_Realistic, PERSP 46mm, sensor_fit=HORIZONTAL) with 64-sample TAA.
   - Blender 5.3.0 EEVEE Next Raytracing + Fast GI (quality=1.0) + soft 18m overhead studio softbox + perimeter fill lights (soft ambient grounding without harsh wall cast shadows).
   - AgX + AgX - Punchy color management for rich walnut-oak wide planks, stone-taupe bath floors, crisp white cutaway wall top caps, cream interior walls, beveled 3D furniture, no 2D door-swing floor arcs, and UnsharpMask clarity.
   - Exported as 96%-quality 4:4:4 JFIF .JPG and lossless .PNG plus .blend files (Sand_1101_UltraRealistic_RichColor.blend, Sand_1101_Colored_Textured.blend, Sand_1101_Master.blend, Sand_1101_Masterv2.blend).
"""
    with open(spec_path, "w", encoding="utf-8") as f:
        f.write(text)


def set_viewport_shading_mode(shading_type="MATERIAL"):
    """Switch any saved UI 3D Viewport in the .blend to show colors immediately on open."""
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

    p_poly_dst = os.path.join(REPO_RENDERS, "polycam-blueprint.png")
    p_poly_src = os.path.join(ICLOUD_ROOT, "11_21_2026.png")
    if os.path.exists(p_poly_src):
        shutil.copy2(p_poly_src, p_poly_dst)

    render_jobs = [
        ("1101", cams["overhead_3d"], 2, 2800, 3360),
        ("Sand_1101_UltraRealistic_Overhead_3D", cams["overhead_3d"], 2, 2800, 3360),
        ("Sand_1101_Ortho_2D", cams["ortho"], 2, 2000, 2400),
        ("Sand_1101_TopDown_Before", cams["overhead_3d"], 1, 2000, 2400),
        ("Sand_1101_Dollhouse_3D", cams["dollhouse"], 2, 2200, 1650),
        ("Sand_1101_Closeup_BathA_Kitchen_Fix", cams["closeup_fix"], 2, 2200, 1650),
        ("Sand_1101_Eye_Living_Kitchen", cams["Cam_Eye_Living_Kitchen"], 2, 1600, 1200),
        ("Sand_1101_Eye_Kitchen_Stove_Microwave", cams["Cam_Eye_Kitchen_Stove_View"], 2, 1600, 1200),
        ("Sand_1101_Eye_Entry_1101", cams["Cam_Eye_Entry_1101"], 2, 1600, 1200),
        ("Sand_1101_Eye_Room_F", cams["Cam_Eye_Room_F"], 2, 1600, 1200),
    ]

    for rname in ("Common", "Room_C", "Room_D", "Room_E", "Room_F", "Bath_A", "Bath_B"):
        c = cams[f"Cam_Top_{rname}"]
        asp = c["room_aspect"]
        rx, ry = (1600, max(400, int(1600 / asp))) if asp >= 1 else (max(400, int(1600 * asp)), 1600)
        render_jobs.append((f"Sand_1101_Top_{rname}", c, 2, rx, ry))

    exported_files = []
    for base_name, cam, frame, rx, ry in render_jobs:
        p_png, p_jpg = render_png_and_jpg(cam, frame, rx, ry, os.path.join(REPO_RENDERS, base_name))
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
    blend_master_out = os.path.join(ICLOUD_OUT, "Sand_1101_Master.blend")
    blend_master_root = os.path.join(ICLOUD_ROOT, "Sand_1101_Master.blend")
    set_viewport_shading_mode("SOLID")
    bpy.ops.wm.save_as_mainfile(filepath=blend_master_out)
    shutil.copy2(blend_master_out, blend_master_root)

    # Save 2nd .blend: Fully Colored & Textured Model (Overhead 3D Perspective Default)
    set_viewport_shading_mode("MATERIAL")
    blend_colored_out = os.path.join(ICLOUD_OUT, "Sand_1101_Colored_Textured.blend")
    blend_colored_root = os.path.join(ICLOUD_ROOT, "Sand_1101_Colored_Textured.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_colored_out)
    shutil.copy2(blend_colored_out, blend_colored_root)

    # Save 3rd .blend: Ultra-Realistic Rich Color Overhead 3D Dedicated Scene + Masterv2 sync
    blend_rich_out = os.path.join(ICLOUD_OUT, "Sand_1101_UltraRealistic_RichColor.blend")
    blend_rich_root = os.path.join(ICLOUD_ROOT, "Sand_1101_UltraRealistic_RichColor.blend")
    blend_v2_out = os.path.join(ICLOUD_OUT, "Sand_1101_Masterv2.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_rich_out)
    shutil.copy2(blend_rich_out, blend_rich_root)
    shutil.copy2(blend_rich_out, blend_v2_out)

    # Write Generation Spec text note
    spec_out = os.path.join(ICLOUD_OUT, "Sand_1101_RichColor_3D_Generation_Spec.txt")
    spec_root = os.path.join(ICLOUD_ROOT, "Sand_1101_RichColor_3D_Generation_Spec.txt")
    write_rich_color_spec_txt(spec_out)
    shutil.copy2(spec_out, spec_root)

    # Export .glb, .obj, .dxf
    glb_icloud = os.path.join(ICLOUD_OUT, "Sand_1101_Clean.glb")
    glb_repo = os.path.join(REPO_RENDERS, "Sand_1101_Clean.glb")
    obj_icloud = os.path.join(ICLOUD_OUT, "Sand_1101_Clean.obj")
    dxf_icloud = os.path.join(ICLOUD_OUT, "Sand_1101_2D_Blueprint.dxf")
    dxf_repo = os.path.join(REPO_RENDERS, "Sand_1101_2D_Blueprint.dxf")

    bpy.ops.export_scene.gltf(filepath=glb_icloud, export_format="GLB", export_apply=True)
    bpy.ops.wm.obj_export(filepath=obj_icloud, export_materials=True)
    write_clean_2d_dxf(dxf_icloud)

    shutil.copy2(glb_icloud, glb_repo)
    shutil.copy2(dxf_icloud, dxf_repo)
    shutil.copy2(os.path.join(REPO_RENDERS, "1101.png"), os.path.join(ICLOUD_ROOT, "1101.png"))
    shutil.copy2(os.path.join(REPO_RENDERS, "1101.jpg"), os.path.join(ICLOUD_ROOT, "1101.jpg"))
    shutil.copy2(
        os.path.join(REPO_RENDERS, "Sand_1101_UltraRealistic_Overhead_3D.jpg"),
        os.path.join(ICLOUD_ROOT, "Sand_1101_UltraRealistic_Overhead_3D.jpg"),
    )
    for fname in exported_files:
        src = os.path.join(REPO_RENDERS, fname)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(ICLOUD_OUT, fname))
            shutil.copy2(src, os.path.join(BRAIN_OUT, fname))

    print("SAND_1101_ULTRAREALISTIC_RICHCOLOR_COMPLETE")


if __name__ == "__main__":
    main()
