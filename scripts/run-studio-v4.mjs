// Local-only runner for Studio V4. Never touches production or Vercel deployments.
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stageStudioV4 } from '../apps/invitation-studio-v4/build.mjs';

const stageRoot = fileURLToPath(new URL('../.local/studio-v4-builds/current/', import.meta.url));
await rm(stageRoot, { recursive: true, force: true });
await mkdir(stageRoot, { recursive: true });

const startedAt = Date.now();
const { studioDir } = await stageStudioV4({ stageRoot });
console.log(`Studio V4 built in ${Date.now() - startedAt}ms -> ${studioDir}`);

if (process.argv.includes('--serve')) {
  const { createStudioV4Server } = await import('../apps/invitation-studio-v4/local-preview.mjs');
  const port = Number(process.env.STUDIO_V4_PORT || 8064);
  const server = createStudioV4Server({ stageRoot });
  server.listen(port, '127.0.0.1', () => {
    console.log(`Studio V4 local preview ready -> http://127.0.0.1:${port}/lab/studio-v4/`);
  });
}
