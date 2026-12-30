/**
 * Grupos (party), comercio seguro entre jugadores y banco.
 * La lógica vive en el servidor; aquí solo hay ventanas y comandos de chat:
 *   /party nombre · /party aceptar · /party rechazar · /party salir · /party echar nombre
 *   /comerciar nombre · /banco (junto a un banquero)
 */
import { gameState } from '../state.js';
import { ITEM_TYPES } from '../systems/ItemTypes.js';
import { inventoryFromServer, inventoryToServer, equipmentToServer } from '../systems/CharacterFormat.js';
import socketClient from '../api/SocketClient.js';
import { addChatMessage, updateUI } from './UI.js';
import { applyEquipmentRejected } from '../systems/EquipmentRules.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const itemLabel = (id) => `${ITEM_TYPES[id]?.icon || '📦'} ${esc(ITEM_TYPES[id]?.name || id)}`;
const send = (ev, data) => socketClient.send(ev, data);
const sys = (msg) => addChatMessage('system', msg);

let party = null;
let trade = null;          // último trade_state
let myOffer = { items: [], gold: 0 };
let bank = null;

function el(id, cls, html) {
    let n = document.getElementById(id);
    if (!n) {
        n = document.createElement('div');
        n.id = id;
        if (cls) n.className = cls;
        document.body.appendChild(n);
    }
    if (html !== undefined) n.innerHTML = html;
    return n;
}
const hide = (id) => document.getElementById(id)?.remove();

// ---------------- Grupo ----------------
function renderParty() {
    if (!party) return hide('party-frame');
    const me = socketClient.getSocketId();
    const rows = party.members.map(m => {
        const pct = m.maxHp ? Math.max(0, Math.min(100, Math.round((m.hp / m.maxHp) * 100))) : 0;
        const offline = m.online === false;
        const far = offline ? ' party-offline' : m.map !== gameState.currentMap ? ' party-far' : '';
        return `<div class="party-member${far}">
            <div class="party-name">${m.socketId === party.leader ? '👑 ' : ''}${esc(m.username)}${m.socketId === me ? ' (tú)' : ''} <span>Nv ${m.level}</span></div>
            <div class="party-bar"><div style="width:${pct}%;background:${m.isGhost ? '#777' : pct < 30 ? '#d33' : '#3a3'}"></div><span>${offline ? '💤 desconectado' : m.isGhost ? '👻' : `${m.hp}/${m.maxHp}`}</span></div>
        </div>`;
    }).join('');
    el('party-frame', 'social-panel', `<div class="party-title">👥 Grupo <button id="party-leave" title="Salir del grupo">✕</button></div>${rows}`);
    document.getElementById('party-leave').onclick = () => send('party_leave');
    placeParty();
}

// El panel de misiones comparte esquina con el grupo: si se pisan, el grupo va debajo
let questObserver = null;
function placeParty() {
    const f = document.getElementById('party-frame');
    if (!f) return;
    f.style.top = '';
    const q = document.querySelector('.quest-tracker');
    if (q && !questObserver && typeof ResizeObserver !== 'undefined') {
        questObserver = new ResizeObserver(() => placeParty());
        questObserver.observe(q);
        window.addEventListener('resize', placeParty);
    }
    if (!q || q.hidden || !q.getClientRects().length) return; // offsetParent es null si es fixed
    const a = f.getBoundingClientRect(), b = q.getBoundingClientRect();
    const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    if (overlap) f.style.top = `${Math.round(b.bottom + 6)}px`;
}

function showPrompt(id, text, onYes, onNo) {
    const n = el(id, 'social-panel social-prompt', `<div>${text}</div><div class="social-actions"><button class="ok">Aceptar</button><button class="no">Rechazar</button></div>`);
    n.querySelector('.ok').onclick = () => { hide(id); onYes(); };
    n.querySelector('.no').onclick = () => { hide(id); onNo(); };
    setTimeout(() => hide(id), 30000);
}

// ---------------- Objetos equipados ----------------
// Lo que llevas puesto sigue en el inventario: no se puede comerciar ni guardar en el banco.
const EQUIP_SLOTS = ['weapon', 'shield', 'head', 'body', 'boat', 'ring', 'amulet', 'belt'];
export function equippedUnits(type, equipped = gameState.player.equipped) {
    return EQUIP_SLOTS.filter(s => equipped?.[s] && equipped[s] === type).length;
}
const lockedLi = (it, n) => `<li class="equipped-lock" title="Quítatelo para poder usarlo aquí">🔒 ${itemLabel(it.type)}${n > 1 ? ` x${n}` : ''} <small>equipado</small></li>`;
const EQUIP_HINT = 'Lo que llevas puesto (🔒) no se puede comerciar ni guardar: quítatelo antes.';

