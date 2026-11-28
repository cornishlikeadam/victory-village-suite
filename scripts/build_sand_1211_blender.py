"""
Sand 1211 (SCAD Victory Village — SAND_2BR_SIDE_KITCHEN 2-Bedroom / 1-Bath Master)
Ultra-HD Blender 5.3.0 EEVEE Next + Raytraced GI/AO + AgX Punchy Studio Pipeline.

Verified 1-to-1 from Polycam 11_25_2026 scan (11_25_2026.blueprint.1211.png, 11_25_2026.1211.zip)
+ field photos IMG_6047..6055, 6068..6073 (and Flip-X mirror twin Sand 1119 IMG_6037..6039):
- Footprint: ~23'4" W x 31'6" L (7.10 m x 9.60 m)
- South Entry & Common Space (y=0.15..4.80):
  - 36" Front Entry Door on South wall opening into open living/dining foyer
  - LEFT (West) Side-Wall Kitchen Row (S -> N): Granite Counter + Stainless Sink + 24" DW ->
    30" 4-Burner Stove & Over-Range Microwave -> 27" White Fridge
  - Living Area: 3-Seat Charcoal Sofa, White Coffee Table, 2-Tier Media Stand (NO TV)
  - Dining Area (East side): White Dining Table + 2 Coral Chairs
- SE Fully Enclosed Single-Door Bathroom (x=4.88..6.95, y=0.15..4.65):
  - ONE single 34" door on West bath wall right at the edge of the vanity/sink (closes 100% flush!)
  - Cultured-marble vanity + mirror, porcelain toilet, and wall-to-wall 58" shower at South end
- North Wing — Two Side-by-Side Bedrooms (Room A NW & Room B NE, y=4.95..9.45):
  - Side-by-side 34" bedroom doors in the center swinging cleanly inward
  - Each bedroom: North window, Full/Double White Bed + Bare Naval-Blue Mattress, 48"x24" White Desk +
    Coral Chair, and open wire-shelf closet alcove
"""

import math
import os
import shutil
import bpy
import bmesh
from mathutils import Vector

INCH = 0.0254
FT = 0.3048

REPO_RENDERS = "/Users/kjcornish/.gemini/antigravity/scratch/victory-village-suite/public/renders/sand-1211"
ICLOUD_ROOT = "/Users/kjcornish/Library/Mobile Documents/com~apple~CloudDocs/Victory village/Victory village sand /Sand 2nd floor/Sand 1211"
ICLOUD_OUT = os.path.join(ICLOUD_ROOT, "Blender_Output")
BRAIN_OUT = "/Users/kjcornish/.gemini/antigravity/brain/5ed4c8de-cdae-4ca3-a750-e82937e9c5a0"

for d in (REPO_RENDERS, ICLOUD_OUT, BRAIN_OUT):
    os.makedirs(d, exist_ok=True)

# ---------------------------------------------------------------------------
# Verified Architectural Constants (Metric, True-Scale from Polycam 1211)
# ---------------------------------------------------------------------------
WALL_EXT_T = 0.150
WALL_INT_T = 5.0 * INCH     # 0.127 m
WALL_H_CUTAWAY = 1.65
WALL_H_KITCHEN = 2.40
DOOR_H = 80.0 * INCH
DOOR_STD_W = 34.0 * INCH
DOOR_ENTRY_W = 36.0 * INCH

X_WEST_OUT = 0.000
X_WEST_IN = WALL_EXT_T                      # 0.150
X_MID_W = 3.480                             # Center dividing wall between Room A (W) & Room B (E)
X_MID_E = X_MID_W + WALL_INT_T              # 3.607
X_BATH_W = 4.820                            # SE Bathroom West wall
X_BATH_W_IN = X_BATH_W + WALL_INT_T         # 4.947
X_EAST_IN = 6.950
X_EAST_OUT = X_EAST_IN + WALL_EXT_T         # 7.100

