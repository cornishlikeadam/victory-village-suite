"""Sand 1214 - studio single (12/1 walk). Read off Polycam 11_30_2026: OBJ sliced at 1.5 m over the textured top
view, plus photos (bathroom, kitchen run, window wall, closet rod, door plaque 1-214).
Page metres: x right, y down. Entry at the top, window wall at the bottom.
  Bath (ADA, roll-in shower) top-left 1.57 x 3.07 m, door on its right side.
  Foyer, then one long room 4.45 m wide; single-wall kitchen on the right wall (fridge at the far end).
  Closet rod along the left wall; two windows on the far wall; bed beside the windows on the right."""
H = 8.3
FLOORS = [(1.15, 3.60, 5.60, 7.95, "wood"), (2.87, 0.62, 4.70, 1.38, "wood"), (2.87, 1.38, 5.60, 3.60, "wood"),
          (1.15, 0.38, 2.72, 3.45, "bath")]
WALLS = [
    (1.00, 0.23, 2.87, 0.38),                              # bath top
    (1.00, 0.23, 1.15, 8.10),                              # left exterior
    (2.72, 0.23, 2.87, 1.55), (2.72, 2.45, 2.87, 3.60),    # bath / foyer wall, bath door 1.55-2.45
    (1.00, 3.45, 2.87, 3.60),                              # bath bottom
    (2.72, 0.47, 3.30, 0.62), (4.25, 0.47, 4.85, 0.62),    # entry wall, door 3.30-4.25
    (4.70, 0.47, 4.85, 1.38), (4.70, 1.23, 5.75, 1.38),    # foyer corner jog
    (5.60, 1.23, 5.75, 8.10),                              # right (kitchen) wall
    (1.00, 7.95, 2.55, 8.10), (3.65, 7.95, 3.85, 8.10), (4.95, 7.95, 5.75, 8.10),   # window wall piers
]
WINDOWS = [(2.55, 7.95, 3.65, 8.10), (3.85, 7.95, 4.95, 8.10)]
DOORS = [("Front_Entry_1214", 3.30, 0.55, "right", 0.95, -80), ("Bath_1214", 2.80, 1.55, "down", 0.90, -80)]
KITCHEN = {"side": "right", "wall": 5.60, "start": 1.40, "dir": 1,
           "items": [("counter", 0.55), ("stove", 0.76), ("sink", 0.90), ("counter", 0.45), ("fridge", 0.80)]}
BATH = {"shower": (1.15, 0.38, 2.72, 1.30), "roll_in": True, "curb": (1.15, 1.25, 2.72, 1.30),
        "shower_walls": [("BackN", (1.15, 0.38, 2.72, 0.41)), ("BackW", (1.15, 0.38, 1.18, 1.30))],
        "toilet": (1.45, 3.34, "up"), "vanity": (1.90, 2.90, 2.70, 3.45, "down"),
        "grab_bars": [(1.15, 2.55, 1.19, 3.30), (1.30, 0.41, 2.40, 0.45)]}
CLOSETS = [(1.17, 3.70, 1.55, 5.40), (1.17, 5.55, 1.55, 7.85)]
FURNITURE = [("bed", 4.89, 6.93, "up"),
             ("media", 3.10, 7.70, "up"), ("coffee", 3.10, 6.70, "up"), ("sofa", 3.10, 5.75, "down"),
             ("desk", 2.35, 3.90, "down"), ("chair", 2.35, 4.36, "up")]
# 12/1 user: no table in the walkway from the entry; the entry-to-room path stays open.
EYE = [("Cam_Eye_Entry", (3.80, 0.95, 1.40), (3.80, 6.50, 0.80), 22.0),
       ("Cam_Eye_Kitchen", (3.30, 1.70, 1.40), (5.30, 4.00, 0.85), 24.0),
       ("Cam_Eye_Living", (2.10, 4.70, 1.40), (4.50, 7.60, 0.60), 22.0),
       ("Cam_Eye_Bath", (2.50, 2.00, 2.60), (1.60, 2.10, 0.40), 22.0)]
ROOMS = [("Studio", 1.15, 0.62, 5.60, 7.95), ("Bath_1", 1.15, 0.38, 2.72, 3.45)]
