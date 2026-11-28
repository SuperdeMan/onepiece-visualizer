import type { Arc, Character, RelationType } from './schema';
import { portraitAtArc } from './portraits';

export const relationshipStyles: Record<
  RelationType,
  { name: string; color: string }
> = {
  crew: { name: '同船', color: '#3b82f6' },
  family: { name: '家族', color: '#a855f7' },
  ally: { name: '同盟', color: '#22c55e' },
  enemy: { name: '敌对', color: '#ef4444' },
  rival: { name: '对手', color: '#f59e0b' },
  mentor: { name: '师徒', color: '#06b6d4' },
  lover: { name: '恋慕', color: '#ec4899' },
  compatriot: { name: '同乡', color: '#9ca3af' },
};
export const fruitNames = {
  logia: '自然系',
  paramecia: '超人系',
  zoan: '动物系',
  'zoan-ancient': '动物系·古代种',
  'zoan-mythical': '动物系·幻兽种',
  smile: '人造果实',
};
const stories: Record<string, string> = {
  'romance-dawn': 'east_blue',
  'enies-lobby': 'enies_lobby',
  'thriller-bark': 'thriller_bark',
  'fishman-island': 'fishman_island',
  'punk-hazard': 'punk_hazard',
  'whole-cake': 'wholecakeisland',
  wano: 'land_of_wano',
  elbaf: 'elbaph',
};
export function characterSourceUrl(
  ref: NonNullable<Character['reference']>,
): string {
  const edition = ref.language === 'en' ? '' : '/zh';
  return (
    'https://onepiece.fandom.com' +
    edition +
    '/wiki/Special:PermanentLink/' +
    ref.revision
  );
}
export function storyUrl(arc: string) {
  return 'https://one-piece.com/story/' + (stories[arc] ?? arc) + '/index.html';
}
export function arcName(arc: Arc) {
  return arc.id === 'romance-dawn'
    ? '东海'
    : arc.name.split('（')[0].replace(/篇$/, '');
}
export function chapterLimit(arc: Arc) {
  return arc.chapters.endsWith('+')
    ? Infinity
    : Number(arc.chapters.split('-').at(-1));
}
export function includesEdition(
  arc: Arc | undefined,
  through: number | undefined,
): boolean {
  return (
    !!arc &&
    through !== undefined &&
    parseInt(arc.chapters, 10) <= through &&
    through <= chapterLimit(arc)
  );
}
export function formatBounty(value: number | null) {
  if (value === null) return '尚无金额记录';
  if (value >= 100000000)
    return (
      (value / 100000000).toLocaleString('zh-CN', {
        maximumFractionDigits: 8,
      }) + ' 亿贝里'
    );
  if (value >= 10000)
    return (
      (value / 10000).toLocaleString('zh-CN', { maximumFractionDigits: 4 }) +
      ' 万贝里'
    );
  return value.toLocaleString('zh-CN') + ' 贝里';
}
export function characterAtArc(
  character: Character,
  arc: Arc | undefined,
  reviewedThrough?: number,
): Character {
  if (!arc) return character;
  if (includesEdition(arc, reviewedThrough))
    return { ...character, avatar: portraitAtArc(character, arc) };
  const available = (character.history ?? []).filter(
    (fact) => fact.chapter <= chapterLimit(arc),
  );
  const projected: Character = {
    ...character,
    avatar: portraitAtArc(character, arc),
    nameEn: '',
    aliases: [],
    factions: [],
    bounty: null,
    fruit: null,
    haki: [],
    origin: null,
    status: 'unknown',
    description: '本篇已登场，详情以有出处的篇章记录为准。',
    bio: null,
    bioCredit: undefined,
    fruitState: undefined,
    bountyState: undefined,
    reference: undefined,
    lastArc: null,
    history: available,
  };
  for (const { chapter: _, ...fields } of available)
    Object.assign(projected, fields);
  return projected;
}
export function normalize(value: string) {
  return value
    .normalize('NFKC')
    .trim()
    .toLocaleLowerCase()
    .replace(/[\s.·・－-]+/g, '');
}
export function searchCharacters(
  characters: Character[],
  query: string,
  historical = false,
) {
  const q = normalize(query);
  if (!q) return [];
  function rank(c: Character) {
    const names = [
      c.name,
      c.nameEn,
      ...c.aliases,
      ...(historical ? [] : [c.id]),
    ]
      .filter(Boolean)
      .map(normalize);
    if (names.includes(q)) return 0;
    if (names.some((x) => x.startsWith(q))) return 1;
    if (names.some((x) => x.includes(q))) return 2;
    return normalize(
      [c.description, c.fruit?.name, c.origin].join(' '),
    ).includes(q)
      ? 3
      : 4;
  }
  return characters
    .map((c) => ({ c, rank: rank(c) }))
    .filter((item) => item.rank < 4)
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        b.c.importance - a.c.importance ||
        a.c.name.localeCompare(b.c.name, 'zh-CN'),
    )
    .map((item) => item.c);
}
