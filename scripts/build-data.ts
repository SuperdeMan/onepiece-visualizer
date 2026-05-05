import { writeDataIndex } from './data-pipeline';

await writeDataIndex();
console.log('Generated src/data/index.ts');
