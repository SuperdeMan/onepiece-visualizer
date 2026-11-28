import { characters } from '../src/data';
import type { WikiTarget } from './wiki-parser';
const priority = [
  'luffy',
  'zoro',
  'nami',
  'usopp',
  'sanji',
  'chopper',
  'robin',
  'franky',
  'brook',
  'jinbe',
];
const lookup = new Map(characters.map((c) => [c.id, c]));
export const WIKI_TARGETS: WikiTarget[] = [
  ...priority,
  ...characters.map((c) => c.id).filter((id) => !priority.includes(id)),
].flatMap((id) => {
  const c = lookup.get(id);
  return c?.reference
    ? [
        {
          id,
          wikiSlug: c.reference.title,
          language: c.reference.language ?? 'zh',
        },
      ]
    : [];
});
export function getTargets(
  options: { limit?: number; offset?: number } | number = {},
) {
  const { limit = 5, offset = 0 } =
    typeof options === 'number' ? { limit: options } : options;
  return WIKI_TARGETS.slice(offset, offset + limit);
}
export function buildWikiUrl(
  wikiSlug: string,
  language: WikiTarget['language'] = 'zh',
) {
  const base =
    language === 'en'
      ? 'https://onepiece.fandom.com/wiki/'
      : 'https://onepiece.fandom.com/zh/wiki/';
  return (
    base +
    encodeURIComponent(wikiSlug) +
    (language === 'en' ? '' : '?variant=zh-hans')
  );
}
