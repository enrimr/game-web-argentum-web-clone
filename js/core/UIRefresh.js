/**
 * UIRefresh.js
 * El bucle del juego refrescaba el HUD y reconstruía el inventario (DOM) en cada fotograma, y eso costaba
 * más que pintar el mapa. Aquí se decide si hace falta: al cambiar algo que muestran y, como red de
 * seguridad para cambios que no se detectan aquí, al menos cada UI_REFRESH_MS. Las llamadas explícitas a
 * updateUI() tras una acción siguen siendo inmediatas.
 */
export const UI_REFRESH_MS = 250;
let lastUISig = null, lastUIAt = -Infinity;
/** Firma barata de lo que el HUD/inventario muestran y cambia sin pasar por updateUI() explícito */
export function uiSignature(state) {
    const p = state.player || {};
    const inv = Array.isArray(p.inventory) ? p.inventory : [];
    let invSig = inv.length;
    for (const it of inv) invSig = `${invSig},${it ? `${it.type}:${it.quantity}` : '-'}`;
    const eq = p.equipped || {};
    return `${p.x},${p.y},${p.hp},${p.maxHp},${p.mana},${p.maxMana},${p.gold},${p.level},${p.experience ?? p.exp},${!!p.isGhost},${p.faction},${p.criminalStatus},${state.currentMap}|${invSig}|${eq.weapon},${eq.shield},${eq.body},${eq.head}`;
}
export function refreshUIIfChanged(timestamp, state, update) {
    const sig = uiSignature(state);
    if (sig === lastUISig && timestamp - lastUIAt < UI_REFRESH_MS && timestamp >= lastUIAt) return false;
    lastUISig = sig; lastUIAt = timestamp;
    update();
    return true;
}

