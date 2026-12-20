/**
 * CustomCharacterSprites.js
 * Genera sprites personalizados basados en la apariencia del personaje
 */

import { createSprite } from './SpriteCore.js';
import { SKIN_COLORS, TUNIC_COLORS, HAIR_COLORS } from '../../systems/CharacterManager.js';

/** Peinados que guarda el servidor como número (mismo orden que LoginScreen) */
const HAIR_STYLE_BY_NUMBER = { 1: 'short', 2: 'long', 3: 'bald', 4: 'ponytail', 5: 'braids', 6: 'buzz', 7: 'crest' };

/** Id de peinado ('short', 'long'...) a partir de id o número del servidor */
export function normalizeHairStyle(style) {
    const id = HAIR_STYLE_BY_NUMBER[style] || String(style ?? '').toLowerCase();
    return ['short', 'long', 'bald', 'ponytail', 'braids', 'buzz', 'crest'].includes(id) ? id : 'short';
}

/** Ropa base del cuerpo: túnica (por defecto), ropa interior o desnudo (cuerpo liso, sin detalles) */
export const BODY_OUTFITS = ['tunic', 'underwear', 'nude'];
const UNDERWEAR_HEX = '#e8e0cc';

/** Id de ropa base válido ('tunic' si no se reconoce) */
export function normalizeOutfit(outfit) {
    const id = String(outfit ?? '').toLowerCase();
    return BODY_OUTFITS.includes(id) ? id : 'tunic';
}

/**
 * Generar sprites personalizados para un personaje
 * @param {Object} appearance - Apariencia del personaje {race, skinColor, tunicColor, outfit?}
 *   outfit: 'tunic' | 'underwear' | 'nude' (aún no se usa en el juego; por defecto 'tunic')
 * @param {number} TILE_SIZE - Tamaño del tile
 * @returns {Object} Sprites personalizados
 */
export function generateCustomCharacterSprites(appearance, TILE_SIZE) {
    const { race, skinColor, tunicColor } = appearance;
    const hair = {
        color: HAIR_COLORS[String(appearance.hairColor ?? '').toUpperCase()]?.hex || HAIR_COLORS.BROWN.hex,
        style: normalizeHairStyle(appearance.hairStyle),
    };
    
    // Obtener colores hex
    const skinHex = SKIN_COLORS[skinColor?.toUpperCase()]?.hex || '#fde68a';
    const tunicHex = TUNIC_COLORS[tunicColor?.toUpperCase()]?.hex || '#3b82f6';
    
    // Determinar proporciones según la raza
    const raceId = race?.toLowerCase() || 'human';
    const bodyProportions = { ...getRaceBodyProportions(raceId), outfit: normalizeOutfit(appearance.outfit) };
    const female = appearance.gender === 2 || String(appearance.gender ?? '').toLowerCase().startsWith('f');
    if (female) bodyProportions.female = true;
    
    return {
        player: createPlayerSprite(TILE_SIZE, 'down', skinHex, tunicHex, bodyProportions, hair),
        playerRight: createPlayerSprite(TILE_SIZE, 'right', skinHex, tunicHex, bodyProportions, hair),
        playerLeft: createPlayerSprite(TILE_SIZE, 'left', skinHex, tunicHex, bodyProportions, hair),
        playerUp: createPlayerSprite(TILE_SIZE, 'up', skinHex, tunicHex, bodyProportions, hair)
    };
}

/**
 * Obtener proporciones del cuerpo según la raza
 */
export function getRaceBodyProportions(race) {
    switch (String(race ?? '').toLowerCase()) {
        case 'dwarf':
            return {
                headSize: 0.28,
                bodyHeight: 0.35,
                bodyWidth: 0.55,
                bodyY: 0.4,
                isCreature: false
            };
        case 'creature':
            return {
                headSize: 0.30,
                bodyHeight: 0.5,     // Misma altura que humano
                bodyWidth: 0.65,
                bodyY: 0.33,         // Misma posición Y que humano
                isCreature: true
            };
        default: // human
            return {
                headSize: 0.25,
                bodyHeight: 0.5,
                bodyWidth: 0.5,
                bodyY: 0.33,
                isCreature: false
            };
    }
}

