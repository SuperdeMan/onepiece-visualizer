import { readFile } from 'node:fs/promises';
// The original pairwise seed is archived in Git. Only reviewed edges are published.
const ledger = JSON.parse(
  await readFile(
    new URL('../data/review/relations.json', import.meta.url),
    'utf8',
  ),
) as { records: { seedGroup: boolean; decision: string }[] };
const counts: Record<string, number> = {};
for (const r of ledger.records.filter((r) => r.seedGroup))
  counts[r.decision] = (counts[r.decision] ?? 0) + 1;
console.log(
  JSON.stringify(
    {
      mode: 'review',
      groupCandidates: ledger.records.filter((r) => r.seedGroup).length,
      decisions: counts,
    },
    null,
    2,
  ),
);
