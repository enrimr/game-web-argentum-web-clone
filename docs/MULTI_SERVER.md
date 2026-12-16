# Multiple servers & unofficial servers

The web client can talk to more than one game server. The player picks one on the login
screen (select + "＋" button). Each server is an independent world: its own database,
accounts and characters.

## How it works

- `js/core/ServerList.js` builds the server list and resolves `SERVER_CONFIG` (API + socket URL)
  once per page load. Everything else (ApiClient, SocketClient, branding, content, map sync)
  keeps reading `SERVER_CONFIG`, so nothing else changed.
- **Official servers**: `window.ENV.SERVERS` (env.js). In Docker/Railway set the `SERVERS`
  env var of the client service to JSON:

  ```
  SERVERS=[{"id":"eu","name":"Europa","region":"EU","url":"https://eu.calima.example"},
           {"id":"us","name":"América","region":"US","url":"https://us.calima.example"}]
  ```

  `url` is the server base: API = `url + /api`, socket = `url`. Without `SERVERS` the client
  keeps using `API_URL` / `WS_URL` as a single "Official" server (old behaviour).
- **Unofficial servers**: the player adds a URL with "＋". The client checks `<url>/health`
  first, then stores it in `localStorage` (`calima_custom_servers`) and labels it "unofficial".
  Shareable link: `https://<client>/?server=https://my-server.example` (or `?server=<official id>`).
- Switching server clears the session (`authToken`, `user_data`: the JWT belongs to the
  previous server) and reloads the page.

## Running your own server with the official client

1. Deploy `calima-online-server` with its own `MONGODB_URI` and `JWT_SECRET`.
2. Set `SERVER_NAME` (and optionally `SERVER_REGION`) — shown in the picker via `/health`.
3. Allow the official client's origin in `CORS_ORIGIN`, or `CORS_ORIGIN=*` for a public server.
4. Serve it over HTTPS (the official client is HTTPS; browsers block mixed content).

## Scaling the official network

- Horizontal: several independent servers (shards/regions), each listed in `SERVERS`.
  This is what the picker enables; no shared state needed.
- A single world on several instances would need a Socket.io adapter (Redis) and moving
  in-memory world state out of the process — not done here.
- `/health` also returns `protocolVersion`; bump it on the server when a change breaks older
  clients, so a future client can warn about incompatible servers.
- Not done yet: the Godot client still uses a single server URL.
