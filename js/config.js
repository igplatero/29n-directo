/**
 * Configuración centralizada · Visor Electoral 29N 2026 Navarra
 * Diario de Noticias de Navarra
 */
window.DN_CONFIG = {
  // Rutas a los ficheros oficiales del Ministerio del Interior
  // En producción, tu cron/script de servidor sobrescribirá los ficheros 2026 en esta carpeta
  files: {
    candidaturas2026: 'data/candidaturas_2.csv',
    candidaturas2023: 'data/candidaturas_2_ant.csv',
    totalesAvances2026: 'data/totales_avances_2_0.csv',
    municipiosAvances2026: 'data/municipios_avances_Navarra_2_0.csv',
    totalesEscrutinio2026: 'data/totales_escrutinio_2_0.csv',
    municipiosEscrutinio2026: 'data/municipios_escrutinio_Navarra_2_0.csv',
    totalesEscrutinio2023: 'data/totales_escrutinio_2_07-23_ant.csv',
    municipiosEscrutinio2023: 'data/municipios_escrutinio_Navarra_2_07-23_ant.csv',
    geojsonMunicipios: 'data/navarra_municipios.geojson',
  },

  // Intervalo de refresco automático en milisegundos (60s recomendado para respetar límites del servidor)
  autoRefreshMs: 60000,

  // Código oficial de Comunidad y Provincia para Navarra (Manual Ministerio)
  navarra: {
    codCom: '13',
    codPrv: '31',
    diputados: 5,
  },

  // Municipios destacados para los botones rápidos (códigos INE 3 dígitos)
  featuredMunicipios: [
    '201', // Pamplona/Iruña
    '232', // Tudela
    '060', // Burlada/Burlata
    '901', // Barañáin/Barañain
    '086', // Valle de Egüés/Eguesibar
    '907', // Zizur Mayor/Zizur Nagusia
    '097', // Estella-Lizarra
    '023', // Aranguren
    '016', // Ansoáin/Antsoain
    '227', // Tafalla
  ],

  // Colores oficiales y nombres editoriales por siglas normalizadas
  parties: {
    'PSN-PSOE': { color: '#E30613', shortName: 'PSN-PSOE' },
    'UPN-PP': { color: '#0056A6', shortName: 'UPN-PP' },
    'PP': { color: '#1D84CE', shortName: 'PP' },
    'U.P.N.': { color: '#004A8F', shortName: 'UPN' },
    'UPN': { color: '#004A8F', shortName: 'UPN' },
    'EH BILDU': { color: '#97C93C', shortName: 'EH Bildu' },
    'EH Bildu': { color: '#97C93C', shortName: 'EH Bildu' },
    'GBAI': { color: '#E85D04', shortName: 'Geroa Bai' },
    'VOX': { color: '#63BE21', shortName: 'VOX' },
    'SUMAR': { color: '#E51C55', shortName: 'Sumar' },
    'PODEMOS': { color: '#6E2B8B', shortName: 'Podemos' },
    'FRENTE AMPLIO-FRONTE ZABALA': { color: '#D90452', shortName: 'Frente Amplio' },
    'SALF': { color: '#4B3621', shortName: 'SALF' },
    'EGUZKILORE': { color: '#D4A017', shortName: 'Eguzkilore' },
    'PACMA': { color: '#78BE20', shortName: 'PACMA' },
    'MUNDO+JUSTO': { color: '#009FE3', shortName: 'Mundo+Justo' },
    'PUM+J': { color: '#009FE3', shortName: 'PUM+J' },
    'FO': { color: '#8B0000', shortName: 'Frente Obrero' },
    'PCTE': { color: '#B91C1C', shortName: 'PCTE' },
    'RECORTES CERO': { color: '#0F766E', shortName: 'Recortes Cero' },
  },

  /**
   * Mapeo de equivalencias 2026 -> 2023 para comparativas rigurosas.
   * Permite sumar coaliciones (ej. UPN-PP en 2026 frente a PP + U.P.N. en 2023).
   */
  equivalences2026To2023: {
    'PSN-PSOE': ['PSN-PSOE'],
    'EH BILDU': ['EH Bildu'],
    'UPN-PP': ['PP', 'U.P.N.'],
    'VOX': ['VOX'],
    'GBAI': ['GBAI'],
    'PACMA': ['PACMA'],
    'MUNDO+JUSTO': ['PUM+J'],
    'FO': ['FO'],
    'PCTE': ['PCTE'],
  },

  defaultPartyColor: '#64748B',
};
