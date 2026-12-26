# Prueba de rendimiento (servidor y front)

`tools/loadTest.mjs` mide cuánto aguantan el servidor (`calima-online-server`) y el front. Va subiendo
la carga por escalones y para en el primero que no cumple los límites. La **capacidad** es el último
escalón que aguantó. Los criterios están en `tools/loadTest/metrics.mjs` y se prueban en
`tests/loadTestMetrics.test.mjs`.

## Qué mide

**Servidor** (`--mode server`)
- Crea cuentas y personajes reales por la API. Conecta N jugadores por Socket.IO (`join_game`) y los
  pone a caminar (`player_move` cada `--move-ms`, 450 ms por defecto, como una persona).
- Todos están en el mismo mapa. Es el peor caso: cada paso se reenvía a todos los demás, así que el
  tráfico crece con N².
- Mide, en cada escalón:
  - el tiempo de entrada al juego;
  - la latencia de reparto de un paso (desde que se emite hasta que llega `player_moved` a otro
    cliente: p50, p95 y p99);
  - el % de pasos que llegan;
  - la latencia de `/health`;
  - las desconexiones;
  - con `--pid`, la CPU y la RAM del proceso del servidor;
  - el retraso del propio generador (si pasa de 100 ms avisa de que los números están inflados).
- Con `--browser`, un Chromium headless entra en el juego con su propia cuenta y mide los FPS, el peor
  fotograma y la memoria JS con todos esos jugadores en su mapa.

**Front** (`--mode front`): peticiones concurrentes a `index.html` y a lo que carga, contra el
servidor estático (la imagen nginx de producción). Mide peticiones/s, MB/s, latencia y errores.

**Límites por defecto** (un escalón falla si no cumple alguno):

| | Límite |
|---|---|
| Movimiento | p95 ≤ 250 ms (`--max-move-p95`) |
| `/health` | p95 ≤ 1000 ms |
| Pasos que llegan | ≥ 90 % |
| Entradas al juego que fallan | ≤ 2 % |
| Desconexiones | 0 |
| Front | p95 ≤ 1000 ms y ≤ 1 % de errores |

## Cómo lanzarla (en local, nunca contra producción)

La prueba crea cuentas reales, y la carga afectaría a los jugadores de verdad.

```bash
# 1. MongoDB y servidor, con los límites de peticiones subidos (si no, el registro masivo los agota)
docker run -d --name mongo mongo:7
cd ../calima-online-server
MONGODB_URI=mongodb://<ip-de-mongo>:27017/calima JWT_SECRET=<secreto> CORS_ORIGIN=http://localhost:8080 \
  RATE_LIMIT_MAX_REQUESTS=100000 AUTH_RATE_LIMIT_MAX=100000 NODE_ENV=production node src/server.js &

# 2. Front tal como se publica (imagen nginx)
docker build -t calima-web . && docker run -d --name web calima-web

# 3. Prueba (necesita socket.io-client y, con --browser, playwright: SIM_DEPS=/ruta/node_modules si no están aquí)
node tools/loadTest.mjs --mode server --serve-front 8080 --pid <pid del servidor> --steps 25,50,100,200,400
node tools/loadTest.mjs --mode front --front http://<ip-del-contenedor-web> --front-steps 10,50,100,200,500,1000
node tools/loadTest.mjs --mode server --browser --keep-going --serve-front 8080 --steps 10,50,100,150
```

El informe completo, en JSON, se guarda en `--out` (por defecto `/tmp/load-report.json`).

## Resultados (17/12/2026, sandbox de 2 núcleos)

MongoDB, el servidor, el front y el generador de carga estaban en la misma máquina de 2 núcleos, así
que los números son una **cota inferior**. Para tener cifras de producción, repite la prueba con el
generador en otra máquina.

### Servidor, todos en el mismo mapa

| Jugadores | Movimiento p50 / p95 / p99 | Pasos que llegan | `/health` p95 | Entrada p95 | CPU del servidor | Resultado |
|---|---|---|---|---|---|---|
| 25 | 3 / 130 / 317 ms | 96 % | 98 ms | 288 ms | 47 % | ✓ |
| 50 | 4 / 202 / 320 ms | 100 % | 266 ms | 951 ms | 44 % | ✓ |
| 100 | 18 / 265 / 497 ms | 100 % (22 000 mensajes/s) | 338 ms | 595 ms | 65 % | ✓ por poco (p95 justo en el límite) |
| 200 | 1055 / 2239 / 2519 ms | 79 % (82 000 mensajes/s) | 4498 ms | 7302 ms | 91 % | ✗ saturado |

- **Capacidad: unos 100 jugadores a la vez en el mismo mapa.** Entre 100 y 200 el proceso llega a una
  CPU entera (Node usa un solo hilo) y todo se retrasa a la vez: los movimientos, las entradas al
  juego y la API.
