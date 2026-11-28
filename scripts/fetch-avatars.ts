import { existsSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

interface PythonCandidate {
  command: string;
  args: string[];
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const helper = path.join(root, 'scripts', 'download-real-avatars.py');

const explicitPython = process.env.PYTHON;
const userProfile = process.env.USERPROFILE;
const codexBundledPython = userProfile
  ? path.join(
      userProfile,
      '.cache',
      'codex-runtimes',
      'codex-primary-runtime',
      'dependencies',
      'python',
      'python.exe',
    )
  : null;

const candidates: PythonCandidate[] = [
  ...(explicitPython ? [{ command: explicitPython, args: [] }] : []),
  ...(codexBundledPython && existsSync(codexBundledPython)
    ? [{ command: codexBundledPython, args: [] }]
    : []),
  { command: 'python3', args: [] },
  { command: 'python', args: [] },
  { command: 'py', args: ['-3'] },
];

const python = candidates.find(canRun);

if (!python) {
  console.error(
    'Unable to find Python for avatar conversion. Set PYTHON to a Python executable with Pillow installed.',
  );
  process.exit(1);
}

const result = spawnSync(
  python.command,
  [...python.args, helper, ...process.argv.slice(2)],
  {
    cwd: root,
    stdio: 'inherit',
  },
);

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}

process.exit(result.status ?? 1);

function canRun(candidate: PythonCandidate): boolean {
  const result = spawnSync(
    candidate.command,
    [
      ...candidate.args,
      '-c',
      'from PIL import features; assert features.check("webp")',
    ],
    {
      cwd: root,
      stdio: 'ignore',
    },
  );
  return !result.error && result.status === 0;
}
