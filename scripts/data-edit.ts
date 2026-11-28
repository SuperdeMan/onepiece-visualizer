import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const projectRoot = fileURLToPath(new URL('..', import.meta.url));
export async function writeJson(file: string, value: unknown) {
  await writeText(file, JSON.stringify(value, null, 2) + '\n');
}
export async function writeText(file: string, content: string) {
  const next = file + '.' + randomUUID() + '.tmp';
  try {
    await fs.writeFile(next, content, {
      flag: 'wx',
    });
    await fs.rename(next, file);
  } finally {
    await fs.rm(next, { force: true });
  }
}
export async function withDataWrite<T>(fn: () => Promise<T>): Promise<T> {
  const lock = path.join(projectRoot, 'data', '.edit.lock');
  let handle;
  for (let i = 0; i < 100; i++) {
    try {
      handle = await fs.open(lock, 'wx');
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      await sleep(100);
    }
  }
  if (!handle) throw Error('数据写入正在进行，请稍后重试。');
  try {
    return await fn();
  } finally {
    await handle.close();
    await fs.rm(lock, { force: true });
  }
}
