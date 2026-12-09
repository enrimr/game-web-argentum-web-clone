/**
 * Misión de bienvenida «Primeros pasos» (la lleva el servidor: calima-online-server/src/systems/Tutorial.js).
 * El servidor envía `quest_update` al entrar y en cada avance; aquí se guarda en gameState.tutorialQuest,
 * se pinta un recuadro sobre el mapa con el paso actual y se avisa en el chat al completar un paso.
 */
import { gameState } from '../state.js';

const COLLAPSED_KEY = 'calima.questTracker.collapsed';

function escapeHtml(text) {
    return String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function formatReward(reward) {
    if (!reward) return '';
    const parts = [];
    if (reward.gold) parts.push(`${reward.gold} oro`);
    if (reward.experience) parts.push(`${reward.experience} EXP`);
    return parts.join(' y ');
}

/** HTML del paso actual (lo usan el recuadro y la ventana de misiones) */
export function questStepHtml(quest, { withHint = true } = {}) {
    if (!quest) return '';
    if (quest.done || !quest.current) {
        return `<div class="quest-step-title">✅ ¡Misión completada!</div>
            <div class="quest-step-desc">Ya conoces lo básico. Explora el mundo, habla con los NPC y sube de nivel.</div>`;
    }
    const c = quest.current;
    const counter = c.count > 1 ? ` <span class="quest-step-count">${quest.progress}/${c.count}</span>` : '';
    return `<div class="quest-step-title">${escapeHtml(c.title)}${counter}</div>
        <div class="quest-step-desc">${escapeHtml(c.description)}</div>
        ${withHint && c.hint ? `<div class="quest-step-hint">💡 ${escapeHtml(c.hint)}</div>` : ''}
        <div class="quest-step-reward">Recompensa: ${escapeHtml(formatReward(c.reward))}</div>`;
}

function getTracker() {
    if (typeof document === 'undefined') return null;
    let el = document.getElementById('questTracker');
    if (el) return el;
    const host = document.querySelector('.main-game');
    if (!host) return null;
    el = document.createElement('div');
    el.id = 'questTracker';
    el.className = 'quest-tracker';
    el.setAttribute('role', 'status');
    try { if (localStorage.getItem(COLLAPSED_KEY) === '1') el.classList.add('collapsed'); } catch { /* sin localStorage */ }
    el.addEventListener('click', () => {
        el.classList.toggle('collapsed');
        try { localStorage.setItem(COLLAPSED_KEY, el.classList.contains('collapsed') ? '1' : '0'); } catch { /* sin localStorage */ }
    });
    host.appendChild(el);
    return el;
}

export function renderQuestTracker(quest = gameState.tutorialQuest) {
    const el = getTracker();
    if (!el) return;
    // Al terminar la misión el recuadro desaparece (sigue en la ventana de Misiones)
    if (!quest || quest.done) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = `<div class="quest-tracker-header">📜 ${escapeHtml(quest.name)}
            <span class="quest-tracker-steps">${quest.stepIndex + 1}/${quest.totalSteps}</span></div>
        <div class="quest-tracker-body">${questStepHtml(quest)}</div>`;
}

/**
 * Procesa un quest_update del servidor.
 * @param {object} data - tutorialSnapshot del servidor (+ completed/finished al completar un paso)
 * @param {function} addChatMessage - para avisar en el chat
 */
export function handleQuestUpdate(data, addChatMessage) {
    if (!data) return;
    const firstUpdate = !gameState.tutorialQuest;
    gameState.tutorialQuest = data;
    if (firstUpdate && !data.done && data.current && addChatMessage) {
        addChatMessage('system', `📜 Misión «${data.name}»: ${data.current.title}. ${data.current.hint || data.current.description}`);
    }
    if (data.completed && addChatMessage) {
        addChatMessage('system', `📜 ¡Paso completado: ${data.completed.title}! +${formatReward(data.completed.reward)}`);
        if (data.finished) {
            addChatMessage('system', `🏆 ¡Has completado la misión «${data.name}»!`);
        } else if (data.current) {
            addChatMessage('system', `📜 Siguiente: ${data.current.title}. ${data.current.description}`);
        }
    }
    renderQuestTracker(data);
}
