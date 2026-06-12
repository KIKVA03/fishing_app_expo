import type { Lake } from '../types/fishing';

export const TYPE_EMOJI: Record<Lake['type'], string> = {
  lake: '🏞️',
  reservoir: '💧',
  river: '🌊',
};

const TYPE_LABELS: Record<Lake['type'], string> = {
  lake: 'ტბა',
  reservoir: 'წყალსაცავი',
  river: 'მდინარე',
};

export function typeLabel(type: Lake['type']): string {
  return TYPE_LABELS[type] ?? type;
}

const REGION_NAMES: Record<string, string> = {
  tbilisi: 'თბილისი',
  mtskheta_mtianeti: 'მცხეთა-მთიანეთი',
  kvemo_kartli: 'ქვემო ქართლი',
  shida_kartli: 'შიდა ქართლი',
  kakheti: 'კახეთი',
  samtskhe_javakheti: 'სამცხე-ჯავახეთი',
  racha: 'რაჭა',
  racha_lechkhumi: 'რაჭა-ლეჩხუმი',
  samegrelo_zemo_svaneti: 'სამეგრელო-ზემო სვანეთი',
  abkhazia: 'აფხაზეთი',
  adjara: 'აჭარა',
  guria: 'გურია',
  imereti: 'იმერეთი',
};

// Accepts both "kvemo_kartli" and the data file's "Kvemo Kartli" / "Racha-Lechkhumi" styles.
export function regionLabel(region: string): string {
  const key = region.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return REGION_NAMES[key] ?? region;
}