- El generador no era el cuello de botella: su retraso p99 fue de 21 a 41 ms.
- La RAM se mantiene estable (~330 MB).
- El coste sale del reparto a todo el mapa (N jugadores × N−1 destinatarios) y de que cada paso se
  guarda en MongoDB. Si los jugadores se reparten entre varios mapas, caben bastantes más.
- Para subir el límite, por orden de impacto:
  1. repartir los movimientos solo a los jugadores cercanos (área de interés), no a todo el mapa;
  2. agrupar las escrituras de posición en MongoDB (guardar cada pocos segundos, no en cada paso);
  3. enviar los movimientos por lotes en cada tick;
  4. varias instancias con el adaptador de Redis de Socket.IO.

### Front estático (nginx, imagen de producción)

| Concurrentes | Peticiones/s | MB/s | p50 / p95 / p99 | Errores | Resultado |
|---|---|---|---|---|---|
| 10 | 767 | 12,4 | 9 / 37 / 61 ms | 0 | ✓ |
| 50 | 1064 | 17,3 | 39 / 112 / 172 ms | 0 | ✓ |
| 100 | 962 | 15,6 | 90 / 232 / 333 ms | 0 | ✓ |
| 200 | 897 | 14,5 | 203 / 463 / 569 ms | 0 | ✓ |
| 500 | 888 | 14,4 | 532 / 1074 / 1396 ms | 0 | ✗ p95 > 1 s |

- **Capacidad: unas 200 peticiones simultáneas, ~1000 peticiones/s, sin ningún error.** A partir de
  ahí el caudal se queda plano y solo crece la espera.
- Con 2 núcleos compartidos, el techo lo pone sobre todo el generador (`fetch` de Node). nginx con
  más CPU y con CDN o caché delante aguanta más.
- Un jugador que entra hace unas 13 peticiones de `index.html` más los módulos JS. Por eso
  ~1000 peticiones/s equivalen a varias decenas de jugadores cargando el juego en el mismo segundo.

### Cliente (navegador) con muchos jugadores en el mapa

Medido con `--browser --keep-going`: un Chromium headless de 1280×720, sin GPU, en la misma máquina
que todo lo demás.

| Jugadores en el mapa | FPS | Peor fotograma | Memoria JS |
|---|---|---|---|
| 10 | 41 | 250 ms | 16 MB |
| 50 | 20 | 367 ms | 16 MB |
| 100 | 15 | 750 ms | 16 MB |

- Los FPS caen a medida que hay más jugadores en el mapa. **Con unos 50 en pantalla baja de 30 FPS.**
- La memoria no crece, así que no hay fugas: el coste está en pintar y en procesar los
  `player_moved`, que con 50 jugadores son ~110 mensajes/s por cliente.
- Las cifras absolutas son pesimistas, porque el navegador no tiene GPU y comparte 2 núcleos con el
  servidor y MongoDB. En un equipo normal los FPS serán más altos, pero la tendencia se mantiene.
- Las latencias del servidor de esa misma pasada no valen: el navegador le quitaba CPU. Las buenas
  son las de la tabla del servidor de arriba.
- Mejoras posibles en el cliente:
  1. no pintar ni animar a los jugadores fuera de la vista;
  2. aplicar las posiciones recibidas una vez por fotograma en lugar de una vez por mensaje.

  Además, el área de interés del servidor reduciría los mensajes que recibe cada cliente.

### Pendiente de investigar

Incluso con 5 o 10 jugadores, el p95 del movimiento sale de 200 a 400 ms, aunque la mediana es de
pocos milisegundos. Eso apunta a algo periódico del servidor que bloquea el bucle de eventos durante
unos cientos de milisegundos (el ticker de NPCs, los guardados automáticos…). Conviene perfilarlo
(`node --cpu-prof src/server.js` durante una prueba): los jugadores lo notan como tirones aunque haya
poca gente.

### Cambios aplicados tras la prueba (pendiente de volver a medir)

