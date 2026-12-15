# Calima Online como proyecto open source: revisión y hoja de ruta

Revisión de los tres repos (`calima-online-web`, `calima-online-server`, `calima-online-godot`)
para que cualquiera pueda **instalar su propio servidor** y **hacer mods**. Fecha: 2026-12-15.

## Resumen

| Área | Estado | Esfuerzo |
|---|---|---|
| Instalar un servidor propio | Funciona con `docker-compose.selfhost.yml` (probado) | ✅ hecho |
| Configuración por entorno (URLs, BD, JWT, CORS) | Ya genérica (`env.js`, `.env`) | bajo |
| Licencia y origen de los recursos | **Falta**: sin `LICENSE`; audio sin origen documentado | decisión del titular |
| Marca «Calima Online» | Fija en HTML, logo, landing, textos legales y Godot | medio |
| Primer administrador | No hay forma: hay que editar Mongo a mano | bajo |
| Contenido (objetos, hechizos, NPC, clases, recetas, mapas) | **Copiado a mano en 3 repos** | alto (clave para mods) |
| Sistema de mods | No existe | alto |

## 1. Lo que ya es genérico

- **Cliente web**: las URLs del servidor salen de `window.ENV` (`env.js`), que el
  `docker-entrypoint.sh` genera desde `API_URL` / `WS_URL`. Sin `env.js` usa `localhost:3000`.
- **Servidor**: todo por variables de entorno (`MONGODB_URI`/`MONGO_URL`, `JWT_SECRET`,
  `CORS_ORIGIN`, `RATE_LIMIT_*`, `NPC_RESPAWN_TIME_MS`…), con `.env.example`. No hay secretos
  en el código (solo uno de prueba en `src/tests`).
- **Gráficos**: los sprites se dibujan por código (`js/graphics/sprites/*`), así que no
  arrastran licencias de terceros.
- **Mapas del servidor**: ya son datos JSON (`src/data/maps/*.json`, 49 mapas).
- **Balance**: centralizado en `src/config/balance.js`, `gameConfig.js`, `experienceTable.js`.

## 2. Instalar un servidor propio (hecho)

`docker-compose.selfhost.yml` levanta MongoDB + servidor + web en una máquina:

```bash
git clone <web> calima-online-web && git clone <server> calima-online-server
cd calima-online-web
JWT_SECRET=$(openssl rand -hex 32) docker compose -f docker-compose.selfhost.yml up -d --build
# http://localhost:8080
```

Para un dominio público: `PUBLIC_WEB_URL`, `PUBLIC_API_URL`, `PUBLIC_WS_URL` y un proxy TLS delante.
Probado: la web carga, marca «Servidor online», el registro funciona y Mongo queda conectado.

## 3. Bloqueantes antes de publicar

1. **Licencia** (lo decide el titular). Opciones habituales:
   - Código **AGPL-3.0**: quien monte un servidor modificado tiene que publicar sus cambios
     (lo usual en MMOs libres). **MIT** si se prefiere máxima libertad.
   - Contenido (textos, mapas, audio, imágenes de la landing) con **CC BY-SA 4.0** o reservado.
2. **Origen del audio** (`resources/audio`, 18 ficheros): documentar autor y licencia de cada
   uno o sustituirlos por recursos CC0. Igual con las imágenes de `img/` y `landing/media`
   (varias generadas con IA y capturas).
3. **Datos personales y de producción en el repo**:
   - `env.js` está en `.gitignore` pero **sigue versionado** con las URLs de producción
     (`git rm --cached env.js`; el contenedor ya lo genera, y Vercel necesitaría generarlo en build).
   - `admin/recordings/` contiene grabaciones de producción.
   - `.gitignore` del servidor menciona `ao-cliente/`, `ao-server/`, `ao-recursos/`: revisar que
     nada derivado de Argentum Online (GPL) haya entrado en el código.
   - Textos legales (`legal/*.html`) son del titular actual: pasarlos a plantillas.
   - Revisar el historial de git en busca de secretos antes de abrir los repos
     (p. ej. con `gitleaks`); si aparece alguno, rotarlo o publicar con historial nuevo.
4. **Primer administrador** (✅ hecho): `npm run make-admin -- <usuario> [admin|moderator|player]`
   en el servidor (o `docker compose -f docker-compose.selfhost.yml exec server npm run make-admin -- <usuario>`).

## 4. Marca configurable (✅ hecho)

Hecho: `GAME_NAME`/`LOGO_URL` en `env.js` (web) y en el `.env` del servidor (servido en `/api/content`); web y Godot los aplican. Falta: landing, manual y textos legales.

