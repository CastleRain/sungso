export function createGuestPhotoLoader() {
  const targets = new WeakMap();
  const previews = new Map();
  const waiting = [];
  let active = 0;

  async function getPreview(url) {
    for (const delay of [0, 450, 1100]) {
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      const response = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(20000) });
      if ([429, 503].includes(response.status)) {
        await response.body?.cancel();
        continue;
      }
      if (!response.ok || !response.headers.get('Content-Type')?.startsWith('image/')) break;
      return URL.createObjectURL(await response.blob());
    }
    throw new Error('PHOTO_UNAVAILABLE');
  }

  function drain() {
    while (active < 2 && waiting.length) {
      const task = waiting.shift();
      if (!task.hasTarget()) { task.reject(); continue; }
      active++;
      getPreview(task.url).then(task.resolve, task.reject).finally(() => { active--; drain(); });
    }
  }

  function load(image) {
    observer?.unobserve(image);
    const target = targets.get(image);
    if (!target || target.started || !image.isConnected) return;
    target.started = true;
    let task = previews.get(target.url);
    if (!task) {
      const subscribers = new Map();
      const promise = new Promise((resolve, reject) => {
        waiting.push({ url: target.url, resolve, reject, hasTarget: () =>
          [...subscribers].some(([node, request]) => node.isConnected && targets.get(node) === request) });
      });
      task = { promise, subscribers };
      previews.set(target.url, task);
      promise.catch(() => previews.delete(target.url)).finally(() => subscribers.clear());
    }
    task.subscribers.set(image, target);
    task.promise.then(src => {
      if (targets.get(image) === target) image.src = src;
    }, () => {
      if (targets.get(image) === target && image.isConnected) image.dispatchEvent(new Event('error'));
    });
    drain();
  }

  const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.target.isConnected) observer.unobserve(entry.target);
      else if (entry.isIntersecting) load(entry.target);
    }
  }, { rootMargin: '180px' }) : null;

  return (image, url, immediate = false) => {
    if (!url) {
      observer?.unobserve(image);
      targets.delete(image);
      return;
    }
    const previous = targets.get(image);
    if (previous?.url !== url) targets.set(image, { url });
    if (immediate || !observer) queueMicrotask(() => load(image));
    else observer.observe(image);
  };
}
