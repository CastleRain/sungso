import { $, $$, openDialog, copyText, toast, readPreference, savePreference } from './ui.mjs';

export async function setupAccounts(adapter, options) {
  const accounts = adapter.accounts();
  const initial = { accounts: () => accounts };
  const [card, folded] = await Promise.all([setupCardAccounts(initial), setupFoldedAccounts(initial, options)]);
  return {
    replaceGroups(groups, preview) {
      card.replaceGroups(groups, preview);
      folded.replaceGroups(groups, preview);
    },
  };
}

async function setupCardAccounts(adapter) {
  let groups = await adapter.accounts(); const panel = $('#account-panel');
  let previewOnly = false;
  let side = readPreference('sungso_invitation_experience_account_side', 'groom');
  function render(next) {
    side = groups.some(group => group.id === next) ? next : groups[0]?.id;
    const accounts = groups.find(group => group.id === side)?.accounts || [];
    panel.replaceChildren();
    for (const account of accounts) {
      const row = document.createElement('div'); row.className = 'account-row';
      const owner = document.createElement('p'); owner.className = 'account-owner';
      const role = document.createElement('small'); role.textContent = account.relation;
      const holder = document.createElement('span'); holder.textContent = account.holder; owner.append(role, holder);
      const number = document.createElement('p'); number.className = 'account-number';
      const bank = document.createElement('span'); bank.className = 'account-bank'; bank.textContent = account.bank;
      number.append(bank, document.createTextNode(account.number));
      const button = document.createElement('button'); button.className = 'account-copy'; button.textContent = '계좌번호 복사';
      button.setAttribute('aria-label', `${account.relation} ${account.holder} 계좌번호 복사`);
      button.addEventListener('click', async () => {
        if (previewOnly) return;
        button.disabled = true;
        try {
          const ok = await copyText(account.number.replace(/\D/g, ''), `${account.holder}님의 계좌번호를 복사했어요.`);
          if (ok && button.isConnected) { button.textContent = '복사했어요'; button.classList.add('is-copied'); setTimeout(() => { if (button.isConnected) { button.textContent = '계좌번호 복사'; button.classList.remove('is-copied'); } }, 2200); }
        } finally { button.disabled = false; }
      });
      if (previewOnly) { button.disabled = true; button.textContent = '계좌 미리보기'; button.setAttribute('aria-label', `${account.relation} 계좌 미리보기`); }
      row.append(owner, number, button);
      if(account.payUrl){const pay=new URL(account.payUrl);if(pay.protocol==='https:'&&pay.hostname==='qr.kakaopay.com'){const link=document.createElement('a');link.href=pay.href;link.textContent='카카오페이로 마음 전하기 ↗';link.target='_blank';link.rel='noopener';row.append(link);}}
      panel.append(row);
    }
    $$('[data-account-side]').forEach(button => {
      const selected = button.dataset.accountSide === side;
      button.setAttribute('aria-selected', String(selected)); button.tabIndex = selected ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', `tab-${side}`);
    if (previewOnly && !accounts.length) { const empty = document.createElement('p'); empty.className = 'section-subtitle'; empty.textContent = '공개할 계좌를 등록하면 이곳에 보여요.'; panel.append(empty); }
    $('#accounts').hidden = !previewOnly && !groups.some(group => group.accounts.length);
    savePreference('sungso_invitation_experience_account_side', side);
    document.dispatchEvent(new Event('lab:layout-changed'));
  }
  $$('[data-account-side]').forEach(button => {
    button.addEventListener('click', () => render(button.dataset.accountSide));
    button.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const target = event.key === 'Home' ? 'groom' : event.key === 'End' ? 'bride' : side === 'groom' ? 'bride' : 'groom';
      render(target); $(`[data-account-side="${target}"]`).focus();
    });
  });
  render(side);
  return { render, replaceGroups(next, options = {}) { groups = next; previewOnly = Boolean(options.previewOnly); render(side); } };
}

