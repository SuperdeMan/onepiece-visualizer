import assert from 'node:assert/strict';
import test from 'node:test';
import { appendRelation, parseRelationArgs } from './relation-editor';
import type { ProjectData } from './data-pipeline';

const data: ProjectData = {
  characters: [
    {
      id: 'luffy',
      name: 'Luffy',
      nameEn: 'Monkey D. Luffy',
      aliases: [],
      factions: ['faction-01'],
      bounty: null,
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
    },
    {
      id: 'zoro',
      name: 'Zoro',
      nameEn: 'Roronoa Zoro',
      aliases: [],
      factions: ['faction-01'],
      bounty: null,
      fruit: null,
      haki: [],
      origin: null,
      firstArc: 'romance-dawn',
      lastArc: null,
      status: 'alive',
      importance: 9,
      description: 'Swordsman',
      bio: null,
      avatar: '/avatars/zoro.webp',
    },
  ],
  relations: [],
  factions: [{ id: 'faction-01', name: 'Straw Hat Pirates', color: '#ef4444' }],
  arcs: [{ id: 'romance-dawn', name: 'Romance Dawn', order: 1, chapters: '1-100' }],
};

test('appends a valid relation to project data', () => {
  const next = appendRelation(data, {
    source: 'luffy',
    target: 'zoro',
    type: 'crew',
    label: 'captain and swordsman',
    sinceArc: 'romance-dawn',
  });

  assert.equal(next.relations.length, 1);
  assert.equal(data.relations.length, 0);
});

test('rejects duplicate unordered relation pairs', () => {
  const withRelation = appendRelation(data, {
    source: 'luffy',
    target: 'zoro',
    type: 'crew',
    label: 'captain and swordsman',
    sinceArc: 'romance-dawn',
  });

  assert.throws(() => appendRelation(withRelation, {
    source: 'zoro',
    target: 'luffy',
    type: 'crew',
    label: 'same relation reversed',
    sinceArc: 'romance-dawn',
  }), /Duplicate relation/);
});

test('rejects missing character references', () => {
  assert.throws(() => appendRelation(data, {
    source: 'luffy',
    target: 'missing',
    type: 'ally',
    label: 'unknown',
    sinceArc: 'romance-dawn',
  }), /Unknown target/);
});

test('parses relation CLI arguments', () => {
  const relation = parseRelationArgs([
    'node',
    'script',
    '--source=luffy',
    '--target=zoro',
    '--type=crew',
    '--label=captain and swordsman',
    '--since-arc=romance-dawn',
  ]);

  assert.deepEqual(relation, {
    source: 'luffy',
    target: 'zoro',
    type: 'crew',
    label: 'captain and swordsman',
    sinceArc: 'romance-dawn',
  });
});
