# Victory Village design rules

Applies to the Victory Village dashboard and Room Check.

## Purpose
The dashboard holds room records and finished views. Room Check helps a person walk rooms, add files, check a proposed layout, and send one current batch.

## Look
- Black and warm charcoal: page and strong text.
- Orange: primary action and active choice.
- Warm white: Room Check reading surface.
- Green: saved or matched. Red: error or different. Do not use either for decoration.
- Body text: 14–16 px. Page titles: 24–28 px. Section titles: 18–20 px. Small labels: 12–13 px. Avoid large banners.
- Space: 4, 8, 12, 16, 24 px. Card padding: 12–16 px. Corner radius: 6–8 px.
- One clear main action per work area. Keep past batches closed; show the current send and its state.
- Controls may look compact, but touch targets must be at least 44 px high on phones.

## Use
- Keep the chosen room and the current batch easy to find.
- Put an error next to the field or action that caused it. State when a save reached the cloud and when it stayed on the device.
- Show loading, empty, success, failure, and disabled states in plain words.
- Keep focus visible. Give every field a name. Return focus when a dialog closes.
- At 320 px and wider, do not let content scroll sideways. Wrap or scroll tabs inside their own row.
- Honor reduced motion. Use short transitions only to show a state change.
- Keep existing room facts, files, and user text. Remove no feature without review.

## Shared behavior
- A room without a measured model shows a type sketch and says so. It is not a finished 3D view.
- JSON import replaces room records only when the file matches the current room list. A bad file changes nothing and says why. Export a copy before replacing.
- A cloud save and a device-only save use different words. A failed cloud save stays visible until a later save works.
- On the Room Check Mac app, Orgo includes the private GitHub handoff. The hosted site can send Orgo on its own.
- The sending panel lists only a batch that is still going out, waiting, or needs a retry. Finished batches are not listed there. Saved files stay at the bottom.

## Dashboard changes, 12/1 (from the dashboard audit)
- Status colors are fixed: green = 3D done, orange = measured, warm gray (#cfc9be) = copy of a room with the same layout, red = occupied, dark gray = to do. Blue is gone from page controls (it was on "Stack Clone" chips, piece counts and the copy button on the Rooms page). Room drawings keep their own colors.
- The page opens with one line saying what the site does and one card per building with a progress bar in the status colors. Before, the first thing on screen was a long room dropdown with no focal point (Rooms page, desktop).
- Status names are words a new student would use: To do, Occupied, Measured, Copy, 3D done.
- Every focusable control shows an orange outline. On phones, every control is at least 44 px tall (43 were smaller on the Rooms page).
- Page title, description and favicon are set.

## The Pad is home (12/12)
- The app opens on the Pad: a map of panels for a community director or property manager. Every other page is reached from a Pad panel and has a "Back to the Pad" button at the top.
- The address bar holds the page (#rooms, #tasks, #floors, #measurements, #starrez, #furniture). No hash means the Pad. Browser Back returns to the Pad.
- The Pad keeps its pan and zoom for the visit. Panel positions are kept on the device.
- The first row is what needs attention, then the three buildings. The second row is the selected unit and the pages that work on it.
- Attention numbers come only from fields the app updates (room status). Do not show counts from fields nothing can change.
- Write for a property manager: units, beds, visits, floor plans. Keep builder words (Blender, Polycam, render) inside the tool pages.
