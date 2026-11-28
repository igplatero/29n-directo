/**
 * Parser oficial para los ficheros CSV del Ministerio del Interior
 * Basado en el Manual API de Descargas · Elecciones Generales 29N 2026
 */
window.DN_PARSER = (() => {
  const toInt = (val) => {
    const n = parseInt((val || '').trim(), 10);
    return Number.isFinite(n) ? n : 0;
  };

  // En los campos porcentaje del manual, las 2 últimas cifras son decimales (ej: 06637 -> 66.37)
  const toPct = (val) => toInt(val) / 100;

  // Formato fecha oficial: YYMMddHHmm (10 dígitos)
  const parseDateStamp = (raw) => {
    const s = (raw || '').trim();
    if (s.length < 10) return { raw: s, formatted: 'Sin fecha', time: '--:--' };
    const yy = s.slice(0, 2);
    const mm = s.slice(2, 4);
    const dd = s.slice(4, 6);
    const hh = s.slice(6, 8);
    const mi = s.slice(8, 10);
    if (hh === '00' && mi === '00' && dd === '00') {
      return { raw: s, formatted: `${mm}/20${yy}`, time: '' };
    }
    return {
      raw: s,
      formatted: `${dd}/${mm}/20${yy} · ${hh}:${mi} h`,
      time: `${hh}:${mi} h`,
    };
  };

  const slugify = (text) => {
    return (text || '')
      .toString()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  };

  const splitLines = (csvText) =>
    csvText
      .split(/\r?\n/)
      .map((l) => l.trimEnd())
      .filter((l) => l.length > 0);

  // 3.5 Fichero de candidaturas (cod;codAgrup;siglas;denominacion)
  const parseCandidaturas = (csvText) => {
    const map = {};
    for (const line of splitLines(csvText)) {
      const c = line.split(';');
      if (c.length < 4) continue;
      const code = c[0].trim();
      map[code] = {
        code,
        groupCode: c[1].trim(),
        siglas: c[2].trim(),
        denominacion: c[3].trim(),
      };
    }
    return map;
  };

  // 3.2 Totales Escrutinio Congreso (filtra Provincia Navarra: tipo PR, codPrv 31)
  const parseTotalesEscrutinio = (csvText, candMap) => {
    for (const line of splitLines(csvText)) {
      const c = line.split(';');
      if (c[1]?.trim() === 'PR' && c[3]?.trim() === window.DN_CONFIG.navarra.codPrv) {
        const candidaturas = [];
        for (let i = 22; i + 4 < c.length; i += 5) {
          const code = (c[i] || '').trim();
          const siglas = (c[i + 1] || '').trim();
          if (!code || code === '0000' || !siglas) continue;
          const aux = candMap[code];
          candidaturas.push({
            code,
            siglas,
            denominacion: aux ? aux.denominacion : siglas,
            votos: toInt(c[i + 2]),
            pct: toPct(c[i + 3]),
            diputados: toInt(c[i + 4]),
          });
        }

        return {
          fecha: parseDateStamp(c[0]),
          nombre: (c[5] || 'Navarra').trim(),
          mesasTotales: toInt(c[6]),
          censoTotal: toInt(c[7]),
          censoEscrutado: toInt(c[8]),
          pctEscrutado: toPct(c[9]),
          votantes: toInt(c[10]),
          pctParticipacion: toPct(c[11]),
          abstencion: toInt(c[12]),
          pctAbstencion: toPct(c[13]),
          blancos: toInt(c[14]),
          pctBlancos: toPct(c[15]),
          nulos: toInt(c[16]),
          pctNulos: toPct(c[17]),
          diputadosElegir: toInt(c[18]) || 5,
          ultimoEscanoCod: (c[19] || '').trim(),
          masProximaCod: (c[20] || '').trim(),
          votosFaltantes: toInt(c[21]),
          candidaturas,
        };
      }
    }
    return null;
  };

  // 3.2 Municipios Escrutinio Congreso (Navarra: 272 municipios, distrito 99)
  const parseMunicipiosEscrutinio = (csvText, candMap) => {
    const list = [];
    const byCode = {};
    const bySlug = {};

    for (const line of splitLines(csvText)) {
      const c = line.split(';');
      if (c.length < 25) continue;
      if (c[2]?.trim() !== window.DN_CONFIG.navarra.codPrv) continue;
      if (c[5]?.trim() !== '99') continue; // Solo totales municipales

      const code = c[4].trim();
      const nombre = c[6].trim();
      const slug = slugify(nombre);

      const candidaturas = [];
      for (let i = 21; i + 3 < c.length; i += 4) {
        const candCode = (c[i] || '').trim();
        const siglas = (c[i + 1] || '').trim();
        if (!candCode || candCode === '0000' || !siglas) continue;
        const aux = candMap[candCode];
        candidaturas.push({
          code: candCode,
          siglas,
          denominacion: aux ? aux.denominacion : siglas,
          votos: toInt(c[i + 2]),
          pct: toPct(c[i + 3]),
          diputados: 0,
        });
      }

      const item = {
        code,
        nombre,
        slug,
        searchNorm: slug.replace(/-/g, ' '),
        fecha: parseDateStamp(c[0]),
        mesasTotales: toInt(c[9]),
        censoTotal: toInt(c[10]),
        censoEscrutado: toInt(c[11]),
        pctEscrutado: toPct(c[12]),
        votantes: toInt(c[13]),
        pctParticipacion: toPct(c[14]),
        abstencion: toInt(c[15]),
        pctAbstencion: toPct(c[16]),
        blancos: toInt(c[17]),
        pctBlancos: toPct(c[18]),
        nulos: toInt(c[19]),
        pctNulos: toPct(c[20]),
        candidaturas,
      };

      list.push(item);
      byCode[code] = item;
      bySlug[slug] = item;
    }

    return { list, byCode, bySlug };
  };

  // 3.1 Totales Avances de Participación (Navarra PR 31)
  const parseTotalesAvances = (csvText) => {
    for (const line of splitLines(csvText)) {
      const c = line.split(';');
      if (c[1]?.trim() === 'PR' && c[3]?.trim() === window.DN_CONFIG.navarra.codPrv) {
        return {
          fecha: parseDateStamp(c[0]),
          mesasTotales: toInt(c[6]),
          mesasConstituidas: toInt(c[7]),
          mesasSuspendidas: toInt(c[8]),
          censoTotal: toInt(c[9]),
          censoConstituido: toInt(c[10]),
          avance1: {
            mesas: toInt(c[12]),
            censo: toInt(c[13]),
            pct: toPct(c[14]),
          },
          avance2: {
            mesas: toInt(c[15]),
            censo: toInt(c[16]),
            pct: toPct(c[17]),
          },
        };
      }
    }
    return null;
  };

  // 3.1 Municipios Avances de Participación
  const parseMunicipiosAvances = (csvText) => {
    const byCode = {};
    for (const line of splitLines(csvText)) {
      const c = line.split(';');
      if (c.length < 21) continue;
      if (c[2]?.trim() !== window.DN_CONFIG.navarra.codPrv) continue;
      if (c[5]?.trim() !== '99') continue;

      const code = c[4].trim();
      byCode[code] = {
        fecha: parseDateStamp(c[0]),
        mesasTotales: toInt(c[9]),
        mesasConstituidas: toInt(c[10]),
        mesasSuspendidas: toInt(c[11]),
        censoTotal: toInt(c[12]),
        censoConstituido: toInt(c[13]),
        avance1: {
          mesas: toInt(c[15]),
          censo: toInt(c[16]),
          pct: toPct(c[17]),
        },
        avance2: {
          mesas: toInt(c[18]),
          censo: toInt(c[19]),
          pct: toPct(c[20]),
        },
      };
    }
    return byCode;
  };

  return {
    slugify,
    parseCandidaturas,
    parseTotalesEscrutinio,
    parseMunicipiosEscrutinio,
    parseTotalesAvances,
    parseMunicipiosAvances,
  };
})();
