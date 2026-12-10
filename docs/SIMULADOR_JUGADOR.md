# Player simulator (front)

`tools/playerSim.mjs` plays the web client in a headless Chromium **the way a human does**: it taps the
joystick, the ATACAR / ACCIÓN buttons, the quick bars, the chat and the menu (keyboard on desktop), and
checks the result both on screen and in the game state. It complements the balance simulator of the
server (`calima-online-server/src/scripts/simulateBalance.js`), which only does the maths.

```bash
node tools/playerSim.mjs            # iPhone emulation (touch)
node tools/playerSim.mjs --desktop  # desktop (keyboard)
node tools/playerSim.mjs --both --out /tmp/player-sim
node tools/playerSim.mjs --only walk,combat
node tools/playerSim.mjs --url http://localhost:8080/   # use an already served front
```

Needs Playwright (`npm i playwright && npx playwright install chromium`, or `PLAYWRIGHT_PATH`).
It serves this repo itself on a free port. Exit code is 1 if any scenario fails.

## Scenarios (`tools/playerSim/scenarios.mjs`)

| id | What the "player" does |
|---|---|
| `home` | Opens the start screen and checks the main buttons |
| `enter` | Plays in local mode and checks the HUD / touch controls |
| `walk` | Walks in the four directions with the joystick / arrows |
| `chat` | Opens the chat, types and sends a message |
| `menu` | Opens the menu and closes it with ✕ (inventory on desktop) |
| `npc` | Walks next to the nearest NPC and talks to it with ACCIÓN |
| `potion` | Drinks a red potion from the quick bar |
| `combat` | Fast-travels to `training_fields`, chases an enemy, casts a spell on it by tapping it and finishes it with ATACAR |

## Checks on every screenshot (`tools/playerSim/audits.mjs`)

- JS errors, console errors and failed requests (offline server and audio noise are ignored).
- Visible buttons overlapping each other or out of the screen, horizontal scroll.
- NPCs on the same tile, NPC names drawn on top of each other, duplicated NPC names.

## Output

`report.md` / `report.json` and one PNG per step in the `--out` folder, with a de-duplicated
"Problemas detectados" list at the top.

To add a scenario, push an object `{ id, title, run(sim) }` to `SCENARIOS`; `sim` offers `tap`, `hold`,
`action`, `walkTo`, `face`, `tapTile`, `shot`, `state`, `expect` and `note`.