| Propuesta | Estado |
|---|---|
| Medir los tirones | Hecho: el servidor vigila el bucle de eventos. Si se bloquea 150 ms o más, lo apunta en el log cada minuto, y `/health` devuelve `loopLag` (`p50`, `p99` y `max` en ms) |
| Tirones periódicos | Corregido en el código, sin medir todavía. Cada 5 s se guardaban todos los NPC con un `save()` por NPC a la vez; ahora se guardan en tandas de 25. Además, cada NPC empieza con un desfase aleatorio de hasta 400 ms, para que no se muevan todos en el mismo tick |
| Enviar cada paso solo a los cercanos | Hecho: los jugadores a 18 casillas o menos reciben cada paso. El resto del mapa recibe la posición cada 2 s, y siempre la última (`socket.moveRadius` y `socket.farMoveIntervalMs` en `gameConfig.js`) |
| Guardar la posición cada pocos segundos | Ya estaba hecho: se guarda en una sola operación cada 30 s, al desconectar y al cambiar de mapa |
| Enviar los movimientos agrupados | No hecho. Con el envío por cercanía cada cliente recibe pocos pasos, y agruparlos añadiría retraso. Conviene medir antes de hacerlo |
| Varias instancias con Redis | No hecho. Los jugadores, los NPC y las partidas viven en la memoria de un solo proceso, así que habría que rehacerlo bastante. Solo merece la pena si un solo proceso no basta tras los cambios anteriores |
| Cliente: no pintar lo que está fuera de la vista | Ya estaba hecho (`isInViewport`) |
| Cliente: actualizar las posiciones una vez por fotograma | Ya estaba hecho: `player_moved` solo cambia el destino, y el bucle de pintado mueve al jugador. Se ha quitado un `console.log` que se ejecutaba con cada movimiento recibido |

## Perfil del cliente jugando en producción (`tools/prodPerf.mjs`)

Crea cuentas de prueba (`pf…`), entra con un jugador que mide y dos acompañantes y recorre estos escenarios:
ciudad parado, ciudad caminando, junto a un borde (con los acompañantes al otro lado), cruzando el borde y en combate.
En cada uno mide los FPS (media y mínimo por segundo), el tiempo entre fotogramas (p50/p95/p99/máx), los fotogramas
largos, el JS por fotograma, las draw calls por fotograma (canvas del juego y auxiliares), la CPU, el heap JS,
los mensajes del socket y el RTT de `/health`.

```bash
node tools/prodPerf.mjs                       # cliente publicado
node tools/prodPerf.mjs --local-js            # mismo servidor, /js/** de este repo (antes/después)
node tools/prodPerf.mjs --profile             # + funciones con más tiempo propio por escenario
node tools/prodPerf.mjs --cpu-throttle 4      # aproxima un móvil
```

### Caché del suelo del mapa (diciembre 2026)

`renderMap` pintaba cada fotograma las ~260 casillas visibles: para cada una elegía el sprite (máscaras de
vecinos, variantes, montañas, fachadas) y la transición, con 2 `drawImage` por casilla. Ahora
(`js/graphics/renderers/GroundCache.js`):

- El suelo del mapa actual se pinta en un lienzo del tamaño del mapa, por trozos de 5×5 casillas y solo
  cuando se ven. Cada fotograma se copia la parte visible con un único `drawImage`.
- El agua sigue animada: sus casillas se dejan sin pintar en la caché y se pintan cada fotograma, con el
  sprite y la transición ya resueltos.
- La caché se invalida si cambia el mapa, el contenido de las capas (base, puertas, tejados, ventanas), los
  sprites o la visibilidad de edificios. Comparar las capas cuesta microsegundos.
- Dentro de un edificio (el exterior se atenúa por casilla) se pinta casilla a casilla como antes.
- El suelo de los mapas contiguos se cachea por casilla en un lienzo por mapa. Primero se pintan las
  casillas que faltan y luego se copian: alternar las dos cosas obliga a Chromium a copiar el lienzo entero.
- `window.__noGroundCache = true` desactiva la caché. `prodPerf --bench` compara los píxeles de `renderMap`
  con y sin caché en el sitio y en los cuatro bordes: 0 píxeles distintos.

Medido con `node tools/prodPerf.mjs --local-js --cpu-throttle 4` contra producción:

| Banco de render (150 fotogramas, mismo sitio) | Antes `renderMap` / total | Después `renderMap` / total |
|---|---|---|
| Navidad, día | 7,2 / 15,9 ms | < 0,2 / 5,5 ms |
| Sin temporada, día | 6,8 / 12,6 ms | < 0,2 / 2,5 ms |
| Navidad, noche | 6,6 / 21,7 ms | < 0,2 / 17,0 ms |
| Sin temporada, noche | 6,9 / 17,5 ms | < 0,2 / 10,4 ms |

Jugando, la media de `renderMap` por fotograma pasa de 5–14 ms a 0,7–5,7 ms. Ahora el coste solo aparece
al pintar trozos nuevos. Los FPS jugando varían mucho entre pasadas, sobre todo por el día y la noche del
juego, que siguen el reloj real.

### Luz de noche (`NightLight.js`)

De noche la escena se multiplica por una capa de luz (ambiente azul más una mancha por cada luz) calculada a
media resolución. Con `--bench`, `prodPerf` fuerza el rasterizado tras cada capa, porque Chromium difiere el
pintado y el tiempo de JS no lo refleja. Así se ve que la luz de noche se reparte en dos partes parecidas:

