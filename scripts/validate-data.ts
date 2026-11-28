import { verifyPortraitAssets } from './portrait-quality';
import { loadProjectData, validateProjectData } from './data-pipeline';

const data = await loadProjectData();
const result = validateProjectData(data);
await verifyPortraitAssets(data);

for (const warning of result.warnings) {
  console.warn(`Warning: ${warning}`);
}

if (result.errors.length > 0) {
  console.error(result.errors.join('\n'));
  process.exit(1);
}

console.log(
  `Validated ${data.characters.length} characters and ${data.relations.length} relations.`,
);