// ---------------- Comercio ----------------
function offerList(offer, mine) {
    const items = offer.items.map((it, i) => `<li ${mine ? `data-rm="${i}"` : ''}>${itemLabel(it.itemId)} x${it.quantity}</li>`).join('');
    return `<ul class="trade-list">${items || '<li class="empty">Nada</li>'}</ul><div class="trade-gold-line">💰 ${offer.gold} oro</div>`;
}

function renderTrade() {
    if (!trade) return hide('p2p-trade');
    const inv = (gameState.player.inventory || []).map((it, i) => {
        const offered = myOffer.items.find(o => o.slot === i + 1)?.quantity || 0;
        const locked = Math.min(it.quantity, equippedUnits(it.type));
        const left = it.quantity - locked - offered;
        return (left > 0 ? `<li data-add="${i}">${itemLabel(it.type)} x${left}</li>` : '') + (locked ? lockedLi(it, locked) : '');
    }).join('');
    const n = el('p2p-trade', 'social-window', `
        <h3>🤝 Comercio con ${esc(trade.partnerUsername)}</h3>
        <div class="trade-cols">
            <div><h4>Tu oferta ${trade.myConfirmed ? '✅' : ''}</h4>${offerList(myOffer, true)}
                <label>Oro: <input id="p2p-gold" type="number" min="0" max="${gameState.player.gold || 0}" value="${myOffer.gold}"></label></div>
            <div><h4>${esc(trade.partnerUsername)} ofrece ${trade.theirConfirmed ? '✅' : ''}</h4>${offerList(trade.theirOffer, false)}</div>
        </div>
        <h4>Tu inventario <small>(toca para ofrecer 1)</small></h4>
        <ul class="trade-list trade-inv">${inv || '<li class="empty">Vacío</li>'}</ul>
        <p class="social-hint">Si alguien cambia su oferta, las dos confirmaciones se anulan. ${EQUIP_HINT}</p>
        <div class="social-actions"><button id="p2p-confirm" ${trade.myConfirmed ? 'disabled' : ''}>${trade.myConfirmed ? 'Esperando…' : 'Confirmar'}</button><button id="p2p-cancel" class="no">Cancelar</button></div>`);
    n.querySelectorAll('[data-add]').forEach(li => li.onclick = () => {
        const i = +li.dataset.add, it = gameState.player.inventory[i];
        const o = myOffer.items.find(x => x.slot === i + 1);
        if ((o?.quantity || 0) + 1 > it.quantity - equippedUnits(it.type)) return sys('🤝 No puedes ofrecer lo que llevas puesto');
        if (o) o.quantity++; else myOffer.items.push({ slot: i + 1, itemId: it.type, quantity: 1 });
        pushOffer();
    });
    n.querySelectorAll('[data-rm]').forEach(li => li.onclick = () => { myOffer.items.splice(+li.dataset.rm, 1); pushOffer(); });
    n.querySelector('#p2p-gold').onchange = (e) => {
        myOffer.gold = Math.max(0, Math.min(gameState.player.gold || 0, Math.floor(+e.target.value || 0)));
        pushOffer();
    };
    n.querySelector('#p2p-confirm').onclick = () => send('trade_confirm');
    n.querySelector('#p2p-cancel').onclick = () => send('trade_cancel');
}

function pushOffer() {
    flushInventory();
    send('trade_offer', myOffer);
}

// El servidor valida la oferta contra el inventario guardado: guardarlo antes
function flushInventory() {
    // El equipo también: el servidor bloquea lo que llevas puesto
    socketClient.updateStats({ gold: gameState.player.gold }, inventoryToServer(gameState.player.inventory), equipmentToServer(gameState.player.equipped));
}

// ---------------- Banco ----------------
export function openBank() {
    if (!gameState.isOnline) return sys('🏦 El banco solo está disponible jugando online');
    flushInventory();
    send('bank_open');
}

let bankPick = null;       // { kind: 'dep'|'wd', slot?, itemId, max } objeto elegido para elegir cantidad

function bankSend(kind, ref, quantity) {
    if (kind === 'dep') { flushInventory(); send('bank_op', { action: 'deposit', slot: ref, quantity }); }
    else send('bank_op', { action: 'withdraw', itemId: ref, quantity });
}

