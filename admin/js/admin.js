/**
 * Admin Dashboard - Calima Online
 * Panel de administración completo
 */

import { sessionKeys } from '../../js/core/ServerList.js';
import { ITEM_TYPES } from '../../js/systems/ItemTypes.js';
import { SPELLS } from '../../js/systems/SpellTypes.js';
import { initBotsAdmin, loadBots } from './adminBots.js';
import { initPvpEventAdmin, loadPvpEvent } from './adminPvpEvent.js';
import { loadRecordings } from './adminRecordings.js';
import { initBalanceAdmin, loadBalance } from './adminBalance.js';
import { initContentAdmin, loadContent } from './adminContent.js';
import { initWorldAdmin, loadWorld } from './adminWorld.js';
import { initWatchAdmin, loadWatch } from './adminWatch.js';
import { itemIcon, spellIcon, uiIcon, characterIcon, npcInstanceIcon, hydrateIcons, RACE_KEYS } from './adminIcons.js';

// Configuración
// Usar la URL de la API desde las variables de entorno
const API_URL = window.ENV?.API_URL || 'http://localhost:3000/api';
// Sesión guardada por servidor (misma clave que el juego para este servidor)
const AUTH_TOKEN_KEY = sessionKeys(API_URL).token;
let currentUser = null;

// Versiones de sprite de personaje (mismo registro que js/graphics/sprites/versions/index.js y el servidor)
const SPRITE_VERSION_OPTIONS = [
    ['', 'Actual (propuesta 5)'],
    ['v3', 'v3 · dic 2026 (píxeles, antes de la propuesta 5)'],
    ['v2', 'v2 · 28 ene 2026 (simplificado, sin pelo)'],
    ['v1', 'v1 · 27 ene 2026 (primeros sprites personalizados)'],
];

// Peinados (mismo orden numérico que HAIR_STYLE_BY_NUMBER en CustomCharacterSprites.js y el servidor)
const HAIR_STYLE_OPTIONS = [[1, 'Corto'], [2, 'Largo'], [3, 'Calvo'], [4, 'Coleta'], [5, 'Trenzas'], [6, 'Rapado'], [7, 'Cresta']];

// Log para debugging
console.log('Admin Panel - Using API_URL:', API_URL);
let currentToken = null;
let currentSection = 'stats';

// Estado del filtro de personajes
let currentCharacterFilter = {
    userId: null,
    username: null
};

// Inicializar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    hydrateIcons();
    initAdminDashboard();
});

/**
 * Inicializar el dashboard
 */
function initAdminDashboard() {
    initBotsAdmin({ apiUrl: () => API_URL, token: () => currentToken, notify: showNotification, showModal });
    initPvpEventAdmin({ apiUrl: () => API_URL, token: () => currentToken, notify: showNotification });
    initBalanceAdmin({ apiUrl: () => API_URL, token: () => currentToken });
    initContentAdmin({ apiUrl: () => API_URL, token: () => currentToken, notify: showNotification });
    initWorldAdmin({ apiUrl: () => API_URL, token: () => currentToken });
    initWatchAdmin({ apiUrl: () => API_URL, token: () => currentToken });
    // Verificar si ya hay sesión activa
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) {
        verifyTokenAndLoadDashboard(token);
    }

    // Event listeners
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);
    document.getElementById('logoutBtnMobile')?.addEventListener('click', handleLogout);
    document.getElementById('refreshBtn').addEventListener('click', refreshCurrentSection);

    // Navegación
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const section = item.dataset.section;
            navigateToSection(section);
        });
    });
}

/**
 * Manejar login
 */
async function handleLogin(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const spinner = document.getElementById('loginSpinner');
    const btnText = document.getElementById('loginBtnText');
    const errorDiv = document.getElementById('loginError');

    // Ocultar error previo
    errorDiv.style.display = 'none';

    // Mostrar spinner
    spinner.style.display = 'inline-block';
    btnText.textContent = 'Iniciando sesión...';

    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (data.success) {
            // Verificar que sea admin o moderator
            if (data.data.role !== 'admin' && data.data.role !== 'moderator') {
                errorDiv.textContent = 'No tienes permisos para acceder al panel de administración';
                errorDiv.style.display = 'block';
                return;
            }

            currentToken = data.data.token;
            currentUser = {
                username: data.data.username,
                role: data.data.role,
                userId: data.data.userId
            };

            localStorage.setItem(AUTH_TOKEN_KEY, currentToken);
            localStorage.setItem('adminUser', JSON.stringify(currentUser));

            showDashboard();
        } else {
            errorDiv.textContent = data.message || 'Error al iniciar sesión';
            errorDiv.style.display = 'block';
        }
    } catch (error) {
        console.error('Error en login:', error);
        errorDiv.textContent = 'Error de conexión con el servidor';
        errorDiv.style.display = 'block';
    } finally {
        spinner.style.display = 'none';
        btnText.textContent = 'Iniciar Sesión';
    }
}

/**
 * Verificar token y cargar dashboard
 */
async function verifyTokenAndLoadDashboard(token) {
    try {
        const response = await fetch(`${API_URL}/auth/verify-token`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (data.success && (data.data.role === 'admin' || data.data.role === 'moderator')) {
            currentToken = token;
            currentUser = data.data;
            showDashboard();
        } else {
            localStorage.removeItem(AUTH_TOKEN_KEY);
            localStorage.removeItem('adminUser');
        }
    } catch (error) {
        console.error('Error verificando token:', error);
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem('adminUser');
    }
}

/**
 * Mostrar dashboard
 */
function showDashboard() {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('dashboard').style.display = 'flex';
    document.getElementById('adminUsername').textContent = currentUser.username;

    // Cargar sección inicial
    loadStats();
}

/**
 * Manejar logout
 */
function handleLogout() {
    currentToken = null;
    currentUser = null;
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem('adminUser');

    document.getElementById('dashboard').style.display = 'none';
    document.getElementById('loginScreen').style.display = 'flex';
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
}

/**
 * Navegar a una sección
 */
function navigateToSection(section) {
    currentSection = section;

    // Actualizar nav items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.section === section) {
            item.classList.add('active');
        }
    });

    // Ocultar todas las secciones
    document.querySelectorAll('.content-section').forEach(sec => {
        sec.classList.remove('active');
    });

    // Mostrar sección seleccionada
    document.getElementById(`${section}Section`).classList.add('active');

    window.scrollTo(0, 0);

    // Actualizar título
    const titles = {
        stats: 'Estadísticas del Servidor',
        users: 'Gestión de Usuarios',
        characters: 'Gestión de Personajes',
        online: 'Jugadores Online',
        npcs: 'NPCs Activos',
        world: 'Mundo: mapas y criaturas',
        watch: 'Ver: lo que ve un jugador, criatura o NPC',
        bots: 'Bots del Multijugador',
        pvpEvent: 'Evento Todos contra Todos',
        recordings: 'Grabaciones de partidas',
        balance: 'Balanceo de combate',
        content: 'Contenido del juego (base de datos)',
        maintenance: 'Mantenimiento del Servidor',
    };
    document.getElementById('sectionTitle').innerHTML = `${uiIcon(section, 24)} ${titles[section]}`;

    // Cargar datos de la sección
    switch (section) {
        case 'stats':
            loadStats();
            break;
        case 'users':
            loadUsers();
            break;
        case 'characters':
            // Cargar con el filtro actual si existe
            loadCharacters(1, currentCharacterFilter.userId);
            break;
        case 'online':
            loadOnlinePlayers();
            break;
        case 'npcs':
            loadNPCs();
            break;
        case 'bots':
            loadBots();
            break;
        case 'pvpEvent':
            loadPvpEvent();
            break;
        case 'recordings':
            loadRecordings();
            break;
        case 'balance':
            loadBalance();
            break;
        case 'content':
            loadContent();
            break;
        case 'world':
            loadWorld();
            break;
        case 'watch':
            loadWatch();
            break;
        case 'maintenance':
            loadMaintenanceStats();
            break;
    }
}

/**
 * Refrescar sección actual
 */
function refreshCurrentSection() {
    navigateToSection(currentSection);
}

/**
 * Cargar estadísticas
 */
async function loadStats() {
    try {
        const response = await fetch(`${API_URL}/admin/stats`, {
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });

        const data = await response.json();

        if (data.success) {
            displayStats(data.stats);
        } else {
            showNotification('Error al cargar estadísticas: ' + data.message, 'error');
        }
    } catch (error) {
        console.error('Error cargando stats:', error);
        showNotification('Error de conexión', 'error');
    }
}

/**
 * Mostrar estadísticas
 */
