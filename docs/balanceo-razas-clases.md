# Estudio de balanceo de razas y clases

> Solo es un análisis: **no se ha cambiado ningún valor ni ninguna lógica del juego**.
> Las cifras salen de los archivos que se citan abajo, del código de diciembre de 2026 (rama `rad/d54c2c8a`).
> Las simulaciones usan el simulador del propio servidor (`src/systems/BalanceSim.js`), que aplica las mismas fórmulas que el juego.

## 1. Fuentes de datos

| Qué | Archivo | Repo |
|---|---|---|
| Stats iniciales y subida por nivel de cada clase (fuente de verdad) | `src/config/classes.js` (`CLASS_START_STATS`, `CLASS_LEVEL_MODS`, `CLASS_DAMAGE_TAKEN`) | servidor |
| Subida de nivel real | `src/models/Character.js` (`levelUp`, tope de nivel 50 y de atributos 99) | servidor |
| Creación del personaje (solo clase, la raza no cuenta) | `src/controllers/characterController.js` (línea ~103) | servidor |
| Daño cuerpo a cuerpo, armas, armaduras, hechizos y defensa de los monstruos | `src/config/balance.js` | servidor |
| Daño en PvE y PvP | `src/socket/handlers/combat.js` (PvP ~185-206, PvE ~393-405, bots ~659) | servidor |
| Equipo inicial por clase | `src/config/startingKits.js` | servidor |
| Ocultarse (bonus de pícaros) | `src/systems/Hiding.js` (`CLASS_HIDE_BONUS`) | servidor |
| Ventajas del Pastor | `src/systems/AnimalCare.js` | servidor |
| Transformación del Trampantojo | `src/systems/ShapeshiftState.js` | servidor |
| Domar caballos por clase y raza; tritón | `src/systems/Professions.js` (`HORSE_RACE_FACTOR`, `UNTAMABLE_CLASSES`) | servidor |
| Modificadores de aprendizaje de habilidades por clase | `src/data/economyData.js` (`CLASS_SKILL_MODS`) y `js/systems/Classes.js` (`skillModifiers`) | servidor / web |
| Razas: bonus de atributos y de habilidades | `js/systems/CharacterManager.js` (`RACES`) | web |
| Clases en el cliente: multiplicadores y bonus | `js/systems/Classes.js` (`CHARACTER_CLASSES`) | web |

El cliente Godot no define valores de balance propios: usa los del servidor.

## 2. Cómo funciona el combate hoy (lo que de verdad decide el balance)

Fórmulas del servidor (`config/balance.js`, `combat.js`):

- **Cuerpo a cuerpo y flechas contra monstruos:** `7..13 + round(2,4 × nivel) + bonus del arma`. Luego la esquiva del monstruo (`evasión − nivel`, como mucho 35 %) y su defensa (`defensa × 0,25`).
- **Hechizos:** `min..max + 3 × nivel`. No se pueden esquivar y la defensa solo cuenta a la mitad.
- **Daño que hace un monstruo:** `golpe × multiplicador de clase × (100 − % de armadura)/100`. La armadura reduce como mucho un 45 %.
- **PvP:** `10..20 + 2 × nivel + bonus del arma`, o el daño del hechizo. Se restan 3 si el defensor lleva escudo. **El resto de la armadura no cuenta**, y tampoco el multiplicador de daño recibido de la clase.

**Lo importante:** ninguna fórmula de daño, golpe, defensa ni esquiva usa la clase, la raza ni los atributos del personaje (fuerza, agilidad, inteligencia, constitución, carisma). Lo he comprobado con `grep`: ningún sistema del servidor lee `stats.strength`, `dexterity` ni `charisma`, salvo el panel de administración. Tampoco se usan `stats.minDamage`/`maxDamage`, `defense`, `evasion` ni `accuracy` del personaje. `levelUp` reescribe `minDamage`/`maxDamage` con una fórmula que no depende de la clase, pero nadie los lee.

Así que una clase solo se diferencia de otra por:

