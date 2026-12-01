"""Sand 1215 - studio single (12/1 walk). Polycam 11_30_2026 slice + texture, photos (L kitchen with sink return,
stove, dishwasher, fridge by the entry; tub bath; three windows; door plaque 1-215). Page metres, y down.
  Open living/sleeping room 4.70 x 4.25 m with the window wall at the top.
  Bath (tub) bottom-left, door on its right; entry hall bottom; L kitchen bottom-right, fridge beside the entry."""
H = 8.6
FLOORS = [(0.55, 0.65, 5.25, 4.90, "wood"), (2.10, 4.90, 4.90, 7.35, "wood"), (2.20, 7.35, 4.30, 8.15, "wood"),
          (0.55, 5.05, 1.95, 7.60, "bath")]
WALLS = [
    (0.40, 0.50, 1.30, 0.65), (2.40, 0.50, 2.60, 0.65), (3.70, 0.50, 3.90, 0.65), (5.00, 0.50, 5.40, 0.65),
    (0.40, 0.50, 0.55, 7.75),                               # left exterior
    (5.25, 0.50, 5.40, 5.00),                               # right exterior (living)
    (3.55, 4.85, 5.40, 5.00),                               # living / kitchen
    (4.90, 4.85, 5.05, 7.50), (4.30, 7.35, 5.05, 7.50),     # kitchen right + jog
    (4.30, 7.35, 4.45, 8.30),                               # fridge alcove wall
    (2.05, 8.15, 2.75, 8.30), (3.70, 8.15, 4.45, 8.30),     # entry wall, door 2.75-3.70
    (0.40, 4.90, 2.10, 5.05),                               # bath top
    (1.95, 4.90, 2.10, 5.30), (1.95, 6.15, 2.10, 7.75),     # bath right, door 5.30-6.15
    (0.40, 7.60, 2.10, 7.75), (2.05, 7.60, 2.20, 8.30),     # bath bottom, hall corner
]
WINDOWS = [(1.30, 0.50, 2.40, 0.65), (2.60, 0.50, 3.70, 0.65), (3.90, 0.50, 5.00, 0.65)]
DOORS = [("Front_Entry_1215", 2.75, 8.22, "right", 0.95, 80), ("Bath_1215", 2.02, 5.30, "down", 0.85, -80)]
KITCHEN = [
    {"side": "right", "wall": 4.90, "start": 5.05, "dir": 1,
     "items": [("counter", 0.60), ("dishwasher", 0.60), ("stove", 0.76), ("counter", 0.34)]},
    {"side": "up", "wall": 5.00, "start": 4.23, "dir": -1, "items": [("sink", 0.90)]},
    {"side": "right", "wall": 4.30, "start": 7.40, "dir": 1, "items": [("fridge", 0.74)]},
]
BATH = {"shower": (0.55, 6.95, 1.95, 7.60), "curb": (0.55, 6.92, 1.95, 6.98),
        "shower_walls": [("Back", (0.55, 7.57, 1.95, 7.60))],
        "toilet": (0.80, 5.16, "down"), "vanity": (0.55, 5.95, 1.10, 6.85, "left")}
CLOSETS = [(0.60, 4.45, 1.90, 4.85)]
FURNITURE = [("bed", 4.23, 1.60, "left"),
             ("media", 1.55, 0.92, "down"), ("coffee", 1.55, 1.95, "up"), ("sofa", 1.55, 2.95, "up"),
             ("desk", 4.93, 3.75, "left"), ("chair", 4.48, 3.75, "right"),
             ("table", 2.75, 3.95, "up"), ("chair", 2.20, 3.95, "right"), ("chair", 3.30, 3.95, "left")]
EYE = [("Cam_Eye_Entry", (3.20, 7.90, 1.40), (2.80, 2.00, 0.80), 22.0),
       ("Cam_Eye_Kitchen", (2.90, 6.60, 1.40), (4.70, 5.50, 0.85), 24.0),
       ("Cam_Eye_Living", (0.95, 4.30, 1.40), (4.50, 1.00, 0.60), 22.0),
       ("Cam_Eye_Bath", (1.60, 6.40, 2.60), (0.90, 6.40, 0.40), 22.0)]
ROOMS = [("Living", 0.55, 0.65, 5.25, 4.90), ("Kitchen_Entry", 2.10, 4.90, 4.90, 8.15), ("Bath_1", 0.55, 5.05, 1.95, 7.60)]
