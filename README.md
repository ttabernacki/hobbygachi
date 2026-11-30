# Hobbygachi 🥚

A cozy little tamagotchi-style web game where each of Lydia's hobbies is a pixel creature that thrives when she does that hobby.

## How it plays
- **Hatch** a creature for each hobby (presets or a custom hobby), then tap the egg to hatch it.
- **Log sessions** manually: length, how it felt, an optional milestone ("learned a new song!"), and whether you did the creature's **challenge**.
- Sessions give **XP** (creatures grow: Hatchling → Sprout → Teen → Grown-up → Legend), **sparkles ✦** for the shop, and **gold stars** for the logbook.
- Each creature has its own **rhythm** (e.g. guitar ~3×/week). Past it, they start missing you, then nap. They never die.
- **Busy-week mode** pauses everyone's clock.
- **Shop**: hats and room decor. **Logbook**: calendar of stars, trophy shelf, entries.
- **Surprises**: love notes that pop up at moments (first hatch, first milestone, 10 sessions…).

## Customize
Everything editable lives in `js/data.js`:
- `SURPRISES`: write your own notes, triggers and gifts
- `CHALLENGES`, `HOBBIES`, `LINES` (what creatures say), prices, XP tuning

## Run
No build step. Open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
```

Add `?debug` to the URL for time-travel and free-sparkle buttons in the **More** tab.

Data is saved in the browser's localStorage on that device (back up and restore from **More**).