Hoy «Calima Online» aparece en `index.html`, `landing/`, `manual/`, `legal/`, el logo, los
mensajes del servidor (`server.js`, `PureWebSocketBridge.js`) y en Godot (`GameConfig.gd`…).
Propuesta: un `branding` en `window.ENV` y en el `.env` del servidor
(`GAME_NAME`, `LOGO_URL`, `CONTACT_EMAIL`, `LEGAL_OWNER`) y que HTML y textos lo lean de ahí.

## 5. Contenido como datos: la base de los mods (✅ hecho)

Hecho: `content/base/*.json` en el servidor (exportado con `tools/exportContent.mjs`), `GET /api/content` con ETag; la web lo fusiona sobre su contenido. Falta: que Godot lo use y retirar `genServerEconomyData.mjs`.

**El problema principal.** El contenido vive en módulos JS del cliente web y se copia a mano:

| Contenido | Fuente (web) | Copias |
|---|---|---|
| Objetos | `js/systems/ItemTypes.js` | server `economyData.js`, `itemRarity.js`, `startingKits.js`; Godot `data/game_data.json` |
| Hechizos | `js/systems/SpellTypes.js` | server `SpellRules.js`; Godot `game_data.json` |
| NPC / tiendas | `js/entities/NPCTypes.js` | server `economyData.js` (`SHOPS`), `seedNPCs.js`; Godot |
| Monstruos | `js/entities/EnemyTypes.js` | server `monsterLoot.js`, `onlineSpawns.js`; Godot `EnemyTypes.gd` |
| Clases | `js/systems/Classes.js` | server `config/classes.js`; Godot |
| Recetas / recursos | `Skills.js`, `Carpentry.js`, `ResourceGathering.js` | server `economyData.js` (generado con `tools/genServerEconomyData.mjs`) |
| Mapas | `js/world/*` (generados) | server `src/data/maps/*.json`; Godot `data/maps` |

Hacer un mod hoy obliga a tocar tres repos y regenerar copias. Propuesta:

1. **Repo de contenido** `calima-content` (o carpeta `content/` en el servidor) con JSON
   validados por esquema: `items/`, `spells/`, `npcs/`, `monsters/`, `classes/`, `recipes/`,
   `maps/`, `bonfires/`.
2. **El servidor es la fuente de verdad**: carga el contenido al arrancar y lo sirve en
   `GET /api/content` (con hash de versión para la caché). Web y Godot lo descargan en vez de
   llevarlo compilado. Desaparecen `genServerEconomyData.mjs` y `game_data.json`.
3. Los JS actuales (`ItemTypes.js`…) se quedan como **contenido base** exportado una vez a JSON.

## 6. Sistema de mods (sobre lo anterior) (✅ datos y reglas)

Hecho: mods de datos y de reglas (`onPlayerDeath`, `onKill`, `onEnterMap`, comandos de chat). Ver el README del servidor. Falta: recursos (sprites/audio) y aviso de versión de contenido al conectar.

- **Mods de datos** (lo primero, cubre el 80 %): carpeta `mods/<nombre>/` con `mod.json`
  (`id`, `version`, `requires`) y JSON que **añaden o sobrescriben** entradas del contenido base
  por id. Orden de carga en `MODS=a,b,c`. Validación con esquema al arrancar y error claro.
- **Mods de reglas** (después): ganchos del servidor en los sistemas que ya existen
  (`onPlayerDeath`, `onKill`, `onCraft`, `onEnterMap`, `onChatCommand`…), cargados desde
  `mods/<nombre>/server.js`. Solo en servidor: el cliente nunca ejecuta código de un mod.
- **Recursos**: los mods pueden aportar sprites (PNG con atlas) y audio; el cliente los pide al
  servidor. Requiere que el renderer acepte imágenes además de los sprites dibujados por código.
- **Compatibilidad**: el cliente envía la versión de contenido al conectar; si no coincide, la recarga.

## 7. Documentación y comunidad

- README en inglés en cada repo: qué es, cómo instalar (compose), cómo hacer un mod.
- Hay ~30 `.md` sueltos en la raíz de los repos (`CHAT_*.md`, `SOLUCION_ERRORES_CHAT.md`…),
  muchos obsoletos: moverlos a `docs/` o borrarlos.
- `CONTRIBUTING.md`, código de conducta, plantillas de issues y CI que ejecute los tests.
- ✅ Avisos de Mongoose por índices duplicados al arrancar: eliminados (eran índices declarados dos veces).

## Orden recomendado

1. Licencia + origen del audio + limpiar `env.js`/grabaciones/legal (bloqueantes).
2. `make-admin` y `docker-compose.selfhost.yml` (✅ hecho); README en inglés (pendiente).
3. Marca configurable.
4. Contenido en JSON servido por el servidor (`/api/content`).
5. Mods de datos → mods de reglas → recursos de mods.
