"""Sand 1235 - long single (11/30 walk: new layout; scan, blueprint and DXF 12/1). Polycam 11_30_2026 slice +
texture and photos (tub bath; L kitchen with sink return, dishwasher, stove, fridge; bed under the end window with
an open closet rod beside it). Page metres, y down; the window is at the right end.
  Bath (tub) left-top, entry at the left end, living strip along the bottom, kitchen L in the middle-top,
  sleeping area at the right end. Not 1214 flipped: footprint 7.75 x 3.05 m vs 1214's 4.5 x 7.6 m."""
H = 4.2
FLOORS = [(0.30, 2.35, 8.05, 3.60, "wood"), (2.90, 0.65, 8.05, 2.35, "wood"), (0.30, 0.60, 2.75, 2.20, "bath")]
WALLS = [
    (0.15, 0.45, 2.90, 0.60), (2.75, 0.50, 8.20, 0.65),          # top
    (0.15, 0.45, 0.30, 2.50), (0.15, 3.40, 0.30, 3.75),          # left end, entry door 2.50-3.40
    (8.05, 0.50, 8.20, 1.45), (8.05, 2.55, 8.20, 3.75),          # window end
    (0.15, 3.60, 8.20, 3.75),                                    # bottom
    (2.75, 0.45, 2.90, 2.35),                                    # bath / kitchen
    (0.15, 2.20, 1.20, 2.35), (2.00, 2.20, 2.90, 2.35),          # bath bottom, door 1.20-2.00
    (4.40, 2.80, 5.85, 2.95),                                    # closet alcove front
]
WINDOWS = [(8.05, 1.45, 8.20, 2.55)]
DOORS = [("Front_Entry_1235", 0.22, 2.50, "down", 0.90, 80), ("Bath_1235", 1.20, 2.27, "right", 0.80, 80)]
KITCHEN = [
    {"side": "left", "wall": 2.90, "start": 0.65, "dir": 1, "items": [("counter", 0.55), ("sink", 0.85)]},
    {"side": "up", "wall": 0.65, "start": 3.55, "dir": 1,
     "items": [("dishwasher", 0.60), ("stove", 0.76), ("counter", 0.30), ("fridge", 0.78)]},
]
BATH = {"shower": (0.30, 0.60, 1.05, 2.20), "curb": (1.00, 0.60, 1.05, 2.20),
        "shower_walls": [("Back", (0.30, 0.60, 0.33, 2.20))],
        "toilet": (2.20, 0.71, "down"), "vanity": (2.20, 1.45, 2.75, 2.20, "right")}
CLOSETS = [(5.90, 3.20, 7.60, 3.58), (4.45, 2.97, 5.80, 3.55)]
FURNITURE = [("bed", 7.03, 1.45, "left"),
             ("desk", 1.95, 3.30, "up"), ("chair", 1.95, 2.85, "down"),
             ("sofa", 3.40, 3.18, "up")]
# 12/1 user: the couch was in front of the entry door. Door swing (left end) stays clear; desk next to it, couch
# mid-wall where the scan shows the tenant's couch.
EYE = [("Cam_Eye_Entry", (0.60, 3.00, 1.40), (5.00, 1.00, 0.80), 22.0),
       ("Cam_Eye_Kitchen", (3.90, 2.60, 1.40), (4.60, 0.80, 0.85), 24.0),
       ("Cam_Eye_Bedroom", (5.00, 2.30, 1.40), (7.60, 1.40, 0.60), 22.0),
       ("Cam_Eye_Bath", (1.60, 1.40, 2.60), (1.00, 1.40, 0.40), 22.0)]
ROOMS = [("Living", 0.30, 2.35, 4.40, 3.60), ("Kitchen", 2.90, 0.65, 6.00, 2.35), ("Bedroom", 6.00, 0.65, 8.05, 3.60),
         ("Bath_1", 0.30, 0.60, 2.75, 2.20)]
