<?php
require_once __DIR__ . '/includes/seo_helper.php';
$seo = dn_resolve_seo_meta(__DIR__ . '/data');
$h = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
?>
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <title><?= $h($seo['title']) ?></title>
  <meta name="description" content="<?= $h($seo['description']) ?>">
  <link rel="canonical" href="<?= $h($seo['url']) ?>">

  <!-- Open Graph / Redes Sociales -->
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Diario de Noticias de Navarra">
  <meta property="og:title" content="<?= $h($seo['og_title']) ?>">
  <meta property="og:url" content="<?= $h($seo['url']) ?>">
  <meta property="og:description" content="<?= $h($seo['og_description']) ?>">
  <meta name="twitter:title" content="<?= $h($seo['og_title']) ?>">
  <meta name="twitter:description" content="<?= $h($seo['og_description']) ?>">
  <meta name="twitter:card" content="summary_large_image">

  <!-- Tipografías editoriales -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Merriweather:ital,wght@0,700;0,900;1,700&display=swap" rel="stylesheet">

    <!-- Leaflet para mapa interactivo de los 272 municipios -->
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="">
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>

  <link rel="stylesheet" href="css/styles.css">
</head>
<body>

  <!-- Cabecera corporativa Diario de Noticias -->
  <header class="site-header">
    <div class="header-top">
      <div class="container header-top-inner">
        <a href="./" class="brand" id="brandHome" aria-label="Inicio visor electoral Diario de Noticias de Navarra">
          <span class="brand-kicker">DIARIO DE NOTICIAS DE NAVARRA</span>
          <span class="brand-title">Elecciones Generales <strong>29N</strong></span>
        </a>
        <div class="header-live-controls">
          <div class="live-pill" id="livePill">
            <span class="live-dot" aria-hidden="true"></span>
            <span id="liveStatusText">EN DIRECTO</span>
          </div>
          <button type="button" class="btn-icon" id="btnRefresh" title="Actualizar datos ahora" aria-label="Actualizar datos ahora">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>
            <span class="hide-xs">Actualizar</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Barra de progreso del escrutinio global -->
    <div class="scrutiny-ribbon">
      <div class="container scrutiny-ribbon-inner">
        <div class="ribbon-metric">
          <span class="ribbon-label">Escrutado en Navarra</span>
          <strong class="ribbon-value tabular" id="globalPctEscrutado">0,00%</strong>
        </div>
        <div class="ribbon-progress-wrap" aria-label="Progreso del escrutinio en Navarra">
          <div class="ribbon-progress-bar" id="globalProgressBar" style="width: 0%"></div>
        </div>
        <div class="ribbon-meta">
          <span id="globalUpdateTime" class="tabular">Esperando datos oficiales</span>
          <span class="ribbon-sep" aria-hidden="true">·</span>
          <label class="auto-refresh-toggle" title="Actualización automática cada 60 segundos">
            <input type="checkbox" id="toggleAutoRefresh" checked>
            <span>Auto</span>
          </label>
        </div>
      </div>
    </div>
  </header>

  <!-- Banner de aviso en modo simulacro/demo -->
  <div class="demo-banner hidden" id="demoBanner" role="status">
    <div class="container demo-banner-inner">
      <span><strong>MODO SIMULACIÓN (PRUEBAS):</strong> Los resultados 29N mostrados son ficticios para validar diseño, reparto de escaños y URLs antes del escrutinio oficial.</span>
      <button type="button" class="btn-demo-exit" id="btnExitDemo">Volver a datos oficiales</button>
    </div>
  </div>

  <!-- Navegación de ámbito y buscador de los 272 municipios -->
  <section class="scope-nav" aria-label="Selector de ámbito territorial">
    <div class="container">
      <div class="scope-search-row">
        <button type="button" class="btn-navarra-total active" id="btnNavarraTotal">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          Navarra (Total)
        </button>

        <div class="search-box-wrap">
          <svg class="search-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input
            type="search"
            id="municipioSearch"
            class="search-input"
            placeholder="Busca cualquiera de los 272 municipios de Navarra (ej. Pamplona, Tudela, Estella...)"
            autocomplete="off"
            aria-label="Buscar municipio de Navarra"
            aria-expanded="false"
            aria-controls="searchDropdown"
          >
          <button type="button" class="search-clear hidden" id="btnClearSearch" aria-label="Limpiar búsqueda">&times;</button>
          <ul class="search-dropdown hidden" id="searchDropdown" role="listbox"></ul>
        </div>
      </div>

      <!-- Accesos rápidos a municipios principales -->
      <div class="quick-chips" id="quickChips" aria-label="Municipios destacados"></div>
    </div>
  </section>

  <!-- Contenido Principal -->
  <main class="container main-content" id="mainContent">

    <!-- Cabecera del ámbito activo + Botones para compartir URL -->
    <section class="scope-hero">
      <div class="scope-hero-text">
        <div class="breadcrumb" id="scopeBreadcrumb">
          <span>Congreso de los Diputados</span>
          <span aria-hidden="true">/</span>
          <span id="breadcrumbCurrent">Comunidad Foral de Navarra</span>
        </div>
        <h1 class="scope-title" id="scopeTitle">Navarra · Resultados 29N</h1>
        <p class="scope-subtitle" id="scopeSubtitle">Circunscripción de Navarra · 5 escaños en juego</p>
      </div>

      <!-- Barra de compartir URL específica del ámbito/municipio -->
      <div class="share-bar" aria-label="Compartir resultados de este ámbito">
        <span class="share-label">Compartir enlace:</span>
        <div class="share-buttons">
          <a href="#" class="share-btn share-wa" id="shareWa" target="_blank" rel="noopener noreferrer" aria-label="Compartir en WhatsApp" title="WhatsApp">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.47 0 .1 5.37.1 11.96c0 2.11.55 4.17 1.6 5.98L0 24l6.23-1.63a11.9 11.9 0 0 0 5.83 1.49h.01c6.59 0 11.96-5.37 11.96-11.96 0-3.2-1.25-6.2-3.51-8.42zM12.07 21.84h-.01a9.9 9.9 0 0 1-5.05-1.38l-.36-.22-3.7.97.99-3.61-.24-.37a9.89 9.89 0 0 1-1.52-5.27c0-5.46 4.44-9.9 9.9-9.9 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.9 7.01c0 5.46-4.45 9.87-9.91 9.87zm5.43-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35z"/></svg>
          </a>
          <a href="#" class="share-btn share-x" id="shareX" target="_blank" rel="noopener noreferrer" aria-label="Compartir en X" title="Compartir en X">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
          </a>
          <a href="#" class="share-btn share-fb" id="shareFb" target="_blank" rel="noopener noreferrer" aria-label="Compartir en Facebook" title="Facebook">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M22.675 0H1.325C.593 0 0 .593 0 1.325v21.351C0 23.407.593 24 1.325 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116c.73 0 1.323-.593 1.323-1.325V1.325C24 .593 23.407 0 22.675 0z"/></svg>
          </a>
          <a href="#" class="share-btn share-tg" id="shareTg" target="_blank" rel="noopener noreferrer" aria-label="Compartir en Telegram" title="Telegram">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
          </a>
          <button type="button" class="share-btn share-copy" id="shareCopy" aria-label="Copiar enlace" title="Copiar enlace">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
            <span class="share-copy-text" id="shareCopyText">Copiar URL</span>
          </button>
        </div>
      </div>
    </section>

    <!-- Selector de convocatoria (2026 en directo vs Referencia 2023) -->
    <div class="year-switcher-bar">
      <div class="segmented-control" role="tablist" aria-label="Convocatoria electoral">
        <button type="button" class="seg-btn active" data-year="2026" role="tab" aria-selected="true">29N 2026 <span class="seg-tag">Directo</span></button>
        <button type="button" class="seg-btn" data-year="2023" role="tab" aria-selected="false">23J 2023 <span class="seg-tag">Definitivo</span></button>
      </div>
      <div class="scope-scrutiny-badge" id="scopeScrutinyBadge">
        Escrutado: <strong class="tabular" id="scopePctEscrutado">0,00%</strong>
      </div>
    </div>

    <!-- Tarjetas KPI principales -->
    <section class="kpi-grid" aria-label="Indicadores clave de participación y escrutinio">
      <article class="kpi-card">
        <span class="kpi-label">Escrutado</span>
        <div class="kpi-value tabular" id="kpiEscrutado">0,00%</div>
        <div class="kpi-sub tabular" id="kpiMesas">0 mesas · Censo: 0</div>
      </article>
      <article class="kpi-card">
        <span class="kpi-label">Participación</span>
        <div class="kpi-value tabular" id="kpiParticipacion">0,00%</div>
        <div class="kpi-sub tabular" id="kpiParticipacionDiff">— vs 2023</div>
      </article>
      <article class="kpi-card">
        <span class="kpi-label">Abstención</span>
        <div class="kpi-value tabular" id="kpiAbstencion">0,00%</div>
        <div class="kpi-sub tabular" id="kpiAbstencionVotos">0 electores</div>
      </article>
      <article class="kpi-card">
        <span class="kpi-label">Blancos y Nulos</span>
        <div class="kpi-value tabular" id="kpiBlancosNulos">0 / 0</div>
        <div class="kpi-sub tabular" id="kpiBlancosNulosPct">0,00% · 0,00%</div>
      </article>
    </section>

    <!-- Bloque de Avances de participación (14:00 y 18:00) -->
    <section class="card advances-card" id="advancesSection" aria-label="Avances de participación">
      <div class="card-header-inline">
        <div>
          <h2 class="card-title">Avances de participación · 29N</h2>
          <p class="card-desc">Mesas constituidas y cortes oficiales de participación de las 14:00 y 18:00 horas.</p>
        </div>
        <span class="badge-outline tabular" id="advConstituidas">Constitución: 0 / 0 mesas</span>
      </div>
      <div class="advances-grid">
        <div class="advance-box">
          <div class="advance-time">1.er avance · 14:00 h</div>
          <div class="advance-pct tabular" id="adv1Pct">Pendiente</div>
          <div class="advance-meta tabular" id="adv1Meta">Sin datos comunicados</div>
        </div>
        <div class="advance-box">
          <div class="advance-time">2.º avance · 18:00 h</div>
          <div class="advance-pct tabular" id="adv2Pct">Pendiente</div>
          <div class="advance-meta tabular" id="adv2Meta">Sin datos comunicados</div>
        </div>
      </div>
    </section>

    <!-- Bloque de Hemiciclo (Solo visible en Navarra Total) -->
    <section class="card hemicycle-card" id="hemicycleSection" aria-label="Reparto de los 5 diputados de Navarra">
      <div class="card-header-inline">
        <div>
          <h2 class="card-title">Reparto de escaños en Navarra</h2>
          <p class="card-desc">5 diputados al Congreso por la circunscripción de Navarra</p>
        </div>
        <div class="seat-battle-pill hidden" id="seatBattlePill"></div>
      </div>

      <div class="hemicycle-layout">
        <div class="hemicycle-svg-wrap" id="hemicycleSvgWrap" aria-hidden="true"></div>
        <div class="hemicycle-legend" id="hemicycleLegend"></div>
      </div>
    </section>

        <!-- Mapa interactivo de los 272 municipios de Navarra -->
    <section class="card map-card" id="mapSection" aria-label="Mapa electoral de los 272 municipios de Navarra">
      <div class="card-header-inline">
        <div>
          <h2 class="card-title">Mapa electoral de Navarra</h2>
          <p class="card-desc">Toca cualquier municipio para abrir sus resultados y su URL. El municipio activo aparece destacado.</p>
        </div>
        <div class="map-controls">
          <div class="map-mode-switch" role="group" aria-label="Variable del mapa">
            <button type="button" class="map-mode-btn active" data-mode="winner">1.ª fuerza</button>
            <button type="button" class="map-mode-btn" data-mode="participation">Participación</button>
          </div>
          <button type="button" class="btn-outline-sm" id="btnResetMapZoom" title="Ver toda Navarra">Ver Navarra</button>
        </div>
      </div>

      <div class="map-stage">
        <div id="navarraMap" class="navarra-map"></div>
        <div id="mapTooltip" class="map-floating-tooltip hidden" aria-hidden="true"></div>
        <div id="mapPlaceholder" class="map-placeholder hidden">
          <div class="map-placeholder-inner">
            <strong>Falta la capa geográfica de municipios</strong>
            <p>Coloca el archivo <code>navarra_municipios.geojson</code> (IDENA / IGN) dentro de la carpeta <code>data/</code> para activar automáticamente el mapa interactivo de los 272 municipios.</p>
          </div>
        </div>
      </div>

      <div class="map-legend" id="mapLegend" aria-label="Leyenda del mapa"></div>
    </section>

    <!-- Aviso informativo cuando el escrutinio está al 0% -->
    <div class="zero-notice hidden" id="zeroNotice">
      <div class="zero-notice-icon" aria-hidden="true">i</div>
      <div class="zero-notice-body">
        <strong>Escrutinio del 29N pendiente de publicación oficial</strong>
        <p>El recuento provisional comenzará a las 20:00 h y los primeros resultados oficiales se publicarán a partir de las 21:00 h. Mientras tanto, puedes consultar los resultados definitivos del 23J de 2023 o activar el modo simulación para pruebas.</p>
        <div class="zero-notice-actions">
          <button type="button" class="btn-secondary-sm" id="btnSwitchTo2023">Ver resultados 2023</button>
          <button type="button" class="btn-outline-sm" id="btnEnableDemoFromNotice">Probar con datos simulados</button>
        </div>
      </div>
    </div>

    <!-- Tabla principal de resultados por candidatura -->
    <section class="card results-card" aria-label="Resultados por candidatura">
      <div class="card-header-inline">
        <div>
          <h2 class="card-title" id="resultsTableTitle">Resultados por candidatura</h2>
          <p class="card-desc" id="resultsTableSubtitle">Ordenados por número de votos válidos. Comparativa directa frente a las Generales de julio de 2023.</p>
        </div>
        <div class="coalition-note-badge" id="coalitionNoteBadge" title="En 2026 UPN y PP concurren en coalición (UPN-PP). En 2023 se presentaron por separado.">
          Nota: UPN-PP vs suma UPN+PP (2023)
        </div>
      </div>

      <div class="results-table-wrap">
        <table class="results-table" id="resultsTable">
          <thead>
            <tr>
              <th class="col-party">Candidatura</th>
              <th class="col-seats num" id="thSeats">Esc.</th>
              <th class="col-pct num">% Votos</th>
              <th class="col-diff num">Dif. 23J</th>
              <th class="col-votes num">Votos</th>
            </tr>
          </thead>
          <tbody id="resultsTableBody"></tbody>
        </table>
      </div>

      <p class="methodology-note" id="methodologyNote">
        <strong>Nota metodológica:</strong> En 2026, UPN y PP concurren en coalición (UPN-PP); la diferencia frente a 2023 se calcula comparando con la suma de ambas candidaturas en julio de 2023 (PP + U.P.N.). Fuente: Ministerio del Interior.
      </p>
    </section>

    <!-- Explorador completo de los 272 municipios de Navarra -->
    <section class="card municipalities-card" aria-label="Tabla de los 272 municipios de Navarra">
      <div class="card-header-inline">
        <div>
          <h2 class="card-title">Resultados en los 272 municipios de Navarra</h2>
          <p class="card-desc">Haz clic en cualquier localidad para abrir su página dedicada y compartir su URL.</p>
        </div>
        <div class="mun-table-controls">
          <input type="search" id="munTableFilter" class="input-sm" placeholder="Filtrar municipio..." aria-label="Filtrar tabla de municipios">
          <select id="munTableSort" class="select-sm" aria-label="Ordenar municipios">
            <option value="censo">Mayor censo</option>
            <option value="name">Orden alfabético</option>
            <option value="participacion">Mayor participación</option>
            <option value="escrutado">Mayor escrutinio</option>
          </select>
        </div>
      </div>

      <div class="mun-table-wrap">
        <table class="mun-table">
          <thead>
            <tr>
              <th>Municipio</th>
              <th class="num">Censo</th>
              <th class="num">Escrutado</th>
              <th class="num">Part.</th>
              <th>1.ª fuerza</th>
              <th class="num">% 1.ª</th>
            </tr>
          </thead>
          <tbody id="munTableBody"></tbody>
        </table>
      </div>
      <div class="mun-table-footer">
        <span id="munTableCount" class="tabular">Mostrando 25 de 272 municipios</span>
        <button type="button" class="btn-outline-sm" id="btnToggleAllMuns">Mostrar los 272 municipios</button>
      </div>
    </section>

  </main>

  <!-- Pie de página editorial -->
  <footer class="site-footer">
    <div class="container footer-inner">
      <div class="footer-brand">
        <strong>Diario de Noticias de Navarra</strong> · Especial Elecciones Generales 29N 2026
      </div>
      <div class="footer-meta">
        <span>Fuente oficial: Ministerio del Interior (API de Prensa 29N 2026)</span>
        <span aria-hidden="true">·</span>
        <button type="button" class="footer-link-btn" id="btnFooterDemo">Activar/Desactivar simulación de pruebas</button>
      </div>
    </div>
  </footer>

  <!-- Toast de notificaciones -->
  <div class="toast hidden" id="toast" role="status" aria-live="polite"></div>

  <script src="js/config.js"></script>
  <script src="js/parser.js"></script>
  <script src="js/simulator.js"></script>
  <script src="js/map.js"></script>
  <script src="js/embed.js"></script>
  <script src="js/app.js"></script>
</body>
</html>
