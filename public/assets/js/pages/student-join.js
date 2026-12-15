/**
 * SPACE — Join a class (owner: FE-1). Page: app/Views/pages/student/join.php
 * ------------------------------------------------------------------
 *   - This term + what I am in   GET    /api/v1/me/schedule?week_of=<today>  (term.id, offerings[])
 *   - Sections (whole section)   GET    /api/v1/sections?term_id=&year_level=
 *   - Subjects (one subject)     GET    /api/v1/offerings?term_id=&q=
 *   - My requests                GET    /api/v1/join-requests              (students only see their own)
 *   - Send                       POST   /api/v1/join-requests  {"request_type":"REGULAR","section_id"} | {"request_type":"IRREGULAR","offering_id"}
 *   - Cancel (pending only)      DELETE /api/v1/join-requests/{id}
 * Every error from the server is shown (never silent).
 */
(function () {
  'use strict';

  var shell, esc;
  var termId = null;
  var mineOfferings = {};     // offering_id -> true  (already enrolled)
  var mineSections = {};      // section_code -> true (already enrolled in part of it)
  var requests = [];          // my join requests
  var pending = null;         // what the open window is about: {type, id, label}
  var searchTimer = null;

  var STATUS = { PENDING: 'Waiting', CONFIRMED: 'Confirmed', REJECTED: 'Not accepted', CANCELLED: 'Cancelled' };
  var YEAR = { 1: '1st year', 2: '2nd year', 3: '3rd year', 4: '4th year' };
  var HINT = {
    REGULAR: 'For regular students: you join every subject of one section.',
    IRREGULAR: 'For irregular students: pick each subject you take, from any section.',
  };

  function q(sel) { return document.querySelector(sel); }
  function errorBox(msg) {
    return '<div class="alert alert-danger mb-0" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ' + esc(msg) + '</div>';
  }
  function loading(text) {
    return '<p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> ' + esc(text) + '</p>';
  }

  /** Open (PENDING) or accepted (CONFIRMED) request for this section / offering. */
  function activeRequest(kind, id) {
    return requests.filter(function (r) {
      if (r.status !== 'PENDING' && r.status !== 'CONFIRMED') return false;
      return kind === 'section'
        ? r.request_type === 'REGULAR' && Number(r.section_id) === Number(id)
        : r.request_type === 'IRREGULAR' && Number(r.offering_id) === Number(id);
    })[0];
  }

  /** Right side of a row: "You're in", "Waiting", or the button. */
  function sideFor(kind, id, enrolled, label) {
    var r = activeRequest(kind, id);
    if (enrolled || (r && r.status === 'CONFIRMED')) return '<span class="sp-chip" data-status="CONFIRMED"><i class="bi bi-check2" aria-hidden="true"></i> You\'re in</span>';
    if (r) return '<span class="sp-chip" data-status="PENDING">Waiting for confirmation</span>';
    return '<button type="button" class="btn btn-primary" data-ask="' + kind + '" data-id="' + esc(id) + '" data-label="' + esc(label) + '">Ask to join</button>';
  }

  // ---------- Start: term + what I am already in ----------
  function loadMe() {
    return shell.call('GET', '/me/schedule?week_of=' + todayIso()).then(function (res) {
      if (!res.ok) { shell.notice(res.error.message || 'Could not load this term.'); return; }
      if (res.data.term) {
        termId = res.data.term.id;
        q('[data-term]').textContent = res.data.term.label;
      }
      (res.data.offerings || []).forEach(function (o) {
        mineOfferings[o.offering_id] = true;
        if (o.section_code) mineSections[o.section_code] = true;
      });
    });
  }
  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function termParam() { return termId ? '&term_id=' + encodeURIComponent(termId) : ''; }

  // ---------- Whole section ----------
  function loadSections() {
    var box = q('[data-sections]');
    var year = q('[data-year]').value;
    box.innerHTML = loading('Loading sections…');
    shell.call('GET', '/sections?per_page=100' + termParam() + (year ? '&year_level=' + encodeURIComponent(year) : '')).then(function (res) {
      if (!res.ok) { box.innerHTML = errorBox(res.error.message || 'Could not load sections.'); return; }
      var list = res.data || [];
      if (!list.length) {
        box.innerHTML = '<div class="sp-empty"><i class="bi bi-people" aria-hidden="true"></i><strong>No sections found</strong>' +
          (year ? 'Try "All year levels".' : 'Sections for this term are not ready yet. Ask your batch adviser.') + '</div>';
        return;
      }
      box.innerHTML = '<div class="sp-pick">' + list.map(function (s) {
        var mine = !!mineSections[s.code];
        var sub = [YEAR[s.year_level] || ('Year ' + s.year_level)];
        if (s.pre_elective_code) sub.push(s.pre_elective_code);
        sub.push(s.offering_count + (Number(s.offering_count) === 1 ? ' subject' : ' subjects'));
        var people = [];
        if (s.adviser_name) people.push('Adviser: ' + s.adviser_name);
        if (s.mayor_name) people.push('Mayor: ' + s.mayor_name);
        return '<div class="sp-pick-item' + (mine ? ' is-mine' : '') + '">' +
          '<div class="sp-pick-main"><span class="sp-pick-title">' + esc(s.code) + '</span>' +
          '<span class="sp-pick-sub">' + esc(sub.join(' · ')) + '</span>' +
          (people.length ? '<span class="sp-pick-sub">' + esc(people.join(' · ')) + '</span>' : '') + '</div>' +
          '<div class="sp-pick-side">' + sideFor('section', s.id, mine, 'section ' + s.code) + '</div>' +
          '</div>';
      }).join('') + '</div>' + moreNote(res.meta);
    });
  }

  // ---------- One subject ----------
  function loadOfferings() {
    var box = q('[data-offerings]');
    var text = q('[data-search]').value.trim();
    box.innerHTML = loading('Loading subjects…');
    shell.call('GET', '/offerings?per_page=100' + termParam() + (text ? '&q=' + encodeURIComponent(text) : '')).then(function (res) {
      if (!res.ok) { box.innerHTML = errorBox(res.error.message || 'Could not load subjects.'); return; }
      var list = res.data || [];
      if (!list.length) {
        box.innerHTML = '<div class="sp-empty"><i class="bi bi-search" aria-hidden="true"></i><strong>No subjects found</strong>' +
          (text ? 'Check the spelling, or search by subject code (for example "IT 101").' : 'Subjects for this term are not ready yet.') + '</div>';
        return;
      }
      box.innerHTML = '<div class="sp-pick">' + list.map(function (o) {
        var mine = !!mineOfferings[o.id];
        var units = o.units ? String(Number(o.units)) + (Number(o.units) === 1 ? ' unit' : ' units') : '';
        var seats = o.capacity ? o.enrolled_count + ' of ' + o.capacity + ' enrolled' : o.enrolled_count + ' enrolled';
        var sub = [o.section_code, units, o.teacher_name ? o.teacher_name : 'No teacher yet', seats].filter(Boolean);
        var full = o.capacity && Number(o.enrolled_count) >= Number(o.capacity) && !mine;
        return '<div class="sp-pick-item' + (mine ? ' is-mine' : '') + '">' +
          '<div class="sp-pick-main"><span class="sp-pick-title">' + esc(o.subject_code) + ' · ' + esc(o.subject_title) + '</span>' +
          '<span class="sp-pick-sub">' + esc(sub.join(' · ')) + '</span></div>' +
          '<div class="sp-pick-side">' + (full && !activeRequest('offering', o.id)
            ? '<span class="sp-chip" data-status="CLOSED">Full</span>'
            : sideFor('offering', o.id, mine, o.subject_code + ' (' + o.section_code + ')')) + '</div>' +
          '</div>';
      }).join('') + '</div>' + moreNote(res.meta);
    });
  }

  function moreNote(meta) {
    return meta && meta.total > (meta.per_page || 0)
      ? '<p class="sp-pick-more">Showing the first ' + esc(meta.per_page) + ' of ' + esc(meta.total) + '. Search to find the rest.</p>'
      : '';
  }

  // ---------- My requests ----------
  function loadRequests() {
    var box = q('[data-requests]');
    return shell.call('GET', '/join-requests?per_page=100').then(function (res) {
      if (!res.ok) { box.innerHTML = errorBox(res.error.message || 'Could not load your requests.'); return; }
      requests = res.data || [];
      if (!requests.length) {
        box.innerHTML = '<p class="sp-empty-line">No requests yet. Pick a section or a subject to ask to join.</p>';
        return;
      }
      box.innerHTML = '<div class="sp-list">' + requests.map(function (r) {
        var what = r.request_type === 'REGULAR'
          ? 'Section ' + (r.section_code || '')
          : (r.subject_code || 'Subject') + ' · ' + (r.section_code || '');
        return '<article class="sp-list-item sp-request">' +
          '<div class="sp-list-main">' +
            '<span class="sp-list-title">' + esc(what) + '</span>' +
            '<span class="sp-list-sub">' + esc(r.request_type === 'REGULAR' ? 'Whole section' : (r.subject_title || 'One subject')) +
              ' · sent ' + esc(shell.when(r.created_at)) + '</span>' +
            (r.message ? '<p class="sp-request-note"><span class="visually-hidden">Your message: </span>' + esc(r.message) + '</p>' : '') +
            (r.decision_note ? '<p class="sp-request-note"><span class="visually-hidden">Reply: </span>' + esc(r.decision_note) + '</p>' : '') +
          '</div>' +
          '<div class="sp-request-actions">' +
            '<span class="sp-chip" data-status="' + esc(r.status) + '">' + esc(STATUS[r.status] || r.status) + '</span>' +
            (r.status === 'PENDING' ? '<button type="button" class="btn btn-outline-secondary btn-sm" data-cancel="' + esc(r.id) + '">Cancel</button>' : '') +
          '</div>' +
        '</article>';
      }).join('') + '</div>';
    });
  }

  function refreshAll() {
    return loadRequests().then(function () {
      if (!q('[data-panel="REGULAR"]').hidden) loadSections();
      if (!q('[data-panel="IRREGULAR"]').hidden) loadOfferings();
    });
  }

  // ---------- Send window ----------
  function openAsk(btn) {
    pending = { kind: btn.getAttribute('data-ask'), id: Number(btn.getAttribute('data-id')), label: btn.getAttribute('data-label') };
    q('[data-join-what]').textContent = pending.kind === 'section'
      ? 'You are asking to join ' + pending.label + ' (all its subjects).'
      : 'You are asking to join ' + pending.label + '.';
    var form = q('[data-join-form]');
    form.reset();
    q('[data-count]').textContent = '0';
    q('[data-join-error]').textContent = '';
    window.bootstrap.Modal.getOrCreateInstance(q('#join-confirm')).show();
  }

  function initForm() {
    var form = q('[data-join-form]');
    var msg = q('#join-message');
    msg.addEventListener('input', function () { q('[data-count]').textContent = String(msg.value.length); });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!pending) return;
      var send = q('[data-join-send]');
      var body = pending.kind === 'section'
        ? { request_type: 'REGULAR', section_id: pending.id }
        : { request_type: 'IRREGULAR', offering_id: pending.id };
      if (msg.value.trim()) body.message = msg.value.trim();
      send.disabled = true;
      shell.call('POST', '/join-requests', body).then(function (res) {
        send.disabled = false;
        if (!res.ok) {
          var f = res.error.fields || {};
          q('[data-join-error]').textContent = f.message || f.section_id || f.offering_id || res.error.message || 'Could not send the request.';
          return;
        }
        window.bootstrap.Modal.getOrCreateInstance(q('#join-confirm')).hide();
        shell.notice('Request sent. You will get a notification when it is checked.', 'success');
        pending = null;
        refreshAll();
      });
    });
  }

  // ---------- Buttons ----------
  function initControls() {
    function setType(type) {
      document.querySelectorAll('[data-type]').forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-type') === type ? 'true' : 'false');
      });
      document.querySelectorAll('[data-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== type; });
      q('[data-type-hint]').textContent = HINT[type];
      if (type === 'REGULAR') loadSections(); else loadOfferings();
    }
    document.querySelectorAll('[data-type]').forEach(function (b) {
      b.addEventListener('click', function () { setType(b.getAttribute('data-type')); });
    });
    q('[data-year]').addEventListener('change', loadSections);
    q('[data-search]').addEventListener('input', function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(loadOfferings, 300);   // wait until typing stops
    });

    document.addEventListener('click', function (ev) {
      var ask = ev.target.closest('[data-ask]');
      if (ask) { openAsk(ask); return; }
      var cancel = ev.target.closest('[data-cancel]');
      if (cancel) {
        if (!window.confirm('Cancel this request?')) return;
        cancel.disabled = true;
        shell.call('DELETE', '/join-requests/' + encodeURIComponent(cancel.getAttribute('data-cancel'))).then(function (res) {
          if (!res.ok) { cancel.disabled = false; shell.notice(res.error.message || 'Could not cancel the request.'); return; }
          shell.notice('Request cancelled.', 'success');
          refreshAll();
        });
      }
    });

    return setType;
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    var setType = initControls();
    initForm();
    var start = q('[data-type][aria-pressed="true"]');
    loadMe().then(loadRequests).then(function () { setType(start ? start.getAttribute('data-type') : 'REGULAR'); });
  });
})();
