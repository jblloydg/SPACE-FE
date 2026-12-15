/**
 * SPACE — Claim subjects (owner: FE-2). Page: app/Views/pages/faculty/claim.php
 * ------------------------------------------------------------------
 *   GET  /api/v1/me                                 my id (to split "Mine" from "Taken")
 *   GET  /api/v1/offerings?per_page=100             every offering this term (teacher_id, teacher_name, enrolled_count)
 *   GET  /api/v1/meeting-slots?per_page=100         weekly classes, grouped by offering_id
 *   Claim:   POST /slot-locks {"offering_id","action":"CLAIM"}  -> confirm window -> POST /offerings/{id}/claim
 *            -> DELETE /slot-locks?offering_id=   (also when the window is closed without claiming)
 *   Give up: POST /offerings/{id}/unclaim
 *   Lock indicator: GET /slot-locks/status?offering_id= every 2 s for the open subjects on screen
 *            -> "[Name] is claiming this subject…" and the Claim button waits.
 * Errors: 409 CONFLICT "Already claimed by …" (someone was faster) and 423 LOCKED are shown on the card.
 */
(function () {
  'use strict';

  var shell, esc;
  var meId = null;
  var offerings = [];          // all offerings
  var slotsBy = {};            // offering_id -> [meeting slots]
  var locks = {};              // offering_id -> lock status from /slot-locks/status
  var tab = 'open', search = '', year = '';
  var pending = null;          // {offering, mode: 'claim'|'unclaim'} while the confirm window is open
  var pollTimer = null, renewTimer = null;
  var confirmModal;
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function q(sel) { return document.querySelector(sel); }
  function base() {
    var m = document.querySelector('meta[name="space-base"]');
    return m ? m.content.replace(/\/$/, '') : '';
  }
  function hhmm(t) {
    var p = String(t || '').split(':'), h = parseInt(p[0], 10), m = p[1] || '00';
    var ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
    return h + ':' + m + ' ' + ap;
  }
  function yearText(n) { return ({ 1: '1st year', 2: '2nd year', 3: '3rd year', 4: '4th year' })[n] || ''; }

  // ---------- Which list an offering belongs to ----------
  function group(o) {
    if (!o.teacher_id) return 'open';
    return String(o.teacher_id) === String(meId) ? 'mine' : 'taken';
  }
  function visible() {
    var needle = search.toLowerCase();
    return offerings.filter(function (o) {
      if (group(o) !== tab) return false;
      if (year && String(o.year_level) !== year) return false;
      if (!needle) return true;
      return (o.subject_code + ' ' + o.subject_title + ' ' + o.section_code).toLowerCase().indexOf(needle) >= 0;
    }).sort(function (a, b) {
      return a.subject_code === b.subject_code ? (a.section_code < b.section_code ? -1 : 1) : (a.subject_code < b.subject_code ? -1 : 1);
    });
  }

  // ---------- Load ----------
  function load() {
    return Promise.all([
      meId === null ? shell.call('GET', '/me') : Promise.resolve(null),
      shell.call('GET', '/offerings?per_page=100'),
      shell.call('GET', '/meeting-slots?per_page=100'),
    ]).then(function (r) {
      if (r[0]) {
        if (!r[0].ok) return fail(r[0]);
        meId = r[0].data.id;
      }
      if (!r[1].ok) return fail(r[1]);
      offerings = r[1].data || [];
      slotsBy = {};
      if (r[2].ok) (r[2].data || []).forEach(function (s) { (slotsBy[s.offering_id] = slotsBy[s.offering_id] || []).push(s); });
      draw();
      poll();
    });
  }
  function fail(res) {
    q('[data-list]').innerHTML = '<div class="alert alert-danger" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ' +
      esc(res.error.message || 'Could not load the subjects.') + '</div>';
  }

  // ---------- Draw ----------
  function draw() {
    ['open', 'mine', 'taken'].forEach(function (g) {
      var n = offerings.filter(function (o) { return group(o) === g; }).length;
      q('[data-count="' + g + '"]').textContent = n;
    });
    var list = visible();
    var box = q('[data-list]');
    if (!list.length) {
      var empty = {
        open: ['bi-check2-circle', 'Every subject has a teacher', 'Nothing left to claim right now.'],
        mine: ['bi-journal', 'You have not claimed a subject yet', 'Open the "Open" list and press Claim.'],
        taken: ['bi-people', 'No subjects claimed by other teachers', ''],
      }[tab];
      box.innerHTML = '<div class="sp-card"><div class="sp-empty"><i class="bi ' + empty[0] + '" aria-hidden="true"></i><strong>' +
        esc(search || year ? 'No subjects match your search' : empty[1]) + '</strong>' + esc(search || year ? 'Try another word or year.' : empty[2]) + '</div></div>';
      return;
    }
    box.innerHTML = list.map(card).join('');
  }

  function slotsText(o) {
    var list = (slotsBy[o.id] || []).slice().sort(function (a, b) { return a.day_of_week - b.day_of_week || (a.start_time < b.start_time ? -1 : 1); });
    if (!list.length) return '<li class="text-body-secondary">No weekly schedule yet</li>';
    return list.map(function (s) {
      return '<li><span class="sp-claim-day">' + esc(DAYS[s.day_of_week] || '') + '</span> ' + esc(hhmm(s.start_time) + ' – ' + hhmm(s.end_time)) +
        ' · ' + esc(s.room_code || 'No room') + ' · ' + (s.slot_type === 'LAB' ? 'Lab' : 'Lecture') + '</li>';
    }).join('');
  }

  function lockLine(o) {
    var l = locks[o.id];
    if (!l || !l.locked) return '';
    if (l.mine) return '<p class="sp-claim-lock is-mine" role="status"><i class="bi bi-lock" aria-hidden="true"></i> You are claiming this subject…</p>';
    return '<p class="sp-claim-lock" role="status"><span class="spinner-grow spinner-grow-sm" aria-hidden="true"></span> ' +
      esc(l.message || ((l.holder && l.holder.name) || 'Someone') + ' is claiming this subject…') + '</p>';
  }

  function card(o) {
    var g = group(o);
    var l = locks[o.id];
    var busy = g === 'open' && l && l.locked && !l.mine;
    var action = '';
    if (g === 'open') {
      action = '<button type="button" class="btn btn-primary" data-claim="' + o.id + '"' + (busy ? ' disabled' : '') + '>' +
        '<i class="bi bi-hand-index" aria-hidden="true"></i> ' + (busy ? 'Wait…' : 'Claim') + '</button>';
    } else if (g === 'mine') {
      action = '<a class="btn btn-outline-secondary" href="' + esc(base() + '/faculty/slots?offering=' + o.id) + '"><i class="bi bi-clock" aria-hidden="true"></i> Class times</a>' +
        '<button type="button" class="btn btn-outline-secondary" data-unclaim="' + o.id + '">Give up</button>';
    }
    var who = g === 'taken' ? '<span class="sp-chip" data-status="CLOSED">Claimed by ' + esc(o.teacher_name || 'another teacher') + '</span>'
      : (g === 'mine' ? '<span class="sp-chip" data-status="APPROVED">You teach this</span>' : '<span class="sp-chip" data-status="OPEN">No teacher yet</span>');
    return '<article class="sp-card sp-claim-card" data-offering="' + o.id + '">' +
      '<div class="sp-claim-main">' +
        '<div class="sp-claim-head">' +
          '<h2 class="sp-claim-title">' + esc(o.subject_code) + ' · ' + esc(o.subject_title) + '</h2>' + who +
        '</div>' +
        '<p class="sp-claim-meta">' + esc(o.section_code) + ' · ' + esc(yearText(o.year_level)) + ' · ' + esc(Number(o.units)) + ' units · ' +
          esc(o.enrolled_count) + (Number(o.enrolled_count) === 1 ? ' student' : ' students') + '</p>' +
        '<ul class="sp-claim-slots" aria-label="Weekly classes">' + slotsText(o) + '</ul>' +
        '<div data-lock-line>' + (g === 'open' ? lockLine(o) : '') + '</div>' +
        '<div class="sp-claim-error" data-card-error role="alert" hidden></div>' +
      '</div>' +
      (action ? '<div class="sp-claim-action">' + action + '</div>' : '') +
    '</article>';
  }

  /** Only the lock line and the button change while polling (no full redraw, so focus stays put). */
  function updateLockUi(id) {
    var el = q('[data-offering="' + id + '"]');
    var o = offerings.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!el || !o || group(o) !== 'open') return;
    el.querySelector('[data-lock-line]').innerHTML = lockLine(o);
    var btn = el.querySelector('[data-claim]');
    var l = locks[id], busy = l && l.locked && !l.mine;
    if (btn && !(pending && String(pending.offering.id) === String(id))) {
      btn.disabled = !!busy;
      btn.innerHTML = '<i class="bi bi-hand-index" aria-hidden="true"></i> ' + (busy ? 'Wait…' : 'Claim');
    }
  }

  function cardError(id, text) {
    var el = q('[data-offering="' + id + '"] [data-card-error]');
    if (el) { el.textContent = text || ''; el.hidden = !text; }
  }

  // ---------- Lock indicator (poll every 2 s) ----------
  function poll() {
    clearTimeout(pollTimer);
    if (tab === 'open' && !document.hidden) {
      var ids = visible().map(function (o) { return o.id; }).slice(0, 30);
      Promise.all(ids.map(function (id) {
        return shell.call('GET', '/slot-locks/status?offering_id=' + id).then(function (res) {
          if (res.ok) { locks[id] = res.data; updateLockUi(id); }
        });
      })).then(function () { pollTimer = setTimeout(poll, 2000); });
    } else {
      pollTimer = setTimeout(poll, 2000);
    }
  }

  function takeLock(id) { return shell.call('POST', '/slot-locks', { offering_id: Number(id), action: 'CLAIM' }); }
  function dropLock(id) { return shell.call('DELETE', '/slot-locks?offering_id=' + encodeURIComponent(id)); }

  // ---------- Claim / give up ----------
  function startClaim(id) {
    var o = offerings.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!o) return;
    cardError(id, '');
    var btn = q('[data-claim="' + id + '"]');
    if (btn) btn.disabled = true;
    takeLock(id).then(function (res) {
      if (!res.ok) {
        if (btn) btn.disabled = false;
        var lock = res.error.fields && res.error.fields.lock;
        if (lock) { locks[id] = Object.assign({ locked: true, mine: false }, lock); updateLockUi(id); }
        cardError(id, res.error.message || 'Could not start claiming.');
        return;
      }
      locks[id] = res.data; updateLockUi(id);
      pending = { offering: o, mode: 'claim' };
      // Keep the lock while the window is open (it expires after about 90 seconds otherwise).
      renewTimer = setInterval(function () { takeLock(id); }, 60000);
      openConfirm();
    });
  }

  function startUnclaim(id) {
    var o = offerings.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!o) return;
    pending = { offering: o, mode: 'unclaim' };
    openConfirm();
  }

  function openConfirm() {
    var o = pending.offering, claim = pending.mode === 'claim';
    q('#claim-confirm-title').textContent = claim ? 'Claim this subject?' : 'Give up this subject?';
    q('[data-confirm-body]').innerHTML =
      '<p class="mb-2"><strong>' + esc(o.subject_code) + ' · ' + esc(o.subject_title) + '</strong><br>' +
      esc(o.section_code) + ' · ' + esc(Number(o.units)) + ' units · ' + esc(o.enrolled_count) + (Number(o.enrolled_count) === 1 ? ' student' : ' students') + '</p>' +
      '<ul class="sp-claim-slots">' + slotsText(o) + '</ul>' +
      '<p class="small text-body-secondary mb-0 mt-2">' + (claim
        ? 'Its weekly classes go to your schedule, and its students and attendance become yours. Other teachers see "Claimed by" your name.'
        : 'The subject goes back to the open list so another teacher can claim it. Its weekly classes leave your schedule.') + '</p>';
    var go = q('[data-confirm-go]');
    go.textContent = claim ? 'Claim' : 'Give up';
    go.className = 'btn ' + (claim ? 'btn-primary' : 'btn-danger');
    go.disabled = false;
    q('[data-confirm-status]').textContent = '';
    q('[data-confirm-status]').className = 'me-auto small';
    confirmModal.show();
  }

  function confirmGo() {
    if (!pending) return;
    var o = pending.offering, claim = pending.mode === 'claim';
    var go = q('[data-confirm-go]');
    go.disabled = true;
    q('[data-confirm-status]').textContent = claim ? 'Claiming…' : 'Saving…';
    shell.call('POST', '/offerings/' + o.id + (claim ? '/claim' : '/unclaim')).then(function (res) {
      go.disabled = false;
      if (!res.ok) {
        if (res.error.code === 'CONFLICT') {
          // Someone else was faster: close the window, say who, and refresh the lists.
          confirmModal.hide();
          shell.notice(res.error.message || 'Someone else claimed this subject first.', 'warning');
          load();
          return;
        }
        q('[data-confirm-status]').textContent = res.error.message || 'Could not save.';
        q('[data-confirm-status]').className = 'me-auto small text-danger';
        return;
      }
      var done = pending; pending = null;
      confirmModal.hide();
      shell.notice(claim ? 'You now teach ' + o.subject_code + ' · ' + o.section_code + '.' : 'You gave up ' + o.subject_code + ' · ' + o.section_code + '.', 'success');
      if (done.mode === 'claim') { tab = 'mine'; pressTab(); }
      load();
    });
  }

  function onConfirmHidden() {
    clearInterval(renewTimer); renewTimer = null;
    if (pending && pending.mode === 'claim') {
      var id = pending.offering.id;
      dropLock(id).then(function () { locks[id] = { locked: false }; updateLockUi(id); });
    }
    if (pending && pending.mode === 'claim') {
      var btn = q('[data-claim="' + pending.offering.id + '"]');
      if (btn) btn.focus();
    }
    pending = null;
  }

  function pressTab() {
    document.querySelectorAll('[data-tab]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-tab') === tab ? 'true' : 'false'); });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    var modalEl = q('#claim-confirm');
    confirmModal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modalEl.addEventListener('hidden.bs.modal', onConfirmHidden);
    q('[data-confirm-go]').addEventListener('click', confirmGo);

    document.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () { tab = b.getAttribute('data-tab'); pressTab(); draw(); poll(); });
    });
    q('#claim-search').addEventListener('input', function (ev) { search = ev.target.value.trim(); draw(); });
    q('#claim-year').addEventListener('change', function (ev) { year = ev.target.value; draw(); });
    q('[data-list]').addEventListener('click', function (ev) {
      var c = ev.target.closest('[data-claim]'), u = ev.target.closest('[data-unclaim]');
      if (c) startClaim(c.getAttribute('data-claim'));
      if (u) startUnclaim(u.getAttribute('data-unclaim'));
    });
    // Leaving the page: give the lock back (it would expire by itself after ~90 s anyway).
    window.addEventListener('pagehide', function () {
      if (pending && pending.mode === 'claim') {
        var meta = document.querySelector('meta[name="csrf-token"]');
        fetch(base() + '/api/v1/slot-locks?offering_id=' + pending.offering.id, {
          method: 'DELETE', keepalive: true, credentials: 'same-origin',
          headers: { 'X-CSRF-Token': meta ? meta.content : '', Accept: 'application/json' },
        });
      }
    });
    load();
  });
})();
