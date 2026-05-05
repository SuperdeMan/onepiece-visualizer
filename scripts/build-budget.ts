import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface BuildBudget {
  jsBytes: number;
  cssBytes: number;
}

export interface BuildBudgetAsset {
  file: string;
  kind: 'js' | 'css';
  bytes: number;
  budgetBytes: number;
}

export interface BuildBudgetReport {
  ok: boolean;
  assets: BuildBudgetAsset[];
  violations: BuildBudgetAsset[];
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_DIST = path.join(ROOT, 'dist');
const DEFAULT_BUDGET: BuildBudget = {
  jsBytes: 600_000,
  cssBytes: 90_000,
};

async function listAssetFiles(distDir: string) {
  const assetsDir = path.join(distDir, 'assets');
  const files = await fs.readdir(assetsDir);

  return files
    .filter((file) => file.endsWith('.js') || file.endsWith('.css'))
    .map((file) => path.join(assetsDir, file));
}

export async function checkBuildBudget(
  distDir = DEFAULT_DIST,
  budget: BuildBudget = DEFAULT_BUDGET,
): Promise<BuildBudgetReport> {
  const files = await listAssetFiles(distDir);
  const assets: BuildBudgetAsset[] = [];

  for (const filePath of files) {
    const stat = await fs.stat(filePath);
    const kind = filePath.endsWith('.js') ? 'js' : 'css';
    const budgetBytes = kind === 'js' ? budget.jsBytes : budget.cssBytes;

    assets.push({
      file: path.basename(filePath),
      kind,
      bytes: stat.size,
      budgetBytes,
    });
  }

  const violations = assets.filter((asset) => asset.bytes > asset.budgetBytes);
  const kindOrder: Record<BuildBudgetAsset['kind'], number> = { js: 0, css: 1 };
  const sortAssets = (items: BuildBudgetAsset[]) => items.sort((left, right) => (
    kindOrder[left.kind] - kindOrder[right.kind] || left.file.localeCompare(right.file)
  ));

  return {
    ok: violations.length === 0,
    assets: sortAssets(assets),
    violations: sortAssets(violations),
  };
}

if (process.argv[1]?.endsWith('build-budget.ts')) {
  const report = await checkBuildBudget();
  console.log(JSON.stringify(report, null, 2));

  if (!report.ok) {
    process.exitCode = 1;
  }
}