1. **Vida y maná máximos:** base de la clase, más `hp/mana` de la clase por nivel, más `floor(con/10)` y `floor(int/10)`.
2. **Equipo inicial** (`startingKits.js`).
3. **Reglas especiales:** Trampantojo (+25 % de daño recibido, transformación solo visual), Pastor (Calma animal y sus hechizos), pícaros (bonus para ocultarse), clases que no pueden domar.
4. **Velocidad de aprendizaje de habilidades** (`CLASS_SKILL_MODS`): afecta a oficios, a domar y a ocultarse, pero no al daño.

Ni el servidor ni el web limitan por clase el equipo ni los hechizos. `canUseHeavyArmor`, `canUseMagic` y `requiredStaffForMagic` no se usan en ningún sitio fuera de `Classes.js`. La única excepción son los dos hechizos propios del Pastor. Un Guerrero puede comprar y lanzar Rayo, y un Mago puede llevar placas de oro.

## 3. Razas

### 3.1 Valores definidos (`js/systems/CharacterManager.js`)

| Raza | FUE | AGI | CON | INT | CAR | Suma | Bonus de habilidad (definido) | Domar caballo (`HORSE_RACE_FACTOR`, servidor) | Otros efectos reales en el servidor |
|---|---|---|---|---|---|---|---|---|---|
| Humano | 0 | 0 | 0 | 0 | 0 | 0 | — | ×1,00 | — |
| Enano | +1 | −1 | +2 | 0 | −1 | +1 | Minería, Herrería 0,8 | ×1,25 | — |
| Criatura | −1 | +1 | −1 | +2 | 0 | +1 | Magia, Meditar 0,8 | **×0,75** | — |
| Tritón | 0 | +1 | +1 | 0 | −1 | +1 | Pesca, Navegación 0,8 | ×1,15 | **Navega sin barca** (`hasBoat`) y puede domar el caballito de mar |
| Gallotia | +1 | +2 | 0 | −1 | −1 | +1 | Sigilo, Domar 0,8 | ×0,90 | — |
| Elfo | −1 | +2 | −1 | +1 | +1 | **+2** | A distancia 0,8, Magia 0,9 | ×0,85 | — |
| Orco | +3 | 0 | +1 | −2 | −1 | +1 | Combate 0,8, Minería 0,9 | ×1,20 | — |
| Drago | +1 | −2 | +3 | +1 | −1 | **+2** | Tala, Alquimia 0,8 | **×1,30** | — |

### 3.2 Análisis

- **Los bonus de atributos y de habilidades de raza no se aplican.** `stats.*Bonus` y `skillBonus` de `RACES` no se leen en ningún sitio, ni en el web ni en el servidor. La creación del personaje solo copia `CLASS_START_STATS[clase]`. Un orco y un elfo de la misma clase tienen exactamente la misma vida, maná y daño.
- Las razas solo se notan en tres cosas:
  - **Tritón: claramente la mejor raza.** Navegar sin barca le ahorra fabricar la barca (madera y Carpintería) y le da acceso inmediato a la Isla del Dragón. Además tiene montura acuática exclusiva. Su castigo (×1,15 al domar caballos) es pequeño.
  - **Criatura: la mejor para domar.** Un Druida criatura necesita Domar 11 para el caballo; un Druida drago, 20 (`30 × 1/2 × factor`).
  - **Drago, Orco y Enano: solo tienen desventajas reales** (×1,30, ×1,20 y ×1,25 al domar), porque sus ventajas (+CON, +FUE y oficios) no hacen nada.
- Aunque algún día se aplicaran, las sumas no están igualadas: Elfo y Drago suman +2 y el resto +1, salvo Humano con 0. Con la fórmula actual de vida, +3 de CON (Drago) solo darían `floor((con+3)/10)` y, según el caso, 0 o 1 de vida extra por nivel: un efecto mínimo.

**Ranking real de razas:** Tritón ≫ Criatura > Elfo > Gallotia > Humano > Orco ≈ Enano > Drago.

