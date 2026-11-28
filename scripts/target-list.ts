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
  return c?.reference ? [{ id, wikiSlug: c.reference.title }] : [];
});
export function getTargets(
  options: { limit?: number; offset?: number } | number = {},
) {
  const { limit = 5, offset = 0 } =
    typeof options === 'number' ? { limit: options } : options;
  return WIKI_TARGETS.slice(offset, offset + limit);
}
export function buildWikiUrl(wikiSlug: string) {
  return (
    'https://onepiece.fandom.com/zh/wiki/' +
    encodeURIComponent(wikiSlug) +
    '?variant=zh-hans'
  );
}
