# Multiplayer test in production (calimaonline.enri.me)

`tools/prodMultiplayer.mjs` opens several real Chromium browsers at the same time against the published game
(the last one emulates an iPhone, the rest are desktop), each with its own new test account (`mp…`), and checks
that they play together correctly.

```bash
node tools/prodMultiplayer.mjs --players 3 --out /tmp/prod-mp
node tools/prodMultiplayer.mjs --local-js   # serve /js/** from this repo: test client changes against the real server
node tools/prodMultiplayer.mjs --players 10 --explore-depth 3 --fight-secs 45   # how far to explore, how long each fight lasts
```

## What it checks

1. Server `/health`, account and character creation (REST).
2. Every player logs in from the login screen and enters the world in the same map.
3. Everyone sees everyone else (no duplicates, nobody sees themselves).
4. Each player walks; the others see them on the final tile (time to converge after stopping).
5. Everyone walks at the same time; all views converge and the interpolated sprite reaches the target tile.
6. Chat: a message reaches the others and the sender sees it once.
7. Closing a browser removes that player from the others; reloading another one makes it reappear without duplicates.
8. Leaving the city: everyone walks (game pathfinding, like a tap) to the edge of the starting map and crosses
   into the first neighbouring map with PvP; the server must accept the map change (`map_changed`, no
   `movement_rejected`), and in the new map everyone sees each other and nobody sees players from other maps.
9. Monsters: every player taps the nearest server monster until it dies (or `--fight-secs` runs out). Checks that
   every player gets to attack, that at most 25 % of attacks are rejected (rejections caused by races, such as
   "already dead" or "out of range", are normal with several players), that hits deal damage, that monsters are
   killed and give experience, and that the other players in the map see each monster die. Damage taken, deaths
   and level ups are logged. If a monster can't be reached after 8 s, the player picks another one.
10. PvP outside the city: one player attacks another; the server accepts the hit, the defender receives it and a
    third player sees it (`combat_action`). In a safe zone the attack must be rejected.
11. Exploration: every player that is still alive goes to a different map, 2 to `--explore-depth` edges away. The
    route is the shortest one in the map graph of the game. Checks that everyone arrives, that the server rejects
    no map change, and that visibility is correct while players are spread across maps. Then there is a short fight
    in each destination, with a check that a player who takes hits can also hit back.
12. No JS errors in any browser. Screenshots of every view at each step in `--out`. `report.json` includes
    per-player fight stats (`fights`).

## Results (2026-12-18, 3 players: 2 desktop + 1 iPhone, server with 0 other players)

17/17 checks OK in two runs.

| Measure | Result |
|---|---|
| Entering the world (login → map) | 7–9 s per player |
| Others see the final tile after stopping | p50 ≈ 130–190 ms, worst 0.8–1.2 s (always the iPhone/third view) |
| Chat delivery | 0.6–1.2 s |
| Player removed after closing the browser | 0.1–0.25 s |
| Reload and re-enter | seen again by everyone, no duplicates |

## Results (2026-12-20, 10 players: 9 desktop + 1 iPhone, server with 0 other players)

31/31 checks OK. All 10 run in one machine, so the numbers include its load.

| Measure | Result |
|---|---|
| Entering the world (login → map) | 8 s for the first, rising to 12–14 s for the last ones |
| Others see the final tile after stopping | first observer 0.2–0.6 s; p50 1.7 s, p95 2.9 s, max 3.2 s |
| Chat delivery | 1.3–2.7 s |
| Player removed after closing the browser | 0.5–3.3 s |
| Reload and re-enter | seen again by everyone, no duplicates |
| JS errors | none in any of the 10 browsers |

The tool polls the 10 browsers one after another (~0.3 s each), so the delay grows with the observer's position in
the list: the real network delay is close to the first observer's value, the rest is measurement overhead.

UX seen in the screenshots: with 10 players in the plaza the name/title labels pile up into an unreadable block, and on
iPhone the "Primeros pasos" quest card covers the players at the top-left of the screen.

## Results (2026-12-20, 10 players: combat, monsters and exploration)

Two 10-player runs (`--fight-secs 35`) and one 3-player run. The last runs pass 47/49 and 36/36 checks:

- **Map changes:** 28–30 map changes per run with no rejection from the server. Players visited 12 maps:
  newbie_city, training_fields, fields_brook, fields_west, fields_farms, fields_northwest, fields_arenaria,
  fields_heath, fields_vineyard, forest_outskirts_1/2/3. Visibility is correct while players are spread across maps.
- **Monsters:** all players attack (Goblin, Slime, Lobo Salvaje, Araña Gigante, Escorpión Gigante…). Kills give
  `npc_reward`, and the other players in the map see each monster die. With 9 players in training_fields,
  about 10–30 % of attacks are rejected because of races ("NPC ya está muerto", "Objetivo fuera de rango").
  Level-1 characters die against level 6 monsters (Goblin Bandido, Escorpión Gigante) two edges away from the city.
- **PvP** in training_fields: 3 hits accepted (about 60 damage), the defender receives them and a third player sees them.
  When the attacks are too close together, the server rejects some with "Demasiado rápido".
- **Bug found (intermittent, 1 out of 3 runs):** after reloading the page, a player who had never fought came
  back as a **ghost (HP 0/80) in Claro del Ermitaño** instead of alive in newbie_city. That run then failed
  "everyone crosses to training_fields". The check «… vuelve vivo y en el mismo mapa tras recargar» now catches
  this case. Suspect: the stats saved or reported around the disconnect/rejoin (`update_stats` / `join_game` →
  `isGhost: hp === 0`).

## UX findings

- **Fixed:** chat text over a player near the screen edge was cut off (very visible on mobile). It is now kept inside the canvas (`js/ui/textLayout.js`).
- Players that spawn or stand on adjacent tiles have their name/title labels drawn on top of each other.
- A new cleric (and other non-warrior classes) gets "Equipo: Espada y Escudo" and is drawn as a warrior: the client adds its demo items on top of what the server sends (already known, see `SIMULADOR_JUGADOR.md`).
- On iPhone the joystick and action buttons cover other players near the bottom of the screen.