function bankPicker() {
    if (!bankPick) return '';
    const { kind, itemId, max } = bankPick;
    return `<div class="bank-pick">
        <div>${kind === 'dep' ? 'Guardar' : 'Sacar'} ${itemLabel(itemId)} <small>(máx. ${max})</small></div>
        <div class="social-actions">
            <button id="bank-q-minus" type="button">−</button>
            <input id="bank-q" type="number" min="1" max="${max}" value="${max}" inputmode="numeric">
            <button id="bank-q-plus" type="button">+</button>
            <button id="bank-q-half" type="button">½</button>
            <button id="bank-q-all" type="button">Todo</button>
        </div>
        <div class="social-actions"><button id="bank-q-ok">${kind === 'dep' ? 'Guardar' : 'Sacar'}</button><button id="bank-q-cancel" class="no">Cancelar</button></div>
    </div>`;
}

function renderBank() {
    if (!bank) { bankPick = null; return hide('bank-window'); }
    const inv = (gameState.player.inventory || []).map((it, i) => {
        const locked = Math.min(it.quantity, equippedUnits(it.type));
        const free = it.quantity - locked;
        return (free > 0 ? `<li data-dep="${i}">${itemLabel(it.type)} x${free}</li>` : '') + (locked ? lockedLi(it, locked) : '');
    }).join('');
    const stored = bank.items.map(it => `<li data-wd="${esc(it.itemId)}">${itemLabel(it.itemId)} x${it.quantity}</li>`).join('');
    // Si lo elegido ya no está (o ha cambiado la cantidad), se ajusta o se cierra el selector
    if (bankPick) {
        const max = bankPick.kind === 'dep'
            ? (() => { const it = gameState.player.inventory?.[bankPick.slot - 1]; return it && it.type === bankPick.itemId ? it.quantity - equippedUnits(it.type) : 0; })()
            : (bank.items.find(b => b.itemId === bankPick.itemId)?.quantity || 0);
        if (max > 0) bankPick.max = max; else bankPick = null;
    }
    const n = el('bank-window', 'social-window', `
        <h3>🏦 Banco <small>(el mismo en todas las ciudades)</small></h3>
        <div class="bank-gold">En el banco: <b>${bank.gold}</b> oro · Llevas: <b>${gameState.player.gold || 0}</b> oro</div>
        <div class="social-actions"><input id="bank-amount" type="number" min="1" placeholder="Cantidad de oro"><button id="bank-dep-gold">Depositar</button><button id="bank-wd-gold">Retirar</button></div>
        ${bankPicker()}
        <div class="trade-cols">
            <div><h4>Inventario <small>(toca para guardar)</small></h4><ul class="trade-list">${inv || '<li class="empty">Vacío</li>'}</ul></div>
            <div><h4>Banco <small>(toca para sacar)</small></h4><ul class="trade-list">${stored || '<li class="empty">Vacío</li>'}</ul></div>
        </div>
        <p class="social-hint">${EQUIP_HINT}</p>
        <div class="social-actions"><button id="bank-close" class="no">Cerrar</button></div>`);
    const pick = (p) => {
        if (p.max === 1) { bankPick = null; return bankSend(p.kind, p.kind === 'dep' ? p.slot : p.itemId, 1); }
        bankPick = p; renderBank();
        const q = n.querySelector('#bank-q'); q?.focus(); q?.select();
    };
    n.querySelectorAll('[data-dep]').forEach(li => li.onclick = () => {
        const i = +li.dataset.dep, it = gameState.player.inventory[i];
        const free = it.quantity - equippedUnits(it.type);
        if (free <= 0) return sys('🏦 Llevas puesto ese objeto: quítatelo antes de guardarlo');
        pick({ kind: 'dep', slot: i + 1, itemId: it.type, max: free });
    });
    n.querySelectorAll('[data-wd]').forEach(li => li.onclick = () => {
        const b = bank.items.find(x => x.itemId === li.dataset.wd);
        if (b) pick({ kind: 'wd', itemId: b.itemId, max: b.quantity });
    });
    if (bankPick) {
        const q = n.querySelector('#bank-q');
        const max = bankPick.max;
        const clamp = (v) => Math.max(1, Math.min(max, Math.floor(+v || 1)));
        const set = (v) => { q.value = clamp(v); };
        n.querySelector('#bank-q-minus').onclick = () => set(+q.value - 1);
        n.querySelector('#bank-q-plus').onclick = () => set(+q.value + 1);
        n.querySelector('#bank-q-half').onclick = () => set(Math.ceil(max / 2));
        n.querySelector('#bank-q-all').onclick = () => set(max);
        q.onchange = () => set(q.value);
        const ok = () => {
            const p = bankPick, quantity = clamp(q.value);
            bankPick = null;
            bankSend(p.kind, p.kind === 'dep' ? p.slot : p.itemId, quantity);
            renderBank();
        };
        n.querySelector('#bank-q-ok').onclick = ok;
        q.onkeydown = (e) => { if (e.key === 'Enter') ok(); };
        n.querySelector('#bank-q-cancel').onclick = () => { bankPick = null; renderBank(); };
    }
    const amount = () => Math.floor(+n.querySelector('#bank-amount').value || 0);
    n.querySelector('#bank-dep-gold').onclick = () => { flushInventory(); send('bank_op', { action: 'deposit_gold', amount: amount() }); };
    n.querySelector('#bank-wd-gold').onclick = () => send('bank_op', { action: 'withdraw_gold', amount: amount() });
    n.querySelector('#bank-close').onclick = () => { bank = null; renderBank(); };
}

