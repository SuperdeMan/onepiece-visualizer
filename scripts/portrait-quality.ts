import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ProjectData } from '../src/lib/schema';

const root = fileURLToPath(new URL('..', import.meta.url));
type Version = {
  id: string;
  throughArc: string;
  path: string;
  wikiFile: string;
  sourceUrl: string;
};
type Atlas = {
  tileSize: number;
  columns: number;
  rows: number;
  paths: string[];
  inputHash: string;
  imageHash: string;
  variants: Record<string, { through: number; tile: number }[]>;
};
const sha = (data: Buffer) => createHash('sha256').update(data).digest('hex');
async function json<T>(file: string): Promise<T> {
  return JSON.parse(await fs.readFile(path.join(root, file), 'utf8'));
}
export async function verifyPortraitAssets(data: ProjectData) {
  const [versions, atlas, sources] = await Promise.all([
    json<Version[]>('data/portrait-variants.json'),
    json<Atlas>('data/portrait-atlas.json'),
    json<
      Record<string, { sourceUrl: string; title: string; localSha256: string }>
    >('public/avatars/_sources.json'),
  ]);
  const people = new Map(data.characters.map((c) => [c.id, c]));
  const order = new Map(data.arcs.map((a) => [a.id, a.order]));
  const paths = [
    ...new Set([
      ...data.characters.map((c) => c.avatar),
      ...versions.map((v) => v.path),
    ]),
  ].sort();
  for (const c of data.characters) {
    if (
      c.avatar != '/avatars/' + c.id + '.webp' ||
      !sources[c.id]?.title ||
      !sources[c.id]?.sourceUrl?.startsWith('https://')
    )
      throw Error('头像或来源缺失 ' + c.id);
  }
  const primaryByPath = new Map(
    data.characters.map((c) => [c.avatar, sources[c.id]]),
  );
  const localDefaults = (await fs.readdir(path.join(root, 'public/avatars')))
    .filter((name) => name.endsWith('.webp'))
    .sort();
  if (
    localDefaults.length !== people.size ||
    Object.keys(sources).length !== people.size ||
    localDefaults.some((name) => !people.has(name.slice(0, -5)))
  )
    throw Error('角色、默认头像和来源清单无法一一对应');
  const variants: Atlas['variants'] = {};
  for (const v of versions) {
    const through = order.get(v.throughArc),
      person = people.get(v.id);
    if (
      !person ||
      !through ||
      through < (order.get(person.firstArc) ?? Infinity) ||
      !/^\/avatars\/period\/[a-z0-9-]+\.webp$/.test(v.path) ||
      !v.wikiFile ||
      !v.sourceUrl.startsWith('https://')
    )
      throw Error('历史头像来源或篇章错误 ' + v.id);
    const group = (variants[v.id] ??= []);
    if (group.some((x) => x.through === through))
      throw Error('同一时期出现重复头像 ' + v.id);
    group.push({ through, tile: paths.indexOf(v.path) });
  }
  const fail = () => {
    throw Error('缩略图与人物头像不一致，请运行 npm run build:portraits');
  };
  for (const entries of Object.values(variants))
    entries.sort((a, b) => a.through - b.through);
  if (
    JSON.stringify(paths) !== JSON.stringify(atlas.paths) ||
    Object.keys(variants).length !== Object.keys(atlas.variants).length ||
    Object.keys(variants).some(
      (id) =>
        JSON.stringify(variants[id]) !== JSON.stringify(atlas.variants[id]),
    )
  )
    fail();
  const sourceHash = createHash('sha256');
  for (const file of paths) {
    const bytes = await fs.readFile(path.join(root, 'public', file.slice(1)));
    if (
      bytes.toString('ascii', 0, 4) !== 'RIFF' ||
      bytes.toString('ascii', 8, 12) !== 'WEBP' ||
      bytes.readUInt32LE(4) + 8 !== bytes.length
    )
      throw Error('无效的 WebP 文件 ' + file);
    const fileHash = sha(bytes),
      source = primaryByPath.get(file);
    if (source && source.localSha256 !== fileHash)
      throw Error('本地头像与已核对来源的文件指纹不符 ' + file);
    sourceHash.update(file + '\0' + fileHash + '\n');
  }
  if (
    !Number.isSafeInteger(atlas.tileSize) ||
    atlas.tileSize < 16 ||
    !Number.isSafeInteger(atlas.columns) ||
    atlas.columns < 1 ||
    Math.ceil(paths.length / atlas.columns) !== atlas.rows ||
    atlas.inputHash !== sourceHash.digest('hex') ||
    atlas.imageHash !==
      sha(
        await fs.readFile(
          path.join(root, 'public/avatars/atlas/overview.webp'),
        ),
      )
  )
    fail();
  return {
    characters: data.characters.length,
    periodImages: versions.length,
    thumbnails: paths.length,
  };
}
