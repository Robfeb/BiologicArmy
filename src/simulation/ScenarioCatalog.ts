import { ScenarioTheme } from '../types/game.ts';

export const SCENARIO_THEMES: readonly ScenarioTheme[] = [
  {
    id: 'arterial-highway',
    name: 'Arterial Highway',
    bgTop: '#240711',
    bgMid: '#430C1E',
    bgBottom: '#1C050D',
    floorTop: '#5B142C',
    floorMid: '#460E22',
    floorBottom: '#310817',
    wallDark: '#2B0511',
    wallMid: '#64132B',
    wallEdge: '#9E2247',
    wallRim: 'rgba(255, 138, 168, 0.5)',
    laneGuide: 'rgba(255, 138, 168, 0.16)',
    fogColor: 'rgba(67, 12, 30, 0.92)',
    accentDetail: 'CAPILLARY'
  },
  {
    id: 'bronchial-airway',
    name: 'Bronchial Airway',
    bgTop: '#141530',
    bgMid: '#24234D',
    bgBottom: '#0E0F24',
    floorTop: '#33346B',
    floorMid: '#252652',
    floorBottom: '#191A3B',
    wallDark: '#12132B',
    wallMid: '#2E3163',
    wallEdge: '#54589E',
    wallRim: 'rgba(154, 178, 255, 0.52)',
    laneGuide: 'rgba(154, 178, 255, 0.18)',
    fogColor: 'rgba(36, 35, 77, 0.92)',
    accentDetail: 'CARTILAGE'
  },
  {
    id: 'lymphatic-duct',
    name: 'Lymphatic Duct',
    bgTop: '#06211B',
    bgMid: '#0D3B30',
    bgBottom: '#041713',
    floorTop: '#125444',
    floorMid: '#0C3D31',
    floorBottom: '#072920',
    wallDark: '#041C16',
    wallMid: '#134D3E',
    wallEdge: '#238268',
    wallRim: 'rgba(111, 247, 192, 0.48)',
    laneGuide: 'rgba(111, 247, 192, 0.17)',
    fogColor: 'rgba(13, 59, 48, 0.92)',
    accentDetail: 'LYMPH'
  },
  {
    id: 'gastric-acid-tract',
    name: 'Gastric Acid Tract',
    bgTop: '#261406',
    bgMid: '#45240B',
    bgBottom: '#1B0D04',
    floorTop: '#5E3211',
    floorMid: '#47230B',
    floorBottom: '#2E1607',
    wallDark: '#241004',
    wallMid: '#6E3812',
    wallEdge: '#B85D19',
    wallRim: 'rgba(255, 209, 102, 0.54)',
    laneGuide: 'rgba(255, 190, 11, 0.18)',
    fogColor: 'rgba(69, 36, 11, 0.92)',
    accentDetail: 'ACID'
  },
  {
    id: 'neural-synapse',
    name: 'Neural Synapse',
    bgTop: '#160929',
    bgMid: '#2D124F',
    bgBottom: '#0F061D',
    floorTop: '#3E1A6E',
    floorMid: '#2B114F',
    floorBottom: '#1B0A33',
    wallDark: '#140724',
    wallMid: '#451D78',
    wallEdge: '#7D3AC1',
    wallRim: 'rgba(109, 244, 255, 0.55)',
    laneGuide: 'rgba(109, 244, 255, 0.18)',
    fogColor: 'rgba(45, 18, 79, 0.92)',
    accentDetail: 'SYNAPSE'
  },
  {
    id: 'bone-marrow-core',
    name: 'Bone Marrow Core',
    bgTop: '#290707',
    bgMid: '#4F120E',
    bgBottom: '#1A0404',
    floorTop: '#691D14',
    floorMid: '#4D130D',
    floorBottom: '#330B08',
    wallDark: '#240705',
    wallMid: '#782618',
    wallEdge: '#C44727',
    wallRim: 'rgba(255, 214, 112, 0.55)',
    laneGuide: 'rgba(255, 190, 11, 0.18)',
    fogColor: 'rgba(79, 18, 14, 0.92)',
    accentDetail: 'MARROW'
  }
];

export function getScenarioForSector(sector: number): ScenarioTheme {
  const idx = ((Math.max(1, Math.floor(sector)) - 1) % SCENARIO_THEMES.length);
  return SCENARIO_THEMES[idx]!;
}
