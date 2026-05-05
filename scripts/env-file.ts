import { promises as fs } from 'node:fs';
import path from 'node:path';

export function parseEnvFile(content: string) {
  const values: Record<string, string> = {};

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const separatorIndex = line.indexOf('=');
    if (separatorIndex === -1) continue;

    const key = line.slice(0, separatorIndex).trim();
    let value = line.slice(separatorIndex + 1).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;

    const quote = value[0];
    if ((quote === '"' || quote === "'") && value.endsWith(quote)) {
      value = value.slice(1, -1);
    }

    values[key] = value;
  }

  return values;
}

export async function loadEnvLocal(root: string) {
  const envPath = path.join(root, '.env.local');

  try {
    const values = parseEnvFile(await fs.readFile(envPath, 'utf8'));
    for (const [key, value] of Object.entries(values)) {
      process.env[key] ??= value;
    }
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return;
    throw error;
  }
}
