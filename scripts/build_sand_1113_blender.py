"""
Sand 1113 (SCAD Victory Village — SAND_1BR_STUDIO 1-Bedroom Studio / 1-Bath Master)
Ultra-HD Blender 5.3.0 EEVEE Next + Raytraced GI/AO + AgX Punchy Studio Pipeline.

Verified 1-to-1 from Polycam 11_25_2026 scan (11_25_2026.blueprint.png, 11_25_2026.sand1113.zip,
11_25_2026.usdz.1113.usdz) + 22 field photos (IMG_6003..6028) & mirror twin Sand 1112 (IMG_5989..6036):
- Footprint: ~15'0" W (stepped) x 27'4" L (4.58 m x 8.33 m), 12'0" 1st-floor ceiling
- South Galley Entry (y=0.0..3.95):
  - Entry door (36") on South wall opening into galley hallway
  - West Galley Kitchen Row (S -> N): 27" White Fridge -> 30" 4-Burner Stove & Over-Range Microwave ->
    Stainless Sink + Granite Counter + White Upper/Lower Cabinets
- East Enclosed Bathroom (x=2.40..4.43, y=0.35..3.50):
  - 34" Door on West bath wall swinging cleanly inward (clear of vanity & toilet)
  - Single-sink cultured-marble vanity + mirror on North bath wall, porcelain toilet beside it,
    and 60"x32" white acrylic shower stall along South-East bath wall
- Middle Studio Zone (y=3.55..5.75):
  - West Recessed Closet & Study Alcove (x=0.15..1.35, y=4.05..5.55): Open wire-shelf closet rod overhead +
    48"x24" White Desk + Coral Red Chair cleanly tucked inside alcove
  - East Sleeping Alcove (x=2.55..4.18, y=3.65..5.68): Full/Double White Bed with Underbed Drawers +
    Bare Naval-Blue Mattress against East wall (clear walking aisle down center!)
- North Studio Living Zone (x=1.20..4.18, y=5.75..8.18):
  - North exterior window (37.5"x58.5")
  - 52" Charcoal 2-Seat Loveseat/Sofa + White Coffee/Side Table at North window, White Media Stand on West wall
"""

import math
import os
import shutil
import bpy
import bmesh
from mathutils import Vector

INCH = 0.0254
FT = 0.3048

REPO_RENDERS = "/Users/kjcornish/.gemini/antigravity/scratch/victory-village-suite/public/renders/sand-1113"
ICLOUD_ROOT = "/Users/kjcornish/Library/Mobile Documents/com~apple~CloudDocs/Victory village/Victory village sand /Sand 1st floor/Sand 1113"
ICLOUD_OUT = os.path.join(ICLOUD_ROOT, "Blender_Output")
BRAIN_OUT = "/Users/kjcornish/.gemini/antigravity/brain/5ed4c8de-cdae-4ca3-a750-e82937e9c5a0"

for d in (REPO_RENDERS, ICLOUD_OUT, BRAIN_OUT):
    os.makedirs(d, exist_ok=True)

# ---------------------------------------------------------------------------
# Verified Architectural Constants (Metric, True-Scale from Polycam 11_25_2026)
# ---------------------------------------------------------------------------
WALL_EXT_T = 0.150
WALL_INT_T = 5.0 * INCH     # 0.127 m
WALL_H_CUTAWAY = 1.65
WALL_H_KITCHEN = 2.40
DOOR_H = 80.0 * INCH
DOOR_STD_W = 34.0 * INCH
DOOR_ENTRY_W = 36.0 * INCH

# Stepped outer envelope matching bp_1113_straight.png (4.58 m W x 8.33 m L)
X_ALCOVE_OUT = 0.000
X_ALCOVE_IN = WALL_EXT_T                    # 0.150 (West closet/desk alcove inner wall)
X_KITCH_OUT = 0.350
X_KITCH_IN = X_KITCH_OUT + WALL_EXT_T       # 0.500 (West kitchen wall)
X_NORTH_W_OUT = 1.050
X_NORTH_W_IN = X_NORTH_W_OUT + WALL_EXT_T   # 1.200 (North living zone West wall)

X_BATH_W = 2.380                            # Bath West partition wall
X_BATH_W_IN = X_BATH_W + WALL_INT_T         # 2.507
X_NORTH_E_IN = 4.180                        # East wall of Sleeping/Living zone
X_NORTH_E_OUT = X_NORTH_E_IN + WALL_EXT_T   # 4.330
X_BATH_E_IN = 4.380                         # East wall of Bathroom
X_BATH_E_OUT = X_BATH_E_IN + WALL_EXT_T     # 4.530

Y_SOUTH_OUT = 0.000
Y_SOUTH_IN = WALL_EXT_T                     # 0.150 (Entry foyer South wall)
Y_BATH_S_OUT = 0.320
Y_BATH_S_IN = Y_BATH_S_OUT + WALL_EXT_T     # 0.470
Y_BATH_N_IN = 3.420                         # Bath North wall inner face
Y_BATH_N_OUT = Y_BATH_N_IN + WALL_INT_T     # 3.547
Y_KITCH_N = 3.920                           # Kitchen North nib wall
Y_ALCOVE_N = 5.560                          # West closet/desk alcove North wall
Y_NORTH_IN = 8.180                          # North exterior window wall inner face
Y_NORTH_OUT = Y_NORTH_IN + WALL_EXT_T       # 8.330

UNIT_CX = 0.5 * (X_ALCOVE_OUT + X_BATH_E_OUT)
UNIT_CY = 0.5 * (Y_SOUTH_OUT + Y_NORTH_OUT)


# ---------------------------------------------------------------------------
# Scene & Material Helpers (Exact Final Product Reference Visual Standard)
# ---------------------------------------------------------------------------
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_or_create_collection(name):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def make_pbr_mat(name, rgba, roughness=0.5, metallic=0.0, coat=0.0, specular=0.4):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    mat.diffuse_color = rgba
    return mat


