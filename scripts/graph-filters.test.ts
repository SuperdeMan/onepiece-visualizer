import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_GRAPH_FILTERS,
  filterGraph,
  hasActiveFilters,
  neighborhood,
} from '../src/lib/graphFilters';
import type { Arc, CharacterNode, RelationshipLink } from '../src/data';

const luffy: CharacterNode = {
  id: 'luffy',
  name: 'Luffy',
  nameEn: 'Monkey D. Luffy',
  aliases: ['Straw Hat'],
  factions: ['faction-01'],
  bounty: 3000000000,
  fruit: { name: 'Gum-Gum Fruit', type: 'paramecia', awakened: true },
  haki: [],
  origin: null,
  firstArc: 'romance-dawn',
  lastArc: null,
  status: 'alive',
  importance: 10,
  description: 'Captain of the Straw Hat Pirates',
  bio: null,
  avatar: '/avatars/luffy.webp',
};

const nami: CharacterNode = {
  ...luffy,
  fruitState: 'none',
  id: 'nami',
  name: 'Nami',
  nameEn: 'Nami',
  aliases: ['Cat Burglar'],
  bounty: 366000000,
  fruit: null,
  importance: 7,
  description: 'Navigator',
  avatar: '/avatars/nami.webp',
};

const garp: CharacterNode = {
  ...luffy,
  fruitState: 'none',
  id: 'garp',
  name: 'Garp',
  nameEn: 'Monkey D. Garp',
  aliases: ['Hero of the Marines'],
  factions: ['faction-02'],
  bounty: null,
  fruit: null,
  description: 'Marine vice admiral',
  avatar: '/avatars/garp.webp',
};

const nodes = [luffy, nami, garp];
const links: RelationshipLink[] = [
  {
    source: 'luffy',
    target: 'nami',
    type: 'crew',
    label: 'crew',
    sinceArc: 'romance-dawn',
  },
  {
    source: 'luffy',
    target: 'garp',
    type: 'family',
    label: 'family',
    sinceArc: 'romance-dawn',
  },
];
const arcs: Arc[] = [
  { id: 'romance-dawn', name: 'Romance Dawn', order: 1, chapters: '1-100' },
  { id: 'alabasta', name: 'Alabasta', order: 2, chapters: '101-216' },
  { id: 'marineford', name: 'Marineford', order: 7, chapters: '514-580' },
];

test('filters characters by id, English name, aliases, and description', () => {
  assert.deepEqual(
    filterGraph(nodes, links, {
      ...DEFAULT_GRAPH_FILTERS,
      query: 'straw',
    }).nodes.map((node) => node.id),
    ['luffy'],
  );
  assert.deepEqual(
    filterGraph(nodes, links, {
      ...DEFAULT_GRAPH_FILTERS,
      query: 'garp',
    }).nodes.map((node) => node.id),
    ['garp'],
  );
  assert.deepEqual(
    filterGraph(nodes, links, {
      ...DEFAULT_GRAPH_FILTERS,
      query: 'navigator',
    }).nodes.map((node) => node.id),
    ['nami'],
  );
});

test('filters links to endpoints that remain visible', () => {
  const graph = filterGraph(nodes, links, {
    ...DEFAULT_GRAPH_FILTERS,
    factionId: 'faction-01',
  });

  assert.deepEqual(
    graph.nodes.map((node) => node.id),
    ['luffy', 'nami'],
  );
  assert.deepEqual(graph.links, [
    {
      source: 'luffy',
      target: 'nami',
      type: 'crew',
      label: 'crew',
      sinceArc: 'romance-dawn',
    },
  ]);
});

test('keeps the participants in matching relation types', () => {
  const graph = filterGraph(nodes, links, {
    ...DEFAULT_GRAPH_FILTERS,
    relationType: 'family',
  });

  assert.deepEqual(
    graph.nodes.map((node) => node.id),
    ['luffy', 'garp'],
  );
  assert.deepEqual(graph.links, [
    {
      source: 'luffy',
      target: 'garp',
      type: 'family',
      label: 'family',
      sinceArc: 'romance-dawn',
    },
  ]);
});

