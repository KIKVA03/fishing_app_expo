export const FISH_IMAGES: Record<string, any> = {
  'ამური': require('../assets/fish/amuri.jpg'),
  'კალმახი': require('../assets/fish/kalmaxi.jpg'),
  'კარასი': require('../assets/fish/karasi.jpg'),
  'კობრი': require('../assets/fish/kobri.jpg'),
};

// Falls back to substring match so variants like "ფარავნის კარასი" resolve to "კარასი".
export function getFishImage(nameKa: string): number | undefined {
  if (FISH_IMAGES[nameKa]) return FISH_IMAGES[nameKa];
  const partialKey = Object.keys(FISH_IMAGES).find((key) => nameKa.includes(key));
  return partialKey ? FISH_IMAGES[partialKey] : undefined;
}
