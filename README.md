# Hobbygachi 🥚

A cozy little tamagotchi-style web game where each of Lydia's hobbies is a pixel creature that thrives when she does that hobby.

Live: https://ttabernacki.github.io/hobbygachi/ · Gift maker: https://ttabernacki.github.io/hobbygachi/gift.html

## How it plays
- **Hatch** a creature for each hobby (presets or a custom hobby), then tap the egg to hatch it.
- **Log sessions** manually: length, how it felt, an optional milestone, an optional **photo memory**, and whether you did the creature's **challenge**.
- Sessions give **XP** (Hatchling → Sprout → Teen → Grown-up → Legend; Grown-ups get **hobby gear** like a guitar, glasses, or a tutu), **sparkles ✦** for the shop, and **gold stars** for the logbook.
- Each creature has its own **rhythm**. Past it, they start missing you, then nap. They never die.
- **Petting and daily treats** are affection-only (no effect on mood). Each creature has a secret favorite treat.
- **Friendships**: two creatures both done in the same week, for 2+ weeks, become best friends and chat in the room.
- **Seasons and holidays**: snow, falling leaves, blossoms, a December tree, a Halloween pumpkin, and a birthday party.
- **Monthly recap** card on the 1st (or any month from the Logbook), which can be saved or shared.
- **Busy-week mode** pauses everyone's clock.
- **Surprises and letters**: love notes at milestones and on special dates, all kept in a Letters box.
- **Gift links**: make a note at `/gift.html`, send her the link, and an envelope appears in her room (once).
- Installable to the home screen, works offline, with optional chiptune sounds.

## Customize
Everything editable lives in `js/data.js`:
- `BIRTHDAY`, `ANNIVERSARY`: set these as `'MM-DD'`
- `SURPRISES`, `DATE_SURPRISES`, `RECAP_SIGNOFFS`: your notes
- `CHALLENGES`, `HOBBIES`, `LINES` (what creatures say), `TREATS`, prices, XP tuning

## Run locally
No build step. Serve the folder:

```bash
python3 -m http.server 8000
```

Add `?debug` to the URL for time-travel and free-sparkle buttons in the **More** tab.

Data is saved in that phone's browser (photos in IndexedDB). Back it up from **More → Save backup**.
