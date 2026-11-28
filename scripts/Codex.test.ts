import assert from 'node:assert/strict';
import test from 'node:test';
import { makeRequest, MODEL, biographyHash } from '../src/lib/Codex';
import { loadProjectData } from './data-pipeline';
test('shares MiniMax cache prefix across characters and isolates target facts', async () => {
  const data = await loadProjectData(),
    a = makeRequest(data, 'bio', ['luffy']),
    b = makeRequest(data, 'bio', ['zoro']);
  assert.equal(a.request.model, MODEL);
  assert.deepEqual(a.request.system, b.request.system);
  assert.equal(a.request.system[0].cache_control.type, 'ephemeral');
  assert.notEqual(a.hash, b.hash);
  assert.match(a.request.messages[0].content, /Monkey D. Luffy/);
  const c = data.characters[0];
  assert.equal(biographyHash(c), biographyHash({ ...c, bio: '新文稿' }));
});