def make_wood_plank_mat(name):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.42
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.14
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.48

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Rotation"].default_value = (0.0, 0.0, math.radians(90.0))

    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.45
    brick.inputs["Color1"].default_value = (0.285, 0.175, 0.098, 1.0)
    brick.inputs["Color2"].default_value = (0.195, 0.115, 0.062, 1.0)
    brick.inputs["Mortar"].default_value = (0.100, 0.060, 0.032, 1.0)
    brick.inputs["Scale"].default_value = 1.6
    brick.inputs["Mortar Size"].default_value = 0.011
    brick.inputs["Mortar Smooth"].default_value = 0.08
    brick.inputs["Brick Width"].default_value = 1.8
    brick.inputs["Row Height"].default_value = 0.24

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 14.0
    noise.inputs["Detail"].default_value = 7.0
    noise.inputs["Roughness"].default_value = 0.65

    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 0.18

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.06
    bump.inputs["Distance"].default_value = 0.004

    nt.links.new(tex_coord.outputs["Object"], mapping.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], brick.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], mix.inputs["A"])
    nt.links.new(noise.outputs["Color"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mat.diffuse_color = (0.25, 0.15, 0.085, 1.0)
    return mat


def make_bath_tile_mat(name):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.42
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.0
    brick.inputs["Color1"].default_value = (0.58, 0.54, 0.48, 1.0)
    brick.inputs["Color2"].default_value = (0.54, 0.50, 0.44, 1.0)
    brick.inputs["Mortar"].default_value = (0.38, 0.35, 0.31, 1.0)
    brick.inputs["Scale"].default_value = 2.6
    brick.inputs["Mortar Size"].default_value = 0.015
    brick.inputs["Brick Width"].default_value = 0.5
    brick.inputs["Row Height"].default_value = 0.5
    nt.links.new(tex_coord.outputs["Object"], brick.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mat.diffuse_color = (0.56, 0.52, 0.46, 1.0)
    return mat


def make_granite_mat(name):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.22
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.35
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    vor = nt.nodes.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 55.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.15
    ramp.color_ramp.elements[0].color = (0.28, 0.29, 0.31, 1.0)
    ramp.color_ramp.elements[1].position = 0.85
    ramp.color_ramp.elements[1].color = (0.64, 0.63, 0.61, 1.0)
    nt.links.new(tex_coord.outputs["Object"], vor.inputs["Vector"])
    nt.links.new(vor.outputs["Distance"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mat.diffuse_color = (0.48, 0.48, 0.49, 1.0)
    return mat


def make_marble_mat(name):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.18
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.4
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.inputs["Scale"].default_value = 4.0
    wave.inputs["Distortion"].default_value = 6.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.66, 0.65, 0.63, 1.0)
    ramp.color_ramp.elements[1].color = (0.86, 0.85, 0.83, 1.0)
    nt.links.new(tex_coord.outputs["Object"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mat.diffuse_color = (0.80, 0.79, 0.77, 1.0)
    return mat


def create_materials():
    return {
        "studio_backdrop": make_pbr_mat("Mat_Studio_Backdrop", (0.76, 0.74, 0.72, 1.0), roughness=0.95, specular=0.05),
        "floor_wood": make_wood_plank_mat("Mat_Floor_WalnutOak"),
        "floor_bath_wood": make_bath_tile_mat("Mat_Floor_BathTile"),
        "wall_body": make_pbr_mat("Mat_Wall_Cream", (0.80, 0.78, 0.74, 1.0), roughness=0.72, specular=0.18),
        "wall_cap": make_pbr_mat("Mat_Wall_Cap_White", (0.93, 0.92, 0.90, 1.0), roughness=0.55, specular=0.25),
        "furn_white": make_pbr_mat("Mat_Furn_White", (0.89, 0.88, 0.86, 1.0), roughness=0.36, coat=0.12),
        "furn_trim": make_pbr_mat("Mat_Furn_Trim", (0.72, 0.71, 0.69, 1.0), roughness=0.45),
        "navy_mattress": make_pbr_mat("Mat_Navy_Mattress", (0.045, 0.115, 0.285, 1.0), roughness=0.78, specular=0.14),
        "mattress_piping": make_pbr_mat("Mat_Mattress_Piping", (0.032, 0.085, 0.220, 1.0), roughness=0.80),
        "sofa_charcoal": make_pbr_mat("Mat_Sofa_Charcoal", (0.14, 0.15, 0.17, 1.0), roughness=0.88, specular=0.12),
        "sofa_cushion": make_pbr_mat("Mat_Sofa_Cushion", (0.18, 0.19, 0.21, 1.0), roughness=0.85, specular=0.14),
        "chair_coral": make_pbr_mat("Mat_Chair_Coral", (0.78, 0.18, 0.08, 1.0), roughness=0.38, coat=0.18),
        "metal_frame": make_pbr_mat("Mat_Metal_Silver", (0.62, 0.64, 0.66, 1.0), roughness=0.30, metallic=0.80),
        "appliance_white": make_pbr_mat("Mat_Appliance_White", (0.91, 0.91, 0.90, 1.0), roughness=0.22, coat=0.35),
        "stove_dark": make_pbr_mat("Mat_Stove_Dark", (0.06, 0.06, 0.07, 1.0), roughness=0.25, metallic=0.40),
        "granite": make_granite_mat("Mat_Granite"),
        "marble_vanity": make_marble_mat("Mat_Marble_Vanity"),
        "stainless": make_pbr_mat("Mat_Stainless", (0.72, 0.74, 0.76, 1.0), roughness=0.22, metallic=0.92),
        "porcelain": make_pbr_mat("Mat_Porcelain", (0.93, 0.93, 0.92, 1.0), roughness=0.14, coat=0.45),
        "basin_shadow": make_pbr_mat("Mat_Basin_Shadow", (0.34, 0.36, 0.39, 1.0), roughness=0.40),
        "shower_acrylic": make_pbr_mat("Mat_Shower_Acrylic", (0.87, 0.87, 0.85, 1.0), roughness=0.22, coat=0.28),
        "mirror_glass": make_pbr_mat("Mat_Mirror", (0.78, 0.83, 0.86, 1.0), roughness=0.05, metallic=0.95),
        "window_glass": make_pbr_mat("Mat_Window_Glass", (0.52, 0.72, 0.82, 1.0), roughness=0.10, coat=0.5),
        "wire_shelf": make_pbr_mat("Mat_Wire_Shelf", (0.78, 0.79, 0.80, 1.0), roughness=0.38, metallic=0.35),
        "door_leaf": make_pbr_mat("Mat_Door_White", (0.90, 0.89, 0.87, 1.0), roughness=0.40),
    }


def add_box(name, x0, x1, y0, y1, z0, z1, mat, col, parent=None, bevel=0.0):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    obj = bpy.data.objects.new(name, mesh)
    col.objects.link(obj)
    bm = bmesh.new()
    dx, dy, dz = max(1e-4, abs(x1 - x0)), max(1e-4, abs(y1 - y0)), max(1e-4, abs(z1 - z0))
    cx, cy, cz = 0.5 * (x0 + x1), 0.5 * (y0 + y1), 0.5 * (z0 + z1)
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(dx, dy, dz), verts=bm.verts)
    if bevel > 0.0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, 0.25 * min(dx, dy, dz)), segments=2, affect="EDGES", clamp_overlap=True)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = (cx, cy, cz)
    obj.data.materials.append(mat)
    obj.color = mat.diffuse_color
    if bevel > 0.0:
        for p in obj.data.polygons:
            p.use_smooth = True
        mod = obj.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
        mod.keep_sharp = False
    if parent:
        obj.parent = parent
    return obj


def add_cylinder(name, cx, cy, z0, radius, height, segs, mat, col, parent=None):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    obj = bpy.data.objects.new(name, mesh)
    col.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius, radius2=radius, depth=height)
    bm.to_mesh(mesh)
    bm.free()
    obj.location = (cx, cy, z0 + 0.5 * height)
    obj.data.materials.append(mat)
    obj.color = mat.diffuse_color
    for p in obj.data.polygons:
        p.use_smooth = True
    if parent:
        obj.parent = parent
    return obj


def add_wall_segment(name, x0, x1, y0, y1, mats, col, h=WALL_H_CUTAWAY):
    add_box(name, x0, x1, y0, y1, 0.0, h - 0.025, mats["wall_body"], col, bevel=0.004)
    add_box(name + "_Cap", x0 - 0.002, x1 + 0.002, y0 - 0.002, y1 + 0.002, h - 0.025, h, mats["wall_cap"], col, bevel=0.005)


def add_window_unit_ns(name, x0, x1, y0, y1, mats, col):
    """Window along North/South wall (horizontal span in X)."""
    add_box(name + "_SillWall", x0, x1, y0, y1, 0.0, 0.72, mats["wall_body"], col)
    add_box(name + "_SillTrim", x0, x1, y0 - 0.015, y1 + 0.015, 0.72, 0.76, mats["wall_cap"], col, bevel=0.004)
    add_box(name + "_Glass", x0 + 0.04, x1 - 0.04, y0 + 0.05, y1 - 0.05, 0.76, WALL_H_CUTAWAY - 0.02, mats["window_glass"], col)
    add_box(name + "_FrameW", x0, x0 + 0.04, y0 + 0.02, y1 - 0.02, 0.76, WALL_H_CUTAWAY, mats["wall_cap"], col)
    add_box(name + "_FrameE", x1 - 0.04, x1, y0 + 0.02, y1 - 0.02, 0.76, WALL_H_CUTAWAY, mats["wall_cap"], col)


def add_door_assembly(name, hx, hy, dir_x, dir_y, width, swing_deg, mats, col):
    base_ang = math.atan2(dir_y, dir_x)
    leaf_len = width - 0.04
    leaf_t = 0.045
    leaf_h = min(DOOR_H, WALL_H_CUTAWAY - 0.04)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    leaf = bpy.data.objects.new(name, mesh)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(leaf_len, leaf_t, leaf_h), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0.5 * leaf_len, 0.0, 0.5 * leaf_h), verts=bm.verts)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.005, segments=2, affect="EDGES", clamp_overlap=True)
    bm.to_mesh(mesh)
    bm.free()
    leaf.location = (hx, hy, 0.01)
    leaf.rotation_euler = (0.0, 0.0, base_ang + math.radians(swing_deg))
    leaf.data.materials.append(mats["door_leaf"])
    leaf.color = mats["door_leaf"].diffuse_color
    col.objects.link(leaf)
    mod = leaf.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
    mod.keep_sharp = False
    add_box(name + "_Handle", leaf_len - 0.13, leaf_len - 0.05, -leaf_t * 0.5 - 0.035, leaf_t * 0.5 + 0.035, 0.90, 0.94, mats["stainless"], col, parent=leaf, bevel=0.004)


