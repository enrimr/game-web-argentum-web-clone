#!/bin/bash
set -e

echo "Starting Calima Online Client..."

# Variables de entorno con valores por defecto
API_URL="${API_URL:-http://localhost:3000/api}"
WS_URL="${WS_URL:-http://localhost:3000}"
PORT="${PORT:-80}"

echo "Configuration:"
echo "  API_URL = ${API_URL}"
echo "  WS_URL  = ${WS_URL}"
echo "  PORT    = ${PORT}"

# Verificar directorios importantes
[ -d /usr/share/nginx/html/admin ] || echo "Warning: /admin directory not found"
[ -d /usr/share/nginx/html/manual ] || echo "Warning: /manual directory not found"

# Marca configurable (sin comillas para no romper env.js)
GAME_NAME="${GAME_NAME//[\"\\]/}"
LOGO_URL="${LOGO_URL//[\"\\]/}"
# Servidores oficiales (multi-servidor), JSON: [{"id":"eu","name":"Europa","region":"EU","url":"https://..."}]
# Se inserta como cadena JS escapada; el cliente la parsea (js/core/ServerList.js).
SERVERS_ESC="$(printf '%s' "${SERVERS:-}" | tr -d '\r\n')"
SERVERS_ESC="${SERVERS_ESC//\\/\\\\}"
SERVERS_ESC="${SERVERS_ESC//\"/\\\"}"

# Generar env.js con las variables de entorno
echo "Generating env.js..."
# Versión única por despliegue: cambia las URLs de los módulos JS (/v/<versión>/js/...)
BUILD_VERSION="${RAILWAY_DEPLOYMENT_ID:-${RAILWAY_GIT_COMMIT_SHA:-$(date +%s)}}"
BUILD_VERSION="$(printf '%s' "${BUILD_VERSION}" | tr -cd 'A-Za-z0-9._-' | cut -c1-40)"
cat > /usr/share/nginx/html/env.js <<EOF
window.ENV = {
    API_URL: "${API_URL}",
    WS_URL: "${WS_URL}",
    BUILD_VERSION: "${BUILD_VERSION}",
    GAME_NAME: "${GAME_NAME:-}",
    LOGO_URL: "${LOGO_URL:-}",
    SERVERS: "${SERVERS_ESC}"
};
EOF

echo "✅ env.js generated successfully"

# Generar nginx.conf con el puerto correcto (Railway usa $PORT dinámico)
echo "Generating nginx.conf for port ${PORT}..."
cat > /etc/nginx/conf.d/default.conf <<'EOF'
server {
    listen ${PORT};
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    # Configuración de logs
    access_log /var/log/nginx/access.log;
    error_log /var/log/nginx/error.log;

    # Evita que nginx incluya el puerto interno en los redirects
    port_in_redirect off;
    absolute_redirect off;

    # Comprimir respuestas
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;

    # Cabeceras de seguridad
    add_header X-Content-Type-Options nosniff;
    add_header X-Frame-Options SAMEORIGIN;

    # Nunca servir archivos internos (defensa extra además de .dockerignore):
    # ficheros ocultos (.git, .env...), tests, herramientas, documentación y configuración.
    location ~ (^|/)\.(?!well-known/) { return 404; }
    location ~ ^/(tests|tools|docs|node_modules)(/|$) { return 404; }
    location ~* \.(md|ya?ml|sh|mjs|lock|log)$ { return 404; }
    location ~ ^/(Dockerfile|nginx\.conf|railway\.json|vercel\.json|package(-lock)?\.json|env\.example\.js)$ { return 404; }

    # env.js sin cache (se genera dinámicamente)
    location = /env.js {
        add_header Cache-Control "no-store, no-cache, must-revalidate";
        expires -1;
    }

    # Módulos JS versionados por despliegue (/v/<versión>/js/... y /v/<versión>/manual/js/...):
    # la URL cambia en cada despliegue, así que pueden cachearse para siempre.
    location ~ ^/v/[^/]+/((?:manual/)?js/.+)$ {
        alias /usr/share/nginx/html/$1;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # Código y datos sin versión en el nombre: el navegador debe revalidar siempre
    # (ETag/Last-Modified) para no quedarse con versiones antiguas tras un despliegue.
    location ~* \.(js|mjs|css|json|map|html)$ {
        add_header Cache-Control "no-cache";
        try_files $uri =404;
    }

    # Imágenes, audio y fuentes: cache moderada sin "immutable"
    location ~* \.(png|jpg|jpeg|gif|ico|svg|webp|webm|mp4|ogg|mp3|wav|woff|woff2|ttf|eot)$ {
        add_header Cache-Control "public, max-age=86400";
        try_files $uri =404;
    }

    # Redirect /admin sin barra a /admin/ con barra
    location = /admin {
        return 301 $scheme://$http_host/admin/;
    }

    # Servir el directorio /admin como archivos estáticos
    location /admin/ {
        try_files $uri $uri/ /admin/index.html =404;
    }

    # Landing promocional
    location = /landing {
        return 301 $scheme://$http_host/landing/;
    }

    # Textos legales
    location = /legal {
        return 301 $scheme://$http_host/legal/aviso-legal.html;
    }
    location = /legal/ {
        return 301 $scheme://$http_host/legal/aviso-legal.html;
    }

    # Redirect /manual sin barra a /manual/ con barra
    location = /manual {
        return 301 $scheme://$http_host/manual/;
    }

    # Servir el directorio /manual como archivos estáticos
    location /manual/ {
        try_files $uri $uri/ /manual/index.html =404;
    }

    # Servir el directorio /api como archivos estáticos
    location /api/ {
        try_files $uri $uri/ =404;
    }

    # Servir directorios de recursos estáticos
    location /img/ {
        try_files $uri =404;
    }

    location /resources/ {
        try_files $uri =404;
    }

    location /styles/ {
        try_files $uri =404;
    }

    # Para la raíz y todas las demás rutas, servir index.html (SPA routing)
    location / {
        add_header Cache-Control "no-cache";
        try_files $uri $uri/ /index.html;
    }

    # Manejo de errores
    error_page 404 /index.html;
    error_page 500 502 503 504 /50x.html;
    location = /50x.html {
        root /usr/share/nginx/html;
    }
}
EOF

# Reemplazar ${PORT} en el archivo generado
sed -i "s/\${PORT}/${PORT}/g" /etc/nginx/conf.d/default.conf

echo "✅ nginx.conf generated for port ${PORT}"

# Verificar configuración de nginx
echo "Testing nginx configuration..."
nginx -t

echo "Starting nginx..."
exec nginx -g "daemon off;"