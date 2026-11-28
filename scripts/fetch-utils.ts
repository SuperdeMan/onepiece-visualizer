import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

export interface FetchRetryOptions {
  retries?: number;
  delayMs?: number;
}
const run = promisify(execFile);
const agent = 'onepiece-visualizer/0.2 (public character reference data)';
export function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export async function fetchWithRetry(
  url: string,
  options: FetchRetryOptions = {},
): Promise<Response> {
  const attempts = Math.min(3, Math.max(1, options.retries ?? 3));
  const interval = Math.max(1500, options.delayMs ?? 1500);
  let useProxy = Boolean(
    process.env.HTTPS_PROXY || process.env.https_proxy || process.env.ALL_PROXY,
  );
  for (let attempt = 1; ; attempt++) {
    try {
      if (useProxy) {
        // Node 22's fetch does not read proxy environment variables. curl uses the system trust store.
        const { stdout } = await run(
          process.platform === 'win32' ? 'curl.exe' : 'curl',
          [
            '--fail',
            '--silent',
            '--show-error',
            '--location',
            '--connect-timeout',
            '8',
            '--max-time',
            '25',
            '--user-agent',
            agent,
            '--header',
            'Accept: application/json',
            url,
          ],
          { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, windowsHide: true },
        );
        return new Response(stdout);
      }
      const response = await fetch(url, {
        signal: AbortSignal.timeout(25000),
        headers: { 'user-agent': agent, accept: 'application/json' },
      });
      if (!response.ok) throw Error('Wiki HTTP ' + response.status);
      return response;
    } catch (error) {
      if (attempt >= attempts) throw error;
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') useProxy = false;
      await sleep(interval);
    }
  }
}
