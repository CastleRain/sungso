import { $, $$, openDialog, updateDialogRoute, addSwipe } from './ui.mjs';
import { photoIndex } from './core.mjs';
import { createGuestPhotoLoader } from './guest-photo-loader.mjs';

export function fitPhotoRect(bounds, width, height) {
  const scale = Math.min(bounds.width / width, bounds.height / height);
  const w = width * scale, h = height * scale;
  return { left: bounds.left + (bounds.width - w) / 2, top: bounds.top + (bounds.height - h) / 2, width: w, height: h };
}

export function setupGallery({ photos: initialPhotos, motion, guest = false }) {
  let photos = initialPhotos, index = 0, sourceButton, flight, albumDirty = true;
  const dialog = $('#photo-dialog'), full = $('#photo-full'), album = $('#album-dialog');
  const loadGuestPhoto = guest ? createGuestPhotoLoader() : null;
  if (guest) $('#photo-save')?.remove();
  function setImage(image, photo, { feature = false, immediate = false } = {}) {
    if (loadGuestPhoto && photo?.display) return loadGuestPhoto(image, photo.display, immediate);
    loadGuestPhoto?.(image);
    const src = photo && (feature && !guest ? photo.src : photo.thumb || photo.fullDisplay || photo.src);
    if (!src) image.removeAttribute('src');
    else if (image.getAttribute('src') !== src) image.src = src;
  }
  function photoButton(photo, i) {
    const button = document.createElement('button'); button.className = 'gallery-photo';
    button.type = 'button';
    button.dataset.photoIndex = i;
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', `${i + 1}번째 사진 크게 보기`);
    const image = document.createElement('img'); image.alt = photo.alt; image.width = photo.width; image.height = photo.height; image.loading = 'lazy'; image.decoding = 'async';
    if (loadGuestPhoto) {
      image.style.visibility = 'hidden';
      image.addEventListener('load', () => { image.style.visibility = ''; });
      image.setAttribute('aria-hidden', 'true');
    }
    image.addEventListener('error', () => {
      button.classList.add('image-unavailable'); image.alt = '사진을 불러오지 못했어요.';
      if (loadGuestPhoto) button.setAttribute('aria-label', `${i + 1}번째 사진 다시 보기`);
    });
    setImage(image, photo);
    const arrow = document.createElement('span'); arrow.setAttribute('aria-hidden', 'true'); arrow.textContent = '';
    button.append(image, arrow); return button;
  }
  function ensureAlbumGrid() {
    if (!albumDirty) return;
    albumDirty = false;
    $('#album-full-grid').replaceChildren(...photos.map(photoButton));
    document.dispatchEvent(new Event('lab:layout-changed'));
  }
  function render(next = photos) {
    cancelFlight();
    const previousId = photos[index]?.id; photos = next;
    index = Math.max(0, photos.findIndex(photo => photo.id === previousId));
    $('#gallery-grid').replaceChildren(...photos.slice(0, 6).map(photoButton));
    albumDirty = true;
    if (album.open) ensureAlbumGrid();
    else $('#album-full-grid').replaceChildren();
    $('#album-count').textContent = photos.length;
    $('#album-open').disabled = !photos.length;
    if (!photos.length) {
      const empty = document.createElement('p'); empty.className = 'gallery-empty'; empty.textContent = '사진을 준비하고 있어요.'; $('#gallery-grid').append(empty);
      if (dialog.open) dialog.close(); if (album.open) album.close();
    } else if (dialog.open) display();
    document.dispatchEvent(new Event('lab:layout-changed'));
  }
  function display() {
    const photo = photos[index]; if (!photo) return;
    full.hidden = false; $('#photo-error').hidden = true;
    full.alt = photo.alt || '두 사람의 사진';
    // Reuse the guest thumbnail or its cached display blob, even in the viewer.
    if (guest && photo.display) {
      loadGuestPhoto(full);
      full.removeAttribute('src');
    }
    setImage(full, photo, { feature: true, immediate: true });
    $('#photo-counter').textContent = `${index + 1} / ${photos.length}`;
    if (!guest) setDownload(photo);
    $('#photo-prev').disabled = photos.length < 2; $('#photo-next').disabled = photos.length < 2;
    updateDialogRoute(dialog, `#photo/${index + 1}`);
  }
  function setDownload(photo) {
    const save = $('#photo-save'); save.href = photo.src;
    const extension = photo.src.startsWith('data:image/') ? (photo.src.startsWith('data:image/png') ? 'png' : photo.src.startsWith('data:image/webp') ? 'webp' : 'jpg') : (photo.src.match(/\.(jpe?g|png|webp)(?:[?#]|$)/i)?.[1] || 'jpg');
    save.download = `sungso-${photo.id}.${extension}`;
  }
  function cancelFlight() { if (flight) { flight.animation?.cancel(); flight.element.remove(); flight = null; } full.style.visibility = ''; }
  function fly(from, to, src, { closing = false } = {}) {
    cancelFlight();
    if (!src || !motion() || !from?.width || !to?.width || from.bottom < 0 || from.top > innerHeight) return;
    const clone = document.createElement('img'); clone.src = src; clone.alt = ''; clone.setAttribute('aria-hidden', 'true');
    clone.style.cssText = `position:fixed;left:${to.left}px;top:${to.top}px;width:${to.width}px;height:${to.height}px;object-fit:cover;transform-origin:top left;z-index:180;pointer-events:none;`;
    (closing ? document.body : dialog).append(clone);
    const transform = `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width},${from.height / to.height})`;
    const animation = clone.animate([{ transform, opacity: 1 }, { transform: 'none', opacity: 1 }], { duration: 440, easing: 'cubic-bezier(.2,.7,.25,1)', fill: 'both' });
    flight = { element: clone, animation };
    if (!closing) full.style.visibility = 'hidden';
    animation.finished.catch(() => {}).finally(() => { clone.remove(); if (flight?.element === clone) { flight = null; full.style.visibility = ''; } });
  }
  function openPhoto(next, trigger) {
    if (!photos.length) return;
    index = photoIndex(next, photos.length); sourceButton = trigger || $(`[data-photo-index="${index}"]`, $('#gallery-grid'));
    const from = sourceButton?.getBoundingClientRect();
    display(); openDialog(dialog, sourceButton, `#photo/${index + 1}`);
    const photo = photos[index], target = fitPhotoRect($('.photo-stage').getBoundingClientRect(), photo.width, photo.height);
    if (from) fly(from, target, guest ? sourceButton.querySelector('img')?.currentSrc : photo.src);
  }
  function move(delta) {
    if (!photos.length) return;
    cancelFlight(); index = photoIndex(index + delta, photos.length); display();
    if (motion()) full.animate([{ opacity: .3, transform: `translateX(${delta * 18}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'ease-out' });
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-photo-index]');
    if (button) openPhoto(Number(button.dataset.photoIndex), button);
  });
  $('#album-open').addEventListener('click', event => { ensureAlbumGrid(); openDialog(album, event.currentTarget, '#album'); });
  $('#photo-prev').addEventListener('click', () => move(-1)); $('#photo-next').addEventListener('click', () => move(1));
  $('#photo-retry').addEventListener('click', () => {
    loadGuestPhoto?.(full);
    full.removeAttribute('src');
    display();
  });
  full.addEventListener('error', () => { cancelFlight(); full.hidden = true; $('#photo-error').hidden = false; });
  dialog.addEventListener('keydown', event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); move(event.key === 'ArrowRight' ? 1 : -1); } });
  addSwipe($('.photo-stage'), move);
  dialog.addEventListener('close', () => {
    cancelFlight();
    const photo = photos[index]; if (!photo) return;
    const targetButton = album.open ? $(`[data-photo-index="${index}"]`, album) : $(`[data-photo-index="${index}"]`, $('#gallery-grid'));
    const to = targetButton?.getBoundingClientRect();
    if (!to || to.top < 0 || to.bottom > innerHeight) return;
    const stage = guest
      ? { left: Math.max(0, (innerWidth - 950) / 2), top: 56, width: Math.min(innerWidth, 950), height: innerHeight - 118 }
      : { left: 20, top: 20, width: innerWidth - 40, height: innerHeight - 130 };
    fly(fitPhotoRect(stage, photo.width, photo.height), to, guest ? full.currentSrc : photo.src, { closing: true });
  });
  render();
  return { openPhoto, render, setImage, openAlbum: () => { ensureAlbumGrid(); openDialog(album, $('#album-open'), '#album'); }, get photos() { return photos; } };
}
