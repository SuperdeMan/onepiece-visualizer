import { promises as fs } from 'node:fs';

export type FailureStage = 'wiki' | 'avatar';

export interface FailedRecord {
  id: string;
  stage: FailureStage;
  assetPath?: string;
  message: string;
  at: string;
}

export async function readFailedRecords(
  filePath: string,
): Promise<FailedRecord[]> {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8')) as FailedRecord[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

export async function writeFailedRecords(
  filePath: string,
  records: FailedRecord[],
): Promise<void> {
  await fs.writeFile(filePath, `${JSON.stringify(records, null, 2)}\n`, 'utf8');
}

export function mergeFailedRecords(
  existing: FailedRecord[],
  current: FailedRecord[],
  attemptedIds: string[],
  stage: FailureStage,
): FailedRecord[] {
  const attempted = new Set(attemptedIds);
  const preserved = existing.filter(
    (record) =>
      !(record.stage === stage && attempted.has(record.assetPath ?? record.id)),
  );
  return [...preserved, ...current];
}
