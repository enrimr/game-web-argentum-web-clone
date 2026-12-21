/**
 * OnlinePlayer.js
 * Representa a un jugador online (otro usuario conectado)
 */
import { normalizeForm, normalizeAnimal, STILL_FORMS } from '../systems/Shapeshift.js';

const STEP_MS = 150;   // lo que tarda en cruzar una casilla (el paso a pie del jugador)
const SNAP_TILES = 4;  // más lejos que esto (teletransporte, lag grande) salta directo
const HEADING_TO_FACING = { 1: 'up', 2: 'right', 3: 'down', 4: 'left' };

/** Dirección del servidor (1=N, 2=E, 3=S, 4=O) a facing ('up'|'right'|'down'|'left') */
export function facingFromHeading(heading) {
    return HEADING_TO_FACING[heading] || null;
}

/** Facing a partir de un desplazamiento (eje dominante); null si no hay movimiento */
export function facingFromDelta(dx, dy) {
    if (!dx && !dy) return null;
    if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
    return dy > 0 ? 'down' : 'up';
}

export class OnlinePlayer {
    constructor(data) {
        this.socketId = data.socketId;
        this.username = data.username;
        this.x = data.position.x;
        this.y = data.position.y;
        this.map = data.position.map;
        this.class = data.class;
        this.level = data.level;
        this.appearance = data.appearance || {};
        this.equipment = data.equipment || {};
        // Trabajo en curso (talar, pescar...): { tool, resource, dirX, dirY, startTime }
        // Hacia dónde mira (para dibujar su sprite y su equipo en esa pose)
        this.facing = facingFromHeading(data.position.heading) || 'down';
        this.work = null;
        this.setWork(data.work);
        // ☠️ Envenenado (lo avisa el servidor a todo el mapa: player_status_broadcast)
        this.poisoned = !!data.poisoned;
        // Meditando: { level, startTime } (el aura crece con el nivel de Meditación)
        this.meditation = null;
        this.setMeditation(data.meditation);
        this.pose = data.pose || null; // dormir, tocar, cabalgar (propuesta 5)
        this.swingAt = 0;            // último golpe (animación de ataque)
        // 🎭 Trampantojo transformado: 'wolf' | 'tree' | 'rock' | null
        this.shapeshift = null;
        this.setShapeshift(data.shapeshift);
        this.race = data.race || 'human';
        
        // Stats para mostrar barras de vida
        this.hp = data.hp !== undefined ? data.hp : 100;
        this.maxHp = data.maxHp || 100;
        
        // Estado del jugador (vivo/muerto/fantasma)
        this.isAlive = data.isAlive !== false;
        this.isGhost = data.isGhost || false;
        this.isHidden = !!data.isHidden; // 🥷 oculto: no se dibuja ni se puede elegir como objetivo
        
        // Facción para determinar si es amigo/enemigo
        this.faction = data.faction || 'ciudadano';
        
        // Interpolación para movimiento suave
        this.targetX = this.x;
        this.targetY = this.y;
        this.lastUpdateAt = null;
    }

    /**
     * Actualizar posición del jugador
     * @param {number} x - Nueva posición X
     * @param {number} y - Nueva posición Y
     * @param {number} [heading] - Dirección del servidor (1=N, 2=E, 3=S, 4=O), si la envía
     */
    updatePosition(x, y, heading) {
        // Al moverse deja de trabajar
        if (x !== this.targetX || y !== this.targetY) {
            this.work = null;
            this.meditation = null; // al moverse deja de meditar
            if (this.pose !== 'ride') this.pose = null; // y de dormir o tocar (a caballo sigue)
            if (STILL_FORMS.includes(this.shapeshift)) this.shapeshift = null; // árbol y piedra no andan
            this.facing = facingFromDelta(x - this.targetX, y - this.targetY) || this.facing;
        }
        if (heading != null) this.facing = facingFromHeading(heading) || this.facing;
        this.targetX = x;
        this.targetY = y;
    }

    /**
     * Empezar/dejar de meditar (evento player_meditating del servidor)
     * @param {Object|null} meditation - { active, level }
     */
    setMeditation(meditation) {
        if (!meditation || meditation.active === false) { this.meditation = null; return; }
        const level = Math.max(0, Math.min(100, Math.round(Number(meditation.level) || 0)));
        this.meditation = { level, startTime: this.meditation?.startTime || Date.now() };
    }

    /**
     * Transformarse / volver a su forma (evento player_shapeshifted del servidor)
     * @param {Object|null} shapeshift - { active, form, animal } (animal elegido al azar por el servidor)
     */
    setShapeshift(shapeshift) {
        this.shapeshift = shapeshift && shapeshift.active !== false ? normalizeForm(shapeshift.form) : null;
        this.shapeshiftAnimal = this.shapeshift === 'animal'
            ? (normalizeAnimal(shapeshift.animal) || (shapeshift.form === 'wolf' ? 'wolf' : null))
            : null;
        if (this.shapeshift === 'animal' && !this.shapeshiftAnimal) this.shapeshift = null;
    }

    /**
     * Empezar/dejar de trabajar (evento player_working del servidor)
     * @param {Object|null} work
     */
    setWork(work) {
        // Aviso de captura: mantener la animación en curso y mostrar el icono
        if (work?.caught && this.work && this.work.tool === work.tool) {
            this.work.successAt = Date.now();
            return;
        }
        this.work = work && work.active !== false && work.tool
            ? { tool: work.tool, resource: work.resource || null, dirX: work.dirX || 1, dirY: work.dirY || 0, startTime: Date.now(), successAt: work.caught ? Date.now() : null }
            : null;
        // Mira hacia lo que está trabajando
        if (this.work) this.facing = facingFromDelta(work.dirX || 0, work.dirY || 0) || this.facing;
    }

    /**
     * Actualizar con interpolación suave
     */
    update(now = Date.now()) {
        // Avance lineal a velocidad constante (una casilla por paso): llega justo al destino y se para,
        // sin la cola lenta de la interpolación exponencial que lo dejaba deslizándose al pararse
        // (al arrancar desde quieto, o tras una pausa larga, cuenta como un fotograma normal: sin tirón)
        const gap = this.lastUpdateAt == null ? Infinity : now - this.lastUpdateAt;
        const dt = gap > 100 || gap <= 0 ? 16 : gap;
        this.lastUpdateAt = now;
        const dx = this.targetX - this.x, dy = this.targetY - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist === 0) return;
        // Si se ha quedado atrás (a caballo, lag) acelera para no acumular retraso; muy lejos, salta
        const step = dt / STEP_MS * Math.max(1, dist);
        if (dist > SNAP_TILES || step >= dist) { this.x = this.targetX; this.y = this.targetY; return; }
        this.x += dx / dist * step;
        this.y += dy / dist * step;
    }

    /**
     * Verificar si el jugador está en movimiento
     * @returns {boolean}
     */
    isMoving() {
        return this.x !== this.targetX || this.y !== this.targetY;
    }

    /**
     * Obtener datos para serialización
     * @returns {Object}
     */
    toJSON() {
        return {
            socketId: this.socketId,
            username: this.username,
            x: this.x,
            y: this.y,
            map: this.map,
            class: this.class,
            level: this.level,
            appearance: this.appearance
        };
    }
}