import { readFile } from 'node:fs/promises';
import { loadProjectData, renderDataIndex, writeDataIndex } from './data-pipeline';

if (process.argv.includes('--check')) {
  const expected = renderDataIndex(await loadProjectData());
  const actual = await readFile(new URL('../src/data/index.ts', import.meta.url), 'utf8');
  if (actual.replaceAll('\r\n', '\n') !== expected) throw new Error('数据索引已过期，请运行 npm run build:data');
} else {
  await writeDataIndex();
}
