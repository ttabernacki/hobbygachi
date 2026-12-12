# Hobbygachi 🥚

A cozy little tamagotchi-style web game where each of Lydia's hobbies is a pixel creature that thrives when they do that hobby.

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
- **Gift links**: make a note at `/gift.html`, send Lydia the link, and an envelope appears in their room (once).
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

## Lydia's six hobbies (v3)
Each one has its own species, session types, milestone ideas, Easy / Medium / Stretch challenges, personality lines, things it does while the app is closed, and a journal. All the words are in `js/hobbies.js`, and the art is in `js/species.js`.

| Hobby | Species | Journal |
|---|---|---|
| Beginner Guitar | Strumbun (guitar-pick fox) | chords known + songbook |
| Reading | Bookwyrm (book dragon) | current book + finished shelf with ratings |
| Ceramics | Clayling (lump → pinch pot → mug → celadon vase → kintsugi) | pieces: thrown → trimmed → bisque → glazed → done |
| Watercolor | Blotto (paint drop that gains colors) | techniques checklist + photo gallery |
| Other-hand writing | Inkling (notebook-paper owl) | workbooks with page progress |
| Spanish (intermediate) | Chispa (macaw; tap its bubble for English) | palabra del día, vocab + flashcards, grammar checklist |

## Saving
- Every save goes to localStorage **and** IndexedDB. If one copy is lost, the other restores it on the next launch.
- A daily snapshot is kept for the last 14 days (More → Your data → Daily snapshots).
- The app asks the browser for persistent storage.
- Backups: a backup file, or a copy/paste save code.
- **iPhone:** add the app to the Home Screen. Home Screen apps are exempt from Safari's 7-day storage cleanup. Safari and the Home Screen app keep **separate** saves, so move progress between them with the save code.

## Background life
While the app is closed, each creature has a deterministic activity for every 30-minute block: practicing, napping, visiting friends, or asleep from 11pm to 7am. After 2+ hours away, a "While you were away…" report shows what they did and when their mood dipped, and adds the sparkles they found (max 12).

## iPhone app
See [IOS.md](IOS.md). Run `npm install`, then `npm run ios`, then press ▶︎ in Xcode.
