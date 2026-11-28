import type { Character, FruitType, HakiType } from './data-pipeline';

export interface WikiTarget {
  id: string;
  wikiSlug: string;
  language?: 'en' | 'zh';
}

export interface ParsedWikiCharacter {
  character: Partial<Character> & Pick<Character, 'id'>;
  avatarSourceUrl: string | null;
}

const ARC_RANGES = [
  { max: 100, id: 'romance-dawn' },
  { max: 216, id: 'alabasta' },
  { max: 302, id: 'skypiea' },
  { max: 441, id: 'enies-lobby' },
  { max: 489, id: 'thriller-bark' },
  { max: 513, id: 'sabaody' },
  { max: 580, id: 'marineford' },
  { max: 653, id: 'fishman-island' },
  { max: 699, id: 'punk-hazard' },
  { max: 801, id: 'dressrosa' },
  { max: 824, id: 'zou' },
  { max: 902, id: 'whole-cake' },
  { max: 1057, id: 'wano' },
  { max: 1126, id: 'egghead' },
  { max: Number.POSITIVE_INFINITY, id: 'elbaf' },
] as const;

const TEXT = {
  unknown: '\u672a\u77e5',
  unclear: '\u4e0d\u660e',
  none: '\u65e0',
  devilFruit: '\u6076\u9b54\u679c\u5b9e',
  fruit: '\u679c\u5b9e',
  haki: '\u9738\u6c14',
  firstAppearance: '\u521d\u6b21\u767b\u573a',
  firstAppeared: '\u9996\u6b21\u767b\u573a',
  firstSeen: '\u9996\u6b21\u51fa\u73b0',
  englishName: '\u82f1\u6587\u540d',
  englishNameAlt: '\u82f1\u8bed\u540d',
  mainlandName: '\u5927\u9646\u540d\u79f0',
  mainlandNameTraditional: '\u5927\u9678\u540d\u7a31',
  romaji: '\u7f57\u9a6c\u62fc\u97f3',
  alias: '\u522b\u540d',
  nickname: '\u5916\u53f7',
  title: '\u79f0\u53f7',
  bounty: '\u60ac\u8d4f\u91d1',
  bountyShort: '\u8d4f\u91d1',
  origin: '\u51fa\u8eab\u5730',
  birthplace: '\u51fa\u751f\u5730',
  hometown: '\u6545\u4e61',
  status: '\u72b6\u6001',
  lifeDeath: '\u751f\u6b7b',
  logia: '\u81ea\u7136\u7cfb',
  paramecia: '\u8d85\u4eba\u7cfb',
  zoan: '\u52a8\u7269\u7cfb',
  ancient: '\u53e4\u4ee3\u79cd',
  mythical: '\u5e7b\u517d\u79cd',
  awakened: '\u89c9\u9192',
  observation: '\u89c1\u95fb\u8272',
  armament: '\u6b66\u88c5\u8272',
  conqueror: '\u9738\u738b\u8272',
  dead: '\u6b7b',
  deceased: '\u5df2\u6545',
  alive: '\u5728\u751f',
  active: '\u6d3b\u8dc3',
  living: '\u5b58\u6d3b',
  manga: '\u6f2b\u753b',
  chapter: '\u8bdd',
  separator: '\u3001',
} as const;

export function chapterToArcId(chapter: number): string {
  return ARC_RANGES.find((range) => chapter <= range.max)?.id ?? 'romance-dawn';
}

export function parseBounty(value: string | null | undefined): number | null {
  if (
    !value ||
    includesAny(value, [TEXT.unknown, TEXT.unclear, TEXT.none, 'N/A'])
  )
    return null;
  const clean = value
    .replace(/\[[^\]]*\]/g, '')
    .replace(/,(?=\d{3}(?:\D|$))/g, '')
    .replaceAll('億', '亿')
    .replaceAll('萬', '万');
  const values: number[] = [];
  for (const part of clean.matchAll(
    /\d+(?:\.\d+)?(?:[亿万千百十]\d*(?:\.\d+)?)*(?:[亿万千百十])?/g,
  )) {
    const token = part[0];
    // Mixed shorthand without a closing unit is ambiguous (e.g. “3亿6600”).
    if (/[亿万]\d+$/.test(token)) continue;
    let total = 0,
      section = 0;
    for (const m of token.matchAll(/(\d+(?:\.\d+)?)?([亿万千百十]|$)/g)) {
      if (!m[0]) continue;
      const n = m[1] ? Number(m[1]) : 0;
      if (m[2] === '亿' || m[2] === '万') {
        total += (section + n) * (m[2] === '亿' ? 1e8 : 1e4);
        section = 0;
      } else
        section +=
          n *
          (({ 千: 1000, 百: 100, 十: 10 } as Record<string, number>)[m[2]] ??
            1);
    }
    const amount = total + section;
    if (Number.isSafeInteger(amount)) values.push(amount);
  }
  return values.length ? Math.max(...values) : null;
}

