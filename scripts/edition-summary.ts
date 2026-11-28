import { promises as fs } from 'node:fs';
import { type ProjectData } from './data-pipeline';
export async function syncReadme(data: ProjectData, check: boolean) {
  if (!data.edition) throw Error('校订版本缺失');
  const file = new URL('../README.md', import.meta.url),
    actual = await fs.readFile(file, 'utf8');
  const ids = new Set([
    ...data.characters.map((c) => c.firstArc),
    ...data.relations.map((e) => e.sinceArc),
  ]);
  for (const event of data.edition.events) {
    const a = data.arcs.find(
      (a) =>
        a.chapters.endsWith('+') ||
        event.chapter <= Number(a.chapters.split('-').at(-1)),
    );
    if (a) ids.add(a.id);
  }
  const stats =
    '**' +
    data.characters.length +
    ' 位人物 · ' +
    data.relations.length +
    ' 条关系 · ' +
    data.factions.length +
    ' 个势力 · ' +
    ids.size +
    ' 个有记录的篇章**\n\n选录至漫画第 ' +
    data.edition.throughChapter +
    ' 话，最近校订于 ' +
    data.edition.reviewedOn +
    '。';
  const marker = /<!-- atlas-stats:start -->[\s\S]*?<!-- atlas-stats:end -->/;
  if (!marker.test(actual)) throw Error('README 缺少数据统计标记');
  const next = actual.replace(
    marker,
    '<!-- atlas-stats:start -->\n' + stats + '\n<!-- atlas-stats:end -->',
  );
  if (
    check &&
    actual.replaceAll('\r\n', '\n') !== next.replaceAll('\r\n', '\n')
  )
    throw Error('README 的数据统计已过期，运行 npm run build:data');
  if (!check && next !== actual) await fs.writeFile(file, next, 'utf8');
}
