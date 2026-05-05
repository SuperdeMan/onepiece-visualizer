import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RELATION_TYPES = [
  'crew',
  'family',
  'ally',
  'enemy',
  'rival',
  'mentor',
  'lover',
  'compatriot',
] as const;

export const FRUIT_TYPES = [
  'logia',
  'paramecia',
  'zoan',
  'zoan-ancient',
  'zoan-mythical',
  'smile',
] as const;

export const HAKI_TYPES = ['见闻色', '武装色', '霸王色'] as const;
export const STATUS_TYPES = ['alive', 'dead', 'unknown'] as const;

export type RelationType = (typeof RELATION_TYPES)[number];
export type FruitType = (typeof FRUIT_TYPES)[number];
export type HakiType = (typeof HAKI_TYPES)[number];
export type CharacterStatus = (typeof STATUS_TYPES)[number];

export interface Character {
  id: string;
  name: string;
  nameEn: string;
  aliases: string[];
  factions: string[];
  bounty: number | null;
  fruit: {
    name: string;
    type: FruitType;
    awakened: boolean;
  } | null;
  haki: HakiType[];
  origin: string | null;
  firstArc: string;
  lastArc: string | null;
  status: CharacterStatus;
  importance: number;
  description: string;
  bio: string | null;
  avatar: string;
}

export interface Relation {
  source: string;
  target: string;
  type: RelationType;
  label: string;
  sinceArc: string;
}

export interface Faction {
  id: string;
  name: string;
  color: string;
  parent?: string;
}

export interface Arc {
  id: string;
  name: string;
  order: number;
  chapters: string;
}

export interface ProjectData {
  characters: Character[];
  relations: Relation[];
  factions: Faction[];
  arcs: Arc[];
}

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');
const CHARACTERS_DIR = path.join(DATA_DIR, 'characters');

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

async function readJsonFile<T>(filePath: string): Promise<T> {
  return JSON.parse(await fs.readFile(filePath, 'utf8')) as T;
}

function sortById<T extends { id: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.id.localeCompare(b.id));
}

export async function loadProjectData(): Promise<ProjectData> {
  const [factions, arcs, relations] = await Promise.all([
    readJsonFile<Faction[]>(path.join(DATA_DIR, 'factions.json')),
    readJsonFile<Arc[]>(path.join(DATA_DIR, 'arcs.json')),
    readJsonFile<Relation[]>(path.join(DATA_DIR, 'relations.json')),
  ]);

  const characterFiles = (await fs.readdir(CHARACTERS_DIR))
    .filter((file) => file.endsWith('.json'))
    .sort();

  const characters = await Promise.all(
    characterFiles.map((file) => readJsonFile<Character>(path.join(CHARACTERS_DIR, file))),
  );

  return {
    characters: sortById(characters),
    relations,
    factions: sortById(factions),
    arcs: [...arcs].sort((a, b) => a.order - b.order),
  };
}

export function validateProjectData(data: ProjectData): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const characterIds = new Set<string>();
  const factionIds = new Set<string>();
  const arcIds = new Set<string>();

  for (const faction of data.factions) {
    validateId(faction.id, `faction ${faction.id}`, errors);
    if (factionIds.has(faction.id)) errors.push(`Duplicate faction id: ${faction.id}`);
    factionIds.add(faction.id);
    if (!faction.name) errors.push(`Faction ${faction.id} is missing name`);
    if (!HEX_COLOR_PATTERN.test(faction.color)) errors.push(`Faction ${faction.id} has invalid color`);
  }

  for (const faction of data.factions) {
    if (faction.parent && !factionIds.has(faction.parent)) {
      errors.push(`Faction ${faction.id} references missing parent ${faction.parent}`);
    }
  }

  for (const arc of data.arcs) {
    validateId(arc.id, `arc ${arc.id}`, errors);
    if (arcIds.has(arc.id)) errors.push(`Duplicate arc id: ${arc.id}`);
    arcIds.add(arc.id);
    if (!arc.name) errors.push(`Arc ${arc.id} is missing name`);
    if (!Number.isInteger(arc.order)) errors.push(`Arc ${arc.id} order must be an integer`);
    if (!arc.chapters) errors.push(`Arc ${arc.id} is missing chapters`);
  }

  for (const character of data.characters) {
    validateCharacter(character, characterIds, factionIds, arcIds, errors, warnings);
  }

  const relationKeys = new Set<string>();
  for (const relation of data.relations) {
    validateRelation(relation, relationKeys, characterIds, arcIds, errors);
  }

  return { errors, warnings };
}

function validateId(id: string, label: string, errors: string[]): void {
  if (!ID_PATTERN.test(id)) errors.push(`${label} has invalid id format`);
}