# ---------------------------------------------------------------------------
# Architectural Shell (Sand 1113 — SAND_1BR_STUDIO 1-to-1 Polycam Trace)
# ---------------------------------------------------------------------------
def build_architecture_shell(mats, col):
    add_box("Studio_Backdrop_Plane", -3.0, 8.0, -3.0, 11.5, -0.04, -0.002, mats["studio_backdrop"], col)

    # Floors: Wide-plank walnut-oak across Galley + Studio + Closet Alcove
    add_box("Floor_Galley", X_KITCH_IN, X_BATH_W, Y_SOUTH_IN, Y_KITCH_N + 0.15, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Alcove_Studio", X_ALCOVE_IN, X_NORTH_E_IN, Y_BATH_N_IN, Y_ALCOVE_N, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_North_Living", X_NORTH_W_IN, X_NORTH_E_IN, Y_ALCOVE_N - 0.10, Y_NORTH_IN, -0.08, 0.0, mats["floor_wood"], col)
    # Warm stone-taupe floor inside Bathroom
    add_box("Floor_Bath_Stone", X_BATH_W_IN, X_BATH_E_IN, Y_BATH_S_IN, Y_BATH_N_IN, -0.075, 0.002, mats["floor_bath_wood"], col)

    # --- SOUTH ENTRY WALL (with 36" Front Entry Door 1-113) ---
    entry_x0 = 1.28
    entry_x1 = entry_x0 + DOOR_ENTRY_W
    add_wall_segment("Wall_South_Left", X_KITCH_OUT, entry_x0, Y_SOUTH_OUT, Y_SOUTH_IN, mats, col)
    add_wall_segment("Wall_South_Right", entry_x1, X_BATH_W + WALL_INT_T, Y_SOUTH_OUT, Y_SOUTH_IN, mats, col)
    add_door_assembly("Door_Front_Entry_1113", entry_x1, Y_SOUTH_IN, -1, 0, DOOR_ENTRY_W, -55, mats, col)

    # --- WEST EXTERIOR STEPPED WALL ---
    # 1. Galley kitchen west wall (y=0.0..3.92)
    add_wall_segment("Wall_West_Kitchen", X_KITCH_OUT, X_KITCH_IN, Y_SOUTH_OUT, Y_KITCH_N + WALL_INT_T, mats, col, h=WALL_H_KITCHEN)
    # 2. Step out to Closet/Desk alcove (y=3.92..5.56)
    add_wall_segment("Wall_Alcove_StepS", X_ALCOVE_OUT, X_KITCH_IN, Y_KITCH_N, Y_KITCH_N + WALL_INT_T, mats, col)
    add_wall_segment("Wall_West_Alcove", X_ALCOVE_OUT, X_ALCOVE_IN, Y_KITCH_N, Y_ALCOVE_N + WALL_EXT_T, mats, col)
    add_wall_segment("Wall_Alcove_StepN", X_ALCOVE_OUT, X_NORTH_W_IN, Y_ALCOVE_N, Y_ALCOVE_N + WALL_EXT_T, mats, col)
    # 3. North living zone west wall (y=5.56..8.33)
    add_wall_segment("Wall_West_NorthLiving", X_NORTH_W_OUT, X_NORTH_W_IN, Y_ALCOVE_N, Y_NORTH_OUT, mats, col)

    # --- NORTH EXTERIOR WALL (with centered 37.5" Studio Window) ---
    win_w = 1.05
    wx0 = 0.5 * (X_NORTH_W_IN + X_NORTH_E_IN) - 0.5 * win_w
    wx1 = wx0 + win_w
    add_wall_segment("Wall_North_W", X_NORTH_W_OUT, wx0, Y_NORTH_IN, Y_NORTH_OUT, mats, col)
    add_window_unit_ns("Win_Studio_North", wx0, wx1, Y_NORTH_IN, Y_NORTH_OUT, mats, col)
    add_wall_segment("Wall_North_E", wx1, X_NORTH_E_OUT, Y_NORTH_IN, Y_NORTH_OUT, mats, col)

    # --- EAST EXTERIOR WALL ---
    # Studio/Sleeping East wall (y=3.42..8.33)
    add_wall_segment("Wall_East_Studio", X_NORTH_E_IN, X_NORTH_E_OUT, Y_BATH_N_IN, Y_NORTH_OUT, mats, col)
    # Step slightly out for Bathroom East wall (y=0.32..3.55)
    add_wall_segment("Wall_Bath_StepN", X_NORTH_E_IN, X_BATH_E_OUT, Y_BATH_N_IN, Y_BATH_N_OUT, mats, col)
    add_wall_segment("Wall_East_Bath", X_BATH_E_IN, X_BATH_E_OUT, Y_BATH_S_OUT, Y_BATH_N_OUT, mats, col)
    add_wall_segment("Wall_Bath_South", X_BATH_W, X_BATH_E_OUT, Y_BATH_S_OUT, Y_BATH_S_IN, mats, col)

    # --- BATHROOM INTERIOR PARTITIONS & DOOR ---
    # North wall of bathroom separating Bath from Bed
    add_wall_segment("Wall_Bath_North", X_BATH_W, X_NORTH_E_OUT, Y_BATH_N_IN, Y_BATH_N_OUT, mats, col)
    # West wall of bathroom with 34" door near North end (y=2.22..3.08, swings inward SE clear of vanity!)
    b_dy0 = 2.05
    b_dy1 = b_dy0 + DOOR_STD_W
    add_wall_segment("Wall_Bath_West_S", X_BATH_W, X_BATH_W_IN, Y_SOUTH_OUT, b_dy0, mats, col)
    add_wall_segment("Wall_Bath_West_N", X_BATH_W, X_BATH_W_IN, b_dy1, Y_BATH_N_OUT, mats, col)
    add_door_assembly("Door_Bathroom_1113", X_BATH_W_IN, b_dy0, 0, 1, DOOR_STD_W, -52, mats, col)


