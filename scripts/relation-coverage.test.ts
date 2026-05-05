import assert from 'node:assert/strict';
import test from 'node:test';
import { auditRelationCoverage } from './relation-coverage';
import type { Character, ProjectData } from './data-pipeline';

const baseCharacter: Character = {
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

const data: ProjectData = {
  characters: [
    baseCharacter,
    { ...baseCharacter, id: 'zoro', name: 'Zoro', nameEn: 'Roronoa Zoro', avatar: '/avatars/zoro.webp' },
    { ...baseCharacter, id: 'nami', name: 'Nami', nameEn: 'Nami', avatar: '/avatars/nami.webp' },
  ],
  relations: [
    { source: 'luffy', target: 'zoro', type: 'crew', label: 'crew', sinceArc: 'romance-dawn' },
  ],
  factions: [{ id: 'faction-01', name: 'Straw Hat Pirates', color: '#ef4444' }],
  arcs: [{ id: 'romance-dawn', name: 'Romance Dawn', order: 1, chapters: '1-100' }],
};

test('reports progress toward the target relation count', () => {
  const report = auditRelationCoverage(data, 4);

  assert.equal(report.totalCharacters, 3);
  assert.equal(report.totalRelations, 1);
  assert.equal(report.targetRelations, 4);
  assert.equal(report.remainingRelations, 3);
  assert.equal(report.averageRelationsPerCharacter, 0.67);
});

test('sorts isolated and low-degree characters by relation count then importance', () => {
  const report = auditRelationCoverage(data, 4);

  assert.deepEqual(report.isolatedCharacters.map((item) => item.id), ['nami']);
  assert.deepEqual(report.lowDegreeCharacters.map((item) => item.id), ['nami', 'luffy', 'zoro']);
});
