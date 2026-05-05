import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Character } from './data-pipeline';

export interface CharacterTemplateInput {
  id: string;
  name: string;
  nameEn: string;
  factionId: string;
  firstArc: string;
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHARACTERS_DIR = path.join(ROOT, 'data', 'characters');
const REQUIRED_ARGS = ['id', 'name', 'name-en', 'faction', 'first-arc'] as const;

function readStringArg(argv: string[], name: string) {
  return argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
}

export function parseCharacterScaffoldArgs(argv = process.argv): CharacterTemplateInput {
  const missing = REQUIRED_ARGS.filter((name) => readStringArg(argv, name) === undefined);
  if (missing.length > 0) {
    throw new Error(`Missing required args: ${missing.map((name) => `--${name}`).join(', ')}`);
  }

  return {
    id: readStringArg(argv, 'id')!,
    name: readStringArg(argv, 'name')!,
    nameEn: readStringArg(argv, 'name-en')!,
    factionId: readStringArg(argv, 'faction')!,
    firstArc: readStringArg(argv, 'first-arc')!,
  };
}

export function createCharacterTemplate(input: CharacterTemplateInput): Character {
  return {
    id: input.id,
    name: input.name,
    nameEn: input.nameEn,
    aliases: [input.name, input.nameEn, input.id],
    factions: [input.factionId],
    bounty: null,
    fruit: null,
    haki: [],
    origin: null,
    firstArc: input.firstArc,
    lastArc: null,
    status: 'alive',
    importance: 5,
    description: 'TODO: add one-sentence character summary.',
    bio: null,
    avatar: `/avatars/${input.id}.webp`,
  };
}

if (process.argv[1]?.endsWith('character-scaffold.ts')) {
  const input = parseCharacterScaffoldArgs(process.argv);
  const character = createCharacterTemplate(input);
  const outputPath = path.join(CHARACTERS_DIR, `${character.id}.json`);

  try {
    await fs.access(outputPath);
    throw new Error(`Character already exists: ${outputPath}`);
  } catch (error) {
    if (error instanceof Error && !('code' in error && error.code === 'ENOENT')) {
      throw error;
    }
  }

  await fs.writeFile(outputPath, `${JSON.stringify(character, null, 2)}\n`, 'utf8');
  console.log(`Created ${outputPath}`);
}
