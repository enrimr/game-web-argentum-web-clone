/**
 * LoginScreen.js
 * Gestión de la pantalla de inicio y autenticación para el juego
 */

import { characterManager, RACES, TUNIC_COLORS, SKIN_COLORS, HAIR_COLORS, HAIR_STYLES, GENDERS } from '../systems/CharacterManager.js';
import { CHARACTER_CLASSES } from '../systems/Classes.js';
import { icon, classIcon, raceIcon, genderIcon, hairStyleIcon } from './CharacterIcons.js';
import { getMapDisplayName } from '../world/MapDisplayName.js';
import { drawRoundPreview, roundSkinHex } from '../graphics/sprites/RoundSprites.js';
import { equipmentFromServer } from '../systems/CharacterFormat.js';
import apiClient from '../api/ApiClient.js';
import socketClient from '../api/SocketClient.js';
import { SERVER_CONFIG } from '../config.js';
import { listServers, getSelectedServer, selectServer, addCustomServer, removeCustomServer, normalizeServerUrl } from '../core/ServerList.js';

// Mockup de respuestas del servidor para simular las llamadas API (DEPRECADO - Ahora usa el backend real)
const AUTH_SERVER_RESPONSES_OLD = {
    login: {
        success: {
            status: 200,
            data: {
                token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MTIzLCJ1c2VybmFtZSI6ImpnYW1lciIsImlhdCI6MTYyNTI0NjI5OH0",
                user: {
                    id: 123,
                    username: "jgamer",
                    avatarUrl: null,
                    level: 10,
                    lastLogin: "2026-09-01T12:35:42Z",
                    isAdmin: false
                }
            }
        },
        error: {
            status: 401,
            error: "Las credenciales no son válidas"
        }
    },
    register: {
        success: {
            status: 201,
            data: {
                message: "Usuario creado exitosamente",
                user: {
                    id: 456,
                    username: "nuevo_jugador",
                    createdAt: "2026-09-01T14:22:31Z"
                }
            }
        },
        error: {
            status: 400,
            error: "El nombre de usuario ya está en uso"
        }
    },
    serverStatus: {
        online: {
            status: 200,
            data: {
                status: "online",
                players: 127,
                uptime: "3d 12h 45m",
                version: "1.2.5"
            }
        },
        offline: {
            status: 503,
            error: "El servidor está en mantenimiento"
        }
    }
};

/**
 * Clase para gestionar la pantalla de inicio y autenticación
 */
export class LoginScreen {
    constructor() {
        this.isInitialized = false;
        this.serverUrl = "https://api.calima-online.com"; // URL mockup
        this.isServerOnline = true;
        this.token = localStorage.getItem(SERVER_CONFIG.AUTH_TOKEN_KEY); // Usar misma clave que ApiClient
        this.user = null;
        this.currentScreen = 'home'; // home, login, register, characters, createCharacter
        
        if (this.token) {
            try {
                this.user = JSON.parse(localStorage.getItem(SERVER_CONFIG.USER_DATA_KEY));
            } catch (e) {
                this.token = null;
                localStorage.removeItem(SERVER_CONFIG.AUTH_TOKEN_KEY);
                localStorage.removeItem(SERVER_CONFIG.USER_DATA_KEY);
            }
        }
    }
    
    /**
     * Verificar si hay parámetros en la URL para saltar la pantalla de login
     * @returns {boolean} True si debe iniciar en modo local directamente
     */
    checkUrlParams() {
        const urlParams = new URLSearchParams(window.location.search);
        const skipLogin = urlParams.has('local') || urlParams.get('mode') === 'local';
        
        return skipLogin;
    }
    
    /**
     * Inicializar la pantalla de login
     * @returns {Promise<void>}
     */
    async init() {
        if (this.isInitialized) return;
        
        // Verificar si hay que saltar la pantalla de login e iniciar en modo local
        if (this.checkUrlParams()) {
            console.log('URL parameter detected: skipping login screen and starting in local mode');
            this.skipLoginScreen = true;
            this.isInitialized = true;
            return;
        }
        
        // Crear elemento HTML de la pantalla de login
        const loginScreenElement = document.createElement('div');
        loginScreenElement.className = 'login-screen';
        loginScreenElement.id = 'loginScreen';
        loginScreenElement.innerHTML = this.getLoginScreenHTML();
        
        // Añadir a la página
        document.body.appendChild(loginScreenElement);
        
        // Añadir estilos
        if (!document.querySelector('link[href="styles/login-screen.css"]')) {
            const linkElement = document.createElement('link');
            linkElement.rel = 'stylesheet';
            linkElement.href = 'styles/login-screen.css';
            document.head.appendChild(linkElement);
        }
        
        // Inicializar eventos
        this.initEvents();

        // Inicializar carousel del hero banner
        this.initHeroCarousel();

        // Comprobar estado del servidor
        await this.checkServerStatus();

        // Si ya hay token y usuario, ir directamente a selección de personajes
        if (this.token && this.user) {
            console.log('🔐 Usuario ya autenticado, cargando personajes...');
            try {
                await this.loadCharactersFromServer();
                this.showCharacterSelection();
            } catch (error) {
                console.error('Error al cargar personajes automáticamente:', error);
                // Si falla, mostrar pantalla de login normal
            }
        }

        this.isInitialized = true;
    }
    