## 4. Clases

### 4.1 Stats iniciales y subida por nivel (`src/config/classes.js`)

| Clase | FUE | AGI | INT | CON | CAR | Vida 1 | Maná 1 | +vida/niv | +maná/niv | +FUE/AGI/INT/CON/CAR por nivel | Estilo (simulador) | Equipo inicial |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Guerrero | 20 | 15 | 12 | 20 | 14 | 120 | 40 | 10 | 3 | 3/1/0/3/1 | cuerpo a cuerpo, pesado | Espada, Escudo, 5 pociones rojas |
| Paladín | 18 | 14 | 14 | 20 | 18 | 115 | 70 | 9 | 5 | 2/1/1/3/2 | cuerpo a cuerpo, pesado, se cura | Espada, Escudo, 3 rojas, 3 azules |
| Bandido | 18 | 18 | 11 | 18 | 13 | 110 | 35 | 9 | 2 | 2/2/0/2/1 | cuerpo a cuerpo, pesado | Espada, Casco de cuero |
| Pirata | 17 | 18 | 11 | 17 | 14 | 110 | 35 | 9 | 2 | 2/2/0/2/1 | cuerpo a cuerpo | Espada, Casco de cuero, Caña |
| Trabajador | 18 | 16 | 13 | 18 | 13 | 105 | 30 | 9 | 3 | 2/2/1/2/1 | cuerpo a cuerpo | Hacha, Pico, Caña |
| Ladrón | 14 | 22 | 14 | 13 | 15 | 90 | 40 | 10 | 2 | 1/4/1/0/1 | cuerpo a cuerpo | Espada, Casco de cuero |
| Clérigo | 14 | 13 | 18 | 16 | 20 | 100 | 100 | 8 | 7 | 1/1/2/2/3 | cuerpo a cuerpo, se cura | Espada, 3 rojas, 3 azules |
| Arquero | 14 | 22 | 14 | 16 | 15 | 100 | 60 | 9 | 4 | 1/3/1/2/1 | arco | Arco, 200 flechas |
| Cazador | 16 | 21 | 12 | 16 | 13 | 100 | 45 | 9 | 3 | 2/3/0/1/1 | arco | Arco, 150 flechas, Hacha |
| Asesino | 16 | 22 | 14 | 14 | 13 | 90 | 50 | 8 | 3 | 2/3/1/1/1 | arco | Arco, 150 flechas |
| Mago | 12 | 14 | 22 | 13 | 16 | 80 | 120 | 7 | 8 | 0/1/3/1/2 | hechizos | Túnica y capucha de mago |
| Druida | 13 | 13 | 21 | 14 | 17 | 90 | 110 | 8 | 7 | 1/1/3/1/2 | hechizos | Túnica de mago |
| Bardo | 13 | 16 | 16 | 14 | 22 | 95 | 85 | 8 | 6 | 1/2/2/1/3 | hechizos | Túnica de mago |
| Pastor | 12 | 14 | 18 | 15 | 20 | 95 | 100 | 8 | 7 | 0/1/2/2/3 | hechizos | Túnica, 6 azules, 3 rojas |
| Trampantojo | 10 | 16 | 16 | 8 | 14 | 55 | 70 | 4 | 5 | 0/2/2/0/1 | cuerpo a cuerpo (frágil) | Espada, 8 rojas |

`minDamage`/`maxDamage` iniciales (de 1-3 a 2-6) no se usan en el combate.

### 4.2 Vida y maná máximos por nivel (calculado con `classMaxStats`, igual que `levelUp`)

«Vida efectiva» = vida ÷ multiplicador de daño recibido (el Trampantojo recibe ×1,25).

