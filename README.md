# Visor Electoral 29N 2026 en Navarra · Diario de Noticias (Versión PHP + GitHub Pages)

Aplicación web *mobile-first* diseñada para funcionar en **dos entornos con la misma base de código**:
1. **GitHub Pages (Pruebas):** sirve automáticamente `index.html` con soporte de modo simulación (`?demo=1`).
2. **Servidor propio PHP / Apache (Producción):** prioriza `index.php` mediante `.htaccess`, genera **etiquetas SEO y Open Graph dinámicas en servidor** para cada uno de los 272 municipios (vistas previas exactas al compartir en WhatsApp, X, Facebook y Telegram) y sincroniza los CSV del Ministerio con un script PHP nativo.

## Estructura del proyecto

```text
elecciones-29n-navarra-php/
├── .htaccess                        # Prioriza index.php, URLs limpias y desactiva caché en CSV
├── .gitignore                       # Evita subir credenciales (config_api.php) a GitHub
├── index.php                        # Entrada principal en servidor PHP (SEO + OG dinámico)
├── index.html                       # Entrada estática para pruebas en GitHub Pages
├── includes/
│   ├── .htaccess                    # Bloquea acceso directo desde navegador
│   └── seo_helper.php               # Genera título y Open Graph dinámicos por municipio
├── css/styles.css                   # Diseño editorial Diario de Noticias de Navarra
├── js/
│   ├── config.js                    # Colores, equivalencias UPN-PP/2023 y rutas CSV
│   ├── parser.js                    # Parser oficial según Manual API 29N 2026
│   ├── simulator.js                 # Modo pruebas (?demo=1)
│   └── app.js                       # Interfaz, hemiciclo, buscador y botones sociales
├── data/                            # Ficheros CSV oficiales (2026 y 2023)
└── scripts/
    ├── .htaccess                    # Protege config_api.php y logs
    ├── config_api.example.php       # Plantilla de credenciales (copiar a config_api.php)
    └── sync_api_interior.php        # Cron PHP (cURL) cumpliendo Cap. 4 del Manual
```

## 1. Pruebas en GitHub Pages

1. Sube el contenido de esta carpeta a tu repositorio de GitHub.
2. Activa **Settings → Pages** en la rama `main` (`/root`).
3. Abre la URL con `?demo=1` al final para comprobar el escrutinio simulado, el reparto de escaños y las URLs de cada municipio (`?municipio=pamplona-iruna`).

## 2. Despliegue en tu servidor PHP

1. Sube la carpeta completa a tu servidor PHP (requiere PHP 7.4 o superior con extensión `curl` y permisos de escritura en `data/`).
2. Copia `scripts/config_api.example.php` como `scripts/config_api.php` y rellena:
   - `base_url`: dominio oficial del repositorio del Ministerio del Interior.
   - `api_user` y `api_pass`: tus credenciales de prensa.
   - `cron_token`: una clave aleatoria larga (solo si usas cron vía URL).
3. Configura el **cron cada 1 minuto** durante la jornada electoral (y en el simulacro del 18 de noviembre):
   - **Cron CLI (recomendado):**
     ```bash
     * * * * * /usr/bin/php /ruta/al/visor/scripts/sync_api_interior.php >> /ruta/al/visor/scripts/sync.log 2>&1
     ```
   - **Cron vía URL (si tu hosting no tiene CLI):**
     ```text
     https://tudominio.com/elecciones/scripts/sync_api_interior.php?token=TU_CRON_TOKEN
     ```
4. **URLs compartibles por municipio:**
   - Formato estándar: `https://tudominio.com/elecciones/?municipio=estella-lizarra`
   - Formato limpio (si `mod_rewrite` está activo en Apache): `https://tudominio.com/elecciones/municipio/estella-lizarra`
