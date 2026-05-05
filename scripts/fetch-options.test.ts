import assert from 'node:assert/strict';
import test from 'node:test';
import { readFetchCliOptions } from './cli-options';
import { getTargets } from './target-list';

test('slices wiki targets by offset and limit', () => {
  assert.deepEqual(getTargets({ offset: 5, limit: 2 }).map((target) => target.id), ['chopper', 'robin']);
});

test('reads fetch cli options with defaults', () => {
  assert.deepEqual(readFetchCliOptions(['node', 'script']), {
    limit: 5,
    offset: 0,
    delayMs: 1500,
    retries: 3,
  });
});

test('reads fetch cli options from argv flags', () => {
  assert.deepEqual(readFetchCliOptions(['node', 'script', '--limit=10', '--offset=5', '--delay-ms=6000', '--retries=1']), {
    limit: 10,
    offset: 5,
    delayMs: 6000,
    retries: 1,
  });
});