Y_SOUTH_OUT = 0.000
Y_SOUTH_IN = WALL_EXT_T                     # 0.150
Y_BED_S = 4.780                             # Partition wall between Common/Bath (South) & Bedrooms A/B (North)
Y_BED_N_START = Y_BED_S + WALL_INT_T        # 4.907
Y_NORTH_IN = 9.450
Y_NORTH_OUT = Y_NORTH_IN + WALL_EXT_T       # 9.600

UNIT_CX = 0.5 * (X_WEST_OUT + X_EAST_OUT)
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
# Architectural Shell (Sand 1211 — 2BR Left-Wall Kitchen + Side-by-Side Beds)
# ---------------------------------------------------------------------------
def build_architecture_shell(mats, col):
    add_box("Studio_Backdrop_Plane", -3.0, 10.5, -3.0, 13.0, -0.04, -0.002, mats["studio_backdrop"], col)

    # Floors: Wide-plank walnut-oak across Common/Kitchen/Bedrooms + Warm stone-taupe inside enclosed SE Bath
    add_box("Floor_Common_Wood", X_WEST_IN, X_BATH_W, Y_SOUTH_IN, Y_BED_N_START, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Bedrooms_Wood", X_WEST_IN, X_EAST_IN, Y_BED_S, Y_NORTH_IN, -0.08, 0.0, mats["floor_wood"], col)
    add_box("Floor_Bath_Stone", X_BATH_W_IN, X_EAST_IN, Y_SOUTH_IN, Y_BED_S, -0.075, 0.002, mats["floor_bath_wood"], col)

    # --- SOUTH EXTERIOR WALL (with 36" Front Entry Door 1-211 right of center) ---
    entry_x0 = 3.45
    entry_x1 = entry_x0 + DOOR_ENTRY_W
    add_wall_segment("Wall_South_West", X_WEST_OUT, entry_x0, Y_SOUTH_OUT, Y_SOUTH_IN, mats, col, h=WALL_H_KITCHEN)
    add_wall_segment("Wall_South_East", entry_x1, X_EAST_OUT, Y_SOUTH_OUT, Y_SOUTH_IN, mats, col)
    add_door_assembly("Door_Front_Entry_1211", entry_x1, Y_SOUTH_IN, -1, 0, DOOR_ENTRY_W, -52, mats, col)

    # --- WEST EXTERIOR WALL (Left-Wall Kitchen South y=0..4.8 + Bedroom A West) ---
    # 2026-11-27 field QA: kitchen runs along the FRONT (South/entry) wall, not this West wall.
    add_wall_segment("Wall_West_Kitchen", X_WEST_OUT, X_WEST_IN, Y_SOUTH_OUT, Y_BED_S, mats, col)
    add_wall_segment("Wall_West_BedA", X_WEST_OUT, X_WEST_IN, Y_BED_S, Y_NORTH_OUT, mats, col)

    # --- EAST EXTERIOR WALL (SE Bathroom + Bedroom B) ---
    add_wall_segment("Wall_East_Full", X_EAST_IN, X_EAST_OUT, Y_SOUTH_OUT, Y_NORTH_OUT, mats, col)

    # --- NORTH EXTERIOR WALL (2 Bedroom Windows: Room A NW + Room B NE) ---
    win_w = 1.10
    wa0 = 0.5 * (X_WEST_IN + X_MID_W) - 0.5 * win_w
    wa1 = wa0 + win_w
    wb0 = 0.5 * (X_MID_E + X_EAST_IN) - 0.5 * win_w
    wb1 = wb0 + win_w
    add_wall_segment("Wall_North_1", X_WEST_OUT, wa0, Y_NORTH_IN, Y_NORTH_OUT, mats, col)
    add_window_unit_ns("Win_RoomA_North", wa0, wa1, Y_NORTH_IN, Y_NORTH_OUT, mats, col)
    add_wall_segment("Wall_North_2", wa1, wb0, Y_NORTH_IN, Y_NORTH_OUT, mats, col)
    add_window_unit_ns("Win_RoomB_North", wb0, wb1, Y_NORTH_IN, Y_NORTH_OUT, mats, col)
    add_wall_segment("Wall_North_3", wb1, X_EAST_OUT, Y_NORTH_IN, Y_NORTH_OUT, mats, col)

    # --- CENTER BEDROOM DIVIDING WALL (separates Room A & Room B) ---
    add_wall_segment("Wall_Bed_Center_Div", X_MID_W, X_MID_E, Y_BED_S, Y_NORTH_IN, mats, col)

    # --- BEDROOM SOUTH WALL + TWO SIDE-BY-SIDE BEDROOM DOORS (IMG_6052!) ---
    da1 = X_MID_W - 0.14
    da0 = da1 - DOOR_STD_W
    db0 = X_MID_E + 0.14
    db1 = db0 + DOOR_STD_W
    add_wall_segment("Wall_BedS_West", X_WEST_IN, da0, Y_BED_S, Y_BED_N_START, mats, col)
    add_door_assembly("Door_Room_A", da1, Y_BED_N_START, -1, 0, DOOR_STD_W, -52, mats, col)
    add_wall_segment("Wall_BedS_Mid", da1, db0, Y_BED_S, Y_BED_N_START, mats, col)
    add_door_assembly("Door_Room_B", db0, Y_BED_N_START, 1, 0, DOOR_STD_W, 52, mats, col)
    add_wall_segment("Wall_BedS_East", db1, X_EAST_IN, Y_BED_S, Y_BED_N_START, mats, col)

    # Open Wire-Shelf Closet Wing Walls (SW corner of Room A & SE corner of Room B)
    cl_d = 28.0 * INCH
    cl_w = 60.0 * INCH
    add_wall_segment("Wall_Closet_A_Nib", X_WEST_IN + cl_w, X_WEST_IN + cl_w + WALL_INT_T, Y_BED_N_START, Y_BED_N_START + cl_d, mats, col)
    add_wall_segment("Wall_Closet_B_Nib", X_EAST_IN - cl_w - WALL_INT_T, X_EAST_IN - cl_w, Y_BED_N_START, Y_BED_N_START + cl_d, mats, col)

    # --- SE FULLY ENCLOSED SINGLE-DOOR BATHROOM (ONE 34" Door at edge of Vanity/Sink — IMG_6053, 6068!) ---
    # Vanity sits along North wall of bath (y=4.22..4.78), so single bathroom door sits right at its South edge (y=3.26..4.12)!
    b_dy1 = Y_BED_S - 0.62                  # Right at the South edge of the vanity/sink!
    b_dy0 = b_dy1 - DOOR_STD_W              # 34" door opening cleanly into bath
    add_wall_segment("Wall_Bath_West_S", X_BATH_W, X_BATH_W_IN, Y_SOUTH_IN, b_dy0, mats, col)
    add_wall_segment("Wall_Bath_West_N", X_BATH_W, X_BATH_W_IN, b_dy1, Y_BED_S, mats, col)
    add_door_assembly("Door_Bathroom_1211", X_BATH_W_IN, b_dy0, 0, 1, DOOR_STD_W, -52, mats, col)


# ---------------------------------------------------------------------------
# Architectural Fixtures (Left Side-Wall Kitchen, SE Enclosed ADA Bath, Closets)
# ---------------------------------------------------------------------------
def build_fixtures(mats, col):
    # 1. LEFT (WEST) SIDE-WALL KITCHEN ROW (IMG_6050: Sink/DW South -> 30" Stove/Micro -> 27" Fridge North)
    # 2026-11-27 field QA (IMG_6049 from entry shows no kitchen; IMG_6050 looks along the FRONT wall):
    # single-row kitchen on the SOUTH (entry) wall, running West from the entry door:
    # Sink/DW nearest the entry -> 30" Stove + over-range Micro -> 27" Fridge in the SW corner.
    ctr_h = 34.5 * INCH
    ctr_d = 26.5 * INCH
    ky0, ky1 = Y_SOUTH_IN, Y_SOUTH_IN + ctr_d

    # 27" White Fridge in SW corner (x=0.15..0.87)
    add_box("Kitchen_Fridge_Body", X_WEST_IN, X_WEST_IN + 0.72, ky0, ky0 + 0.72, 0.0, 1.62, mats["appliance_white"], col, bevel=0.012)
    add_box("Kitchen_Fridge_Handle", X_WEST_IN + 0.60, X_WEST_IN + 0.64, ky0 + 0.72, ky0 + 0.75, 0.72, 1.42, mats["stainless"], col, bevel=0.004)

    # 30" 4-Burner Stove + Over-Range Microwave (x=0.90..1.66)
    sx0, sx1 = 0.90, 1.66
    add_box("Kitchen_Stove_Body", sx0, sx1, ky0, ky1, 0.0, ctr_h + 0.01, mats["appliance_white"], col, bevel=0.008)
    add_box("Kitchen_Stove_Top", sx0 + 0.02, sx1 - 0.02, ky0 + 0.02, ky1 - 0.02, ctr_h + 0.01, ctr_h + 0.025, mats["stove_dark"], col)
    for bx in (sx0 + 0.20, sx1 - 0.20):
        for by in (ky0 + 0.20, ky1 - 0.18):
            add_cylinder(f"Stove_Burner_{bx:.2f}_{by:.2f}", bx, by, ctr_h + 0.02, 0.08, 0.012, 20, mats["metal_frame"], col)
    add_box("Kitchen_Microwave", sx0, sx1, ky0, ky0 + 0.42, 1.50, 1.92, mats["appliance_white"], col, bevel=0.008)
    add_box("Kitchen_Micro_Glass", sx0 + 0.08, sx1 - 0.22, ky0 + 0.42, ky0 + 0.43, 1.58, 1.84, mats["stove_dark"], col)

    # Granite Counter + Stainless Sink + 24" DW (x=1.66..3.40, stops short of the entry door)
    cx0, cx1 = 1.66, 3.40
    add_box("Kitchen_Base_Cab", cx0, cx1, ky0, ky1 - 0.03, 0.0, ctr_h - 0.04, mats["furn_white"], col, bevel=0.006)
    add_box("Kitchen_Granite_Top", cx0, cx1, ky0, ky1 + 0.02, ctr_h - 0.04, ctr_h, mats["granite"], col, bevel=0.008)
    add_box("Kitchen_Sink_Rim", 2.16, 2.80, ky0 + 0.10, ky1 - 0.10, ctr_h, ctr_h + 0.016, mats["stainless"], col, bevel=0.005)
    add_box("Kitchen_Sink_Well", 2.20, 2.76, ky0 + 0.14, ky1 - 0.14, ctr_h + 0.014, ctr_h + 0.020, mats["basin_shadow"], col)
    add_cylinder("Kitchen_Faucet", 2.48, ky0 + 0.06, ctr_h + 0.015, 0.018, 0.24, 14, mats["stainless"], col)
    add_box("Kitchen_DW_Front", 2.80, 3.40, ky1 - 0.02, ky1 + 0.01, 0.02, ctr_h - 0.05, mats["appliance_white"], col, bevel=0.004)
    add_box("Kitchen_Upper_Cab", cx0, cx1, ky0, ky0 + 0.34, 1.44, 2.24, mats["furn_white"], col, bevel=0.006)

    # 2. SE ENCLOSED BATHROOM FIXTURES (Single Vanity + Toilet on North/East, Zero-Curb ADA Roll-in Shower South)
    # Cultured-marble vanity on North bath wall (x=5.02..6.12, y=4.22..4.77) right at edge of door!
    van_h = 34.0 * INCH
    add_box("Bath_Vanity_Base", 5.02, 6.12, 4.24, Y_BED_S - 0.01, 0.0, van_h - 0.04, mats["furn_white"], col, bevel=0.006)
    add_box("Bath_Vanity_Top", 5.00, 6.14, 4.20, Y_BED_S, van_h - 0.04, van_h, mats["marble_vanity"], col, bevel=0.008)
    add_cylinder("Bath_Sink_Rim", 5.57, 4.48, van_h, 0.20, 0.020, 28, mats["porcelain"], col)
    add_cylinder("Bath_Sink_Well", 5.57, 4.48, van_h + 0.014, 0.15, 0.012, 24, mats["basin_shadow"], col)
    add_box("Bath_Mirror", 5.06, 6.08, Y_BED_S - 0.025, Y_BED_S - 0.005, van_h + 0.14, WALL_H_CUTAWAY - 0.05, mats["mirror_glass"], col)

    # Porcelain Toilet on North-East bath wall (x=6.50, y=4.35) + ADA Grab Bar
    add_box("Bath_Toilet_Tank", 6.28, 6.74, Y_BED_S - 0.23, Y_BED_S - 0.02, 0.0, 0.72, mats["porcelain"], col, bevel=0.012)
    add_cylinder("Bath_Toilet_Bowl", 6.51, Y_BED_S - 0.45, 0.36, 0.19, 0.045, 24, mats["porcelain"], col)
    add_cylinder("Bath_Toilet_Inner", 6.51, Y_BED_S - 0.45, 0.37, 0.13, 0.040, 20, mats["basin_shadow"], col)
    add_box("Bath_ADA_GrabBar_E", X_EAST_IN - 0.06, X_EAST_IN - 0.01, 3.60, 4.55, 0.88, 0.92, mats["stainless"], col)

    # Wall-to-Wall 58" ADA Roll-in Shower at South end of Bath (x=4.96..6.94, y=0.16..1.18)
    add_box("Bath_Shower_Pan", X_BATH_W_IN + 0.01, X_EAST_IN - 0.01, Y_SOUTH_IN + 0.01, 1.18, 0.0, 0.04, mats["shower_acrylic"], col)
    add_box("Bath_Shower_CurbN", X_BATH_W_IN + 0.01, X_EAST_IN - 0.01, 1.15, 1.20, 0.0, 0.03, mats["porcelain"], col, bevel=0.005)
    add_cylinder("Bath_Shower_Drain", 5.95, 0.68, 0.04, 0.045, 0.006, 16, mats["stainless"], col)
    add_box("Bath_Shower_BackS", X_BATH_W_IN + 0.01, X_EAST_IN - 0.01, Y_SOUTH_IN + 0.01, Y_SOUTH_IN + 0.04, 0.04, WALL_H_CUTAWAY - 0.04, mats["shower_acrylic"], col)
    add_box("Bath_Shower_GrabS", X_BATH_W_IN + 0.25, X_EAST_IN - 0.25, Y_SOUTH_IN + 0.04, Y_SOUTH_IN + 0.09, 0.90, 0.94, mats["stainless"], col)

    # 3. BEDROOM OPEN WIRE-SHELF CLOSETS
    add_box("Closet_Shelf_A", X_WEST_IN + 0.04, X_WEST_IN + 1.48, Y_BED_N_START + 0.02, Y_BED_N_START + 0.42, 1.48, 1.52, mats["wire_shelf"], col)
    add_box("Closet_Shelf_B", X_EAST_IN - 1.48, X_EAST_IN - 0.04, Y_BED_N_START + 0.02, Y_BED_N_START + 0.42, 1.48, 1.52, mats["wire_shelf"], col)


# ---------------------------------------------------------------------------
# Movable Furniture Assets (Exact SCAD Standard)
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
    w, d, h = 33.75 * INCH, 21.75 * INCH, 17.5 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.03, h, mats["furn_white"], col, parent=root, bevel=0.008)
    for lx in (-w * 0.44, w * 0.44):
        for ly in (-d * 0.42, d * 0.42):
            add_box(f"{name}_Leg_{lx:.2f}_{ly:.2f}", lx - 0.018, lx + 0.018, ly - 0.018, ly + 0.018, 0.0, h - 0.03, mats["metal_frame"], col, parent=root)
    return root


