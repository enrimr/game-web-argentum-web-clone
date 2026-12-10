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
node tools/playerSim.mjs --only online      # online journey with the simulated server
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
| `online` | **Online mode with a simulated server**: logs in, creates a character (mage) in the form, enters the game, walks up to a monster sent by the server, hits it with ATACAR, checks the inventory, casts Magic Arrow on it (retrying if the skill roll fails) and finishes it; screenshot at every step |

## Simulated server (`tools/playerSim/fakeServer.mjs`)

Scenarios with a `fakeServer` option run against a fake server instead of the real one:

- **REST API** (`http://localhost:3000/api`, the default `SERVER_CONFIG.API_URL`) is intercepted with
  `context.route`: `/health`, `/auth/login`, `/characters` (list/create/check-name/select/disconnect)
  and `/maps/manifest` (empty, so the front uses its own maps).
- **Socket.IO**: the CDN script is replaced by a fake `io()` that lives in the page and answers like the
  server: `join_game` → `game_joined`; `attack_npc` (melee/magic, with range check) → `npc_hp_changed`,
  `attack_npc_result`, and on death `npc_died`, `npc_reward`, `stats_update`; `cast_status_spell`, `chat_message`.
- In a scenario, `sim.server.spawnNpc({map,x,y,hp})` puts a monster in the map (`npc_spawned`),
  `sim.server.received('attack_npc')` returns what the client sent and `sim.server.http` the REST calls.
  `sim.warn(msg)` adds a warning to the report without failing the scenario.

Known findings reported as warnings by `online` (not fixed, game code untouched):
the client adds its demo items (bow, sword, 20 red potions...) and extra spells on top of the
inventory and spells sent by the server (`initGame` in `js/core/Game.js`).

## Checks on every screenshot (`tools/playerSim/audits.mjs`)

- JS errors, console errors and failed requests (offline server and audio noise are ignored).
- Visible buttons overlapping each other or out of the screen, horizontal scroll.
- NPCs on the same tile, NPC names drawn on top of each other, duplicated NPC names.

## Output

`report.md` / `report.json` and one PNG per step in the `--out` folder, with a de-duplicated
"Problemas detectados" list at the top.

To add a scenario, push an object `{ id, title, run(sim) }` to `SCENARIOS`; `sim` offers `tap`, `hold`,
`action`, `walkTo`, `face`, `tapTile`, `shot`, `state`, `expect` and `note`.
