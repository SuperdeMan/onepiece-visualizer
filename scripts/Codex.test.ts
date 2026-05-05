import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCharacterBioRequest,
  CODEX_MODEL,
  extractTextContent,
  PROMPT_CACHING_BETA,
} from '../src/lib/Codex';
import type { CharacterNode } from '../src/data';
import type { CharacterRelationSummary } from '../src/lib/characterRelations';

const luffy: CharacterNode = {
  id: 'luffy',
  name: 'Luffy',
  nameEn: 'Monkey D. Luffy',
  aliases: ['Straw Hat'],
  factions: ['faction-01'],
  bounty: 3000000000,
  fruit: { name: 'Gum-Gum Fruit', type: 'paramecia', awakened: true },
  haki: [],
  origin: 'Foosha Village',
  firstArc: 'romance-dawn',
  lastArc: null,
  status: 'alive',
  importance: 10,
  description: 'Captain of the Straw Hat Pirates',
  bio: null,
  avatar: '/avatars/luffy.webp',
};

const relation: CharacterRelationSummary = {
  counterpart: {
    ...luffy,
    id: 'zoro',
    name: 'Zoro',
    nameEn: 'Roronoa Zoro',
    description: 'Swordsman',
    avatar: '/avatars/zoro.webp',
  },
  type: 'crew',
  label: 'captain and swordsman',
  sinceArc: 'romance-dawn',
  relation: { source: 'luffy', target: 'zoro', type: 'crew', label: 'captain and swordsman', sinceArc: 'romance-dawn' },
};

test('builds a prompt-cached character bio request', () => {
  const request = buildCharacterBioRequest(luffy, [relation]);

  assert.equal(request.model, CODEX_MODEL);
  assert.deepEqual(request.betas, [PROMPT_CACHING_BETA]);
  assert.equal(request.max_tokens, 900);
  assert.equal(request.system[0].cache_control?.type, 'ephemeral');
  assert.match(request.messages[0].content[0].text, /Monkey D\. Luffy/);
  assert.match(request.messages[0].content[0].text, /captain and swordsman/);
});

test('extracts only text blocks from a model response', () => {
  const text = extractTextContent({
    content: [
      { type: 'text', text: 'first' },
      { type: 'tool_use' },
      { type: 'text', text: 'second' },
    ],
  });

  assert.equal(text, 'first\nsecond');
});