- `night:capa`: pintar las manchas. Las farolas y antorchas del mapa son las caras: tienen radios de unas
  3,5 casillas y cubren la capa unas 4 veces.
- `night:mul`: estirar la capa a pantalla completa con suavizado y multiplicarla (unos 5 ms). No hay forma
  más barata que dé los mismos píxeles. Estirar solo donde hay luz no sirve, porque las luces cubren ~90 %
  de la pantalla.

Cambio: las fuentes fijas del mapa (`WorldLightRenderer`) se registran como un grupo (`addStaticLights`).
Se suman una vez por mapa en un lienzo y cada fotograma se pinta ese lienzo con el parpadeo como
`globalAlpha`. Una sola llamada sustituye a una por farola. Es equivalente porque `lighter` es una suma que
satura y sus intensidades son menores que 1. La diferencia con la forma anterior es de 1 nivel como máximo
en ~9 % de los píxeles (redondeo). El haz de los faros, las bombillas que parpadean, las ventanas y las
luces que se mueven siguen yendo una a una.

Descartado tras medirlo: hornear la intensidad en el sprite, sprites como `ImageBitmap` y estirar por
zonas. No mejoraban o cambiaban píxeles.

Banco (`--bench 150 --cpu-throttle 4`, mismo sitio, con rasterizado forzado), en ms por fotograma:

| | Luz de noche antes (capa) | Después (capa) | Render total antes / después |
|---|---|---|---|
| Sin temporada, noche | 12,3 (5,9) | 6,4 (1,9) | 28,7 / 17,8 |
| Navidad, noche | 13,2 (7,7) | 9,7 (4,5) | 39,0 / 33,1 |


#### Ventanas y bombillas de Navidad

Antes, cada ventana y cada bombilla era una luz suelta y se pintaba con un `drawImage` propio en cada
fotograma. Un micro-banco en Chromium headless con la CPU 4 veces más lenta daba unos 0,04 ms por bombilla
y 0,1 ms por ventana. Pintar un lienzo a pantalla completa cuesta unos 2 ms, así que un lienzo grande
aparte no sirve.

- **Ventanas**: son fijas por mapa. Van en un grupo fijo (`addStaticLights`) y `NightLight` junta los grupos
  que tienen el mismo origen en un solo lienzo con las farolas. Así no añaden ningún dibujo por fotograma.
  Si hay alguna ventana oculta (el jugador está dentro de un edificio), se pintan una a una como antes.
- **Bombillas** (árboles con luces, tramos seguidos de alero y abetos de plaza): cada grupo se registra
  con `addLightCluster(key, x, y, periodo, build, m)`. Sus posiciones no cambian y el parpadeo se repite cada
  periodo. Cada grupo se pinta una vez por fase, con 24 fases por periodo, en un atlas cacheado que se
  rellena la primera vez que se necesita cada fase. Cada fotograma se mezclan las dos fases más cercanas:
  2 dibujos por grupo en vez de uno por luz (unas 10 por árbol). El error de interpolar un seno con 24
  fases es menor de 1 nivel de color. Las luces del cono de plaza no parpadean y usan una sola fase.

Banco (`--bench 150 --cpu-throttle 4`, mismo sitio, rasterizado forzado, misma máquina y sesión), en ms
por fotograma. Esta máquina iba más cargada que en la medida anterior: compara cada fila consigo misma.

| | Luces sueltas antes → después | `night:capa` antes → después | Luz de noche total antes → después |
|---|---|---|---|
| Navidad, noche | 92 → 5 | 9,67 → 5,76 | 18,3 → 15,0 |
| Sin temporada, noche | 15 → 5 | 6,46 → 2,34 | 16,3 → 9,8 |

`night:mul` (estirar y multiplicar) no cambia; su valor varía entre 7 y 10 ms por el ruido de la máquina.
Comparado con pintar las mismas luces una a una en el mismo fotograma (`__nlLegacy`), con Navidad hay 36.012
píxeles que difieren en 1 nivel, 260 en 2 y 1 en 3, sobre 266.240. Sin temporada difieren 27.471 píxeles,
en 1 nivel como máximo.

Jugando (`--season christmas --time night --walk-only --cpu-throttle 4`, dos pasadas alternas antes y
después), parado da 5,4 y 10,9 FPS antes y 3,2 y 14,9 después; caminando, 5,2 y 7,8 antes y 4,5 y 8,0
después. El mismo código da resultados entre 3 y 15 FPS, así que el ruido no deja sacar conclusiones. Lo
que sí baja de forma estable son los dibujos auxiliares por fotograma con el jugador parado: de 86–94 a 17–18.
