# Calima Online – Web client

Browser client for **Calima Online**, a 2D online RPG inspired by the Canary Islands. Plain ES modules
and Canvas, no build step. Play offline in **local mode** or online against the
[game server](https://github.com/enrimr/calima-online-server). There is also a
[Godot client](https://github.com/enrimr/calima-online-godot).
Spanish docs from earlier development: [`docs/README.es.md`](docs/README.es.md).

## Run your own server (one command)

```bash
# next to this repo: git clone https://github.com/enrimr/calima-online-server ../calima-online-server
JWT_SECRET=$(openssl rand -hex 32) GAME_NAME="My Realm" \
  docker compose -f docker-compose.selfhost.yml up -d --build
# web: http://localhost:8080 · API: http://localhost:3000
```

Set `PUBLIC_API_URL`, `PUBLIC_WS_URL` and `PUBLIC_WEB_URL` for a public domain.
See [`docs/OPEN_SOURCE.md`](docs/OPEN_SOURCE.md) for the self-hosting and modding roadmap.

## Develop

```bash
cp env.example.js env.js     # API_URL / WS_URL of your server
python3 -m http.server 8080  # or any static server → http://localhost:8080
```

## Branding

The game name and logo are configurable:

- `env.js`: `GAME_NAME`, `LOGO_URL` (in Docker, the `GAME_NAME` / `LOGO_URL` environment variables).
- Otherwise the client uses the server's branding (`GAME_NAME`, `LOGO_URL` on the server),
  and finally "Calima Online".

Elements marked with `data-brand-name` / `data-brand-logo` are updated automatically
(`js/core/Branding.js`).

## Content and mods

At startup the client downloads `GET /api/content` from the server (cached by version in
`localStorage`) and merges it into its built-in content (`ItemTypes.js`, `SpellTypes.js`,
`EnemyTypes.js`, `NPCTypes.js`, `Classes.js`), so items, spells or monsters added by the server's
**mods** show up without changing the client (`js/core/ContentClient.js`). Without a server, local mode
uses the built-in content.

Mods live on the server – see its README. After changing the built-in content here, export it to the
server with:

```bash
node tools/exportContent.mjs ../calima-online-server
```

## Tests

```bash
for t in tests/*.test.mjs; do node "$t" || echo "FAIL $t"; done
```

Load test (server capacity and static front throughput, run locally, never against production):
`node tools/loadTest.mjs --mode all --serve-front 8080`. See
[`docs/PRUEBA_RENDIMIENTO.md`](docs/PRUEBA_RENDIMIENTO.md) for setup and the latest results.

## License

Not decided yet (see `docs/OPEN_SOURCE.md`).
