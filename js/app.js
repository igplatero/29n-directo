/**
 * Aplicación principal · Visor Electoral 29N 2026 en Navarra
 * Diario de Noticias de Navarra
 */
(() => {
  const CFG = window.DN_CONFIG;
  const PARSER = window.DN_PARSER;
  const SIM = window.DN_SIMULATOR;

  const state = {
    officialData: null,
    activeData: null,
    selectedYear: '2026',      // '2026' | '2023'
    selectedMunCode: null,     // null => Navarra (Total)
    demoMode: false,
    showAllMuns: false,
    autoRefreshTimer: null,
    searchFocusIdx: -1,
  };

  // Utilidades de formato numérico español
  const fmtInt = (n) => new Intl.NumberFormat('es-ES').format(Math.round(n || 0));
  const fmtPct = (n) => `${(n || 0).toFixed(2).replace('.', ',')}%`;
  const fmtDiffPct = (n) => {
    if (n === null || n === undefined || Number.isNaN(n)) return '—';
    const sign = n > 0 ? '+' : '';
    return `${sign}${n.toFixed(2).replace('.', ',')} pp`;
  };
  const fmtDiffInt = (n) => {
    if (n === null || n === undefined || Number.isNaN(n)) return '';
    const sign = n > 0 ? '+' : '';
    return `${sign}${fmtInt(n)}`;
  };

  const getPartyMeta = (siglas) => {
    const s = (siglas || '').trim();
    return CFG.parties[s] || CFG.parties[s.toUpperCase()] || {
      color: CFG.defaultPartyColor,
      shortName: s,
      logo: null,
    };
  };

  const renderPartyLogo = (meta, cls = 'party-logo') => {
    if (!meta || !meta.logo) return '';
    return `<img src="${meta.logo}" alt="" class="${cls}" loading="lazy" onerror="this.style.display='none'">`;
  };

  const showToast = (msg) => {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.add('hidden'), 2600);
  };

  // =========================================================================
  // CARGA DE FICHEROS CSV DEL MINISTERIO
  // =========================================================================
  async function fetchText(url) {
    const bust = `${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`;
    const res = await fetch(bust, { cache: 'no-store' });
    if (!res.ok) throw new Error(`No se pudo cargar ${url} (${res.status})`);
    return res.text();
  }

  async function loadAllData(silent = false) {
    const btn = document.getElementById('btnRefresh');
    if (btn) btn.classList.add('is-spinning');

    try {
      const [
        c26Txt, c23Txt,
        avTotTxt, avMunTxt,
        tot26Txt, mun26Txt,
        tot23Txt, mun23Txt,
      ] = await Promise.all([
        fetchText(CFG.files.candidaturas2026),
        fetchText(CFG.files.candidaturas2023),
        fetchText(CFG.files.totalesAvances2026),
        fetchText(CFG.files.municipiosAvances2026),
        fetchText(CFG.files.totalesEscrutinio2026),
        fetchText(CFG.files.municipiosEscrutinio2026),
        fetchText(CFG.files.totalesEscrutinio2023),
        fetchText(CFG.files.municipiosEscrutinio2023),
      ]);

      const cand2026 = PARSER.parseCandidaturas(c26Txt);
      const cand2023 = PARSER.parseCandidaturas(c23Txt);

      state.officialData = {
        cand2026,
        cand2023,
        avTot2026: PARSER.parseTotalesAvances(avTotTxt),
        avMuns2026: PARSER.parseMunicipiosAvances(avMunTxt),
        tot2026: PARSER.parseTotalesEscrutinio(tot26Txt, cand2026),
        muns2026: PARSER.parseMunicipiosEscrutinio(mun26Txt, cand2026),
        tot2023: PARSER.parseTotalesEscrutinio(tot23Txt, cand2023),
        muns2023: PARSER.parseMunicipiosEscrutinio(mun23Txt, cand2023),
      };

      state.activeData = state.demoMode
        ? SIM.buildDemoDataset(state.officialData)
        : state.officialData;

      readUrlParams();
      renderQuickChips();
      renderAll();

      if (!silent) showToast('Datos actualizados');
    } catch (err) {
      console.error(err);
      showToast('Error al cargar los datos electorales');
    } finally {
      if (btn) btn.classList.remove('is-spinning');
    }
  }

  // =========================================================================
  // ENRUTAMIENTO POR URL (?municipio=pamplona-iruna)
  // =========================================================================
  function readUrlParams() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('demo') === '1' && !state.demoMode) {
      state.demoMode = true;
      if (state.officialData) {
        state.activeData = SIM.buildDemoDataset(state.officialData);
      }
    }
    const yearParam = params.get('ano');
    if (yearParam === '2023' || yearParam === '2026') {
      state.selectedYear = yearParam;
    }

    let munParam = params.get('municipio');
    if (!munParam) {
      const m = window.location.pathname.match(/\/municipio\/([a-z0-9-]+)\/?$/i);
      if (m) munParam = m[1];
    }
    if (munParam && state.activeData) {
      const slug = PARSER.slugify(munParam);
      const found =
        state.activeData.muns2026.bySlug[slug] ||
        state.activeData.muns2026.byCode[munParam];
      state.selectedMunCode = found ? found.code : null;
    } else {
      state.selectedMunCode = null;
    }
  }

  function updateBrowserUrl(push = true) {
    const url = new URL(window.location.href);
    if (state.selectedMunCode && state.activeData) {
      const m = state.activeData.muns2026.byCode[state.selectedMunCode];
      if (m) url.searchParams.set('municipio', m.slug);
    } else {
      url.searchParams.delete('municipio');
    }

    if (state.selectedYear === '2023') url.searchParams.set('ano', '2023');
    else url.searchParams.delete('ano');

    if (state.demoMode) url.searchParams.set('demo', '1');
    else url.searchParams.delete('demo');

    if (push) window.history.pushState({}, '', url);
    else window.history.replaceState({}, '', url);
  }

  function selectScope(munCode, push = true) {
    state.selectedMunCode = munCode || null;
    updateBrowserUrl(push);
    renderAll();

    // Scroll suave al inicio del ámbito (o pedir al padre bCube que suba al inicio del iframe)
    if (window.DN_EMBED && window.DN_EMBED.inIframe) {
      window.DN_EMBED.requestParentScrollTop();
    } else if (window.innerWidth < 768) {
      document.querySelector('.scope-hero')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // =========================================================================
  // RENDERIZADO PRINCIPAL
  // =========================================================================
  function getCurrentRecords() {
    const d = state.activeData;
    const isNavarra = !state.selectedMunCode;

    const rec2026 = isNavarra ? d.tot2026 : d.muns2026.byCode[state.selectedMunCode];
    const rec2023 = isNavarra ? d.tot2023 : d.muns2023.byCode[state.selectedMunCode];
    const av2026 = isNavarra ? d.avTot2026 : d.avMuns2026[state.selectedMunCode];

    const current = state.selectedYear === '2026' ? rec2026 : rec2023;
    return { isNavarra, rec2026, rec2023, av2026, current };
  }

  function renderAll() {
    if (!state.activeData) return;

    const { isNavarra, rec2026, rec2023, av2026, current } = getCurrentRecords();

    // 1. Barra superior global (siempre refleja el estado de Navarra 2026)
    const nav26 = state.activeData.tot2026;
    document.getElementById('globalPctEscrutado').textContent = fmtPct(nav26.pctEscrutado);
    document.getElementById('globalProgressBar').style.width = `${Math.min(100, nav26.pctEscrutado)}%`;
    document.getElementById('globalUpdateTime').textContent =
      nav26.pctEscrutado > 0 ? `Act. ${nav26.fecha.formatted}` : 'Escrutinio oficial: 29N · 21:00 h';

    // Estado Demo vs Directo
    const demoBanner = document.getElementById('demoBanner');
    const livePill = document.getElementById('livePill');
    const liveText = document.getElementById('liveStatusText');
    if (state.demoMode) {
      demoBanner.classList.remove('hidden');
      livePill.classList.add('is-demo');
      liveText.textContent = 'SIMULACIÓN';
    } else {
      demoBanner.classList.add('hidden');
      livePill.classList.remove('is-demo');
      liveText.textContent = 'EN DIRECTO';
    }

    // 2. Botón Navarra Total y chips activos
    document.getElementById('btnNavarraTotal').classList.toggle('active', isNavarra);
    document.querySelectorAll('#quickChips .chip').forEach((ch) => {
      ch.classList.toggle('active', ch.dataset.code === state.selectedMunCode);
    });

    // 3. Cabecera del ámbito y metadatos SEO dinámicos
    const scopeName = isNavarra ? 'Navarra' : current.nombre;
    const yearLabel = state.selectedYear === '2026' ? '29N 2026' : '23J 2023';
    document.getElementById('breadcrumbCurrent').textContent = isNavarra
      ? 'Comunidad Foral de Navarra'
      : `Navarra · ${current.nombre}`;
    document.getElementById('scopeTitle').textContent = `${scopeName} · Resultados ${yearLabel}`;
    document.getElementById('scopeSubtitle').textContent = isNavarra
      ? `Circunscripción de Navarra · ${current.diputadosElegir || 5} escaños al Congreso · ${fmtInt(current.mesasTotales)} mesas`
      : `Municipio de Navarra · ${fmtInt(current.mesasTotales)} mesas · Censo de ${fmtInt(current.censoTotal)} electores`;

    document.title = `Resultados ${yearLabel} en ${scopeName} | Diario de Noticias de Navarra`;

    // 4. Botones de año
    document.querySelectorAll('.seg-btn').forEach((b) => {
      const active = b.dataset.year === state.selectedYear;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    document.getElementById('scopePctEscrutado').textContent = fmtPct(current.pctEscrutado);

    // 5. Botones de compartir en redes sociales
    renderShareLinks(scopeName, current, yearLabel);

    // 6. KPIs
    renderKpis(current, rec2023);

    // 7. Avances de participación (14:00 y 18:00)
    renderAdvances(av2026);

    // 8. Hemiciclo (solo Navarra total)
    const hemiSection = document.getElementById('hemicycleSection');
    if (isNavarra) {
      hemiSection.classList.remove('hidden');
      renderHemicycle(current, rec2023);
    } else {
      hemiSection.classList.add('hidden');
    }

    // 9. Aviso si escrutinio 2026 está a 0%
    const zeroNotice = document.getElementById('zeroNotice');
    if (state.selectedYear === '2026' && current.pctEscrutado === 0) {
      zeroNotice.classList.remove('hidden');
    } else {
      zeroNotice.classList.add('hidden');
    }

    // 10. Tabla de resultados por candidatura
    renderResultsTable(current, rec2023, isNavarra);

    // 11. Mapa interactivo de los 272 municipios
    if (window.DN_MAP) {
      window.DN_MAP.update({
        munsData: state.selectedYear === '2026' ? state.activeData.muns2026 : state.activeData.muns2023,
        selectedMunCode: state.selectedMunCode,
        selectedYear: state.selectedYear,
        onSelectMun: (code) => selectScope(code),
      });
    }

    // 12. Tabla exploradora de los 272 municipios
    renderMunicipalitiesTable();

    // 13. Sincronización con CMS padre si está en iframe
    if (window.DN_EMBED) {
      const slug = isNavarra ? '' : current.slug;
      window.DN_EMBED.notifyRouteChange(slug, state.selectedYear, document.title);
      window.DN_EMBED.sendHeight(true);
    }
  }

  function renderShareLinks(scopeName, current, yearLabel) {
    const shareUrl = (window.DN_EMBED && window.DN_EMBED.getShareUrl()) || window.location.href;
    const sorted = [...current.candidaturas].sort((a, b) => b.votos - a.votos);
    const winner = sorted[0];

    let text = `Resultados de las Elecciones Generales ${yearLabel} en ${scopeName} en directo (@NoticiasNavarra):`;
    if (current.pctEscrutado > 0 && winner && winner.votos > 0) {
      const pName = getPartyMeta(winner.siglas).shortName;
      text = `Elecciones ${yearLabel} en ${scopeName} (${fmtPct(current.pctEscrutado)} escrutado): gana ${pName} con el ${fmtPct(winner.pct)}. Consulta el escrutinio en directo en Diario de Noticias:`;
    }

    const encUrl = encodeURIComponent(shareUrl);
    const encText = encodeURIComponent(text);

    document.getElementById('shareWa').href = `https://wa.me/?text=${encodeURIComponent(`${text} ${shareUrl}`)}`;
    document.getElementById('shareX').href = `https://twitter.com/intent/tweet?text=${encText}&url=${encUrl}`;
    document.getElementById('shareFb').href = `https://www.facebook.com/sharer/sharer.php?u=${encUrl}`;
    document.getElementById('shareTg').href = `https://t.me/share/url?url=${encUrl}&text=${encText}`;
  }

  function renderKpis(current, rec2023) {
    document.getElementById('kpiEscrutado').textContent = fmtPct(current.pctEscrutado);
    document.getElementById('kpiMesas').textContent = `${fmtInt(current.mesasTotales)} mesas · Censo: ${fmtInt(current.censoTotal)}`;

    document.getElementById('kpiParticipacion').textContent = fmtPct(current.pctParticipacion);
    const partEl = document.getElementById('kpiParticipacionDiff');
    if (state.selectedYear === '2026' && rec2023 && current.pctEscrutado > 0) {
      const diff = current.pctParticipacion - rec2023.pctParticipacion;
      const cls = diff > 0.01 ? 'diff-up' : diff < -0.01 ? 'diff-down' : 'diff-flat';
      partEl.innerHTML = `<span class="${cls}">${fmtDiffPct(diff)}</span> vs 2023 (${fmtPct(rec2023.pctParticipacion)})`;
    } else if (state.selectedYear === '2026' && rec2023) {
      partEl.textContent = `Ref. 2023: ${fmtPct(rec2023.pctParticipacion)}`;
    } else {
      partEl.textContent = `${fmtInt(current.votantes)} votantes`;
    }

    document.getElementById('kpiAbstencion').textContent = fmtPct(current.pctAbstencion);
    document.getElementById('kpiAbstencionVotos').textContent = `${fmtInt(current.abstencion)} electores`;

    document.getElementById('kpiBlancosNulos').textContent = `${fmtInt(current.blancos)} / ${fmtInt(current.nulos)}`;
    document.getElementById('kpiBlancosNulosPct').textContent = `${fmtPct(current.pctBlancos)} blancos · ${fmtPct(current.pctNulos)} nulos`;
  }

  function renderAdvances(av) {
    const sec = document.getElementById('advancesSection');
    if (state.selectedYear !== '2026' || !av) {
      sec.classList.add('hidden');
      return;
    }
    sec.classList.remove('hidden');

    document.getElementById('advConstituidas').textContent =
      `Constitución: ${fmtInt(av.mesasConstituidas)} / ${fmtInt(av.mesasTotales)} mesas`;

    if (av.avance1.mesas > 0 || av.avance1.pct > 0) {
      document.getElementById('adv1Pct').textContent = fmtPct(av.avance1.pct);
      document.getElementById('adv1Meta').textContent = `${fmtInt(av.avance1.mesas)} mesas comunicadas`;
    } else {
      document.getElementById('adv1Pct').textContent = 'Pendiente';
      document.getElementById('adv1Meta').textContent = 'Disponible el 29N a partir de las 14:00 h';
    }

    if (av.avance2.mesas > 0 || av.avance2.pct > 0) {
      document.getElementById('adv2Pct').textContent = fmtPct(av.avance2.pct);
      document.getElementById('adv2Meta').textContent = `${fmtInt(av.avance2.mesas)} mesas comunicadas`;
    } else {
      document.getElementById('adv2Pct').textContent = 'Pendiente';
      document.getElementById('adv2Meta').textContent = 'Disponible el 29N a partir de las 18:00 h';
    }
  }

  function renderHemicycle(current, rec2023) {
    const totalSeats = current.diputadosElegir || 5;
    const withSeats = [...current.candidaturas]
      .filter((c) => c.diputados > 0)
      .sort((a, b) => b.diputados - a.diputados || b.votos - a.votos);

    // Construir array de los 5 escaños (color de cada punto)
    const seatColors = [];
    withSeats.forEach((c) => {
      const meta = getPartyMeta(c.siglas);
      for (let i = 0; i < c.diputados; i++) seatColors.push({ color: meta.color, label: meta.shortName });
    });
    while (seatColors.length < totalSeats) {
      seatColors.push({ color: '#D1D5DB', label: 'Sin asignar' });
    }

    // SVG arco limpio de 5 escaños
    const cx = 160;
    const cy = 148;
    const r = 104;
    const angles = [168, 134, 90, 46, 12]; // grados en semicírculo superior

    const dotsSvg = seatColors.map((s, idx) => {
      const rad = (angles[idx] * Math.PI) / 180;
      const x = cx + r * Math.cos(rad);
      const y = cy - r * Math.sin(rad);
      return `<g>
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="22" fill="${s.color}" stroke="#FFFFFF" stroke-width="3">
          <title>${s.label}</title>
        </circle>
      </g>`;
    }).join('');

    const assignedCount = withSeats.reduce((acc, c) => acc + c.diputados, 0);
    document.getElementById('hemicycleSvgWrap').innerHTML = `
      <svg viewBox="0 0 320 175" role="img" aria-label="Hemiciclo de los 5 diputados de Navarra">
        <path d="M 38 148 A 122 122 0 0 1 282 148" fill="none" stroke="#EEF1F4" stroke-width="2" stroke-dasharray="4 4"/>
        ${dotsSvg}
        <text x="160" y="128" text-anchor="middle" font-family="Merriweather, serif" font-size="30" font-weight="900" fill="#111827">${assignedCount}/${totalSeats}</text>
        <text x="160" y="150" text-anchor="middle" font-family="Inter, sans-serif" font-size="11.5" font-weight="700" fill="#6B7280" letter-spacing="0.06em">DIPUTADOS EN NAVARRA</text>
      </svg>
    `;

    // Leyenda de escaños + variación 2023
    const legendEl = document.getElementById('hemicycleLegend');
    if (withSeats.length === 0) {
      legendEl.innerHTML = `<div class="seat-legend-item" style="grid-column: 1 / -1;">
        <span style="color: var(--ink-500); font-size: 13.5px;">Aún no se han asignado escaños en Navarra. Los 5 diputados se repartirán al iniciarse el escrutinio provisional.</span>
      </div>`;
    } else {
      legendEl.innerHTML = withSeats.map((c) => {
        const meta = getPartyMeta(c.siglas);
        let diffHtml = '';
        if (state.selectedYear === '2026' && rec2023) {
          const prev = getComparable2023(c.siglas, rec2023);
          if (prev !== null) {
            const dSeats = c.diputados - prev.diputados;
            const cls = dSeats > 0 ? 'diff-up' : dSeats < 0 ? 'diff-down' : 'diff-flat';
            const txt = dSeats > 0 ? `+${dSeats}` : dSeats < 0 ? `${dSeats}` : '=';
            diffHtml = `<span class="seat-legend-diff ${cls}" title="Variación frente a 2023">(${txt})</span>`;
          }
        }
        return `
          <div class="seat-legend-item">
            <div class="seat-legend-left">
              ${renderPartyLogo(meta, 'party-logo-sm')}
              <span class="party-swatch" style="background:${meta.color}"></span>
              <span class="seat-legend-name">${meta.shortName}</span>
            </div>
            <div class="seat-legend-count tabular">
              <span>${c.diputados}</span>
              ${diffHtml}
            </div>
          </div>
        `;
      }).join('');
    }

    // Último escaño en juego (Campos 20, 21, 22 del Manual del Ministerio)
    const battlePill = document.getElementById('seatBattlePill');
    if (
      state.selectedYear === '2026' &&
      current.votosFaltantes > 0 &&
      current.ultimoEscanoCod &&
      current.ultimoEscanoCod !== '0000' &&
      current.masProximaCod &&
      current.masProximaCod !== '0000'
    ) {
      const holder = current.candidaturas.find((c) => c.code === current.ultimoEscanoCod);
      const challenger = current.candidaturas.find((c) => c.code === current.masProximaCod);
      if (holder && challenger) {
        battlePill.innerHTML = `5.º escaño en juego: <strong>${getPartyMeta(challenger.siglas).shortName}</strong> a <strong>${fmtInt(current.votosFaltantes)} votos</strong> de <strong>${getPartyMeta(holder.siglas).shortName}</strong>`;
        battlePill.classList.remove('hidden');
      } else {
        battlePill.classList.add('hidden');
      }
    } else {
      battlePill.classList.add('hidden');
    }
  }

  function getComparable2023(siglas2026, rec2023) {
    if (!rec2023) return null;
    const eqList = CFG.equivalences2026To2023[siglas2026];
    if (!eqList) return null;

    let votos = 0;
    let pct = 0;
    let diputados = 0;
    let found = false;

    for (const s23 of eqList) {
      const match = rec2023.candidaturas.find((c) => c.siglas.toLowerCase() === s23.toLowerCase());
      if (match) {
        found = true;
        votos += match.votos;
        pct += match.pct;
        diputados += match.diputados || 0;
      }
    }
    return found ? { votos, pct, diputados } : null;
  }

  function renderResultsTable(current, rec2023, isNavarra) {
    const thSeats = document.getElementById('thSeats');
    thSeats.classList.toggle('hidden', !isNavarra);

    document.getElementById('coalitionNoteBadge').classList.toggle('hidden', state.selectedYear !== '2026');
    document.getElementById('methodologyNote').classList.toggle('hidden', state.selectedYear !== '2026');

    const sorted = [...current.candidaturas].sort((a, b) => b.votos - a.votos || a.siglas.localeCompare(b.siglas));
    const maxPct = Math.max(1, ...sorted.map((c) => c.pct));

    const tbody = document.getElementById('resultsTableBody');
    tbody.innerHTML = sorted.map((c) => {
      const meta = getPartyMeta(c.siglas);
      const barWidth = current.pctEscrutado > 0 ? Math.max(1, (c.pct / maxPct) * 100) : 0;

      // Comparativa 2023
      let diffPctHtml = '<span class="diff-flat">Nueva</span>';
      let diffVotesHtml = '';
      if (state.selectedYear === '2026' && rec2023) {
        const prev = getComparable2023(c.siglas, rec2023);
        if (prev) {
          if (current.pctEscrutado > 0) {
            const dPct = c.pct - prev.pct;
            const dVotes = c.votos - prev.votos;
            const cls = dPct > 0.01 ? 'diff-up' : dPct < -0.01 ? 'diff-down' : 'diff-flat';
            diffPctHtml = `<span class="${cls}">${fmtDiffPct(dPct)}</span>`;
            diffVotesHtml = `<span class="sub-diff ${cls}">${fmtDiffInt(dVotes)}</span>`;
          } else {
            diffPctHtml = `<span class="diff-flat" title="Resultado 2023">${fmtPct(prev.pct)} (23J)</span>`;
          }
        }
      } else if (state.selectedYear === '2023') {
        diffPctHtml = '<span class="diff-flat">—</span>';
      }

      const seatsCell = isNavarra
        ? `<td class="num"><span class="seats-pill ${c.diputados > 0 ? 'has-seats' : ''}" style="${c.diputados > 0 ? `background:${meta.color}` : ''}">${c.diputados}</span></td>`
        : '';

      return `
        <tr>
          <td class="party-cell">
            <div class="party-header-row">
              <span class="party-badge" style="background:${meta.color}"></span>
              ${renderPartyLogo(meta, 'party-logo')}
              <span class="party-name">${meta.shortName}</span>
            </div>
            <span class="party-fullname">${c.denominacion}</span>
            <div class="bar-track">
              <div class="bar-fill" style="width:${barWidth.toFixed(1)}%; background:${meta.color}"></div>
            </div>
          </td>
          ${seatsCell}
          <td class="num tabular pct-strong">${fmtPct(c.pct)}</td>
          <td class="num tabular">${diffPctHtml}</td>
          <td class="num tabular votes-cell">${fmtInt(c.votos)}${diffVotesHtml}</td>
        </tr>
      `;
    }).join('');
  }

  // =========================================================================
  // CHIPS RÁPIDOS Y TABLA DE 272 MUNICIPIOS
  // =========================================================================
  function renderQuickChips() {
    const container = document.getElementById('quickChips');
    if (!state.activeData) return;

    container.innerHTML = CFG.featuredMunicipios
      .map((code) => state.activeData.muns2026.byCode[code])
      .filter(Boolean)
      .map((m) => `<button type="button" class="chip ${m.code === state.selectedMunCode ? 'active' : ''}" data-code="${m.code}">${m.nombre}</button>`)
      .join('');
  }

  function renderMunicipalitiesTable() {
    const d = state.activeData;
    const source = state.selectedYear === '2026' ? d.muns2026.list : d.muns2023.list;
    const filterVal = PARSER.slugify(document.getElementById('munTableFilter').value).replace(/-/g, ' ');
    const sortBy = document.getElementById('munTableSort').value;

    let filtered = source;
    if (filterVal) {
      filtered = source.filter((m) => m.searchNorm.includes(filterVal));
    }

    const sorted = [...filtered].sort((a, b) => {
      if (sortBy === 'name') return a.nombre.localeCompare(b.nombre, 'es');
      if (sortBy === 'participacion') return b.pctParticipacion - a.pctParticipacion;
      if (sortBy === 'escrutado') return b.pctEscrutado - a.pctEscrutado;
      return b.censoTotal - a.censoTotal;
    });

    const limit = state.showAllMuns || filterVal ? sorted.length : 25;
    const slice = sorted.slice(0, limit);

    const tbody = document.getElementById('munTableBody');
    tbody.innerHTML = slice.map((m) => {
      const top = [...m.candidaturas].sort((a, b) => b.votos - a.votos)[0];
      const hasVotes = top && top.votos > 0;
      const meta = hasVotes ? getPartyMeta(top.siglas) : null;
      const isActive = m.code === state.selectedMunCode;

      return `
        <tr data-code="${m.code}" class="${isActive ? 'is-active' : ''}">
          <td><a class="mun-link" href="?municipio=${m.slug}" data-code="${m.code}">${m.nombre}</a></td>
          <td class="num tabular">${fmtInt(m.censoTotal)}</td>
          <td class="num tabular">${fmtPct(m.pctEscrutado)}</td>
          <td class="num tabular">${fmtPct(m.pctParticipacion)}</td>
          <td>${hasVotes ? `<span class="winner-tag">${renderPartyLogo(meta, 'party-logo-xs')}<span class="winner-dot" style="background:${meta.color}"></span>${meta.shortName}</span>` : '<span style="color:var(--ink-400)">Pendiente</span>'}</td>
          <td class="num tabular">${hasVotes ? fmtPct(top.pct) : '—'}</td>
        </tr>
      `;
    }).join('');

    document.getElementById('munTableCount').textContent =
      `Mostrando ${slice.length} de ${sorted.length} municipios`;
    const btnMore = document.getElementById('btnToggleAllMuns');
    btnMore.classList.toggle('hidden', sorted.length <= 25 || Boolean(filterVal));
    btnMore.textContent = state.showAllMuns ? 'Mostrar solo los 25 principales' : `Mostrar los ${sorted.length} municipios`;
  }

  // =========================================================================
  // BUSCADOR PREDICTIVO DE MUNICIPIOS
  // =========================================================================
  function setupSearch() {
    const input = document.getElementById('municipioSearch');
    const dropdown = document.getElementById('searchDropdown');
    const clearBtn = document.getElementById('btnClearSearch');

    const closeDropdown = () => {
      dropdown.classList.add('hidden');
      input.setAttribute('aria-expanded', 'false');
      state.searchFocusIdx = -1;
    };

    const renderMatches = (query) => {
      if (!state.activeData) return;
      const q = PARSER.slugify(query).replace(/-/g, ' ');
      clearBtn.classList.toggle('hidden', query.length === 0);

      if (!q) {
        closeDropdown();
        return;
      }

      const matches = state.activeData.muns2026.list
        .filter((m) => m.searchNorm.includes(q))
        .sort((a, b) => {
          const aStart = a.searchNorm.startsWith(q) ? 0 : 1;
          const bStart = b.searchNorm.startsWith(q) ? 0 : 1;
          return aStart - bStart || b.censoTotal - a.censoTotal;
        })
        .slice(0, 12);

      if (matches.length === 0) {
        dropdown.innerHTML = `<li style="cursor:default; color:var(--ink-500);">No se encontraron municipios para "${query}"</li>`;
      } else {
        dropdown.innerHTML = matches.map((m, i) => `
          <li role="option" data-code="${m.code}" class="${i === 0 ? 'is-focused' : ''}">
            <span class="search-item-name">${m.nombre}</span>
            <span class="search-item-meta tabular">Censo: ${fmtInt(m.censoTotal)}</span>
          </li>
        `).join('');
        state.searchFocusIdx = 0;
      }

      dropdown.classList.remove('hidden');
      input.setAttribute('aria-expanded', 'true');
    };

    input.addEventListener('input', (e) => renderMatches(e.target.value));
    input.addEventListener('focus', (e) => { if (e.target.value) renderMatches(e.target.value); });

    input.addEventListener('keydown', (e) => {
      const items = dropdown.querySelectorAll('li[data-code]');
      if (!items.length || dropdown.classList.contains('hidden')) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.searchFocusIdx = (state.searchFocusIdx + 1) % items.length;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        state.searchFocusIdx = (state.searchFocusIdx - 1 + items.length) % items.length;
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = items[state.searchFocusIdx] || items[0];
        if (chosen) {
          selectScope(chosen.dataset.code);
          input.value = '';
          clearBtn.classList.add('hidden');
          closeDropdown();
        }
        return;
      } else if (e.key === 'Escape') {
        closeDropdown();
        return;
      }

      items.forEach((li, idx) => li.classList.toggle('is-focused', idx === state.searchFocusIdx));
    });

    dropdown.addEventListener('click', (e) => {
      const li = e.target.closest('li[data-code]');
      if (!li) return;
      selectScope(li.dataset.code);
      input.value = '';
      clearBtn.classList.add('hidden');
      closeDropdown();
    });

    clearBtn.addEventListener('click', () => {
      input.value = '';
      clearBtn.classList.add('hidden');
      closeDropdown();
      input.focus();
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-box-wrap')) closeDropdown();
    });
  }

  // =========================================================================
  // AUTO-REFRESCO Y EVENTOS
  // =========================================================================
  function toggleDemoMode(enable) {
    state.demoMode = enable;
    if (state.officialData) {
      state.activeData = state.demoMode
        ? SIM.buildDemoDataset(state.officialData)
        : state.officialData;
    }
    if (state.demoMode) state.selectedYear = '2026';
    updateBrowserUrl(false);
    renderAll();
    showToast(state.demoMode ? 'Modo simulación activado (datos de prueba)' : 'Volviendo a datos oficiales');
  }

  function setupAutoRefresh() {
    const chk = document.getElementById('toggleAutoRefresh');
    const start = () => {
      clearInterval(state.autoRefreshTimer);
      if (!chk.checked) return;
      state.autoRefreshTimer = setInterval(() => {
        if (!state.demoMode) loadAllData(true);
      }, CFG.autoRefreshMs);
    };
    chk.addEventListener('change', start);
    start();
  }

  function bindEvents() {
    document.getElementById('brandHome').addEventListener('click', (e) => {
      e.preventDefault();
      selectScope(null);
    });

    document.getElementById('btnNavarraTotal').addEventListener('click', () => selectScope(null));

    document.getElementById('quickChips').addEventListener('click', (e) => {
      const btn = e.target.closest('.chip');
      if (btn) selectScope(btn.dataset.code);
    });

    document.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedYear = btn.dataset.year;
        updateBrowserUrl(false);
        renderAll();
      });
    });

    document.getElementById('btnRefresh').addEventListener('click', () => loadAllData(false));

    document.getElementById('shareCopy').addEventListener('click', async () => {
      try {
        const urlToCopy = (window.DN_EMBED && window.DN_EMBED.getShareUrl()) || window.location.href;
        await navigator.clipboard.writeText(urlToCopy);
        const label = document.getElementById('shareCopyText');
        label.textContent = '¡Copiado!';
        showToast('URL copiada al portapapeles');
        setTimeout(() => { label.textContent = 'Copiar URL'; }, 2000);
      } catch {
        showToast('No se pudo copiar la URL');
      }
    });

    document.getElementById('munTableBody').addEventListener('click', (e) => {
      const tr = e.target.closest('tr[data-code]');
      if (!tr) return;
      e.preventDefault();
      selectScope(tr.dataset.code);
    });

    document.getElementById('munTableFilter').addEventListener('input', renderMunicipalitiesTable);
    document.getElementById('munTableSort').addEventListener('change', renderMunicipalitiesTable);

    document.getElementById('btnToggleAllMuns').addEventListener('click', () => {
      state.showAllMuns = !state.showAllMuns;
      renderMunicipalitiesTable();
    });

    document.getElementById('btnSwitchTo2023').addEventListener('click', () => {
      state.selectedYear = '2023';
      updateBrowserUrl(false);
      renderAll();
    });

    document.getElementById('btnEnableDemoFromNotice').addEventListener('click', () => toggleDemoMode(true));
    document.getElementById('btnExitDemo').addEventListener('click', () => toggleDemoMode(false));
    document.getElementById('btnFooterDemo').addEventListener('click', () => toggleDemoMode(!state.demoMode));

    window.addEventListener('popstate', () => {
      readUrlParams();
      renderAll();
    });
  }

  // Inicialización
  setupSearch();
  bindEvents();
  setupAutoRefresh();
  loadAllData(true);
})();
