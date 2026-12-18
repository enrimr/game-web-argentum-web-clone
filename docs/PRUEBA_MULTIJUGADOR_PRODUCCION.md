# Multiplayer test in production (calimaonline.enri.me)

`tools/prodMultiplayer.mjs` opens several real Chromium browsers at the same time against the published game
(the last one emulates an iPhone, the rest are desktop), each with its own new test account (`mp…`), and checks
that they play together correctly.

```bash
node tools/prodMultiplayer.mjs --players 3 --out /tmp/prod-mp
node tools/prodMultiplayer.mjs --local-js   # serve /js/** from this repo: test client changes against the real server
```

## What it checks

1. Server `/health`, account and character creation (REST).
2. Every player logs in from the login screen and enters the world in the same map.
3. Everyone sees everyone else (no duplicates, nobody sees themselves).
4. Each player walks; the others see them on the final tile (time to converge after stopping).
5. Everyone walks at the same time; all views converge and the interpolated sprite reaches the target tile.
6. Chat: a message reaches the others and the sender sees it once.
7. Closing a browser removes that player from the others; reloading another one makes it reappear without duplicates.
8. No JS errors in any browser. Screenshots of every view at each step in `--out`.

## Results (2026-12-18, 3 players: 2 desktop + 1 iPhone, server with 0 other players)

17/17 checks OK in two runs.

| Measure | Result |
|---|---|
| Entering the world (login → map) | 7–9 s per player |
| Others see the final tile after stopping | p50 ≈ 130–190 ms, worst 0.8–1.2 s (always the iPhone/third view) |
| Chat delivery | 0.6–1.2 s |
| Player removed after closing the browser | 0.1–0.25 s |
| Reload and re-enter | seen again by everyone, no duplicates |

## UX findings

- **Fixed:** chat text over a player near the screen edge was cut off (very visible on mobile). It is now kept inside the canvas (`js/ui/textLayout.js`).
- Players that spawn or stand on adjacent tiles have their name/title labels drawn on top of each other.
- A new cleric (and other non-warrior classes) gets "Equipo: Espada y Escudo" and is drawn as a warrior: the client adds its demo items on top of what the server sends (already known, see `SIMULADOR_JUGADOR.md`).
- On iPhone the joystick and action buttons cover other players near the bottom of the screen.
