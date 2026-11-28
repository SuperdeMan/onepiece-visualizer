import { promises as fs } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  biographyHash,
  createClient,
  generate,
  makeRequest,
  MODEL,
  narrativeKey,
  type GenerationKind,
} from '../src/lib/Codex';
import { parseEnvFile } from './env-file';
import { loadProjectData, writeDataIndex } from './data-pipeline';
import { projectRoot, withDataWrite, writeJson } from './data-edit';
type Draft = {
  kind: GenerationKind;
  ids: string[];
  inputHash: string;
  model: string;
  text: string;
  usage: {
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
  };
};
const draftPath = path.join(projectRoot, 'data/review/ai-drafts.json');
async function readDrafts(): Promise<Record<string, Draft>> {
  try {
    return JSON.parse(await fs.readFile(draftPath, 'utf8'));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw e;
  }
}
const arg = (key: string) =>
  process.argv
    .find((x) => x.startsWith('--' + key + '='))
    ?.slice(key.length + 3);
const kind = (arg('kind') ?? 'bio') as GenerationKind;
if (!['bio', 'relation', 'compare'].includes(kind))
  throw Error('支持 bio、relation、compare');
const data = await loadProjectData(),
  ids = (arg('ids') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
const limit = Number(arg('limit') ?? 1),
  offset = Number(arg('offset') ?? 0),
  force = process.argv.includes('--force'),
  accept = process.argv.includes('--accept'),
  reviewPublished = process.argv.includes('--review-published'),
  preview = process.argv.includes('--preview');
if (
  !Number.isSafeInteger(limit) ||
  limit < 1 ||
  !Number.isSafeInteger(offset) ||
  offset < 0
)
  throw Error('limit 和 offset 必须是有效整数');
if (accept && preview) throw Error('预览与采纳不能同时指定。');
if (kind !== 'bio' && (ids.length !== 2 || ids[0] === ids[1]))
  throw Error('请用 --ids=人物一,人物二 指定不同的两位人物。');
const candidates = ids.length
  ? ids
  : data.characters
      .filter((c) => !c.bio || c.bioCredit?.inputHash !== biographyHash(c))
      .map((c) => c.id)
      .slice(offset, offset + limit);
const jobs =
  kind === 'bio'
    ? [...new Set(candidates)].map((id) => [id])
    : [[...ids].sort()];
if (
  !accept &&
  !reviewPublished &&
  jobs.length > 10 &&
  !process.argv.includes('--confirm-cost')
)
  throw Error('超过 10 次，请先核定成本并使用 --confirm-cost。');
function keySource() {
  if (arg('env-file')) return arg('env-file')!;
  if (process.env.MINIMAX_ENV_FILE) return process.env.MINIMAX_ENV_FILE;
  try {
    return (
      execFileSync(
        'git',
        [
          '-C',
          projectRoot,
          'config',
          '--local',
          '--get',
          'onepiece.minimaxEnvFile',
        ],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
      ).trim() || path.join(projectRoot, '.env.local')
    );
  } catch {
    return path.join(projectRoot, '.env.local');
  }
}
let apiKey = process.env.MINIMAX_API_KEY ?? '';
for (const job of jobs) {
  const { request, hash } = makeRequest(data, kind, job);
  const key = kind === 'bio' ? 'bio:' + job[0] : narrativeKey(kind, job);
  const char = data.characters.find((c) => c.id === job[0])!;
  if (reviewPublished) {
    if (accept || preview || force) throw Error('复核已发布正文须单独执行');
    await withDataWrite(async () => {
      const current = await loadProjectData();
      if (makeRequest(current, kind, job).hash !== hash)
        throw Error('复核期间依据发生变化');
      if (kind === 'bio') {
        const target = current.characters.find((c) => c.id === job[0])!;
        if (!target.bio || target.bioCredit?.kind !== 'minimax')
          throw Error('缺少已发布模型文稿 ' + key);
        target.bioCredit.reviewedInputHash = hash;
        target.bioCredit.inputHash = biographyHash(target);
        await writeJson(
          path.join(projectRoot, 'data/characters', target.id + '.json'),
          target,
        );
      } else {
        const entry = current.narratives?.[key];
        if (!entry?.text) throw Error('缺少已发布双人文稿 ' + key);
        entry.reviewedInputHash = hash;
        await writeJson(
          path.join(projectRoot, 'data/narratives.json'),
          current.narratives,
        );
      }
    });
    console.log(key + ' · 已复核，原始生成指纹保留');
    continue;
  }
  const published =
    kind === 'bio'
      ? (char.bioCredit?.reviewedInputHash ?? char.bioCredit?.requestHash)
      : (data.narratives?.[key]?.reviewedInputHash ??
        data.narratives?.[key]?.inputHash);
  if (!force && !accept && published === hash) {
    console.log(key + ' · 使用已发布文本');
    continue;
  }
  const existing = (await readDrafts())[key];
  if (accept) {
    await withDataWrite(async () => {
      const current = await loadProjectData(),
        draft = (await readDrafts())[key];
      if (
        !draft ||
        draft.model !== MODEL ||
        draft.inputHash !== makeRequest(current, kind, job).hash ||
        !draft.text.trim()
      )
        throw Error('当前资料没有可采纳的匹配草稿 ' + key);
      if (kind === 'bio') {
        const target = current.characters.find((c) => c.id === job[0])!;
        target.bio = draft.text.trim();
        target.bioCredit = {
          kind: 'minimax',
          model: MODEL,
          inputHash: biographyHash(target),
          requestHash: draft.inputHash,
        };
        await writeJson(
          path.join(projectRoot, 'data/characters', target.id + '.json'),
          target,
        );
      } else {
        const entries = current.narratives ?? {};
        entries[key] = {
          kind,
          ids: job,
          model: MODEL,
          inputHash: draft.inputHash,
          text: draft.text.trim(),
        };
        await writeJson(
          path.join(projectRoot, 'data/narratives.json'),
          entries,
        );
      }
      await writeDataIndex();
    });
    console.log(key + ' · 已采纳');
    continue;
  }
  if (!force && existing?.inputHash === hash) {
    console.log(key + ' · 使用已有草稿');
    continue;
  }
  if (!apiKey) {
    try {
      apiKey =
        parseEnvFile(await fs.readFile(keySource(), 'utf8')).MINIMAX_API_KEY ??
        '';
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
    }
  }
  const output = await generate(createClient(apiKey), request);
  const draft: Draft = {
    kind,
    ids: job,
    model: MODEL,
    inputHash: hash,
    text: output.text,
    usage: output.usage,
  };
  console.log(JSON.stringify(draft));
  if (!preview)
    await withDataWrite(async () => {
      if (makeRequest(await loadProjectData(), kind, job).hash !== hash)
        throw Error('生成期间资料已更新，请重新生成。');
      const entries = await readDrafts();
      entries[key] = draft;
      await writeJson(draftPath, entries);
    });
}
