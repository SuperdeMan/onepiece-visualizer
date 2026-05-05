import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { checkBuildBudget } from './build-budget';

async function withDist(files: Record<string, string>, run: (distDir: string) => Promise<void>) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'op-budget-'));
  const distDir = path.join(root, 'dist');
  const assetsDir = path.join(distDir, 'assets');
  await mkdir(assetsDir, { recursive: true });

  for (const [file, content] of Object.entries(files)) {
    await writeFile(path.join(assetsDir, file), content, 'utf8');
  }

  try {
    await run(distDir);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test('passes when assets stay below raw byte budgets', async () => {
  await withDist({
    'index.js': 'x'.repeat(100),
    'index.css': 'x'.repeat(50),
  }, async (distDir) => {
    const report = await checkBuildBudget(distDir, { jsBytes: 200, cssBytes: 100 });

    assert.equal(report.ok, true);
    assert.deepEqual(report.violations, []);
  });
});

test('reports oversized JavaScript and CSS assets', async () => {
  await withDist({
    'index.js': 'x'.repeat(201),
    'index.css': 'x'.repeat(101),
  }, async (distDir) => {
    const report = await checkBuildBudget(distDir, { jsBytes: 200, cssBytes: 100 });

    assert.equal(report.ok, false);
    assert.deepEqual(report.violations.map((violation) => violation.kind), ['js', 'css']);
  });
});
