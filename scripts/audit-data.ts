import { verifyPortraitAssets } from './portrait-quality';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditProjectData } from './data-quality';
import { loadProjectData } from './data-pipeline';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const avatarDir = path.join(root, 'public', 'avatars');
const avatarSourcesPath = path.join(avatarDir, '_sources.json');
const data = await loadProjectData();
const portraits = await verifyPortraitAssets(data);
const avatarFiles = new Set(
  (await fs.readdir(avatarDir)).filter((file) => file.endsWith('.webp')),
);
const trustedNameById = await readTrustedNames(avatarSourcesPath, data);
const report = auditProjectData(data, avatarFiles, { trustedNameById });

const counts = report.issues.reduce<Record<string, number>>((acc, issue) => {
  acc[issue.code] = (acc[issue.code] ?? 0) + 1;
  return acc;
}, {});

console.log(
  JSON.stringify(
    {
      totalCharacters: report.totalCharacters,
      portraits,
      charactersWithLocalAvatars: report.charactersWithLocalAvatars,
      issueCounts: counts,
      sampleIssues: report.issues.slice(0, 20),
    },
    null,
    2,
  ),
);

async function readTrustedNames(
  sourcePath: string,
  data: Awaited<ReturnType<typeof loadProjectData>>,
): Promise<Map<string, string>> {
  try {
    const raw = await fs.readFile(sourcePath, 'utf8');
    const sources = JSON.parse(raw) as Record<string, { title?: unknown }>;
    const characterById = new Map(
      data.characters.map((character) => [character.id, character]),
    );
    return new Map(
      Object.entries(sources)
        .filter(
          (entry): entry is [string, { title: string }] =>
            typeof entry[1].title === 'string',
        )
        .map(([id, source]) => {
          const character = characterById.get(id);
          if (
            character &&
            (source.title.startsWith(character.nameEn) ||
              source.title.split('/').at(-1) === character.nameEn)
          )
            return [id, character.nameEn];
          return [id, source.title];
        }),
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return new Map();
    throw error;
  }
}
