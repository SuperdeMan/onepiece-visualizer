import assert from 'node:assert/strict';
import test from 'node:test';
import { createCharacterTemplate, parseCharacterScaffoldArgs } from './character-scaffold';

test('creates a schema-complete character template with conservative defaults', () => {
  const character = createCharacterTemplate({
    id: 'trafalgar-law',
    name: '特拉法尔加·罗',
    nameEn: 'Trafalgar Law',
    factionId: 'faction-08',
    firstArc: 'sabaody',
  });

  assert.deepEqual(character, {
    id: 'trafalgar-law',
    name: '特拉法尔加·罗',
    nameEn: 'Trafalgar Law',
    aliases: ['特拉法尔加·罗', 'Trafalgar Law', 'trafalgar-law'],
    factions: ['faction-08'],
    bounty: null,
    fruit: null,
    haki: [],
    origin: null,
    firstArc: 'sabaody',
    lastArc: null,
    status: 'alive',
    importance: 5,
    description: 'TODO: add one-sentence character summary.',
    bio: null,
    avatar: '/avatars/trafalgar-law.webp',
  });
});

test('parses required CLI arguments for a new character', () => {
  const args = parseCharacterScaffoldArgs([
    'node',
    'script',
    '--id=trafalgar-law',
    '--name=特拉法尔加·罗',
    '--name-en=Trafalgar Law',
    '--faction=faction-08',
    '--first-arc=sabaody',
  ]);

  assert.equal(args.id, 'trafalgar-law');
  assert.equal(args.name, '特拉法尔加·罗');
  assert.equal(args.nameEn, 'Trafalgar Law');
  assert.equal(args.factionId, 'faction-08');
  assert.equal(args.firstArc, 'sabaody');
});

test('rejects missing required CLI arguments', () => {
  assert.throws(() => parseCharacterScaffoldArgs(['node', 'script', '--id=trafalgar-law']), /Missing required args/);
});
