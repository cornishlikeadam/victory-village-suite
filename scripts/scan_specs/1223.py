"""Sand 1223 - open single (12/1 walk: no middle wall; bed and couch on opposite sides; kitchen and desk side as
built). Polycam 11_30_2026 slice + texture and photos (galley kitchen on the left wall with fridge/stove, sink
peninsula with bar seating, desk on the right wall, tub bath, entry foyer, plaque 1-223). Page metres, y down."""
H = 8.5
FLOORS = [(0.57, 0.45, 5.35, 5.90, "wood"), (3.75, 5.90, 5.35, 6.85, "wood"), (0.55, 6.05, 3.45, 8.10, "bath")]
WALLS = [
    (0.40, 0.30, 1.95, 0.45), (3.05, 0.30, 3.25, 0.45), (4.35, 0.30, 5.50, 0.45),   # window wall piers
    (0.40, 0.30, 0.57, 8.25),                                                        # left exterior
    (5.35, 0.30, 5.50, 7.00),                                                        # right exterior
    (0.40, 5.90, 2.45, 6.05), (3.25, 5.90, 3.60, 6.05),                              # bath top, door 2.45-3.25
    (3.45, 5.90, 3.60, 8.25), (0.40, 8.10, 3.60, 8.25),                              # bath right, bottom
    (3.60, 5.90, 3.75, 7.00),                                                        # foyer left
    (3.60, 6.85, 4.05, 7.00), (4.98, 6.85, 5.50, 7.00),                              # entry wall, door 4.05-4.98
]
WINDOWS = [(1.95, 0.30, 3.05, 0.45), (3.25, 0.30, 4.35, 0.45)]
DOORS = [("Front_Entry_1223", 4.05, 6.92, "right", 0.93, 80), ("Bath_1223", 2.45, 5.97, "right", 0.80, -80)]
KITCHEN = [
    {"side": "left", "wall": 0.57, "start": 2.65, "dir": 1, "items": [("fridge", 0.78), ("stove", 0.76), ("counter", 0.40)]},
    {"side": "down", "wall": 4.25, "start": 1.25, "dir": 1, "items": [("counter", 0.25), ("sink", 0.85), ("dishwasher", 0.40)]},
]
BATH = {"shower": (0.58, 6.10, 1.20, 7.65), "curb": (1.14, 6.10, 1.20, 7.65),
        "shower_walls": [("Back", (0.58, 6.10, 0.61, 7.65))],
        "toilet": (3.10, 7.99, "up"), "vanity": (1.35, 7.55, 2.35, 8.10, "down")}
CLOSETS = [(0.59, 2.05, 1.00, 2.60)]
FURNITURE = [("bed", 1.59, 1.25, "right"),
             ("sofa", 4.93, 1.75, "left"), ("coffee", 3.95, 1.75, "left"),
             ("desk", 5.00, 3.70, "left"), ("chair", 4.55, 3.70, "right"),
             ("chair", 1.70, 4.55, "up"), ("chair", 2.35, 4.55, "up")]
EYE = [("Cam_Eye_Entry", (4.50, 6.50, 1.40), (2.50, 1.00, 0.80), 22.0),
       ("Cam_Eye_Kitchen", (2.60, 5.20, 1.40), (0.80, 3.20, 0.85), 24.0),
       ("Cam_Eye_Living", (2.60, 4.80, 1.40), (4.60, 1.00, 0.60), 22.0),
       ("Cam_Eye_Bedroom", (4.00, 3.00, 1.40), (1.20, 1.00, 0.60), 22.0),
       ("Cam_Eye_Bath", (2.00, 6.70, 2.60), (1.50, 7.30, 0.40), 22.0)]
ROOMS = [("Studio", 0.57, 0.45, 5.35, 5.90), ("Entry", 3.75, 5.90, 5.35, 6.85), ("Bath_1", 0.55, 6.05, 3.45, 8.10)]
