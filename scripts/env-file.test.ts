import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEnvFile } from './env-file';

test('parses env.local style key values without exposing secrets', () => {
  const values = parseEnvFile([
    '# local secrets',
    'ANTHROPIC_API_KEY="sk-test"',
    "OTHER_KEY='quoted value'",
    'INVALID-KEY=ignored',
    'EMPTY=',
  ].join('\n'));

  assert.deepEqual(values, {
    ANTHROPIC_API_KEY: 'sk-test',
    OTHER_KEY: 'quoted value',
    EMPTY: '',
  });
});