function displayStats(stats) {
    // Stats generales
    document.getElementById('totalUsers').textContent = stats.users.total;
    document.getElementById('activeUsers').textContent = stats.users.active;
    document.getElementById('totalCharacters').textContent = stats.characters.total;
    document.getElementById('onlineNow').textContent = stats.characters.online;

    // Rankings
    const topLevel = document.getElementById('topLevel');
    topLevel.innerHTML = stats.rankings.topLevel.slice(0, 10).map((char, i) => `
        <div class="ranking-item">
            <span class="rank">${i + 1}</span>
            <span class="name">${char.name}</span>
            <span class="value">Lv.${char.stats.level}</span>
        </div>
    `).join('');

    const topGold = document.getElementById('topGold');
    topGold.innerHTML = stats.rankings.topGold.slice(0, 10).map((char, i) => `
        <div class="ranking-item">
            <span class="rank">${i + 1}</span>
            <span class="name">${char.name}</span>
            <span class="value">${char.stats.gold.toLocaleString()} ${uiIcon('gold', 16)}</span>
        </div>
    `).join('');

    // Server info
    const uptime = Math.floor(stats.server.uptime);
    const hours = Math.floor(uptime / 3600);
    const minutes = Math.floor((uptime % 3600) / 60);
    const seconds = uptime % 60;
    document.getElementById('serverUptime').textContent = `${hours}h ${minutes}m ${seconds}s`;
    
    const now = new Date();
    document.getElementById('lastUpdate').textContent = now.toLocaleTimeString('es-ES');
}

/**
 * Cargar usuarios
 */
async function loadUsers(page = 1) {
    const tbody = document.getElementById('usersTableBody');
    tbody.innerHTML = '<tr><td colspan="6" class="loading">Cargando usuarios...</td></tr>';

    try {
        const response = await fetch(`${API_URL}/admin/users?page=${page}`, {
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });

        const data = await response.json();

        if (data.success) {
            displayUsers(data.users);
            displayPagination('usersPagination', data.pagination, loadUsers);
        } else {
            tbody.innerHTML = `<tr><td colspan="6" class="error">Error: ${data.message}</td></tr>`;
        }
    } catch (error) {
        console.error('Error cargando usuarios:', error);
        tbody.innerHTML = '<tr><td colspan="6" class="error">Error de conexión</td></tr>';
    }
}

/**
 * Mostrar usuarios en la tabla
 */
function displayUsers(users) {
    const tbody = document.getElementById('usersTableBody');
    
    if (users.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="loading">No hay usuarios</td></tr>';
        return;
    }

    tbody.innerHTML = users.map(user => `
        <tr>
            <td class="cell-title" data-label="Usuario"><strong>${escapeHtml(user.username)}</strong></td>
            <td data-label="Email" class="cell-wrap">${escapeHtml(user.email)}</td>
            <td data-label="Rol"><span class="badge badge-${user.role}">${user.role}</span></td>
            <td data-label="Estado">
                ${user.isBanned 
                    ? '<span class="badge badge-banned">Baneado</span>' 
                    : user.isActive 
                        ? '<span class="badge badge-active">Activo</span>'
                        : '<span class="badge badge-inactive">Inactivo</span>'
                }
            </td>
            <td data-label="Último login">${user.lastLogin ? new Date(user.lastLogin).toLocaleDateString('es-ES') : 'Nunca'}</td>
            <td class="cell-actions">
                <button class="btn btn-sm btn-primary" onclick="viewUserCharacters('${user._id}', '${user.username}')" title="Ver personajes">Ver</button>
                <button class="btn btn-sm btn-warning" onclick="editUser('${user._id}')">Editar</button>
                ${!user.isBanned 
                    ? `<button class="btn btn-sm btn-danger" onclick="banUser('${user._id}', '${user.username}')">Banear</button>`
                    : `<button class="btn btn-sm btn-success" onclick="unbanUser('${user._id}', '${user.username}')">Desbanear</button>`
                }
            </td>
        </tr>
    `).join('');
}

/**
 * Ver personajes de un usuario específico
 */
window.viewUserCharacters = function(userId, username) {
    // Guardar info del usuario en el filtro
    currentCharacterFilter.userId = userId;
    currentCharacterFilter.username = username;
    
    // Navegar a la sección de personajes con el filtro aplicado
    navigateToSection('characters');
};

/**
 * Cargar personajes (todos o filtrados por usuario)
 */
async function loadCharacters(page = 1, userId = null) {
    const tbody = document.getElementById('charactersTableBody');
    tbody.innerHTML = '<tr><td colspan="8" class="loading">Cargando personajes...</td></tr>';

    // Actualizar filtro si se proporciona
    if (userId !== undefined) {
        currentCharacterFilter.userId = userId;
    }

    // Construir URL con filtro si existe
    let url = `${API_URL}/admin/characters?page=${page}`;
    if (currentCharacterFilter.userId) {
        url += `&userId=${currentCharacterFilter.userId}`;
    }

    try {
        const response = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });

        const data = await response.json();

        if (data.success) {
            displayCharacters(data.data);
            displayPagination('charactersPagination', data.pagination, (p) => loadCharacters(p, currentCharacterFilter.userId));
            
            // Mostrar/ocultar banner de filtro
            updateCharacterFilterBanner();
        } else {
            tbody.innerHTML = `<tr><td colspan="8" class="error">Error: ${data.message}</td></tr>`;
        }
    } catch (error) {
        console.error('Error cargando personajes:', error);
        tbody.innerHTML = '<tr><td colspan="8" class="error">Error de conexión</td></tr>';
    }
}

/**
 * Actualizar banner de filtro de personajes
 */
function updateCharacterFilterBanner() {
    let existingBanner = document.getElementById('characterFilterBanner');
    
    if (currentCharacterFilter.userId && currentCharacterFilter.username) {
        if (!existingBanner) {
            existingBanner = document.createElement('div');
            existingBanner.id = 'characterFilterBanner';
            existingBanner.className = 'filter-banner';
            
            const toolbar = document.querySelector('#charactersSection .section-toolbar');
            toolbar.parentNode.insertBefore(existingBanner, toolbar.nextSibling);
        }
        
        existingBanner.innerHTML = `
            <span>Mostrando personajes de: <strong>${currentCharacterFilter.username}</strong></span>
            <button onclick="clearCharacterFilter()" class="btn btn-sm" style="background: rgba(255,255,255,0.2); color: white;">
                Limpiar Filtro
            </button>
        `;
    } else {
        if (existingBanner) {
            existingBanner.remove();
        }
    }
}

/**
 * Limpiar filtro de personajes
 */
window.clearCharacterFilter = function() {
    currentCharacterFilter = { userId: null, username: null };
    loadCharacters(1);
};

/**
 * Mostrar personajes en la tabla
 */
function displayCharacters(characters) {
    const tbody = document.getElementById('charactersTableBody');
    
    if (characters.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="loading">No hay personajes</td></tr>';
        return;
    }

    tbody.innerHTML = characters.map(char => `
        <tr>
            <td class="cell-title" data-label="Nombre"><strong>${char.name}</strong></td>
            <td data-label="Clase">${char.class}</td>
            <td data-label="Nivel">${char.stats.level}</td>
            <td data-label="HP">${char.stats.hp}/${char.stats.maxHp}</td>
            <td data-label="Oro">${char.stats.gold.toLocaleString()} ${uiIcon('gold', 16)}</td>
            <td data-label="Estado">
                ${char.state.isOnline 
                    ? '<span class="badge badge-online">Online</span>' 
                    : char.stats.hp === 0 
                        ? '<span class="badge badge-ghost">Fantasma</span>'
                        : '<span class="badge badge-offline">Offline</span>'
                }
            </td>
            <td class="cell-actions">
                <button class="btn btn-sm btn-primary" onclick="viewCharacter('${char._id}')">Ver</button>
                <button class="btn btn-sm btn-warning" onclick="editCharacter('${char._id}')">Editar</button>
            </td>
        </tr>
    `).join('');
}

/**
 * Cargar jugadores online
 */
async function loadOnlinePlayers() {
    const grid = document.getElementById('onlinePlayersGrid');
    grid.innerHTML = '<div class="loading-card">Cargando jugadores online...</div>';

    try {
        const response = await fetch(`${API_URL}/admin/stats`, {
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });

        const data = await response.json();

        if (data.success) {
            displayOnlinePlayers(data.stats.online.players);
        } else {
            grid.innerHTML = `<div class="loading-card">Error: ${data.message}</div>`;
        }
    } catch (error) {
        console.error('Error cargando jugadores online:', error);
        grid.innerHTML = '<div class="loading-card">Error de conexión</div>';
    }
}

/**
 * Mostrar jugadores online
 */
