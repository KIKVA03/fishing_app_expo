export const FISH_IMAGES: Record<string, number> = {
  'ამური': require('../data/FishesImages/amuri.jpg'),
  'კალმახი': require('../data/FishesImages/kalmaxi.jpg'),
  'კარასი': require('../data/FishesImages/karasi.jpg'),
  'კეფალი': require('../data/FishesImages/kefali.jpg'),
  'კობრი': require('../data/FishesImages/kobri.jpg'),
  'ლოქო': require('../data/FishesImages/loqo.jpg'),
  // 'რიპუსი': require('../data/FishesImages/ripusi.jpg'),
  'სქელშუბლა': require('../data/FishesImages/sqelshubla.jpg'),
  'ქარიყლაპია': require('../data/FishesImages/qariylapia.jpg'),
  'ქაშაპი': require('../data/FishesImages/qashapi.jpg'),
  'ქორჭილა': require('../data/FishesImages/qorchila.jpg'),
  'შამაია': require('../data/FishesImages/shamaia.jpg'),
  'წვერა': require('../data/FishesImages/wvera.jpg'),
  // 'სიგი': require('../data/FishesImages/sigi.jpg'),
  // 'ჭანარი': require('../data/FishesImages/chanari.jpg'),
  'ხრამული': require('../data/FishesImages/xramuli.jpg'),
};

// Falls back to substring match so variants like "ფარავნის კარასი" resolve to "კარასი".
export function getFishImage(nameKa: string): number | undefined {
  if (FISH_IMAGES[nameKa]) return FISH_IMAGES[nameKa];
  const partialKey = Object.keys(FISH_IMAGES).find((key) => nameKa.includes(key));
  return partialKey ? FISH_IMAGES[partialKey] : undefined;
}
