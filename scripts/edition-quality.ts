import { biographyHash, makeRequest } from '../src/lib/Codex';
import { FRUIT_TYPES, STATUS_TYPES, type ProjectData } from '../src/lib/schema';
export function validateEdition(data: ProjectData): string[] {
  const edition = data.edition;
  if (!edition) return [];
  const errors: string[] = [],
    characters = new Map(data.characters.map((c) => [c.id, c])),
    order = new Map(data.arcs.map((a) => [a.id, a.order]));
  const factionIds = new Set(data.factions.map((f) => f.id));
  const validChapter = (n: unknown): n is number =>
    typeof n === 'number' &&
    Number.isSafeInteger(n) &&
    n >= 1 &&
    n <= edition.throughChapter;
  if (
    !Number.isSafeInteger(edition.throughChapter) ||
    edition.throughChapter < 1 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(edition.reviewedOn)
  )
    errors.push('无效的校订版本或截止话数');
  if (new Set(data.arcs.map((a) => a.order)).size !== data.arcs.length)
    errors.push('篇章序号重复');
  const arcFor = (n: number) =>
    data.arcs.find((a) => {
      const [start, end] = a.chapters.split('-');
      return n >= parseInt(start) && n <= (end ? Number(end) : Infinity);
    });
  for (const c of data.characters) {
    if (
      c.reference &&
      (!c.reference.title ||
        (c.reference.language !== undefined &&
          !['zh', 'en'].includes(c.reference.language)) ||
        !Number.isSafeInteger(c.reference.revision) ||
        c.reference.revision < 1 ||
        !validChapter(c.reference.debut) ||
        arcFor(c.reference.debut)?.id !== c.firstArc)
    )
      errors.push(c.id + ' 首登与来源不一致');
    if (
      c.bioCredit &&
      (!c.bio?.trim() || c.bioCredit.inputHash !== biographyHash(c))
    )
      errors.push(c.id + ' 的简介已过期，需复核或撤下署名');
    if (
      c.bioCredit?.kind === 'minimax' &&
      (c.bioCredit.reviewedInputHash ?? c.bioCredit.requestHash) !==
        makeRequest(data, 'bio', [c.id]).hash
    )
      errors.push(c.id + ' 的模型文稿所据关系已变动');
    let previous = 0;
    for (const e of c.history ?? []) {
      if (!validChapter(e.chapter) || e.chapter <= previous)
        errors.push(c.id + ' 篇章事实必须按话数递增');
      previous = e.chapter;
      if (
        e.factions?.some((f) => !factionIds.has(f)) ||
        (e.status && !STATUS_TYPES.includes(e.status)) ||
        (e.fruit && !FRUIT_TYPES.includes(e.fruit.type)) ||
        (e.bounty != null && (!Number.isSafeInteger(e.bounty) || e.bounty < 0))
      )
        errors.push(c.id + ' 篇章字段无效');
    }
  }
  for (const e of data.relations) {
    if (e.source === e.target || !validChapter(e.chapter)) {
      errors.push('无效的关系出处 ' + e.source + ' / ' + e.target);
      continue;
    }
    const required = Math.max(
      arcFor(e.chapter)?.order ?? Infinity,
      order.get(characters.get(e.source)?.firstArc ?? '') ?? Infinity,
      order.get(characters.get(e.target)?.firstArc ?? '') ?? Infinity,
    );
    if ((order.get(e.sinceArc) ?? -1) < required)
      errors.push('关系提前揭示 ' + e.source + ' / ' + e.target);
  }
  for (const e of edition.events)
    if (
      !validChapter(e.chapter) ||
      !e.title.trim() ||
      !e.text.trim() ||
      !e.characters.length ||
      e.characters.some((id) => !characters.has(id))
    )
      errors.push('无效剧情记录 ' + e.chapter);
  for (const [key, v] of Object.entries(data.narratives ?? {})) {
    if (
      !['relation', 'compare'].includes(v.kind) ||
      v.ids.length !== 2 ||
      v.ids[0] === v.ids[1] ||
      v.ids.some((i) => !characters.has(i)) ||
      key !== [v.kind, ...[...v.ids].sort()].join(':') ||
      !v.text.trim()
    ) {
      errors.push('无效的双人稿 ' + key);
      continue;
    }
    try {
      if (
        makeRequest(data, v.kind, v.ids).hash !==
        (v.reviewedInputHash ?? v.inputHash)
      )
        errors.push('双人稿依据已变化 ' + key);
    } catch {
      errors.push('双人稿缺少关系资料 ' + key);
    }
  }
  return errors;
}
