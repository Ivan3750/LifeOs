export type Lang = 'uk' | 'en' | 'da';
/** A label in three languages: Ukrainian, English, Danish. */
export type L = readonly [string, string, string];
export const L = (uk: string, en: string, da: string): L => [uk, en, da];
export const tr = (lang: Lang, l: L) => l[lang === 'en' ? 1 : lang === 'da' ? 2 : 0];
export const locale = (lang: Lang) => (lang === 'en' ? 'en-GB' : lang === 'da' ? 'da-DK' : 'uk-UA');
