<?php
/**
 * Sincronizador oficial PHP · Elecciones Generales 29N 2026 (Navarra)
 * Cumple íntegramente el Capítulo 4 del Manual API de Descargas del Ministerio del Interior:
 *  - Consulta primero GET /descargas/csv/data/getEnvio/2
 *  - Solo descarga si el número de envío ha cambiado (minimiza peticiones)
 *  - Descarga los 4 ficheros dinámicos con el MISMO numEnv (consistencia garantizada)
 *  - Envía cabecera User-Agent identificativa
 *  - Detiene ejecución sin reintentos ante HTTP 401 o 403 (evita bloqueos de IP)
 *  - Escritura atómica (rename) en /data para que la web nunca lea CSV incompletos
 *
 * Uso recomendado en cron del servidor PHP (cada 1 minuto durante la jornada):
 *   * * * * * /usr/bin/php /ruta/al/visor/scripts/sync_api_interior.php >> /ruta/al/visor/scripts/sync.log 2>&1
 *
 * Alternativa si tu hosting solo permite cron vía URL:
 *   GET https://tudominio.com/elecciones/scripts/sync_api_interior.php?token=TU_CRON_TOKEN
 */

declare(strict_types=1);

$configPath = __DIR__ . '/config_api.php';
if (!is_readable($configPath)) {
    dn_log("Falta scripts/config_api.php. Copia scripts/config_api.example.php y rellena tus credenciales.");
    exit(1);
}
$cfg = require $configPath;

// Si se invoca desde navegador/HTTP, exigir token secreto
$isCli = (PHP_SAPI === 'cli');
if (!$isCli) {
    header('Content-Type: text/plain; charset=utf-8');
    $token = $_GET['token'] ?? '';
    if (empty($cfg['cron_token']) || $cfg['cron_token'] === 'CAMBIA_ESTE_TOKEN_SECRETO_LARGO' || !hash_equals($cfg['cron_token'], (string)$token)) {
        http_response_code(403);
        echo "Acceso denegado.\n";
        exit(1);
    }
}

if (strpos($cfg['base_url'], 'URL_REPOSITORIO_MINISTERIO') !== false) {
    dn_log("Configura base_url, api_user y api_pass en scripts/config_api.php antes de ejecutar.");
    exit(1);
}

$dataDir   = dirname(__DIR__) . '/data';
$stateFile = $dataDir . '/last_envio.json';
$codPrv    = $cfg['cod_prv'] ?? '31';

// 1. Obtener número de envío actual (Congreso = 2)
$envioRaw = trim(dn_api_get($cfg, '/descargas/csv/data/getEnvio/2'));
$lines    = preg_split('/\r?\n/', $envioRaw);
$numEnv   = trim($lines[0] ?? '');

if ($numEnv === '') {
    dn_log("Respuesta vacía al consultar getEnvio/2.");
    exit(1);
}

$lastEnv = null;
if (is_readable($stateFile)) {
    $st = json_decode((string)file_get_contents($stateFile), true);
    if (is_array($st) && isset($st['numEnv'])) {
        $lastEnv = (string)$st['numEnv'];
    }
}

if ($numEnv === $lastEnv) {
    dn_log("Sin cambios (envío {$numEnv}).");
    exit(0);
}

dn_log("Nuevo envío detectado: {$numEnv}. Descargando ficheros de Navarra (codPrv={$codPrv})...");

// 2. Descargar los 4 ficheros dinámicos con el MISMO numEnv
$targets = [
    "/descargas/csv/data/getAvancesTotales/2/{$numEnv}"                  => 'totales_avances_2_0.csv',
    "/descargas/csv/data/getAvancesMunicipios/2/{$codPrv}/{$numEnv}"     => 'municipios_avances_Navarra_2_0.csv',
    "/descargas/csv/data/getEscrutinioTotales/2/{$numEnv}"               => 'totales_escrutinio_2_0.csv',
    "/descargas/csv/data/getEscrutinioMunicipios/2/{$codPrv}/{$numEnv}"  => 'municipios_escrutinio_Navarra_2_0.csv',
];

foreach ($targets as $endpoint => $filename) {
    $payload = dn_api_get($cfg, $endpoint);
    dn_atomic_write($dataDir . '/' . $filename, $payload);
}

$statePayload = json_encode([
    'numEnv'    => $numEnv,
    'updatedAt' => date('c'),
], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);

dn_atomic_write($stateFile, (string)$statePayload);
dn_log("Envío {$numEnv} sincronizado correctamente.");
exit(0);

// -----------------------------------------------------------------------------
// Funciones auxiliares
// -----------------------------------------------------------------------------
function dn_log(string $msg): void {
    echo '[' . date('Y-m-d H:i:s') . '] ' . $msg . PHP_EOL;
}

function dn_api_get(array $cfg, string $path): string {
    $url = rtrim($cfg['base_url'], '/') . $path;
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_TIMEOUT        => 20,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_USERAGENT      => $cfg['user_agent'] ?: 'DiarioDeNoticiasNavarra-Visor29N/1.0',
        CURLOPT_HTTPHEADER     => ['Accept: text/plain, text/csv, */*'],
    ]);

    if (!empty($cfg['api_user']) && !empty($cfg['api_pass'])) {
        curl_setopt($ch, CURLOPT_HTTPAUTH, CURLAUTH_BASIC);
        curl_setopt($ch, CURLOPT_USERPWD, $cfg['api_user'] . ':' . $cfg['api_pass']);
    }

    $body = curl_exec($ch);
    $errno = curl_errno($ch);
    $err = curl_error($ch);
    $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($errno !== 0) {
        dn_log("Error cURL ({$errno}) en {$path}: {$err}");
        exit(1);
    }

    if ($httpCode === 401 || $httpCode === 403) {
        dn_log("ERROR CRÍTICO HTTP {$httpCode} en {$path}. Deteniendo sin reintentos (Cap. 4 Manual).");
        exit(2);
    }

    if ($httpCode < 200 || $httpCode >= 300) {
        dn_log("HTTP {$httpCode} inesperado en {$path}.");
        exit(1);
    }

    return (string)$body;
}

function dn_atomic_write(string $destPath, string $content): void {
    $dir = dirname($destPath);
    $tmp = tempnam($dir, '.tmp_');
    if ($tmp === false) {
        dn_log("No se pudo crear archivo temporal en {$dir}. Revisa permisos de escritura.");
        exit(1);
    }
    if (file_put_contents($tmp, $content, LOCK_EX) === false) {
        @unlink($tmp);
        dn_log("Error escribiendo archivo temporal {$tmp}.");
        exit(1);
    }
    @chmod($tmp, 0644);
    if (!rename($tmp, $destPath)) {
        @unlink($tmp);
        dn_log("Error moviendo archivo temporal a {$destPath}.");
        exit(1);
    }
}