    /**
     * Obtener el HTML de la pantalla de login
     * @returns {string} HTML de la pantalla de login
     */
    getLoginScreenHTML() {
        return `
            <!-- Hero Banner Carousel -->
            <div class="hero-banner">
                <div class="hero-carousel">
                    <div class="hero-slide active">
                        <img src="img/landing/hero_banner_image1_calimaonlineworld.png" alt="Calima Online World" data-brand-alt>
                    </div>
                    <div class="hero-slide">
                        <img src="img/landing/hero_banner_image2_city.png" alt="City View">
                    </div>
                    <div class="hero-slide">
                        <img src="img/landing/hero_banner_image3_fieldwithenemies.png" alt="Field with Enemies">
                    </div>
                </div>
                <div class="hero-overlay">
                    <div class="hero-content">
                        <img src="img/landing/calima_online_logo.png" alt="Calima Online Logo" class="hero-logo" data-brand-logo>
                        <p class="hero-description">
                            ¡Explora un mundo fantástico inspirado en las Islas Canarias!
                        </p>
                    </div>
                </div>
                <div class="hero-indicators">
                    <span class="indicator active" data-slide="0"></span>
                    <span class="indicator" data-slide="1"></span>
                    <span class="indicator" data-slide="2"></span>
                </div>
            </div>

            <div class="login-logo">
                <p>¡Explora un mundo fantástico inspirado en las Islas Canarias!</p>
            </div>
            
            <div class="login-container">
                <div class="login-tabs">
                    <button id="homeTab" class="login-tab active">Inicio</button>
                    <button id="loginTab" class="login-tab">Iniciar Sesión</button>
                    <button id="registerTab" class="login-tab">Crear Cuenta</button>
                </div>
                
                <!-- Panel de Inicio -->
                <div id="homePanel" class="login-panel active">
                    <div class="login-options">
                        <button id="playLocalButton" class="login-button">
                            <span class="icon">🎮</span>
                            Jugar en Modo Local
                        </button>
                        
                        <button id="playOnlineButton" class="login-button">
                            <span class="icon">🌐</span>
                            Jugar en Modo Multijugador
                        </button>
                        
                        <a href="/manual" target="_blank" class="login-button manual-button">
                            <span class="icon">📖</span>
                            Ver Manual del Juego
                        </a>
                    </div>
                    
                    <div class="server-status">
                        <div id="statusIndicator" class="status-indicator status-online"></div>
                        <span id="serverStatusText">Comprobando servidor...</span>
                    </div>

                    <div class="server-picker">
                        <label for="serverSelect">Servidor</label>
                        <select id="serverSelect"></select>
                        <button type="button" id="addServerButton" class="server-picker-btn" title="Añadir servidor">＋</button>
                        <button type="button" id="removeServerButton" class="server-picker-btn" title="Quitar servidor" hidden>🗑</button>
                    </div>
                    <form id="addServerForm" class="server-add-form" hidden>
                        <input id="customServerUrl" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://mi-servidor.com">
                        <button type="submit" class="server-picker-btn">Añadir</button>
                        <div id="addServerError" class="server-add-error"></div>
                    </form>

                    <div class="legal-links">
                        <a href="/legal/aviso-legal.html" target="_blank" rel="noopener">Aviso legal</a> ·
                        <a href="/legal/privacidad.html" target="_blank" rel="noopener">Privacidad</a> ·
                        <a href="/legal/cookies.html" target="_blank" rel="noopener">Cookies</a>
                    </div>
                    <div class="lang-switch" style="text-align:center;margin-top:10px;">
                        <button type="button" data-i18n-switcher style="background:transparent;border:1px solid rgba(255,255,255,0.35);color:inherit;border-radius:6px;padding:6px 12px;cursor:pointer;font-size:13px;">🌐 English</button>
                    </div>
                </div>
                
                <!-- Panel de Inicio de Sesión -->
                <div id="loginPanel" class="login-panel">
                    <div id="loginError" class="error-message">Usuario o contraseña incorrectos</div>
                    
                    <form id="loginForm" class="auth-form">
                        <div class="input-group">
                            <span class="icon">👤</span>
                            <input type="text" id="loginUsername" class="auth-input" placeholder="Nombre de usuario" required>
                        </div>
                        
                        <div class="input-group">
                            <span class="icon">🔒</span>
                            <input type="password" id="loginPassword" class="auth-input" placeholder="Contraseña" required>
                        </div>
                        
                        <button type="submit" id="loginSubmit" class="submit-button">
                            Iniciar Sesión
                            <span id="loginSpinner" class="spinner" style="display: none;"></span>
                        </button>
                    </form>
                    
                    <div class="form-footer">
                        ¿No tienes cuenta? <span id="goToRegister" class="form-link">Regístrate aquí</span>
                    </div>
                </div>
                
                <!-- Panel de Registro -->
                <div id="registerPanel" class="login-panel">
                    <div id="registerError" class="error-message">El nombre de usuario ya está en uso</div>
                    
                    <form id="registerForm" class="auth-form">
                        <div class="input-group">
                            <span class="icon">👤</span>
                            <input type="text" id="registerUsername" class="auth-input" placeholder="Nombre de usuario" required>
                        </div>
                        
                        <div class="input-group">
                            <span class="icon">📧</span>
                            <input type="email" id="registerEmail" class="auth-input" placeholder="Correo electrónico" required>
                        </div>
                        
                        <div class="input-group">
                            <span class="icon">🔒</span>
                            <input type="password" id="registerPassword" class="auth-input" placeholder="Contraseña" required>
                        </div>
                        
                        <div class="input-group">
                            <span class="icon">🔒</span>
                            <input type="password" id="registerConfirmPassword" class="auth-input" placeholder="Confirmar contraseña" required>
                        </div>
                        
                        <div class="checkbox-group">
                            <input type="checkbox" id="registerTerms" required>
                            <label for="registerTerms">Acepto el <a href="/legal/aviso-legal.html" target="_blank" rel="noopener" class="form-link">aviso legal</a> y la <a href="/legal/privacidad.html" target="_blank" rel="noopener" class="form-link">política de privacidad</a></label>
                        </div>
                        
                        <button type="submit" id="registerSubmit" class="submit-button">
                            Crear Cuenta
                            <span id="registerSpinner" class="spinner" style="display: none;"></span>
                        </button>
                    </form>
                    
                    <div class="form-footer">
                        ¿Ya tienes cuenta? <span id="goToLogin" class="form-link">Inicia sesión aquí</span>
                    </div>
                </div>

                <!-- Panel de Selección de Personajes -->
                <div id="charactersPanel" class="login-panel">
                    <div class="characters-header">
                        <div class="characters-topbar">
                            <a href="/manual" target="_blank" class="manual-link" title="Ver Manual del Juego">
                                ${icon('book')}<span>Manual</span>
                            </a>
                            <button id="logoutButton" class="logout-button" title="Cerrar Sesión">${icon('logout')}<span>Cerrar Sesión</span></button>
                        </div>
                        <div class="characters-titlebar">
                            <h2>Selecciona tu Personaje</h2>
                            <button type="button" id="createNewCharacter" class="create-character-button">${icon('plus')}<span>Crear Personaje</span></button>
                        </div>
                    </div>
                    <div id="charactersList" class="characters-list">
                        <!-- Se llenará dinámicamente -->
                    </div>
                </div>

                <!-- Panel de Creación de Personaje -->
                <div id="createCharacterPanel" class="login-panel">
                    <!-- Bloque fijo (sticky): cabecera, vista previa y botón. El único scroll es el del contenedor -->
                    <div class="create-character-sticky">
                        <div class="create-character-header">
                            <button id="backToCharacters" class="back-button">${icon('back')}<span>Volver</span></button>
                            <h2>Crear Personaje</h2>
                        </div>

                        <div class="fixed-creation-section">
                            <!-- Preview del personaje - SIEMPRE VISIBLE -->
                            <div id="characterPreview" class="character-preview" aria-label="Vista previa">
                                <div class="preview-placeholder">
                                    Configura tu personaje para ver una vista previa
                                </div>
                            </div>

                            <!-- Botón Crear Personaje -->
                            <button type="button" id="createCharacterSubmit" class="submit-button">
                                Crear Personaje
                                <span id="createCharacterSpinner" class="spinner" style="display: none;"></span>
                            </button>
                        </div>
                        <div id="createCharacterError" class="error-message"></div>
                    </div>

                    <!-- Sección con scroll: Opciones de personalización -->
                    <form id="createCharacterForm" class="create-character-form-scrollable">
                        <!-- Nombre -->
                        <div class="form-section">
                            <label for="characterName">Nombre del Personaje</label>
                            <div class="input-group">
                                <span class="icon">${icon('tag')}</span>
                                <input type="text" id="characterName" class="auth-input" placeholder="Nombre (3-20 caracteres)" required>
                            </div>
                            <small>Solo letras, números, guiones y guiones bajos</small>
                        </div>

                        <!-- Profesión/Clase -->
                        <div class="form-section">
                            <label>Profesión</label>
                            <div id="classesList" class="options-grid">
                                <!-- Se llenará dinámicamente -->
                            </div>
                        </div>

                        <!-- Raza -->
                        <div class="form-section">
                            <label>Raza</label>
                            <div id="racesList" class="options-grid">
                                <!-- Se llenará dinámicamente -->
                            </div>
                        </div>

                        <!-- Género -->
                        <div class="form-section">
                            <label>Género</label>
                            <div id="gendersList" class="options-grid small">
                                <!-- Se llenará dinámicamente -->
                            </div>
                        </div>

                        <!-- Apariencia -->
                        <div class="form-section">
                            <label>Apariencia</label>
                            
                            <div class="appearance-subsection">
                                <label>Color de Túnica</label>
                                <div id="tunicColorsList" class="color-options">
                                    <!-- Se llenará dinámicamente -->
                                </div>
                            </div>

                            <div class="appearance-subsection">
                                <label>Color de Piel</label>
                                <div id="skinColorsList" class="color-options">
                                    <!-- Se llenará dinámicamente -->
                                </div>
                            </div>

                            <div class="appearance-subsection">
                                <label>Color de Cabello</label>
                                <div id="hairColorsList" class="color-options">
                                    <!-- Se llenará dinámicamente -->
                                </div>
                            </div>

                            <div class="appearance-subsection">
                                <label>Estilo de Cabello</label>
                                <div id="hairStylesList" class="options-grid small">
                                    <!-- Se llenará dinámicamente -->
                                </div>
                            </div>
                        </div>
                    </form>
                </div>
            </div>
            
            <div class="login-footer">
                &copy; 2026 <span data-brand-name>Calima Online</span> - Versión Demo
            </div>
        `;
    }
    
    /**
     * Inicializar eventos de la pantalla de login
     */
    initEvents() {
        // Tabs
        document.getElementById('homeTab').addEventListener('click', () => this.showPanel('home'));
        document.getElementById('loginTab').addEventListener('click', () => this.showPanel('login'));
        document.getElementById('registerTab').addEventListener('click', () => this.showPanel('register'));

        // Enlaces entre formularios
        document.getElementById('goToRegister').addEventListener('click', () => this.showPanel('register'));
        document.getElementById('goToLogin').addEventListener('click', () => this.showPanel('login'));

        this.initServerPicker();

        // Botones principales
        document.getElementById('playLocalButton').addEventListener('click', () => this.startLocalGame());
        document.getElementById('playOnlineButton').addEventListener('click', () => {
            if (this.token && this.user) {
                this.showCharacterSelection();
            } else {
                this.showPanel('login');
            }
        });

        // Formulario de login
        document.getElementById('loginForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleLogin();
        });

