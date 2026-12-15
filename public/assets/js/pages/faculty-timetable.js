/**
 * SPACE — My schedule, teacher's timetable (owner: FE-2). Page: app/Views/pages/faculty/timetable.php
 * ------------------------------------------------------------------
 *   - Week data        GET /api/v1/me/timetable?week_of=YYYY-MM-DD   (same shape as the student's /me/schedule,
 *                      plus offerings[] with units and enrolled_count, and total_units)
 *   - Week / Day list  PUT /api/v1/me/preferences {"view": "week"|"day"}   (the back end saves the cookie)
 *   - Tap a class      SPACE.classManage.open(entry, reload)  -> turn off / on, move, online, undo
 * The chosen week is kept in the address (?week_of=…) so a reload opens the same week.
 * Shared helpers: schedule-ui.js (SPACE.schedule), schedule-grid.js (SPACE.scheduleGrid), class-manage.js.
 */
(function () {
  'use strict';

  var shell, S, G, esc;
  var weekStart = null;      // Monday of the week on screen
  var entriesById = {};      // "2026-12-14-0" -> class entry (same ids as the grid buttons)

  function q(sel) { return document.querySelector(sel); }
  function base() {
    var m = document.querySelector('meta[name="space-base"]');
    return m ? m.content.replace(/\/$/, '') : '';
  }
  function addDays(iso, n) { var d = S.parseDate(iso); d.setDate(d.getDate() + n); return S.isoDate(d); }
  function fmt(iso, opts) { return S.parseDate(iso).toLocaleDateString('en-US', opts); }

  function weekFromUrl() {
    var v = new URLSearchParams(location.search).get('week_of');
    return /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null;
  }
  function setUrl(weekOf) {
    var u = new URL(location.href);
    if (weekOf) u.searchParams.set('week_of', weekOf); else u.searchParams.delete('week_of');
    history.replaceState(null, '', u.toString());
  }

  // ---------- Load ----------
  /** Loads a week and draws it. Resolves to the week's data (or null on an error). */
  function load(weekOf) {
    var box = q('[data-week]');
    box.setAttribute('aria-busy', 'true');
    var when = weekOf || weekStart || S.isoDate(new Date());   // always send a date (see student-schedule.js)
    return shell.call('GET', '/me/timetable?week_of=' + encodeURIComponent(when)).then(function (res) {
      box.removeAttribute('aria-busy');
      if (!res.ok) {
        box.innerHTML = '<div class="alert alert-danger" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ' +
          esc(res.error.message || 'Could not load this week.') + '</div>';
        return null;
      }
      weekStart = res.data.week.start;
      draw(res.data);
      drawOfferings(res.data);
      return res.data;
    });
  }

  /** After a change in the "Manage" window: reload, then hand back the same class (fresh) to the window. */
  function reloadFor(old) {
    return load(weekStart).then(function (data) {
      if (!data) return null;
      return S.flatten(data.days).filter(function (e) {
        return e.meeting_slot_id === old.meeting_slot_id && e.date === old.date;
      })[0] || null;
    });
  }

  function draw(data) {
    var todayIso = S.isoDate(new Date());
    var all = S.flatten(data.days);
    var days = G.visibleDays(data.week.start, all);
    var isThisWeek = todayIso >= data.week.start && todayIso <= data.week.end;
    if (!isThisWeek) {
      all.forEach(function (e) { if (e.time_status === 'NEXT' || e.time_status === 'ONGOING') e.time_status = 'UPCOMING'; });
    }

    if (data.term && data.term.label) q('[data-term]').textContent = data.term.label;
    var last = days[days.length - 1];
    var sameMonth = data.week.start.slice(0, 7) === last.slice(0, 7);
    q('[data-range]').textContent = fmt(data.week.start, { month: 'short', day: 'numeric' }) + ' – ' +
      (sameMonth ? fmt(last, { day: 'numeric' }) : fmt(last, { month: 'short', day: 'numeric' }));
    var thisBtn = q('[data-week-go="0"]');
    thisBtn.disabled = isThisWeek;
    thisBtn.setAttribute('aria-pressed', isThisWeek ? 'true' : 'false');

    var msgs = [].concat(data.warnings || []);
    if (data.overlaps && data.overlaps.length) msgs.push('Two of your classes overlap this week. Check the times or ask the batch adviser.');
    q('[data-warnings]').innerHTML = msgs.map(function (m) {
      var text = typeof m === 'string' ? m : (m.message || m.note || '');
      return text ? '<div class="alert alert-warning" role="status"><i class="bi bi-exclamation-circle" aria-hidden="true"></i> ' + esc(text) + '</div>' : '';
    }).join('');

    var box = q('[data-week]');
    entriesById = {};
    if (!all.length) {
      box.innerHTML = '<div class="sp-card"><div class="sp-empty"><i class="bi bi-calendar-x" aria-hidden="true"></i>' +
        '<strong>No classes this week</strong>' +
        ((data.offerings || []).length ? 'Use the arrows to see another week.' : 'Claim a subject first; its weekly classes then show here.') +
        '</div></div>';
      return;
    }
    var g = G.grid(days, all, todayIso, { section: true });
    entriesById = g.entries;
    box.innerHTML = g.html + listHtml(days, all, todayIso);
  }

  /** Day list (phones, or "Day list" chosen). Each row has a Manage button with the grid's id. */
  function listHtml(days, all, todayIso) {
    return '<div class="sp-day-list">' + days.map(function (d) {
      var list = all.filter(function (e) { return e.date === d; });
      var isToday = d === todayIso;
      return '<section class="sp-day' + (isToday ? ' is-today' : '') + (d < todayIso ? ' is-past' : '') + '" aria-label="' + esc(fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })) + '">' +
        '<h2 class="sp-day-head">' + esc(fmt(d, { weekday: 'long' })) +
          ' <span class="sp-day-date">' + esc(fmt(d, { month: 'short', day: 'numeric' })) + '</span>' +
          (isToday ? ' <span class="sp-chip" data-status="NEXT">Today</span>' : '') + '</h2>' +
        (list.length ? list.map(function (e, n) { return teacherRow(e, d + '-' + n); }).join('') : '<p class="sp-day-empty">No classes</p>') +
      '</section>';
    }).join('') + '</div>';
  }

  /** The student's class row, with the section in the title (no teacher name: it is their own) and a Manage button. */
  function teacherRow(e, id) {
    var row = S.classRow(Object.assign({}, e, { subject_title: e.subject_title + ' · ' + e.section_code, teacher: null }));
    var button = '<button type="button" class="btn btn-outline-secondary btn-sm" data-entry="' + esc(id) + '" aria-label="Manage ' +
      esc(e.subject_code + ' ' + e.section_code + ' on ' + fmt(e.date, { weekday: 'long' })) + '"><i class="bi bi-sliders" aria-hidden="true"></i> Manage</button>';
    return row.replace('<div class="sp-class-side">', '<div class="sp-class-side">' + button);
  }

  // ---------- My subjects this term ----------
  function drawOfferings(data) {
    var list = data.offerings || [];
    var students = list.reduce(function (n, o) { return n + (Number(o.enrolled_count) || 0); }, 0);
    q('[data-load-total]').textContent = list.length
      ? list.length + (list.length === 1 ? ' subject' : ' subjects') + ' · ' + (data.total_units || 0) + ' units · ' + students + (students === 1 ? ' student' : ' students')
      : '';
    q('[data-offerings]').innerHTML = list.length
      ? '<div class="sp-list">' + list.map(function (o) {
          return '<div class="sp-list-item"><div class="sp-list-main">' +
            '<span class="sp-list-title">' + esc(o.subject_code) + ' · ' + esc(o.subject_title) + '</span>' +
            '<span class="sp-list-sub">' + esc(o.section_code) + ' · ' + esc(o.units) + ' units · ' + esc(o.enrolled_count) +
              (Number(o.enrolled_count) === 1 ? ' student' : ' students') + '</span></div>' +
            '<a class="btn btn-outline-secondary btn-sm" href="' + esc(base() + '/faculty/slots?offering=' + o.offering_id) + '">Class times</a></div>';
        }).join('') + '</div>'
      : '<p class="sp-empty-line">You have no subjects yet. Claim one under <strong>Claim subjects</strong>.</p>';
  }

  // ---------- Controls ----------
  function initControls() {
    document.querySelectorAll('[data-week-go]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var step = parseInt(btn.getAttribute('data-week-go'), 10);
        var target = step === 0 || !weekStart ? S.isoDate(new Date()) : addDays(weekStart, step * 7);
        setUrl(step === 0 ? null : target);
        weekStart = null;
        load(target);
      });
    });

    q('[data-week]').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-entry]');
      var e = btn && entriesById[btn.getAttribute('data-entry')];
      if (e) window.SPACE.classManage.open(e, reloadFor);
    });

    document.querySelectorAll('.sp-view-switch [data-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var view = btn.getAttribute('data-view');
        q('[data-week]').setAttribute('data-view', view);
        document.querySelectorAll('.sp-view-switch [data-view]').forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        shell.call('PUT', '/me/preferences', { view: view }).then(function (res) {
          if (!res.ok) shell.notice(res.error.message || 'Could not save your view.');
        });
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    S = window.SPACE && window.SPACE.schedule;
    G = window.SPACE && window.SPACE.scheduleGrid;
    if (!shell || !S || !G) return;
    esc = shell.esc;
    initControls();
    load(weekFromUrl());
  });
})();
