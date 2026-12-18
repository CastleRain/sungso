import { mkdir, mkdtemp } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildConnectedInvitation } from './build-invitation-connected.mjs';

const builds = fileURLToPath(new URL('../.local/studio-v3-builds/', import.meta.url));
await mkdir(builds, { recursive: true });
const run = await mkdtemp(join(builds, 'build-'));
const output = join(run, 'connected');
await buildConnectedInvitation({ output, staging: join(run, 'dist') });
const previewOutput = join(output, '.vercel', 'output');
console.log('Studio V3 build:', previewOutput);

if (process.argv.includes('--serve')) {
  process.argv[2] = previewOutput;
  await import('../apps/invitation-studio-v3/local-preview.mjs');
}
