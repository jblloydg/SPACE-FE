/**
 * SPACE — api.js  (owner: FE-2)
 * ------------------------------------------------------------------
 * ONE fetch() wrapper for every call the front end makes to /api/v1.
 *
 *   const { data, meta } = await SPACE.api.get('/offerings', { unclaimed: 1 });
 *   await SPACE.api.post('/offerings/3/claim');
 *
 * What it does for every page:
 *   1. Chooses the data source: real API or mock JSON (USE_MOCKS switch).
 *   2. Sends JSON, the session cookie and the CSRF header (X-CSRF-Token).
 *   3. Turns every answer into the team's standard envelope (CLAUDE.md §20-A):
 *        { ok: true,  data, meta }
 *        { ok: false, error: { code, message, fields } }
 *      The current back end (Von's BE-1 code) answers { data, meta } / { error: { message, details } },
 *      so normalize() converts it. Pages never see the difference.
 *   4. On success returns { data, meta }; on failure throws SPACE.ApiError.
 *
 * USE_MOCKS (set in the layout's <meta name="space-use-mocks">, or ?mocks=on|off|auto in the URL):
 *   true   -> everything from public/assets/mock (works with no back end at all)
 *   false  -> everything from the real API
 *   'auto' -> modules in LIVE_MODULES use the real API, the rest use mocks
 */