# ---------------------------------------------------------------------------
# Architectural Fixtures (West Galley Kitchen, East Bath, Wire Closet)
# ---------------------------------------------------------------------------
def build_fixtures(mats, col):
    # 1. WEST GALLEY KITCHEN ROW (S -> N along X_KITCH_IN: Fridge -> Stove/Micro -> Granite Sink/Counter)
    kx0 = X_KITCH_IN + 0.01
    kx1 = kx0 + 0.64
    # 27" White Refrigerator (y=0.72..1.42)
    add_box("Kitchen_Fridge_Body", kx0, kx0 + 0.70, 0.72, 1.42, 0.0, 1.62, mats["appliance_white"], col, bevel=0.012)
    add_box("Kitchen_Fridge_Handle1", kx0 + 0.70, kx0 + 0.74, 1.32, 1.36, 1.16, 1.48, mats["stainless"], col, bevel=0.004)
    add_box("Kitchen_Fridge_Handle2", kx0 + 0.70, kx0 + 0.74, 1.32, 1.36, 0.65, 1.05, mats["stainless"], col, bevel=0.004)
    # 30" 4-Burner Stove / Oven (y=1.46..2.22)
    add_box("Kitchen_Stove_Body", kx0, kx1 + 0.03, 1.46, 2.22, 0.0, 0.90, mats["appliance_white"], col, bevel=0.008)
    add_box("Kitchen_Stove_Top", kx0 + 0.02, kx1 + 0.01, 1.48, 2.20, 0.90, 0.92, mats["stove_dark"], col)
    for bx, by in [(kx0 + 0.18, 1.64), (kx0 + 0.46, 1.64), (kx0 + 0.18, 2.02), (kx0 + 0.46, 2.02)]:
        add_cylinder(f"Kitchen_Burner_{bx:.2f}_{by:.2f}", bx, by, 0.92, 0.08, 0.012, 20, mats["metal_frame"], col)
    # Over-Range Microwave (elevated cleanly on 2.40m kitchen wall!)
    add_box("Kitchen_Microwave", kx0, kx0 + 0.42, 1.46, 2.22, 1.50, 1.92, mats["appliance_white"], col, bevel=0.008)
    add_box("Kitchen_Micro_Glass", kx0 + 0.42, kx0 + 0.43, 1.54, 2.04, 1.58, 1.84, mats["stove_dark"], col)
    # Granite Counter + Stainless Sink + Lower/Upper Cabinets (y=2.24..3.88)
    add_box("Kitchen_Base_Cab", kx0, kx1 - 0.02, 2.24, 3.88, 0.0, 0.88, mats["furn_white"], col, bevel=0.005)
    add_box("Kitchen_Granite_Top", kx0, kx1 + 0.02, 2.24, 3.88, 0.88, 0.92, mats["granite"], col, bevel=0.005)
    add_box("Kitchen_Sink_Basin", kx0 + 0.12, kx1 - 0.10, 2.86, 3.44, 0.905, 0.925, mats["stainless"], col)
    add_box("Kitchen_Sink_Well", kx0 + 0.16, kx1 - 0.14, 2.90, 3.40, 0.918, 0.928, mats["basin_shadow"], col)
    add_cylinder("Kitchen_Faucet_Base", kx0 + 0.08, 3.15, 0.92, 0.022, 0.24, 14, mats["stainless"], col)
    add_box("Kitchen_Upper_Cab", kx0, kx0 + 0.34, 2.26, 3.86, 1.44, 2.24, mats["furn_white"], col, bevel=0.006)

    # 2. EAST BATHROOM FIXTURES (Single Vanity + Toilet on North Wall, 60"x32" Shower on South-East Wall)
    # Single-sink vanity on North bath wall (x=2.62..3.42, y=2.86..3.41)
    add_box("Bath_Vanity_Base", 2.62, 3.42, 2.88, Y_BATH_N_IN - 0.01, 0.0, 0.82, mats["furn_white"], col, bevel=0.006)
    add_box("Bath_Vanity_Top", 2.60, 3.44, 2.85, Y_BATH_N_IN, 0.82, 0.86, mats["marble_vanity"], col, bevel=0.005)
    add_cylinder("Bath_Sink_Rim", 3.02, 3.12, 0.855, 0.20, 0.014, 24, mats["porcelain"], col)
    add_cylinder("Bath_Sink_Well", 3.02, 3.12, 0.864, 0.14, 0.012, 24, mats["basin_shadow"], col)
    add_box("Bath_Mirror", 2.66, 3.38, Y_BATH_N_IN - 0.025, Y_BATH_N_IN - 0.005, 1.02, 1.62, mats["mirror_glass"], col)

    # Porcelain Toilet on North-East bath wall (x=3.85, y=3.05)
    add_box("Bath_Toilet_Tank", 3.66, 4.10, Y_BATH_N_IN - 0.22, Y_BATH_N_IN - 0.02, 0.38, 0.78, mats["porcelain"], col, bevel=0.015)
    add_cylinder("Bath_Toilet_Bowl", 3.88, Y_BATH_N_IN - 0.44, 0.0, 0.18, 0.41, 24, mats["porcelain"], col)
    add_cylinder("Bath_Toilet_Inner", 3.88, Y_BATH_N_IN - 0.44, 0.405, 0.12, 0.012, 20, mats["basin_shadow"], col)

    # 60" x 32" White Acrylic Shower Stall along South-East wall (x=3.52..4.37, y=0.48..2.02)
    add_box("Bath_Shower_Pan", 3.52, X_BATH_E_IN - 0.01, Y_BATH_S_IN + 0.01, 2.02, 0.0, 0.11, mats["shower_acrylic"], col, bevel=0.012)
    add_box("Bath_Shower_Floor", 3.58, X_BATH_E_IN - 0.04, Y_BATH_S_IN + 0.06, 1.96, 0.09, 0.115, mats["porcelain"], col)
    add_cylinder("Bath_Shower_Drain", 3.96, 1.25, 0.114, 0.04, 0.006, 16, mats["stainless"], col)
    add_box("Bath_Shower_WallE", X_BATH_E_IN - 0.04, X_BATH_E_IN - 0.005, Y_BATH_S_IN + 0.02, 2.01, 0.11, WALL_H_CUTAWAY - 0.02, mats["shower_acrylic"], col)
    add_box("Bath_Shower_WallS", 3.53, X_BATH_E_IN - 0.01, Y_BATH_S_IN + 0.01, Y_BATH_S_IN + 0.045, 0.11, WALL_H_CUTAWAY - 0.02, mats["shower_acrylic"], col)
    add_box("Bath_Shower_WallN", 3.53, X_BATH_E_IN - 0.01, 1.98, 2.02, 0.11, WALL_H_CUTAWAY - 0.02, mats["shower_acrylic"], col)
    add_box("Bath_Shower_Rod", 3.52, 3.55, Y_BATH_S_IN + 0.03, 2.00, WALL_H_CUTAWAY - 0.08, WALL_H_CUTAWAY - 0.055, mats["stainless"], col)

    # 3. WEST OPEN WIRE-SHELF CLOSET ALCOVE (above Desk at x=0.16..0.52, y=4.08..5.50)
    add_box("Closet_Wire_Shelf", X_ALCOVE_IN + 0.02, X_ALCOVE_IN + 0.38, Y_KITCH_N + 0.16, Y_ALCOVE_N - 0.06, 1.56, 1.59, mats["wire_shelf"], col)
    add_box("Closet_Hanging_Rod", X_ALCOVE_IN + 0.24, X_ALCOVE_IN + 0.27, Y_KITCH_N + 0.16, Y_ALCOVE_N - 0.06, 1.48, 1.51, mats["stainless"], col)


