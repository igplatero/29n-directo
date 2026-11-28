/**
 * Mapa interactivo de los 272 municipios de Navarra
 * Estilo editorial limpio (sin mapa base recargado, coropleta sobre lienzo neutro)
 * Compatible con GeoJSON oficial de IDENA / IGN / INE en data/navarra_municipios.geojson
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

  // Extrae el código municipal de 3 dígitos (001-909) desde cualquier esquema oficial (IDENA, IGN, INE)
  function extractMunCode(props, munsByCode, munsBySlug) {
    if (!props) return null;

    // 1. Intentar por códigos numéricos habituales
    const codeKeys = [
      'CMUN', 'cmun', 'COD_MUN', 'cod_mun', 'CODIGO', 'codigo',
      'CUMUN', 'cumun', 'INE', 'ine', 'ine_code', 'COD_INE', 'cod_ine',
      'NATCODE', 'natcode', 'c_muni', 'MUNI', 'muni', 'id'
    ];
    for (const k of codeKeys) {
      if (props[k] === undefined || props[k] === null) continue;
      const raw = String(props[k]).replace(/\D/g, '');
      if (!raw) continue;
      // Caso 3 dígitos directos (ej. "201")
      if (raw.length === 3 && munsByCode[raw]) return raw;
      // Caso 5 dígitos INE provincia+municipio (ej. "31201")
      if (raw.length === 5 && raw.startsWith('31')) {
        const c3 = raw.slice(2);
        if (munsByCode[c3]) return c3;
      }
      // Caso NATCODE IGN 11 dígitos (ej. "34153131201")
      if (raw.length >= 5) {
        const last3 = raw.slice(-3);
        const prev2 = raw.slice(-5, -3);
        if (prev2 === '31' && munsByCode[last3]) return last3;
      }
    }

    // 2. Fallback por nombre del municipio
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
    };
  }

  function fmtPct(n) {
    return `${(n || 0).toFixed(2).replace('.', ',')}%`;
  }

  function fmtInt(n) {
    return new Intl.NumberFormat('es-ES').format(Math.round(n || 0));
  }

  function initLeaflet() {
    if (map || typeof L === 'undefined') return;

    map = L.map('navarraMap', {
      zoomControl: true,
      scrollWheelZoom: false, // Evita secuestrar el scroll en móvil y escritorio
      attributionControl: false,
      minZoom: 7,
      maxZoom: 13,
      zoomSnap: 0.25,
    });

    map.setView([42.695, -1.676], 8.5);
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

    // Contar municipios ganados por cada partido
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

    geoLayer = L.geoJSON(geoData, {
      style: (feature) => {
        const code = extractMunCode(feature.properties, byCode, bySlug);
        const m = code ? byCode[code] : null;
        const isSelected = Boolean(selectedMunCode && code === selectedMunCode);

        let fillColor = '#E5E7EB'; // Sin datos / 0% escrutado
        let fillOpacity = 0.9;

        if (m && m.pctEscrutado > 0) {
          if (mapMode === 'participation') {
            fillColor = getParticipationColor(m.pctParticipacion);
          } else {
            const top = [...m.candidaturas].sort((a, b) => b.votos - a.votos)[0];
            if (top && top.votos > 0) {
              fillColor = getPartyMeta(top.siglas).color;
              // Sutil variación de opacidad según fuerza de la victoria (entre 0.55 y 0.95)
              fillOpacity = Math.min(0.95, Math.max(0.55, 0.45 + (top.pct / 100)));
            }
          }
        }

        // Si hay un municipio activo, atenuamos ligeramente el resto para destacar el seleccionado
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
        const winnerHtml = hasVotes
          ? `<div class="map-tt-row"><span class="map-tt-dot" style="background:${getPartyMeta(top.siglas).color}"></span><strong>${getPartyMeta(top.siglas).shortName}</strong> · ${fmtPct(top.pct)} (${fmtInt(top.votos)} v.)</div>`
          : `<div class="map-tt-row" style="color:#6B7280">Escrutinio pendiente (0%)</div>`;

        layer.bindTooltip(`
          <div class="map-tooltip">
            <div class="map-tt-title">${m.nombre}</div>
            ${winnerHtml}
            <div class="map-tt-meta">Escrutado: ${fmtPct(m.pctEscrutado)} · Part.: ${fmtPct(m.pctParticipacion)}</div>
          </div>
        `, { sticky: true, direction: 'top', opacity: 0.97 });

        layer.on({
          mouseover: (e) => {
            if (code !== selectedMunCode) {
              e.target.setStyle({ weight: 2, color: '#111827' });
              e.target.bringToFront();
              if (selectedMunCode && layerByCode[selectedMunCode]) {
                layerByCode[selectedMunCode].bringToFront();
              }
            }
          },
          mouseout: (e) => {
            if (code !== selectedMunCode && geoLayer) {
              geoLayer.resetStyle(e.target);
            }
          },
          click: () => {
            if (typeof onSelectMun === 'function') onSelectMun(code);
          },
        });
      },
    }).addTo(map);

    // Ajustar encuadre: si hay municipio activo, destacarlo y centrarlo con contexto; si no, toda Navarra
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