// ---------------- Comandos de chat ----------------
export function handleSocialCommand(command, args) {
    if (!gameState.isOnline && ['/party', '/grupo', '/comerciar', '/trade', '/banco'].includes(command)) {
        sys('❌ Los grupos, el comercio y el banco solo funcionan online');
        return true;
    }
    const arg = args.join(' ').trim();
    switch (command) {
        case '/party': case '/grupo': {
            const [sub, ...rest] = args;
            const s = (sub || '').toLowerCase();
            if (!s) {
                sys(party ? `👥 Grupo: ${party.members.map(m => m.username).join(', ')}` : '👥 No estás en un grupo. Usa /party nombre para invitar');
                sys('/party nombre · /party aceptar · /party rechazar · /party salir · /party echar nombre · /g mensaje (chat de grupo en la pestaña Grupo)');
            } else if (s === 'aceptar' || s === 'accept') { hide('party-invite'); send('party_accept'); }
            else if (s === 'rechazar' || s === 'decline') { hide('party-invite'); send('party_decline'); }
            else if (s === 'salir' || s === 'leave') send('party_leave');
            else if (s === 'echar' || s === 'kick') send('party_kick', { username: rest.join(' ') });
            else send('party_invite', { username: arg });
            return true;
        }
        case '/comerciar': case '/trade':
            if (!arg) { sys('Uso: /comerciar nombre (tenéis que estar cerca)'); return true; }
            flushInventory();
            send('trade_request', { username: arg });
            return true;
        case '/banco':
            openBank();
            return true;
        default:
            return false;
    }
}

export function socialHelpLines() {
    return [
        '/party nombre - Invitar a tu grupo (experiencia repartida con los compañeros cercanos)',
        '/party salir - Dejar el grupo · /party echar nombre - Expulsar (líder)',
        '/comerciar nombre - Comercio seguro con un jugador cercano',
        '/banco - Abrir el banco (junto a un banquero)'
    ];
}

// ---------------- Eventos del servidor ----------------
let initialized = false;
export function initSocial() {
    if (initialized) return;
    initialized = true;
    injectStyles();

    socketClient.on('party_invite', (d) => {
        sys(`👥 ${d.fromUsername} te invita a su grupo (/party aceptar)`);
        showPrompt('party-invite', `👥 <b>${esc(d.fromUsername)}</b> te invita a su grupo`, () => send('party_accept'), () => send('party_decline'));
    });
    socketClient.on('party_update', (d) => { party = d; renderParty(); });
    socketClient.on('party_message', (d) => sys(`👥 ${d.message}`));

    socketClient.on('trade_request', (d) => {
        sys(`🤝 ${d.fromUsername} quiere comerciar contigo`);
        showPrompt('trade-invite', `🤝 <b>${esc(d.fromUsername)}</b> quiere comerciar contigo`, () => { flushInventory(); send('trade_accept'); }, () => send('trade_decline'));
    });
    socketClient.on('trade_pending', (d) => sys(`🤝 Petición de comercio enviada a ${d.targetUsername}`));
    socketClient.on('trade_error', (d) => sys(`❌ ${d.reason}`));
    socketClient.on('trade_state', (d) => {
        if (d.phase === 'open') myOffer = { items: [], gold: 0 };
        trade = d;
        myOffer = d.myOffer || myOffer;
        renderTrade();
    });
    socketClient.on('trade_closed', (d) => {
        trade = null; myOffer = { items: [], gold: 0 };
        renderTrade();
        sys(d.completed ? '🤝 ¡Comercio completado!' : `🤝 Comercio cancelado${d.reason ? `: ${d.reason}` : ''}`);
    });

    socketClient.on('bank_state', (d) => { bank = d; renderBank(); });
    socketClient.on('bank_error', (d) => sys(`🏦 ${d.reason}`));

    // El servidor no acepta parte del equipo (p. ej. placas en una clase que no puede llevarlas):
    // se quita de lo equipado para que la pantalla muestre lo mismo que guarda el servidor
    socketClient.on('equipment_rejected', (d) => {
        const removed = applyEquipmentRejected(gameState.player, d?.items);
        if (!removed.length) return;
        sys(`🛡️ ${d?.reason || 'Tu clase no puede llevar ese equipo'}: ${removed.map(id => ITEM_TYPES[id]?.name || id).join(', ')}`);
        updateUI();
    });

    // Inventario y oro autoritativos tras un comercio o una operación de banco
    socketClient.on('inventory_sync', (d) => {
        gameState.player.inventory = inventoryFromServer(d.inventory, id => !!ITEM_TYPES[id]);
        if (typeof d.gold === 'number') gameState.player.gold = d.gold;
        // Nada equipado que ya no esté en el inventario
        const eq = gameState.player.equipped || {};
        for (const s of EQUIP_SLOTS) if (eq[s] && !gameState.player.inventory.some(i => i.type === eq[s])) eq[s] = null;
        if (d.bank && bank) bank = d.bank;
        updateUI();
        if (trade) renderTrade();
        if (bank) renderBank();
    });
}

