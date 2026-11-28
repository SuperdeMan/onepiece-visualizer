import test from 'node:test';
import assert from 'node:assert/strict';
import { loadProjectData } from './data-pipeline';
import { validateEdition } from './edition-quality';
import { characterAtArc, searchCharacters } from '../src/lib/atlas';
import { filterGraph, DEFAULT_GRAPH_FILTERS } from '../src/lib/graphFilters';
test('manga sources, published bios, reviewed pair texts and publication chronology are consistent', async () => {
  const data = await loadProjectData();
  assert.deepEqual(validateEdition(data), []);
  const connected = new Set(
    data.relations.flatMap((edge) => [edge.source, edge.target]),
  );
  assert.deepEqual(
    data.characters.filter((c) => !connected.has(c.id)).map((c) => c.id),
    [],
  );
  for (const row of data.relations)
    assert.ok(
      data.edition?.chapterRevisions?.[row.chapter!],
      'Missing fixed chapter source: ' + row.chapter,
    );

  const r = data.relations.find(
    (e) => e.source === 'noland' && e.target === 'kalgara',
  );
  assert.equal(r?.type, 'ally');
  assert.ok(
    !data.relations.some(
      (e) =>
        [e.source, e.target].includes('enel') &&
        [e.source, e.target].includes('noland'),
    ),
  );
  assert.ok(
    data.relations.some(
      (e) =>
        e.type === 'lover' && e.source === 'hancock' && e.target === 'luffy',
    ),
  );
  assert.equal(new Set(data.relations.map((e) => e.type)).size, 8);
});
test('early readers see chapter-appropriate abilities, identities, rewards and search results', async () => {
  const data = await loadProjectData();
  const east = data.arcs[0],
    luffy = data.characters.find((c) => c.id === 'luffy')!;
  const early = characterAtArc(luffy, east);
  assert.equal(early.bounty, 30000000);
  assert.equal(early.fruit?.name, '橡胶果实');
  assert.equal(early.bio, null);
  const g = filterGraph(
    data.characters,
    data.relations,
    { ...DEFAULT_GRAPH_FILTERS, arcId: east.id },
    data.arcs,
  );
  assert.equal(searchCharacters(g.nodes, '尼卡', true).length, 0);
  assert.ok(!g.nodes.some((c) => c.id === 'ace'));
  const elbaf = data.arcs.at(-1)!;
  assert.ok(data.relations.some((e) => e.sinceArc === elbaf.id));
});
