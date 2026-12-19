// Fast, isolated Studio V4 builder (~0.4s) layered cleanly onto Studio V3.
// Never modifies apps/invitation-v5, apps/invitation-v6, apps/invitation-studio-v1/v2/v3, shared/, or deploy/.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStudioV3 } from '../invitation-studio-v3/build.mjs';

const v4Source = fileURLToPath(new URL('./', import.meta.url));
const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
const REWRITABLE_EXTS = new Set(['.html', '.mjs', '.js', '.css']);

async function rewriteV3ToV4Tree(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      await rewriteV3ToV4Tree(fullPath);
      continue;
    }
    if (!REWRITABLE_EXTS.has(extname(entry.name))) continue;
    const raw = await readFile(fullPath, 'utf8');
    const next = raw
      .replaceAll('/lab/studio-v3/', '/lab/studio-v4/')
      .replaceAll('sungso_studio_v3_', 'sungso_studio_v4_')
      .replaceAll('sungso-invitation-studio-v3-content', 'sungso-invitation-studio-v4-content')
      .replaceAll('Wedding Studio · V3', 'Wedding Studio · V4')
      .replaceAll('Wedding Studio <small>V3</small>', 'Wedding Studio <small>V4</small>')
      .replaceAll('V3 작업 초안', 'V4 작업 초안')
      .replaceAll('현재 V3 내용', '현재 V4 내용')
      .replaceAll('V1 내용을 V3로', 'V1 내용을 V4로')
      .replace('href="../studio-v2/">Studio V2 ↗', 'href="/live/" target="_blank" rel="noopener">현재 청첩장 보기 ↗');
    if (next !== raw) {
      await writeFile(fullPath, next);
    }
  }
}

export async function buildStudioV4({ outDir } = {}) {
  if (!outDir || !resolve(outDir).endsWith('studio-v4')) {
    throw new Error('Choose an isolated studio-v4 output directory');
  }
  const target = resolve(outDir);
  if (target === resolve(v4Source)) {
    throw new Error('Refusing to overwrite studio-v4 source directory');
  }

  // 1. Stage standalone Studio V3 (~0.35s, no full-repo connected bundle) into temp folder
  const tempRoot = join(dirname(target), `.v4-stage-${process.pid}-${Date.now()}`);
  const tempV3Dir = join(tempRoot, 'studio-v3');
  await mkdir(tempRoot, { recursive: true });

  try {
    await buildStudioV3({ outDir: tempV3Dir });
    await rm(target, { recursive: true, force: true });
    await cp(tempV3Dir, target, { recursive: true });
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }

  // 2. Isolate storage keys, canonical paths, and branding from V3 -> V4
  await rewriteV3ToV4Tree(target);

  // 2b. Patch staged V3 workspace.mjs & photos.mjs for V4 Focused Panel docking (leaves V3 source untouched)
  const workspacePath = join(target, 'workspace.mjs');
  let workspaceCode = await readFile(workspacePath, 'utf8');
  workspaceCode = workspaceCode
    .replace(
      /function open\(key,action\)\{\r?\n(\s*)if\(opened===key\)\{/,
      "function open(key,action){\n$1if(document.body.dataset.v4Focused==='1'){align=true;if(opened===key){document.dispatchEvent(new CustomEvent('studio-v4:reselect',{detail:{key}}));return;}action();return;}\n$1if(opened===key){",
    )
    .replace(
      'if(global&&ins.parentElement!==style)style.append(ins);',
      'if(global&&!ins.dataset.v4Docked&&ins.parentElement!==style)style.append(ins);',
    )
    .replace(
      'if(active&&ins.parentElement!==li)li.append(ins);',
      'if(active&&!ins.dataset.v4Docked&&ins.parentElement!==li)li.append(ins);',
    )
    .replace(
      "b.querySelector('.open-indicator').textContent=active?'접기':'+';",
      "b.querySelector('.open-indicator').textContent=document.body.dataset.v4Focused==='1'?(active?'편집 중':'›'):(active?'접기':'+');",
    )
    .replace(
      'if(parent)pane.scrollTop+=parent.getBoundingClientRect().top-pane.getBoundingClientRect().top-8;',
      'if(parent&&pane.contains(parent))pane.scrollTop+=parent.getBoundingClientRect().top-pane.getBoundingClientRect().top-8;',
    )
    .replace(
      'width(rail.offsetWidth+',
      "width((document.getElementById('v4-focus-pane')||rail).offsetWidth+",
    );
  await writeFile(workspacePath, workspaceCode);

  const photosPath = join(target, 'photos.mjs');
  let photosCode = await readFile(photosPath, 'utf8');
  photosCode = photosCode.replace(
    "const scroller=q('.edit-scroll'),rect=scroller.getBoundingClientRect();",
    "const scroller=list.closest('.v4-focus-scroll,.edit-scroll')||q('.edit-scroll'),rect=scroller.getBoundingClientRect();",
  );
  await writeFile(photosPath, photosCode);

  // 3. Inject Studio V4 editor addon into V3 index.html
  const indexPath = join(target, 'index.html');
  let indexHtml = await readFile(indexPath, 'utf8');
  if (!indexHtml.includes('./v4-studio-addon.css')) {
    indexHtml = indexHtml.replace('</head>', '<link rel="stylesheet" href="./v4-studio-addon.css"></head>');
  }
  if (!indexHtml.includes('./v4-studio-addon.mjs')) {
    indexHtml = indexHtml.replace('</body>', '<script type="module" src="./v4-studio-addon.mjs"></script></body>');
  }
  await writeFile(indexPath, indexHtml);

  // 4. Inject Studio V4 guest spotlight, 3D couple companion, scroll FX, and UX features into preview/index.html
  const previewPath = join(target, 'preview/index.html');
  const previewHtml = await readFile(previewPath, 'utf8');
  const guestInjection = '<link rel="stylesheet" href="../v4-guest.css"><script type="module" src="../v4-guest.mjs"></script>';
  if (!previewHtml.includes('../v4-guest.mjs')) {
    await writeFile(previewPath, previewHtml.replace('</head>', `${guestInjection}</head>`));
  }

  // 5. Copy Studio V4 addon & guest runtime modules
  const v4Files = [
    'v4-schema.mjs',
    'v4-companions.mjs',
    'v4-guest.css',
    'v4-guest.mjs',
    'v4-studio-addon.css',
    'v4-studio-addon.mjs',
  ];
  for (const file of v4Files) {
    await cp(join(v4Source, file), join(target, file));
  }

  return { outDir: target, editorVersion: 4, baseVersion: 3 };
}

export async function stageStudioV4({ stageRoot } = {}) {
  if (!stageRoot) throw new Error('Explicit stageRoot required');
  const root = resolve(stageRoot);
  await mkdir(join(root, 'lab'), { recursive: true });

  await Promise.all([
    cp(join(repoRoot, 'apps/invitation-v6/assets'), join(root, 'v6/assets'), { recursive: true }),
    cp(join(repoRoot, 'apps/invitation-v6/map.html'), join(root, 'v6/map.html')),
    cp(join(repoRoot, 'shared/theme'), join(root, 'shared/theme'), { recursive: true }),
  ]);

  const outDir = join(root, 'lab/studio-v4');
  await buildStudioV4({ outDir });
  return { stageRoot: root, studioDir: outDir };
}
