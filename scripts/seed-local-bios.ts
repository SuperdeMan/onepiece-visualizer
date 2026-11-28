import { loadProjectData } from './data-pipeline';
import { biographyHash } from '../src/lib/Codex';
const { characters } = await loadProjectData();
const needsReview = characters
  .filter(
    (c) => !c.bio || !c.bioCredit || c.bioCredit.inputHash !== biographyHash(c),
  )
  .map((c) => c.id);
console.log(JSON.stringify({ total: characters.length, needsReview }, null, 2));