test('filters by bounty and devil fruit state', () => {
  assert.deepEqual(
    filterGraph(nodes, links, {
      ...DEFAULT_GRAPH_FILTERS,
      bounty: 'over-1b',
    }).nodes.map((node) => node.id),
    ['luffy'],
  );
  assert.deepEqual(
    filterGraph(nodes, links, {
      ...DEFAULT_GRAPH_FILTERS,
      bounty: 'unknown',
    }).nodes.map((node) => node.id),
    ['garp'],
  );
  assert.deepEqual(
    filterGraph(nodes, links, {
      ...DEFAULT_GRAPH_FILTERS,
      fruit: 'without-fruit',
    }).nodes.map((node) => node.id),
    ['nami', 'garp'],
  );
  assert.deepEqual(
    filterGraph(nodes, links, {
      ...DEFAULT_GRAPH_FILTERS,
      fruit: 'awakened',
    }).nodes.map((node) => node.id),
    ['luffy'],
  );
});

test('reports whether filters are active', () => {
  assert.equal(hasActiveFilters(DEFAULT_GRAPH_FILTERS), false);
  assert.equal(
    hasActiveFilters({ ...DEFAULT_GRAPH_FILTERS, query: 'luffy' }),
    true,
  );
  assert.equal(
    hasActiveFilters({ ...DEFAULT_GRAPH_FILTERS, bounty: 'known' }),
    true,
  );
  assert.equal(
    hasActiveFilters({ ...DEFAULT_GRAPH_FILTERS, arcId: 'marineford' }),
    true,
  );
});

test('filters characters and relations by timeline arc order', () => {
  const vivi: CharacterNode = {
    ...luffy,
    id: 'vivi',
    name: 'Vivi',
    nameEn: 'Nefertari Vivi',
    aliases: [],
    bounty: null,
    fruit: null,
    firstArc: 'alabasta',
    lastArc: 'alabasta',
    description: 'Princess of Alabasta',
    avatar: '/avatars/vivi.webp',
  };
  const ace: CharacterNode = {
    ...luffy,
    id: 'ace',
    name: 'Ace',
    nameEn: 'Portgas D. Ace',
    aliases: [],
    firstArc: 'alabasta',
    lastArc: 'marineford',
    description: 'Luffy sworn brother',
    avatar: '/avatars/ace.webp',
  };
  const timelineNodes = [luffy, vivi, ace];
  const timelineLinks: RelationshipLink[] = [
    {
      source: 'luffy',
      target: 'vivi',
      type: 'ally',
      label: 'ally',
      sinceArc: 'alabasta',
    },
    {
      source: 'luffy',
      target: 'ace',
      type: 'family',
      label: 'family',
      sinceArc: 'marineford',
    },
  ];

  const early = filterGraph(
    timelineNodes,
    timelineLinks,
    { ...DEFAULT_GRAPH_FILTERS, arcId: 'romance-dawn' },
    arcs,
  );
  assert.deepEqual(
    early.nodes.map((node) => node.id),
    ['luffy'],
  );
  assert.deepEqual(early.links, []);

  const alabasta = filterGraph(
    timelineNodes,
    timelineLinks,
    { ...DEFAULT_GRAPH_FILTERS, arcId: 'alabasta' },
    arcs,
  );
  assert.deepEqual(
    alabasta.nodes.map((node) => node.id),
    ['luffy', 'vivi', 'ace'],
  );
  assert.deepEqual(
    alabasta.links.map((link) => link.target),
    ['vivi'],
  );

  const marineford = filterGraph(
    timelineNodes,
    timelineLinks,
    { ...DEFAULT_GRAPH_FILTERS, arcId: 'marineford' },
    arcs,
  );
  assert.deepEqual(
    marineford.nodes.map((node) => node.id),
    ['luffy', 'vivi', 'ace'],
  );
  assert.deepEqual(
    marineford.links.map((link) => link.target),
    ['vivi', 'ace'],
  );
});

test('opening a search result keeps its one-hop relationships and reading mode hides future facts', () => {
  const full = filterGraph(nodes, links, DEFAULT_GRAPH_FILTERS, arcs);
  assert.equal(neighborhood(full, 'luffy').links.length, 2);
  const early = filterGraph(
    nodes,
    links,
    { ...DEFAULT_GRAPH_FILTERS, arcId: 'romance-dawn' },
    arcs,
  );
  assert.equal(early.nodes[0].fruit, null);
  assert.equal(early.nodes[0].bounty, null);
  assert.deepEqual(
    filterGraph(
      nodes,
      links,
      { ...DEFAULT_GRAPH_FILTERS, arcId: 'romance-dawn', fruit: 'awakened' },
      arcs,
    ).nodes,
    [],
  );
});