def build_media_stand_asset(name, mats, col):
    w, d, h = 48.0 * INCH, 17.75 * INCH, 21.5 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.03, h, mats["furn_white"], col, parent=root, bevel=0.008)
    add_box(name + "_Shelf", -w * 0.48, w * 0.48, -d * 0.46, d * 0.46, 0.24, 0.27, mats["furn_white"], col, parent=root, bevel=0.006)
    for lx in (-w * 0.46, 0.0, w * 0.46):
        for ly in (-d * 0.42, d * 0.42):
            add_box(f"{name}_Post_{lx:.2f}_{ly:.2f}", lx - 0.015, lx + 0.015, ly - 0.015, ly + 0.015, 0.0, h - 0.03, mats["metal_frame"], col, parent=root)
    return root


def build_bistro_table_asset(name, mats, col):
    w, d, h = 42.0 * INCH, 28.0 * INCH, 30.0 * INCH
    root = bpy.data.objects.new(name, None); col.objects.link(root)
    add_box(name + "_Top", -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, h - 0.035, h, mats["furn_white"], col, parent=root, bevel=0.008)
    for lx in (-w * 0.44, w * 0.44):
        for ly in (-d * 0.42, d * 0.42):
            add_box(f"{name}_Leg_{lx:.2f}_{ly:.2f}", lx - 0.02, lx + 0.02, ly - 0.02, ly + 0.02, 0.0, h - 0.035, mats["metal_frame"], col, parent=root)
    return root


