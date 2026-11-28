"""
Sand 1125 (SCAD Victory Village — SAND_2BR_STD 2-Bedroom / 1-Bath Master)
Ultra-HD Blender 5.3.0 EEVEE Next + Raytraced GI/AO + AgX Punchy Studio Pipeline.

Verified from Polycam 11_23_2026 scan (11_23_2026. Blueprints .png, 11_23_2026.dxf,
11_23_2026.obj, 11_23_2026.video.mp4) and door plaques IMG_5920 (1-225) / IMG_5921 (1-125):
- Footprint: ~24'9" W x 25'8" L (7.55 m x 7.82 m)
- Left Wing (West, South -> North):
  1. SW Living Room & Single-Wall Kitchen (West wall: 27" white fridge -> 30" 4-burner stove &
     over-range microwave -> stainless sink + 24" DW granite counter; 3-seat charcoal sofa,
     coffee table, 2-tier white media stand NO TV, small bistro/dining table + 2 coral chairs)
  2. Front Entry Door (1-125) off foyer
  3. NW Two-Zone Bathroom (BATH-1): 59" double-sink cultured marble vanity alcove + enclosed
     wet room with wall-to-wall 58" walk-in shower & porcelain toilet
- Right Wing (East, South -> North):
  1. Bedroom B (SE): Full/Double white bed + bare naval-blue mattress, 48"x24" white desk +
     coral chair, 68"x30" open wire-shelf closet alcove, East window
  2. Bedroom A (NE): Full/Double white bed + bare naval-blue mattress, 48"x24" white desk +
     coral chair, 68"x30" open wire-shelf closet alcove, East window
"""

import math
import os
import shutil
import bpy
import bmesh
from mathutils import Vector

INCH = 0.0254
FT = 0.3048

REPO_RENDERS = "/Users/kjcornish/.gemini/antigravity/scratch/victory-village-suite/public/renders/sand-1125"
ICLOUD_ROOT = "/Users/kjcornish/Library/Mobile Documents/com~apple~CloudDocs/Victory village/Victory village sand /Sand 1st floor/Sand 1125"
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
DOOR_H = 80.0 * INCH
DOOR_STD_W = 34.0 * INCH
DOOR_ENTRY_W = 36.0 * INCH

LEFT_WING_W = 3.700         # ~12'1.5"
BED_ROOM_W = 3.450          # ~11'4"
BED_ROOM_L = 3.660          # ~12'0"

X_WEST_OUTER = 0.000
X_WEST_IN = WALL_EXT_T                              # 0.150
X_SPINE_W = X_WEST_IN + LEFT_WING_W                 # 3.850
X_SPINE_E = X_SPINE_W + WALL_INT_T                  # 3.977
X_EAST_IN = X_SPINE_E + BED_ROOM_W                  # 7.427
X_EAST_OUTER = X_EAST_IN + WALL_EXT_T               # 7.577

Y_SOUTH_OUTER = 0.000
Y_SOUTH_IN = WALL_EXT_T                             # 0.150
# Right Wing: Bedroom B (South) & Bedroom A (North)
YB_0 = Y_SOUTH_IN                                   # 0.150
YB_1 = YB_0 + BED_ROOM_L                            # 3.810
YA_0 = YB_1 + WALL_INT_T                            # 3.937
YA_1 = YA_0 + BED_ROOM_L                            # 7.597
Y_NORTH_IN = YA_1                                   # 7.597
Y_NORTH_OUTER = Y_NORTH_IN + WALL_EXT_T             # 7.747

# Left Wing: Living/Kitchen (South y=0.15..5.82) + NW Single Enclosed Bathroom (North y=5.95..7.597)
Y_BATH_S = 5.820
Y_BATH_WET_S = Y_BATH_S + WALL_INT_T                # 5.947 (Fully enclosed single bathroom!)
X_BATH_DIV = 2.250

UNIT_CX = 0.5 * (X_WEST_OUTER + X_EAST_OUTER)
UNIT_CY = 0.5 * (Y_SOUTH_OUTER + Y_NORTH_OUTER)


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