export function parseWikiCharacter(
  html: string,
  target: WikiTarget,
): ParsedWikiCharacter {
  const infobox = extractInfoboxData(html);
  if (target.language === 'en') {
    // Keep the Chinese editorial name. Only import fields whose English values
    // can be converted into the same numeric or enum representation.
    return {
      character: {
        id: target.id,
        firstArc: parseFirstArc(
          findValue(infobox, ['Debut', 'First Appearance']),
        ),
        bounty: parseBounty(findValue(infobox, ['Bounty'])),
      },
      avatarSourceUrl: extractAvatarUrl(html),
    };
  }
  const title = extractTitle(html) ?? target.wikiSlug;
  const fruitText = findValue(infobox, [TEXT.devilFruit, TEXT.fruit]);
  const hakiText = findValue(infobox, [TEXT.haki]);
  const firstAppearanceText = findValue(infobox, [
    TEXT.firstAppearance,
    TEXT.firstAppeared,
    TEXT.firstSeen,
  ]);

  return {
    character: {
      id: target.id,
      name:
        findValue(infobox, [TEXT.mainlandName, TEXT.mainlandNameTraditional]) ??
        title,
      nameEn:
        findValue(infobox, [TEXT.englishName, TEXT.englishNameAlt]) ??
        findValue(infobox, [TEXT.romaji]) ??
        title,
      aliases: splitAliases(
        findValue(infobox, [TEXT.alias, TEXT.nickname, TEXT.title]),
      ),
      bounty: parseBounty(findValue(infobox, [TEXT.bounty, TEXT.bountyShort])),
      fruit: parseFruit(fruitText),
      haki: parseHaki(hakiText),
      origin:
        findValue(infobox, [TEXT.origin, TEXT.birthplace, TEXT.hometown]) ??
        null,
      firstArc: parseFirstArc(firstAppearanceText),
      status: parseStatus(findValue(infobox, [TEXT.status, TEXT.lifeDeath])),
    },
    avatarSourceUrl: extractAvatarUrl(html),
  };
}

function extractInfoboxData(html: string): Map<string, string> {
  const data = new Map<string, string>();
  extractPortableInfoboxData(html, data);
  extractHeadingData(html, data);
  return data;
}

