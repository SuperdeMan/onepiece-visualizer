import assert from 'node:assert/strict';
import test from 'node:test';
import { getCharacterRelations } from '../src/lib/characterRelations';
import type { Arc, CharacterNode, RelationshipLink } from '../src/data';

const luffy: CharacterNode = {
  id: 'luffy',
  name: 'Luffy',
  nameEn: 'Monkey D. Luffy',
  aliases: [],
  factions: ['faction-01'],
  bounty: 3000000000,
  fruit: null,
  haki: [],
  origin: null,
  firstArc: 'romance-dawn',
  lastArc: null,
  status: 'alive',
  importance: 10,
  description: 'Captain',
  bio: null,
  avatar: '/avatars/luffy.webp',
};
const nami: CharacterNode = {
  ...luffy,
  id: 'nami',
  name: 'Nami',
  nameEn: 'Nami',
  bounty: 366000000,
  importance: 7,
  description: 'Navigator',
  avatar: '/avatars/nami.webp',
};
const ace: CharacterNode = {
  ...luffy,
  id: 'ace',
  name: 'Ace',
  nameEn: 'Portgas D. Ace',
  firstArc: 'alabasta',
  lastArc: 'marineford',
  description: 'Brother',
  avatar: '/avatars/ace.webp',
};
const nodes = [luffy, nami, ace];
const links: RelationshipLink[] = [
  { source: 'luffy', target: 'nami', type: 'crew', label: 'crew mate', sinceArc: 'romance-dawn' },
  { source: 'ace', target: 'luffy', type: 'family', label: 'sworn brother', sinceArc: 'alabasta' },
];
const arcs: Arc[] = [
  { id: 'romance-dawn', name: 'Romance Dawn', order: 1, chapters: '1-100' },
  { id: 'alabasta', name: 'Alabasta', order: 2, chapters: '101-216' },
  { id: 'marineford', name: 'Marineford', order: 7, chapters: '514-580' },
];

test('returns relation summaries with the opposite endpoint as counterpart', () => {
  const summaries = getCharacterRelations('luffy', nodes, links, 'all', arcs);

  assert.deepEqual(summaries.map((summary) => ({
    counterpartId: summary.counterpart.id,
    type: summary.type,
    label: summary.label,
  })), [
    { counterpartId: 'nami', type: 'crew', label: 'crew mate' },
    { counterpartId: 'ace', type: 'family', label: 'sworn brother' },
  ]);
});

test('keeps only relations established by the active timeline slice', () => {
  const early = getCharacterRelations('luffy', nodes, links, 'romance-dawn', arcs);
  const alabasta = getCharacterRelations('luffy', nodes, links, 'alabasta', arcs);

  assert.deepEqual(early.map((summary) => summary.counterpart.id), ['nami']);
  assert.deepEqual(alabasta.map((summary) => summary.counterpart.id), ['nami', 'ace']);
});

test('ignores relations whose counterpart is not available in the provided nodes', () => {
  const summaries = getCharacterRelations('luffy', [luffy], links, 'all', arcs);

  assert.deepEqual(summaries, []);
});
