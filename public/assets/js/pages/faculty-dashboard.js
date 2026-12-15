/**
 * SPACE — Instructor dashboard (owner: FE-2). Page: app/Views/pages/faculty/dashboard.php
 * ------------------------------------------------------------------
 *   - Today's classes + reminder   GET /api/v1/me/timetable?week_of=<today>   (today's date only)
 *   - Manage a class               SPACE.classManage.open(entry, reload)       (class-manage.js)
 *   - Needs you                    GET /api/v1/join-requests?status=PENDING    (rows with can_decide)
 *                                  GET /api/v1/offerings?unclaimed=1&per_page=1 (meta.total)
 *   - My teaching load             GET /api/v1/faculty/{id}/load
 * The list reloads every 5 minutes so "Done / Next class" stays right while the page is open.
 */
(function () {
  'use strict';

  var shell, S, esc, root;
  var todayEntries = [];

  function q(sel) { return document.querySelector(sel); }
  function base() {
    var m = document.querySelector('meta[name="space-base"]');
    return m ? m.content.replace(/\/$/, '') : '';
  }
  function has(page) { return root.getAttribute('data-has-' + page) === '1'; }
  function errorBox(msg) {
    return '<div class="alert alert-danger mb-0" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ' + esc(msg) + '</div>';
  }

  // ---------- Today's classes ----------
  function loadToday() {
    var today = S.isoDate(new Date());
    return shell.call('GET', '/me/timetable?week_of=' + today).then(function (res) {
      var box = q('[data-today]');
      if (!res.ok) { box.innerHTML = errorBox(res.error.message || 'Could not load your classes.'); return null; }
      var all = S.flatten(res.data.days);
      todayEntries = all.filter(function (e) { return e.date === today; });
      var later = all.filter(function (e) { return e.date > today && !S.isOff(e); })[0];
      if (res.data.term && res.data.term.label) q('[data-load-term]').textContent = res.data.term.label;
      drawToday();
      showReminder(later);
      return todayEntries;
    });
  }

  function drawToday() {
    var box = q('[data-today]');
    if (!todayEntries.length) {
      box.innerHTML = '<div class="sp-empty"><i class="bi bi-cup-hot" aria-hidden="true"></i><strong>No classes today</strong>' +
        (has('timetable') ? 'Your whole week is under My schedule.' : '') + '</div>';
      return;
    }
    box.innerHTML = todayEntries.map(function (e, i) {
      var row = S.classRow(Object.assign({}, e, { subject_title: e.subject_title + ' · ' + e.section_code, teacher: null }));
      var button = '<button type="button" class="btn btn-outline-secondary btn-sm" data-manage="' + i + '" aria-label="Manage ' +
        esc(e.subject_code + ' ' + e.section_code) + '"><i class="bi bi-sliders" aria-hidden="true"></i> Manage</button>';
      return row.replace('<div class="sp-class-side">', '<div class="sp-class-side">' + button);
    }).join('');
  }

  /** After a change in the Manage window: reload and hand back the fresh class. */
  function reloadFor(old) {
    return loadToday().then(function (list) {
      return (list || []).filter(function (e) { return e.meeting_slot_id === old.meeting_slot_id && e.date === old.date; })[0] || null;
    });
  }

  function where(e) { return S.isOnline(e) ? 'Online via Google Meet' : 'Face-to-face in ' + S.place(e); }

  function showReminder(later) {
    var box = q('[data-reminder]');
    var held = todayEntries.filter(function (e) { return !S.isOff(e); });
    var now = held.filter(function (e) { return e.time_status === 'ONGOING'; })[0];
    var next = held.filter(function (e) { return e.time_status === 'NEXT' || e.time_status === 'UPCOMING'; })[0];
    var title, meta, quiet = false, entry = null;
    if (now) {
      entry = now;
      title = 'Teaching now: ' + now.subject_code + ' · ' + now.section_code + ' until ' + S.time(now.end_time);
      meta = where(now);
    } else if (next) {
      entry = next;
      title = 'Your next class starts at ' + S.time(next.start_time);
      meta = [next.subject_code + ' · ' + next.section_code, where(next)].join(' · ');
    } else if (later) {
      quiet = true;
      title = 'No more classes today';
      meta = 'Next: ' + S.parseDate(later.date).toLocaleDateString('en-US', { weekday: 'long' }) + ', ' + S.time(later.start_time) +
        ' · ' + later.subject_code + ' · ' + later.section_code;
    } else {
      box.hidden = true;
      return;
    }
    box.classList.toggle('is-quiet', quiet);
    q('[data-reminder-title]').textContent = title;
    q('[data-reminder-meta]').textContent = meta;
    var actions = entry ? S.meetButton(entry) : '';
    if (has('timetable')) {
      actions += '<a class="btn ' + (quiet ? 'btn-outline-secondary' : 'btn-dark') + '" href="' + esc(base() + '/faculty/timetable') + '">Open my week</a>';
    }
    q('[data-reminder-actions]').innerHTML = actions;
    box.hidden = false;
  }

  // ---------- Needs you ----------
  function loadNeeds() {
    Promise.all([
      shell.call('GET', '/join-requests?status=PENDING&per_page=100'),
      shell.call('GET', '/offerings?unclaimed=1&per_page=1'),
    ]).then(function (r) {
      var joins = r[0].ok ? (r[0].data || []).filter(function (j) { return j.can_decide; }) : null;
      var open = r[1].ok ? (r[1].meta && r[1].meta.total != null ? r[1].meta.total : (r[1].data || []).length) : null;
      var items = [];
      if (joins !== null) {
        items.push(need('person-plus', joins.length,
          joins.length === 1 ? 'student asks to join your class' : 'students ask to join your classes',
          joins.length ? (has('classes') ? base() + '/faculty/classes' : null) : null,
          'Review'));
      }
      if (open !== null) {
        items.push(need('hand-index', open,
          open === 1 ? 'subject has no teacher yet' : 'subjects have no teacher yet',
          open && has('claim') ? base() + '/faculty/claim' : null, 'Claim'));
      }
      if (joins === null && open === null) {
        q('[data-needs]').innerHTML = errorBox((r[0].error && r[0].error.message) || 'Could not check.');
        return;
      }
      q('[data-needs]').innerHTML = items.join('');
    });
  }

  function need(icon, count, text, link, action) {
    var body = '<span class="sp-need-icon' + (count ? ' is-on' : '') + '" aria-hidden="true"><i class="bi bi-' + icon + '"></i></span>' +
      '<span class="sp-need-text"><strong>' + esc(count) + '</strong> ' + esc(text) + '</span>';
    return link
      ? '<a class="sp-need" href="' + esc(link) + '">' + body + '<span class="sp-need-go">' + esc(action) + ' <i class="bi bi-chevron-right" aria-hidden="true"></i></span></a>'
      : '<div class="sp-need">' + body + '</div>';
  }

  // ---------- My teaching load ----------
  function loadLoad() {
    var id = root.getAttribute('data-teacher-id');
    shell.call('GET', '/faculty/' + encodeURIComponent(id) + '/load').then(function (res) {
      var box = q('[data-load]');
      if (!res.ok) { box.innerHTML = errorBox(res.error.message || 'Could not load your teaching load.'); return; }
      var d = res.data;
      var nums = '<div class="sp-load-nums">' +
        num(d.subject_count, d.subject_count === 1 ? 'subject' : 'subjects') +
        num(d.student_count, d.student_count === 1 ? 'student' : 'students') +
        num(d.units, 'units') + '</div>';
      var list = (d.subjects || []).length
        ? '<div class="sp-list">' + d.subjects.map(function (s) {
            return '<div class="sp-list-item"><div class="sp-list-main">' +
              '<span class="sp-list-title">' + esc(s.subject_code) + ' · ' + esc(s.section_code) + '</span>' +
              '<span class="sp-list-sub">' + esc(s.enrolled_count) + (Number(s.enrolled_count) === 1 ? ' student' : ' students') +
                ' · attendance taken ' + esc(s.sessions_taken) + (Number(s.sessions_taken) === 1 ? ' time' : ' times') + '</span>' +
              '</div></div>';
          }).join('') + '</div>'
        : '<p class="sp-empty-line">No subjects yet.' + (has('claim') ? ' <a href="' + esc(base() + '/faculty/claim') + '">Claim one</a>.' : '') + '</p>';
      box.innerHTML = nums + list;
    });
  }
  function num(value, label) {
    return '<div class="sp-load-num"><span class="sp-load-value">' + esc(value == null ? 0 : value) + '</span><span class="sp-load-label">' + esc(label) + '</span></div>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    S = window.SPACE && window.SPACE.schedule;
    root = q('[data-teacher-id]');
    if (!shell || !S || !root) return;
    esc = shell.esc;

    var label = q('[data-today-label]');
    if (label) label.textContent = 'Dashboard · ' + new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

    q('[data-today]').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-manage]');
      var e = btn && todayEntries[Number(btn.getAttribute('data-manage'))];
      if (e) window.SPACE.classManage.open(e, reloadFor);
    });

    loadToday();
    loadNeeds();
    loadLoad();
    setInterval(function () { if (!document.hidden && !document.querySelector('.modal.show')) loadToday(); }, 5 * 60 * 1000);
  });
})();
