/**
 * Generador de datos simulados (Modo Demo / Pruebas)
 * Permite validar en GitHub Pages toda la experiencia de noche electoral
 * antes de que el Ministerio publique el primer envío real del 29N a las 21:00 h.
 */
window.DN_SIMULATOR = (() => {
  // Reparto D'Hondt para 5 escaños en Navarra + cálculo oficial de último escaño en juego
  function computeDhondt(candidaturas, totalSeats = 5) {
    const quotients = [];
    for (const c of candidaturas) {
      if (c.pct < 3) continue; // Barrera legal del 3%
      for (let d = 1; d <= totalSeats; d++) {
        quotients.push({
          code: c.code,
          siglas: c.siglas,
          votos: c.votos,
          divisor: d,
          q: c.votos / d,
        });
      }
    }
    quotients.sort((a, b) => b.q - a.q);
    const winners = quotients.slice(0, totalSeats);
    const seatCounts = {};
    for (const w of winners) {
      seatCounts[w.code] = (seatCounts[w.code] || 0) + 1;
    }

    const lastWinner = winners[totalSeats - 1];
    const runnerUp = quotients[totalSeats];
    let votosFaltantes = 0;
    if (lastWinner && runnerUp) {
      votosFaltantes = Math.max(1, Math.ceil(lastWinner.q * runnerUp.divisor - runnerUp.votos));
    }

    return {
      seatCounts,
      ultimoEscanoCod: lastWinner ? lastWinner.code : '0000',
      masProximaCod: runnerUp ? runnerUp.code : '0000',
      votosFaltantes,
    };
  }

  function buildDemoDataset(officialData) {
    const demo = structuredClone(officialData);
    const stamp = { raw: '2611292135', formatted: '29/11/2026 · 21:35 h (Simulación)', time: '21:35 h' };

    // Simulamos cada municipio a partir de su patrón de 2023 con ligeras variaciones realistas
    const totalVotesByCode = {};
    let aggCensoEscr = 0;
    let aggVotantes = 0;
    let aggAbstencion = 0;
    let aggBlancos = 0;
    let aggNulos = 0;

    demo.muns2026.list.forEach((m26, idx) => {
      const m23 = officialData.muns2023.byCode[m26.code];
      const pctEscr = Math.min(100, Math.max(48, 62 + ((idx * 17) % 39)));
      const censoEscr = Math.round((m26.censoTotal * pctEscr) / 100);
      const basePart = m23 ? m23.pctParticipacion : 68;
      const partPct = Math.min(92, Math.max(45, basePart + (((idx % 7) - 3) * 0.6)));
      const votantes = Math.round((censoEscr * partPct) / 100);
      const abstencion = Math.max(0, censoEscr - votantes);
      const blancos = Math.round(votantes * 0.0085);
      const nulos = Math.round(votantes * 0.009);
      const validosCandidaturas = Math.max(0, votantes - blancos - nulos);

      // Mapear votos 2023 del municipio
      const map23 = {};
      if (m23) {
        m23.candidaturas.forEach((c) => { map23[c.siglas] = c.votos; });
      }

      // Pesos sintéticos para las 13 listas de 2026
      const weights = {};
      let sumW = 0;
      m26.candidaturas.forEach((c) => {
        let w = 0;
        if (c.siglas === 'UPN-PP') w = ((map23['PP'] || 0) + (map23['U.P.N.'] || 0)) * 1.02;
        else if (c.siglas === 'PSN-PSOE') w = (map23['PSN-PSOE'] || 0) * 0.96;
        else if (c.siglas === 'EH BILDU') w = (map23['EH Bildu'] || 0) * 1.08;
        else if (c.siglas === 'VOX') w = (map23['VOX'] || 0) * 1.05;
        else if (c.siglas === 'GBAI') w = (map23['GBAI'] || 0) * 1.12;
        else if (c.siglas === 'PODEMOS') w = (map23['SUMAR'] || 0) * 0.42;
        else if (c.siglas === 'FRENTE AMPLIO-FRONTE ZABALA') w = (map23['SUMAR'] || 0) * 0.46;
        else if (c.siglas === 'SALF') w = Math.max(1, (map23['VOX'] || 0) * 0.25);
        else if (c.siglas === 'EGUZKILORE') w = Math.max(0, (map23['GBAI'] || 0) * 0.08);
        else if (c.siglas === 'PACMA') w = (map23['PACMA'] || 0) * 0.95;
        else if (c.siglas === 'MUNDO+JUSTO') w = (map23['PUM+J'] || 0) * 1.0;
        else if (c.siglas === 'FO') w = (map23['FO'] || 0) * 1.1;
        else if (c.siglas === 'PCTE') w = (map23['PCTE'] || 0) * 1.0;
        weights[c.code] = w;
        sumW += w;
      });

      m26.fecha = stamp;
      m26.censoEscrutado = censoEscr;
      m26.pctEscrutado = Number(((censoEscr / Math.max(1, m26.censoTotal)) * 100).toFixed(2));
      m26.votantes = votantes;
      m26.pctParticipacion = Number(((votantes / Math.max(1, censoEscr)) * 100).toFixed(2));
      m26.abstencion = abstencion;
      m26.pctAbstencion = Number(((abstencion / Math.max(1, censoEscr)) * 100).toFixed(2));
      m26.blancos = blancos;
      m26.pctBlancos = Number(((blancos / Math.max(1, votantes - nulos)) * 100).toFixed(2));
      m26.nulos = nulos;
      m26.pctNulos = Number(((nulos / Math.max(1, votantes)) * 100).toFixed(2));

      const denom = Math.max(1, validosCandidaturas + blancos);
      m26.candidaturas.forEach((c) => {
        const v = sumW > 0 ? Math.round((validosCandidaturas * weights[c.code]) / sumW) : 0;
        c.votos = v;
        c.pct = Number(((v / denom) * 100).toFixed(2));
        totalVotesByCode[c.code] = (totalVotesByCode[c.code] || 0) + v;
      });

      aggCensoEscr += censoEscr;
      aggVotantes += votantes;
      aggAbstencion += abstencion;
      aggBlancos += blancos;
      aggNulos += nulos;

      // Avances simulados por municipio
      const av = demo.avMuns2026[m26.code];
      if (av) {
        av.mesasConstituidas = av.mesasTotales;
        av.avance1 = { mesas: av.mesasTotales, censo: av.censoTotal, pct: Number((partPct * 0.56).toFixed(2)) };
        av.avance2 = { mesas: av.mesasTotales, censo: av.censoTotal, pct: Number((partPct * 0.80).toFixed(2)) };
      }
    });

    // Totales Navarra agregados
    const t26 = demo.tot2026;
    t26.fecha = stamp;
    t26.censoEscrutado = aggCensoEscr;
    t26.pctEscrutado = Number(((aggCensoEscr / Math.max(1, t26.censoTotal)) * 100).toFixed(2));
    t26.votantes = aggVotantes;
    t26.pctParticipacion = Number(((aggVotantes / Math.max(1, aggCensoEscr)) * 100).toFixed(2));
    t26.abstencion = aggAbstencion;
    t26.pctAbstencion = Number(((aggAbstencion / Math.max(1, aggCensoEscr)) * 100).toFixed(2));
    t26.blancos = aggBlancos;
    t26.pctBlancos = Number(((aggBlancos / Math.max(1, aggVotantes - aggNulos)) * 100).toFixed(2));
    t26.nulos = aggNulos;
    t26.pctNulos = Number(((aggNulos / Math.max(1, aggVotantes)) * 100).toFixed(2));

    const totalDenom = Math.max(1, aggVotantes - aggNulos);
    t26.candidaturas.forEach((c) => {
      c.votos = totalVotesByCode[c.code] || 0;
      c.pct = Number(((c.votos / totalDenom) * 100).toFixed(2));
    });

    const dhondt = computeDhondt(t26.candidaturas, t26.diputadosElegir || 5);
    t26.candidaturas.forEach((c) => {
      c.diputados = dhondt.seatCounts[c.code] || 0;
    });
    t26.ultimoEscanoCod = dhondt.ultimoEscanoCod;
    t26.masProximaCod = dhondt.masProximaCod;
    t26.votosFaltantes = dhondt.votosFaltantes;

    // Avances totales simulados
    if (demo.avTot2026) {
      demo.avTot2026.mesasConstituidas = demo.avTot2026.mesasTotales;
      demo.avTot2026.avance1 = {
        mesas: demo.avTot2026.mesasTotales,
        censo: demo.avTot2026.censoTotal,
        pct: 41.82,
      };
      demo.avTot2026.avance2 = {
        mesas: demo.avTot2026.mesasTotales,
        censo: demo.avTot2026.censoTotal,
        pct: 55.47,
      };
    }

    return demo;
  }

  return { buildDemoDataset };
})();
