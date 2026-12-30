/**
 * Experience.js
 * Sistema de experiencia y subida de nivel
 */

import { gameState } from '../state.js';
import { CONFIG } from '../config.js';
import { addChatMessage, updateUI } from '../ui/UI.js';
import { applyLevelUpStats, expForNextLevel, applyClassExpModifier } from './OfflineBalance.js';

/**
 * Sube de nivel al jugador
 */
export function levelUp() {
    // Como el servidor: se conserva la experiencia sobrante
    const p = gameState.player;
    p.exp = Math.max(0, (p.exp || 0) - (p.expToNextLevel || 0));
    gameState.player.level++;
    // Como el servidor (models/Character.js levelUp): tabla de experiencia y subida de
    // atributos, vida y maná según la clase (CLASS_LEVEL_MODS)
    gameState.player.expToNextLevel = expForNextLevel(gameState.player.level);
    const { hp: hpIncrease, mana: manaIncrease } = applyLevelUpStats(gameState.player);
    gameState.player.hp = gameState.player.maxHp; // Full heal on level up
    gameState.player.mana = gameState.player.maxMana;
    
    // Otorgar 10 puntos de habilidad por nivel
    // (En el modo online los puntos los da el servidor con level_up)
    const skillPointsGained = 10;
    if (!gameState.isOnline) gameState.player.skillPoints = (gameState.player.skillPoints || 0) + skillPointsGained;

    addChatMessage('system', `🎉 ¡NIVEL ${gameState.player.level}! +${hpIncrease} HP máx, +${manaIncrease} Maná máx, +${skillPointsGained} puntos de habilidad`);
    updateUI(); // Update UI after leveling up
    // Online el sonido lo dispara el evento level_up del servidor (Game.js)
    if (!gameState.isOnline && typeof window !== 'undefined') {
        import('./AudioManager.js').then(({ audioManager }) => audioManager.playLevelUp()).catch(() => {});
    }
}

/**
 * Añade experiencia al jugador
 * @param {number} amount - Cantidad de experiencia a añadir
 */
export function addExp(amount) {
    // Modo local = online: modificador de experiencia por clase y tabla de niveles del servidor
    if (!gameState.isOnline) {
        amount = applyClassExpModifier(amount, gameState.player.class);
        gameState.player.expToNextLevel = expForNextLevel(gameState.player.level);
        if (gameState.player.level >= 50) return;
    }
    gameState.player.exp = (gameState.player.exp || 0) + amount;

    // Check for level up
    while (gameState.player.exp >= gameState.player.expToNextLevel && gameState.player.level < 50) {
        levelUp();
    }
}

/**
 * Verifica si el jugador debe subir de nivel
 */
export function checkLevelUp() {
    while (gameState.player.exp >= gameState.player.expToNextLevel) {
        levelUp();
    }
}