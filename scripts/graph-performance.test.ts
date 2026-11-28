import assert from 'node:assert/strict';
import test from 'node:test';
import { getGraphPerformanceProfile } from '../src/lib/graphPerformance';
test('uses local portraits for every member of a small graph', () => {
  const p = getGraphPerformanceProfile({ nodeCount: 10, linkCount: 45 });
  assert.equal(p.mode, 'rich');
  assert.equal(p.mobilePortraits, 10);
});
test('limits first-screen portrait fetches and retains the running simulation on large graphs', () => {
  const p = getGraphPerformanceProfile({ nodeCount: 150, linkCount: 517 });
  assert.equal(p.mode, 'dense');
  assert.equal(p.mobilePortraits, 24);
  assert.ok(p.desktopPortraits < 150);
  assert.ok(p.updateTicks < p.initialTicks);
});