function displayOnlinePlayers(players) {
    const grid = document.getElementById('onlinePlayersGrid');
    
    if (players.length === 0) {
        grid.innerHTML = '<div class="loading-card">No hay jugadores online</div>';
        return;
    }

    grid.innerHTML = players.map(player => {
        // Solo hacer clickable si tiene characterId
        const isClickable = player.characterId && player.characterId !== 'undefined';
        const clickHandler = isClickable ? `onclick="viewCharacter('${player.characterId}')"` : '';
        const cursorStyle = isClickable ? 'cursor: pointer;' : 'cursor: default;';
        const hoverEffects = isClickable 
            ? `onmouseover="this.style.transform='translateY(-4px)'; this.style.boxShadow='0 8px 20px rgba(102, 126, 234, 0.3)';"
               onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='';"`
            : '';
        
        return `
            <div class="online-player-card ${player.isGhost ? 'ghost' : ''}" 
                 ${clickHandler}
                 style="${cursorStyle} transition: transform 0.2s, box-shadow 0.2s;"
                 ${hoverEffects}>
                <h4>${player.username} ${uiIcon(player.isGhost ? 'dead' : 'alive', 18)}</h4>
                <div class="player-details">
                    <p><strong>Nivel:</strong> ${player.level}</p>
                    <p><strong>Mapa:</strong> ${player.map}</p>
                    <p><strong>HP:</strong> ${player.hp}/${player.maxHp}</p>
                    <p><strong>Facción:</strong> ${player.faction}</p>
                    <p><strong>Estado:</strong> ${player.isGhost ? 'Fantasma' : 'Vivo'}</p>
                </div>
                ${isClickable ? `
                    <div style="text-align: center; margin-top: 10px;">
                        <button type="button" class="btn btn-primary btn-watch" onclick="event.stopPropagation(); watchEntity('player', '${player.characterId}')">Ver lo que ve</button>
                    </div>
                    <div style="text-align: center; margin-top: 10px; padding-top: 10px; border-top: 1px solid #e2e8f0;">
                        <small style="color: #667eea;">Click para ver detalles completos</small>
                    </div>
                ` : `
                    <div style="text-align: center; margin-top: 10px; padding-top: 10px; border-top: 1px solid #e2e8f0;">
                        <small style="color: #a0aec0;">Reconectarse para ver detalles</small>
                    </div>
                `}
            </div>
        `;
    }).join('');
}

/**
 * Mostrar paginación
 */
function displayPagination(containerId, pagination, loadFunction) {
    const container = document.getElementById(containerId);
    
    if (!pagination || pagination.pages <= 1) {
        container.innerHTML = '';
        return;
    }

    let html = '';
    
    // Botón anterior
    html += `<button ${pagination.page === 1 ? 'disabled' : ''} onclick="window.loadPage(${pagination.page - 1})">← Anterior</button>`;
    
    // Páginas
    for (let i = 1; i <= Math.min(pagination.pages, 5); i++) {
        html += `<button class="${i === pagination.page ? 'active' : ''}" onclick="window.loadPage(${i})">${i}</button>`;
    }
    
    // Botón siguiente
    html += `<button ${pagination.page === pagination.pages ? 'disabled' : ''} onclick="window.loadPage(${pagination.page + 1})">Siguiente →</button>`;
    
    container.innerHTML = html;
    
    // Hacer la función global temporalmente
    window.loadPage = loadFunction;
}

/**
 * Mostrar notificación
 */
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    
    const icon = {
        success: uiIcon('alive', 22),
        error: uiIcon('dead', 22),
        info: uiIcon('stats', 22)
    }[type] || '';
    
    notification.innerHTML = `
        <span class="notification-icon">${icon}</span>
        <span>${message}</span>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => notification.classList.add('show'), 10);
    
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

/**
 * Banear usuario
 */
window.banUser = async function(userId, username) {
    if (!confirm(`¿Estás seguro de que quieres banear a ${username}?`)) {
        return;
    }

    const reason = prompt('Razón del ban:');
    if (!reason) return;

    try {
        const response = await fetch(`${API_URL}/admin/users/${userId}/ban`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${currentToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                isBanned: true,
                banReason: reason
            })
        });

        const data = await response.json();

        if (data.success) {
            showNotification(`Usuario ${username} baneado exitosamente`, 'success');
            loadUsers();
        } else {
            showNotification('Error al banear usuario: ' + data.message, 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showNotification('Error de conexión', 'error');
    }
};

/**
 * Desbanear usuario
 */
window.unbanUser = async function(userId, username) {
    if (!confirm(`¿Estás seguro de que quieres desbanear a ${username}?`)) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/admin/users/${userId}/ban`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${currentToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                isBanned: false
            })
        });

        const data = await response.json();

        if (data.success) {
            showNotification(`Usuario ${username} desbaneado exitosamente`, 'success');
            loadUsers();
        } else {
            showNotification('Error al desbanear usuario: ' + data.message, 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showNotification('Error de conexión', 'error');
    }
};

/**
 * Editar usuario
 */
