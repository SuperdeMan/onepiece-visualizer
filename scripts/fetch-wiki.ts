import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Character } from './data-pipeline';
import { readFetchCliOptions } from './cli-options';
import { loadProjectData, validateProjectData, writeDataIndex } from './data-pipeline';
import { mergeFailedRecords, readFailedRecords, writeFailedRecords, type FailedRecord } from './failure-log';
import { fetchWithRetry, sleep } from './fetch-utils';
import { getTargets } from './target-list';
import { parseWikiCharacter } from './wiki-parser';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, 'data');
const characterDir = path.join(dataDir, 'characters');
const failedPath = path.join(dataDir, '_failed.json');
const options = readFetchCliOptions();
const wikiApiUrl = 'https://onepiece.fandom.com/zh/api.php';

const data = await loadProjectData();
const characterById = new Map(data.characters.map((character) => [character.id, character]));
const failures: FailedRecord[] = [];
const targets = getTargets({ limit: options.limit, offset: options.offset });

for (const target of targets) {
  try {
    const response = await fetchWithRetry(buildParseApiUrl(target.wikiSlug), {
      retries: options.retries,
      delayMs: options.delayMs,
    });
    const html = await readParsedHtml(response);
    const parsed = parseWikiCharacter(html, target);
    const existing = characterById.get(target.id);
    if (!existing) throw new Error(`Missing local character ${target.id}`);

    const next = mergeCharacter(existing, parsed.character);
    await fs.writeFile(path.join(characterDir, `${target.id}.json`), `${JSON.stringify(next, null, 2)}\n`, 'utf8');
    console.log(`Fetched ${target.id}: ${next.name}`);
  } catch (error) {
    failures.push({
      id: target.id,
      stage: 'wiki',
      message: error instanceof Error ? error.message : String(error),
      at: new Date().toISOString(),
    });
    console.error(`Failed ${target.id}: ${failures[failures.length - 1].message}`);
  }

  await sleep(options.delayMs);
}

const existingFailures = await readFailedRecords(failedPath);
await writeFailedRecords(
  failedPath,
  mergeFailedRecords(existingFailures, failures, targets.map((target) => target.id), 'wiki'),
);

const nextData = await loadProjectData();
const result = validateProjectData(nextData);
if (result.errors.length > 0) {
  throw new Error(result.errors.join('\n'));
}

await writeDataIndex();
console.log(`Wiki fetch finished with ${failures.length} failures.`);

function mergeCharacter(existing: Character, incoming: Partial<Character>): Character {
  return {
    ...existing,
    name: incoming.name || existing.name,
    nameEn: incoming.nameEn || existing.nameEn,
    aliases: mergeAliases(existing.aliases, incoming.aliases),
    bounty: incoming.bounty ?? existing.bounty,
    fruit: incoming.fruit ?? existing.fruit,
    haki: incoming.haki && incoming.haki.length > 0 ? incoming.haki : existing.haki,
    origin: incoming.origin ?? existing.origin,
    firstArc: incoming.firstArc || existing.firstArc,
    status: incoming.status && incoming.status !== 'unknown' ? incoming.status : existing.status,
  };
}

function mergeAliases(current: string[], incoming: string[] | undefined): string[] {
  return Array.from(new Set([...(incoming ?? []), ...current])).filter(Boolean);
}

function buildParseApiUrl(title: string): string {
  const params = new URLSearchParams({
    action: 'parse',
    page: title,
    prop: 'text',
    format: 'json',
  });
  return `${wikiApiUrl}?${params.toString()}`;
}

async function readParsedHtml(response: Response): Promise<string> {
  const payload = await response.json() as {
    parse?: { text?: { '*': string } };
    error?: { info?: string };
  };
  if (payload.error) throw new Error(payload.error.info ?? 'Wiki API returned an error');
  const html = payload.parse?.text?.['*'];
  if (!html) throw new Error('Wiki API response did not include parsed HTML');
  return html;
}
