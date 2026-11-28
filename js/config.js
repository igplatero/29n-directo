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

  // Colores oficiales, nombres editoriales y rutas de logotipo en ./logos/
  parties: {
    'PSN-PSOE': { color: '#E30613', shortName: 'PSN-PSOE', logo: 'logos/psoe.png' },
    'UPN-PP': { color: '#0056A6', shortName: 'UPN-PP', logo: 'logos/upn-pp.png' },
    'PP': { color: '#1D84CE', shortName: 'PP', logo: 'logos/pp.png' },
    'U.P.N.': { color: '#004A8F', shortName: 'UPN', logo: 'logos/upn.png' },
    'UPN': { color: '#004A8F', shortName: 'UPN', logo: 'logos/upn.png' },
    'EH BILDU': { color: '#00A88F', shortName: 'EH Bildu', logo: 'logos/bildu.png' },
    'EH Bildu': { color: '#00A88F', shortName: 'EH Bildu', logo: 'logos/bildu.png' },
    'GBAI': { color: '#E85D04', shortName: 'Geroa Bai', logo: 'logos/geroabai.png' },
    'VOX': { color: '#63BE21', shortName: 'VOX', logo: 'logos/vox.png' },
    'SUMAR': { color: '#E51C55', shortName: 'Sumar', logo: 'logos/sumar.png' },
    'PODEMOS': { color: '#6E2B8B', shortName: 'Podemos', logo: 'logos/podemos.png' },
    'FRENTE AMPLIO-FRONTE ZABALA': { color: '#D90452', shortName: 'Frente Amplio', logo: 'logos/frenteamplio.png' },
    'SALF': { color: '#4B3621', shortName: 'SALF', logo: 'logos/salf.png' },
    'EGUZKILORE': { color: '#D4A017', shortName: 'Eguzkilore', logo: 'logos/eguzkilore.png' },
    'PACMA': { color: '#78BE20', shortName: 'PACMA', logo: 'logos/pacma.png' },
    'MUNDO+JUSTO': { color: '#F4A261', shortName: 'Mundo+Justo', logo: 'logos/mundojusto.png' },
    'PUM+J': { color: '#F4A261', shortName: 'PUM+J', logo: 'logos/mundojusto.png' },
    'FO': { color: '#1F2937', shortName: 'Frente Obrero', logo: 'logos/fo.png' },
    'PCTE': { color: '#D9232E', shortName: 'PCTE', logo: 'logos/pcte.png' },
    'RECORTES CERO': { color: '#0F766E', shortName: 'Recortes Cero', logo: 'logos/recortes-cero.png' },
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