| Clase | Nv 1 | Nv 10 | Nv 25 | Nv 40 | Nv 50 (vida/maná) | Vida efectiva nv 50 | vs Guerrero |
|---|---|---|---|---|---|---|---|
| Guerrero | 120/40 | 237/76 | 487/136 | 772/196 | **962**/236 | 962 | 100 % |
| Paladín | 115/70 | 223/128 | 458/242 | 728/380 | 908/484 | 908 | 94 % |
| Bandido | 110/35 | 213/62 | 420/107 | 672/152 | 852/182 | 852 | 89 % |
| Trabajador | 105/30 | 208/69 | 415/152 | 667/258 | 847/341 | 847 | 88 % |
| Pirata | 110/35 | 211/62 | 415/107 | 664/152 | 844/182 | 844 | 88 % |
| Arquero | 100/60 | 201/109 | 405/208 | 654/331 | 834/425 | 834 | 87 % |
| Clérigo | 100/100 | 192/185 | 381/362 | 615/584 | 785/744 | 785 | 82 % |
| Pastor | 95/100 | 185/185 | 371/362 | 602/584 | 772/744 | 772 (1103 contra animales) | 80 % |
| Cazador | 100/45 | 196/81 | 373/141 | 574/201 | 720/241 | 720 | 75 % |
| Bardo | 95/85 | 180/159 | 339/318 | 522/522 | 656/672 | 656 | 68 % |
| Asesino | 90/50 | 175/90 | 334/174 | 517/282 | 651/366 | 651 | 68 % |
| Druida | 90/110 | 175/201 | 334/408 | 517/648 | 651/808 | 651 | 68 % |
| Ladrón | 90/40 | 189/71 | 354/140 | 519/233 | 629/307 | 629 | 65 % |
| Mago | 80/120 | 155/221 | 298/444 | 464/699 | 587/**869** | 587 | 61 % |
| **Trampantojo** | 55/70 | 91/135 | 151/279 | 211/468 | **251**/608 | **201** | **21 %** |

### 4.3 Daño (igual para todas las clases)

Media por golpe sin contar la defensa del monstruo: cuerpo a cuerpo `10 + round(2,4·nv) + arma`; hechizo `media + 3·nv`.

| Nivel | Puños | Espada (+5) | Espada de hierro (+10) | Arco largo élfico (+11) | Flecha mágica (10 de maná, 2 s) | Bola de fuego (20, 3 s) | Rayo (35, 4 s) |
|---|---|---|---|---|---|---|---|
| 1 | 12 | 17 | 22 | 23 | 14,5 | 23 | 35,5 |
| 10 | 34 | 39 | 44 | 45 | 41,5 | 50 | 62,5 |
| 25 | 70 | 75 | 80 | 81 | 86,5 | 95 | 107,5 |
| 50 | 130 | 135 | 140 | 141 | 161,5 | 170 | 182,5 |

Daño por segundo a nivel 25 (cuerpo a cuerpo cada 1,5 s): Espada de hierro 53/s; Flecha mágica 43/s; Bola de fuego 32/s; Rayo 27/s. Los hechizos ganan +3 por nivel y el cuerpo a cuerpo +2,4, así que a nivel alto el hechizo pega más por golpe. Pero el ritmo lo marca el enfriamiento: el hechizo «más fuerte», Rayo, es el que menos daño por segundo hace y el que peor rinde por maná (3,1 de daño por punto de maná, frente a 8,7 de la Flecha mágica).

### 4.4 Progresión simulada (de nivel 1 a 28, cazando en su zona, media de 3 semillas)

`simulateRun` con el equipo inicial de cada clase. No incluye la transformación ni la Calma animal.

| Clase | Minutos hasta nv 28 | vs Guerrero | Muertes | Pociones | Minutos hasta nv 10 / 20 |
|---|---|---|---|---|---|
| Guerrero, Bandido, Pirata, Ladrón, Trabajador | 189 | 1,00× | 0 | 618-817 | 37 / 107 |
| Arquero, Cazador, Asesino | 193 | 1,02× | 0 | ~605 | 38 / 110 |
| Paladín | 223 | 1,18× | 0 | 2 | 46 / 128 |
| Clérigo | 227 | 1,20× | 0 | 4 | 45 / 128 |
| Mago | 254 | 1,34× | 0 | 5 | 56 / 152 |
| Druida | 260 | 1,38× | 0 | 1 | 58 / 156 |
| Pastor | 266 | 1,41× | 0 | 1 | 59 / 160 |
| Bardo | 277 | 1,47× | 0 | 8 | 62 / 167 |
| **Trampantojo** | **448** | **2,37×** | **203** | 919 | 43 / 172 |