async function setupFoldedAccounts(adapter, { published = false } = {}) {
  const section = $('#accounts');
  const disclosures = $$('#account-disclosures details');
  let groups = await adapter.accounts(), previewOnly = false, lastPreviewSide;
  const onLayout = () => document.dispatchEvent(new Event('lab:layout-changed'));
  for (const disclosure of disclosures) disclosure.addEventListener('toggle', onLayout);

  function accountRow(account) {
    const row = document.createElement('div'); row.className = 'account-row';
    const owner = document.createElement('p'); owner.className = 'account-owner';
    const role = document.createElement('span');
    role.textContent = ['아버지','어머니'].includes(account.relation)
      ? `${account.side === 'bride' ? '신부' : '신랑'} ${account.relation}` : account.relation;
    owner.append(role);
    const number = document.createElement('div'); number.className = 'account-number';
    const digits = document.createElement('p'); digits.className = 'account-digits'; digits.textContent = account.number;
    const bank = document.createElement('p'); bank.className = 'account-bank';
    bank.textContent = `${account.bank} · ${account.holder}`;
    number.append(digits, bank);
    const button = document.createElement('button'); button.type = 'button'; button.className = 'account-copy';
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 20 20');
    icon.setAttribute('aria-hidden', 'true');
    const papers = document.createElementNS(icon.namespaceURI, 'path');
    papers.setAttribute('class', 'copy-papers');
    papers.setAttribute('d', 'M7 5V4a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-1 M5 7h7a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z');
    const check = document.createElementNS(icon.namespaceURI, 'path');
    check.setAttribute('class', 'copy-check');
    check.setAttribute('d', 'm5 10 3.5 3.5L15 7');
    icon.append(papers, check);
    const copyLabel = document.createElement('span'); copyLabel.textContent = '복사';
    const face = document.createElement('span'); face.className = 'account-copy-face';
    face.append(icon, copyLabel); button.append(face);
    const copyName = `${account.relation} ${account.holder} ${published ? '' : '예시 '}계좌번호 복사`;
    button.setAttribute('aria-label', copyName);
    const confirmation = document.createElement('p'); confirmation.className = 'account-copy-feedback';
    confirmation.textContent = '은행 앱의 계좌번호 입력란에 붙여넣어 주세요.';
    confirmation.hidden = true;
    let confirmationTimer;
    button.addEventListener('click', async () => {
      if (previewOnly) return;
      button.disabled = true;
      try {
        const ok = await copyText(account.number.replace(/\D/g, ''), `${account.holder}님의 ${published ? '계좌번호' : '예시 번호'}를 복사했어요.`);
        if (!ok || !button.isConnected || row.hidden) return;
        clearTimeout(confirmationTimer);
        copyLabel.textContent = '복사 완료';
        button.classList.add('is-copied');
        confirmation.hidden = false;
        confirmationTimer = setTimeout(() => {
          copyLabel.textContent = '복사';
          button.classList.remove('is-copied');
          confirmation.hidden = true;
        }, 3400);
      } finally { button.disabled = false; }
    });
    if (previewOnly) {
      button.disabled = true; copyLabel.textContent = '미리보기';
      button.setAttribute('aria-label', `${account.relation} 계좌 미리보기`);
    }
    const transfer = document.createElement('div'); transfer.className = 'account-transfer'; transfer.append(number, button);
    row.append(owner, transfer, confirmation);
    return row;
  }
  function render() {
    let visible = false;
    for (const disclosure of disclosures) {
      const accounts = groups.find(group => group.id === disclosure.dataset.accountDisclosure)?.accounts || [];
      const panel = disclosure.querySelector('.account-disclosure-list');
      panel.replaceChildren(...accounts.map(account => accountRow({ ...account, side:disclosure.dataset.accountDisclosure })));
      disclosure.hidden = !previewOnly && !accounts.length;
      if (disclosure.hidden) disclosure.open = false;
      else visible = true;
      if (previewOnly && !accounts.length) {
        const empty = document.createElement('p'); empty.className = 'account-disclosure-empty';
        empty.textContent = '공개할 계좌를 등록하면 이곳에 보여요.'; panel.append(empty);
      }
    }
    section.hidden = !visible;
    onLayout();
  }
  render();
  return {
    replaceGroups(next, options = {}) {
      groups = next;
      previewOnly = Boolean(options.previewOnly);
      if (previewOnly && options.openSide !== lastPreviewSide) {
        const target = disclosures.find(item => item.dataset.accountDisclosure === options.openSide);
        if (target) target.open = true;
        lastPreviewSide = options.openSide;
      }
      render();
    },
  };
}

