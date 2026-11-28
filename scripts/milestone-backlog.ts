import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ProjectData, loadProjectData } from './data-pipeline';

export interface MilestoneBacklogOptions {
  targetCharacters?: number;
  targetRelations?: number;
}

export interface CountProgress {
  current: number;
  target: number;
  remaining: number;
}

export interface MilestoneBacklogReport {
  m4Characters: CountProgress;
  m4Avatars: CountProgress;
  m5Relations: CountProgress;
  m7Timeline: {
    charactersWithDefaultFirstArc: string[];
    relationsWithDefaultSinceArc: string[];
  };
  m8Bios: CountProgress;
}

const DEFAULT_TARGET_CHARACTERS = 150;
const DEFAULT_TARGET_RELATIONS = 400;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AVATAR_DIR = path.join(ROOT, 'public', 'avatars');
const KNOWN_ROMANCE_DAWN_FIRST_APPEARANCES = new Set([
  'alvida',
  'arlong',
  'beckman',
  'buggy',
  'don-krieg',
  'dragon',
  'hatchan',
  'helmeppo',
  'kaya',
  'koby',
  'kuina',
  'kuro',
  'luffy',
  'mihawk',
  'nami',
  'roger',
  'sanji',
  'shanks',
  'smoker',
  'tashigi',
  'usopp',
  'yasopp',
  'zeff',
  'zoro',
]);

function progress(current: number, target: number): CountProgress {
  return {
    current,
    target,
    remaining: Math.max(0, target - current),
  };
}

export function auditMilestoneBacklog(
  data: ProjectData,
  avatarFiles: Set<string>,
  options: MilestoneBacklogOptions = {},
): MilestoneBacklogReport {
  const targetCharacters =
    options.targetCharacters ?? DEFAULT_TARGET_CHARACTERS;
  const targetRelations = options.targetRelations ?? DEFAULT_TARGET_RELATIONS;
  const charactersWithAvatars = data.characters.filter((character) => {
    const avatarFile = character.avatar.split('/').pop() ?? '';
    return avatarFiles.has(avatarFile);
  }).length;
  const charactersWithBio = data.characters.filter(
    (character) => character.bio !== null,
  ).length;
  const characterById = new Map(
    data.characters.map((character) => [character.id, character]),
  );

  return {
    m4Characters: progress(data.characters.length, targetCharacters),
    m4Avatars: progress(charactersWithAvatars, data.characters.length),
    m5Relations: progress(data.relations.length, targetRelations),
    m7Timeline: {
      charactersWithDefaultFirstArc: data.characters
        .filter(
          (character) =>
            character.firstArc === 'romance-dawn' &&
            !(character.reference?.debut && character.reference.debut <= 100) &&
            !KNOWN_ROMANCE_DAWN_FIRST_APPEARANCES.has(character.id),
        )
        .map((character) => character.id),
      relationsWithDefaultSinceArc: data.relations
        .filter((relation) => {
          if (relation.sinceArc !== 'romance-dawn') return false;
          const source = characterById.get(relation.source);
          const target = characterById.get(relation.target);
          return (
            source?.firstArc !== 'romance-dawn' ||
            target?.firstArc !== 'romance-dawn'
          );
        })
        .map((relation) => `${relation.source}->${relation.target}`),
    },
    m8Bios: progress(charactersWithBio, data.characters.length),
  };
}

if (process.argv[1]?.endsWith('milestone-backlog.ts')) {
  const data = await loadProjectData();
  const avatarFiles = new Set(
    (await fs.readdir(AVATAR_DIR)).filter((file) => file.endsWith('.webp')),
  );
  const report = auditMilestoneBacklog(data, avatarFiles);

  console.log(JSON.stringify(report, null, 2));
}
