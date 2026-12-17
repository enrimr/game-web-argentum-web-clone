/**
 * NPCSprites.js
 * Sprites para NPCs (Non-Player Characters) del juego
 */

import { drawBonfire } from '../../systems/Bonfire.js';
import { createSprite } from './SpriteCore.js';

export function generateNPCSprites(TILE_SIZE) {
    return {
        // Sprite genérico para NPC por defecto
        npc: createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
            // Cuerpo
            ctx.fillStyle = '#d97706';
            ctx.fillRect(w/4, h/3, w/2, h/2);
            // Cabeza
            ctx.fillStyle = '#fdba74';
            ctx.beginPath();
            ctx.arc(w/2, h/4, w/4, 0, Math.PI * 2);
            ctx.fill();
            // Ojos
            ctx.fillStyle = '#000';
            ctx.fillRect(w/2-4, h/4-1, 2, 2);
            ctx.fillRect(w/2+2, h/4-1, 2, 2);
            // Boca
            ctx.beginPath();
            ctx.moveTo(w/2-3, h/4+3);
            ctx.lineTo(w/2+3, h/4+3);
            ctx.stroke();
        }),

        npc_merchant: createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
            ctx.fillStyle = '#16a34a';
            ctx.fillRect(w/4, h/3, w/2, h/2);
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(w/2, h/4, w/4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#000';
            ctx.fillRect(w/2-4, h/4-2, 2, 2);
            ctx.fillRect(w/2+2, h/4-2, 2, 2);
            ctx.fillStyle = '#15803d';
            ctx.fillRect(w/2-6, h/4-6, 12, 3);
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(w/4-2, h/2+6, 4, 0, Math.PI * 2);
            ctx.fill();
        }),

        npc_blacksmith: createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
            ctx.fillStyle = '#6b7280';
            ctx.fillRect(w/4, h/3, w/2, h/2);
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(w/2, h/4, w/4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#000';
            ctx.fillRect(w/2-4, h/4-2, 2, 2);
            ctx.fillRect(w/2+2, h/4-2, 2, 2);
            ctx.fillStyle = '#9ca3af';
            ctx.fillRect(w/4-8, h/2, 4, h/3);
            ctx.fillStyle = '#374151';
            ctx.fillRect(w/4-10, h/2-2, 8, 4);
        }),

        // Hoguera (en el mapa se dibuja animada con drawBonfire; esta es la imagen fija)
        npc_bonfire: createSprite(TILE_SIZE, TILE_SIZE, (ctx, w) => drawBonfire(ctx, 0, 0, w, 0)),

        npc_healer: createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
            ctx.fillStyle = '#f3f4f6';
            ctx.fillRect(w/4, h/3, w/2, h/2);
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(w/2, h/4, w/4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#000';
            ctx.fillRect(w/2-4, h/4-2, 2, 2);
            ctx.fillRect(w/2+2, h/4-2, 2, 2);
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(w/2-1, h/2-4, 2, 10);
            ctx.fillRect(w/2-4, h/2-1, 8, 2);
        }),

        npc_banker: createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
            ctx.fillStyle = '#1f2937';
            ctx.fillRect(w/4, h/3, w/2, h/2);
            ctx.fillStyle = '#fef3c7';
            ctx.beginPath();
            ctx.arc(w/2, h/4, w/4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#000';
            ctx.fillRect(w/2-4, h/4-2, 2, 2);
            ctx.fillRect(w/2+2, h/4-2, 2, 2);
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(w/4-2, h/2+6, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#1f2937';
            ctx.fillRect(w/2-4, h/4-8, 8, 4);
            ctx.fillRect(w/2-6, h/4-4, 12, 2);
        }),

        npc_trainer: createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
            ctx.fillStyle = '#7c3aed';
            ctx.fillRect(w/4, h/3, w/2, h/2);
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(w/2, h/4, w/4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#000';
            ctx.fillRect(w/2-4, h/4-2, 2, 2);
            ctx.fillRect(w/2+2, h/4-2, 2, 2);
            ctx.fillStyle = '#9ca3af';
            ctx.fillRect(w/2-3, h/4+2, 6, 6);
            ctx.fillStyle = '#8b4513';
            ctx.fillRect(w/4-6, h/3, 2, h/2);
            ctx.fillStyle = '#a855f7';
            ctx.beginPath();
            ctx.arc(w/4-5, h/3-2, 3, 0, Math.PI * 2);
            ctx.fill();
        }),

        npc_alchemist: createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
            ctx.fillStyle = '#065f46';
            ctx.fillRect(w/4, h/3, w/2, h/2);
            ctx.fillStyle = '#d1d5db';
            ctx.beginPath();
            ctx.arc(w/2, h/4, w/4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#000';
            ctx.fillRect(w/2-4, h/4-2, 2, 2);
            ctx.fillRect(w/2+2, h/4-2, 2, 2);
            ctx.fillStyle = '#10b981';
            ctx.fillRect(w/4-4, h/2+4, 4, 6);
            ctx.fillStyle = '#92400e';
            ctx.fillRect(w/4-3, h/2+3, 2, 2);
        }),

        npc_guard: createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
            // Armadura plateada
            ctx.fillStyle = '#9ca3af';
            ctx.fillRect(w/4, h/3, w/2, h/2);
            // Cara (piel)
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(w/2, h/4, w/4, 0, Math.PI * 2);
            ctx.fill();
            // Ojos
            ctx.fillStyle = '#000';
            ctx.fillRect(w/2-4, h/4-2, 2, 2);
            ctx.fillRect(w/2+2, h/4-2, 2, 2);
            // Casco (gris oscuro)
            ctx.fillStyle = '#4b5563';
            ctx.fillRect(w/2-6, h/4-6, 12, 4);
            // Espada (plateada)
            ctx.fillStyle = '#d1d5db';
            ctx.fillRect(w/4-8, h/2, 2, h/3);
            // Empuñadura dorada
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(w/4-9, h/2-2, 4, 2);
            // Escudo (rojo con cruz blanca)
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(w/4+w/2+2, h/2, 6, 8);
            ctx.fillStyle = '#fff';
            ctx.fillRect(w/4+w/2+3, h/2+3, 4, 2);
            ctx.fillRect(w/4+w/2+4, h/2+2, 2, 4);
        }),

        npc_mage: createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
            // Túnica azul/morada de mago
            ctx.fillStyle = '#7c3aed';
            ctx.fillRect(w/4, h/3, w/2, h/2);
            // Cara (piel clara)
            ctx.fillStyle = '#fef3c7';
            ctx.beginPath();
            ctx.arc(w/2, h/4, w/4, 0, Math.PI * 2);
            ctx.fill();
            // Ojos
            ctx.fillStyle = '#000';
            ctx.fillRect(w/2-4, h/4-2, 2, 2);
            ctx.fillRect(w/2+2, h/4-2, 2, 2);
            // Barba blanca
            ctx.fillStyle = '#f9fafb';
            ctx.fillRect(w/2-2, h/4+4, 4, 4);
            // Capucha/Sombrero de mago
            ctx.fillStyle = '#4c1d95';
            ctx.beginPath();
            ctx.moveTo(w/2-8, h/4-2);
            ctx.lineTo(w/2+8, h/4-2);
            ctx.lineTo(w/2+6, h/4-8);
            ctx.lineTo(w/2-6, h/4-8);
            ctx.closePath();
            ctx.fill();
            // Bastón mágico
            ctx.fillStyle = '#92400e';
            ctx.fillRect(w/4-4, h/2, 2, h/3);
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(w/4-3, h/2-2, 3, 0, Math.PI * 2);
            ctx.fill();
            // Aura mágica (círculo tenue)
            ctx.strokeStyle = '#a855f7';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(w/2, h/2, w/2-2, 0, Math.PI * 2);
            ctx.stroke();
        }),

        // Comandante de la Legión Oscura: armadura negra, yelmo con cuernos, capa roja y hacha
        npc_dark_commander: createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
            // Capa roja oscura (detrás del cuerpo)
            ctx.fillStyle = '#7f1d1d';
            ctx.fillRect(w/4-2, h/3+2, w/2+4, h/2);
            // Armadura negra con hombreras
            ctx.fillStyle = '#1f2937';
            ctx.fillRect(w/4, h/3, w/2, h/2);
            ctx.fillStyle = '#374151';
            ctx.fillRect(w/4-3, h/3, 6, 5);
            ctx.fillRect(w*3/4-3, h/3, 6, 5);
            // Calavera roja en el pecho
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(w/2-2, h/2-1, 4, 4);
            // Yelmo cerrado
            ctx.fillStyle = '#111827';
            ctx.beginPath();
            ctx.arc(w/2, h/4, w/4, 0, Math.PI * 2);
            ctx.fill();
            // Cuernos
            ctx.fillStyle = '#d6d3d1';
            ctx.beginPath();
            ctx.moveTo(w/2-w/4+1, h/4-2); ctx.lineTo(w/2-w/4-3, h/4-9); ctx.lineTo(w/2-w/4+4, h/4-5);
            ctx.closePath(); ctx.fill();
            ctx.beginPath();
            ctx.moveTo(w/2+w/4-1, h/4-2); ctx.lineTo(w/2+w/4+3, h/4-9); ctx.lineTo(w/2+w/4-4, h/4-5);
            ctx.closePath(); ctx.fill();
            // Ojos rojos brillantes por la rendija del yelmo
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(w/2-4, h/4-1, 3, 2);
            ctx.fillRect(w/2+1, h/4-1, 3, 2);
            // Hacha de guerra
            ctx.fillStyle = '#78350f';
            ctx.fillRect(w/4-3, h/3, 2, h/2);
            ctx.fillStyle = '#6b7280';
            ctx.beginPath();
            ctx.moveTo(w/4-2, h/3); ctx.lineTo(w/4-8, h/3-3); ctx.lineTo(w/4-8, h/3+7); ctx.closePath();
            ctx.fill();
        }),

        // Heraldo del Caos: túnica a jirones verde/magenta, ojos dispares y orbe caótico
        npc_chaos_herald: createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
            // Aura irregular (puntas alternas)
            ctx.strokeStyle = '#d946ef';
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let i = 0; i <= 12; i++) {
                const a = (i / 12) * Math.PI * 2;
                const r = (i % 2 ? w/2-2 : w/2-6);
                const px = w/2 + Math.cos(a) * r, py = h/2 + Math.sin(a) * r;
                if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
            // Túnica partida en dos colores
            ctx.fillStyle = '#86198f';
            ctx.fillRect(w/4, h/3, w/4, h/2);
            ctx.fillStyle = '#15803d';
            ctx.fillRect(w/2, h/3, w/4, h/2);
            // Bajo a jirones
            ctx.fillStyle = '#4a044e';
            for (let i = 0; i < 4; i++) ctx.fillRect(w/4 + i * (w/8), h/3 + h/2, w/16, 3 + (i % 2) * 2);
            // Cara pálida
            ctx.fillStyle = '#e7e5e4';
            ctx.beginPath();
            ctx.arc(w/2, h/4, w/4, 0, Math.PI * 2);
            ctx.fill();
            // Ojos dispares (uno verde, otro magenta) y sonrisa torcida
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(w/2-5, h/4-3, 3, 3);
            ctx.fillStyle = '#e879f9';
            ctx.fillRect(w/2+2, h/4-1, 2, 2);
            ctx.strokeStyle = '#000';
            ctx.beginPath();
            ctx.moveTo(w/2-4, h/4+3); ctx.lineTo(w/2, h/4+5); ctx.lineTo(w/2+4, h/4+2);
            ctx.stroke();
            // Cresta de pelo en punta
            ctx.fillStyle = '#a21caf';
            ctx.beginPath();
            ctx.moveTo(w/2-6, h/4-4); ctx.lineTo(w/2-3, h/4-8); ctx.lineTo(w/2, h/4-5);
            ctx.lineTo(w/2+3, h/4-8); ctx.lineTo(w/2+6, h/4-4);
            ctx.closePath(); ctx.fill();
            // Orbe del caos en la mano
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.arc(w*3/4+3, h/2+2, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#7e22ce';
            ctx.fillRect(w*3/4+2, h/2+1, 2, 2);
        }),

        npc_carpenter: createSprite(TILE_SIZE, TILE_SIZE, (ctx, w, h) => {
            // Ropa de trabajo marrón
            ctx.fillStyle = '#92400e';
            ctx.fillRect(w/4, h/3, w/2, h/2);
            // Cara (piel)
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(w/2, h/4, w/4, 0, Math.PI * 2);
            ctx.fill();
            // Ojos
            ctx.fillStyle = '#000';
            ctx.fillRect(w/2-4, h/4-2, 2, 2);
            ctx.fillRect(w/2+2, h/4-2, 2, 2);
            // Bigote
            ctx.fillStyle = '#4b5563';
            ctx.fillRect(w/2-3, h/4+3, 6, 2);
            // Gorra de trabajo
            ctx.fillStyle = '#4b5563';
            ctx.fillRect(w/2-6, h/4-6, 12, 4);
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(w/2-4, h/4-4, 8, 2);
            // Herramientas (martillo)
            ctx.fillStyle = '#6b7280';
            ctx.fillRect(w/4-6, h/2, 4, 2);
            ctx.fillRect(w/4-4, h/2+2, 2, 6);
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(w/4-5, h/2-2, 3, 2);
            // Cinturón de herramientas
            ctx.fillStyle = '#8b4513';
            ctx.fillRect(w/4, h/3-2, w/2, 3);
            // Bolsillos con clavos
            ctx.fillStyle = '#374151';
            ctx.fillRect(w/4+2, h/3-1, 2, 2);
            ctx.fillRect(w/4+w/2-4, h/3-1, 2, 2);
        })
    };
}