Combate suelto contra el monstruo de su zona con el equipo inicial (`fightStats`, 500 combates):

| Nivel (monstruo) | Guerrero | Mago | Arquero | Ladrón | Pastor | Trampantojo |
|---|---|---|---|---|---|---|
| 5 (tipo 2) | gana 100 %, pierde 17 % de vida | 100 %, −21 % | 100 %, −13 % | 100 %, −21 % | 100 %, −18 % | 100 %, **−50 %** |
| 15 (tipo 31) | 100 %, −25 % | 100 %, −28 % | 100 %, −23 % | 100 %, −33 % | 100 %, −25 % | **72 %**, −95 % |
| 30 (tipo 34) | 100 %, −18 % | 100 %, −22 % | 100 %, −17 % | 100 %, −26 % | 100 %, −18 % | 100 %, **−83 %** |

Los combates duran lo mismo para todas las clases (4,8 s a nivel 5 y 7,5 s a nivel 15 y 30), porque el daño no depende de la clase.

## 5. Desequilibrios detectados

### D1. Las clases no se distinguen en ataque (gravedad alta)
Como se ve en el apartado 2 y la tabla 4.3, un Mago con espada pega lo mismo que un Guerrero con espada, y un Guerrero con el libro de Rayo lanza el mismo Rayo que un Mago. Las cinco clases de cuerpo a cuerpo tardan **exactamente** lo mismo en la simulación (189 min). Los atributos iniciales (FUE 10-20, AGI 13-22, INT 11-22) y su subida por nivel solo sirven de decoración, salvo CON e INT, que dan `floor(x/10)`, como mucho +9 por nivel.

### D2. El Guerrero domina en PvP y nada lo compensa (alta)
En PvP solo cuentan el nivel, el arma y 3 puntos de escudo. A nivel 25 con Espada de hierro, la media es de 75 por golpe:
- Al Guerrero (487 de vida) hay que darle **7 golpes**; al Mago (298), **4**; al Trampantojo (151), **3**. El Trampantojo no recibe su ×1,25 en PvP.
- Un Mago que lance Flecha mágica (86,5 cada 2 s) necesita 6 lanzamientos para tumbar al Guerrero (unos 10-12 s). El Guerrero mata al Mago en 4 golpes (unos 4,5-6 s).
- Como no hay restricciones de equipo, el Guerrero también puede lanzar los mismos hechizos (tiene 136 de maná: 13 Flechas mágicas).
Las clases con más vida (Guerrero, Paladín, Bandido) son siempre las mejores en PvP, y las de magia no tienen nada a cambio.

### D3. Los hechiceros suben más despacio y no ganan nada a cambio (media)
El Mago tarda un 34 % más que el Guerrero hasta el nivel 28 y el Bardo un 47 % más, porque tienen que meditar. Su único beneficio práctico es gastar casi ninguna poción (5 frente a 618), es decir, ahorrar oro: unos 12.000 de oro a 20 por poción. A cambio tienen un 39 % menos de vida. A nivel 50 el maná de sobra (869) no aumenta el daño por segundo, porque lo limita el enfriamiento.

### D4. El Trampantojo está muy por debajo de las demás clases (alta)
- A nivel 50 tiene 251 de vida (×1,25 de daño recibido, 201 efectiva): **el 21 % del Guerrero**. Gana 4 de vida por nivel, más `floor(8/10) = 0`, porque su CON nunca sube. Es la única clase con 0 de vida extra por constitución en toda la partida.
- En la simulación muere 203 veces y tarda **2,37×** más que el Guerrero hasta el nivel 28. A nivel 15 solo gana el 72 % de los combates contra el monstruo de su zona.
- La compensación (la transformación) es solo visual (`ShapeshiftState.js`): los monstruos le siguen atacando, porque `NPCManager` solo ignora a los ocultos.
- El web pone `damageTakenMultiplier: 1.15` y el servidor `1.25`: el cliente muestra menos daño del que de verdad recibe en el modo sin conexión.

