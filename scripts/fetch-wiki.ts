import { promises as fs } from 'node:fs';
import path from 'node:path';
import {
  type Character,
  loadProjectData,
  validateProjectData,
  writeDataIndex,
} from './data-pipeline';
import {
  mergeFailedRecords,
  readFailedRecords,
  type FailedRecord,
} from './failure-log';
import { fetchWithRetry, sleep } from './fetch-utils';
import { readFetchCliOptions } from './cli-options';
import { getTargets } from './target-list';
import { parseWikiCharacter } from './wiki-parser';
import { projectRoot, withDataWrite, writeJson } from './data-edit';

const options = readFetchCliOptions(),
  targets = getTargets(options);
const fields = [
  'name',
  'nameEn',
  'aliases',
  'bounty',
  'fruit',
  'haki',
  'origin',
  'firstArc',
  'status',
] as const;
const apply = (
  process.argv.find((s) => s.startsWith('--apply='))?.slice(8) ?? ''
)
  .split(',')
  .filter(Boolean);
if (apply.some((k) => !fields.some((f) => f === k)))
  throw Error('未知的采集字段');
const failures: FailedRecord[] = [],
  proposals = new Map<string, Partial<Character>>();
const data = await loadProjectData();
for (const target of targets) {
  try {
    const args = new URLSearchParams({
      action: 'parse',
      page: target.wikiSlug,
      prop: 'text',
      format: 'json',
      ...(target.language === 'en' ? {} : { variant: 'zh-hans' }),
    });
    const response = await fetchWithRetry(
      (target.language === 'en'
        ? 'https://onepiece.fandom.com/api.php?'
        : 'https://onepiece.fandom.com/zh/api.php?') + args,
      { retries: options.retries, delayMs: options.delayMs },
    );
    const packet = (await response.json()) as {
      parse?: { text?: { '*'?: string } };
      error?: { info: string };
    };
    const html = packet.parse?.text?.['*'];
    if (!html) throw Error(packet.error?.info ?? '缺少页面正文');
    const parsed = parseWikiCharacter(html, target).character,
      prior = data.characters.find((c) => c.id === target.id)!;
    const changes: Partial<Character> = {};
    for (const field of fields) {
      let v = parsed[field];
      if (
        v == null ||
        v === '' ||
        v === 'unknown' ||
        (Array.isArray(v) && !v.length)
      )
        continue;
      if (field === 'aliases')
        v = [...new Set([...prior.aliases, ...(v as string[])])];
      if (JSON.stringify(v) !== JSON.stringify(prior[field]))
        Object.assign(changes, { [field]: v });
    }
    proposals.set(prior.id, changes);
    console.log(JSON.stringify({ id: prior.id, changes }));
  } catch (error) {
    failures.push({
      id: target.id,
      stage: 'wiki',
      message: error instanceof Error ? error.message : String(error),
      at: new Date().toISOString(),
    });
  }
  await sleep(options.delayMs);
}
await withDataWrite(async () => {
  const failedPath = path.join(projectRoot, 'data/_failed.json');
  await writeJson(
    failedPath,
    mergeFailedRecords(
      await readFailedRecords(failedPath),
      failures,
      targets.map((t) => t.id),
      'wiki',
    ),
  );
  if (!apply.length) return;
  const current = await loadProjectData(),
    updates: Character[] = [];
  for (const c of current.characters) {
    const changes = proposals.get(c.id);
    if (!changes) continue;
    const selected = Object.fromEntries(
      Object.entries(changes).filter(([field]) => apply.includes(field)),
    );
    if (!Object.keys(selected).length) continue;
    const prior = data.characters.find((n) => n.id === c.id);
    if (JSON.stringify(prior) !== JSON.stringify(c))
      throw Error('采集期间资料已变动，需重新查看差异 ' + c.id);
    Object.assign(c, selected);
    c.bioCredit = undefined;
    updates.push(c);
  }
  const result = validateProjectData(current);
  if (result.errors.length) throw Error(result.errors.join('\n'));
  try {
    for (const c of updates)
      await writeJson(
        path.join(projectRoot, 'data/characters', c.id + '.json'),
        c,
      );
  } finally {
    await writeDataIndex();
  }
});
if (failures.length) {
  console.error('采集失败 ' + failures.length + ' 项，见 data/_failed.json');
  process.exitCode = 1;
}