/**
 * Crear sprite del jugador en una dirección específica
 */
function createPlayerSprite(TILE_SIZE, direction, skinColor, tunicColor, bodyProportions, hair) {
    return createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
        const { headSize, bodyHeight, bodyWidth, bodyY, isCreature, outfit = 'tunic', female } = bodyProportions;
        
        const headRadius = w * headSize;
        const bodyStartY = h * bodyY;
        const bodyW = w * bodyWidth;
        const bodyH = h * bodyHeight;
        const bodyX = (w - bodyW) / 2;
        
        // Dibujar cuerpo/túnica (o cuerpo sin túnica: ropa interior / desnudo)
        if (outfit !== 'tunic') {
            drawBareBody(ctx, bodyX, bodyStartY, bodyW, bodyH, skinColor, outfit === 'underwear', female, direction);
        } else if (isCreature) {
            drawRaggedTunic(ctx, bodyX, bodyStartY, bodyW, bodyH, tunicColor);
        } else {
            ctx.fillStyle = tunicColor;
            ctx.fillRect(bodyX, bodyStartY, bodyW, bodyH);
        }
        
        // Pelo que cae por detrás de la cabeza (melena, coleta, trenzas)
        if (hair) drawHairBack(ctx, w, h, headRadius, direction, hair);

        // Dibujar cabeza
        ctx.fillStyle = skinColor;
        ctx.beginPath();
        ctx.arc(w/2, h/4, headRadius, 0, Math.PI * 2);
        ctx.fill();
        
        // Pelo sobre la cabeza (flequillo / nuca) y ojos
        if (hair) drawHairTop(ctx, w, h, headRadius, direction, hair);
        if (direction !== 'up') drawEyes(ctx, w, h, direction);
        
        // Dibujar colmillos si es criatura
        if (isCreature) {
            drawCreatureFangs(ctx, w, h, direction);
        }
    });
}

/**
 * Mechones que asoman por debajo/detrás de la cabeza, según peinado y dirección.
 * Se dibujan antes que la cabeza para que la cara quede delante.
 */
function drawHairBack(ctx, w, h, r, direction, hair) {
    const cx = w / 2, cy = h / 4;
    ctx.fillStyle = hair.color;
    const back = direction === 'left' ? 1 : direction === 'right' ? -1 : 0; // lado de la nuca
    switch (hair.style) {
        case 'long': {
            const len = r * 2.1;
            if (direction === 'up') ctx.fillRect(cx - r, cy, r * 2, len);
            else if (back) ctx.fillRect(back > 0 ? cx : cx - r, cy - r * 0.3, r, len);
            else { ctx.fillRect(cx - r - 1, cy - r * 0.3, r * 0.55, len); ctx.fillRect(cx + r * 0.45 + 1, cy - r * 0.3, r * 0.55, len); }
            break;
        }
        case 'ponytail': {
            const tw = Math.max(2, r * 0.45);
            if (direction === 'up') ctx.fillRect(cx - tw / 2, cy, tw, r * 1.6);
            else if (back) ctx.fillRect(back > 0 ? cx + r * 0.7 : cx - r * 0.7 - tw, cy - r * 0.4, tw, r * 1.9);
            else ctx.fillRect(cx + r * 0.6, cy - r * 0.9, tw, r * 0.9); // asoma por un lado
            break;
        }
        case 'braids': {
            const bw = Math.max(2, r * 0.35);
            const xs = back ? [back > 0 ? cx + r * 0.4 : cx - r * 0.4 - bw] : [cx - r - bw * 0.4, cx + r - bw * 0.6];
            for (const x of xs) {
                ctx.fillStyle = hair.color;
                ctx.fillRect(x, cy - r * 0.2, bw, r * 2.2);
                ctx.fillStyle = 'rgba(0,0,0,0.25)'; // cruces de la trenza
                for (let y = cy + r * 0.2; y < cy + r * 2; y += Math.max(2, r * 0.45)) ctx.fillRect(x, y, bw, 1);
            }
            break;
        }
        default: break; // corto / calvo: nada por detrás
    }
}