function validateCharacter(
  character: Character,
  characterIds: Set<string>,
  factionIds: Set<string>,
  arcIds: Set<string>,
  errors: string[],
  warnings: string[],
): void {
  validateId(character.id, `character ${character.id}`, errors);
  if (characterIds.has(character.id)) errors.push(`Duplicate character id: ${character.id}`);
  characterIds.add(character.id);

  if (!character.name) errors.push(`Character ${character.id} is missing name`);
  if (!character.nameEn) warnings.push(`Character ${character.id} is missing English name`);
  if (!Array.isArray(character.aliases)) errors.push(`Character ${character.id} aliases must be an array`);
  if (!Array.isArray(character.factions) || character.factions.length === 0) {
    errors.push(`Character ${character.id} must have at least one faction`);
  } else {
    for (const faction of character.factions) {
      if (!factionIds.has(faction)) errors.push(`Character ${character.id} references missing faction ${faction}`);
    }
  }

  if (character.bounty !== null && (!Number.isInteger(character.bounty) || character.bounty < 0)) {
    errors.push(`Character ${character.id} bounty must be a non-negative integer or null`);
  }

  if (character.fruit !== null) {
    if (!character.fruit.name) errors.push(`Character ${character.id} fruit is missing name`);
    if (!FRUIT_TYPES.includes(character.fruit.type)) errors.push(`Character ${character.id} has invalid fruit type`);
    if (typeof character.fruit.awakened !== 'boolean') {
      errors.push(`Character ${character.id} fruit.awakened must be boolean`);
    }
  }

  if (!Array.isArray(character.haki)) {
    errors.push(`Character ${character.id} haki must be an array`);
  } else {
    for (const haki of character.haki) {
      if (!HAKI_TYPES.includes(haki)) errors.push(`Character ${character.id} has invalid haki ${haki}`);
    }
  }

  if (!arcIds.has(character.firstArc)) errors.push(`Character ${character.id} references missing firstArc ${character.firstArc}`);
  if (character.lastArc !== null && !arcIds.has(character.lastArc)) {
    errors.push(`Character ${character.id} references missing lastArc ${character.lastArc}`);
  }
  if (!STATUS_TYPES.includes(character.status)) errors.push(`Character ${character.id} has invalid status`);
  if (!Number.isInteger(character.importance) || character.importance < 1 || character.importance > 10) {
    errors.push(`Character ${character.id} importance must be 1-10`);
  }
  if (!character.description) errors.push(`Character ${character.id} is missing description`);
  if (character.bio !== null && typeof character.bio !== 'string') errors.push(`Character ${character.id} bio must be string or null`);
  if (character.avatar !== `/avatars/${character.id}.webp`) {
    errors.push(`Character ${character.id} avatar must be /avatars/${character.id}.webp`);
  }
}

function validateRelation(
  relation: Relation,
  relationKeys: Set<string>,
  characterIds: Set<string>,
  arcIds: Set<string>,
  errors: string[],
): void {
  if (!characterIds.has(relation.source)) errors.push(`Relation references missing source ${relation.source}`);
  if (!characterIds.has(relation.target)) errors.push(`Relation references missing target ${relation.target}`);
  if (!RELATION_TYPES.includes(relation.type)) errors.push(`Relation ${relation.source}->${relation.target} has invalid type ${relation.type}`);
  if (!relation.label) errors.push(`Relation ${relation.source}->${relation.target} is missing label`);
  if (!arcIds.has(relation.sinceArc)) errors.push(`Relation ${relation.source}->${relation.target} references missing sinceArc ${relation.sinceArc}`);

  const unorderedTypes: RelationType[] = ['crew', 'family', 'ally', 'rival', 'lover', 'compatriot'];
  const pair = unorderedTypes.includes(relation.type)
    ? [relation.source, relation.target].sort().join('<->')
    : `${relation.source}->${relation.target}`;
  const key = `${relation.type}:${pair}`;
  if (relationKeys.has(key)) errors.push(`Duplicate relation: ${key}`);
  relationKeys.add(key);
}

export function renderDataIndex(data: ProjectData): string {
  const factionColorEntries = data.factions.map((faction) => [faction.id, faction.color] as const);
  const generated = {
    characters: data.characters,
    relations: data.relations,
    factions: data.factions,
    arcs: data.arcs,
    FACTION_COLORS: Object.fromEntries(factionColorEntries),
  };

  return `// AUTO-GENERATED by scripts/build-data.ts. DO NOT EDIT.
/* eslint-disable */

export type RelationType = ${RELATION_TYPES.map((type) => `'${type}'`).join(' | ')};
export type FruitType = ${FRUIT_TYPES.map((type) => `'${type}'`).join(' | ')};
export type HakiType = ${HAKI_TYPES.map((type) => `'${type}'`).join(' | ')};
export type CharacterStatus = ${STATUS_TYPES.map((type) => `'${type}'`).join(' | ')};

export interface Character {
  id: string;
  name: string;
  nameEn: string;
  aliases: string[];
  factions: string[];
  bounty: number | null;
  fruit: {
    name: string;
    type: FruitType;
    awakened: boolean;
  } | null;
  haki: HakiType[];
  origin: string | null;
  firstArc: string;
  lastArc: string | null;
  status: CharacterStatus;
  importance: number;
  description: string;
  bio: string | null;
  avatar: string;
}

export interface Relation {
  source: string;
  target: string;
  type: RelationType;
  label: string;
  sinceArc: string;
}

export interface Faction {
  id: string;
  name: string;
  color: string;
  parent?: string;
}

export interface Arc {
  id: string;
  name: string;
  order: number;
  chapters: string;
}

export type CharacterNode = Character;
export type RelationshipLink = Relation;

export const characters: Character[] = ${JSON.stringify(generated.characters, null, 2)};

export const relations: Relation[] = ${JSON.stringify(generated.relations, null, 2)};

export const factions: Faction[] = ${JSON.stringify(generated.factions, null, 2)};

export const arcs: Arc[] = ${JSON.stringify(generated.arcs, null, 2)};

export const FACTION_COLORS: Record<string, string> = ${JSON.stringify(generated.FACTION_COLORS, null, 2)};

export const nodes = characters;
export const links = relations;
`;
}

export async function writeDataIndex(outputPath = path.join(ROOT, 'src', 'data', 'index.ts')): Promise<void> {
  const data = await loadProjectData();
  const result = validateProjectData(data);
  if (result.errors.length > 0) {
    throw new Error(result.errors.join('\n'));
  }
  await fs.writeFile(outputPath, renderDataIndex(data), 'utf8');
}