function extractPortableInfoboxData(
  html: string,
  data: Map<string, string>,
): void {
  const itemPattern =
    /<(?<tag>section|div)\b[^>]*class=["'][^"']*\bpi-item\b[^"']*\bpi-data\b[^"']*["'][^>]*>(?<body>[\s\S]*?)<\/\k<tag>>/gi;
  let match: RegExpExecArray | null;

  while ((match = itemPattern.exec(html))) {
    const body = match.groups?.body ?? '';
    const label = firstMatch(
      body,
      /<h3\b[^>]*class=["'][^"']*\bpi-data-label\b[^"']*["'][^>]*>([\s\S]*?)<\/h3>/i,
    );
    const value = firstMatch(
      body,
      /<div\b[^>]*class=["'][^"']*\bpi-data-value\b[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
    );
    if (label && value) data.set(cleanText(label), cleanText(value));
  }
}

function extractHeadingData(html: string, data: Map<string, string>): void {
  const headingPattern =
    /<h3\b[^>]*>([\s\S]*?)<\/h3>(?<value>[\s\S]*?)(?=<h[23]\b|<\/aside>|<div\b[^>]*class=["'][^"']*page-footer|$)/gi;
  let match: RegExpExecArray | null;

  while ((match = headingPattern.exec(html))) {
    const label = cleanText(match[1]);
    const valueHtml = match.groups?.value ?? '';
    const value = cleanText(valueHtml);
    if (label && value && !data.has(label)) data.set(label, value);
  }
}

function findValue(data: Map<string, string>, labels: string[]): string | null {
  for (const [label, value] of data) {
    if (labels.some((candidate) => label.includes(candidate))) return value;
  }
  return null;
}

function extractTitle(html: string): string | null {
  const title =
    firstMatch(
      html,
      /<h1\b[^>]*class=["'][^"']*\bpage-header__title\b[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i,
    ) ??
    firstMatch(html, /<h1\b[^>]*>([\s\S]*?)<\/h1>/i) ??
    firstMatch(html, /<h2\b[^>]*>([\s\S]*?)<\/h2>/i);
  return title ? cleanText(title) : null;
}

function extractAvatarUrl(html: string): string | null {
  const ogImage = firstMatch(
    html,
    /<meta\b[^>]*property=["']og:image["'][^>]*content=["']([^"']+)["'][^>]*>/i,
  );
  if (ogImage) return decodeEntities(ogImage);

  const image = firstMatch(
    html,
    /<img\b[^>]*(?:data-src|src)=["']([^"']+)["'][^>]*>/i,
  );
  return image ? decodeEntities(image) : null;
}

function parseFruit(value: string | null): Character['fruit'] {
  if (!value || includesAny(value, [TEXT.none, TEXT.unknown, TEXT.unclear]))
    return null;
  const name = value.split(/[（(]/)[0].trim();
  const type = parseFruitType(value);
  if (!type) return null;
  return {
    name,
    type,
    awakened: value.includes(TEXT.awakened),
  };
}

function parseFruitType(value: string): FruitType | null {
  if (/SMILE/i.test(value)) return 'smile';
  if (value.includes(TEXT.mythical)) return 'zoan-mythical';
  if (value.includes(TEXT.ancient)) return 'zoan-ancient';
  if (value.includes(TEXT.zoan)) return 'zoan';
  if (value.includes(TEXT.logia)) return 'logia';
  return value.includes(TEXT.paramecia) ? 'paramecia' : null;
}

function parseHaki(value: string | null): HakiType[] {
  if (!value) return [];
  const haki: HakiType[] = [];
  if (value.includes(TEXT.observation)) haki.push(TEXT.observation);
  if (value.includes(TEXT.armament)) haki.push(TEXT.armament);
  if (value.includes(TEXT.conqueror)) haki.push(TEXT.conqueror);
  return haki;
}

function parseFirstArc(value: string | null): string | undefined {
  if (!value) return undefined;
  const chapter = value.match(/(?:第\s*)?(\d+)\s*话|Chapter\s*(\d+)/i);
  const number = chapter ? Number(chapter[1] ?? chapter[2]) : NaN;
  return Number.isFinite(number) && number > 0
    ? chapterToArcId(number)
    : undefined;
}

function parseStatus(value: string | null): Character['status'] {
  if (!value) return 'unknown';
  if (includesAny(value, [TEXT.deceased, TEXT.dead])) return 'dead';
  if (includesAny(value, [TEXT.alive, TEXT.active, TEXT.living]))
    return 'alive';
  return 'unknown';
}

function splitAliases(value: string | null): string[] {
  if (!value) return [];
  const aliases = new Set<string>();
  let depth = 0,
    word = '';
  for (const char of value) {
    if ('(（'.includes(char)) depth++;
    if (')）'.includes(char)) depth = Math.max(0, depth - 1);
    if (!depth && /[、,，;；\n]/.test(char)) {
      if (word.trim()) aliases.add(word.trim());
      word = '';
    } else word += char;
  }
  if (word.trim()) aliases.add(word.trim());
  return [...aliases];
}

function cleanText(html: string): string {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, TEXT.separator)
      .replace(/<\/li>\s*<li/gi, `${TEXT.separator}<li`)
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<sup[\s\S]*?<\/sup>/gi, '')
      .replace(/<[^>]+>/g, '')
      .replace(/\[[^\]]+\]/g, '')
      .replace(/[ \t\r\n]+/g, ' ')
      .trim(),
  );
}

function firstMatch(value: string, pattern: RegExp): string | null {
  return value.match(pattern)?.[1] ?? null;
}

function includesAny(value: string, needles: string[]): boolean {
  return needles.some((needle) => value.includes(needle));
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    );
}
