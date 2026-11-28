export interface FetchCliOptions {
  limit: number;
  offset: number;
  delayMs: number;
  retries: number;
}

export function readFetchCliOptions(argv = process.argv): FetchCliOptions {
  return {
    limit: readNumberArg(argv, 'limit', 5),
    offset: readNumberArg(argv, 'offset', 0),
    delayMs: Math.max(1500, readNumberArg(argv, 'delay-ms', 1500)),
    retries: Math.max(1, Math.min(3, readNumberArg(argv, 'retries', 3))),
  };
}

function readNumberArg(argv: string[], name: string, fallback: number): number {
  const value = argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1];
  if (value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : fallback;
}
