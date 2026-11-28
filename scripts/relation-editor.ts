import { withDataWrite, writeJson } from './data-edit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  RELATION_TYPES,
  Relation,
  RelationType,
  ProjectData,
  loadProjectData,
  validateProjectData,
  writeDataIndex,
} from './data-pipeline';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RELATIONS_PATH = path.join(ROOT, 'data', 'relations.json');
const REQUIRED_ARGS = [
  'source',
  'target',
  'type',
  'label',
  'since-arc',
] as const;
const UNORDERED_TYPES: RelationType[] = [
  'crew',
  'family',
  'ally',
  'rival',
  'lover',
  'compatriot',
];

function readStringArg(argv: string[], name: string) {
  return argv
    .find((arg) => arg.startsWith(`--${name}=`))
    ?.split('=')
    .slice(1)
    .join('=');
}

export function parseRelationArgs(argv = process.argv): Relation {
  const missing = REQUIRED_ARGS.filter(
    (name) => readStringArg(argv, name) === undefined,
  );
  if (missing.length > 0) {
    throw new Error(
      `Missing required args: ${missing.map((name) => `--${name}`).join(', ')}`,
    );
  }

  const type = readStringArg(argv, 'type') as RelationType;
  if (!RELATION_TYPES.includes(type)) {
    throw new Error(`Invalid relation type: ${type}`);
  }

  return {
    source: readStringArg(argv, 'source')!,
    target: readStringArg(argv, 'target')!,
    type,
    label: readStringArg(argv, 'label')!,
    sinceArc: readStringArg(argv, 'since-arc')!,
    ...(readStringArg(argv, 'chapter')
      ? { chapter: Number(readStringArg(argv, 'chapter')) }
      : {}),
  };
}

function relationKey(relation: Relation) {
  const pair = UNORDERED_TYPES.includes(relation.type)
    ? [relation.source, relation.target].sort().join('<->')
    : `${relation.source}->${relation.target}`;

  return `${relation.type}:${pair}`;
}

export function appendRelation(
  data: ProjectData,
  relation: Relation,
): ProjectData {
  const characterIds = new Set(
    data.characters.map((character) => character.id),
  );
  const arcIds = new Set(data.arcs.map((arc) => arc.id));

  if (!characterIds.has(relation.source))
    throw new Error(`Unknown source: ${relation.source}`);
  if (!characterIds.has(relation.target))
    throw new Error(`Unknown target: ${relation.target}`);
  if (!arcIds.has(relation.sinceArc))
    throw new Error(`Unknown sinceArc: ${relation.sinceArc}`);

  const existingKeys = new Set(data.relations.map(relationKey));
  const key = relationKey(relation);
  if (existingKeys.has(key)) throw new Error(`Duplicate relation: ${key}`);

  return {
    ...data,
    relations: [...data.relations, relation],
  };
}

if (process.argv[1]?.endsWith('relation-editor.ts')) {
  const relation = parseRelationArgs(process.argv);
  await withDataWrite(async () => {
    const next = appendRelation(await loadProjectData(), relation);
    const result = validateProjectData(next);
    if (result.errors.length) throw Error(result.errors.join('\n'));
    await writeJson(RELATIONS_PATH, next.relations);
    await writeDataIndex();
  });
  console.log('Added relation ' + relation.source + ' -> ' + relation.target);
}