        // Formulario de registro
        document.getElementById('registerForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleRegister();
        });

        // Botón de logout
        document.getElementById('logoutButton').addEventListener('click', () => this.logout());

        // Botón volver desde crear personaje
        document.getElementById('backToCharacters').addEventListener('click', () => this.showCharacterSelection());

        // Botón de crear personaje (ahora está fuera del form)
        // Note: El botón se inicializará después de renderizar el formulario
        
        // Formulario de crear personaje (ya no tiene submit porque el botón está fuera)
        const createForm = document.getElementById('createCharacterForm');
        if (createForm) {
            createForm.addEventListener('submit', (e) => {
                e.preventDefault();
            });
        }
    }

    /**
     * Inicializar el carousel del hero banner
     */
    initHeroCarousel() {
        this.currentSlide = 0;
        this.slides = document.querySelectorAll('.hero-slide');
        this.indicators = document.querySelectorAll('.indicator');

        // Auto-rotate every 4 seconds
        this.carouselInterval = setInterval(() => {
            this.nextSlide();
        }, 4000);

        // Click events for indicators
        this.indicators.forEach((indicator, index) => {
            indicator.addEventListener('click', () => {
                this.goToSlide(index);
            });
        });

        // Pause on hover
        const heroBanner = document.querySelector('.hero-banner');
        if (heroBanner) {
            heroBanner.addEventListener('mouseenter', () => {
                clearInterval(this.carouselInterval);
            });

            heroBanner.addEventListener('mouseleave', () => {
                this.carouselInterval = setInterval(() => {
                    this.nextSlide();
                }, 4000);
            });
        }
    }

    /**
     * Ir al siguiente slide
     */
    nextSlide() {
        this.goToSlide((this.currentSlide + 1) % this.slides.length);
    }

    /**
     * Ir a un slide específico
     * @param {number} slideIndex - Índice del slide
     */
    goToSlide(slideIndex) {
        // Remove active class from current slide and indicator
        this.slides[this.currentSlide].classList.remove('active');
        this.indicators[this.currentSlide].classList.remove('active');

        // Set new current slide
        this.currentSlide = slideIndex;

        // Add active class to new slide and indicator
        this.slides[this.currentSlide].classList.add('active');
        this.indicators[this.currentSlide].classList.add('active');
    }
    
    /**
     * Mostrar un panel específico (home, login, register, characters, createCharacter)
     * @param {string} panelName - Nombre del panel a mostrar
     */
    showPanel(panelName) {
        this.currentScreen = panelName;

        // Ocultar todos los paneles y desactivar todas las tabs
        document.querySelectorAll('.login-panel').forEach(panel => {
            panel.classList.remove('active');
        });
        
        document.querySelectorAll('.login-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        
        // Mostrar el panel seleccionado y activar su tab si existe
        const panel = document.getElementById(`${panelName}Panel`);
        if (panel) {
            panel.classList.add('active');
        }

        const tab = document.getElementById(`${panelName}Tab`);
        if (tab) {
            tab.classList.add('active');
        }
        
        // Ocultar mensajes de error
        document.querySelectorAll('.error-message').forEach(msg => {
            msg.style.display = 'none';
        });
    }
    
    /**
     * Manejar inicio de sesión
     * @returns {Promise<void>}
     */
    async handleLogin() {
        const usernameInput = document.getElementById('loginUsername');
        const passwordInput = document.getElementById('loginPassword');
        const spinner = document.getElementById('loginSpinner');
        
        const username = usernameInput.value.trim();
        const password = passwordInput.value;
        
        if (!username || !password) {
            this.showError('loginError', 'Por favor, completa todos los campos');
            return;
        }
        
        // Mostrar spinner
        spinner.style.display = 'inline-block';
        
        try {
            // Llamar al API real
            const response = await apiClient.login(username, password);
            
            if (response.success) {
                // Login exitoso
                this.token = response.data.token;
                this.user = {
                    id: response.data.userId,
                    username: response.data.username,
                    role: response.data.role
                };
                
                // Guardar en localStorage (el token ya lo guarda apiClient)
                localStorage.setItem(SERVER_CONFIG.USER_DATA_KEY, JSON.stringify(this.user));
                
                // Cargar personajes del servidor
                await this.loadCharactersFromServer();
                
                // Mostrar selección de personajes
                this.showCharacterSelection();
            } else {
                // Error en login
                this.showError('loginError', response.message || 'Error al iniciar sesión');
            }
        } catch (error) {
            console.error('Error al iniciar sesión:', error);
            this.showError('loginError', error.message || 'Error al conectar con el servidor');
        } finally {
            // Ocultar spinner
            spinner.style.display = 'none';
        }
    }
    
    /**
     * Cargar personajes desde el servidor
     */
    async loadCharactersFromServer() {
        try {
            const response = await apiClient.getCharacters();
            
            if (response.success) {
                // Convertir personajes del servidor a formato local
                const localCharacters = response.data.map(serverChar => 
                    this.convertServerCharacterToLocal(serverChar)
                );
                
                // Guardar en localStorage directamente
                localStorage.setItem(characterManager.storageKey, JSON.stringify(localCharacters));
                
                console.log(`Cargados ${response.data.length} personajes del servidor`);
            }
        } catch (error) {
            console.error('Error al cargar personajes:', error);
            // Si falla, mantener personajes locales existentes
        }
    }

    /**
     * Mapear números del servidor a colores/estilos del cliente
     */
    mapAppearanceToClient(serverAppearance) {
        // Mapeo inverso: números a IDs de colores de túnica
        const tunicColorMapReverse = {
            1: 'red',
            2: 'blue',
            3: 'green',
            4: 'yellow',
            5: 'purple',
            6: 'orange',
            7: 'pink',
            8: 'brown',
            9: 'black',
            10: 'white'
        };

        // Mapeo inverso: números a IDs de colores de piel
        const skinColorMapReverse = {
            1: 'light',
            2: 'medium',
            3: 'tan',
            4: 'dark',
            5: 'gray',
            6: 'green'
        };

        // Mapeo inverso: números a IDs de colores de cabello
        const hairColorMapReverse = {
            1: 'black',
            2: 'brown',
            3: 'blonde',
            4: 'red',
            5: 'white',
            6: 'gray',
            7: 'blue',
            8: 'green',
            9: 'purple'
        };

        // Mapeo inverso: números a IDs de estilos de cabello
        const hairStyleMapReverse = {
            1: 'short',
            2: 'long',
            3: 'bald',
            4: 'ponytail',
            5: 'braids',
            6: 'buzz',
            7: 'crest'
        };

        // Mapeo inverso: números a IDs de razas
        const raceMapReverse = {
            1: 'human',
            2: 'dwarf',
            3: 'creature',
            4: 'triton',
            5: 'gallotia',
            6: 'elf',
            7: 'orc',
            8: 'drago'
        };

        return {
            tunicColor: tunicColorMapReverse[serverAppearance?.body] || 'blue',
            skinColor: skinColorMapReverse[serverAppearance?.head] || 'light',
            hairColor: hairColorMapReverse[serverAppearance?.hairColor] || 'brown',
            hairStyle: hairStyleMapReverse[serverAppearance?.hairStyle] || 'short',
            gender: serverAppearance?.gender === 2 ? 'female' : 'male',
            race: raceMapReverse[serverAppearance?.race] || 'human'
        };
    }

    /**
     * Convertir personaje del servidor a formato local
     */
    convertServerCharacterToLocal(serverChar) {
        console.log('🔄 Convirtiendo personaje del servidor:', serverChar);
        
        // Mapear clase del servidor (español) al formato del cliente (inglés)
        const classMapReverse = {
            'guerrero': 'warrior',
            'mago': 'mage',
            'arquero': 'archer',
            'clerigo': 'cleric',
            'asesino': 'assassin',
            'paladin': 'paladin',
            'bardo': 'bard',
            'ladron': 'thief',
            'bandido': 'bandit',
            'cazador': 'hunter',
            'druida': 'druid',
            'trabajador': 'worker',
            'pirata': 'pirate',
            'trampantojo': 'shapeshifter',
            'pastor': 'shepherd'
        };

        const clientClass = classMapReverse[serverChar.class] || 'warrior';

        // Convertir apariencia del servidor al formato del cliente
        const appearance = this.mapAppearanceToClient(serverChar.appearance);
        
        console.log('🎨 Apariencia mapeada:', appearance);

        const localChar = {
            id: serverChar._id,
            name: serverChar.name,
            class: clientClass,
            race: appearance.race, // Usar raza de la apariencia
            gender: appearance.gender,
            level: serverChar.stats?.level || 1,
            experience: serverChar.stats?.experience || 0,
            gold: serverChar.stats?.gold || 0,
            lastPlayed: serverChar.lastPlayed || new Date().toISOString(),
            appearance: {
                tunicColor: appearance.tunicColor,
                skinColor: appearance.skinColor,
                hairColor: appearance.hairColor,
                hairStyle: appearance.hairStyle,
                gender: appearance.gender,
                // Versión de sprite fijada por un admin (vacía = actual)
                spriteVersion: serverChar.appearance?.spriteVersion || ''
            },
            // IMPORTANTE: Incluir posición del servidor
            position: serverChar.position || { map: 'newbie_city', x: 50, y: 50 },
            // Mantener estado del servidor (IMPORTANTE para saber si está online)
            state: serverChar.state || { isOnline: false, isAlive: true },
            stats: serverChar.stats || {},
            skills: serverChar.skills || {},
            inventory: serverChar.inventory || [],
            equipment: serverChar.equipment || {}
        };
        
        console.log('✅ Personaje convertido a formato local:', localChar);
        
        return localChar;
    }

    /**
     * Manejar registro de nuevo usuario
     * @returns {Promise<void>}
     */
    async handleRegister() {
        const usernameInput = document.getElementById('registerUsername');
        const emailInput = document.getElementById('registerEmail');
        const passwordInput = document.getElementById('registerPassword');
        const confirmPasswordInput = document.getElementById('registerConfirmPassword');
        const termsCheckbox = document.getElementById('registerTerms');
        const spinner = document.getElementById('registerSpinner');
        
        const username = usernameInput.value.trim();
        const email = emailInput.value.trim();
        const password = passwordInput.value;
        const confirmPassword = confirmPasswordInput.value;
        
        if (!username || !email || !password || !confirmPassword) {
            this.showError('registerError', 'Por favor, completa todos los campos');
            return;
        }
        
        if (password !== confirmPassword) {
            this.showError('registerError', 'Las contraseñas no coinciden');
            return;
        }
        
        if (!termsCheckbox.checked) {
            this.showError('registerError', 'Debes aceptar los términos y condiciones');
            return;
        }
        
        // Mostrar spinner
        spinner.style.display = 'inline-block';
        
        try {
            // Llamar al API real
            const response = await apiClient.register(username, email, password);
            
            if (response.success) {
                // Registro exitoso
                this.showNotification('¡Cuenta creada exitosamente! Ahora puedes iniciar sesión.', 'success');
                
                // Redirigir al login con los datos ya rellenados
                document.getElementById('loginUsername').value = username;
                document.getElementById('loginPassword').value = '';
                this.showPanel('login');
            } else {
                // Error en registro
                this.showError('registerError', response.message || 'Error al registrar');
            }
        } catch (error) {
            console.error('Error al registrar usuario:', error);
            this.showError('registerError', error.message || 'Error al conectar con el servidor');
        } finally {
            // Ocultar spinner
            spinner.style.display = 'none';
        }
    }

    /**
     * Mostrar pantalla de selección de personajes
     */
    showCharacterSelection() {
        // Ocultar las tabs de login y registro cuando el usuario está autenticado
        const loginTabs = document.querySelector('.login-tabs');
        if (loginTabs) {
            loginTabs.style.display = 'none';
        }
        
        this.showPanel('characters');
        this.renderCharactersList();
    }

    /**
     * Renderizar lista de personajes
     */
    renderCharactersList() {
        const charactersList = document.getElementById('charactersList');
        const characters = characterManager.getCharacters();

        let html = '';

        // Botón "Crear Personaje" (fijo en la cabecera): deshabilitado al llegar al máximo
        const createButton = document.getElementById('createNewCharacter');
        if (createButton) {
            const full = characters.length >= characterManager.maxCharacters;
            createButton.disabled = full;
            createButton.title = full ? 'Has alcanzado el máximo de personajes' : 'Crear Personaje';
        }

        // Personajes existentes
        characters.forEach((char, index) => {
            // Fallback para no ocultar personajes con clase/raza desconocida para este cliente
            const classData = CHARACTER_CLASSES[String(char.class || '').toUpperCase()] || CHARACTER_CLASSES.WARRIOR;
            const raceData = RACES[String(char.race || '').toUpperCase()] || RACES.HUMAN;
            
            // Validar que existan los datos
            if (!classData || !raceData) {
                console.warn(`Datos incompletos para personaje ${char.name}:`, { class: char.class, race: char.race });
                return; // Saltar este personaje
            }
            
            const canvasId = `charCanvas${index}`;
            const isOnline = char.stats?.isOnline || char.state?.isOnline || false;
            const isDead = char.state?.isAlive === false;
            
            // Nombre legible del mapa (nunca el id técnico); i18n lo traduce si el idioma es inglés
            const mapDisplayName = getMapDisplayName((char.position || {}).map || 'newbie_city');
            
            const mainAction = isOnline
                ? `<button class="disconnect-button" data-character-id="${char.id}">${icon('unplug')}<span>Desconectar</span></button>`
                : `<button class="play-button" data-character-id="${char.id}">${icon('play')}<span>${isDead ? 'Jugar como Fantasma' : 'Jugar'}</span></button>`;

            html += `
                <div class="character-slot ${isOnline ? 'online' : ''} ${isDead ? 'dead' : ''}" data-character-id="${char.id}">
                    <div class="character-info">
                        <div class="character-avatar ${isDead ? 'ghost' : ''}">
                            <canvas id="${canvasId}" width="48" height="48" class="character-sprite-preview"></canvas>
                            ${isOnline ? '<div class="online-badge" title="Conectado">' + icon('dot') + '</div>' : ''}
                            ${isDead ? '<div class="ghost-badge" title="Muerto">' + icon('ghost') + '</div>' : ''}
                        </div>
                        <div class="character-details">
                            <div class="character-title-row">
                                <h3>${char.name}</h3>
                                <span class="character-level"><span>Nivel</span> ${char.level}</span>
                            </div>
                            <p class="character-class">${classIcon(classData.id)}<span>${classData.name}</span><span class="sep">·</span>${raceIcon(raceData.id)}<span>${raceData.name}</span></p>
                            <p class="character-location">${icon('pin')}<span>${mapDisplayName}</span></p>
                            <p class="character-date">${icon('clock')}<span>${this.formatDate(char.lastPlayed)}</span></p>
                            ${isOnline ? '<p class="character-status status-online">' + icon('dot') + '<span>Conectado</span></p>' : ''}
                            ${isDead ? '<p class="character-status status-dead">' + icon('ghost') + '<span>Muerto - Modo Fantasma</span></p>' : ''}
                        </div>
                        <button class="delete-button" data-character-id="${char.id}" title="Eliminar personaje" aria-label="Eliminar personaje">${icon('trash')}</button>
                    </div>
                    <div class="character-actions">
                        ${mainAction}
                    </div>
                </div>
            `;
        });

        charactersList.innerHTML = html;

        // Eventos
        if (createButton && !createButton.dataset.bound) {
            createButton.dataset.bound = '1';
            createButton.addEventListener('click', () => { if (!createButton.disabled) this.showCreateCharacter(); });
        }

        document.querySelectorAll('.play-button').forEach(button => {
            button.addEventListener('click', (e) => {
                const characterId = e.currentTarget.dataset.characterId;
                this.playWithCharacter(characterId);
            });
        });

        document.querySelectorAll('.disconnect-button').forEach(button => {
            button.addEventListener('click', (e) => {
                const characterId = e.currentTarget.dataset.characterId;
                this.forceDisconnectCharacter(characterId);
            });
        });

        document.querySelectorAll('.delete-button').forEach(button => {
            button.addEventListener('click', (e) => {
                const characterId = e.currentTarget.dataset.characterId;
                this.deleteCharacter(characterId);
            });
        });

        // Renderizar sprites de personajes
        characters.forEach((char, index) => {
            const canvasId = `charCanvas${index}`;
            const canvas = document.getElementById(canvasId);
            if (canvas && char.appearance) {
                const ctx = canvas.getContext('2d');
                // Muñeco redondo (propuesta 5) recortado y ampliado para que se vea en el hueco
                const appearance = { ...char.appearance, race: char.race, class: char.class };
                
                // Si el personaje está muerto, aplicar efecto fantasma
                const isDead = char.state?.isAlive === false;
                if (isDead) {
                    ctx.globalAlpha = 0.5; // Semi-transparente
                    ctx.filter = 'grayscale(100%) brightness(1.5)'; // Gris y brillante
                }
                
                // Con el equipo guardado (servidor: helmet/armor -> web: head/body), igual que en el juego
                drawRoundPreview(canvas, appearance, equipmentFromServer(char.equipment), { alpha: isDead ? 0.5 : 1 });
                
                // Restaurar estilos
                if (isDead) {
                    ctx.globalAlpha = 1.0;
                    ctx.filter = 'none';
                }
            }
        });
    }

    /**
     * Mostrar pantalla de creación de personaje
     */
    showCreateCharacter() {
        // Limpiar datos previos
        this.characterCreationData = {
            name: '',
            class: null,
            race: null,
            tunicColor: null,
            skinColor: null,
            hairColor: null,
            hairStyle: null,
            gender: null
        };
        
        this.showPanel('createCharacter');
        this.renderCreateCharacterForm();
    }

    /**
     * Renderizar formulario de creación de personaje
     */
    renderCreateCharacterForm() {
        // Limpiar campo de nombre
        const nameInput = document.getElementById('characterName');
        if (nameInput) {
            nameInput.value = '';
        }

        // Resetear vista previa
        const preview = document.getElementById('characterPreview');
        if (preview) {
            preview.innerHTML = '<div class="preview-placeholder">Configura tu personaje para ver una vista previa</div>';
        }

        // Renderizar clases
        const classesList = document.getElementById('classesList');
        let classesHTML = '';
        Object.values(CHARACTER_CLASSES).forEach(classData => {
            classesHTML += `
                <div class="option-card" data-type="class" data-value="${classData.id}">
                    <div class="option-icon">${classIcon(classData.id)}</div>
                    <div class="option-name">${classData.name}</div>
                    <div class="option-description">${classData.description}</div>
                </div>
            `;
        });
        classesList.innerHTML = classesHTML;

        // Renderizar razas
        const racesList = document.getElementById('racesList');
        let racesHTML = '';
        Object.values(RACES).forEach(race => {
            racesHTML += `
                <div class="option-card" data-type="race" data-value="${race.id}">
                    <div class="option-icon">${raceIcon(race.id)}</div>
                    <div class="option-name">${race.name}</div>
                    <div class="option-description">${race.description}</div>
                </div>
            `;
        });
        racesList.innerHTML = racesHTML;

        // Renderizar colores de túnica
        const tunicColorsList = document.getElementById('tunicColorsList');
        let tunicColorsHTML = '';
        Object.values(TUNIC_COLORS).forEach(color => {
            tunicColorsHTML += `
                <div class="color-option" data-type="tunicColor" data-value="${color.id}" 
                     style="background-color: ${color.hex}" title="${color.name}">
                </div>
            `;
        });
        tunicColorsList.innerHTML = tunicColorsHTML;

        // Renderizar colores de piel
        const skinColorsList = document.getElementById('skinColorsList');
        let skinColorsHTML = '';
        Object.values(SKIN_COLORS).forEach(color => {
            skinColorsHTML += `
                <div class="color-option" data-type="skinColor" data-value="${color.id}" 
                     style="background-color: ${color.hex}" title="${color.name}">
                </div>
            `;
        });
        skinColorsList.innerHTML = skinColorsHTML;

        // Renderizar colores de cabello
        const hairColorsList = document.getElementById('hairColorsList');
        let hairColorsHTML = '';
        Object.values(HAIR_COLORS).forEach(color => {
            hairColorsHTML += `
                <div class="color-option" data-type="hairColor" data-value="${color.id}" 
                     style="background-color: ${color.hex}" title="${color.name}">
                </div>
            `;
        });
        hairColorsList.innerHTML = hairColorsHTML;

        // Renderizar estilos de cabello
        const hairStylesList = document.getElementById('hairStylesList');
        let hairStylesHTML = '';
        Object.values(HAIR_STYLES).forEach(style => {
            hairStylesHTML += `
                <div class="option-card small" data-type="hairStyle" data-value="${style.id}">
                    <div class="option-icon">${hairStyleIcon(style.id)}</div>
                    <div class="option-name">${style.name}</div>
                </div>
            `;
        });
        hairStylesList.innerHTML = hairStylesHTML;

        // Renderizar géneros
        const gendersList = document.getElementById('gendersList');
        gendersList.innerHTML = Object.values(GENDERS).map(g => `
                <div class="option-card small" data-type="gender" data-value="${g.id}">
                    <div class="option-icon">${genderIcon(g.id)}</div>
                    <div class="option-name">${g.name}</div>
                </div>
            `).join('');

        // Inicializar estado de selección
        this.characterCreationData = {
            name: '',
            class: null,
            race: null,
            tunicColor: null,
            skinColor: null,
            hairColor: null,
            hairStyle: null,
            gender: null
        };

        // Eventos de selección
        this.initCharacterCreationEvents();

        // Preseleccionar la primera opción de cada grupo: la vista previa se ve
        // desde el principio y basta con poner nombre para crear el personaje.
        ['class', 'race', 'gender', 'tunicColor', 'skinColor', 'hairColor', 'hairStyle'].forEach(type => {
            if (this.characterCreationData[type]) return; // ya fijado por otra elección (p. ej. elfo → calvo)
            document.querySelector(`#createCharacterPanel [data-type="${type}"]`)?.click();
        });
    }

    /**
     * Inicializar eventos del formulario de creación de personaje
     */
    initCharacterCreationEvents() {
        // Eventos para opciones de clase, raza, género
        document.querySelectorAll('.option-card').forEach(card => {
            card.addEventListener('click', () => {
                const type = card.dataset.type;
                const value = card.dataset.value;

                // Quitar selección anterior del mismo tipo
                document.querySelectorAll(`.option-card[data-type="${type}"]`).forEach(c => {
                    c.classList.remove('selected');
                });

                // Marcar como seleccionado
                card.classList.add('selected');

                // Guardar selección
                this.characterCreationData[type] = value;

                // Los tonos de piel dependen de la raza
                if (type === 'race') this.refreshSkinSwatches();

                // Los elfos empiezan calvos (el jugador puede cambiar el peinado después)
                if (type === 'race' && value === 'elf') {
                    const bald = document.querySelector('#createCharacterPanel .option-card[data-type="hairStyle"][data-value="bald"]');
                    if (bald) {
                        document.querySelectorAll('.option-card[data-type="hairStyle"]').forEach(c => c.classList.remove('selected'));
                        bald.classList.add('selected');
                        this.characterCreationData.hairStyle = 'bald';
                    }
                }

                // Actualizar preview
                this.updateCharacterPreview();
            });
        });

        // Eventos para colores
        document.querySelectorAll('.color-option').forEach(option => {
            option.addEventListener('click', () => {
                const type = option.dataset.type;
                const value = option.dataset.value;

                // Quitar selección anterior del mismo tipo
                document.querySelectorAll(`.color-option[data-type="${type}"]`).forEach(o => {
                    o.classList.remove('selected');
                });

                // Marcar como seleccionado
                option.classList.add('selected');

                // Guardar selección
                this.characterCreationData[type] = value;

                // Actualizar preview
                this.updateCharacterPreview();
            });
        });

        // Evento para nombre
        document.getElementById('characterName').addEventListener('input', (e) => {
            this.characterCreationData.name = e.target.value;
            const title = document.querySelector("#characterPreview .preview-info h3");
            if (title) title.textContent = e.target.value || "Tu Personaje";
        });

        // Evento para el botón de crear personaje (está fuera del form)
        const createButton = document.getElementById('createCharacterSubmit');
        if (createButton) {
            createButton.addEventListener('click', () => {
                this.handleCreateCharacter();
            });
        }
    }

    /**
     * Pinta las muestras de piel con el color real de la raza elegida y oculta
     * las que darían el mismo tono, para que cada muestra coincida con el muñeco.
     */
    refreshSkinSwatches() {
        const race = this.characterCreationData.race;
        const seen = new Map(); // hex → id visible
        document.querySelectorAll('#skinColorsList .color-option').forEach(opt => {
            const hex = roundSkinHex(race, opt.dataset.value);
            opt.style.backgroundColor = hex;
            const dup = seen.has(hex);
            if (!dup) seen.set(hex, opt.dataset.value);
            opt.hidden = dup;
            opt.style.display = dup ? 'none' : '';
        });
        // Si el tono elegido queda oculto, pasar al visible con el mismo color
        const cur = this.characterCreationData.skinColor;
        if (cur) {
            const id = seen.get(roundSkinHex(race, cur));
            if (id && id !== cur) {
                document.querySelector(`#skinColorsList .color-option[data-value="${id}"]`)?.click();
            }
        }
    }

    /**
     * Actualizar vista previa del personaje
     */
    updateCharacterPreview() {
        const preview = document.getElementById('characterPreview');
        const data = this.characterCreationData;

        // Verificar que se hayan seleccionado los campos necesarios
        if (!data.class || !data.race || !data.tunicColor || !data.skinColor) {
            preview.innerHTML = '<div class="preview-placeholder">Configura tu personaje para ver una vista previa</div>';
            return;
        }

        const classData = CHARACTER_CLASSES[data.class.toUpperCase()];
        const raceData = RACES[data.race.toUpperCase()];
        const tunicColor = TUNIC_COLORS[data.tunicColor.toUpperCase()];
        const skinColor = SKIN_COLORS[data.skinColor.toUpperCase()];

        // Generar sprite personalizado
        const PREVIEW_SIZE = 96; // Muñeco redondo ampliado para que se vean los detalles
        const appearance = {
            race: data.race,
            class: data.class,
            skinColor: data.skinColor,
            tunicColor: data.tunicColor,
            hairColor: data.hairColor,
            hairStyle: data.hairStyle,
            gender: data.gender
        };

        preview.innerHTML = `
            <div class="character-preview-display">
                <div class="preview-sprite-container">
                    <canvas id="previewCanvas" width="${PREVIEW_SIZE}" height="${PREVIEW_SIZE}"></canvas>
                </div>
                <div class="preview-info">
                    <h3>${data.name || 'Tu Personaje'}</h3>
                    <p><strong>Clase:</strong> <span>${classData.name}</span></p>
                    <p><strong>Raza:</strong> <span>${raceData.name}</span></p>
                    ${data.gender ? `<p><strong>Género:</strong> ${GENDERS[data.gender.toUpperCase()].name}</p>` : ''}
                </div>
                <div class="preview-appearance">
                    <div class="appearance-item">
                        <span>Túnica:</span>
                        <div class="color-square" style="background-color: ${tunicColor.hex}"></div>
                        <span>${tunicColor.name}</span>
                    </div>
                    <div class="appearance-item">
                        <span>Piel:</span>
                        <div class="color-square" style="background-color: ${roundSkinHex(data.race, data.skinColor)}"></div>
                        <span>${skinColor.name}</span>
                    </div>
                </div>
            </div>
        `;

        // Renderizar el sprite en el canvas
        const canvas = document.getElementById('previewCanvas');
        drawRoundPreview(canvas, appearance);
    }

    /**
     * Mapear colores/estilos del cliente a números del servidor
     */
    mapAppearanceToServer(data) {
        // Mapeo de colores de túnica a números (body)
        const tunicColorMap = {
            'red': 1,
            'blue': 2,
            'green': 3,
            'yellow': 4,
            'purple': 5,
            'orange': 6,
            'pink': 7,
            'brown': 8,
            'black': 9,
            'white': 10
        };

        // Mapeo de colores de piel a números (head)
        const skinColorMap = {
            'light': 1,
            'medium': 2,
            'tan': 3,
            'dark': 4,
            'gray': 5,
            'green': 6
        };

        // Mapeo de colores de cabello a números (extensión futura)
        const hairColorMap = {
            'black': 1,
            'brown': 2,
            'blonde': 3,
            'red': 4,
            'white': 5,
            'gray': 6,
            'blue': 7,
            'green': 8,
            'purple': 9
        };

        // Mapeo de estilos de cabello a números (extensión futura)
        const hairStyleMap = {
            'short': 1,
            'long': 2,
            'bald': 3,
            'ponytail': 4,
            'braids': 5,
            'buzz': 6,
            'crest': 7
        };

        // Mapeo de razas a números (extensión futura)
        const raceMap = {
            'human': 1,
            'dwarf': 2,
            'creature': 3,
            'triton': 4,
            'gallotia': 5,
            'elf': 6,
            'orc': 7,
            'drago': 8
        };

        return {
            body: tunicColorMap[data.tunicColor] || 1,
            head: skinColorMap[data.skinColor] || 1,
            heading: 3, // Dirección por defecto (sur)
            // Datos adicionales para futuras extensiones del servidor
            hairColor: hairColorMap[data.hairColor] || 1,
            hairStyle: hairStyleMap[data.hairStyle] || 1,
            race: raceMap[data.race] || 1,
            gender: data.gender === 'female' ? 2 : 1
        };
    }

    /**
     * Manejar creación de personaje
     */
    async handleCreateCharacter() {
        const data = this.characterCreationData;
        const spinner = document.getElementById('createCharacterSpinner');

        // Validar datos
        if (!data.name || data.name.length < 3 || data.name.length > 20) {
            this.showError('createCharacterError', 'El nombre debe tener entre 3 y 20 caracteres');
            return;
        }

        if (!data.class) {
            this.showError('createCharacterError', 'Debes seleccionar una profesión');
            return;
        }

        if (!data.race) {
            this.showError('createCharacterError', 'Debes seleccionar una raza');
            return;
        }

        if (!data.gender) {
            this.showError('createCharacterError', 'Debes seleccionar un género');
            return;
        }

        if (!data.tunicColor) {
            this.showError('createCharacterError', 'Debes seleccionar un color de túnica');
            return;
        }

        if (!data.skinColor) {
            this.showError('createCharacterError', 'Debes seleccionar un color de piel');
            return;
        }

        if (!data.hairColor) {
            this.showError('createCharacterError', 'Debes seleccionar un color de cabello');
            return;
        }

        if (!data.hairStyle) {
            this.showError('createCharacterError', 'Debes seleccionar un estilo de cabello');
            return;
        }

        // Mostrar spinner
        spinner.style.display = 'inline-block';

        try {
            // Verificar nombre disponible en servidor
            const nameCheck = await apiClient.checkNameAvailability(data.name);
            if (!nameCheck.available) {
                this.showError('createCharacterError', 'El nombre ya está en uso');
                spinner.style.display = 'none';
                return;
            }

            // Mapear clase del cliente al formato del servidor
            const classMap = {
                'warrior': 'guerrero',
                'mage': 'mago',
                'archer': 'arquero',
                'cleric': 'clerigo',
                'assassin': 'asesino',
                'paladin': 'paladin',
                'bard': 'bardo',
                'thief': 'ladron',
                'bandit': 'bandido',
                'hunter': 'cazador',
                'druid': 'druida',
                'worker': 'trabajador',
                'pirate': 'pirata',
                'shapeshifter': 'trampantojo',
                'shepherd': 'pastor'
            };

            const serverClass = classMap[data.class] || data.class;

            // Preparar datos de apariencia para el servidor usando el mapeo correcto
            const appearance = this.mapAppearanceToServer(data);

            console.log('📤 Enviando datos de creación de personaje:', {
                name: data.name,
                class: serverClass,
                appearance: appearance
            });

            // Crear personaje en el servidor
            const response = await apiClient.createCharacter(
                data.name,
                serverClass,
                appearance
            );

            if (response.success) {
                // Convertir personaje del servidor a formato local
                const localChar = this.convertServerCharacterToLocal(response.data);
                
                // Obtener personajes actuales y añadir el nuevo
                const characters = characterManager.getCharacters();
                characters.push(localChar);
                
                // Guardar en localStorage directamente
                localStorage.setItem(characterManager.storageKey, JSON.stringify(characters));

                // Éxito
                this.showNotification(`¡Personaje ${response.data.name} creado exitosamente!`, 'success');
                
                // Volver a la selección de personajes
                this.showCharacterSelection();
            } else {
                this.showError('createCharacterError', response.message || 'Error al crear personaje');
            }
        } catch (error) {
            console.error('Error al crear personaje:', error);
            this.showError('createCharacterError', error.message || 'Error al conectar con el servidor');
        } finally {
            spinner.style.display = 'none';
        }
    }

    /**
     * Jugar con un personaje
     * @param {string} characterId - ID del personaje
     */
    async playWithCharacter(characterId) {
        const character = characterManager.getCharacterById(characterId);
        
        if (!character) {
            this.showNotification('Error: Personaje no encontrado', 'error');
            return;
        }

        // Establecer como personaje activo
        characterManager.setActiveCharacter(character);

        // Actualizar última vez jugado
        characterManager.updateCharacter(characterId, {
            lastPlayed: new Date().toISOString()
        });

        try {
            // Seleccionar personaje en el servidor
            const response = await apiClient.selectCharacter(character.id);
            
            if (response.success) {
                // El servidor acaba de responder: está online aunque el último /health tardara o fallara
                // (si no, startOnlineGame se cancela con el socket ya unido y el jugador queda atascado aquí)
                this.isServerOnline = true;

                // Conectar WebSocket con el token actual
                socketClient.connect(apiClient.getToken());
                
                // Configurar listeners de WebSocket antes de unirse
                this.setupSocketListeners(character.id);
                
                // Iniciar juego online
                this.startOnlineGame();
            } else {
                this.showNotification('Error al seleccionar personaje', 'error');
            }
        } catch (error) {
            console.error('Error al seleccionar personaje:', error);
            this.showNotification('Error al conectar con el servidor', 'error');
        }
    }

    /**
     * Configurar listeners de WebSocket
     */
    setupSocketListeners(characterId) {
        // Cuando se conecte exitosamente
        socketClient.on('connected', () => {
            console.log('✅ WebSocket conectado, uniéndose al juego...');
            socketClient.joinGame(characterId);
        });
        
        // Cuando se una al juego exitosamente
        socketClient.on('game_joined', (data) => {
            console.log('🎮 ¡Unido al juego! Recibidos datos del servidor', data);
            console.log('📊 Jugadores online recibidos del servidor:', data.onlinePlayers?.length || 0);
            
            // Log detallado de los jugadores recibidos
            if (data.onlinePlayers && data.onlinePlayers.length > 0) {
                console.log('👥 Lista de jugadores existentes en el mapa:');
                data.onlinePlayers.forEach(p => {
                    console.log(`  - ${p.username} (${p.socketId}) en (${p.position.x}, ${p.position.y})`);
                });
            } else {
                console.log('🏜️ No hay otros jugadores en el mapa');
            }
            
            // IMPORTANTE: Guardar datos del servidor y disparar evento multiplayer-ready
            console.log('💾 Guardando datos del servidor...');
            console.log('📦 NPCs recibidos del servidor:', data.npcs?.length || 0);
            
            // Guardar datos temporalmente en window para que estén disponibles
            window.__MULTIPLAYER_INIT_DATA__ = {
                onlinePlayers: data.onlinePlayers || [],
                npcs: data.npcs || [],  // ✅ AGREGAR NPCs
                characterData: data.characterData,
                startPosition: data.startPosition,
                mapsVersion: data.mapsVersion || null
            };
            
            console.log('💾 Datos guardados en __MULTIPLAYER_INIT_DATA__:', {
                onlinePlayers: window.__MULTIPLAYER_INIT_DATA__.onlinePlayers.length,
                npcs: window.__MULTIPLAYER_INIT_DATA__.npcs.length,
                hasCharacterData: !!window.__MULTIPLAYER_INIT_DATA__.characterData,
                hasStartPosition: !!window.__MULTIPLAYER_INIT_DATA__.startPosition
            });
            
            // Disparar evento multiplayer-ready para que el juego procese los datos
            // NO llamar a startOnlineGame() aquí porque ya se llamó desde playWithCharacter()
            console.log('🚀 Disparando evento multiplayer-ready...');
            window.dispatchEvent(new CustomEvent('multiplayer-ready', {
                detail: window.__MULTIPLAYER_INIT_DATA__
            }));
        });
        
        // Cuando otro jugador se una
        socketClient.on('player_joined', (data) => {
            console.log('👤 Jugador se unió:', data.username);
        });
        
        // Cuando otro jugador se mueva
        socketClient.on('player_moved', (data) => {
            // Se manejará en Game.js
        });
        
        // Cuando otro jugador salga
        socketClient.on('player_left', (data) => {
            console.log('👋 Jugador salió:', data.socketId);
        });
        
        // Mensajes de chat
        socketClient.on('chat_message', (data) => {
            // Se mostrará en el chat del juego
            window.dispatchEvent(new CustomEvent('online-chat-message', {
                detail: data
            }));
        });
        
        // Errores del servidor
        socketClient.on('server_error', (data) => {
            console.error('❌ Error del servidor:', data.message);
            this.showNotification(data.message, 'error');
        });
    }

    /**
     * Forzar desconexión del personaje
     * @param {string} characterId - ID del personaje
     */
    async forceDisconnectCharacter(characterId) {
        const character = characterManager.getCharacterById(characterId);
        
        if (!character) {
            this.showNotification('Error: Personaje no encontrado', 'error');
            return;
        }

        try {
            // Desconectar del servidor
            const response = await apiClient.disconnectCharacter(character.id);
            
            if (response.success) {
                this.showNotification(`Personaje ${character.name} desconectado exitosamente`, 'success');
                
                // Recargar personajes para actualizar estado
                await this.loadCharactersFromServer();
                this.renderCharactersList();
            } else {
                this.showNotification('Error al desconectar personaje', 'error');
            }
        } catch (error) {
            console.error('Error al desconectar personaje:', error);
            this.showNotification('Error al conectar con el servidor', 'error');
        }
    }

    /**
     * Eliminar personaje
     * @param {string} characterId - ID del personaje
     */
    async deleteCharacter(characterId) {
        const character = characterManager.getCharacterById(characterId);
        
        if (!character) {
            this.showNotification('Error: Personaje no encontrado', 'error');
            return;
        }

        const confirmed = await this.showConfirm(`¿Estás seguro de que quieres eliminar a <strong>${character.name}</strong>?<br><small>Esta acción no se puede deshacer.</small>`);
        
        if (confirmed) {
            try {
                // Eliminar del servidor
                const response = await apiClient.deleteCharacter(character.id);
                
                if (response.success) {
                    // Eliminar localmente
                    characterManager.deleteCharacter(characterId);
                    this.showNotification(`Personaje ${character.name} eliminado`, 'info');
                    this.renderCharactersList();
                } else {
                    this.showNotification('Error al eliminar personaje del servidor', 'error');
                }
            } catch (error) {
                console.error('Error al eliminar personaje:', error);
                this.showNotification('Error al conectar con el servidor', 'error');
            }
        }
    }

    /**
     * Formatear fecha
     * @param {string} dateString - Fecha en formato ISO
     * @returns {string} Fecha formateada
     */
    formatDate(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) {
            return 'Ahora mismo';
        } else if (diffMins < 60) {
            return `Hace ${diffMins} minuto${diffMins !== 1 ? 's' : ''}`;
        } else if (diffHours < 24) {
            return `Hace ${diffHours} hora${diffHours !== 1 ? 's' : ''}`;
        } else if (diffDays < 7) {
            return `Hace ${diffDays} día${diffDays !== 1 ? 's' : ''}`;
        } else {
            return date.toLocaleDateString('es-ES');
        }
    }
    
    /**
     * Mostrar un mensaje de error
     * @param {string} elementId - ID del elemento de error
     * @param {string} message - Mensaje de error
     */
    showError(elementId, message) {
        const errorElement = document.getElementById(elementId);
        errorElement.textContent = message;
        errorElement.style.display = 'block';
        
        // Animar el error (shake)
        errorElement.classList.remove('visible');
        void errorElement.offsetWidth; // Truco para reiniciar la animación
        errorElement.classList.add('visible');
    }

    /**
     * Mostrar notificación tipo toast
     * @param {string} message - Mensaje a mostrar
     * @param {string} type - Tipo de notificación (success, error, info, warning)
     */
    showNotification(message, type = 'success') {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        
        const icon = {
            success: '✓',
            error: '✗',
            info: 'ℹ',
            warning: '⚠'
        }[type] || '✓';
        
        notification.innerHTML = `
            <span class="notification-icon">${icon}</span>
            <span class="notification-message">${message}</span>
        `;
        
        document.body.appendChild(notification);
        
        // Animar entrada
        setTimeout(() => notification.classList.add('show'), 10);
        
        // Remover después de 3 segundos
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    /**
     * Mostrar diálogo de confirmación personalizado
     * @param {string} message - Mensaje de confirmación
     * @returns {Promise<boolean>} True si el usuario confirma, false si cancela
     */
    showConfirm(message) {
        return new Promise((resolve) => {
            const dialog = document.createElement('div');
            dialog.className = 'custom-dialog-overlay';
            
            dialog.innerHTML = `
                <div class="custom-dialog">
                    <div class="custom-dialog-icon">⚠️</div>
                    <div class="custom-dialog-message">${message}</div>
                    <div class="custom-dialog-buttons">
                        <button class="dialog-button dialog-button-cancel">Cancelar</button>
                        <button class="dialog-button dialog-button-confirm">Confirmar</button>
                    </div>
                </div>
            `;
            
            document.body.appendChild(dialog);
            
            // Animar entrada
            setTimeout(() => dialog.classList.add('show'), 10);
            
            // Eventos de los botones
            const cancelBtn = dialog.querySelector('.dialog-button-cancel');
            const confirmBtn = dialog.querySelector('.dialog-button-confirm');
            
            const close = (result) => {
                dialog.classList.remove('show');
                setTimeout(() => {
                    dialog.remove();
                    resolve(result);
                }, 300);
            };
            
            cancelBtn.addEventListener('click', () => close(false));
            confirmBtn.addEventListener('click', () => close(true));
            
            // Cerrar con ESC
            const handleEsc = (e) => {
                if (e.key === 'Escape') {
                    close(false);
                    document.removeEventListener('keydown', handleEsc);
                }
            };
            document.addEventListener('keydown', handleEsc);
        });
    }
    
    /** Selector de servidor (oficiales de env.js + no oficiales añadidos por el jugador) */
    initServerPicker() {
        const env = window.ENV || {};
        const t = (str) => window.I18N?.t?.(str) ?? str;
        const select = document.getElementById('serverSelect');
        const removeBtn = document.getElementById('removeServerButton');
        const form = document.getElementById('addServerForm');
        const input = document.getElementById('customServerUrl');
        const errorEl = document.getElementById('addServerError');
        if (!select) return;
        const reload = () => window.location.replace(window.location.pathname);
        const render = () => {
            const current = getSelectedServer(env, localStorage);
            select.innerHTML = '';
            for (const s of listServers(env, localStorage)) {
                const opt = document.createElement('option');
                opt.value = s.id;
                const region = s.region ? ` (${s.region})` : '';
                opt.textContent = s.official ? `${s.name}${region}` : `${s.name} · ${t('no oficial')}`;
                opt.selected = s.id === current.id;
                select.appendChild(opt);
            }
            removeBtn.hidden = !!current.official;
        };
        render();
        select.addEventListener('change', () => {
            if (selectServer(select.value, env, localStorage)) reload();
        });
        removeBtn.addEventListener('click', () => {
            const current = getSelectedServer(env, localStorage);
            if (current.official) return;
            if (removeCustomServer(current.id, env, localStorage)) reload();
            else render();
        });
        document.getElementById('addServerButton').addEventListener('click', () => {
            form.hidden = !form.hidden;
            errorEl.textContent = '';
            if (!form.hidden) input.focus();
        });
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            errorEl.textContent = '';
            const url = normalizeServerUrl(input.value);
            if (!url) { errorEl.textContent = t('Dirección no válida'); return; }
            let name = '';
            try {
                const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(5000) });
                const data = await res.json();
                if (!res.ok || !data.success) throw new Error('bad health');
                name = data.name || '';
            } catch {
                errorEl.textContent = t('No se pudo conectar con ese servidor');
                return;
            }
            const server = addCustomServer(url, name, env, localStorage);
            if (server && selectServer(server.id, env, localStorage)) reload();
            else { form.hidden = true; render(); }
        });
    }

    /**
     * Comprobar estado del servidor
     * @returns {Promise<void>}
     */
    async checkServerStatus() {
        const statusIndicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('serverStatusText');
        
        try {
            // Intentar verificar el servidor usando /health endpoint
            const baseUrl = apiClient.getBaseUrl().replace('/api', '');
            const response = await fetch(`${baseUrl}/health`);
            const data = await response.json();
            
            if (response.ok && data.success) {
                this.isServerOnline = true;
                statusIndicator.className = 'status-indicator status-online';
                const n = Number.isFinite(data.onlinePlayers) ? data.onlinePlayers : null;
                statusText.textContent = n === null
                    ? 'Servidor online - Conectado'
                    : `Servidor online - ${n} ${n === 1 ? 'jugador conectado' : 'jugadores conectados'}`;
                if (SERVER_CONFIG.SERVER && !SERVER_CONFIG.SERVER.official) {
                    statusText.title = SERVER_CONFIG.SERVER.url;
                }
            } else {
                throw new Error('Servidor offline');
            }
        } catch (error) {
            console.error('Error al comprobar estado del servidor:', error);
            this.isServerOnline = false;
            statusIndicator.className = 'status-indicator status-offline';
            statusText.textContent = 'Servidor offline - Modo local disponible';
            
            // Deshabilitar botón de juego online
            const playOnlineButton = document.getElementById('playOnlineButton');
            if (playOnlineButton) {
                playOnlineButton.disabled = true;
            }
        }
    }
    
    /**
     * Iniciar juego en modo local
     */
    startLocalGame() {
        console.log('Iniciando juego en modo local');
        
        // Mostrar UI del juego
        const gameContainer = document.querySelector('.game-container');
        if (gameContainer) {
            gameContainer.style.display = 'block';
        }
        
        // Buscar el elemento de pantalla de login
        const loginScreen = document.getElementById('loginScreen');
        
        // Si existe la pantalla de login (no estamos saltándola con parámetros URL)
        if (loginScreen) {
            // Ocultar pantalla de login con una animación
            loginScreen.classList.add('hidden');
            
            // Eliminar después de la animación
            setTimeout(() => {
                loginScreen.remove();
                // Inicializar juego actual
                window.dispatchEvent(new Event('login-complete'));
            }, 500);
        } else {
            // Si no existe pantalla de login (estamos usando parámetros URL para saltarla)
            // Inicializar juego actual directamente
            window.dispatchEvent(new Event('login-complete'));
        }
    }
    
    /**
     * Iniciar juego en modo online
     */
    startOnlineGame() {
        console.log('Iniciando juego en modo online');
        console.log('Usuario autenticado:', this.user?.username);
        
        // Obtener personaje activo
        const character = characterManager.getActiveCharacter();
        console.log('Personaje seleccionado:', character?.name);
        
        // Verificar que el servidor esté online
        if (!this.isServerOnline) {
            alert('El servidor está offline. Por favor, inténtalo más tarde.');
            return;
        }
        
        // Mostrar UI del juego
        const gameContainer = document.querySelector('.game-container');
        if (gameContainer) {
            gameContainer.style.display = 'block';
        }
        
        // Ocultar pantalla de login con una animación
        const loginScreen = document.getElementById('loginScreen');
        loginScreen.classList.add('hidden');
        
        // Eliminar después de la animación
        setTimeout(() => {
            loginScreen.remove();
            
            // Inicializar juego actual pero con el usuario logueado
            window.dispatchEvent(new CustomEvent('login-complete', {
                detail: {
                    online: true,
                    user: this.user,
                    character: character,
                    token: this.token
                }
            }));
        }, 500);
    }
    
    /**
     * Cerrar sesión
     */
    logout() {
        this.token = null;
        this.user = null;
        localStorage.removeItem(SERVER_CONFIG.AUTH_TOKEN_KEY); // Usar misma clave que ApiClient
        localStorage.removeItem(SERVER_CONFIG.USER_DATA_KEY);
        
        // Mostrar las tabs de login y registro de nuevo
        const loginTabs = document.querySelector('.login-tabs');
        if (loginTabs) {
            loginTabs.style.display = 'flex';
        }
        
        // Volver al panel de inicio
        this.showPanel('home');
    }
}

// Exportar instancia singleton
export const loginScreen = new LoginScreen();