// Keep required attributes for assistive technology, but show the first missing
// field on the letter itself. Only replace native validation once JS is ready.
function setupLetterValidation(form) {
  const fields = [
    { input: $('#guest-name', form), prompt: '이름을 적어 주세요.' },
    { input: $('#guest-message', form), prompt: '축하 한마디를 적어 주세요.' },
  ];
  function clear(field) {
    field.input.removeAttribute('aria-invalid');
    field.hint.textContent = '';
  }
  for (const field of fields) {
    const { input } = field;
    const hint = document.createElement('small');
    hint.id = input.id + '-hint';
    hint.className = 'letter-hint';
    hint.setAttribute('aria-live', 'polite');
    input.closest('label').after(hint);
    input.setAttribute('aria-describedby', hint.id);
    field.hint = hint;
    input.addEventListener('input', () => {
      if (input.value.trim() && hint.textContent) clear(field);
    });
  }
  form.addEventListener('reset', () => fields.forEach(clear));
  form.noValidate = true;
  return () => {
    const missing = fields.find(({ input }) => !input.value.trim());
    for (const field of fields) if (field !== missing) clear(field);
    if (!missing) return true;
    $('#guest-form-status').textContent = '';
    missing.hint.textContent = missing.prompt;
    missing.input.setAttribute('aria-invalid', 'true');
    missing.input.focus();
    return false;
  };
}