# ---------------------------------------------------------------------------
# Movable Furniture Assets (Exact SCAD Standard)
# ---------------------------------------------------------------------------
def build_full_bed_asset(name, mats, col):
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    bw, bl = 54.5 * INCH, 80.0 * INCH
    add_box(name + "_Base", -0.5 * bw, 0.5 * bw, -0.5 * bl, 0.5 * bl, 0.05, 0.44, mats["furn_white"], col, parent=root, bevel=0.01)
    add_box(name + "_Headboard", -0.5 * bw - 0.01, 0.5 * bw + 0.01, 0.5 * bl - 0.05, 0.5 * bl + 0.04, 0.0, 1.15, mats["furn_white"], col, parent=root, bevel=0.012)
    add_box(name + "_Footboard", -0.5 * bw - 0.01, 0.5 * bw + 0.01, -0.5 * bl - 0.03, -0.5 * bl + 0.03, 0.0, 0.54, mats["furn_white"], col, parent=root, bevel=0.01)
    add_box(name + "_Mattress", -0.5 * bw + 0.03, 0.5 * bw - 0.03, -0.5 * bl + 0.04, 0.5 * bl - 0.05, 0.44, 0.67, mats["navy_mattress"], col, parent=root, bevel=0.032)
    add_box(name + "_Piping", -0.5 * bw + 0.04, 0.5 * bw - 0.04, -0.5 * bl + 0.05, 0.5 * bl - 0.06, 0.65, 0.68, mats["mattress_piping"], col, parent=root, bevel=0.012)
    return root


