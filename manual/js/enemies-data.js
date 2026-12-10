/**
 * enemies-data.js
 * Monstruos del modo online (copiados de calima-online-server:
 * src/config/balance.js + src/data/onlineSpawns.js). `look` es el dibujo que usa el juego.
 */
export const enemiesData = [
 {
  "id": 1,
  "name": "Goblin",
  "description": "Un pequeño y malicioso goblin",
  "look": "goblin",
  "level": 1,
  "hp": 60,
  "minHit": 4,
  "maxHit": 7,
  "defense": 2,
  "evasion": 5,
  "experience": 20,
  "gold": 18,
  "respawn": 15,
  "boss": false,
  "poison": 0,
  "zones": [
   "🏞️ Campos de Entrenamiento",
   "🌲 Linde del Bosque",
   "🌲 Sendero del Norte",
   "🏖️ Playa de las Caracolas"
  ]
 },
 {
  "id": 3,
  "name": "Lobo Salvaje",
  "description": "Un lobo feroz que caza en manada",
  "look": "wolf",
  "level": 2,
  "hp": 60,
  "minHit": 5,
  "maxHit": 9,
  "defense": 3,
  "evasion": 6,
  "experience": 28,
  "gold": 22,
  "respawn": 18,
  "boss": false,
  "poison": 0,
  "zones": [
   "🏞️ Campos de Entrenamiento",
   "🌲 Linde del Bosque",
   "🌲 Sendero del Norte",
   "🌲 Bosque de los Bandidos",
   "🏖️ Playa de las Caracolas",
   "🏜️ Ruinas del Desierto"
  ]
 },
 {
  "id": 2,
  "name": "Araña Gigante",
  "description": "Una araña venenosa de gran tamaño",
  "look": "spider",
  "level": 3,
  "hp": 90,
  "minHit": 5,
  "maxHit": 8,
  "defense": 4,
  "evasion": 6,
  "experience": 40,
  "gold": 30,
  "respawn": 20,
  "boss": false,
  "poison": 5,
  "zones": [
   "🌲 Sendero del Norte",
   "🕳️ Cueva de los Bandidos",
   "🌲🌑 Bosque Oscuro (Sur)",
   "🏜️ Ruinas del Desierto"
  ]
 },
 {
  "id": 4,
  "name": "Goblin Bandido",
  "description": "Un goblin armado que asalta caminos y cuevas",
  "look": "bandit",
  "level": 6,
  "hp": 140,
  "minHit": 5,
  "maxHit": 9,
  "defense": 6,
  "evasion": 8,
  "experience": 75,
  "gold": 40,
  "respawn": 25,
  "boss": false,
  "poison": 0,
  "zones": [
   "🌲 Bosque de los Bandidos",
   "🕳️ Cueva de los Bandidos",
   "🏜️ Ruinas del Desierto"
  ]
 },
 {
  "id": 5,
  "name": "Lobo Sombrío",
  "description": "Un lobo enorme del bosque oscuro",
  "look": "wolf",
  "level": 9,
  "hp": 170,
  "minHit": 7,
  "maxHit": 11,
  "defense": 8,
  "evasion": 12,
  "experience": 120,
  "gold": 50,
  "respawn": 25,
  "boss": false,
  "poison": 0,
  "zones": [
   "🌲🌑 Bosque Oscuro (Sur)",
   "🌲🌑 Claro del Ermitaño",
   "🌲🌑 Bosque Oscuro (Este)",
   "🕳️ Cueva de las Arañas",
   "🌲🌑 Bosque Oscuro (Norte)"
  ]
 },
 {
  "id": 6,
  "name": "Araña de Cueva",
  "description": "Una araña venenosa que acecha en la oscuridad",
  "look": "spider",
  "level": 12,
  "hp": 240,
  "minHit": 7,
  "maxHit": 12,
  "defense": 9,
  "evasion": 14,
  "experience": 180,
  "gold": 65,
  "respawn": 25,
  "boss": false,
  "poison": 4,
  "zones": [
   "🌲🌑 Claro del Ermitaño",
   "🌲🌑 Bosque Oscuro (Este)",
   "🕳️ Cueva de las Arañas",
   "🌲🌑 Bosque Oscuro (Norte)",
   "⚰️ Cripta Olvidada"
  ]
 },
 {
  "id": 13,
  "name": "Monoloco",
  "description": "Un mono verde chiflado de brazos larguísimos que salta entre los árboles del bosque oscuro",
  "look": "monoloco",
  "level": 13,
  "hp": 230,
  "minHit": 8,
  "maxHit": 13,
  "defense": 8,
  "evasion": 22,
  "experience": 210,
  "gold": 60,
  "respawn": 25,
  "boss": false,
  "poison": 0,
  "zones": [
   "🌲🌑 Bosque Oscuro (Este)"
  ]
 },
 {
  "id": 7,
  "name": "Orco Guerrero",
  "description": "Un orco curtido de las montañas",
  "look": "orc",
  "level": 16,
  "hp": 290,
  "minHit": 9,
  "maxHit": 15,
  "defense": 14,
  "evasion": 10,
  "experience": 280,
  "gold": 70,
  "respawn": 30,
  "boss": false,
  "poison": 0,
  "zones": [
   "🌲🌑 Bosque Oscuro (Norte)",
   "⚰️ Cripta Olvidada",
   "⛰️ Paso de Montaña Inferior",
   "⛰️ Paso de Montaña Medio",
   "⛰️ Paso de Montaña Alto",
   "🌋 Cráter Ardiente"
  ]
 },
 {
  "id": 8,
  "name": "Huargo de Montaña",
  "description": "Lobo gigante de las cumbres heladas",
  "look": "wolf",
  "level": 20,
  "hp": 390,
  "minHit": 9,
  "maxHit": 15,
  "defense": 16,
  "evasion": 16,
  "experience": 400,
  "gold": 80,
  "respawn": 30,
  "boss": false,
  "poison": 0,
  "zones": [
   "⛰️ Paso de Montaña Inferior",
   "⛰️ Paso de Montaña Medio",
   "⛰️ Paso de Montaña Alto",
   "🏰 Mazmorra de la Montaña",
   "🔥 Profundidades de la Montaña",
   "🏔️ Cima de la Montaña",
   "🌋 Cráter Ardiente"
  ]
 },
 {
  "id": 9,
  "name": "Tejedora Abisal",
  "description": "Araña colosal de las mazmorras profundas",
  "look": "spider",
  "level": 24,
  "hp": 440,
  "minHit": 11,
  "maxHit": 19,
  "defense": 20,
  "evasion": 18,
  "experience": 560,
  "gold": 95,
  "respawn": 35,
  "boss": false,
  "poison": 8,
  "zones": [
   "🏰 Mazmorra de la Montaña",
   "🔥 Profundidades de la Montaña",
   "🏔️ Cima de la Montaña"
  ]
 },
 {
  "id": 10,
  "name": "Señor de la Guerra Orco",
  "description": "El caudillo que custodia la cima",
  "look": "orc",
  "level": 28,
  "hp": 870,
  "minHit": 14,
  "maxHit": 24,
  "defense": 26,
  "evasion": 14,
  "experience": 2500,
  "gold": 300,
  "respawn": 60,
  "boss": true,
  "poison": 0,
  "zones": [
   "🏔️ Cima de la Montaña"
  ]
 },
 {
  "id": 11,
  "name": "León Fiero",
  "description": "Un león enorme y feroz que caza en la Isla del Dragón",
  "look": "lion",
  "level": 32,
  "hp": 950,
  "minHit": 18,
  "maxHit": 30,
  "defense": 24,
  "evasion": 22,
  "experience": 1800,
  "gold": 260,
  "respawn": 45,
  "boss": false,
  "poison": 0,
  "zones": [
   "🐉 Isla del Dragón"
  ]
 },
 {
  "id": 12,
  "name": "Gran Dragón Ancestral",
  "description": "Un dragón gigantesco que duerme en la guarida de ceniza de la isla",
  "look": "great_dragon",
  "level": 40,
  "hp": 4000,
  "minHit": 30,
  "maxHit": 50,
  "defense": 34,
  "evasion": 10,
  "experience": 12000,
  "gold": 2500,
  "respawn": 300,
  "boss": true,
  "poison": 0,
  "zones": [
   "🐉 Isla del Dragón"
  ]
 }
];
