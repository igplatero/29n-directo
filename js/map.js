/**
 * Mapa interactivo de los 272 municipios de Navarra
 * - Coropleta editorial limpia sobre lienzo neutro
 * - Tooltip único flotante (evita carteles fijos o duplicados al mover el ratón)
 * - Logotipos de candidaturas con fallback seguro
 */
window.DN_MAP = (() => {
  const CFG = window.DN_CONFIG;
  const PARSER = window.DN_PARSER;

  let map = null;
  let geoLayer = null;
  let geoData = null;
  let geoLoaded = false;
  let geoError = false;
  let mapMode = 'winner'; // 'winner' | 'participation'
  let lastRenderArgs = null;
  let layerByCode = {};
  let hoveredLayer = null;

  function extractMunCode(props, munsByCode, munsBySlug) {
    if (!props) return null;

    const codeKeys = [
      'CMUN', 'cmun', 'CMUNICIPIO', 'cmunicipio', 'COD_MUN', 'cod_mun', 'CODIGO', 'codigo',
      'CUMUN', 'cumun', 'INE', 'ine', 'ine_code', 'COD_INE', 'cod_ine',
      'NATCODE', 'natcode', 'c_muni', 'MUNI', 'muni', 'id'
    ];
    for (const k of codeKeys) {
      if (props[k] === undefined || props[k] === null) continue;
      const raw = String(props[k]).replace(/\D/g, '');
      if (!raw) continue;
      if (raw.length <= 3) {
        const c3 = raw.padStart(3, '0');
        if (munsByCode[c3]) return c3;
      }
      if (raw.length === 5 && raw.startsWith('31')) {
        const c3 = raw.slice(2);
        if (munsByCode[c3]) return c3;
      }
      if (raw.length >= 5) {
        const last3 = raw.slice(-3);
        const prev2 = raw.slice(-5, -3);
        if (prev2 === '31' && munsByCode[last3]) return last3;
      }
    }

    const nameKeys = ['NAMEUNIT', 'NOMBRE', 'nombre', 'MUNICIPIO', 'municipio', 'name', 'NAME', 'NOM_MUN', 'rotulo'];
    for (const k of nameKeys) {
      if (!props[k]) continue;
      const slug = PARSER.slugify(String(props[k]));
      if (munsBySlug[slug]) return munsBySlug[slug].code;
    }

    return null;
  }

  function getParticipationColor(pct) {
    if (!pct || pct <= 0) return '#E5E7EB';
    if (pct >= 75) return '#003B60';
    if (pct >= 70) return '#005B94';
    if (pct >= 65) return '#257EB5';
    if (pct >= 60) return '#5FA3CE';
    if (pct >= 50) return '#9CC7E3';
    return '#D2E7F4';
  }

  function getPartyMeta(siglas) {
    const s = (siglas || '').trim();
    return CFG.parties[s] || CFG.parties[s.toUpperCase()] || {
      color: CFG.defaultPartyColor,
      shortName: s,
      logo: null,
    };
  }

  function renderLogoImg(meta, cls = 'party-logo-xs') {
    if (!meta || !meta.logo) return '';
    return `<img src="${meta.logo}" alt="" class="${cls}" loading="lazy" onerror="this.style.display='none'">`;
  }

  function fmtPct(n) {
    return `${(n || 0).toFixed(2).replace('.', ',')}%`;
  }

  function fmtInt(n) {
    return new Intl.NumberFormat('es-ES').format(Math.round(n || 0));
  }

  // Gestión del tooltip único flotante (imposible que se acumulen carteles)
  function showFloatingTooltip(html, originalEvent) {
    const tt = document.getElementById('mapTooltip');
    const stage = document.querySelector('.map-stage');
    if (!tt || !stage || !originalEvent) return;

    tt.innerHTML = html;
    tt.classList.remove('hidden');

    const rect = stage.getBoundingClientRect();
    const x = originalEvent.clientX - rect.left;
    const y = originalEvent.clientY - rect.top;

    const ttW = tt.offsetWidth || 210;
    const ttH = tt.offsetHeight || 72;

    let left = x + 14;
    let top = y - ttH - 12;

    if (left + ttW > rect.width - 10) left = x - ttW - 14;
    if (left < 10) left = 10;
    if (top < 10) top = y + 16;

    tt.style.left = `${left}px`;
    tt.style.top = `${top}px`;
  }

  function hideFloatingTooltip() {
    const tt = document.getElementById('mapTooltip');
    if (tt) tt.classList.add('hidden');
  }

  function initLeaflet() {
    if (map || typeof L === 'undefined') return;

    map = L.map('navarraMap', {
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: false,
      minZoom: 7,
      maxZoom: 13,
      zoomSnap: 0.25,
    });

    map.setView([42.695, -1.676], 8.5);

    // Ocultar cartel siempre que se mueva, haga zoom o salga el puntero del mapa
    map.on('movestart zoomstart', hideFloatingTooltip);
    const mapEl = document.getElementById('navarraMap');
    if (mapEl) {
      mapEl.addEventListener('mouseleave', () => {
        hideFloatingTooltip();
        if (hoveredLayer && geoLayer) {
          geoLayer.resetStyle(hoveredLayer);
          hoveredLayer = null;
        }
      });
    }
  }

  async function ensureGeoLoaded() {
    if (geoLoaded || geoError) return;
    const url = CFG.files.geojsonMunicipios || 'data/navarra_municipios.geojson';
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      geoData = await res.json();
      geoLoaded = true;
    } catch (err) {
      geoError = true;
      console.info('[DN_MAP] GeoJSON de municipios no encontrado en', url);
    }
  }

  function showPlaceholder() {
    const ph = document.getElementById('mapPlaceholder');
    const canvas = document.getElementById('navarraMap');
    if (ph) ph.classList.remove('hidden');
    if (canvas) canvas.classList.add('hidden');
  }

  function hidePlaceholder() {
    const ph = document.getElementById('mapPlaceholder');
    const canvas = document.getElementById('navarraMap');
    if (ph) ph.classList.add('hidden');
    if (canvas) canvas.classList.remove('hidden');
  }

  function renderLegend(munsList) {
    const el = document.getElementById('mapLegend');
    if (!el) return;

    if (mapMode === 'participation') {
      el.innerHTML = `
        <span class="map-legend-item"><i style="background:#D2E7F4"></i>&lt;50%</span>
        <span class="map-legend-item"><i style="background:#9CC7E3"></i>50–60%</span>
        <span class="map-legend-item"><i style="background:#5FA3CE"></i>60–65%</span>
        <span class="map-legend-item"><i style="background:#257EB5"></i>65–70%</span>
        <span class="map-legend-item"><i style="background:#005B94"></i>70–75%</span>
        <span class="map-legend-item"><i style="background:#003B60"></i>&gt;75%</span>
        <span class="map-legend-item"><i style="background:#E5E7EB"></i>Sin datos</span>
      `;
      return;
    }

    const counts = {};
    for (const m of munsList) {
      if (m.pctEscrutado <= 0) continue;
      const top = [...m.candidaturas].sort((a, b) => b.votos - a.votos)[0];
      if (top && top.votos > 0) {
        counts[top.siglas] = (counts[top.siglas] || 0) + 1;
      }
    }

    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (entries.length === 0) {
      el.innerHTML = `<span class="map-legend-item"><i style="background:#E5E7EB"></i>Sin datos escrutados (0%)</span>`;
      return;
    }

    el.innerHTML = entries.map(([siglas, count]) => {
      const meta = getPartyMeta(siglas);
      return `<span class="map-legend-item"><i style="background:${meta.color}"></i>${meta.shortName} (${count})</span>`;
    }).join('') + `<span class="map-legend-item"><i style="background:#E5E7EB"></i>Sin datos</span>`;
  }

  async function update({ munsData, selectedMunCode, selectedYear, onSelectMun }) {
    lastRenderArgs = { munsData, selectedMunCode, selectedYear, onSelectMun };
    hideFloatingTooltip();
    await ensureGeoLoaded();

    if (geoError || !geoData) {
      showPlaceholder();
      return;
    }

    hidePlaceholder();
    initLeaflet();

    const byCode = munsData.byCode;
    const bySlug = munsData.bySlug;

    if (geoLayer) {
      map.removeLayer(geoLayer);
      geoLayer = null;
    }
    layerByCode = {};
    hoveredLayer = null;

    geoLayer = L.geoJSON(geoData, {
      style: (feature) => {
        const code = extractMunCode(feature.properties, byCode, bySlug);
        const m = code ? byCode[code] : null;
        const isSelected = Boolean(selectedMunCode && code === selectedMunCode);

        let fillColor = '#E5E7EB';
        let fillOpacity = 0.9;

        if (m && m.pctEscrutado > 0) {
          if (mapMode === 'participation') {
            fillColor = getParticipationColor(m.pctParticipacion);
          } else {
            const top = [...m.candidaturas].sort((a, b) => b.votos - a.votos)[0];
            if (top && top.votos > 0) {
              fillColor = getPartyMeta(top.siglas).color;
              fillOpacity = Math.min(0.95, Math.max(0.55, 0.45 + (top.pct / 100)));
            }
          }
        }

        if (selectedMunCode && !isSelected) {
          fillOpacity = fillOpacity * 0.45;
        }

        return {
          fillColor,
          fillOpacity: isSelected ? 1 : fillOpacity,
          color: isSelected ? '#111827' : '#FFFFFF',
          weight: isSelected ? 3 : 0.9,
          opacity: 1,
        };
      },
      onEachFeature: (feature, layer) => {
        const code = extractMunCode(feature.properties, byCode, bySlug);
        const m = code ? byCode[code] : null;
        if (!m) return;

        layerByCode[code] = layer;

        const top = [...m.candidaturas].sort((a, b) => b.votos - a.votos)[0];
        const hasVotes = m.pctEscrutado > 0 && top && top.votos > 0;
        const meta = hasVotes ? getPartyMeta(top.siglas) : null;

        const winnerHtml = hasVotes
          ? `<div class="map-tt-row">${renderLogoImg(meta)}<span class="map-tt-dot" style="background:${meta.color}"></span><strong>${meta.shortName}</strong> · ${fmtPct(top.pct)} (${fmtInt(top.votos)} v.)</div>`
          : `<div class="map-tt-row" style="color:#6B7280">Escrutinio pendiente (0%)</div>`;

        const tooltipHtml = `
          <div class="map-tt-title">${m.nombre}</div>
          ${winnerHtml}
          <div class="map-tt-meta">Escrutado: ${fmtPct(m.pctEscrutado)} · Part.: ${fmtPct(m.pctParticipacion)}</div>
        `;

        layer.on({
          mouseover: (e) => {
            if (hoveredLayer && hoveredLayer !== e.target && geoLayer) {
              geoLayer.resetStyle(hoveredLayer);
            }
            if (code !== selectedMunCode) {
              e.target.setStyle({ weight: 2, color: '#111827' });
              hoveredLayer = e.target;
            }
            showFloatingTooltip(tooltipHtml, e.originalEvent);
          },
          mousemove: (e) => {
            showFloatingTooltip(tooltipHtml, e.originalEvent);
          },
          mouseout: (e) => {
            if (code !== selectedMunCode && geoLayer) {
              geoLayer.resetStyle(e.target);
            }
            if (hoveredLayer === e.target) hoveredLayer = null;
            hideFloatingTooltip();
          },
          click: () => {
            hideFloatingTooltip();
            if (typeof onSelectMun === 'function') onSelectMun(code);
          },
        });
      },
    }).addTo(map);

    setTimeout(() => {
      if (!map || !geoLayer) return;
      map.invalidateSize();
      if (selectedMunCode && layerByCode[selectedMunCode]) {
        const target = layerByCode[selectedMunCode];
        target.bringToFront();
        map.fitBounds(target.getBounds(), { padding: [50, 50], maxZoom: 10.5, animate: true });
      } else {
        map.fitBounds(geoLayer.getBounds(), { padding: [14, 14], animate: true });
      }
    }, 60);

    renderLegend(munsData.list);
  }

  function bindControls() {
    document.querySelectorAll('.map-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        mapMode = btn.dataset.mode;
        document.querySelectorAll('.map-mode-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.mode === mapMode);
        });
        if (lastRenderArgs) update(lastRenderArgs);
      });
    });

    const resetBtn = document.getElementById('btnResetMapZoom');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (map && geoLayer) {
          map.fitBounds(geoLayer.getBounds(), { padding: [14, 14], animate: true });
        }
      });
    }
  }

  bindControls();

  return { update };
})();