def build_desk_asset(name, mats, col):
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    dw, dd, dh = 48.0 * INCH, 24.0 * INCH, 30.5 * INCH
    add_box(name + "_Top", -0.5 * dw, 0.5 * dw, -0.5 * dd, 0.5 * dd, dh - 0.035, dh, mats["furn_white"], col, parent=root, bevel=0.008)
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_box(f"{name}_Leg_{sx}_{sy}", sx * (0.5 * dw - 0.05) - 0.02, sx * (0.5 * dw - 0.05) + 0.02, sy * (0.5 * dd - 0.05) - 0.02, sy * (0.5 * dd - 0.05) + 0.02, 0.0, dh - 0.035, mats["metal_frame"], col, parent=root)
    add_box(name + "_Pedestal", 0.5 * dw - 0.42, 0.5 * dw - 0.04, -0.5 * dd + 0.04, 0.5 * dd - 0.04, 0.04, dh - 0.04, mats["furn_white"], col, parent=root, bevel=0.006)
    return root


def build_chair_asset(name, mats, col):
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    add_box(name + "_Seat", -0.22, 0.22, -0.22, 0.22, 0.44, 0.48, mats["chair_coral"], col, parent=root, bevel=0.014)
    add_box(name + "_Back", -0.22, 0.22, 0.17, 0.22, 0.48, 0.84, mats["chair_coral"], col, parent=root, bevel=0.014)
    for sx in (-0.18, 0.18):
        for sy in (-0.18, 0.18):
            add_cylinder(f"{name}_Leg_{sx:.2f}_{sy:.2f}", sx, sy, 0.0, 0.014, 0.44, 10, mats["metal_frame"], col, parent=root)
    return root


def build_loveseat_asset(name, mats, col):
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    sw, sd = 56.0 * INCH, 32.5 * INCH
    add_box(name + "_Base", -0.5 * sw, 0.5 * sw, -0.5 * sd, 0.5 * sd, 0.08, 0.30, mats["sofa_charcoal"], col, parent=root, bevel=0.018)
    add_box(name + "_Back", -0.5 * sw, 0.5 * sw, 0.5 * sd - 0.20, 0.5 * sd, 0.28, 0.84, mats["sofa_charcoal"], col, parent=root, bevel=0.025)
    for sx in (-1, 1):
        add_box(f"{name}_Arm_{sx}", sx * (0.5 * sw - 0.09) - 0.09, sx * (0.5 * sw - 0.09) + 0.09, -0.5 * sd, 0.5 * sd, 0.28, 0.62, mats["sofa_charcoal"], col, parent=root, bevel=0.02)
    cw = (sw - 0.40) / 2.0
    for i in range(2):
        cx = -0.5 * (sw - 0.40) + (i + 0.5) * cw
        add_box(f"{name}_Seat_{i}", cx - 0.48 * cw, cx + 0.48 * cw, -0.5 * sd + 0.04, 0.5 * sd - 0.20, 0.30, 0.46, mats["sofa_cushion"], col, parent=root, bevel=0.025)
        add_box(f"{name}_BackCush_{i}", cx - 0.47 * cw, cx + 0.47 * cw, 0.5 * sd - 0.34, 0.5 * sd - 0.16, 0.46, 0.80, mats["sofa_cushion"], col, parent=root, bevel=0.025)
    return root