window.editUser = async function(userId) {
    try {
        // Obtener datos del usuario
        const response = await fetch(`${API_URL}/admin/users?page=1&limit=100`, {
            headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        
        const data = await response.json();
        const user = data.users.find(u => u._id === userId);
        
        if (!user) {
            showNotification('Usuario no encontrado', 'error');
            return;
        }

        showEditUserModal(user);
    } catch (error) {
        console.error('Error:', error);
        showNotification('Error al cargar usuario', 'error');
    }
};

/**
 * Mostrar modal de edición de usuario
 */
function showEditUserModal(user) {
    const modal = document.getElementById('modalContent');
    modal.innerHTML = `
        <h2>Editar Usuario: ${user.username}</h2>
        <form id="editUserForm">
            <div class="form-group">
                <label>Email</label>
                <input type="email" id="editEmail" value="${escapeHtml(user.email)}" required>
            </div>
            <div class="form-group">
                <label>Rol</label>
                <select id="editRole">
                    <option value="player" ${user.role === 'player' ? 'selected' : ''}>Player</option>
                    <option value="moderator" ${user.role === 'moderator' ? 'selected' : ''}>Moderator</option>
                    <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
                </select>
            </div>
            <div class="form-group">
                <label>
                    <input type="checkbox" id="editIsActive" ${user.isActive ? 'checked' : ''}>
                    Cuenta activa
                </label>
            </div>
            <div class="modal-actions">
                <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancelar</button>
                <button type="submit" class="btn btn-primary">Guardar Cambios</button>
            </div>
        </form>
    `;

    document.getElementById('editUserForm').addEventListener('submit', (e) => {
        e.preventDefault();
        saveUserChanges(user._id);
    });

    showModal();
}

/**
 * Guardar cambios de usuario
 */
async function saveUserChanges(userId) {
    const email = document.getElementById('editEmail').value;
    const role = document.getElementById('editRole').value;
    const isActive = document.getElementById('editIsActive').checked;

    try {
        const response = await fetch(`${API_URL}/admin/users/${userId}`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${currentToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, role, isActive })
        });

        const data = await response.json();

        if (data.success) {
            showNotification('Usuario actualizado exitosamente', 'success');
            closeModal();
            loadUsers();
        } else {
            showNotification('Error: ' + data.message, 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showNotification('Error de conexión', 'error');
    }
}

/**
 * Ver personaje completo
 */
window.viewCharacter = async function(charId) {
    try {
        const response = await fetch(`${API_URL}/characters/${charId}`, {
            headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        
        const data = await response.json();
        
        if (data.success) {
            showCharacterDetailsModal(data.data);
        } else {
            showNotification('Error al cargar personaje', 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showNotification('Error de conexión', 'error');
    }
};

/**
 * Mostrar modal de detalles de personaje
 */
function showCharacterDetailsModal(char) {
    const modal = document.getElementById('modalContent');
    modal.innerHTML = `
        <h2>Detalles de ${char.name}</h2>
        <div style="max-height: 60vh; overflow-y: auto;">
            <!-- Sprite del Personaje -->
            <div class="form-group" style="text-align: center; padding: 20px; background: #f7fafc; border-radius: 10px; margin-bottom: 20px;">
                <h3 style="color: #667eea; margin-bottom: 15px;">Apariencia</h3>
                <canvas id="characterSpriteCanvas" width="64" height="64" style="image-rendering: pixelated; border: 2px solid #667eea; border-radius: 8px; background: white;"></canvas>
                <p style="margin-top: 10px; font-size: 12px; color: #718096;">
                    ${uiIcon(char.state.isAlive ? 'alive' : 'dead', 18)} ${char.state.isAlive ? 'Vivo' : 'Fantasma'}
                </p>
            </div>

            <!-- Información Básica -->
            <div class="form-group">
                <h3 style="color: #667eea; margin-bottom: 10px;">Información Básica</h3>
                <p><strong>Nombre:</strong> ${char.name}</p>
                <p><strong>Clase:</strong> ${char.class}</p>
                <p><strong>Nivel:</strong> ${char.stats.level}</p>
                <p><strong>Experiencia:</strong> ${char.stats.experience}</p>
            </div>

            <!-- Stats -->
            <div class="form-group">
                <h3 style="color: #667eea; margin-bottom: 10px;">${uiIcon('stats')} Estadísticas</h3>
                <p><strong>HP:</strong> ${char.stats.hp}/${char.stats.maxHp}</p>
                <p><strong>Mana:</strong> ${char.stats.mana}/${char.stats.maxMana}</p>
                <p><strong>Stamina:</strong> ${char.stats.stamina}/${char.stats.maxStamina}</p>
                <p><strong>Oro:</strong> ${char.stats.gold.toLocaleString()} ${uiIcon('gold', 16)}</p>
            </div>

            <!-- Atributos -->
            <div class="form-group">
                <h3 style="color: #667eea; margin-bottom: 10px;">${uiIcon('attributes')} Atributos</h3>
                <p><strong>Fuerza:</strong> ${char.stats.strength || 10}</p>
                <p><strong>Destreza:</strong> ${char.stats.dexterity || 10}</p>
                <p><strong>Inteligencia:</strong> ${char.stats.intelligence || 10}</p>
                <p><strong>Constitución:</strong> ${char.stats.constitution || 10}</p>
                <p><strong>Carisma:</strong> ${char.stats.charisma || 10}</p>
            </div>

            <!-- Posición -->
            <div class="form-group">
                <h3 style="color: #667eea; margin-bottom: 10px;">${uiIcon('map')} Ubicación</h3>
                <p><strong>Mapa:</strong> ${char.position.map}</p>
                <p><strong>Posición:</strong> (${char.position.x}, ${char.position.y})</p>
            </div>

            <!-- Estado -->
            <div class="form-group">
                <h3 style="color: #667eea; margin-bottom: 10px;">Estado</h3>
                <p><strong>Online:</strong> ${char.state.isOnline ? 'Sí' : 'No'}</p>
                <p><strong>Vivo:</strong> ${uiIcon(char.state.isAlive ? 'alive' : 'dead', 16)} ${char.state.isAlive ? 'Sí' : 'No'}</p>
                <p><strong>Meditando:</strong> ${char.state.isMeditating ? 'Sí' : 'No'}</p>
            </div>

            <!-- Inventario -->
            <div class="form-group">
                <h3 style="color: #667eea; margin-bottom: 10px;">${uiIcon('inventory')} Inventario</h3>
                ${char.inventory && char.inventory.length > 0 
                    ? char.inventory.map(item => `
                        <p class="icon-line">${itemIcon(item.itemId || item.type)} ${escapeHtml(ITEM_TYPES[item.itemId || item.type]?.name || item.itemId || item.type || 'Item')} x${item.quantity}</p>
                    `).join('')
                    : '<p style="color: #a0aec0; font-style: italic;">Inventario vacío</p>'
                }
            </div>

            <!-- Equipamiento -->
            <div class="form-group">
                <h3 style="color: #667eea; margin-bottom: 10px;">${uiIcon('equipment')} Equipamiento</h3>
                <p><strong>Arma:</strong> ${equipLabel(char.equipment.weapon, 'Ninguna')}</p>
                <p><strong>Escudo:</strong> ${equipLabel(char.equipment.shield, 'Ninguno')}</p>
                <p><strong>Armadura:</strong> ${equipLabel(char.equipment.armor, 'Ninguna')}</p>
                <p><strong>Casco:</strong> ${equipLabel(char.equipment.helmet, 'Ninguno')}</p>
            </div>

            <!-- Facción -->
            <div class="form-group">
                <h3 style="color: #667eea; margin-bottom: 10px;">${uiIcon('faction')} Facción & Criminalidad</h3>
                <p><strong>Facción:</strong> ${char.faction || 'Ninguna'}</p>
                <p><strong>Criminalidad:</strong> ${char.criminalStatus || 0} puntos</p>
            </div>
        </div>
        <div class="modal-actions" style="margin-top: 20px;">
            <button class="btn btn-secondary" onclick="closeModal()">Cerrar</button>
            <button class="btn btn-warning" onclick="editCharacter('${char._id}')">Editar</button>
        </div>
    `;

    showModal();
    
    // Renderizar sprite después de que el modal esté visible
    setTimeout(() => {
        renderCharacterSprite(char);
    }, 100);
}

/**
 * Renderizar sprite del personaje en el canvas
 */
function renderCharacterSprite(char) {
    const canvas = document.getElementById('characterSpriteCanvas');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Mapeo de colores según apariencia del servidor
    const tunicColors = {
        1: '#dc2626', 2: '#2563eb', 3: '#16a34a', 4: '#eab308', 5: '#9333ea',
        6: '#ea580c', 7: '#ec4899', 8: '#92400e', 9: '#1f2937', 10: '#f3f4f6'
    };
    
    const skinColors = {
        1: '#fcd9bd', 2: '#d4a574', 3: '#b8865f', 4: '#8d5524', 5: '#9ca3af', 6: '#86efac'
    };
    
    const tunicColor = tunicColors[char.appearance?.body] || '#2563eb';
    const skinColor = skinColors[char.appearance?.head] || '#fcd9bd';
    
    // Si es fantasma, aplicar efecto
    if (!char.state.isAlive || char.stats.hp === 0) {
        ctx.globalAlpha = 0.6;
        ctx.filter = 'grayscale(100%) brightness(1.3)';
    }
    
    // Dibujar sprite simple
    const size = 64;
    const centerX = size / 2;
    const centerY = size / 2;
    
    // Cabeza
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(centerX, centerY - 8, 12, 0, Math.PI * 2);
    ctx.fill();
    
    // Cuerpo (túnica)
    ctx.fillStyle = tunicColor;
    ctx.fillRect(centerX - 10, centerY + 4, 20, 24);
    
    // Brazos
    ctx.fillStyle = skinColor;
    ctx.fillRect(centerX - 14, centerY + 8, 4, 16);
    ctx.fillRect(centerX + 10, centerY + 8, 4, 16);
    
    // Piernas
    ctx.fillStyle = '#4a5568';
    ctx.fillRect(centerX - 8, centerY + 28, 6, 12);
    ctx.fillRect(centerX + 2, centerY + 28, 6, 12);
    
    // Ojos (si está vivo)
    if (char.state.isAlive && char.stats.hp > 0) {
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(centerX - 6, centerY - 10, 3, 3);
        ctx.fillRect(centerX + 3, centerY - 10, 3, 3);
    }
    
    // Restaurar efectos
    ctx.globalAlpha = 1.0;
    ctx.filter = 'none';
}

/**
 * Editar personaje
 */
window.editCharacter = async function(charId) {
    try {
        const response = await fetch(`${API_URL}/characters/${charId}`, {
            headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        
        const data = await response.json();
        
        if (data.success) {
            showEditCharacterModal(data.data);
        } else {
            showNotification('Error al cargar personaje', 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showNotification('Error de conexión', 'error');
    }
};

/**
 * Mostrar modal de edición de personaje
 */
function showEditCharacterModal(char) {
    const modal = document.getElementById('modalContent');
    
    // Definir colores para visualización
    const tunicColors = [
        { id: 1, name: 'Rojo', hex: '#dc2626' },
        { id: 2, name: 'Azul', hex: '#2563eb' },
        { id: 3, name: 'Verde', hex: '#16a34a' },
        { id: 4, name: 'Amarillo', hex: '#eab308' },
        { id: 5, name: 'Morado', hex: '#9333ea' },
        { id: 6, name: 'Naranja', hex: '#ea580c' },
        { id: 7, name: 'Rosa', hex: '#ec4899' },
        { id: 8, name: 'Marrón', hex: '#92400e' },
        { id: 9, name: 'Negro', hex: '#1f2937' },
        { id: 10, name: 'Blanco', hex: '#f3f4f6' }
    ];
    
    const skinColors = [
        { id: 1, name: 'Clara', hex: '#fcd9bd' },
        { id: 2, name: 'Media', hex: '#d4a574' },
        { id: 3, name: 'Morena', hex: '#b8865f' },
        { id: 4, name: 'Oscura', hex: '#8d5524' },
        { id: 5, name: 'Gris', hex: '#9ca3af' },
        { id: 6, name: 'Verde', hex: '#86efac' }
    ];
    
    const classes = [
        { id: 'guerrero', name: 'Guerrero' },
        { id: 'mago', name: 'Mago' },
        { id: 'arquero', name: 'Arquero' },
        { id: 'clerigo', name: 'Clérigo' },
        { id: 'asesino', name: 'Asesino' },
        { id: 'paladin', name: 'Paladín' },
        { id: 'bardo', name: 'Bardo' }
    ];
    
    modal.innerHTML = `
        <h2>Editar Personaje: ${char.name}</h2>
        <form id="editCharacterForm" style="max-height: 60vh; overflow-y: auto;">
            <!-- Nombre del Personaje -->
            <h3 style="color: #667eea; margin: 15px 0 10px 0;">Nombre</h3>
            <div class="form-group">
                <input type="text" id="editName" value="${char.name}" 
                       style="width: 100%; padding: 10px; border-radius: 6px; border: 2px solid #e2e8f0;"
                       minlength="3" maxlength="20" required>
                <small style="color: #718096;">3-20 caracteres</small>
            </div>

            <!-- Profesión -->
            <h3 style="color: #667eea; margin: 15px 0 10px 0;">${uiIcon('characters')} Profesión</h3>
            <div class="form-group">
                <select id="editClass" style="width: 100%; padding: 8px; border-radius: 6px; border: 2px solid #e2e8f0;">
                    ${classes.map(c => `
                        <option value="${c.id}" ${char.class === c.id ? 'selected' : ''}>
                            ${c.name}
                        </option>
                    `).join('')}
                </select>
            </div>

            <!-- Stats -->
            <h3 style="color: #667eea; margin: 15px 0 10px 0;">${uiIcon('stats')} Estadísticas</h3>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                <div class="form-group">
                    <label>Nivel</label>
                    <input type="number" id="editLevel" value="${char.stats.level}" min="1" max="100">
                </div>
                <div class="form-group">
                    <label>Experiencia</label>
                    <input type="number" id="editExperience" value="${char.stats.experience || 0}" min="0">
                </div>
                <div class="form-group">
                    <label>Oro</label>
                    <input type="number" id="editGold" value="${char.stats.gold}" min="0">
                </div>
                <div class="form-group">
                    <label>HP</label>
                    <input type="number" id="editHp" value="${char.stats.hp}" min="0">
                </div>
                <div class="form-group">
                    <label>HP Máximo</label>
                    <input type="number" id="editMaxHp" value="${char.stats.maxHp}" min="1">
                </div>
                <div class="form-group">
                    <label>Mana</label>
                    <input type="number" id="editMana" value="${char.stats.mana}" min="0">
                </div>
                <div class="form-group">
                    <label>Mana Máximo</label>
                    <input type="number" id="editMaxMana" value="${char.stats.maxMana}" min="1">
                </div>
            </div>

            <!-- Atributos -->
            <h3 style="color: #667eea; margin: 15px 0 10px 0;">${uiIcon('attributes')} Atributos</h3>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                <div class="form-group">
                    <label>Fuerza</label>
                    <input type="number" id="editStrength" value="${char.stats.strength || 10}" min="1" max="99">
                </div>
                <div class="form-group">
                    <label>Destreza</label>
                    <input type="number" id="editDexterity" value="${char.stats.dexterity || 10}" min="1" max="99">
                </div>
                <div class="form-group">
                    <label>Inteligencia</label>
                    <input type="number" id="editIntelligence" value="${char.stats.intelligence || 10}" min="1" max="99">
                </div>
                <div class="form-group">
                    <label>Constitución</label>
                    <input type="number" id="editConstitution" value="${char.stats.constitution || 10}" min="1" max="99">
                </div>
            </div>

            <!-- Apariencia -->
            <h3 style="color: #667eea; margin: 15px 0 10px 0;">Apariencia</h3>
            
            <!-- Color de Túnica con preview visual -->
            <div class="form-group">
                <label>Color de Túnica</label>
                <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-top: 8px;">
                    ${tunicColors.map(color => `
                        <label style="cursor: pointer; text-align: center;">
                            <input type="radio" name="tunicColor" value="${color.id}" 
                                   ${(char.appearance?.body || 2) === color.id ? 'checked' : ''}
                                   style="display: none;">
                            <div style="width: 40px; height: 40px; background: ${color.hex}; 
                                        border-radius: 8px; margin: 0 auto 5px; 
                                        border: 3px solid ${(char.appearance?.body || 2) === color.id ? '#667eea' : '#e2e8f0'};
                                        transition: all 0.3s;">
                            </div>
                            <small style="font-size: 11px; color: #718096;">${color.name}</small>
                        </label>
                    `).join('')}
                </div>
            </div>
            
            <!-- Color de Piel con preview visual -->
            <div class="form-group">
                <label>Color de Piel</label>
                <div style="display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin-top: 8px;">
                    ${skinColors.map(color => `
                        <label style="cursor: pointer; text-align: center;">
                            <input type="radio" name="skinColor" value="${color.id}" 
                                   ${(char.appearance?.head || 1) === color.id ? 'checked' : ''}
                                   style="display: none;">
                            <div style="width: 40px; height: 40px; background: ${color.hex}; 
                                        border-radius: 50%; margin: 0 auto 5px; 
                                        border: 3px solid ${(char.appearance?.head || 1) === color.id ? '#667eea' : '#e2e8f0'};
                                        transition: all 0.3s;">
                            </div>
                            <small style="font-size: 11px; color: #718096;">${color.name}</small>
                        </label>
                    `).join('')}
                </div>
            </div>
            
            <!-- Raza con radio buttons -->
            <div class="form-group">
                <label>Raza</label>
                <div style="display: flex; gap: 15px; margin-top: 8px;">
                    <label style="cursor: pointer; padding: 10px 15px; background: ${(char.appearance?.race || 1) === 1 ? '#667eea' : '#f7fafc'}; 
                                  color: ${(char.appearance?.race || 1) === 1 ? 'white' : '#2d3748'}; border-radius: 8px; transition: all 0.3s;">
                        <input type="radio" name="race" value="1" ${(char.appearance?.race || 1) === 1 ? 'checked' : ''} style="margin-right: 5px;">
                        ${characterIcon(RACE_KEYS[1])} Humano
                    </label>
                    <label style="cursor: pointer; padding: 10px 15px; background: ${(char.appearance?.race || 1) === 2 ? '#667eea' : '#f7fafc'}; 
                                  color: ${(char.appearance?.race || 1) === 2 ? 'white' : '#2d3748'}; border-radius: 8px; transition: all 0.3s;">
                        <input type="radio" name="race" value="2" ${(char.appearance?.race || 1) === 2 ? 'checked' : ''} style="margin-right: 5px;">
                        ${characterIcon(RACE_KEYS[2])} Enano
                    </label>
                    <label style="cursor: pointer; padding: 10px 15px; background: ${(char.appearance?.race || 1) === 3 ? '#667eea' : '#f7fafc'}; 
                                  color: ${(char.appearance?.race || 1) === 3 ? 'white' : '#2d3748'}; border-radius: 8px; transition: all 0.3s;">
                        <input type="radio" name="race" value="3" ${(char.appearance?.race || 1) === 3 ? 'checked' : ''} style="margin-right: 5px;">
                        ${characterIcon(RACE_KEYS[3])} Criatura
                    </label>
                </div>
            </div>

            <div class="form-group">
                <label for="editHairStyle"><strong>Peinado</strong></label>
                <select id="editHairStyle">
                    ${HAIR_STYLE_OPTIONS.map(([v, label]) => `<option value="${v}" ${(char.appearance?.hairStyle || 1) === v ? 'selected' : ''}>${label}</option>`).join('')}
                </select>
            </div>

            ${currentUser?.role === 'admin' ? `
            <!-- Versión de sprite (vídeos comparativos): solo admin -->
            <div class="form-group">
                <label for="editSpriteVersion"><strong>Versión de sprite</strong></label>
                <select id="editSpriteVersion">
                    ${SPRITE_VERSION_OPTIONS.map(([v, label]) => `<option value="${v}" ${(char.appearance?.spriteVersion || '') === v ? 'selected' : ''}>${label}</option>`).join('')}
                </select>
                <small style="display:block; color:#718096; margin-top:4px;">Los demás jugadores verán a este personaje con el dibujo de esa época. Si está conectado, se le desconecta para aplicarlo.</small>
            </div>` : ''}

            <!-- Estado -->
            <h3 style="color: #667eea; margin: 15px 0 10px 0;">Estado</h3>
            <div class="form-group">
                <label style="cursor: pointer; padding: 10px; background: #f7fafc; border-radius: 8px; display: inline-block;">
                    <input type="checkbox" id="editIsAlive" ${char.state.isAlive ? 'checked' : ''} style="margin-right: 8px;">
                    <strong>Personaje vivo</strong> (desmarcar = fantasma)
                </label>
            </div>

            <!-- Facción -->
            <h3 style="color: #667eea; margin: 15px 0 10px 0;">${uiIcon('faction')} Facción</h3>
            <div class="form-group">
                <label>Puntos de Criminalidad</label>
                <input type="number" id="editCriminalStatus" value="${char.criminalStatus || 0}" min="0">
                <small style="color: #718096;">0-49: Ciudadano | 50-99: Criminal | 100+: Asesino</small>
            </div>

            <!-- Inventario -->
            <h3 style="color: #667eea; margin: 15px 0 10px 0;">${uiIcon('inventory')} Inventario</h3>
            <div id="adminInventoryEditor"></div>

            <!-- Hechizos -->
            <h3 style="color: #667eea; margin: 15px 0 10px 0;">${uiIcon('spells')} Hechizos</h3>
            <div id="adminSpellsEditor"></div>

            <!-- Skills -->
            <h3 style="color: #667eea; margin: 15px 0 10px 0;">${uiIcon('skills')} Skills</h3>
            <div id="adminSkillsEditor"></div>

            <div class="modal-actions" style="margin-top: 25px;">
                <button type="button" class="btn btn-secondary" onclick="closeModal()">Cancelar</button>
                <button type="submit" class="btn btn-primary">Guardar Cambios</button>
            </div>
        </form>
    `;

    // Event listeners para cambiar borde de los colores seleccionados
    modal.querySelectorAll('input[name="tunicColor"]').forEach(input => {
        input.addEventListener('change', (e) => {
            modal.querySelectorAll('input[name="tunicColor"]').forEach(i => {
                i.parentElement.querySelector('div').style.borderColor = '#e2e8f0';
            });
            e.target.parentElement.querySelector('div').style.borderColor = '#667eea';
        });
    });
    
    modal.querySelectorAll('input[name="skinColor"]').forEach(input => {
        input.addEventListener('change', (e) => {
            modal.querySelectorAll('input[name="skinColor"]').forEach(i => {
                i.parentElement.querySelector('div').style.borderColor = '#e2e8f0';
            });
            e.target.parentElement.querySelector('div').style.borderColor = '#667eea';
        });
    });
    
    modal.querySelectorAll('input[name="race"]').forEach(input => {
        input.addEventListener('change', (e) => {
            modal.querySelectorAll('input[name="race"]').forEach(i => {
                i.parentElement.style.background = '#f7fafc';
                i.parentElement.style.color = '#2d3748';
            });
            e.target.parentElement.style.background = '#667eea';
            e.target.parentElement.style.color = 'white';
        });
    });

    initInventorySpellEditor(char);
    renderSkillsEditor(char);

    document.getElementById('editCharacterForm').addEventListener('submit', (e) => {
        e.preventDefault();
        saveCharacterChanges(char._id);
    });

    showModal();
}

/* ---------- Editor de inventario y hechizos ---------- */
const MAX_INVENTORY_SLOTS = 20;
const MAX_SPELL_SLOTS = 10;
const ITEM_TYPE_LABELS = {
    weapon: 'Armas', armor: 'Armaduras', ammunition: 'Munición', consumable: 'Consumibles',
    resource: 'Recursos', tool: 'Herramientas', spell: 'Libros de hechizos'
};
const adminEdit = { inventory: [], spells: [] };

function escapeHtml(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function equipLabel(itemId, none) {
    if (!itemId) return none;
    return `${itemIcon(itemId, 18)} ${escapeHtml(ITEM_TYPES[itemId]?.name || itemId)}`;
}

function itemLabel(itemId) {
    const it = ITEM_TYPES[itemId];
    return it ? it.name : itemId;
}

function spellLabel(spellId) {
    const sp = SPELLS[spellId];
    return sp ? sp.name : spellId;
}

function initInventorySpellEditor(char) {
    adminEdit.inventory = (Array.isArray(char.inventory) ? char.inventory : [])
        .filter(i => i && i.itemId)
        .map(i => ({ slot: Number(i.slot) || 0, itemId: String(i.itemId), quantity: Math.max(1, Number(i.quantity) || 1) }))
        .sort((a, b) => a.slot - b.slot);
    adminEdit.spells = (Array.isArray(char.spells) ? char.spells : [])
        .slice().sort((a, b) => (a?.slot || 0) - (b?.slot || 0))
        .map(s => String(typeof s === 'string' ? s : s?.spellId || ''))
        .filter((id, i, arr) => id && arr.indexOf(id) === i);
    renderInventoryEditor();
    renderSpellsEditor();
}

const rowStyle = 'display:flex; align-items:center; gap:8px; padding:6px 8px; border:1px solid #e2e8f0; border-radius:6px; margin-bottom:6px; background:#f7fafc;';
const inputStyle = 'padding:6px; border-radius:6px; border:2px solid #e2e8f0;';

function renderInventoryEditor() {
    const box = document.getElementById('adminInventoryEditor');
    if (!box) return;
    const inv = adminEdit.inventory;
    const full = inv.length >= MAX_INVENTORY_SLOTS;
    const groups = {};
    for (const [id, it] of Object.entries(ITEM_TYPES)) (groups[it.type || 'otros'] ||= []).push([id, it]);
    const options = Object.entries(groups).map(([type, items]) => `
        <optgroup label="${escapeHtml(ITEM_TYPE_LABELS[type] || type)}">
            ${items.map(([id, it]) => `<option value="${id}">${escapeHtml(it.name)}</option>`).join('')}
        </optgroup>`).join('');

    box.innerHTML = `
        <small style="color:#718096; display:block; margin-bottom:6px;" data-testid="inv-count">${inv.length}/${MAX_INVENTORY_SLOTS} huecos ocupados</small>
        ${inv.length === 0 ? '<p style="color:#a0aec0; margin:4px 0 8px;">Inventario vacío</p>' : ''}
        ${inv.map((i, idx) => `
            <div class="admin-inv-row" style="${rowStyle}">
                <span style="color:#a0aec0; min-width:24px;">#${i.slot}</span>
                <span style="flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${escapeHtml(i.itemId)}">${itemIcon(i.itemId)} ${escapeHtml(itemLabel(i.itemId))}</span>
                <input type="number" min="1" value="${i.quantity}" data-inv-qty="${idx}" aria-label="Cantidad" style="${inputStyle} width:80px;">
                <button type="button" class="btn btn-sm btn-danger" data-inv-del="${idx}" title="Quitar">Quitar</button>
            </div>`).join('')}
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:8px;">
            <select id="adminAddItem" style="${inputStyle} flex:1; min-width:160px;" ${full ? 'disabled' : ''}>${options}</select>
            <input type="number" id="adminAddItemQty" min="1" value="1" aria-label="Cantidad a añadir" style="${inputStyle} width:80px;" ${full ? 'disabled' : ''}>
            <button type="button" class="btn btn-sm btn-success" id="adminAddItemBtn" ${full ? 'disabled' : ''}>Añadir objeto</button>
        </div>
        ${inv.length ? '<button type="button" class="btn btn-sm btn-secondary" id="adminClearInv" style="margin-top:8px;">Vaciar inventario</button>' : ''}
    `;

    box.querySelectorAll('[data-inv-qty]').forEach(input => input.addEventListener('change', e => {
        const item = adminEdit.inventory[+e.target.dataset.invQty];
        item.quantity = Math.max(1, parseInt(e.target.value) || 1);
        e.target.value = item.quantity;
    }));
    box.querySelectorAll('[data-inv-del]').forEach(btn => btn.addEventListener('click', e => {
        adminEdit.inventory.splice(+e.currentTarget.dataset.invDel, 1);
        renderInventoryEditor();
    }));
    box.querySelector('#adminAddItemBtn')?.addEventListener('click', () => {
        const itemId = box.querySelector('#adminAddItem').value;
        const quantity = Math.max(1, parseInt(box.querySelector('#adminAddItemQty').value) || 1);
        const def = ITEM_TYPES[itemId];
        const existing = def?.stackable && adminEdit.inventory.find(i => i.itemId === itemId);
        if (existing) {
            existing.quantity += quantity;
        } else {
            if (adminEdit.inventory.length >= MAX_INVENTORY_SLOTS) return showNotification('Inventario lleno', 'error');
            const used = new Set(adminEdit.inventory.map(i => i.slot));
            let slot = 1;
            while (used.has(slot)) slot++;
            adminEdit.inventory.push({ slot, itemId, quantity: def?.stackable ? quantity : 1 });
            adminEdit.inventory.sort((a, b) => a.slot - b.slot);
        }
        renderInventoryEditor();
        const sel = document.getElementById('adminAddItem');
        if (sel) sel.value = itemId;
    });
    box.querySelector('#adminClearInv')?.addEventListener('click', () => {
        adminEdit.inventory = [];
        renderInventoryEditor();
    });
}

function renderSpellsEditor() {
    const box = document.getElementById('adminSpellsEditor');
    if (!box) return;
    const spells = adminEdit.spells;
    const available = Object.entries(SPELLS).filter(([id]) => !spells.includes(id));
    const canAdd = available.length > 0 && spells.length < MAX_SPELL_SLOTS;

    box.innerHTML = `
        <small style="color:#718096; display:block; margin-bottom:6px;">${spells.length}/${MAX_SPELL_SLOTS} hechizos</small>
        ${spells.length === 0 ? '<p style="color:#a0aec0; margin:4px 0 8px;">No conoce hechizos</p>' : ''}
        ${spells.map((id, idx) => `
            <div class="admin-spell-row" style="${rowStyle}">
                <span style="color:#a0aec0; min-width:24px;">#${idx + 1}</span>
                <span style="flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${escapeHtml(id)}">${spellIcon(id)} ${escapeHtml(spellLabel(id))}</span>
                <button type="button" class="btn btn-sm btn-danger" data-spell-del="${idx}" title="Quitar">Quitar</button>
            </div>`).join('')}
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:8px;">
            <select id="adminAddSpell" style="${inputStyle} flex:1; min-width:160px;" ${canAdd ? '' : 'disabled'}>
                ${available.length
                    ? available.map(([id, sp]) => `<option value="${id}">${escapeHtml(sp.name)}</option>`).join('')
                    : '<option>Ya conoce todos los hechizos</option>'}
            </select>
            <button type="button" class="btn btn-sm btn-success" id="adminAddSpellBtn" ${canAdd ? '' : 'disabled'}>Añadir hechizo</button>
            <button type="button" class="btn btn-sm btn-secondary" id="adminAddAllSpells" ${canAdd ? '' : 'disabled'}>Añadir todos</button>
        </div>
    `;

    box.querySelectorAll('[data-spell-del]').forEach(btn => btn.addEventListener('click', e => {
        adminEdit.spells.splice(+e.currentTarget.dataset.spellDel, 1);
        renderSpellsEditor();
    }));
    box.querySelector('#adminAddSpellBtn')?.addEventListener('click', () => {
        const id = box.querySelector('#adminAddSpell').value;
        if (SPELLS[id] && !adminEdit.spells.includes(id) && adminEdit.spells.length < MAX_SPELL_SLOTS) adminEdit.spells.push(id);
        renderSpellsEditor();
    });
    box.querySelector('#adminAddAllSpells')?.addEventListener('click', () => {
        for (const id of Object.keys(SPELLS)) {
            if (adminEdit.spells.length >= MAX_SPELL_SLOTS) break;
            if (!adminEdit.spells.includes(id)) adminEdit.spells.push(id);
        }
        renderSpellsEditor();
    });
}

/* ---------- Editor de skills (0-100, modelo Character del servidor) ---------- */
const SKILL_GROUPS = [
    ['Combate', [['sword', 'Espada'], ['axe', 'Hacha'], ['mace', 'Maza'], ['dagger', 'Daga'], ['staff', 'Báculo'],
        ['bow', 'Arco'], ['projectile', 'Arrojadizas'], ['shield', 'Escudo'], ['combat', 'Combate con armas'],
        ['defense', 'Defensa con escudos'], ['ranged', 'Combate a distancia'], ['wrestling', 'Cuerpo a cuerpo'], ['tactics', 'Evasión']]],
    ['Magia', [['magic', 'Magia'], ['meditation', 'Meditación']]],
    ['Oficios', [['mining', 'Minería'], ['woodcutting', 'Talar'], ['fishing', 'Pesca'], ['blacksmithing', 'Herrería'],
        ['carpentry', 'Carpintería'], ['tailoring', 'Sastrería'], ['cooking', 'Cocina'], ['alchemy', 'Alquimia'],
        ['navigation', 'Navegación'], ['trading', 'Comercio']]],
    ['Supervivencia', [['survival', 'Supervivencia'], ['taming', 'Domar'], ['lockpicking', 'Abrir cerraduras'],
        ['stealth', 'Sigilo'], ['stealing', 'Robar'], ['stabbing', 'Apuñalar'], ['leadership', 'Liderazgo']]]
];
const MAX_SKILL = 100;

function clampSkill(v) {
    const n = Math.floor(Number(v));
    return Number.isFinite(n) ? Math.min(MAX_SKILL, Math.max(0, n)) : 0;
}

function renderSkillsEditor(char) {
    const box = document.getElementById('adminSkillsEditor');
    if (!box) return;
    const skills = char.skills || {};
    box.innerHTML = `
        <small style="color:#718096; display:block; margin-bottom:8px;">Nivel de 0 a ${MAX_SKILL}</small>
        ${SKILL_GROUPS.map(([group, list]) => `
            <div style="font-weight:600; color:#4a5568; margin:10px 0 6px;">${group}</div>
            <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(140px, 1fr)); gap:8px;">
                ${list.map(([key, label]) => `
                    <label style="display:flex; flex-direction:column; gap:4px; background:#f7fafc; padding:8px; border-radius:8px; margin:0;">
                        <span style="font-size:13px; color:#2d3748;">${label}</span>
                        <input type="number" inputmode="numeric" min="0" max="${MAX_SKILL}" step="1"
                               data-skill="${key}" value="${clampSkill(skills[key])}" style="width:100%; box-sizing:border-box;">
                    </label>`).join('')}
            </div>`).join('')}
        <div style="display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-secondary" data-skill-all="${MAX_SKILL}">Todas a ${MAX_SKILL}</button>
            <button type="button" class="btn btn-sm btn-secondary" data-skill-all="0">Todas a 0</button>
        </div>`;
    box.querySelectorAll('input[data-skill]').forEach(inp => inp.addEventListener('change', () => {
        inp.value = clampSkill(inp.value);
    }));
    box.querySelectorAll('[data-skill-all]').forEach(btn => btn.addEventListener('click', () => {
        box.querySelectorAll('input[data-skill]').forEach(inp => { inp.value = btn.dataset.skillAll; });
    }));
}

function collectSkills() {
    const out = {};
    document.querySelectorAll('#adminSkillsEditor input[data-skill]').forEach(inp => {
        out[inp.dataset.skill] = clampSkill(inp.value);
    });
    return out;
}

/**
 * Guardar cambios del personaje
 */
async function saveCharacterChanges(characterId) {
    // Obtener valores de radio buttons
    const tunicColorInput = document.querySelector('input[name="tunicColor"]:checked');
    const skinColorInput = document.querySelector('input[name="skinColor"]:checked');
    const raceInput = document.querySelector('input[name="race"]:checked');
    
    // Recopilar todos los cambios
    const updates = {
        name: document.getElementById('editName').value,
        class: document.getElementById('editClass').value,
        stats: {
            level: parseInt(document.getElementById('editLevel').value),
            experience: parseInt(document.getElementById('editExperience').value),
            gold: parseInt(document.getElementById('editGold').value),
            hp: parseInt(document.getElementById('editHp').value),
            maxHp: parseInt(document.getElementById('editMaxHp').value),
            mana: parseInt(document.getElementById('editMana').value),
            maxMana: parseInt(document.getElementById('editMaxMana').value),
            strength: parseInt(document.getElementById('editStrength').value),
            dexterity: parseInt(document.getElementById('editDexterity').value),
            intelligence: parseInt(document.getElementById('editIntelligence').value),
            constitution: parseInt(document.getElementById('editConstitution').value)
        },
        appearance: {
            body: parseInt(tunicColorInput.value),
            head: parseInt(skinColorInput.value),
            race: parseInt(raceInput.value),
            ...(document.getElementById('editHairStyle') ? { hairStyle: parseInt(document.getElementById('editHairStyle').value) } : {}),
            ...(document.getElementById('editSpriteVersion') ? { spriteVersion: document.getElementById('editSpriteVersion').value } : {})
        },
        state: {
            isAlive: document.getElementById('editIsAlive').checked
        },
        criminalStatus: parseInt(document.getElementById('editCriminalStatus').value),
        inventory: adminEdit.inventory.map(i => ({ slot: i.slot, itemId: i.itemId, quantity: i.quantity })),
        spells: adminEdit.spells.map((spellId, i) => ({ spellId, slot: i + 1 })),
        skills: collectSkills()
    };

    // Ajustar HP si isAlive es false
    if (!updates.state.isAlive) {
        updates.stats.hp = 0;
    }

    try {
        const response = await fetch(`${API_URL}/admin/characters/${characterId}`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${currentToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(updates)
        });

        const data = await response.json();

        if (data.success) {
            const slotNames = { weapon: 'arma', shield: 'escudo', helmet: 'casco', armor: 'armadura', ring: 'anillo', amulet: 'amuleto' };
            const removed = Array.isArray(data.unequipped) ? data.unequipped : [];
            showNotification(removed.length
                ? `Personaje actualizado. Desequipado (ya no está en el inventario): ${removed.map(u => `${slotNames[u.slot] || u.slot} ${u.itemId}`).join(', ')}`
                : 'Personaje actualizado exitosamente', 'success');
            closeModal();
            loadCharacters();
        } else {
            showNotification('Error: ' + data.message, 'error');
        }
    } catch (error) {
        console.error('Error:', error);
        showNotification('Error de conexión', 'error');
    }
}

/**
 * Mostrar modal
 */
function showModal() {
    document.getElementById('modalOverlay').style.display = 'flex';
}

/**
 * Cerrar modal
 */
window.closeModal = function() {
    document.getElementById('modalOverlay').style.display = 'none';
};

// Cerrar modal al hacer clic en el overlay
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('modalOverlay').addEventListener('click', (e) => {
        if (e.target.id === 'modalOverlay') {
            closeModal();
        }
    });
});

/**
 * Cargar NPCs activos
 */
async function loadNPCs(mapFilter = '') {
    const container = document.getElementById('npcsByMap');
    container.innerHTML = '<div class="loading-card">Cargando NPCs...</div>';

    try {
        let url = `${API_URL}/admin/npcs`;
        if (mapFilter) {
            url += `?map=${mapFilter}`;
        }

        const response = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });

        const data = await response.json();

        if (data.success) {
            displayNPCs(data.data);
            
            // Poblar filtro de mapas si está vacío
            populateMapFilter(Object.keys(data.data.byMap));
        } else {
            container.innerHTML = `<div class="loading-card">Error: ${data.message}</div>`;
        }
    } catch (error) {
        console.error('Error cargando NPCs:', error);
        container.innerHTML = '<div class="loading-card">Error de conexión</div>';
    }
}

/**
 * Mostrar NPCs agrupados por mapa
 */
function displayNPCs(npcData) {
    const container = document.getElementById('npcsByMap');
    
    // Actualizar estadísticas
    document.getElementById('totalNPCs').textContent = npcData.stats.total;
    document.getElementById('aliveNPCs').textContent = npcData.stats.alive;
    document.getElementById('deadNPCs').textContent = npcData.stats.dead;
    
    if (npcData.stats.total === 0) {
        container.innerHTML = '<div class="loading-card">No hay NPCs spawneados</div>';
        return;
    }

    // Agrupar NPCs por mapa y mostrarlos
    let html = '';
    
    for (const [mapName, npcsInMap] of Object.entries(npcData.byMap)) {
        html += `
            <div class="map-npc-group">
                <h3 class="map-title">
                    ${uiIcon('map')} ${mapName}
                    <span class="npc-count">${npcsInMap.length} NPC(s)</span>
                </h3>
                <div class="npc-grid">
                    ${npcsInMap.map(npc => `
                        <div class="npc-card ${!npc.isAlive ? 'dead' : ''}">
                            <div class="npc-header">
                                <span class="npc-icon">${npcInstanceIcon(npc, 32)}</span>
                                <div class="npc-info">
                                    <h4>${npc.name}</h4>
                                    <small>${npc.npcTypeName}</small>
                                </div>
                                <span class="npc-status ${npc.isAlive ? 'alive' : 'dead'}">
                                    ${uiIcon(npc.isAlive ? 'alive' : 'dead', 20)}
                                </span>
                            </div>
                            <div class="npc-stats">
                                <div class="stat-row">
                                    <span>Posición:</span>
                                    <span>(${npc.position.x}, ${npc.position.y})</span>
                                </div>
                                <div class="stat-row">
                                    <span>HP:</span>
                                    <span>${npc.stats.hp}/${npc.stats.maxHp}</span>
                                </div>
                                <div class="stat-row">
                                    <span>Nivel:</span>
                                    <span>${npc.stats.level}</span>
                                </div>
                                <div class="stat-row">
                                    <span>Hostil:</span>
                                    <span>${npc.behavior.hostile ? 'Sí' : 'No'}</span>
                                </div>
                                <div class="stat-row">
                                    <span>Spawneado:</span>
                                    <span>${new Date(npc.spawnedAt).toLocaleTimeString('es-ES')}</span>
                                </div>
                            </div>
                            <div class="npc-id">
                                <small>ID: ${npc.instanceId.substring(0, 20)}...</small>
                            </div>
                            ${npc.isAlive ? `<button type="button" class="btn btn-primary btn-watch" onclick="watchEntity('npc', '${npc.instanceId}')">Ver lo que ve</button>` : ''}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }
    
    container.innerHTML = html;
}

/**
 * Poblar filtro de mapas
 */
function populateMapFilter(mapNames) {
    const select = document.getElementById('mapFilter');
    const currentValue = select.value;
    
    // Si ya tiene opciones (aparte de la primera), no repoblar
    if (select.options.length > 1) return;
    
    mapNames.forEach(mapName => {
        const option = document.createElement('option');
        option.value = mapName;
        option.textContent = mapName;
        select.appendChild(option);
    });
    
    // Restaurar valor seleccionado
    select.value = currentValue;
    
    // Event listener para cambiar mapa
    select.addEventListener('change', (e) => {
        loadNPCs(e.target.value);
    });
}

/**
 * ==================== MANTENIMIENTO ====================
 */

/**
 * Cargar estadísticas de mantenimiento
 */
async function loadMaintenanceStats() {
    try {
        const response = await fetch(`${API_URL}/admin/maintenance/server-stats`, {
            headers: { 'Authorization': `Bearer ${currentToken}` }
        });

        const data = await response.json();
        if (data.success) {
            const s = data.data;
            document.getElementById('maint-npc-alive').textContent = s.npcs.alive;
            document.getElementById('maint-npc-dead').textContent = s.npcs.dead;
            document.getElementById('maint-char-ghosts').textContent = s.characters.ghosts;
            document.getElementById('maint-memory').textContent = s.server.memory.heapUsed;
            document.getElementById('maint-uptime').textContent = s.server.uptimeFormatted;
        }
    } catch (error) {
        console.error('Error cargando stats de mantenimiento:', error);
    }
}

/**
 * Ejecutar acción de mantenimiento
 * @param {string} action - Nombre de la acción (seed-npcs, clean-dead-npcs, etc.)
 * @param {string} confirmMsg - Mensaje de confirmación
 */
window.runMaintenance = async function(action, confirmMsg) {
    if (!confirm(confirmMsg)) return;

    const logEl = document.getElementById('maintenanceLog');
    const now = new Date().toLocaleTimeString('es-ES');

    // Añadir entrada al log
    const addLog = (msg, color = '#a0aec0') => {
        const line = document.createElement('div');
        line.innerHTML = `<span style="color:#4a5568;">[${now}]</span> <span style="color:${color};">${msg}</span>`;
        logEl.appendChild(line);
        logEl.scrollTop = logEl.scrollHeight;
        // Limpiar el placeholder si existe
        const placeholder = logEl.querySelector('span');
        if (placeholder && placeholder.textContent === 'Esperando acciones...') {
            placeholder.remove();
        }
    };

    addLog(`Ejecutando: ${action}...`, '#fbd38d');

    // Deshabilitar botones durante la ejecución
    const buttons = document.querySelectorAll('#maintenanceSection button[onclick]');
    buttons.forEach(b => b.disabled = true);

    try {
        const response = await fetch(`${API_URL}/admin/maintenance/${action}`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${currentToken}`,
                'Content-Type': 'application/json'
            }
        });

        const data = await response.json();

        if (data.success) {
            addLog(`${data.message}`, '#68d391');
            
            // Mostrar detalles si existen
            if (data.data) {
                const details = Object.entries(data.data)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(' | ');
                addLog(`   ${details}`, '#90cdf4');
            }

            showNotification(data.message, 'success');

            // Recargar stats después de la acción
            setTimeout(() => loadMaintenanceStats(), 1000);
        } else {
            addLog(`Error: ${data.message}`, '#fc8181');
            showNotification(data.message, 'error');
        }
    } catch (error) {
        console.error(`Error en acción ${action}:`, error);
        addLog(`Error de conexión: ${error.message}`, '#fc8181');
        showNotification('Error de conexión con el servidor', 'error');
    } finally {
        // Re-habilitar botones
        buttons.forEach(b => b.disabled = false);
    }
};

console.log('Admin Dashboard iniciado');
