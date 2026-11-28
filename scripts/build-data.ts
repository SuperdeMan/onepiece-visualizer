import { verifyPortraitAssets } from './portrait-quality';
import { readFile } from 'node:fs/promises';
import {
  loadProjectData,
  renderDataIndex,
  validateProjectData,
  writeDataIndex,
} from './data-pipeline';
import { syncReadme } from './edition-summary';
const data = await loadProjectData(),
  check = process.argv.includes('--check');
await verifyPortraitAssets(data);
if (check) {
  const { errors } = validateProjectData(data);
  if (errors.length) throw Error(errors.join('\n'));
  const actual = await readFile(
    new URL('../src/data/index.ts', import.meta.url),
    'utf8',
  );
  if (actual.replaceAll('\r\n', '\n') !== renderDataIndex(data))
    throw Error('数据索引已过期，请运行 npm run build:data');
} else {
  await writeDataIndex();
}
await syncReadme(data, check);