def add_window_unit(name, x0, x1, y0, y1, mats, col):
    add_box(name + "_SillWall", x0, x1, y0, y1, 0.0, 0.72, mats["wall_body"], col)
    add_box(name + "_SillTrim", x0 - 0.015, x1 + 0.015, y0, y1, 0.72, 0.76, mats["wall_cap"], col, bevel=0.004)
    add_box(name + "_Glass", x0 + 0.05, x1 - 0.05, y0 + 0.04, y1 - 0.04, 0.76, WALL_H_CUTAWAY - 0.02, mats["window_glass"], col)
    add_box(name + "_FrameS", x0 + 0.02, x1 - 0.02, y0, y0 + 0.04, 0.76, WALL_H_CUTAWAY, mats["wall_cap"], col)
    add_box(name + "_FrameN", x0 + 0.02, x1 - 0.02, y1 - 0.04, y1, 0.76, WALL_H_CUTAWAY, mats["wall_cap"], col)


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
# Architectural Shell (Sand 1125 — SAND_2BR_STD 2BR / 1BA)
# ---------------------------------------------------------------------------
def build_architecture_shell(mats, col):
    add_box("Studio_Backdrop_Plane", -3.5, 11.5, -3.5, 11.5, -0.04, -0.002, mats["studio_backdrop"], col)

    # Floors: Wide-plank walnut-oak across Common/Kitchen/Bedrooms + Warm stone-taupe inside single enclosed NW Bath
    add_box("Floor_Left_Common_Wood", X_WEST_IN, X_SPINE_E, Y_SOUTH_IN, Y_NORTH_IN, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Right_Bedrooms_Wood", X_SPINE_E, X_EAST_IN, Y_SOUTH_IN, Y_NORTH_IN, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Bath_Enclosed_Stone", X_WEST_IN, X_SPINE_W, Y_BATH_WET_S, Y_NORTH_IN, -0.075, 0.002, mats["floor_bath_wood"], col)

    # Exterior Perimeter (Verified 1-to-1 against straightened Polycam 11_23_2026 blueprint!)
    # South Wall (Solid — Sofa sits against South wall in Living Room!)
    add_wall_segment("Wall_South_Main", X_WEST_OUTER, X_EAST_OUTER, Y_SOUTH_OUTER, Y_SOUTH_IN, mats, col)

    # North Wall (Bath + Bedroom A)
    add_wall_segment("Wall_North_Main", X_WEST_OUTER, X_EAST_OUTER, Y_NORTH_IN, Y_NORTH_OUTER, mats, col)

    # West Exterior Wall (Kitchen South y=0.15..3.35 -> Front Entry Door 1-125 at y=3.65..4.56 -> Bath North)
    entry_y0 = 3.65
    entry_y1 = entry_y0 + DOOR_ENTRY_W
    add_wall_segment("Wall_West_South", X_WEST_OUTER, X_WEST_IN, Y_SOUTH_OUTER, entry_y0, mats, col)
    add_wall_segment("Wall_West_North", X_WEST_OUTER, X_WEST_IN, entry_y1, Y_NORTH_OUTER, mats, col)
    add_door_assembly("Door_Front_Entry_1125", X_WEST_IN, entry_y1, 0, -1, DOOR_ENTRY_W, 55, mats, col)
    # Short kitchen framing nib wall directly South of entry door (clearly visible in Polycam blueprint!)
    add_wall_segment("Wall_Kitchen_Nib_N", X_WEST_IN, X_WEST_IN + 0.72, 3.38, 3.38 + WALL_INT_T, mats, col)

    # East Exterior Wall (2 Bedroom Windows: B South + A North)
    win_span = 1.05
    cur_y = Y_SOUTH_OUTER
    for code, y0, y1 in [("B", YB_0, YB_1), ("A", YA_0, YA_1)]:
        ym = 0.5 * (y0 + y1)
        wy0, wy1 = ym - 0.5 * win_span, ym + 0.5 * win_span
        add_wall_segment(f"Wall_East_{code}_S", X_EAST_IN, X_EAST_OUTER, cur_y, wy0, mats, col)
        add_window_unit(f"Win_Room{code}_East", X_EAST_IN, X_EAST_OUTER, wy0, wy1, mats, col)
        cur_y = wy1
    add_wall_segment("Wall_East_Top", X_EAST_IN, X_EAST_OUTER, cur_y, Y_NORTH_OUTER, mats, col)

    # Bedroom A / B Divider Wall
    add_wall_segment("Wall_Div_B_A", X_SPINE_E, X_EAST_IN, YB_1, YA_0, mats, col)

    # Central N-S Spine Wall + Bedroom B & A Doors + 68"x30" Open Wire-Shelf Closets
    closet_depth = 30.0 * INCH
    closet_span = 68.0 * INCH
    # Room B (South): Door North, Closet South
    db1 = YB_1 - 0.16
    db0 = db1 - DOOR_STD_W
    add_wall_segment("Wall_Spine_B_S", X_SPINE_W, X_SPINE_E, Y_SOUTH_IN, db0, mats, col)
    add_door_assembly("Door_Room_B", X_SPINE_E, db1, 0, -1, DOOR_STD_W, 52, mats, col)
    add_wall_segment("Wall_Closet_Wing_B", X_SPINE_E, X_SPINE_E + closet_depth, YB_0 + closet_span, YB_0 + closet_span + WALL_INT_T, mats, col)
    # Room A (North): Door South, Closet North (Mirrored pair!)
    da0 = YA_0 + 0.16
    da1 = da0 + DOOR_STD_W
    add_wall_segment("Wall_Spine_Mid", X_SPINE_W, X_SPINE_E, db1, da0, mats, col)
    add_door_assembly("Door_Room_A", X_SPINE_E, da0, 0, 1, DOOR_STD_W, -52, mats, col)
    add_wall_segment("Wall_Closet_Wing_A", X_SPINE_E, X_SPINE_E + closet_depth, YA_1 - closet_span - WALL_INT_T, YA_1 - closet_span, mats, col)
    add_wall_segment("Wall_Spine_Top", X_SPINE_W, X_SPINE_E, da1, Y_NORTH_IN, mats, col)

    # NW Single Enclosed Bathroom — FULLY CLOSED SOUTH WALL with ONE 34" Door right at the edge of the Vanity/Sink!
    # Vanity occupies East wall x = X_SPINE_W - 0.56 .. X_SPINE_W (3.29..3.85), so door sits flush at x = 2.38..3.24!
    b_dx1 = X_SPINE_W - 0.61                            # Right at the West edge of the vanity/sink!
    b_dx0 = b_dx1 - DOOR_STD_W                          # 34" door opening cleanly clear of vanity & toilet
    add_wall_segment("Wall_Bath_South_West", X_WEST_IN, b_dx0, Y_BATH_S, Y_BATH_WET_S, mats, col)
    add_wall_segment("Wall_Bath_South_East", b_dx1, X_SPINE_W, Y_BATH_S, Y_BATH_WET_S, mats, col)
    add_door_assembly("Door_Bath_Main", b_dx0, Y_BATH_WET_S, 1, 0, DOOR_STD_W, 52, mats, col)