### D5. Clases redundantes o que hacen lo mismo que otra mejor (media)
- **Pastor frente a Clérigo:** casi la misma vida y maná (772/744 frente a 785/744 a nivel 50), y el Pastor además tiene Calma animal (−30 % de daño de animales, que le detectan a la mitad de distancia) y dos hechizos propios. El `healingBonus: 1.3` del Clérigo no se usa en ningún sitio. **El Pastor es mejor que el Clérigo** en todo menos 13 de vida.
- **Bandido y Pirata:** casi idénticos (852/182 frente a 844/182). El Bandido además se oculta mejor (+10 %); ninguno de los dos puede domar.
- **Arquero, Cazador y Asesino:** el mismo daño y casi el mismo tiempo de subida (193 min). El Arquero tiene 114 de vida más que el Asesino a nivel 50, y el Asesino solo gana en ocultarse (+20 % de probabilidad, ×1,5 de duración). `rangedBonus` y `criticalBonus` (web) no se aplican.
- **Ladrón:** el cuerpo a cuerpo con menos vida (629, sin CON por nivel) y sin escudo inicial. Gasta un 32 % más de pociones que el Guerrero (817 frente a 618) para tardar lo mismo.

### D6. Las clases a distancia son algo mejores que las de cuerpo a cuerpo (baja)
Hacen el mismo daño, pero disparan unos 2 s antes de que llegue el monstruo, y el Arco largo élfico (+11) es el arma con más bonus del juego, por encima de la Espada de hierro (+10). A nivel 5 pierden un 13 % de vida frente al 17 % del Guerrero. Su único coste son las flechas (1 de oro cada una).

### D7. El crecimiento de vida acaba topando (baja)
La CON tiene tope 99, así que el bonus por CON es como mucho +9. El Guerrero (CON 20 +3 por nivel) llega al tope hacia el nivel 28; a partir de ahí todas las clases de vida alta crecen igual. No es un problema ahora, pero aumenta la distancia del Trampantojo, que se queda con +0.

### D8. Datos que el juego ignora (desajuste de diseño)
En el web, `hpMultiplier`, `manaMultiplier`, `canUseHeavyArmor`, `canUseMagic`, `requiredStaffForMagic`, `healingBonus`, `criticalBonus`, `rangedBonus`, `stealBonus`, `navalBonus`, `workBonus`… y los bonus de raza (`RACES[*].stats` y `skillBonus`) no se usan. Los textos de la pantalla de creación («nadie pega más fuerte», «diestro con el arco») prometen efectos que no existen. Además, `SHEPHERD` no aparece en `CLASS_SKILL_MODS` del servidor (`economyData.js`), y `classModifier` (`Economy.js`) devuelve 1 por defecto. Por eso el Pastor aprende **todas** las habilidades del servidor (oficios, Domar, Ocultarse) al ritmo más rápido posible, el mismo que el especialista de cada una, y necesita Domar 15 para el caballo, igual que el Druida. Es otra ventaja no prevista que lo pone por encima del Clérigo (D5).

## 6. Clasificación resumida

| Nivel | Más fuertes | Más débiles |
|---|---|---|
| Bajo (1-10) | Arquero, Guerrero, Paladín (escudo, vida alta, poca exposición) | Trampantojo (pierde la mitad de la vida por combate), Mago y Bardo (más lentos) |
| Medio (10-30) | Guerrero, Paladín, Arquero; Pastor en zonas de animales | Trampantojo (72 % de victorias a nivel 15), Bardo, Ladrón |
| Alto (30-50) y PvP | Guerrero (962 de vida), Paladín, Bandido | Trampantojo (201 de vida efectiva), Mago (587), Ladrón (629) |
| Raza | Tritón (navega sin barca), Criatura (domar ×0,75) | Drago (×1,30), Orco y Enano: solo tienen desventajas |