function injectStyles() {
    if (document.getElementById('social-styles')) return;
    const s = document.createElement('style');
    s.id = 'social-styles';
    s.textContent = `
    .social-panel{position:fixed;z-index:900;background:rgba(20,16,10,.9);color:#f3e6c4;border:1px solid #8a6d3b;border-radius:8px;padding:6px 8px;font:12px sans-serif}
    #party-frame{top:calc(env(safe-area-inset-top,0px) + 215px);left:calc(env(safe-area-inset-left,0px) + 8px);width:170px}
    @media (min-width:769px){#party-frame{top:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 12px)}}
    .party-title{font-weight:bold;display:flex;justify-content:space-between;margin-bottom:4px}
    .party-title button{background:none;border:0;color:#f3e6c4;cursor:pointer}
    .party-member{margin:3px 0}.party-far{opacity:.55}.party-name span{opacity:.7;font-size:10px}
    .party-bar{position:relative;height:12px;background:#311;border-radius:3px;overflow:hidden}
    .party-bar div{height:100%}.party-bar span{position:absolute;inset:0;text-align:center;font-size:10px;line-height:12px;color:#fff;text-shadow:0 0 2px #000}
    .social-prompt{z-index:1000;top:30%;left:50%;transform:translateX(-50%);padding:12px;font-size:14px;text-align:center;max-width:90vw}
    .social-window{position:fixed;z-index:950;top:50%;left:50%;transform:translate(-50%,-50%);width:min(520px,94vw);max-height:86vh;overflow:auto;background:rgba(25,20,12,.97);color:#f3e6c4;border:2px solid #8a6d3b;border-radius:10px;padding:12px;font:13px sans-serif;box-sizing:border-box}
    .social-window h3{margin:0 0 8px}.social-window h4{margin:8px 0 4px;font-size:13px}
    .trade-cols{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .trade-list{list-style:none;margin:0;padding:0;max-height:160px;overflow:auto}
    .trade-list li{padding:5px 6px;margin:2px 0;background:rgba(255,255,255,.07);border-radius:4px;cursor:pointer;word-break:break-word}
    .trade-list li.empty{cursor:default;opacity:.5}.trade-list li.equipped-lock{cursor:not-allowed;opacity:.55;background:rgba(255,255,255,.03)}.party-offline{opacity:.5}
    .trade-inv{display:grid;grid-template-columns:1fr 1fr;gap:2px;max-height:180px}
    .social-actions{display:flex;gap:8px;justify-content:center;margin-top:8px;flex-wrap:wrap}
    .social-actions input,.social-window input{width:110px;padding:5px;background:#120e08;color:#f3e6c4;border:1px solid #8a6d3b;border-radius:4px}
    .social-window button,.social-prompt button{padding:7px 14px;border-radius:5px;border:1px solid #8a6d3b;background:#3d6b2a;color:#fff;cursor:pointer;font-size:13px}
    .social-window button.no,.social-prompt button.no{background:#6b2a2a}
    .social-window button:disabled{opacity:.6}
    .social-hint{font-size:11px;opacity:.7;margin:6px 0 0}.bank-gold{margin-bottom:4px}
    .bank-pick{margin:8px 0;padding:8px;border:1px solid #c9a45c;border-radius:6px;background:rgba(201,164,92,.12);text-align:center}
    .bank-pick #bank-q{width:64px;text-align:center}.bank-pick button{min-width:40px}`;
    document.head.appendChild(s);
}
