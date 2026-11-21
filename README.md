# Victory Village Spatial Documentation & StarRez Deduplication Suite

An open-source architectural field-documentation, spatial calculation, and floor-plan deduplication web application designed for documenting **500–600 student housing rooms/beds across Sand, Sail, and Surf at SCAD Victory Village** (`1 W. Victory Dr`, `201 W. Victory Dr`, `301 W. Victory Dr`).

Inspired by the editorial platform directory layout of [RadianceFields.com](https://radiancefields.com/platforms/adobe), this suite combines a structured technical specification index with mobile-friendly field entry forms, automatic spatial math calculators, a live direct-overhead 3D visual standard preview, and an automated StarRez filename deduplicator.

---

## Core Modules (All 3 Ideas Integrated as One Suite)

1. **Interactive Visual Floor Matrix & Building Directory (`Sand`, `Sail`, `Surf`)**
   - Editorial specification table for each building (address, bed dimensions, kitchen/wet-bar specs, vertical stacking rules, and weekend shift hour progress).
   - Floor-by-floor interactive grid (`Floor 1` unique footprint vs. `Floors 2–4/5` vertical stacks).
   - One-tap field status badges: `Not Visited`, `Occupied (B-SHARP / Athlete / Staff — Skip)`, `Measured & Photographed`, `Stack Cloned`, and `3D Rendered & Uploaded`.
   - One-click **Clone to Upper Stack** button that propagates a room's measurements and layout archetype vertically across `20X`, `30X`, `40X`, `50X`.

2. **Mobile-Friendly Field Spec Sheet & Automatic Backend Calculators**
   - Every critical architectural entry point: sub-room `Length (Ft/In)` and `Width (Ft/In)`, ceiling height, wall thickness, **Bedroom Closet Wall Orientation** (`Left`, `Right`, `Back`, `Walk-in`), **Window Variant** (`Single`, `Double-Wide`, `Corner Dual`), **Door Swing**, **Bathroom Fixture Type** (`Shower Stall`, `Bathtub`, `ADA Roll-in`), **Living Room Couch Presence** (flags compact Sand 1BRs without couches), and **Structural Pillar Bump-Outs** (`≥ 6"` rule alert).
   - **Automatic Backend Calculators:**
     - *Imperial Feet+Inches → Decimal Feet & Metric Meters Converter*
     - *Aspect Ratio & Area Calculator* (prevents the "Zillow Bad Floor Plan Problem")
     - *Polycam LiDAR Drift Calibration Factor* (`Tape Measure Wall ÷ Polycam Wall` → exact Blender XYZ scale multiplier)
     - *Blender Orthographic Camera Scale & Shadowless Lighting Calculator*
     - *Homebase Shift & Pay Cap Calculator* (20h Fri+Sat cap & 40h Sun–Sat cap)

3. **StarRez Mass-Upload Deduplicator & Filename Generator**
   - Automatically turns **226 suites (~856 beds / 500–600 rooms)** into **~84 master files** using the exact StarRez naming rules:
     - `X02.png` when all floors (`1–4` or `1–5`) share the exact same layout.
     - `102.png` + `02 (2-4).png` when Floor 1 is a unique ground-floor layout and Floors 2–4 stack identically above it.
   - Exports both `.CSV` upload manifests and `.JSON` project backups.

4. **Measure-Once Master Furniture Catalog & 16-Year-Old Formula Guide**
   - Pre-loaded dimensions (`Inches` + `Blender Meters`) and finish hex codes for Sand (`54"×75"` Full/Double bed, full kitchen, dining table) and Sail/Surf (`36"×80"` Twin XL beds, wardrobes, studio sink cabinets).
   - Zero-jargon explanations of every spatial formula and the Move-In Ready ("Emergency Space") rule (bare blue mattresses, no pillows, no sheets, no laptops, no TVs, no shadows).

---

## Running Locally

```bash
npm install
npm run dev
```
Opens at `http://localhost:3456`.