# ---------------------------------------------------------------------------
# Fixed Kitchen & Bathroom Fixtures
# ---------------------------------------------------------------------------
def build_fixtures(mats, col):
    # Open Wire-Shelf Closets
    shelf_depth = 16.0 * INCH
    closet_span = 65.0 * INCH
    add_box("Closet_Shelf_B", X_SPINE_E + 0.02, X_SPINE_E + shelf_depth, YB_0 + 0.05, YB_0 + 0.05 + closet_span, 1.48, 1.52, mats["wire_shelf"], col)
    add_box("Closet_Shelf_A", X_SPINE_E + 0.02, X_SPINE_E + shelf_depth, YA_1 - closet_span - 0.05, YA_1 - 0.05, 1.48, 1.52, mats["wire_shelf"], col)

    # Single-Wall West Kitchen Row (Verified Polycam Video Panels 2 & 8: Fridge -> 30" Stove/Micro -> Sink + 24" DW Granite Counter)
    ctr_h = 34.5 * INCH
    ctr_d = 26.5 * INCH
    x_k0, x_k1 = X_WEST_IN, X_WEST_IN + ctr_d

    # 1. 27" White Top-Freezer Fridge (South end of kitchen row)
    y_fr0, y_fr1 = Y_SOUTH_IN + 0.20, Y_SOUTH_IN + 0.20 + 28.0 * INCH
    add_box("Kitchen_Fridge_Body", x_k0, x_k0 + 28.5 * INCH, y_fr0, y_fr1, 0.0, min(62.0 * INCH, WALL_H_CUTAWAY - 0.05), mats["appliance_white"], col, bevel=0.012)
    add_box("Kitchen_Fridge_Handle", x_k0 + 28.5 * INCH, x_k0 + 28.5 * INCH + 0.025, y_fr1 - 0.10, y_fr1 - 0.06, 0.72, 1.38, mats["metal_frame"], col, bevel=0.004)

    # 2. 30" 4-Burner Stove + Over-Range Microwave
    y_st0, y_st1 = y_fr1 + 0.05, y_fr1 + 0.05 + 30.0 * INCH
    add_box("Kitchen_Stove_Body", x_k0, x_k1, y_st0, y_st1, 0.0, ctr_h + 0.01, mats["appliance_white"], col, bevel=0.008)
    add_box("Kitchen_Stove_Back", x_k0, x_k0 + 0.10, y_st0, y_st1, ctr_h + 0.01, ctr_h + 0.24, mats["appliance_white"], col, bevel=0.006)
    for bx in (x_k0 + 0.24, x_k1 - 0.18):
        for by in (y_st0 + 0.20, y_st1 - 0.20):
            add_cylinder(f"Stove_Burner_{bx:.2f}_{by:.2f}", bx, by, ctr_h + 0.01, 0.085, 0.012, 24, mats["stove_dark"], col)
    add_box("Kitchen_OverRange_Microwave", x_k0, x_k0 + 16.0 * INCH, y_st0, y_st1, ctr_h + 0.50, min(WALL_H_CUTAWAY - 0.04, ctr_h + 0.92), mats["appliance_white"], col, bevel=0.008)

    # 3. Granite Counter Base + Stainless Sink + 24" Dishwasher (tucks flush against North kitchen nib wall y=3.38!)
    y_c0, y_c1 = y_st1 + 0.02, 3.36
    add_box("Kitchen_Counter_Base", x_k0, x_k1 - 0.03, y_c0, y_c1, 0.0, ctr_h - 0.04, mats["furn_white"], col, bevel=0.006)
    add_box("Kitchen_Counter_Granite", x_k0, x_k1 + 0.02, y_c0, y_c1, ctr_h - 0.04, ctr_h, mats["granite"], col, bevel=0.008)
    # Stainless Sink
    sy0, sy1 = y_c0 + 0.16, y_c0 + 0.86
    sx0, sx1 = x_k0 + 0.10, x_k1 - 0.10
    add_box("Kitchen_Sink_Rim", sx0, sx1, sy0, sy1, ctr_h, ctr_h + 0.016, mats["stainless"], col, bevel=0.006)
    mid_sy = 0.5 * (sy0 + sy1)
    add_box("Kitchen_Sink_BasinS", sx0 + 0.04, sx1 - 0.04, sy0 + 0.04, mid_sy - 0.015, ctr_h + 0.015, ctr_h + 0.019, mats["basin_shadow"], col)
    add_box("Kitchen_Sink_BasinN", sx0 + 0.04, sx1 - 0.04, mid_sy + 0.015, sy1 - 0.04, ctr_h + 0.015, ctr_h + 0.019, mats["basin_shadow"], col)
    add_cylinder("Kitchen_Sink_Faucet", sx0 + 0.04, mid_sy, ctr_h + 0.015, 0.018, 0.24, 14, mats["stainless"], col)
    add_box("Kitchen_Dishwasher_Front", x_k1 - 0.02, x_k1 + 0.01, y_c0 + 0.90, y_c1 - 0.04, 0.02, ctr_h - 0.05, mats["appliance_white"], col, bevel=0.004)

    # NW Two-Zone Bathroom Fixtures (Double-Sink Vanity on East Spine Wall + Wall-to-Wall 58" Shower & Toilet in Wet Room)
    van_len, van_dep, van_h = 59.0 * INCH, 22.0 * INCH, 34.0 * INCH
    shw_d = 33.5 * INCH

    vb_y1 = Y_NORTH_IN - 0.25
    vb_y0 = vb_y1 - van_len
    add_box("Bath_Vanity_Base", X_SPINE_W - van_dep, X_SPINE_W, vb_y0, vb_y1, 0.0, van_h - 0.04, mats["furn_white"], col, bevel=0.006)
    add_box("Bath_Vanity_MarbleTop", X_SPINE_W - van_dep - 0.015, X_SPINE_W, vb_y0 - 0.01, vb_y1 + 0.01, van_h - 0.04, van_h, mats["marble_vanity"], col, bevel=0.008)
    add_box("Bath_Mirror", X_SPINE_W - 0.02, X_SPINE_W, vb_y0 + 0.02, vb_y1 - 0.02, van_h + 0.14, WALL_H_CUTAWAY - 0.05, mats["mirror_glass"], col)
    for idx, yo in enumerate([0.40, 1.10]):
        cy = vb_y0 + yo
        cx = X_SPINE_W - 0.5 * van_dep
        add_cylinder(f"Bath_Sink_{idx+1}_Rim", cx, cy, van_h, 0.20, 0.022, 28, mats["porcelain"], col)
        add_cylinder(f"Bath_Sink_{idx+1}_Bowl", cx, cy, van_h + 0.014, 0.165, 0.010, 28, mats["basin_shadow"], col)
        add_cylinder(f"Bath_Sink_{idx+1}_Drain", cx, cy, van_h + 0.018, 0.026, 0.008, 16, mats["stainless"], col)
        add_cylinder(f"Bath_Sink_{idx+1}_Faucet", X_SPINE_W - 0.08, cy, van_h, 0.020, 0.11, 14, mats["stainless"], col)

    shw_x1 = X_WEST_IN + shw_d
    add_box("Bath_Shower_Floor", X_WEST_IN + 0.02, shw_x1 - 0.04, Y_BATH_WET_S + 0.02, Y_NORTH_IN - 0.02, 0.0, 0.06, mats["shower_acrylic"], col)
    add_box("Bath_Shower_CurbE", shw_x1 - 0.07, shw_x1, Y_BATH_WET_S, Y_NORTH_IN, 0.0, 0.18, mats["porcelain"], col, bevel=0.008)
    add_box("Bath_Shower_BackW", X_WEST_IN, X_WEST_IN + 0.03, Y_BATH_WET_S, Y_NORTH_IN, 0.06, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_box("Bath_Shower_BackS", X_WEST_IN, shw_x1, Y_BATH_WET_S, Y_BATH_WET_S + 0.03, 0.06, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_box("Bath_Shower_BackN", X_WEST_IN, shw_x1, Y_NORTH_IN - 0.03, Y_NORTH_IN, 0.06, WALL_H_CUTAWAY - 0.05, mats["shower_acrylic"], col)
    add_box("Bath_Shower_Drain", X_WEST_IN + 0.5 * shw_d - 0.05, X_WEST_IN + 0.5 * shw_d + 0.05, 0.5 * (Y_BATH_WET_S + Y_NORTH_IN) - 0.05, 0.5 * (Y_BATH_WET_S + Y_NORTH_IN) + 0.05, 0.06, 0.066, mats["metal_frame"], col)
    tx = 1.52
    add_box("Bath_Toilet_Tank", tx - 0.23, tx + 0.23, Y_NORTH_IN - 0.23, Y_NORTH_IN - 0.02, 0.0, 0.72, mats["porcelain"], col, bevel=0.012)
    add_cylinder("Bath_Toilet_SeatRim", tx, Y_NORTH_IN - 0.43, 0.36, 0.195, 0.045, 28, mats["porcelain"], col)
    add_cylinder("Bath_Toilet_BowlInner", tx, Y_NORTH_IN - 0.43, 0.37, 0.135, 0.040, 24, mats["basin_shadow"], col)


# ---------------------------------------------------------------------------
# Movable Clean Furniture Generators
# ---------------------------------------------------------------------------
def build_bed_asset(name, mats, col):
    w, l = 54.5 * INCH, 80.0 * INCH
    deck_h, hb_h, mat_h = 22.0 * INCH, 46.5 * INCH, 8.5 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_Platform", -w * 0.5, w * 0.5, -l * 0.5, l * 0.5, 0.08, deck_h, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_Headboard", -w * 0.5, w * 0.5, -l * 0.5, -l * 0.5 + 0.07, 0.0, hb_h, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_Footboard", -w * 0.5, w * 0.5, l * 0.5 - 0.05, l * 0.5, 0.0, deck_h + 0.08, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_NavyMattress", -w * 0.46, w * 0.46, -l * 0.5 + 0.08, l * 0.5 - 0.06, deck_h, deck_h + mat_h - 0.012, mats["navy_mattress"], col, parent=root, bevel=0.025)
    return root


def build_desk_asset(name, mats, col):
    w, d, h = 48.0 * INCH, 24.0 * INCH, 30.5 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.035, h, mats["furn_white"], col, parent=root, bevel=0.008)
    for lx in (-w * 0.46, w * 0.46):
        for ly in (-d * 0.44, d * 0.44):
            add_box(f"{name}_Leg_{lx:.2f}_{ly:.2f}", lx - 0.02, lx + 0.02, ly - 0.02, ly + 0.02, 0.0, h - 0.035, mats["metal_frame"], col, parent=root, bevel=0.004)
    return root


