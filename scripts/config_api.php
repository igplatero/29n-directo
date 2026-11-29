<?php
/**
 * Configuración de credenciales de la API de Prensa del Ministerio del Interior
 *
 * INSTRUCCIONES:
 * 1. Renombra o copia este archivo como: scripts/config_api.php
 * 2. Rellena las credenciales facilitadas por el Ministerio del Interior.
 * 3. NO subas scripts/config_api.php a GitHub (está incluido en .gitignore).
 */
return [
    // Dominio base del repositorio oficial de descargas (sin barra final)
    'base_url'   => 'https://prensa.29neleccionesgenerales.es',

    // Usuario y contraseña asignados a Diario de Noticias de Navarra
    'api_user'   => 'usuario270',
    'api_pass'   => 'kVgMF4CG4PhL',

    // Cabecera User-Agent obligatoria (Cap. 4 del Manual: no dejar vacía)
    'user_agent' => 'DiarioDeNoticiasNavarra-Visor29N/1.0 (redaccion-web@noticiasdenavarra.com)',

    // Código de provincia de Navarra (2 dígitos)
    'cod_prv'    => '31',

    // Token secreto por si ejecutas el cron vía HTTP/cPanel:
    // https://tudominio.com/elecciones/scripts/sync_api_interior.php?token=CAMBIA_ESTE_TOKEN
    'cron_token' => 'e4GTS8x)hn)wZfw',
];
