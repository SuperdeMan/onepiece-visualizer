import assert from 'node:assert/strict';
import test from 'node:test';
import { auditProjectData } from './data-quality';
import type { Character, ProjectData } from './data-pipeline';

const baseCharacter: Character = {
  id: 'luffy',
  name: '蒙其·D·魯夫',
  nameEn: 'Monkey D. Luffy',
  aliases: ['草帽小子'],
  factions: ['faction-01'],
  bounty: 3000000000,
  fruit: null,
  haki: [],
  origin: '东海',
  firstArc: 'romance-dawn',
  lastArc: null,
  status: 'alive',
  importance: 10,
  description: '船长',
  bio: null,
  avatar: '/avatars/luffy.webp',
};

const baseData: ProjectData = {
  characters: [baseCharacter],
  relations: [],
  factions: [{ id: 'faction-01', name: '草帽一伙', color: '#ef4444' }],
  arcs: [{ id: 'romance-dawn', name: '东海篇', order: 1, chapters: '1-100' }],
};

test('reports a clean character when required quality signals are present', () => {
  const report = auditProjectData(baseData, new Set(['luffy.webp']));

  assert.equal(report.totalCharacters, 1);
  assert.equal(report.charactersWithLocalAvatars, 1);
  assert.deepEqual(report.issues, []);
});

test('flags missing avatars and mojibake text', () => {
  const data: ProjectData = {
    ...baseData,
    characters: [{
      ...baseCharacter,
      description: 'é‘½å¤Š legacy mojibake',
      avatar: '/avatars/luffy.webp',
    }],
  };

  const report = auditProjectData(data, new Set());

  assert.equal(report.charactersWithLocalAvatars, 0);
  assert.deepEqual(report.issues.map((issue) => issue.code), ['missing-avatar', 'mojibake-text']);
});

test('does not flag a source-confirmed mononym as an English name placeholder', () => {
  const data: ProjectData = {
    ...baseData,
    characters: [{
      ...baseCharacter,
      id: 'nami',
      nameEn: 'Nami',
      avatar: '/avatars/nami.webp',
    }],
  };

  const report = auditProjectData(data, new Set(['nami.webp']), {
    trustedNameById: new Map([['nami', 'Nami']]),
  });

  assert.deepEqual(report.issues, []);
});