def build_chair_asset(name, mats, col):
    w, d, sh, bh = 18.0 * INCH, 18.5 * INCH, 17.5 * INCH, 31.5 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_Seat", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, sh - 0.03, sh, mats["chair_coral"], col, parent=root, bevel=0.012)
    add_box(name + "_Back", -w * 0.48, w * 0.48, -d * 0.5, -d * 0.5 + 0.04, sh, bh, mats["chair_coral"], col, parent=root, bevel=0.012)
    for lx in (-w * 0.42, w * 0.42):
        for ly in (-d * 0.42, d * 0.42):
            add_cylinder(f"{name}_Leg_{lx:.2f}_{ly:.2f}", lx, ly, 0.0, 0.013, sh - 0.03, 12, mats["metal_frame"], col, parent=root)
    return root


def build_sofa_asset(name, mats, col):
    w, d, h = 74.0 * INCH, 32.5 * INCH, 31.0 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_Base", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, 0.08, 0.34, mats["sofa_charcoal"], col, parent=root, bevel=0.018)
    add_box(name + "_Back", -w * 0.5, w * 0.5, -d * 0.5, -d * 0.5 + 0.18, 0.34, h, mats["sofa_charcoal"], col, parent=root, bevel=0.022)
    add_box(name + "_ArmL", -w * 0.5, -w * 0.5 + 0.14, -d * 0.5, d * 0.5, 0.34, 0.62, mats["sofa_charcoal"], col, parent=root, bevel=0.018)
    add_box(name + "_ArmR", w * 0.5 - 0.14, w * 0.5, -d * 0.5, d * 0.5, 0.34, 0.62, mats["sofa_charcoal"], col, parent=root, bevel=0.018)
    cw = (w - 0.32) / 3.0
    for i in range(3):
        x0 = -w * 0.5 + 0.16 + i * cw + 0.01
        add_box(f"{name}_Cush_{i}", x0, x0 + cw - 0.02, -d * 0.5 + 0.18, d * 0.5 - 0.03, 0.34, 0.48, mats["sofa_cushion"], col, parent=root, bevel=0.024)
    return root


