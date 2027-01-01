// Offline support and app updates (service worker).
//
// The app is stored on the device so it opens without a network. When a new version is
// published the browser downloads it in the background; it takes over only when the
// user presses Update, so the version never changes in the middle of a session.

export const updater = {
  supported: 'serviceWorker' in navigator,
  registration: null,
  updateReady: false,
  error: null,
  listeners: new Set(),
  applying: false,

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  },

  notify() {
    for (const fn of this.listeners) fn();
  },

  get offlineReady() {
    return Boolean(this.supported && navigator.serviceWorker.controller);
  },

  async init() {
    if (!this.supported) return;
    // On the developer's own computer the offline copy would hide fresh edits, so it is
    // switched off there unless the address ends in ?sw=1.
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
    if (local && !window.location.search.includes('sw=1')) {
      for (const reg of await navigator.serviceWorker.getRegistrations()) await reg.unregister();
      for (const key of await caches.keys()) if (key.startsWith('nvt-')) await caches.delete(key);
      this.supported = false;
      this.notify();
      return;
    }
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      this.registration = reg;
      if (reg.waiting && navigator.serviceWorker.controller) this.updateReady = true;
      reg.addEventListener('updatefound', () => this.watch(reg.installing));
      if (reg.installing) this.watch(reg.installing);
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (this.applying) window.location.reload();
        else this.notify();
      });
    } catch (err) {
      this.error = err;
    }
    this.notify();
  },

  watch(worker) {
    if (!worker) return;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) this.updateReady = true;
      this.notify();
    });
  },

  // Ask the server whether a newer version exists. Resolves to 'ready', 'current' or 'offline'.
  async check() {
    if (!this.registration) return 'offline';
    try {
      await this.registration.update();
    } catch {
      return 'offline';
    }
    const reg = this.registration;
    if (reg.installing) {
      await new Promise((resolve) => {
        const w = reg.installing;
        if (!w) return resolve();
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' || w.state === 'redundant' || w.state === 'activated') resolve();
        });
      });
    }
    if (reg.waiting && navigator.serviceWorker.controller) {
      this.updateReady = true;
      this.notify();
      return 'ready';
    }
    return 'current';
  },

  // Switch to the downloaded version and reload.
  apply() {
    const waiting = this.registration && this.registration.waiting;
    if (!waiting) {
      window.location.reload();
      return;
    }
    this.applying = true;
    waiting.postMessage({ type: 'SKIP_WAITING' });
  },
};