(function (global) {
  'use strict';

  const SPACE = (global.SPACE = global.SPACE || {});

  // ---- Configuration ------------------------------------------------------
  function meta(name, fallback) {
    const el = document.querySelector(`meta[name="${name}"]`);
    return el ? el.getAttribute('content') : fallback;
  }

  /** Reads ?mocks=on|off|auto once and remembers it for this browser tab. */
  function mockSwitch() {
    const fromUrl = new URLSearchParams(global.location.search).get('mocks');
    try {
      if (fromUrl) global.sessionStorage.setItem('space.mocks', fromUrl);
      return fromUrl || global.sessionStorage.getItem('space.mocks') || meta('space-use-mocks', 'on');
    } catch (e) {
      return fromUrl || meta('space-use-mocks', 'on');
    }
  }

  function parseSwitch(v) {
    if (v === 'auto') return 'auto';
    return !(v === 'off' || v === 'false' || v === '0');
  }

  const base = (meta('space-base', '') || '').replace(/\/$/, ''); // e.g. "/SPACE/public" on XAMPP

  const config = {
    apiBase: base + '/api/v1',
    mockBase: base + '/assets/mock',
    USE_MOCKS: parseSwitch(mockSwitch()),

    // Modules that already exist in the real back end (BE-1, Von's fork, Dec 2026).
    // INTEGRATION: add a module here as soon as BE-2 ships its endpoints.
    LIVE_MODULES: [
      'me', 'terms', 'pre-electives', 'subjects', 'sections', 'offerings', 'meeting-slots',
      'join-requests', 'enrollments', 'attendance-sessions', 'attendance-records',
      'students', 'users', 'audit-logs',
    ],
    // Paths inside a live module that the real back end does not have yet.
    MOCK_ONLY: [
      /^\/meeting-slots\/\d+\/release$/, // INTEGRATION: BE-2 (anonymous release)
    ],
  };
  SPACE.config = config;

  // ---- Errors -------------------------------------------------------------
  class ApiError extends Error {
    constructor(code, message, fields, status) {
      super(message);
      this.name = 'ApiError';
      this.code = code;          // e.g. "CONFLICT"
      this.fields = fields || {}; // { field: ["message", ...] } for forms
      this.status = status;      // HTTP status (0 = network error)
    }
  }
  SPACE.ApiError = ApiError;

  const CODE_BY_STATUS = {
    400: 'VALIDATION_FAILED', 401: 'UNAUTHENTICATED', 403: 'FORBIDDEN', 404: 'NOT_FOUND',
    405: 'METHOD_NOT_ALLOWED', 409: 'CONFLICT', 422: 'VALIDATION_FAILED', 423: 'LOCKED',
    429: 'RATE_LIMITED', 500: 'SERVER_ERROR',
  };

  /** Converts any back-end answer into the standard envelope. */
  function normalize(status, body) {
    if (body && typeof body.ok === 'boolean') return body; // already the contract format
    if (status >= 200 && status < 300) {
      return { ok: true, data: body && 'data' in body ? body.data : null, meta: (body && body.meta) || {} };
    }
    const e = (body && body.error) || {};
    return {
      ok: false,
      error: {
        code: e.code || CODE_BY_STATUS[status] || 'SERVER_ERROR',
        message: e.message || `Request failed (${status}).`,
        fields: e.fields || e.details || {},
      },
    };
  }

  // ---- Helpers ------------------------------------------------------------
  function moduleOf(path) {
    return path.replace(/^\//, '').split(/[/?]/)[0];
  }

  /** 'mock' or 'live' for a path — also used for the data-source badge. */
  function sourceOf(path) {
    if (config.USE_MOCKS === true) return 'mock';
    if (config.USE_MOCKS === false) return 'live';
    const clean = path.split('?')[0];
    if (config.MOCK_ONLY.some((re) => re.test(clean))) return 'mock';
    return config.LIVE_MODULES.includes(moduleOf(clean)) ? 'live' : 'mock';
  }

  function withQuery(path, query) {
    if (!query) return path;
    const qs = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.append(k, v);
    });
    const s = qs.toString();
    return s ? `${path}${path.includes('?') ? '&' : '?'}${s}` : path;
  }

  // ---- CSRF ---------------------------------------------------------------
  // The real back end gives the token in GET /me (csrf_token). The layout may also print it
  // in <meta name="csrf-token">. We fetch /me only once per page.
  let csrfToken = meta('csrf-token', null);
  async function ensureCsrf() {
    if (csrfToken) return csrfToken;
    const res = await send('GET', '/me', null, 'live');
    csrfToken = res.ok && res.data ? res.data.csrf_token : null;
    return csrfToken;
  }

  // ---- Transport ----------------------------------------------------------
  async function send(method, path, body, source) {
    if (source === 'mock') {
      if (!SPACE.mockServer) throw new Error('mock-server.js is not loaded.');
      return SPACE.mockServer.handle(method, path, body);
    }

    const headers = { Accept: 'application/json' };
    const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
    if (body && !isForm) headers['Content-Type'] = 'application/json';
    if (method !== 'GET') {
      const token = await ensureCsrf();
      if (token) headers['X-CSRF-Token'] = token;
    }

    let response;
    try {
      response = await fetch(config.apiBase + path, {
        method,
        headers,
        credentials: 'same-origin', // sends the PHP session cookie
        body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
      });
    } catch (networkError) {
      return { ok: false, error: { code: 'NETWORK_ERROR', message: 'Cannot reach the server.', fields: {} }, status: 0 };
    }

    let json = null;
    if (response.status !== 204) {
      try { json = await response.json(); } catch (e) { json = null; }
    }
    const env = normalize(response.status, json);
    env.status = response.status;
    return env;
  }

  async function request(method, path, body) {
    const env = await send(method, path, body, sourceOf(path));
    if (!env.ok) {
      const err = env.error || {};
      if (env.status === 401 && SPACE.onUnauthenticated) SPACE.onUnauthenticated();
      throw new ApiError(err.code, err.message, err.fields, env.status);
    }
    return { data: env.data, meta: env.meta || {} };
  }

  SPACE.api = {
    get: (path, query) => request('GET', withQuery(path, query)),
    post: (path, body) => request('POST', path, body || {}),
    put: (path, body) => request('PUT', path, body || {}),
    patch: (path, body) => request('PATCH', path, body || {}),
    del: (path, query) => request('DELETE', withQuery(path, query)),
    upload: (path, formData) => request('POST', path, formData),
    sourceOf,
    normalize, // exported for tests
  };
})(window);
