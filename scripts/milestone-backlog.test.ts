import assert from 'node:assert/strict';
import test from 'node:test';
import { auditMilestoneBacklog } from './milestone-backlog';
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
    { ...baseCharacter, id: 'vivi', name: 'Vivi', nameEn: 'Nefertari Vivi', firstArc: 'alabasta', avatar: '/avatars/vivi.webp' },
    { ...baseCharacter, id: 'placeholder', name: 'Placeholder', nameEn: 'Placeholder', avatar: '/avatars/placeholder.webp' },
  ],
  relations: [
    { source: 'luffy', target: 'zoro', type: 'crew', label: 'crew', sinceArc: 'romance-dawn' },
    { source: 'luffy', target: 'vivi', type: 'ally', label: 'ally', sinceArc: 'alabasta' },
    { source: 'luffy', target: 'vivi', type: 'ally', label: 'default arc', sinceArc: 'romance-dawn' },
  ],
  factions: [{ id: 'faction-01', name: 'Straw Hat Pirates', color: '#ef4444' }],
  arcs: [
    { id: 'romance-dawn', name: 'Romance Dawn', order: 1, chapters: '1-100' },
    { id: 'alabasta', name: 'Alabasta', order: 2, chapters: '101-216' },
  ],
};

test('summarizes remaining character, avatar, relation, and bio work', () => {
  const report = auditMilestoneBacklog(data, new Set(['luffy.webp']), {
    targetCharacters: 5,
    targetRelations: 4,
  });

  assert.deepEqual(report.m4Characters, { current: 4, target: 5, remaining: 1 });
  assert.deepEqual(report.m4Avatars, { current: 1, target: 4, remaining: 3 });
  assert.deepEqual(report.m5Relations, { current: 3, target: 4, remaining: 1 });
  assert.deepEqual(report.m8Bios, { current: 0, target: 4, remaining: 4 });
});

test('flags likely placeholder arc metadata for migrated characters and relations', () => {
  const report = auditMilestoneBacklog(data, new Set(), {
    targetCharacters: 3,
    targetRelations: 2,
  });

  assert.deepEqual(report.m7Timeline.charactersWithDefaultFirstArc, ['placeholder']);
  assert.deepEqual(report.m7Timeline.relationsWithDefaultSinceArc, ['luffy->vivi']);
});
