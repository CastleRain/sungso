export function createGuestPhotoLoader() {
  const targets = new WeakMap();
  const previews = new Map();
  const waiting = [];
  let active = 0;

  async function fetchBlobOnce(candidate, delays) {
    for (const delay of delays) {
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      try {
        const response = await fetch(candidate, { credentials: 'omit', cache: 'force-cache', signal: AbortSignal.timeout(25000) });
        if ([502, 503, 504].includes(response.status)) {
          await response.body?.cancel().catch(() => {});
          continue;
        }
        if (!response.ok || !response.headers.get('Content-Type')?.startsWith('image/')) {
          await response.body?.cancel().catch(() => {});
          break;
        }
        return URL.createObjectURL(await response.blob());
      } catch {}
    }
    return null;
  }

  async function getPreview(url) {
    const edgeMatch = /^\/api\/studio\/photo\/([a-f0-9]{64})(\?.*)?$/.exec(url);
    if (edgeMatch) {
      const fromEdge = await fetchBlobOnce(url, [0]);
      if (fromEdge) return fromEdge;
      const fallback = `https://sungso-homehunt-api.onrender.com/api/invitation/studio/photo/${edgeMatch[1]}${edgeMatch[2] || ''}`;
      const fromApi = await fetchBlobOnce(fallback, [0, 2000, 5000]);
      if (fromApi) return fromApi;
      throw new Error('PHOTO_UNAVAILABLE');
    }
    const direct = await fetchBlobOnce(url, [0, 1800, 4500]);
    if (direct) return direct;
    throw new Error('PHOTO_UNAVAILABLE');
  }

  function drain() {
    while (active < 2 && waiting.length) {
      const task = waiting.shift();
      if (!task.hasTarget()) { task.reject(); continue; }
      active++;
      getPreview(task.url).then(task.resolve, task.reject).finally(() => {
        active--;
        setTimeout(drain, 90);
      });
    }
  }

  function load(image, priority = false) {
    observer?.unobserve(image);
    const target = targets.get(image);
    if (!target || target.started || !image.isConnected) return;
    target.started = true;
    image.decoding = 'async';
    let task = previews.get(target.url);
    if (!task) {
      const subscribers = new Map();
      const promise = new Promise((resolve, reject) => {
        const job = { url: target.url, resolve, reject, hasTarget: () =>
          [...subscribers].some(([node, request]) => node.isConnected && targets.get(node) === request) };
        if (priority) waiting.unshift(job);
        else waiting.push(job);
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
  }, { rootMargin: '1200px 0px' }) : null;

  return (image, url, immediate = false) => {
    if (!url) {
      observer?.unobserve(image);
      targets.delete(image);
      return;
    }
    if (url.startsWith('data:') || url.startsWith('blob:')) {
      observer?.unobserve(image);
      targets.delete(image);
      image.decoding = 'async';
      if (image.getAttribute('src') !== url) image.src = url;
      return;
    }
    const previous = targets.get(image);
    if (previous?.url !== url) targets.set(image, { url });
    if (immediate || !observer) queueMicrotask(() => load(image, true));
    else observer.observe(image);
  };
}