def set_pose_keyframe(obj, frame, x, y, rot_z_deg=0.0):
    obj.location = (x, y, 0.0)
    obj.rotation_euler = (0.0, 0.0, math.radians(rot_z_deg))
    obj.keyframe_insert(data_path="location", frame=frame)
    obj.keyframe_insert(data_path="rotation_euler", frame=frame)


def build_movable_furniture(mats, col):
    bed_a = build_bed_asset("Bed_RoomA", mats, col)
    desk_a = build_desk_asset("Desk_RoomA", mats, col)
    ch_a = build_chair_asset("Chair_RoomA", mats, col)
    bed_b = build_bed_asset("Bed_RoomB", mats, col)
    desk_b = build_desk_asset("Desk_RoomB", mats, col)
    ch_b = build_chair_asset("Chair_RoomB", mats, col)

    sofa = build_sofa_asset("Sofa_Living", mats, col)
    coffee = build_coffee_table_asset("CoffeeTable_Living", mats, col)
    media = build_media_stand_asset("MediaStand_Living", mats, col)
    dining = build_bistro_table_asset("DiningTable_Common", mats, col)
    dc1, dc2 = build_chair_asset("DiningChair_1", mats, col), build_chair_asset("DiningChair_2", mats, col)

    for fr, ang in [(1, 8), (2, 0)]:
        # Room A (NW): Full Bed tucked NE against center dividing wall, Desk + Chair on outer West wall (clear of door!)
        set_pose_keyframe(bed_a, fr, X_MID_W - 0.78, Y_NORTH_IN - 1.12, 180)
        set_pose_keyframe(desk_a, fr, X_WEST_IN + 0.36, 7.60, -90)
        set_pose_keyframe(ch_a, fr, X_WEST_IN + 0.90, 7.60, 90 + ang)

        # Room B (NE): Mirrored — Full Bed tucked NW against center dividing wall, Desk + Chair on outer East wall
        set_pose_keyframe(bed_b, fr, X_MID_E + 0.78, Y_NORTH_IN - 1.12, 180)
        set_pose_keyframe(desk_b, fr, X_EAST_IN - 0.36, 7.60, 90)
        set_pose_keyframe(ch_b, fr, X_EAST_IN - 0.90, 7.60, -90 - ang)

        # Living Area (NW of Common Space, facing East/North — IMG_6048..6050!)
        # 2026-11-27 field QA (IMG_6049/6050): sofa back flush on the WEST side wall facing East, past the
        # SW-corner fridge; coffee table in front; white media stand along the North (bedroom) wall in the NW corner.
        sofa_d = 32.5 * INCH
        set_pose_keyframe(sofa, fr, X_WEST_IN + sofa_d * 0.5 + 0.01, 2.75, -90)
        set_pose_keyframe(coffee, fr, X_WEST_IN + sofa_d + 0.62, 2.75, 90)
        set_pose_keyframe(media, fr, X_WEST_IN + 0.72, Y_BED_S - 0.24, 180)

        # Dining Table + 2 Coral Chairs along East Bath partition wall (IMG_6047, 6049, 6051 — clear of entry & bath door!)
        set_pose_keyframe(dining, fr, X_BATH_W - 0.44, 2.20, 90)
        set_pose_keyframe(dc1, fr, X_BATH_W - 0.98, 1.85, -90 + ang)
        set_pose_keyframe(dc2, fr, X_BATH_W - 0.98, 2.55, -90 - ang)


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

    add_area("Key_Softbox_Overhead", (UNIT_CX - 0.8, UNIT_CY - 0.8, 12.5), 580.0, 12.0, 13.0, shadow=True)
    add_area("Fill_East", (UNIT_CX + 6.5, UNIT_CY, 7.0), 160.0, 6.0, 10.0, shadow=False)
    add_area("Fill_West", (UNIT_CX - 6.5, UNIT_CY, 7.0), 150.0, 6.0, 10.0, shadow=False)
    add_area("Fill_North", (UNIT_CX, UNIT_CY + 7.5, 6.5), 140.0, 8.0, 5.0, shadow=False)
    add_area("Fill_South", (UNIT_CX, UNIT_CY - 7.5, 6.5), 140.0, 8.0, 5.0, shadow=False)

    cams = {}
    def add_cam(name, loc, target, lens=35.0, ortho=False, ortho_scale=11.5):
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

    cams["overhead_3d"] = add_cam("Cam_Overhead_3D", (UNIT_CX, UNIT_CY, 18.0), (UNIT_CX, UNIT_CY, 0.0), lens=50.0)
    cams["ortho"] = add_cam("Cam_Ortho_2D", (UNIT_CX, UNIT_CY, 19.0), (UNIT_CX, UNIT_CY, 0.0), ortho=True, ortho_scale=11.5)
    cams["dollhouse"] = add_cam("Cam_Dollhouse_3D", (-4.8, -5.2, 9.2), (UNIT_CX, UNIT_CY, 0.5), lens=34.0)
    cams["closeup_fix"] = add_cam("Cam_Closeup_Kitchen_Bath", (3.6, -1.0, 5.4), (3.2, 2.8, 0.6), lens=30.0)
    cams["Cam_Eye_Living"] = add_cam("Cam_Eye_Living", (4.2, 1.2, 1.38), (0.6, 3.4, 0.70), lens=22.0)
    cams["Cam_Eye_Kitchen"] = add_cam("Cam_Eye_Kitchen", (3.9, 1.0, 1.45), (0.4, 0.9, 0.85), lens=22.0)
    # Top-down (orthographic) view of each sub-room on its own: (name, x0, x1, y0, y1)
    for rname, x0, x1, y0, y1 in [
        ("Common", X_WEST_IN, X_BATH_W, Y_SOUTH_IN, Y_BED_S),
        ("Room_A", X_WEST_IN, X_MID_W, Y_BED_N_START, Y_NORTH_IN),
        ("Room_B", X_MID_E, X_EAST_IN, Y_BED_N_START, Y_NORTH_IN),
        ("Bath_1", X_BATH_W_IN, X_EAST_IN, Y_SOUTH_IN, Y_BED_S),
    ]:
        cx, cy = 0.5 * (x0 + x1), 0.5 * (y0 + y1)
        c = add_cam(f"Cam_Top_{rname}", (cx, cy, 19.0), (cx, cy, 0.0), ortho=True, ortho_scale=1.12 * max(x1 - x0, y1 - y0))
        c["room_aspect"] = (x1 - x0) / (y1 - y0)
        cams[f"Cam_Top_{rname}"] = c
    cams["Cam_Eye_Bedroom_A"] = add_cam("Cam_Eye_Bedroom_A", (2.6, 5.3, 1.35), (1.4, 8.4, 0.72), lens=24.0)
    cams["Cam_Eye_Bath"] = add_cam("Cam_Eye_Bath", (3.55, 2.25, 3.35), (5.90, 2.45, 0.50), lens=22.0)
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

    p_poly_src = os.path.join(ICLOUD_ROOT, "11_25_2026.blueprint.1211.png")
    if os.path.exists(p_poly_src):
        shutil.copy2(p_poly_src, os.path.join(REPO_RENDERS, "polycam-blueprint.png"))

    render_jobs = [
        ("1211", cams["overhead_3d"], 2, 2400, 3200),
        ("Sand_1211_Ortho_2D", cams["ortho"], 2, 1800, 2400),
        ("Sand_1211_TopDown_Before", cams["overhead_3d"], 1, 1800, 2400),
        ("Sand_1211_Dollhouse_3D", cams["dollhouse"], 2, 2200, 1650),
        ("Sand_1211_Closeup_Kitchen_Bath", cams["closeup_fix"], 2, 2200, 1650),
        ("Sand_1211_Eye_Living", cams["Cam_Eye_Living"], 2, 1600, 1200),
        ("Sand_1211_Eye_Kitchen", cams["Cam_Eye_Kitchen"], 2, 1600, 1200),
        ("Sand_1211_Eye_Bedroom_A", cams["Cam_Eye_Bedroom_A"], 2, 1600, 1200),
        ("Sand_1211_Eye_Bath", cams["Cam_Eye_Bath"], 2, 1600, 1200),
    ]
    for rname in ("Common", "Room_A", "Room_B", "Bath_1"):
        c = cams[f"Cam_Top_{rname}"]
        asp = c["room_aspect"]
        rx, ry = (1600, max(400, int(1600 / asp))) if asp >= 1 else (max(400, int(1600 * asp)), 1600)
        render_jobs.append((f"Sand_1211_Top_{rname}", c, 2, rx, ry))
    for base_name, cam, frame, rx, ry in render_jobs:
        render_png(cam, frame, rx, ry, os.path.join(REPO_RENDERS, base_name))

    shutil.copy2(os.path.join(REPO_RENDERS, "1211.png"), os.path.join(REPO_RENDERS, "Sand_1211_UltraRealistic_Overhead_3D.png"))

    scene.camera = cams["overhead_3d"]
    scene.frame_set(2)
    scene.render.resolution_x = 2400
    scene.render.resolution_y = 3200
    scene.render.image_settings.file_format = "PNG"

    for fname, mode in [
        ("Sand_1211_Master.blend", "SOLID"),
        ("Sand_1211_Colored_Textured.blend", "MATERIAL"),
        ("Sand_1211_UltraRealistic_RichColor.blend", "MATERIAL"),
    ]:
        set_viewport_shading_mode(mode)
        out_path = os.path.join(ICLOUD_OUT, fname)
        bpy.ops.wm.save_as_mainfile(filepath=out_path)
        shutil.copy2(out_path, os.path.join(ICLOUD_ROOT, fname))

    glb_icloud = os.path.join(ICLOUD_OUT, "Sand_1211_Clean.glb")
    obj_icloud = os.path.join(ICLOUD_OUT, "Sand_1211_Clean.obj")
    dxf_icloud = os.path.join(ICLOUD_OUT, "Sand_1211_2D_Blueprint.dxf")
    bpy.ops.export_scene.gltf(filepath=glb_icloud, export_format="GLB", export_apply=True)
    bpy.ops.wm.obj_export(filepath=obj_icloud, export_materials=True)
    write_clean_2d_dxf(dxf_icloud)
    shutil.copy2(glb_icloud, os.path.join(REPO_RENDERS, "Sand_1211_Clean.glb"))
    shutil.copy2(dxf_icloud, os.path.join(REPO_RENDERS, "Sand_1211_2D_Blueprint.dxf"))

    print("SAND_1211_ULTRAREALISTIC_COMPLETE")


if __name__ == "__main__":
    main()
