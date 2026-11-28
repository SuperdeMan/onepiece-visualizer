import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeFailedRecords, type FailedRecord } from './failure-log';

const oldRecords: FailedRecord[] = [
  {
    id: 'luffy',
    stage: 'wiki',
    message: 'old 403',
    at: '2026-05-02T00:00:00.000Z',
  },
  {
    id: 'zoro',
    stage: 'avatar',
    message: 'old image error',
    at: '2026-05-02T00:00:00.000Z',
  },
  {
    id: 'nami',
    stage: 'wiki',
    message: 'old timeout',
    at: '2026-05-02T00:00:00.000Z',
  },
];

test('removes stale failures for attempted successful ids', () => {
  const merged = mergeFailedRecords(oldRecords, [], ['luffy'], 'wiki');

  assert.deepEqual(merged, [
    {
      id: 'zoro',
      stage: 'avatar',
      message: 'old image error',
      at: '2026-05-02T00:00:00.000Z',
    },
    {
      id: 'nami',
      stage: 'wiki',
      message: 'old timeout',
      at: '2026-05-02T00:00:00.000Z',
    },
  ]);
});

test('replaces failures for the same attempted id and stage', () => {
  const current: FailedRecord[] = [
    {
      id: 'luffy',
      stage: 'wiki',
      message: 'new 403',
      at: '2026-05-03T00:00:00.000Z',
    },
  ];

  const merged = mergeFailedRecords(oldRecords, current, ['luffy'], 'wiki');

  assert.deepEqual(merged, [
    {
      id: 'zoro',
      stage: 'avatar',
      message: 'old image error',
      at: '2026-05-02T00:00:00.000Z',
    },
    {
      id: 'nami',
      stage: 'wiki',
      message: 'old timeout',
      at: '2026-05-02T00:00:00.000Z',
    },
    {
      id: 'luffy',
      stage: 'wiki',
      message: 'new 403',
      at: '2026-05-03T00:00:00.000Z',
    },
  ]);
});

test('a successful default portrait fetch keeps a separate period portrait failure', () => {
  const historical = {
    id: 'luffy',
    stage: 'avatar' as const,
    assetPath: '/avatars/period/luffy-pre.webp',
    message: 'unavailable',
    at: '2026-11-29',
  };
  assert.deepEqual(mergeFailedRecords([historical], [], ['luffy'], 'avatar'), [
    historical,
  ]);
  assert.deepEqual(
    mergeFailedRecords([historical], [], [historical.assetPath], 'avatar'),
    [],
  );
});