export async function setupGuestbook(adapter) {
  let entries = [], deleting;
  const form = $('#guestbook-form'), submit = $('button[type=submit]', form);
  const composer = $('#guestbook-composer'), list = $('#guestbook-list');
  const inline = !composer.matches('dialog'), more = $('#guestbook-all-open');
  let visibleCount = inline ? 3 : 2, loadRevision = 0, loaded = false;
  function messageNode(entry) {
    const item = document.createElement('li'); item.dataset.messageId=entry.id;if(entry.paper)item.dataset.paper=entry.paper;if(entry.stamp){const stamp=document.createElement('span');stamp.className='message-stamp';stamp.textContent=({coffee:'☕',flowers:'💐',ring:'💍',cheers:'🥂',heart:'♡'})[entry.stamp]||'';stamp.setAttribute('aria-hidden','true');item.append(stamp);}
    const header = document.createElement('div'); header.className = 'guest-head';
    const name = document.createElement('strong'); name.textContent = entry.name;
    const date = document.createElement('time'); date.dateTime = entry.createdAt;
    date.textContent = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(entry.createdAt));
    header.append(name, date);
    const message = document.createElement('p'); message.className = 'guest-message'; message.textContent = entry.message;
    item.append(header, message);
    if (entry.owned) {
      const remove = document.createElement('button'); remove.className = 'guest-delete'; remove.textContent = '내 메시지 삭제';
      remove.addEventListener('click', () => { deleting = entry.id; $('#delete-status').textContent = ''; openDialog('delete-dialog', remove); }); item.append(remove);
    }
    return item;
  }
  function render(justSentId, append = false) {
    const latest = entries.slice(append ? list.children.length : 0, visibleCount).map(messageNode);
    const delivered = justSentId && latest.find(item => item.dataset.messageId === justSentId);
    if (delivered) delivered.dataset.justSent = '';
    if (append) list.append(...latest); else list.replaceChildren(...latest);
    if (!inline) $('#guestbook-all-list').replaceChildren(...entries.map(messageNode));
    more.hidden = entries.length <= visibleCount;
    if (inline && !more.hidden) more.textContent = `더 보기 (${entries.length - visibleCount})`;
    $('#guestbook-status').textContent = entries.length ? (inline ? '' : '따뜻한 마음을 남겨 주셔서 고마워요.') : '첫 번째 축하의 마음을 남겨 주세요.';
    $('#demo-storage-note').textContent = adapter.persistent ? '체험 방명록 · 이 시안과 이 기기에만 저장됩니다.' : '체험 방명록 · 저장 공간을 사용할 수 없어 현재 탭에서만 유지됩니다.';
    document.dispatchEvent(new Event('lab:layout-changed'));
    queueMicrotask(() => document.dispatchEvent(new Event('experience:messages-rendered')));
    return delivered;
  }
  async function refresh(justSentId) {
    const revision = ++loadRevision;
    try {
      const next = await adapter.messages();
      if (revision !== loadRevision) return;
      entries = next; loaded = true;
      return render(justSentId);
    } catch { if (revision === loadRevision) $('#guestbook-status').textContent = '메시지를 불러오지 못했어요. 다시 시도해 주세요.'; }
  }
  $('#guestbook-write')?.addEventListener('click', event => openDialog('guestbook-composer', event.currentTarget));
  more.addEventListener('click', event => {
    if (!inline) return openDialog('guestbook-all', event.currentTarget);
    const firstAdded = list.children.length;
    visibleCount += 5;
    render(undefined, true);
    const item = list.children[firstAdded];
    if (item) { item.tabIndex = -1; item.focus(); }
  });
  $('#guestbook-refresh').addEventListener('click', () => { void refresh(); });
  const validateLetter = inline ? setupLetterValidation(form) : null;
  $('#guest-message').addEventListener('input', event => { $('#message-count').textContent = [...event.target.value].length; });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled || (validateLetter && !validateLetter())) return;
    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    $('#guest-form-status').textContent = '체험 메시지를 저장하고 있어요.';
    try {
      const entry = await adapter.write({ name: $('#guest-name').value, message: $('#guest-message').value, consent: true, website: $('#guest-website').value, ...(!form.querySelector('.message-decoration')?.hidden ? {stamp:form.elements.stamp?.value,paper:form.elements.paper?.value}:{}) });
      form.reset(); $('#message-count').textContent = '0'; $('#guest-form-status').textContent = '';
      if (inline && entry?.id) {
        ++loadRevision;
        entries = [entry, ...entries.filter(item => item.id !== entry.id)];
        render(entry.id);
        $('#guest-form-status').textContent = '편지를 남겼어요. 아래에서 확인할 수 있어요.';
        if (!loaded) void refresh();
        return;
      }
      const showDelivered = composer.open;
      if (showDelivered) composer.close();
      toast(adapter.live ? '축하 편지를 남겼어요.' : '이 시안에 체험 메시지를 남겼어요.');
      const delivered = await refresh(showDelivered ? entry?.id : undefined);
      if (delivered && document.activeElement === $('#guestbook-write')) {
        delivered.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
    } catch (error) { $('#guest-form-status').textContent = error.message || '저장하지 못했어요. 내용을 유지한 채 다시 시도해 주세요.'; }
    finally { submit.disabled = false; form.removeAttribute('aria-busy'); }
  });
  $('#confirm-delete').addEventListener('click', async event => {
    const button = event.currentTarget; if (button.disabled || !deleting) return; button.disabled = true;
    try { await adapter.remove(deleting); deleting = undefined; $('#delete-dialog').close(); await refresh(); toast('체험 메시지를 삭제했어요.'); }
    catch (error) { $('#delete-status').textContent = error.message; }
    finally { button.disabled = false; }
  });
  await refresh();
  return { refresh };
}
