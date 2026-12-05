/**
 * SPACE — mock-server.js  (owner: FE-2)
 * ------------------------------------------------------------------
 * A tiny pretend back end that runs in the browser. api.js calls it when USE_MOCKS is on
 * (or for modules that are not built yet in 'auto' mode).
 *
 * Data comes from public/assets/mock/<module>/list.json (same shape as the real API).
 * Changes (create, edit, delete, claim, approve...) are kept in memory only, so a page
 * reload resets everything. Answers use the standard envelope { ok, data, meta } /
 * { ok:false, error:{ code, message, fields } }.
 *
 * The shapes here are a PROPOSAL for endpoints that do not exist yet (BE-2). The list of them
 * is in public/assets/mock/README.md, so the back end can build to match.
 */
(function (global) {
  'use strict';

  const SPACE = (global.SPACE = global.SPACE || {});
  const LATENCY_MS = 120; // feels like a real network call

  const store = {};       // module name -> array of rows (loaded once)
  const files = {};       // file path -> parsed JSON (cached)

  // ---- small helpers -------------------------------------------------------
  const ok = (data, meta, status) => ({ ok: true, data, meta: meta || {}, status: status || 200 });
  const fail = (status, code, message, fields) => ({ ok: false, status, error: { code, message, fields: fields || {} } });
  const nowIso = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function loadFile(path) {
    if (!(path in files)) {
      const res = await fetch(`${SPACE.config.mockBase}/${path}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`Mock file missing: ${path}`);
      const json = await res.json();
      files[path] = 'data' in json ? json.data : json;
    }
    return JSON.parse(JSON.stringify(files[path])); // copy, so callers can't change the cache
  }

  async function rows(module) {
    if (!store[module]) {
      try { store[module] = await loadFile(`${module}/list.json`); } catch (e) { store[module] = []; }
    }
    return store[module];
  }

  async function find(module, id) {
    return (await rows(module)).find((r) => String(r.id) === String(id));
  }

  async function me() {
    const users = await loadFile('me/users.json');
    const role = (document.body && document.body.dataset.role) || 'FACULTY';
    return users[role] || users.FACULTY;
  }

  function nextId(list) {
    return list.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;
  }

  // ---- list filtering (?q=, ?page=, equality filters, mine/unclaimed) ------
  const NOT_FILTERS = ['q', 'page', 'per_page', 'sort', 'mine', 'unclaimed', 'week_of'];

  async function listRows(module, query) {
    let list = (await rows(module)).slice();
    const user = await me();

    Object.entries(query).forEach(([key, value]) => {
      if (NOT_FILTERS.includes(key) || value === '') return;
      list = list.filter((r) => !(key in r) || String(r[key]) === String(value));
    });
    if (query.unclaimed === '1') list = list.filter((r) => !r.teacher_id);
    if (query.mine === '1') {
      list = list.filter((r) => [r.teacher_id, r.requester_id, r.created_by].map(String).includes(String(user.id)));
    }
    if (query.q) {
      const q = query.q.toLowerCase();
      list = list.filter((r) => Object.values(r).some((v) => typeof v === 'string' && v.toLowerCase().includes(q)));
    }

    const perPage = Math.min(Number(query.per_page) || 100, 100);
    const page = Math.max(Number(query.page) || 1, 1);
    const total = list.length;
    return ok(list.slice((page - 1) * perPage, page * perPage), {
      page, per_page: perPage, total, total_pages: Math.ceil(total / perPage),
    });
  }

  // ---- special endpoints -----------------------------------------------------
  const ROUTES = [
    ['GET', /^\/me$/, async () => ok(await me())],

    ['GET', /^\/students\/(\d+)\/schedule$/, async () => ok(await loadFile('schedules/student.json'))],
    ['GET', /^\/faculty\/(\d+)\/schedule$/, async () => {
      const sched = await loadFile('schedules/faculty.json');
      const releases = await rows('slot-releases');
      // Show this week's releases as "There's no class in this hour".
      Object.values(sched.days).forEach((entries) => entries.forEach((e) => {
        if (releases.some((r) => r.meeting_slot_id === e.meeting_slot_id && r.release_date === e.date)) {
          e.status = 'RELEASED';
          e.note = "There's no class in this hour.";
        }
      }));
      return ok(sched);
    }],

    ['GET', /^\/sections\/preview-code$/, async (m, q) => {
      const pe = q.pre_elective_id ? await find('pre-electives', q.pre_elective_id) : null;
      const year = Number(q.year_level);
      const code = 'IT' + (year >= 3 && pe ? pe.code : '') + (year || '') + (q.letter || '').toUpperCase();
      return ok({ code });
    }],

    ['GET', /^\/rooms\/vacant$/, async (m, q) => {
      const minCap = Number(q.capacity) || 0;
      const list = (await rows('rooms')).filter((r) => r.is_active && (r.capacity || 0) >= minCap);
      return ok(list.map((r) => ({ ...r, free_until: '17:00' })), { at: q.at || nowIso(), duration: Number(q.duration) || 60 });
    }],

    // Who is claiming/overwriting right now (FE-2 lock indicator).
    // Pretend another teacher holds the lock for 8 s out of every 20 s, so the indicator can be seen.
    ['GET', /^\/slot-locks\/status$/, async (m, q) => {
      const busy = Math.floor(Date.now() / 1000) % 20 < 8;
      return ok(busy
        ? { locked: true, holder: { id: 5, name: 'Two Faculty Jr.' }, action: q.action || 'CLAIM', expires_at: new Date(Date.now() + 60000).toISOString() }
        : { locked: false, holder: null, action: null, expires_at: null });
    }],

    // Conflict check before saving a reservation (room, teacher and section must be free).
    ['POST', /^\/reservations\/check$/, async (m, q, body) => {
      const list = await rows('reservations');
      const overlaps = (r) => r.room_id === Number(body.room_id) && r.date === body.date
        && ['PENDING', 'APPROVED'].includes(r.status) && r.start_time < body.end_time && body.start_time < r.end_time;
      const conflicts = list.filter(overlaps).map((r) => ({
        type: 'ROOM', reservation_id: r.id, message: `${r.room_code} is booked ${r.start_time}–${r.end_time} by ${r.requester_name}.`,
        can_queue: true, can_overwrite: r.status !== 'OVERWRITTEN' && !r.overwrite_chain.length,
      }));
      const rooms = (await rows('rooms')).filter((r) => r.id !== Number(body.room_id) && r.is_active);
      return ok({
        ok_to_book: conflicts.length === 0,
        conflicts,
        suggestions: conflicts.length ? [
          ...rooms.slice(0, 2).map((r) => ({ room_id: r.id, room_code: r.code, date: body.date, start_time: body.start_time, end_time: body.end_time })),
          { room_id: Number(body.room_id), room_code: 'same room', date: body.date, start_time: '15:00', end_time: '16:30' },
        ] : [],
      });
    }],

    ['GET', /^\/reports\/dashboard$/, async () => ok(await loadFile('reports/dashboard.json'))],
    ['GET', /^\/settings$/, async () => ok(store.settings || (store.settings = await loadFile('settings/settings.json')))],
    ['PUT', /^\/settings$/, async (m, q, body) => {
      store.settings = { ...(store.settings || (await loadFile('settings/settings.json'))), ...body };
      return ok(store.settings);
    }],

    ['POST', /^\/imports\/schedule$/, async () => ok(await loadFile('imports/schedule-result.json'), {}, 201)],
    ['GET', /^\/exports\/([\w-]+)$/, async (m) => ok({ export: m[1], url: '#', sheet_url: 'https://docs.google.com/spreadsheets/d/EXAMPLE', rows: 42 })],
    ['POST', /^\/blocked-dates\/sync$/, async () => {
      const list = await rows('blocked-dates');
      const added = [{ date: '2026-12-08', name: 'Feast of the Immaculate Conception', type: 'HOLIDAY', source: 'NAGER' },
        { date: '2026-12-25', name: 'Christmas Day', type: 'HOLIDAY', source: 'NAGER' },
        { date: '2026-12-30', name: 'Rizal Day', type: 'HOLIDAY', source: 'NAGER' }]
        .filter((h) => !list.some((r) => r.date === h.date))
        .map((h) => ({ id: nextId(list), note: null, created_at: nowIso(), ...h }));
      added.forEach((h) => list.push(h));
      return ok({ added: added.length, items: added });
    }],

    // ---- actions on one record -------------------------------------------------
    ['POST', /^\/offerings\/(\d+)\/claim$/, async (m) => {
      const row = await find('offerings', m[1]);
      if (!row) return fail(404, 'NOT_FOUND', 'Offering not found.');
      if (row.teacher_id) return fail(409, 'CONFLICT', `Already claimed by ${row.teacher_name}.`);
      const user = await me();
      Object.assign(row, { teacher_id: user.id, teacher_name: user.name_last_first, claimed_at: nowIso() });
      return ok(row);
    }],
    ['POST', /^\/offerings\/(\d+)\/unclaim$/, async (m) => {
      const row = await find('offerings', m[1]);
      Object.assign(row, { teacher_id: null, teacher_name: '', claimed_at: null });
      return ok(row);
    }],
    ['POST', /^\/offerings\/(\d+)\/reassign$/, async (m, q, body) => {
      const row = await find('offerings', m[1]);
      const teacher = body.teacher_id ? await find('users', body.teacher_id) : null;
      Object.assign(row, {
        teacher_id: teacher ? teacher.id : null,
        teacher_name: teacher ? `${teacher.last_name}, ${teacher.first_name}` : '',
        claimed_at: teacher ? nowIso() : null,
      });
      return ok(row);
    }],
    ['POST', /^\/join-requests\/(\d+)\/(confirm|reject)$/, async (m, q, body) => {
      const row = await find('join-requests', m[1]);
      if (row.status !== 'PENDING') return fail(409, 'CONFLICT', 'This request was already decided.');
      const user = await me();
      Object.assign(row, { status: m[2] === 'confirm' ? 'CONFIRMED' : 'REJECTED', decided_by: user.id, decided_at: nowIso(), decision_note: body.note || null, can_decide: false });
      return ok(row);
    }],
    ['DELETE', /^\/enrollments\/(\d+)$/, async (m, q) => {
      const row = await find('enrollments', m[1]);
      const user = await me();
      Object.assign(row, { status: 'REMOVED', removed_by: user.id, removed_at: nowIso(), removal_reason: q.reason || null });
      return ok(null, {}, 204);
    }],
    ['POST', /^\/meeting-slots\/(\d+)\/release$/, async (m, q, body) => {
      const list = await rows('slot-releases');
      if (list.some((r) => String(r.meeting_slot_id) === m[1] && r.release_date === body.date)) {
        return fail(409, 'CONFLICT', 'This class is already released for that date.');
      }
      const row = { id: nextId(list), meeting_slot_id: Number(m[1]), release_date: body.date, reason: body.reason || null, created_at: nowIso() };
      list.push(row);
      return ok(row, {}, 201);
    }],
    ['POST', /^\/attendance-sessions\/(\d+)\/records$/, async (m, q, body) => {
      const list = await rows('attendance-records');
      (body.records || []).forEach((rec) => {
        const row = list.find((r) => String(r.session_id) === m[1] && r.student_id === rec.student_id);
        if (row) Object.assign(row, { status: rec.status, remarks: rec.remarks || null, marked_at: nowIso() });
      });
      return ok(list.filter((r) => String(r.session_id) === m[1]));
    }],
    ['POST', /^\/attendance-sessions$/, async (m, q, body) => {
      const sessions = await rows('attendance-sessions');
      const offering = await find('offerings', body.offering_id);
      const row = { id: nextId(sessions), status: 'OPEN', topic: null, end_time: null, ...body,
        section_code: offering && offering.section_code, subject_code: offering && offering.subject_code, created_at: nowIso() };
      sessions.push(row);
      // Pre-fill one record per enrolled student, like the real back end does.
      const records = await rows('attendance-records');
      (await rows('enrollments')).filter((e) => String(e.offering_id) === String(body.offering_id) && e.status === 'ACTIVE')
        .forEach((e) => records.push({ id: nextId(records), session_id: row.id, student_id: e.student_id, status: body.default_status || 'PRESENT',
          remarks: null, last_name: e.last_name, first_name: e.first_name, middle_name: e.middle_name, student_number: e.student_number }));
      return ok(row, {}, 201);
    }],
    ['PUT', /^\/users\/(\d+)\/roles$/, async (m, q, body) => {
      const row = await find('users', m[1]);
      row.roles = (body.roles || []).join(',');
      return ok(row);
    }],
    ['POST', /^\/terms\/(\d+)\/activate$/, async (m) => {
      (await rows('terms')).forEach((t) => { t.is_active = String(t.id) === m[1] ? 1 : 0; });
      return ok(await find('terms', m[1]));
    }],
    ['POST', /^\/reservations\/(\d+)\/(approve|reject|cancel)$/, async (m, q, body) => {
      const row = await find('reservations', m[1]);
      row.status = { approve: 'APPROVED', reject: 'REJECTED', cancel: 'CANCELLED' }[m[2]];
      row.decision_note = body.note || null;
      return ok(row);
    }],
    ['POST', /^\/reservations\/(\d+)\/queue$/, async (m) => {
      const row = await find('reservations', m[1]);
      row.queue_count = (row.queue_count || 0) + 1;
      return ok({ reservation_id: row.id, position: row.queue_count, status: 'WAITING' }, {}, 201);
    }],
    ['POST', /^\/reservations\/(\d+)\/overwrite$/, async (m, q, body) => {
      const row = await find('reservations', m[1]);
      if (row.status === 'OVERWRITTEN') {
        return fail(409, 'CONFLICT', 'An overwrite cannot be overwritten directly. Make a new request on this slot.');
      }
      const user = await me();
      row.overwrite_chain = [...(row.overwrite_chain || []), { by: user.name_last_first, by_id: user.id, reason: body.reason || '', at: nowIso() }];
      row.status = 'OVERWRITTEN';
      const disputes = await rows('overwrites');
      disputes.push({ id: nextId(disputes), reservation_id: row.id, room_code: row.room_code, date: row.date, start_time: row.start_time,
        end_time: row.end_time, original_owner: row.requester_name, chain: row.overwrite_chain, reason: body.reason || '', status: 'ACTIVE', created_at: nowIso() });
      return ok(row);
    }],
    ['POST', /^\/overwrites\/(\d+)\/undo$/, async (m, q, body) => {
      const row = await find('overwrites', m[1]);
      row.status = 'UNDONE';
      row.undo_note = body.note || null;
      return ok(row);
    }],
    ['POST', /^\/petitions\/(\d+)\/(open|cancel|confirm-claim)$/, async (m) => {
      const row = await find('petitions', m[1]);
      row.status = { open: 'OPENED', cancel: 'CANCELLED', 'confirm-claim': 'FACULTY_ASSIGNED' }[m[2]];
      return ok(row);
    }],
    ['POST', /^\/approvals\/(\d+)\/(approve|reject)$/, async (m, q, body) => {
      const row = await find('approvals', m[1]);
      row.status = m[2] === 'approve' ? 'APPROVED' : 'REJECTED';
      row.decision_note = body.note || null;
      return ok(row);
    }],
    ['POST', /^\/api-keys$/, async (m, q, body) => {
      const list = await rows('api-keys');
      const secret = 'space_' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
      const row = { id: nextId(list), name: body.name, prefix: secret.slice(0, 10), permissions: body.permissions || [], status: 'ACTIVE', last_used_at: null, created_at: nowIso() };
      list.push(row);
      return ok({ ...row, key: secret }, {}, 201); // the full key is shown ONCE
    }],
    ['POST', /^\/api-keys\/(\d+)\/revoke$/, async (m) => {
      const row = await find('api-keys', m[1]);
      row.status = 'REVOKED';
      return ok(row);
    }],
  ];

  // ---- generic REST for everything else ---------------------------------------
  async function generic(method, parts, query, body) {
    const [module, id] = parts;
    const list = await rows(module);
    if (method === 'GET' && !id) return listRows(module, query);
    if (method === 'GET') {
      const row = await find(module, id);
      return row ? ok(row) : fail(404, 'NOT_FOUND', 'Not found.');
    }
    if (method === 'POST' && !id) {
      const row = { id: nextId(list), ...body, created_at: nowIso() };
      list.push(row);
      return ok(row, {}, 201);
    }
    if ((method === 'PUT' || method === 'PATCH') && id) {
      const row = await find(module, id);
      if (!row) return fail(404, 'NOT_FOUND', 'Not found.');
      Object.assign(row, body, { updated_at: nowIso() });
      return ok(row);
    }
    if (method === 'DELETE' && id) {
      const index = list.findIndex((r) => String(r.id) === String(id));
      if (index < 0) return fail(404, 'NOT_FOUND', 'Not found.');
      list.splice(index, 1);
      return ok(null, {}, 204);
    }
    return fail(405, 'METHOD_NOT_ALLOWED', `Mock has no handler for ${method} /${parts.join('/')}.`);
  }

  async function handle(method, fullPath, body) {
    await wait(LATENCY_MS);
    const [path, qs] = fullPath.split('?');
    const query = Object.fromEntries(new URLSearchParams(qs || ''));
    const data = body instanceof FormData ? Object.fromEntries(body.entries()) : (body || {});
    try {
      for (const [m, re, fn] of ROUTES) {
        const match = method === m && path.match(re);
        if (match) return await fn(match, query, data);
      }
      return await generic(method, path.replace(/^\//, '').split('/'), query, data);
    } catch (e) {
      console.error('[mock]', e);
      return fail(500, 'SERVER_ERROR', e.message);
    }
  }

  SPACE.mockServer = { handle, reset: () => Object.keys(store).forEach((k) => delete store[k]) };
})(window);