Combinación más fuerte: **Guerrero tritón** (más vida, navegación gratis). Las más débiles: **Trampantojo drago** y **Trampantojo orco** (la clase más frágil y una raza cuyas ventajas no hacen nada).

---

## 7. Recomendaciones de ajuste (propuestas, **no aplicadas**)

Ordenadas de más a menos impacto. Cada una debería validarse con `npm run sim:report` o con el panel de admin «Balanceo» antes de aplicarse.

1. **Hacer que los atributos cuenten en el daño** (arregla D1, D2 y D3). Por ejemplo, en `playerMeleeDamage` sumar `floor((FUE − 15) / 3)` al cuerpo a cuerpo, y `floor((AGI − 15) / 3)` en lugar de la fuerza a las flechas; en `spellDamage` sumar `floor((INT − 15) / 3)`. Con los valores actuales, a nivel 25 el Guerrero (FUE 92, con tope 99) ganaría unos +25 al cuerpo a cuerpo y el Mago (INT 94) unos +26 a los hechizos, mientras que un Mago a cuerpo a cuerpo (FUE 12) perdería 1. Habría que pasar el personaje (o sus stats) a `combat.js` y a `BalanceSim`.
2. **Que la armadura y la clase también cuenten en PvP** (arregla D2). Usar `applyArmor(daño, equipo del defensor, clase del defensor)` en lugar de los 3 fijos del escudo.
3. **Limitar el equipo y los hechizos por clase en el servidor**, con los `canUseHeavyArmor`/`canUseMagic` que ya están en el web. Por ejemplo: placas solo para Guerrero, Paladín y Bandido; Bola de fuego y Rayo solo para las clases mágicas.
4. **Trampantojo** (D4): subir la vida por nivel de 4 a 7 y la CON por nivel de 0 a 1, o bajar el daño recibido de ×1,25 a ×1,10. Además, darle una ventaja real: por ejemplo, que en forma de animal, árbol o piedra no le detecten los monstruos (como si estuviera oculto, `NPCManager`) hasta que ataque. Igualar el 1,15 del web con el valor que se elija en el servidor.
5. **Aplicar los bonus de raza al crear el personaje** (`characterController.js`, sumando `RACES[raza].stats` del web al `CLASS_START_STATS`), pero solo después de la recomendación 1, porque hoy no tendrían efecto. Igualar las sumas: todas +1, o compensar con una desventaja el +2 de Elfo y Drago.
6. **Diferenciar las clases redundantes** (D5): activar el `healingBonus` 1,3 del Clérigo en Curar heridas; darle al Pirata algo propio en el agua (por ejemplo, +daño navegando con `getVesselBonus`); dar a Cazador y Asesino algún bonus distinto del Arquero (los `criticalBonus`/`rangedBonus` ya definidos).
7. **Hechiceros** (D3): recortar el tiempo de meditación (por ejemplo, del 5 % al 7 % del maná por segundo) o bajar el maná de la Flecha mágica, para quedarse en torno a 1,15× el tiempo del Guerrero. Revisar Rayo: hoy es el hechizo con peor daño por segundo (27/s frente a 43/s de la Flecha mágica a nivel 25).
8. **Razas** (apartado 3): compensar al Drago, al Orco y al Enano con alguna ventaja funcional en el servidor, por ejemplo en oficios (`Professions.js`), o suavizar su castigo al domar. Plantear si el Tritón necesita un pequeño coste por navegar gratis.
9. **Limpiar datos que no se usan** (D8): quitar o conectar los campos del web que no hacen nada, y corregir los textos de las razas para que no prometan efectos que no existen. Añadir `SHEPHERD` a `CLASS_SKILL_MODS`.
