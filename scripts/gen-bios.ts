import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCodexClient, generateCharacterBio } from '../src/lib/Codex';
import { getCharacterRelations } from '../src/lib/characterRelations';
import { loadProjectData } from './data-pipeline';
import { readFetchCliOptions } from './cli-options';
import { writeDataIndex } from './data-pipeline';
import { loadEnvLocal } from './env-file';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHARACTERS_DIR = path.join(ROOT, 'data', 'characters');

function parseForceFlag(argv: string[]) {
  return argv.includes('--force');
}

async function writeCharacterBio(id: string, bio: string) {
  const filePath = path.join(CHARACTERS_DIR, `${id}.json`);
  const character = JSON.parse(await fs.readFile(filePath, 'utf8'));
  character.bio = bio;
  await fs.writeFile(filePath, `${JSON.stringify(character, null, 2)}\n`, 'utf8');
}

const options = readFetchCliOptions(process.argv);
const force = parseForceFlag(process.argv);
const limit = options.limit ?? 1;

if (limit > 10 && !force) {
  throw new Error('Refusing to generate more than 10 bios without --force. Confirm cost before bulk API usage.');
}

const data = await loadProjectData();
const targets = data.characters
  .filter((character) => character.bio === null)
  .slice(options.offset, options.offset + limit);

if (targets.length === 0) {
  console.log('No empty bios found for the requested slice.');
  process.exit(0);
}

await loadEnvLocal(ROOT);
const client = createCodexClient();

for (const character of targets) {
  const relations = getCharacterRelations(character.id, data.characters, data.relations, 'all', data.arcs);
  const bio = await generateCharacterBio(client, character, relations);
  await writeCharacterBio(character.id, bio);
  console.log(`Generated bio for ${character.id}`);
}

await writeDataIndex();
