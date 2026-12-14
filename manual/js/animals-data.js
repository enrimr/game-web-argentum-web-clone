/**
 * animals-data.js
 * Animales no hostiles del modo online (copiados de calima-online-server:
 * src/data/onlineSpawns.js, ANIMAL_TYPES + ANIMAL_SPAWN_TABLE). `look` es el dibujo que usa el juego.
 */
export const animalsData = [
 {
  "id": 26,
  "name": "Gallina",
  "description": "Una gallina que picotea el suelo de granjas y ciudades",
  "look": "chicken",
  "level": 1,
  "hp": 12,
  "minHit": 1,
  "maxHit": 1,
  "defense": 0,
  "evasion": 8,
  "experience": 1,
  "respawn": 30,
  "flies": false,
  "zones": [
   "🏜️🏘️ Ciudad de Arenaria",
   "🏘️ Ciudad de Ullathorpe",
   "⛰️🏘️ Ciudad de Piedra Alta",
   "🌲 Linde del Bosque",
   "🏖️ Playa de las Caracolas",
   "🏞️ Barranco de Masca"
  ]
 },
 {
  "id": 27,
  "name": "Pájaro",
  "description": "Un pajarillo que picotea semillas y sale volando si te acercas",
  "look": "bird",
  "level": 1,
  "hp": 8,
  "minHit": 1,
  "maxHit": 1,
  "defense": 0,
  "evasion": 30,
  "experience": 1,
  "respawn": 30,
  "flies": true,
  "zones": [
   "🌳🏘️ Aldea Élfica de Sylvaran",
   "🏘️ Ciudad de Ullathorpe",
   "⛰️🏘️ Ciudad de Piedra Alta",
   "🏞️ Campos de Entrenamiento",
   "🌲 Sendero del Norte",
   "🌲 Linde del Bosque",
   "🌲 Bosque de los Bandidos",
   "🌲🌑 Bosque Oscuro (Sur)",
   "🏖️ Playa de las Caracolas",
   "⛰️ Paso de Montaña Inferior",
   "🌲 Pinar de Tamadaba",
   "🌿 Laurisilva de Garajonay",
   "🗿 Cumbres del Roque Nublo"
  ]
 },
 {
  "id": 28,
  "name": "Gusano",
  "description": "Un gusano gordo que asoma de la tierra húmeda",
  "look": "worm",
  "level": 1,
  "hp": 6,
  "minHit": 1,
  "maxHit": 1,
  "defense": 0,
  "evasion": 0,
  "experience": 1,
  "respawn": 30,
  "flies": false,
  "zones": [
   "🏞️ Campos de Entrenamiento",
   "🌲 Sendero del Norte",
   "🌲 Bosque de los Bandidos",
   "🌲🌑 Bosque Oscuro (Sur)",
   "🏜️ Ruinas del Desierto",
   "🌲 Pinar de Tamadaba",
   "🌿 Laurisilva de Garajonay"
  ]
 },
 {
  "id": 29,
  "name": "Vaca",
  "description": "Una vaca pacífica que rumia en los pastos",
  "look": "cow",
  "level": 2,
  "hp": 45,
  "minHit": 1,
  "maxHit": 2,
  "defense": 2,
  "evasion": 2,
  "experience": 4,
  "respawn": 30,
  "flies": false,
  "zones": [
   "🏞️ Campos de Entrenamiento",
   "🌲 Linde del Bosque"
  ]
 },
 {
  "id": 30,
  "name": "Oveja",
  "description": "Una oveja lanuda que bala y pasta en el campo",
  "look": "sheep",
  "level": 2,
  "hp": 30,
  "minHit": 1,
  "maxHit": 2,
  "defense": 1,
  "evasion": 4,
  "experience": 3,
  "respawn": 30,
  "flies": false,
  "zones": [
   "🌳🏘️ Aldea Élfica de Sylvaran",
   "⛰️🏘️ Ciudad de Piedra Alta",
   "🏞️ Campos de Entrenamiento",
   "🌲 Sendero del Norte",
   "⛰️ Paso de Montaña Inferior",
   "⛰️ Paso de Montaña Medio",
   "🗿 Cumbres del Roque Nublo",
   "🏞️ Barranco de Masca"
  ]
 },
 {
  "id": 25,
  "name": "Caballo",
  "description": "Un caballo tranquilo que pasta en prados y caminos; si le molestas, cocea",
  "look": "horse",
  "level": 3,
  "hp": 60,
  "minHit": 1,
  "maxHit": 3,
  "defense": 2,
  "evasion": 10,
  "experience": 6,
  "respawn": 30,
  "flies": false,
  "zones": [
   "🏜️🏘️ Ciudad de Arenaria",
   "🏘️ Ciudad de Ullathorpe",
   "🏞️ Campos de Entrenamiento",
   "🌲 Linde del Bosque",
   "🏖️ Playa de las Caracolas",
   "🏜️ Ruinas del Desierto"
  ]
 }
];

/** Criminalidad por atacar a un animal dentro de una ciudad (ANIMAL_CRIME del servidor) */
export const ANIMAL_CRIME = { perHit: 2, perKill: 5 };
