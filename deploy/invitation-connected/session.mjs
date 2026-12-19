import { subscribeAuth, signInMember, completeMemberRedirect, signOutMember, registerPrivateCleanup, requireMember } from './studio-auth.mjs';
import { getApps } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';
let ready = false, running, epoch = 0;
export const registerStudioCleanup = registerPrivateCleanup;
const status = document.querySelector('#login-status');
const loginButton = document.querySelector('#login-google');
const retryButton = document.querySelector('#login-retry');
let startingRedirect = false;
export async function refreshSession() {
  if (running) return running;
  const current = epoch;
  running = (async () => {
    await requireMember();
    const user = getAuth(getApps().find(a => a.name === 'homehunt-private-cloud')).currentUser;
    if (!user) throw Error('승인된 Google 계정으로 로그인해 주세요.');
    const token = await user.getIdToken();
    if (current !== epoch) throw Error('로그인 계정이 바뀌었어요.');
    const response = await fetch('/api/studio/session', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }), signal: AbortSignal.timeout(20000) });
    if (current !== epoch) {
      await fetch('/api/studio/session', { method: 'DELETE', credentials: 'same-origin' });
      throw Error('로그인 계정이 바뀌었어요.');
    }
    if (!response.ok) {
      throw Error(response.status === 403 ? '이 계정의 스튜디오 이용 권한을 확인하지 못했어요.'
        : 'Google 계정을 확인했어요. 스튜디오 서버 연결을 다시 시도해 주세요.');
    }
    ready = true; return true;
  })().finally(() => { running = null; });
  return running;
}
export async function studioRequest(suffix, options = {}) {
  if (!ready) await refreshSession();
  const currentEpoch = epoch;
  const response = await fetch('/api/studio/' + suffix, { ...options, credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(60000) });
  const data = await response.json();
  if (currentEpoch !== epoch) throw Error('로그인 계정이 바뀌었어요.');
  if (!response.ok || !data.ok) { if (response.status === 401) ready = false; const error = Error(data.error || '서버에 연결하지 못했어요. 다시 시도해 주세요.'); error.code=data.code; error.status=response.status; throw error; }
  return data;
}
export async function logout() {
  const response = await fetch('/api/studio/session', { method: 'DELETE', credentials: 'same-origin' });
  if (!response.ok) throw Error('로그아웃을 완료하지 못했어요. 연결을 확인하고 다시 시도해 주세요.');
  await signOutMember();
}
loginButton?.addEventListener('click', async () => {
  startingRedirect = true;
  loginButton.disabled = true;
  status.textContent = '이 탭에서 Google 계정 선택 화면으로 이동하고 있어요.';
  try {
    await signInMember({ redirect: true });
  } catch (error) {
    status.textContent = error.code === 'auth/unauthorized-domain'
      ? '이 주소가 Google 로그인 승인 목록에 등록되어 있는지 확인해 주세요.'
      : 'Google 계정 선택 화면을 열지 못했어요. 다시 시도해 주세요.';
  } finally {
    startingRedirect = false;
    loginButton.disabled = false;
  }
});
if (loginButton) {
  void completeMemberRedirect().catch(() => {
    if (!startingRedirect && !ready) status.textContent = 'Google 로그인을 마치지 못했어요. 계정을 다시 선택해 주세요.';
  });
}
document.querySelector('#login-switch')?.addEventListener('click', () => { void logout().catch(e => { if(status)status.textContent=e.message; }); });
registerPrivateCleanup(() => { epoch++; ready = false; void fetch('/api/studio/session', { method: 'DELETE', credentials: 'same-origin', keepalive: true }); document.querySelector('.workspace')?.replaceChildren(); document.querySelector('.workbench')?.replaceChildren(); });
async function enterStudio() {
  if (retryButton) retryButton.hidden = true;
  if (status) status.textContent = 'Google 계정을 확인했어요. 스튜디오에 연결하고 있어요.';
  try {
    await refreshSession();
    if (status) {
      const next = new URL(new URLSearchParams(location.search).get('next') || '/lab/studio/', location.origin);
      location.replace(next.origin === location.origin && next.pathname.startsWith('/lab/') ? next.href : '/lab/studio/');
    }
  } catch (error) {
    if (status) status.textContent = error.name === 'TimeoutError'
      ? 'Google 계정을 확인했어요. 스튜디오 서버 응답이 늦어지고 있어요.'
      : error.message;
    if (retryButton) retryButton.hidden = false;
  }
}
retryButton?.addEventListener('click', () => void enterStudio());
subscribeAuth(async state => {
  if (loginButton) loginButton.disabled = startingRedirect || state.status === 'loading';
  if (state.status !== 'member') {
    ready = false;
    if (retryButton) retryButton.hidden = true;
    if (status && !startingRedirect) status.textContent = state.error || (state.status === 'loading'
      ? '로그인을 확인하고 있어요.' : '승인된 두 사람의 Google 계정으로 로그인해 주세요.');
    return;
  }
  await enterStudio();
});
setInterval(() => { if (ready && !document.hidden) void refreshSession().catch(() => { ready = false; }); }, 30 * 60 * 1000);
window.addEventListener('focus', () => { if (ready) void refreshSession().catch(() => { ready = false; }); });