/** Casquete de pelo sobre la cabeza: flequillo de frente, nuca de espaldas, media cabeza de lado */
function drawHairTop(ctx, w, h, r, direction, hair) {
    if (hair.style === 'bald') return;
    const cx = w / 2, cy = h / 4;
    if (hair.style === 'crest') return drawCrest(ctx, cx, cy, r, direction, hair);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 0.5, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = hair.color;
    if (hair.style === 'buzz') {
        // Rapado: capa fina pegada al cráneo, sin flequillo ni patillas
        ctx.globalAlpha = 0.7;
        if (direction === 'up') ctx.fillRect(cx - r - 1, cy - r - 1, r * 2 + 2, r * 1.7);
        else ctx.fillRect(cx - r - 1, cy - r - 1, r * 2 + 2, r * 0.4);
        if (direction === 'left') ctx.fillRect(cx + r * 0.4, cy - r, r, r * 0.9);
        if (direction === 'right') ctx.fillRect(cx - r * 1.4, cy - r, r, r * 0.9);
        ctx.restore();
        return;
    }
    if (direction === 'up') {
        ctx.fillRect(cx - r - 1, cy - r - 1, r * 2 + 2, r * 2 + 2); // de espaldas: toda la cabeza es pelo
    } else {
        ctx.fillRect(cx - r - 1, cy - r - 1, r * 2 + 2, r * 0.75); // flequillo por encima de los ojos
        if (direction === 'left') ctx.fillRect(cx + r * 0.25, cy - r, r, r * 1.3);
        if (direction === 'right') ctx.fillRect(cx - r * 1.25, cy - r, r, r * 1.3);
        if (direction === 'down') { ctx.fillRect(cx - r - 1, cy - r, r * 0.35, r * 1.2); ctx.fillRect(cx + r * 0.65 + 1, cy - r, r * 0.35, r * 1.2); }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; // brillo
    ctx.fillRect(cx - r * 0.5, cy - r * 0.85, r * 0.6, 1);
    ctx.restore();
}

/** Cresta: laterales rapados y una franja central de pelo en punta de la frente a la nuca */
function drawCrest(ctx, cx, cy, r, direction, hair) {
    ctx.save();
    ctx.fillStyle = hair.color;
    ctx.globalAlpha = 0.3; // laterales rapados (sombra de pelo)
    ctx.beginPath();
    ctx.arc(cx, cy, r + 0.5, 0, Math.PI * 2);
    ctx.clip();
    if (direction === 'up') ctx.fillRect(cx - r - 1, cy - r - 1, r * 2 + 2, r * 1.7);
    else ctx.fillRect(cx - r - 1, cy - r - 1, r * 2 + 2, r * 0.45);
    ctx.restore();
    ctx.fillStyle = hair.color;
    if (direction === 'left' || direction === 'right') {
        // De perfil: aleta de púas siguiendo el contorno superior de la cabeza
        const dir = direction === 'left' ? 1 : -1; // hacia la nuca
        ctx.lineWidth = Math.max(2, r * 0.45);
        ctx.strokeStyle = hair.color;
        ctx.beginPath();
        const a0 = dir > 0 ? -Math.PI * 0.75 : -Math.PI * 0.95, a1 = dir > 0 ? Math.PI * 0.05 : -Math.PI * 0.25;
        ctx.arc(cx, cy, r * 0.8, a0, a1);
        ctx.stroke();
        for (let i = 0; i < 5; i++) {
            const a = a0 + (a1 - a0) * (i + 0.5) / 5;
            const bx = cx + Math.cos(a) * r, by = cy + Math.sin(a) * r;
            const px = -Math.sin(a) * r * 0.2, py = Math.cos(a) * r * 0.2;
            ctx.beginPath();
            ctx.moveTo(bx - px, by - py);
            ctx.lineTo(cx + Math.cos(a) * r * 1.45, cy + Math.sin(a) * r * 1.45);
            ctx.lineTo(bx + px, by + py);
            ctx.fill();
        }
    } else {
        // De frente / espaldas: franja estrecha en el centro, con punta en la frente
        const bw = Math.max(3, r * 0.6);
        const len = direction === 'up' ? r * 1.9 : r * 0.55;
        ctx.fillRect(cx - bw / 2, cy - r, bw, len);
        if (direction !== 'up') {
            ctx.beginPath(); // pico sobre la frente
            ctx.moveTo(cx - bw / 2, cy - r + len);
            ctx.lineTo(cx, cy - r + len + r * 0.3);
            ctx.lineTo(cx + bw / 2, cy - r + len);
            ctx.fill();
        } else {
            ctx.fillStyle = 'rgba(0,0,0,0.25)'; // mechones de la cresta
            for (let y = cy - r + 2; y < cy - r + len; y += Math.max(2, r * 0.4)) ctx.fillRect(cx - bw / 2, y, bw, 1);
        }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; // brillo
    ctx.fillRect(cx - 0.5, cy - r + 1, 1, r * 0.3);
}

/**
 * Dibujar ojos según dirección
 */
function drawEyes(ctx, w, h, direction) {
    ctx.fillStyle = '#000';
    switch (direction) {
        case 'down':
            ctx.fillRect(w/2-3, h/4-1, 2, 2);
            ctx.fillRect(w/2+1, h/4-1, 2, 2);
            break;
        case 'up':
            ctx.fillRect(w/2-3, h/4-3, 2, 2);
            ctx.fillRect(w/2+1, h/4-3, 2, 2);
            break;
        case 'left':
            ctx.fillRect(w/2-5, h/4-1, 2, 2);
            ctx.fillRect(w/2-1, h/4-1, 2, 2);
            break;
        case 'right':
            ctx.fillRect(w/2-1, h/4-1, 2, 2);
            ctx.fillRect(w/2+3, h/4-1, 2, 2);
            break;
    }
}

/**
 * Cuerpo sin túnica: piel lisa (sin detalles anatómicos). Con ropa interior,
 * calzón en la cadera y, si es mujer, banda en el pecho.
 */
function drawBareBody(ctx, x, y, w, h, skin, underwear, female, direction) {
    ctx.fillStyle = skin;
    ctx.fillRect(x, y, w, h);
    // Sombra suave en el lado del cuerpo para que no sea un bloque plano
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    if (direction === 'left') ctx.fillRect(x, y, w * 0.15, h);
    else ctx.fillRect(x + w * 0.85, y, w * 0.15, h);
    if (!underwear) return;
    ctx.fillStyle = UNDERWEAR_HEX;
    ctx.fillRect(x, y + h * 0.62, w, h * 0.22);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x, y + h * 0.62, w, Math.max(1, h * 0.04));
    if (female) {
        ctx.fillStyle = UNDERWEAR_HEX;
        ctx.fillRect(x, y + h * 0.14, w, h * 0.16);
    }
}

/**
 * Dibujar túnica rasgada (para criaturas)
 */
function drawRaggedTunic(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h * 0.7);
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.7);
    const ragCount = 5;
    const ragWidth = w / ragCount;
    for (let i = 0; i <= ragCount; i++) {
        const ragX = x + i * ragWidth;
        const ragY = i % 2 === 0 ? y + h * 0.8 : y + h * 0.9;
        ctx.lineTo(ragX, ragY);
    }
    ctx.lineTo(x + w, y + h * 0.7);
    ctx.lineTo(x + w, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.fillRect(x, y + h * 0.65, w, 2);
}

/**
 * Dibujar colmillos de criatura
 */
function drawCreatureFangs(ctx, w, h, direction) {
    if (direction === 'up') return;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(w/2 - 4, h/4 + 3);
    ctx.lineTo(w/2 - 3, h/4 + 7);
    ctx.lineTo(w/2 - 5, h/4 + 3);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w/2 + 4, h/4 + 3);
    ctx.lineTo(w/2 + 3, h/4 + 7);
    ctx.lineTo(w/2 + 5, h/4 + 3);
    ctx.fill();
}
/** Sprite de un set (player/playerUp/playerLeft/playerRight) según hacia dónde mira */
export function spriteForFacing(spriteSet, facing) {
    if (!spriteSet) return null;
    const key = { up: 'playerUp', left: 'playerLeft', right: 'playerRight' }[facing];
    return (key && spriteSet[key]) || spriteSet.player || spriteSet.playerDown;
}