def build_coffee_table_asset(name, mats, col):
    w, d, h = 34.0 * INCH, 22.0 * INCH, 18.0 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.03, h, mats["furn_white"], col, parent=root, bevel=0.008)
    for lx in (-w * 0.44, w * 0.44):
        for ly in (-d * 0.42, d * 0.42):
            add_cylinder(f"{name}_Leg_{lx:.2f}_{ly:.2f}", lx, ly, 0.0, 0.018, h - 0.03, 12, mats["metal_frame"], col, parent=root)
    return root


def build_media_stand_asset(name, mats, col):
    w, d, h = 54.0 * INCH, 17.5 * INCH, 20.5 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.03, h, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_Low", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, 0.14, 0.17, mats["metal_frame"], col, parent=root, bevel=0.004)
    for lx in (-w * 0.46, w * 0.46):
        for ly in (-d * 0.42, d * 0.42):
            add_cylinder(f"{name}_Post_{lx:.2f}_{ly:.2f}", lx, ly, 0.0, 0.018, h - 0.03, 12, mats["metal_frame"], col, parent=root)
    return root


def build_bistro_table_asset(name, mats, col):
    w, d, h = 36.0 * INCH, 28.0 * INCH, 30.0 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.035, h, mats["furn_white"], col, parent=root, bevel=0.008)
    for lx in (-w * 0.44, w * 0.44):
        for ly in (-d * 0.42, d * 0.42):
            add_cylinder(f"{name}_Leg_{lx:.2f}_{ly:.2f}", lx, ly, 0.0, 0.02, h - 0.035, 12, mats["metal_frame"], col, parent=root)
    return root


