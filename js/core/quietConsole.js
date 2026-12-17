/**
 * Silencia las trazas de depuración (console.log/console.debug) fuera de desarrollo.
 * Se mantienen console.info/warn/error.
 * Para verlas en producción: añadir ?debug=1 a la URL (se recuerda en localStorage)
 * o ejecutar localStorage.setItem('calima_debug', '1') y recargar.
 * Se carga como script clásico antes que el resto para cubrir todo js/.
 */
(function () {
    try {
        var host = location.hostname;
        var params = new URLSearchParams(location.search);
        if (params.has('debug')) {
            if (params.get('debug') === '0') localStorage.removeItem('calima_debug');
            else localStorage.setItem('calima_debug', '1');
        }
        var dev = host === 'localhost' || host === '127.0.0.1' || host === '' || host.endsWith('.local');
        if (dev || localStorage.getItem('calima_debug') === '1') return;
    } catch (e) { /* sin localStorage: modo silencioso */ }
    var noop = function () {};
    console.log = noop;
    console.debug = noop;
})();
