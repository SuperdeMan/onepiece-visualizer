import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getGraphPerformanceProfile } from '../src/lib/graphPerformance';

test('uses rich rendering for small readable graph slices', () => {
  const profile = getGraphPerformanceProfile({ nodeCount: 40, linkCount: 90 });

  assert.equal(profile.mode, 'rich');
  assert.equal(profile.showLinkLabels, true);
  assert.equal(profile.enableNodeShadow, true);
  assert.equal(profile.preTickCount, 0);
  assert.equal(profile.alphaDecay, 0.028);
});

test('uses dense rendering for the full 150 character graph', () => {
  const profile = getGraphPerformanceProfile({ nodeCount: 150, linkCount: 636 });

  assert.equal(profile.mode, 'dense');
  assert.equal(profile.showLinkLabels, false);
  assert.equal(profile.enableNodeShadow, false);
  assert.equal(profile.alphaDecay, 0.055);
  assert.equal(profile.chargeStrength, -520);
  assert.equal(profile.chargeDistanceMax, 360);
  assert.equal(profile.preTickCount, 160);
});
