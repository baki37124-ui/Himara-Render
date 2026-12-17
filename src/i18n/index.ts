import fr from './fr.json';
import en from './en.json';
import zh from './zh.json';

export type I18nDict = typeof fr;

const DICTIONARIES: Record<'fr' | 'en' | 'zh', I18nDict> = {
  fr,
  en,
  zh,
};

export function resolveLangCode(language: string | undefined): 'fr' | 'en' | 'zh' {
  const norm = String(language || '').trim().toLowerCase();
  if (norm === 'en' || norm.includes('anglais') || norm.includes('english')) return 'en';
  if (norm === 'zh' || norm.includes('chinois') || norm.includes('chinese')) return 'zh';
  return 'fr';
}

export function getHimaraDictionary(language: string | undefined): I18nDict {
  return DICTIONARIES[resolveLangCode(language)] || fr;
}

export function translateKey(language: string | undefined, dotPath: string, fallback?: string): string {
  const dict = getHimaraDictionary(language) as unknown as Record<string, unknown>;
  const parts = dotPath.split('.');
  let current: unknown = dict;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[part];
    } else {
      current = undefined;
      break;
    }
  }
  if (typeof current === 'string') return current;
  return fallback || dotPath;
}
