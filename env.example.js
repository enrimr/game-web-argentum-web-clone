/**
 * Plantilla de variables de entorno del cliente
 * Copia este archivo como env.js y ajusta los valores según el entorno.
 *
 * DESARROLLO LOCAL:
 *   API_URL: 'http://localhost:3000/api'
 *   WS_URL:  'http://localhost:3000'
 *
 * PRODUCCIÓN (Railway):
 *   API_URL: 'https://calima-online-server-production.up.railway.app/api'
 *   WS_URL:  'https://calima-online-server-production.up.railway.app'
 */
window.ENV = {
    API_URL: 'http://localhost:3000/api',
    WS_URL:  'http://localhost:3000',
    // Optional branding (empty = use the server's GAME_NAME / LOGO_URL, then "Calima Online")
    GAME_NAME: '',
    LOGO_URL: '',
    // Optional: several official servers to choose from on the login screen.
    // If set, it replaces API_URL/WS_URL (API = url + '/api', socket = url).
    // SERVERS: [
    //     { id: 'eu', name: 'Europa', region: 'EU', url: 'https://eu.calima.example' },
    //     { id: 'us', name: 'América', region: 'US', url: 'https://us.calima.example' },
    // ],
};
