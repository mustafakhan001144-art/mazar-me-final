/**
 * Lazy asset loader for Mazar M&E (Apps Script HTML Service).
 * Defers non-critical panels, charts, maps and large sections until visible or requested.
 * Include this script early, then mark heavy containers with data-lazy and call mzLazyInit().
 */
(function (global) {
  'use strict';

  const loaded = new WeakSet();
  const pending = new Map();

  function loadScript(src) {
    if (pending.has(src)) return pending.get(src);
    const p = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Failed to load ' + src));
      document.head.appendChild(s);
    });
    pending.set(src, p);
    return p;
  }

  function loadStyle(href) {
    if (document.querySelector(`link[href="${href}"]`)) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      l.onload = () => resolve();
      l.onerror = () => reject(new Error('Failed to load ' + href));
      document.head.appendChild(l);
    });
  }

  function whenVisible(el, cb) {
    if (!('IntersectionObserver' in window)) {
      cb();
      return;
    }
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && !loaded.has(el)) {
          loaded.add(el);
          obs.unobserve(el);
          cb();
        }
      });
    }, { rootMargin: '200px 0px', threshold: 0.01 });
    obs.observe(el);
  }

  function initLazy(root = document) {
    const nodes = root.querySelectorAll('[data-lazy]:not([data-lazy-done])');
    nodes.forEach((el) => {
      el.setAttribute('data-lazy-done', '1');
      const kind = el.getAttribute('data-lazy') || 'panel';
      const src = el.getAttribute('data-src');
      const onShow = () => {
        el.classList.add('lazy-loaded');
        if (src) {
          if (kind === 'script') loadScript(src).catch(console.error);
          else if (kind === 'style') loadStyle(src).catch(console.error);
        }
        el.dispatchEvent(new CustomEvent('mz:lazy-ready', { bubbles: true, detail: { kind } }));
      };
      whenVisible(el, onShow);
    });
  }

  // Manual trigger for buttons/tabs
  function loadNow(selector) {
    const el = typeof selector === 'string' ? document.querySelector(selector) : selector;
    if (!el || loaded.has(el)) return;
    loaded.add(el);
    el.classList.add('lazy-loaded');
    el.dispatchEvent(new CustomEvent('mz:lazy-ready', { bubbles: true }));
  }

  global.mzLazy = {
    init: initLazy,
    loadScript,
    loadStyle,
    loadNow,
    whenVisible
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initLazy(), { once: true });
  } else {
    initLazy();
  }
})(window);