def build_coffee_table_asset(name, mats, col):
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    tw, td = 33.75 * INCH, 21.75 * INCH
    add_box(name + "_Top", -0.5 * tw, 0.5 * tw, -0.5 * td, 0.5 * td, 0.42, 0.46, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_Shelf", -0.5 * tw + 0.04, 0.5 * tw - 0.04, -0.5 * td + 0.04, 0.5 * td - 0.04, 0.14, 0.17, mats["furn_trim"], col, parent=root, bevel=0.005)
    for sx in (-0.5 * tw + 0.04, 0.5 * tw - 0.04):
        for sy in (-0.5 * td + 0.04, 0.5 * td - 0.04):
            add_box(f"{name}_Leg_{sx:.2f}_{sy:.2f}", sx - 0.02, sx + 0.02, sy - 0.02, sy + 0.02, 0.0, 0.42, mats["metal_frame"], col, parent=root)
    return root


def build_media_stand_asset(name, mats, col):
    root = bpy.data.objects.new(name, None)
    col.objects.link(root)
    mw, md = 42.0 * INCH, 17.75 * INCH
    add_box(name + "_Top", -0.5 * mw, 0.5 * mw, -0.5 * md, 0.5 * md, 0.52, 0.56, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_Mid", -0.5 * mw + 0.02, 0.5 * mw - 0.02, -0.5 * md + 0.02, 0.5 * md - 0.02, 0.28, 0.31, mats["furn_white"], col, parent=root, bevel=0.006)
    add_box(name + "_Bot", -0.5 * mw + 0.02, 0.5 * mw - 0.02, -0.5 * md + 0.02, 0.5 * md - 0.02, 0.06, 0.09, mats["furn_white"], col, parent=root, bevel=0.006)
    for sx in (-0.5 * mw + 0.03, 0.0, 0.5 * mw - 0.03):
        for sy in (-0.5 * md + 0.03, 0.5 * md - 0.03):
            add_box(f"{name}_Post_{sx:.2f}_{sy:.2f}", sx - 0.015, sx + 0.015, sy - 0.015, sy + 0.015, 0.0, 0.52, mats["metal_frame"], col, parent=root)
    return root


def set_pose_keyframe(obj, frame, x, y, rot_z_deg=0.0):
    obj.location = (x, y, 0.0)
    obj.rotation_euler = (0.0, 0.0, math.radians(rot_z_deg))
    obj.keyframe_insert(data_path="location", frame=frame)
    obj.keyframe_insert(data_path="rotation_euler", frame=frame)


def build_movable_furniture(mats, col):
    bed = build_full_bed_asset("Bed_Studio_1113", mats, col)
    desk = build_desk_asset("Desk_Studio_1113", mats, col)
    chair = build_chair_asset("Chair_Studio_1113", mats, col)
    sofa = build_loveseat_asset("Loveseat_Studio_1113", mats, col)
    coffee = build_coffee_table_asset("CoffeeTable_Studio_1113", mats, col)
    media = build_media_stand_asset("MediaStand_Studio_1113", mats, col)

    for fr, ang_off in [(1, 10), (2, 0)]:
        # 2026-11-27 field QA (IMG_6006/6007): captain's bed runs NORTH-SOUTH with its long side against the
        # EAST wall, drawers facing West, headboard at the South end (was rotated E-W across the room).
        set_pose_keyframe(bed, fr, X_NORTH_E_IN - 0.5 * 54.5 * INCH - 0.02, Y_BATH_N_OUT + 0.06 + 0.5 * 80.0 * INCH, 180)
        # Desk + Coral Chair neatly tucked inside WEST closet/study alcove (IMG_6008!)
        set_pose_keyframe(desk, fr, X_ALCOVE_IN + 0.34, 4.78, 90)
        set_pose_keyframe(chair, fr, X_ALCOVE_IN + 0.88, 4.78, -90 + ang_off)
        # Loveseat under North window facing South into studio + Coffee Table + Media Stand on West wall
        set_pose_keyframe(sofa, fr, 2.75, Y_NORTH_IN - 0.48, 0)
        # 2026-11-27 field QA (IMG_6006/6007): no coffee table in front of the loveseat; the small white table
        # sits at the loveseat's WEST end against the North wall.
        set_pose_keyframe(coffee, fr, X_NORTH_W_IN + 0.5 * 21.75 * INCH + 0.10, Y_NORTH_IN - 0.5 * 33.75 * INCH - 0.04, 90)
        set_pose_keyframe(media, fr, X_NORTH_W_IN + 0.26, 6.55, -90)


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

    world = bpy.data.worlds.new("Studio_World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.76, 0.74, 0.72, 1.0)
    bg.inputs["Strength"].default_value = 0.65

    def add_area(name, loc, energy, sx, sy, shadow=False):
        ld = bpy.data.lights.new(name + "_Data", type="AREA")
        ld.shape = "RECTANGLE"
        ld.size = sx
        ld.size_y = sy
        ld.energy = energy
        ld.use_shadow = shadow
        obj = bpy.data.objects.new(name, ld)
        obj.location = loc
        col.objects.link(obj)
        aim_camera_at(obj, (UNIT_CX, UNIT_CY, 0.4))

    add_area("Key_Softbox_Overhead", (UNIT_CX - 0.6, UNIT_CY - 0.8, 12.0), 540.0, 10.0, 12.0, shadow=True)
    add_area("Fill_East", (UNIT_CX + 6.0, UNIT_CY, 7.0), 160.0, 6.0, 10.0, shadow=False)
    add_area("Fill_West", (UNIT_CX - 6.0, UNIT_CY, 7.0), 150.0, 6.0, 10.0, shadow=False)
    add_area("Fill_North", (UNIT_CX, UNIT_CY + 7.5, 6.5), 140.0, 8.0, 5.0, shadow=False)
    add_area("Fill_South", (UNIT_CX, UNIT_CY - 7.5, 6.5), 140.0, 8.0, 5.0, shadow=False)

    cams = {}
    def add_cam(name, loc, target, lens=35.0, ortho=False, ortho_scale=10.0):
        cd = bpy.data.cameras.new(name + "_Data")
        cd.type = "ORTHO" if ortho else "PERSP"
        if ortho:
            cd.ortho_scale = ortho_scale
        else:
            cd.lens = lens
        cd.clip_start = 0.05
        cd.clip_end = 120.0
        obj = bpy.data.objects.new(name, cd)
        obj.location = loc
        col.objects.link(obj)
        aim_camera_at(obj, target)
        return obj

    cams["overhead_3d"] = add_cam("Cam_Overhead_3D", (UNIT_CX, UNIT_CY, 16.0), (UNIT_CX, UNIT_CY, 0.0), lens=50.0)
    cams["ortho"] = add_cam("Cam_Ortho_2D", (UNIT_CX, UNIT_CY, 18.0), (UNIT_CX, UNIT_CY, 0.0), ortho=True, ortho_scale=10.2)
    cams["dollhouse"] = add_cam("Cam_Dollhouse_3D", (-4.5, -4.5, 8.5), (UNIT_CX, UNIT_CY, 0.5), lens=36.0)
    cams["closeup_fix"] = add_cam("Cam_Closeup_Kitchen_Bath", (2.3, -1.2, 4.8), (2.3, 2.2, 0.6), lens=32.0)
    cams["Cam_Eye_Galley"] = add_cam("Cam_Eye_Galley", (1.92, 1.35, 1.48), (1.35, 4.40, 0.85), lens=22.0)
    cams["Cam_Eye_Studio"] = add_cam("Cam_Eye_Studio", (1.65, 3.60, 1.38), (3.10, 6.60, 0.78), lens=22.0)
    cams["Cam_Eye_Alcove"] = add_cam("Cam_Eye_Alcove", (3.20, 5.40, 1.35), (0.60, 4.70, 0.78), lens=24.0)
    cams["Cam_Eye_Bath"] = add_cam("Cam_Eye_Bath", (1.85, 0.20, 3.05), (3.45, 2.05, 0.55), lens=26.0)
    # Top-down (orthographic) view of each sub-room on its own: (name, x0, x1, y0, y1)
    for rname, x0, x1, y0, y1 in [
        ("Studio", X_ALCOVE_IN, X_NORTH_E_IN, Y_BATH_N_OUT, Y_NORTH_IN),
        ("Kitchen", X_KITCH_IN, X_BATH_W, Y_SOUTH_IN, Y_KITCH_N),
        ("Bath_1", X_BATH_W_IN, X_BATH_E_IN, Y_BATH_S_IN, Y_BATH_N_IN),
    ]:
        cx, cy = 0.5 * (x0 + x1), 0.5 * (y0 + y1)
        c = add_cam(f"Cam_Top_{rname}", (cx, cy, 19.0), (cx, cy, 0.0), ortho=True, ortho_scale=1.12 * max(x1 - x0, y1 - y0))
        c["room_aspect"] = (x1 - x0) / (y1 - y0)
        cams[f"Cam_Top_{rname}"] = c
    return cams


def write_clean_2d_dxf(dxf_path):
    lines = ["0", "SECTION", "2", "ENTITIES"]
    def add_rect(x0, y0, x1, y1, layer):
        pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]
        for i in range(4):
            lines.extend(["0", "LINE", "8", layer, "10", f"{pts[i][0]:.4f}", "20", f"{pts[i][1]:.4f}", "11", f"{pts[i+1][0]:.4f}", "21", f"{pts[i+1][1]:.4f}"])
    for obj in bpy.data.objects:
        if obj.type != "MESH" or obj.name.startswith(("Studio_", "Floor_")):
            continue
        mat = obj.matrix_world
        xs = [(mat @ v.co).x for v in obj.data.vertices]
        ys = [(mat @ v.co).y for v in obj.data.vertices]
        if not xs:
            continue
        layer = "WALLS"
        if obj.name.startswith("Win_"): layer = "WINDOWS"
        elif obj.name.startswith("Door_"): layer = "DOORS"
        elif obj.name.startswith(("Kitchen_", "Bath_", "Closet_")): layer = "FIXTURES"
        elif obj.parent or obj.name.startswith(("Bed_", "Desk_", "Chair_", "Loveseat_", "Coffee", "Media")): layer = "FURNITURE_AFTER"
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

    p_poly_src = os.path.join(ICLOUD_ROOT, "11_25_2026.blueprint.png")
    if os.path.exists(p_poly_src):
        shutil.copy2(p_poly_src, os.path.join(REPO_RENDERS, "polycam-blueprint.png"))

    render_jobs = [
        ("1113", cams["overhead_3d"], 2, 2200, 3200),
        ("Sand_1113_Ortho_2D", cams["ortho"], 2, 1800, 2600),
        ("Sand_1113_TopDown_Before", cams["overhead_3d"], 1, 1800, 2600),
        ("Sand_1113_Dollhouse_3D", cams["dollhouse"], 2, 2200, 1650),
        ("Sand_1113_Closeup_Kitchen_Bath", cams["closeup_fix"], 2, 2200, 1650),
        ("Sand_1113_Eye_Galley", cams["Cam_Eye_Galley"], 2, 1600, 1200),
        ("Sand_1113_Eye_Studio", cams["Cam_Eye_Studio"], 2, 1600, 1200),
        ("Sand_1113_Eye_Alcove", cams["Cam_Eye_Alcove"], 2, 1600, 1200),
        ("Sand_1113_Eye_Bath", cams["Cam_Eye_Bath"], 2, 1600, 1200),
    ]
    for rname in ("Studio", "Kitchen", "Bath_1"):
        c = cams[f"Cam_Top_{rname}"]
        asp = c["room_aspect"]
        rx, ry = (1600, max(400, int(1600 / asp))) if asp >= 1 else (max(400, int(1600 * asp)), 1600)
        render_jobs.append((f"Sand_1113_Top_{rname}", c, 2, rx, ry))
    for base_name, cam, frame, rx, ry in render_jobs:
        render_png(cam, frame, rx, ry, os.path.join(REPO_RENDERS, base_name))

    shutil.copy2(os.path.join(REPO_RENDERS, "1113.png"), os.path.join(REPO_RENDERS, "Sand_1113_UltraRealistic_Overhead_3D.png"))

    scene.camera = cams["overhead_3d"]
    scene.frame_set(2)
    scene.render.resolution_x = 2200
    scene.render.resolution_y = 3200
    scene.render.image_settings.file_format = "PNG"

    for fname, mode in [
        ("Sand_1113_Master.blend", "SOLID"),
        ("Sand_1113_Colored_Textured.blend", "MATERIAL"),
        ("Sand_1113_UltraRealistic_RichColor.blend", "MATERIAL"),
    ]:
        set_viewport_shading_mode(mode)
        out_path = os.path.join(ICLOUD_OUT, fname)
        bpy.ops.wm.save_as_mainfile(filepath=out_path)
        shutil.copy2(out_path, os.path.join(ICLOUD_ROOT, fname))

    glb_icloud = os.path.join(ICLOUD_OUT, "Sand_1113_Clean.glb")
    obj_icloud = os.path.join(ICLOUD_OUT, "Sand_1113_Clean.obj")
    dxf_icloud = os.path.join(ICLOUD_OUT, "Sand_1113_2D_Blueprint.dxf")
    bpy.ops.export_scene.gltf(filepath=glb_icloud, export_format="GLB", export_apply=True)
    bpy.ops.wm.obj_export(filepath=obj_icloud, export_materials=True)
    write_clean_2d_dxf(dxf_icloud)
    shutil.copy2(glb_icloud, os.path.join(REPO_RENDERS, "Sand_1113_Clean.glb"))
    shutil.copy2(dxf_icloud, os.path.join(REPO_RENDERS, "Sand_1113_2D_Blueprint.dxf"))

    print("SAND_1113_ULTRAREALISTIC_COMPLETE")


if __name__ == "__main__":
    main()
