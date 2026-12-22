# 📖 Manual de Usuario - Calima Online

El manual completo y actualizado del juego es el **manual web**: [`/manual/`](../manual/index.html)
(enlazado desde la landing). Sus catálogos de clases, objetos, monstruos, animales, hechizos, NPCs y
mapas se generan con los datos del propio juego y del servidor, así que siempre coinciden con lo que
ves al jugar.

Este archivo solo resume lo esencial. Si hay alguna diferencia, vale lo que dice el manual web.

## 🕹️ Controles

| Tecla | Acción |
|---|---|
| Flechas / WASD | Moverse |
| Shift + dirección | Girarse sin moverse |
| Espacio | Interactuar con lo que tienes delante (atacar, hablar, recoger, portal) |
| E | Abrir o cerrar puertas |
| X | Disparar |
| H | Ocultarse |
| T | Cambiar de forma (trampantojo) |
| M | Meditar y abrir o cerrar el panel de hechizos |
| 1-9 | Elegir hechizo (con el panel abierto) |
| Enter / Esc | Abrir y enviar el chat / cerrar ventanas |
| Clic | Caminar, interactuar, pescar o elegir el objetivo del hechizo |

En móvil: joystick, botones Atacar / Acción / Disparar, barra de 4 objetos y 3 hechizos con Meditar.

## 🌙 Día y noche

- Un día del juego dura 40 minutos (≈22 de día, 4 de atardecer, 10 de noche y 4 de amanecer). La hora
  sale del reloj UTC: todos los jugadores ven la misma.
- De noche cada mapa se ilumina con antorchas, farolas, faros, braseros, cristales, setas que brillan,
  lava, ventanas encendidas y el brillo de portales y entradas de mazmorra.
- **Forzar la noche:** añade **`?time=night`** a la URL del juego (también `?time=dusk` y `?time=day`, o
  `localStorage.calima_time`). Solo cambia tu vista. Implementado en `js/graphics/renderers/NightLight.js`.

## 🎨 Cambios visuales recientes

- **Araña:** cuerpo en dos partes (abdomen con marca roja de reloj de arena y cabeza con colmillos),
  ocho patas articuladas y ojos rojos que se encienden de noche.
- **Árboles del mapa:** pinos canarios, dragos, cardones, tabaibas y árboles grandes se dibujan sobre el
  suelo real de su casilla, sin el cuadro verde de fondo.
- **Sprites direccionales:** el lagarto gigante, la araña, el escorpión y los cuadrúpedos (lobo, oso,
  león, cabras, caballo, vaca, oveja, camello) tienen vista propia hacia arriba y hacia abajo; los
  humanoides se ven de espaldas al caminar hacia arriba.
- **Portales:** arcos de piedra centrados en su casilla y apoyados en el suelo; las entradas de mazmorra
  son arcos de roca con escalones y antorchas.

## 🎯 Habilidades y recolección

- 24 habilidades (nivel 1-100). Ganas 10 puntos de habilidad por nivel de personaje para subir las de
  combate, magia y especiales; las de trabajo, Comercio, Navegación y Domar suben con la práctica.
- Éxito al recolectar: número al azar entre 1 y `-0.00125·skill² - 0.3·skill + 49`; sale bien si es ≤ 3
  (≈6% a nivel 1, 10% a nivel 50, 50% a nivel 100).
- Árboles y vetas los reparte el servidor (los mismos para todos) y se agotan; las zonas de pesca se
  repueblan al minuto.
