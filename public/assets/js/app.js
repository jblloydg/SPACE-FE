/**
 * SPACE — app.js  (owner: FE-2)
 * Starts the right page script.
 *
 * Each staff view prints  <div id="page-root" data-page="faculty-claim"></div>
 * and each page script registers itself:
 *
 *   SPACE.page('faculty-claim', async (root, ctx) => { ... });   // ctx.me = GET /me
 *
 * This file waits for the page, loads the current user once, runs the page, and fills in the
 * "data source" badge (which modules are mock vs real) so testers always know what they see.
 */
(function (global) {
  'use strict';
  const SPACE = (global.SPACE = global.SPACE || {});
  const pages = {};

  SPACE.page = (name, fn) => { pages[name] = fn; };

  SPACE.onUnauthenticated = () => {
    // INTEGRATION: the real login page route (Von: /login).
    const root = document.getElementById('page-root');
    if (root) root.innerHTML = `<div class="alert alert-warning">Your session ended. <a href="${SPACE.config.apiBase.replace(/\/api\/v1$/, '')}/login">Log in again</a>.</div>`;
  };

  function sourceBadge(page) {
    const el = document.getElementById('space-source');
    if (!el) return;
    const mode = SPACE.config.USE_MOCKS;
    const text = mode === true ? 'Mock data' : mode === false ? 'Live API' : 'Live + mock';
    const color = mode === true ? 'warning' : mode === false ? 'success' : 'info';
    el.innerHTML = `<span class="badge text-bg-${color}" title="Switch with ?mocks=on | off | auto">${text}</span>`;
    el.dataset.page = page;
  }

  async function boot() {
    const root = document.getElementById('page-root');
    if (!root) return;
    const name = root.dataset.page;
    sourceBadge(name);
    if (!pages[name]) {
      root.innerHTML = SPACE.ui.errorBox({ code: 'PAGE', message: `No script registered for page "${name}".` });
      return;
    }
    root.innerHTML = SPACE.ui.loading();
    try {
      const { data: me } = await SPACE.api.get('/me');
      const nameEl = document.getElementById('space-user');
      if (nameEl && me) nameEl.textContent = me.name_first_last || me.email;
      await pages[name](root, { me });
    } catch (e) {
      console.error(e);
      root.innerHTML = SPACE.ui.errorBox(e);
    }
  }

  document.addEventListener('DOMContentLoaded', boot);
})(window);
