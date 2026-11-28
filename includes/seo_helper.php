<?php
/**
 * Helper PHP de SEO y Open Graph dinámico por municipio
 * Lee los CSV oficiales del Ministerio del Interior en el servidor para que
 * WhatsApp, X, Facebook y Telegram muestren la tarjeta exacta de cada municipio.
 */

function dn_slugify(string $text): string {
    $text = mb_strtolower($text, 'UTF-8');
    $map = [
        'á'=>'a','é'=>'e','í'=>'i','ó'=>'o','ú'=>'u','ü'=>'u','ñ'=>'n',
        'à'=>'a','è'=>'e','ì'=>'i','ò'=>'o','ù'=>'u','ç'=>'c'
    ];
    $text = strtr($text, $map);
    $text = preg_replace('/[^a-z0-9]+/', '-', $text);
    return trim((string)$text, '-');
}

function dn_fmt_pct(int $raw): string {
    return number_format($raw / 100, 2, ',', '.') . '%';
}

function dn_get_base_url(): string {
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (isset($_SERVER['SERVER_PORT']) && (int)$_SERVER['SERVER_PORT'] === 443)
        || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');
    $scheme = $isHttps ? 'https' : 'http';
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    $uri = $_SERVER['REQUEST_URI'] ?? '/';
    return $scheme . '://' . $host . $uri;
}

function dn_resolve_seo_meta(string $dataDir): array {
    $munParam = isset($_GET['municipio']) ? trim((string)$_GET['municipio']) : '';
    $year = (isset($_GET['ano']) && $_GET['ano'] === '2023') ? '2023' : '2026';
    $yearLabel = ($year === '2026') ? '29N 2026' : '23J 2023';

    $meta = [
        'title' => "Resultados Elecciones Generales {$yearLabel} en Navarra en directo | Diario de Noticias",
        'description' => "Sigue en directo el escrutinio y los resultados de las elecciones generales del 29 de noviembre de 2026 en Navarra y en sus 272 municipios. Diario de Noticias de Navarra.",
        'og_title' => "Resultados {$yearLabel} en Navarra en directo | Diario de Noticias",
        'og_description' => "Consulta el escrutinio en tiempo real del Congreso de los Diputados en Navarra y municipio a municipio.",
        'url' => dn_get_base_url(),
        'municipio_nombre' => null,
        'municipio_slug' => null,
    ];

    if ($munParam === '') {
        // Leer resumen Navarra total si hay escrutinio > 0
        $totFile = ($year === '2026')
            ? $dataDir . '/totales_escrutinio_2_0.csv'
            : $dataDir . '/totales_escrutinio_2_07-23_ant.csv';

        if (is_readable($totFile) && ($fh = fopen($totFile, 'r')) !== false) {
            while (($line = fgets($fh)) !== false) {
                $c = explode(';', rtrim($line, "\r\n"));
                if (($c[1] ?? '') === 'PR' && ($c[3] ?? '') === '31') {
                    $pctEscr = (int)trim($c[9] ?? '0');
                    if ($pctEscr > 0) {
                        $winner = '';
                        $winnerVotes = 0;
                        $winnerPct = 0;
                        for ($i = 22; $i + 4 < count($c); $i += 5) {
                            $v = (int)trim($c[$i + 2] ?? '0');
                            if ($v > $winnerVotes) {
                                $winnerVotes = $v;
                                $winner = trim($c[$i + 1] ?? '');
                                $winnerPct = (int)trim($c[$i + 3] ?? '0');
                            }
                        }
                        if ($winner !== '') {
                            $escrTxt = dn_fmt_pct($pctEscr);
                            $winPctTxt = dn_fmt_pct($winnerPct);
                            $meta['og_description'] = "Con el {$escrTxt} escrutado en Navarra, {$winner} lidera con el {$winPctTxt} de los votos. Sigue el recuento en directo en Diario de Noticias.";
                            $meta['description'] = $meta['og_description'];
                        }
                    }
                    break;
                }
            }
            fclose($fh);
        }
        return $meta;
    }

    // Buscar municipio concreto en el CSV de Navarra (272 municipios)
    $targetSlug = dn_slugify($munParam);
    $munFile = ($year === '2026')
        ? $dataDir . '/municipios_escrutinio_Navarra_2_0.csv'
        : $dataDir . '/municipios_escrutinio_Navarra_2_07-23_ant.csv';

    if (is_readable($munFile) && ($fh = fopen($munFile, 'r')) !== false) {
        while (($line = fgets($fh)) !== false) {
            $c = explode(';', rtrim($line, "\r\n"));
            if (count($c) < 25) continue;
            if (trim($c[2] ?? '') !== '31' || trim($c[5] ?? '') !== '99') continue;

            $code = trim($c[4] ?? '');
            $nombre = trim($c[6] ?? '');
            $slug = dn_slugify($nombre);

            if ($slug === $targetSlug || $code === $munParam) {
                $pctEscr = (int)trim($c[12] ?? '0');
                $pctPart = (int)trim($c[14] ?? '0');
                $winner = '';
                $winnerVotes = 0;
                $winnerPct = 0;

                for ($i = 21; $i + 3 < count($c); $i += 4) {
                    $v = (int)trim($c[$i + 2] ?? '0');
                    if ($v > $winnerVotes) {
                        $winnerVotes = $v;
                        $winner = trim($c[$i + 1] ?? '');
                        $winnerPct = (int)trim($c[$i + 3] ?? '0');
                    }
                }

                $meta['municipio_nombre'] = $nombre;
                $meta['municipio_slug'] = $slug;
                $meta['title'] = "Resultados {$yearLabel} en {$nombre} | Diario de Noticias de Navarra";
                $meta['og_title'] = "Elecciones {$yearLabel} en {$nombre}: resultados en directo";

                if ($pctEscr > 0 && $winner !== '') {
                    $escrTxt = dn_fmt_pct($pctEscr);
                    $partTxt = dn_fmt_pct($pctPart);
                    $winPctTxt = dn_fmt_pct($winnerPct);
                    $meta['og_description'] = "En {$nombre} ({$escrTxt} escrutado, participación del {$partTxt}), gana {$winner} con el {$winPctTxt}. Consulta el desglose completo en Diario de Noticias.";
                } else {
                    $meta['og_description'] = "Sigue en directo el escrutinio, participación y resultados de las Elecciones Generales {$yearLabel} en {$nombre} (Navarra). Diario de Noticias.";
                }
                $meta['description'] = $meta['og_description'];
                break;
            }
        }
        fclose($fh);
    }

    return $meta;
}
