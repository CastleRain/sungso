import { createStudioApi, createStudioStore } from '../../invitation/server/studio.mjs';
import {createRsvpApi,createRsvpStore} from '../../invitation/server/rsvp.mjs';
import { createAccountApi, createAccountStore } from '../../invitation/server/accounts.mjs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import sharp from 'sharp';
import { createConfiguredHomehuntApi } from '../server/create-api.mjs';
import { createFirestoreMaintenance } from '../server/firestore-maintenance.mjs';
import { readRenderConfiguration } from './config.mjs';
import { createRenderServer } from './node-server.mjs';
import { createGuestbookApi, createGuestbookStore } from '../../invitation/server/guestbook.mjs';
import { createAlbumApi, createAlbumStore } from '../../invitation/server/album.mjs';
import { createSiteMemberGate } from '../server/site-members.cjs';
import { createJourneyStore } from '../../journey/store.mjs';
import { createJourneyApi } from '../../journey/api.mjs';

async function start() {
  const config = readRenderConfiguration();
  const catalog = JSON.parse(await readFile(path.join(__dirname, 'catalog.json'), 'utf8'));
  if (!Array.isArray(catalog?.apartments) || !catalog.apartments.length) throw new Error('INVALID_CATALOG');
  const app = initializeApp({ credential: cert(config.serviceAccount), projectId: config.projectId });
  const db = getFirestore(app);
  const api = createConfiguredHomehuntApi({ db, auth: getAuth(app), env: config.providers,
    loadCatalog: async () => catalog, runtime: 'render', keySource: 'server-environment' });
  const guestbook = createGuestbookApi({ store: createGuestbookStore({ db }) });
  const album = createAlbumApi({store:createAlbumStore({db}),authenticate:createSiteMemberGate({db,auth:getAuth(app)})});
  const rsvpStore=createRsvpStore({db});
  const rsvp=createRsvpApi({store:rsvpStore,authenticate:createSiteMemberGate({db,auth:getAuth(app)})});
  const accounts = createAccountApi({store:createAccountStore({db}),authenticate:createSiteMemberGate({db,auth:getAuth(app)})});
  // Daily records and paged motion geometry share the same private member gate.
  const journey = createJourneyApi({ store: createJourneyStore({ db }), authenticate: createSiteMemberGate({ db, auth: getAuth(app) }) });
  const studio = createStudioApi({
    store: createStudioStore({ db }),
    authenticate: createSiteMemberGate({ db, auth: getAuth(app) }),
    resizePhoto: bytes => sharp(bytes, { limitInputPixels: 12_000_000 }).autoOrient()
      .resize(720, 720, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 74 }).toBuffer(),
  });
  const server = createRenderServer({ api, guestbook, album, rsvp, accounts, journey, studio });
  const maintenance = createFirestoreMaintenance({ db });
  const clean = () => { void maintenance.runIfDue().catch(() => {}); void rsvpStore.purgeExpired().catch(() => {}); };
  const interval = setInterval(clean, 6 * 60 * 60 * 1000);
  interval.unref();
  server.listen(config.port, '0.0.0.0', () => { console.info('HomeHunt API ready'); clean(); });
  server.on('error', () => { console.error('HomeHunt API could not start'); process.exitCode = 1; });
  const shutdown = () => {
    clearInterval(interval);
    server.close(() => process.exit(0));
    const timer = setTimeout(() => { server.closeAllConnections(); process.exit(0); }, 25000);
    timer.unref();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}
start().catch(() => {
  console.error('HomeHunt API startup failed. Check server secret settings.');
  process.exitCode = 1;
});
