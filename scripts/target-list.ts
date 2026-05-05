import type { WikiTarget } from './wiki-parser';

export const WIKI_TARGETS: WikiTarget[] = [
  { id: 'luffy', wikiSlug: '\u8499\u5176\u00b7D\u00b7\u9b6f\u592b' },
  { id: 'zoro', wikiSlug: '\u7f85\u7f85\u4e9e\u00b7\u7d22\u9686' },
  { id: 'nami', wikiSlug: '\u5a1c\u7f8e' },
  { id: 'usopp', wikiSlug: '\u9a19\u4eba\u5e03' },
  { id: 'sanji', wikiSlug: '\u8cd3\u4ec0\u83ab\u514b\u00b7\u9999\u5409\u58eb' },
  { id: 'chopper', wikiSlug: '\u591a\u5c3c\u591a\u5c3c\u00b7\u55ac\u5df4' },
  { id: 'robin', wikiSlug: '\u59ae\u53ef\u00b7\u7f85\u8cd3' },
  { id: 'franky', wikiSlug: '\u4f5b\u6717\u57fa' },
  { id: 'brook', wikiSlug: '\u5e03\u9b6f\u514b' },
  { id: 'jinbe', wikiSlug: '\u751a\u5e73' },
];

export interface TargetSliceOptions {
  limit?: number;
  offset?: number;
}

export function getTargets(options: TargetSliceOptions | number = {}): WikiTarget[] {
  const normalized = typeof options === 'number' ? { limit: options, offset: 0 } : options;
  const offset = normalized.offset ?? 0;
  const limit = normalized.limit ?? 5;
  return WIKI_TARGETS.slice(offset, offset + limit);
}

export function buildWikiUrl(wikiSlug: string): string {
  return `https://onepiece.fandom.com/zh/wiki/${encodeURIComponent(wikiSlug)}?variant=zh-hans`;
}