def set_pose_keyframe(obj, frame, x, y, rot_deg):
    obj.location = (x, y, 0.0)
    obj.rotation_euler = (0.0, 0.0, math.radians(rot_deg))
    obj.keyframe_insert(data_path="location", frame=frame)
    obj.keyframe_insert(data_path="rotation_euler", frame=frame)


def build_movable_furniture(mats, col):
    # Bedroom B (SE) & Bedroom A (NE)
    bed_b, dsk_b, chr_b = build_bed_asset("Bed_Room_B", mats, col), build_desk_asset("Desk_Room_B", mats, col), build_chair_asset("Chair_Room_B", mats, col)
    bed_a, dsk_a, chr_a = build_bed_asset("Bed_Room_A", mats, col), build_desk_asset("Desk_Room_A", mats, col), build_chair_asset("Chair_Room_A", mats, col)

    for fr, ang_off in [(1, 8), (2, 0)]:
        # Bedroom B (SE): Door NW, Closet SW -> Bed in NE corner (headboard East), Desk along SOUTH wall (100% clear of door!)
        set_pose_keyframe(bed_b, fr, X_EAST_IN - 1.04, YB_1 - 0.85, 90)
        set_pose_keyframe(dsk_b, fr, X_EAST_IN - 1.25, YB_0 + 0.34, 180)
        set_pose_keyframe(chr_b, fr, X_EAST_IN - 1.25, YB_0 + 0.78, 180 - ang_off)
        # Bedroom A (NE): Door SW, Closet NW -> Bed in SE corner (headboard East), Desk along NORTH wall (100% clear of door!)
        set_pose_keyframe(bed_a, fr, X_EAST_IN - 1.04, YA_0 + 0.85, 90)
        set_pose_keyframe(dsk_a, fr, X_EAST_IN - 1.25, YA_1 - 0.34, 0)
        set_pose_keyframe(chr_a, fr, X_EAST_IN - 1.25, YA_1 - 0.78, ang_off)

    # Common Living & Bistro Dining (Verified Polycam blueprint & video Panel 1!)
    sofa = build_sofa_asset("Sofa_Living", mats, col)
    coffee = build_coffee_table_asset("CoffeeTable_Living", mats, col)
    media = build_media_stand_asset("MediaStand_Living", mats, col)
    bistro = build_bistro_table_asset("DiningTable_Bistro", mats, col)
    dc1, dc2 = build_chair_asset("DiningChair_1", mats, col), build_chair_asset("DiningChair_2", mats, col)

    for fr, ang_off in [(1, 8), (2, 0)]:
        # Sofa against SOUTH wall facing North, Coffee table in front, Media stand against EAST spine wall!
        set_pose_keyframe(sofa, fr, 2.25, Y_SOUTH_IN + 0.48, 0)
        set_pose_keyframe(coffee, fr, 2.25, Y_SOUTH_IN + 1.42, 0)
        set_pose_keyframe(media, fr, X_SPINE_W - 0.25, 1.85, 90)
        # Bistro table tucked cleanly in NW living alcove South of Bath wall (clear of entry door & hallway!)
        set_pose_keyframe(bistro, fr, 1.35, 5.25, 0)
        set_pose_keyframe(dc1, fr, 0.75, 5.25, -90 + ang_off)
        set_pose_keyframe(dc2, fr, 1.95, 5.25, 90 - ang_off)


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

    add_area("Key_Softbox_Overhead", (UNIT_CX - 0.8, UNIT_CY - 0.8, 12.0), 560.0, 12.0, 12.0, shadow=True)
    add_area("Fill_East", (UNIT_CX + 6.5, UNIT_CY, 7.0), 160.0, 6.0, 10.0, shadow=False)
    add_area("Fill_West", (UNIT_CX - 6.5, UNIT_CY, 7.0), 150.0, 6.0, 10.0, shadow=False)
    add_area("Fill_North", (UNIT_CX, UNIT_CY + 7.5, 6.5), 140.0, 8.0, 5.0, shadow=False)
    add_area("Fill_South", (UNIT_CX, UNIT_CY - 7.5, 6.5), 140.0, 8.0, 5.0, shadow=False)

    cams = {}
    def add_cam(name, loc, target, lens=35.0, ortho=False, ortho_scale=10.5):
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

    cams["overhead_3d"] = add_cam("Cam_Overhead_3D", (UNIT_CX, UNIT_CY, 16.5), (UNIT_CX, UNIT_CY, 0.0), lens=50.0)
    cams["ortho"] = add_cam("Cam_Ortho_2D", (UNIT_CX, UNIT_CY, 18.0), (UNIT_CX, UNIT_CY, 0.0), ortho=True, ortho_scale=10.5)
    cams["dollhouse"] = add_cam("Cam_Dollhouse_3D", (-4.8, -5.2, 8.8), (UNIT_CX, UNIT_CY, 0.5), lens=34.0)
    cams["closeup_fix"] = add_cam("Cam_Closeup_Kitchen_Bath", (3.8, 0.4, 5.2), (1.8, 4.2, 0.6), lens=30.0)
    cams["Cam_Eye_Living"] = add_cam("Cam_Eye_Living", (2.8, 0.5, 1.38), (1.5, 4.0, 0.85), lens=24.0)
    cams["Cam_Eye_Kitchen"] = add_cam("Cam_Eye_Kitchen", (2.9, 3.6, 1.38), (0.5, 2.2, 0.85), lens=24.0)
    cams["Cam_Eye_Bedroom_B"] = add_cam("Cam_Eye_Bedroom_B", (4.70, 2.70, 1.42), (6.50, 1.40, 0.72), lens=22.0)
    cams["Cam_Eye_Bath"] = add_cam("Cam_Eye_Bath", (2.15, 4.15, 3.15), (1.95, 6.75, 0.55), lens=24.0)
    # 2026-11-27: top-down (orthographic) view of each sub-room on its own: (name, x0, x1, y0, y1)
    for rname, x0, x1, y0, y1 in [
        ("Common", X_WEST_IN, X_SPINE_W, Y_SOUTH_IN, Y_BATH_S),
        ("Room_A", X_SPINE_E, X_EAST_IN, YA_0, YA_1),
        ("Room_B", X_SPINE_E, X_EAST_IN, YB_0, YB_1),
        ("Bath_1", X_WEST_IN, X_SPINE_W, Y_BATH_WET_S, Y_NORTH_IN),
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
        elif obj.name.startswith(("Kitchen_", "Bath", "Closet_")): layer = "FIXTURES"
        elif obj.parent or obj.name.startswith(("Bed_", "Desk_", "Chair_", "Sofa_", "Coffee", "Media", "Dining")): layer = "FURNITURE_AFTER"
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

    p_poly_src = os.path.join(ICLOUD_ROOT, "11_23_2026. Blueprints .png")
    if os.path.exists(p_poly_src):
        shutil.copy2(p_poly_src, os.path.join(REPO_RENDERS, "polycam-blueprint.png"))

    render_jobs = [
        ("1125", cams["overhead_3d"], 2, 2800, 3000),
        ("Sand_1125_Ortho_2D", cams["ortho"], 2, 2000, 2150),
        ("Sand_1125_TopDown_Before", cams["overhead_3d"], 1, 2000, 2150),
        ("Sand_1125_Dollhouse_3D", cams["dollhouse"], 2, 2200, 1650),
        ("Sand_1125_Closeup_Kitchen_Bath", cams["closeup_fix"], 2, 2200, 1650),
        ("Sand_1125_Eye_Living", cams["Cam_Eye_Living"], 2, 1600, 1200),
        ("Sand_1125_Eye_Kitchen", cams["Cam_Eye_Kitchen"], 2, 1600, 1200),
        ("Sand_1125_Eye_Bedroom_B", cams["Cam_Eye_Bedroom_B"], 2, 1600, 1200),
        ("Sand_1125_Eye_Bath", cams["Cam_Eye_Bath"], 2, 1600, 1200),
    ]
    for rname in ("Common", "Room_A", "Room_B", "Bath_1"):
        c = cams[f"Cam_Top_{rname}"]
        asp = c["room_aspect"]
        rx, ry = (1600, max(400, int(1600 / asp))) if asp >= 1 else (max(400, int(1600 * asp)), 1600)
        render_jobs.append((f"Sand_1125_Top_{rname}", c, 2, rx, ry))
    for base_name, cam, frame, rx, ry in render_jobs:
        render_png(cam, frame, rx, ry, os.path.join(REPO_RENDERS, base_name))

    shutil.copy2(os.path.join(REPO_RENDERS, "1125.png"), os.path.join(REPO_RENDERS, "Sand_1125_UltraRealistic_Overhead_3D.png"))

    scene.camera = cams["overhead_3d"]
    scene.frame_set(2)
    scene.render.resolution_x = 2800
    scene.render.resolution_y = 3000
    scene.render.image_settings.file_format = "PNG"

    for fname, mode in [
        ("Sand_1125_Master.blend", "SOLID"),
        ("Sand_1125_Colored_Textured.blend", "MATERIAL"),
        ("Sand_1125_UltraRealistic_RichColor.blend", "MATERIAL"),
    ]:
        set_viewport_shading_mode(mode)
        out_path = os.path.join(ICLOUD_OUT, fname)
        bpy.ops.wm.save_as_mainfile(filepath=out_path)
        shutil.copy2(out_path, os.path.join(ICLOUD_ROOT, fname))

    glb_icloud = os.path.join(ICLOUD_OUT, "Sand_1125_Clean.glb")
    obj_icloud = os.path.join(ICLOUD_OUT, "Sand_1125_Clean.obj")
    dxf_icloud = os.path.join(ICLOUD_OUT, "Sand_1125_2D_Blueprint.dxf")
    bpy.ops.export_scene.gltf(filepath=glb_icloud, export_format="GLB", export_apply=True)
    bpy.ops.wm.obj_export(filepath=obj_icloud, export_materials=True)
    write_clean_2d_dxf(dxf_icloud)
    shutil.copy2(glb_icloud, os.path.join(REPO_RENDERS, "Sand_1125_Clean.glb"))
    shutil.copy2(dxf_icloud, os.path.join(REPO_RENDERS, "Sand_1125_2D_Blueprint.dxf"))

    print("SAND_1125_ULTRAREALISTIC_COMPLETE")


if __name__ == "__main__":
    main()
