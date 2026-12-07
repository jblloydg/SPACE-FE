/**
 * SPACE — Schedule of the Week (owner: FE-1). Page: app/Views/pages/student/schedule.php
 * ------------------------------------------------------------------
 *   - Week data        GET /api/v1/me/schedule?week_of=YYYY-MM-DD   (today's date = this week)
 *   - Week / Day list  PUT /api/v1/me/preferences {"view": "week"|"day"}   (the back end saves the cookie)
 * The chosen week is kept in the address (?week_of=…) so a link or a reload opens the same week.
 * Grid: one row = 15 minutes (the school's time grid), one column = one day.
 * Helpers for times, chips and rows: public/assets/js/schedule-ui.js (window.SPACE.schedule).
 * Download (wallpaper / PDF / week picture): public/assets/js/schedule-export.js (window.SPACE.scheduleExport).
 */
(function () {
  'use strict';

  var shell, S, esc;
  var weekStart = null;      // "2026-12-07" (Monday of the week on screen)
  var entriesById = {};      // grid button -> entry, for the details window
  var lastData = null;

  var DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function q(sel) { return document.querySelector(sel); }
  function addDays(iso, n) { var d = S.parseDate(iso); d.setDate(d.getDate() + n); return S.isoDate(d); }
  function fmt(iso, opts) { return S.parseDate(iso).toLocaleDateString('en-US', opts); }

  // ---------- Address bar: ?week_of= ----------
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
  function load(weekOf) {
    var box = q('[data-week]');
    box.setAttribute('aria-busy', 'true');
    // Always send a date: without week_of the API answers the plain weekly pattern (no dates, no statuses).
    var when = weekOf || S.isoDate(new Date());
    shell.call('GET', '/me/schedule?week_of=' + encodeURIComponent(when)).then(function (res) {
      box.removeAttribute('aria-busy');
      if (!res.ok) {
        box.innerHTML = '<div class="alert alert-danger" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ' +
          esc(res.error.message || 'Could not load this week.') + '</div>';
        q('[data-modes]').innerHTML = '';
        return;
      }
      lastData = res.data;
      weekStart = res.data.week.start;
      draw(res.data);
    });
  }

  function draw(data) {
    var todayIso = S.isoDate(new Date());
    var all = S.flatten(data.days);
    var days = visibleDays(data.week.start, all);
    var isThisWeek = todayIso >= data.week.start && todayIso <= data.week.end;
    // The API marks the first class of ANY week as "NEXT". Only this week's next class is really next,
    // so in other weeks it is shown as a plain upcoming class.
    if (!isThisWeek) {
      all.forEach(function (e) { if (e.time_status === 'NEXT' || e.time_status === 'ONGOING') e.time_status = 'UPCOMING'; });
    }

    // Header: term + date range; "This week" button only matters for other weeks.
    if (data.term && data.term.label) q('[data-term]').textContent = data.term.label;
    var last = days[days.length - 1];
    var sameMonth = data.week.start.slice(0, 7) === last.slice(0, 7);
    q('[data-range]').textContent = fmt(data.week.start, { month: 'short', day: 'numeric' }) + ' – ' +
      (sameMonth ? fmt(last, { day: 'numeric' }) : fmt(last, { month: 'short', day: 'numeric' })) +
      (data.week.start.slice(0, 4) !== String(new Date().getFullYear()) ? ', ' + data.week.start.slice(0, 4) : '');
    var thisBtn = q('[data-week-go="0"]');
    thisBtn.disabled = isThisWeek;
    thisBtn.setAttribute('aria-pressed', isThisWeek ? 'true' : 'false');

    drawWarnings(data);

    var box = q('[data-week]');
    entriesById = {};
    if (!all.length) {
      box.innerHTML = '<div class="sp-card"><div class="sp-empty"><i class="bi bi-calendar-x" aria-hidden="true"></i>' +
        '<strong>No classes this week</strong>' +
        ((data.offerings || []).length ? 'Use the arrows to see another week.' : 'You are not in a class yet. Ask to join your section first.') +
        '</div></div>';
    } else {
      box.innerHTML = gridHtml(days, all, todayIso) + listHtml(days, all, todayIso);
    }
    drawModes(all);
  }

  /** Monday to Saturday; Sunday too when a class falls on it. */
  function visibleDays(start, all) {
    var out = [];
    for (var i = 0; i < 6; i++) out.push(addDays(start, i));
    var sunday = addDays(start, 6);
    if (all.some(function (e) { return e.date === sunday; })) out.push(sunday);
    return out;
  }

  function drawWarnings(data) {
    var msgs = [].concat(data.warnings || [], data.overlaps && data.overlaps.length ? ['Some of your classes overlap this week. Ask your adviser which one to attend.'] : []);
    q('[data-warnings]').innerHTML = msgs.map(function (m) {
      var text = typeof m === 'string' ? m : (m.message || m.note || '');
      return text ? '<div class="alert alert-warning" role="status"><i class="bi bi-exclamation-circle" aria-hidden="true"></i> ' + esc(text) + '</div>' : '';
    }).join('');
  }

  // ---------- Week grid ----------
  function blockClass(e) {
    if (S.isOff(e)) return 'is-off';
    if (e.time_status === 'ONGOING') return 'is-ongoing';
    if (e.time_status === 'NEXT') return 'is-next';
    if (e.time_status === 'DONE') return 'is-done';
    if (e.status === 'OVERWRITTEN') return 'is-alert';
    if (e.status === 'MOVED' || e.status === 'WAITING_ROOM') return 'is-moved';
    return S.isOnline(e) ? 'is-online' : 'is-f2f';
  }

  /** Classes that overlap on one day sit side by side (lane 0, 1, …). */
  function lanes(list) {
    var ends = [];
    list.forEach(function (e) {
      var s = S.minutes(e.start_time), lane = 0;
      while (ends[lane] !== undefined && ends[lane] > s) lane++;
      ends[lane] = S.minutes(e.end_time);
      e._lane = lane;
    });
    // Every class in a cluster gets the same lane count.
    list.forEach(function (e) {
      var s = S.minutes(e.start_time), f = S.minutes(e.end_time);
      e._lanes = 1 + Math.max.apply(null, list.filter(function (o) {
        return S.minutes(o.start_time) < f && S.minutes(o.end_time) > s;
      }).map(function (o) { return o._lane; }));
    });
  }

  function gridHtml(days, all, todayIso) {
    var first = Math.min.apply(null, all.map(function (e) { return S.minutes(e.start_time); }));
    var lastEnd = Math.max.apply(null, all.map(function (e) { return S.minutes(e.end_time); }));
    var startH = Math.min(7, Math.floor(first / 60));
    var endH = Math.max(17, Math.ceil(lastEnd / 60));
    var rows = (endH - startH) * 4;                    // 15-minute rows
    var row = function (hhmm) { return 2 + Math.round((S.minutes(hhmm) - startH * 60) / 15); };

    var html = '<div class="sp-week-grid-wrap"><div class="sp-week-grid" style="--days:' +
      days.length + ';--rows:' + rows + '">';

    // Day headers
    html += '<div class="sp-wk-corner" aria-hidden="true"></div>';
    days.forEach(function (d, i) {
      var isToday = d === todayIso;
      html += '<div class="sp-wk-day' + (isToday ? ' is-today' : '') + '" style="grid-column:' + (i + 2) + '">' +
        '<span class="sp-wk-day-name">' + DAY_SHORT[S.parseDate(d).getDay()] + (isToday ? ' · Today' : '') + '</span>' +
        '<span class="sp-wk-day-date">' + esc(fmt(d, { month: 'short', day: 'numeric' })) + '</span></div>';
    });

    // Hour labels and background cells (one per hour per day)
    for (var h = startH; h < endH; h++) {
      var r = 2 + (h - startH) * 4;
      html += '<div class="sp-wk-hour" style="grid-row:' + r + ' / span 4">' + esc(S.time(String(h).padStart(2, '0') + ':00').replace(':00 ', ' ')) + '</div>';
      days.forEach(function (d, i) {
        html += '<div class="sp-wk-cell' + (d === todayIso ? ' is-today' : '') + '" aria-hidden="true" style="grid-row:' + r + ' / span 4;grid-column:' + (i + 2) + '"></div>';
      });
    }

    // Classes
    days.forEach(function (d, i) {
      var list = all.filter(function (e) { return e.date === d; });
      lanes(list);
      list.forEach(function (e, n) {
        var id = d + '-' + n;
        entriesById[id] = e;
        var top = e.time_status === 'ONGOING' && !S.isOff(e) ? 'Now' : (e.time_status === 'NEXT' && !S.isOff(e) ? 'Next' : '');
        var second = S.isOff(e) ? (e.status === 'RELEASED' ? 'No class' : (e.note || S.STATUS_LABEL[e.status]))
          : (S.isOnline(e) ? 'Online · Google Meet' : 'Face-to-face · ' + S.place(e));
        var third = S.isOff(e) ? S.range(e.start_time, e.end_time)
          : (e.time_status === 'DONE' ? 'Done' : (S.STATUS_LABEL[e.status] && e.status !== 'ONLINE' ? S.STATUS_LABEL[e.status] + ' · ' : '') + S.range(e.start_time, e.end_time));
        var label = e.subject_code + ', ' + fmt(d, { weekday: 'long' }) + ' ' + S.range(e.start_time, e.end_time) + '. ' + S.meta(e) +
          (S.note(e) ? '. ' + S.note(e) : '') + (top ? '. ' + (top === 'Now' ? 'Happening now' : 'Next class') : '');
        // Short classes (1 hour or less) get two lines: code + flag, then where · when.
        var short = S.minutes(e.end_time) - S.minutes(e.start_time) <= 60;
        if (short) {
          second = S.isOff(e) ? second : (S.isOnline(e) ? 'Online' : S.place(e)) + ' · ' + third;
          if (S.isOff(e)) second += ' · ' + third;
          third = '';
        }
        html += '<button type="button" class="sp-wk-block ' + blockClass(e) + (short ? ' is-short' : '') + '" data-entry="' + esc(id) + '"' +
          ' aria-label="' + esc(label) + '" title="' + esc(label) + '"' +
          ' style="grid-column:' + (i + 2) + ';grid-row:' + row(e.start_time) + ' / ' + row(e.end_time) +
          (e._lanes > 1 ? ';--lane:' + e._lane + ';--lanes:' + e._lanes : '') + '">' +
          '<span class="sp-wk-code">' + esc(e.subject_code) + (e.slot_type === 'LAB' ? ' <small>Lab</small>' : '') +
            (top ? ' <span class="sp-wk-flag">' + top + '</span>' : '') + '</span>' +
          '<span class="sp-wk-line">' + esc(second) + '</span>' +
          (third ? '<span class="sp-wk-line">' + esc(third) + '</span>' : '') +
          '</button>';
      });
    });

    return html + '</div></div>';
  }

  // ---------- Day list (phones, or "Day list" chosen) ----------
  function listHtml(days, all, todayIso) {
    return '<div class="sp-day-list">' + days.map(function (d) {
      var list = all.filter(function (e) { return e.date === d; });
      var isToday = d === todayIso;
      return '<section class="sp-day' + (isToday ? ' is-today' : '') + (d < todayIso ? ' is-past' : '') + '" aria-label="' + esc(fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })) + '">' +
        '<h2 class="sp-day-head">' + esc(fmt(d, { weekday: 'long' })) +
          ' <span class="sp-day-date">' + esc(fmt(d, { month: 'short', day: 'numeric' })) + '</span>' +
          (isToday ? ' <span class="sp-chip" data-status="NEXT">Today</span>' : '') + '</h2>' +
        (list.length ? list.map(S.classRow).join('') : '<p class="sp-day-empty">No classes</p>') +
      '</section>';
    }).join('') + '</div>';
  }

  // ---------- Details window ----------
  function openDetail(e) {
    var rows = [
      ['When', fmt(e.date, { weekday: 'long', month: 'long', day: 'numeric' }) + ', ' + S.range(e.start_time, e.end_time)],
      ['Subject', e.subject_title + (e.units ? ' (' + e.units + ' units)' : '')],
      ['Section', e.section_code + ' · ' + (e.slot_type === 'LAB' ? 'Laboratory' : 'Lecture')],
    ];
    if (e.status === 'RELEASED') rows.push(['Status', "There's no class in this hour."]);
    else if (e.status === 'HOLIDAY' || e.status === 'SUSPENDED') rows.push(['Status', (e.note || '') + (e.note ? ' · ' : '') + 'No class']);
    else {
      rows.push(['Where', S.isOnline(e) ? 'Online via Google Meet' : 'Face-to-face · ' + (e.room ? e.room.code + (e.room.name && e.room.name !== e.room.code ? ' (' + e.room.name + ')' : '') : S.place(e))]);
      if (e.teacher) rows.push(['Teacher', e.teacher]);
      if (S.note(e)) rows.push(['Note', S.note(e)]);
    }
    q('#class-detail-title').textContent = e.subject_code;
    q('[data-detail-body]').innerHTML =
      '<div class="sp-detail-chips">' + S.chips(e) + '</div>' +
      '<dl class="sp-detail">' + rows.map(function (r) {
        return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>';
      }).join('') + '</dl>' +
      (S.meetButton(e) ? '<div class="mt-3">' + S.meetButton(e) + '</div>' : '');
    if (window.bootstrap) window.bootstrap.Modal.getOrCreateInstance(q('#class-detail')).show();
  }

  // ---------- Subjects by class mode ----------
  function drawModes(all) {
    var groups = { F2F: {}, ONLINE: {} };
    all.forEach(function (e) {
      if (S.isOff(e)) return;
      var mode = S.isOnline(e) ? 'ONLINE' : 'F2F';
      var g = groups[mode][e.offering_id] = groups[mode][e.offering_id] ||
        { code: e.subject_code, title: e.subject_title, parts: {}, order: [], link: null };
      var key = S.range(e.start_time, e.end_time) + ' · ' + S.place(e);
      if (!g.parts[key]) { g.parts[key] = []; g.order.push(key); }
      var day = DAY_SHORT[S.parseDate(e.date).getDay()];
      if (g.parts[key].indexOf(day) < 0) g.parts[key].push(day);
      if (e.meet_link) g.link = e.meet_link;
    });

    function card(mode, title, icon, emptyText) {
      var list = Object.keys(groups[mode]).map(function (k) { return groups[mode][k]; })
        .sort(function (a, b) { return a.code < b.code ? -1 : 1; });
      return '<section class="sp-card sp-mode-card is-' + mode.toLowerCase() + '">' +
        '<div class="sp-card-head"><h3><i class="bi ' + icon + '" aria-hidden="true"></i> ' + title + '</h3>' +
        '<span class="sp-hint">' + list.length + (list.length === 1 ? ' subject' : ' subjects') + '</span></div>' +
        (list.length ? '<div class="sp-list">' + list.map(function (g) {
          var when = g.order.map(function (k) { return g.parts[k].join(', ') + ' · ' + k; }).join('; ');
          return '<div class="sp-list-item"><div class="sp-list-main">' +
            '<span class="sp-list-title">' + esc(g.code) + ' · ' + esc(g.title) + '</span>' +
            '<span class="sp-list-sub">' + esc(when) + '</span></div>' +
            (g.link ? '<a class="btn btn-outline-secondary btn-sm" href="' + esc(g.link) + '" target="_blank" rel="noopener noreferrer">Meet link</a>' : '') +
            '</div>';
        }).join('') + '</div>' : '<p class="sp-empty-line">' + emptyText + '</p>') +
      '</section>';
    }

    q('[data-modes]').innerHTML =
      card('F2F', 'Face-to-face', 'bi-door-open', 'No face-to-face classes this week.') +
      card('ONLINE', 'Online', 'bi-camera-video', 'No online classes this week.');
  }

  // ---------- Controls ----------
  function initControls() {
    document.querySelectorAll('[data-week-go]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var step = parseInt(btn.getAttribute('data-week-go'), 10);
        var target = step === 0 || !weekStart ? null : addDays(weekStart, step * 7);
        setUrl(target);
        load(target);
      });
    });

    q('[data-week]').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-entry]');
      if (btn && entriesById[btn.getAttribute('data-entry')]) openDetail(entriesById[btn.getAttribute('data-entry')]);
    });

    // Week / Day list: change the page at once, then save the choice (cookie, set by the back end).
    document.querySelectorAll('[data-view]').forEach(function (btn) {
      if (btn.closest('.sp-view-switch') === null) return;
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

  // ---------- Download (picture / PDF of the regular weekly classes) ----------
  function initDownload() {
    var box = q('[data-download]');
    if (!box || !window.SPACE.scheduleExport) return;
    var who = { name: box.getAttribute('data-name'), student_id: box.getAttribute('data-student-id') };
    var toggle = box.querySelector('.dropdown-toggle');
    var regular = null;   // GET /me/schedule (no week_of) answer, loaded once

    function loadRegular() {
      if (regular) return Promise.resolve(regular);
      // Without week_of the API answers the regular weekly classes (no one-day changes).
      return shell.call('GET', '/me/schedule').then(function (res) {
        if (!res.ok) throw new Error(res.error.message || 'Could not load your schedule.');
        regular = res.data;
        return regular;
      });
    }

    // Wallpaper window: colour buttons redraw the preview; "Download wallpaper" saves it.
    var style = 'lavender';
    var preview = q('[data-wallpaper-preview]');
    function drawPreview() {
      return loadRegular().then(function (data) { return window.SPACE.scheduleExport.preview(preview, data, style); })
        .catch(function (err) { shell.notice(err && err.message ? err.message : 'Could not draw the preview.'); });
    }
    document.querySelectorAll('[data-style]').forEach(function (b) {
      b.addEventListener('click', function () {
        style = b.getAttribute('data-style');
        document.querySelectorAll('[data-style]').forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        drawPreview();
      });
    });
    q('[data-wallpaper-save]').addEventListener('click', function () {
      var btn = this;
      btn.disabled = true;
      loadRegular().then(function (data) { return window.SPACE.scheduleExport.wallpaper(data, who, style); })
        .then(function () { shell.notice('Wallpaper saved. Check your Downloads folder.', 'success'); })
        .catch(function (err) { shell.notice(err && err.message ? err.message : 'Could not make the wallpaper.'); })
        .then(function () { btn.disabled = false; });
    });

    box.addEventListener('click', function (ev) {
      var item = ev.target.closest('[data-export]');
      if (!item) return;
      var kind = item.getAttribute('data-export');
      if (kind === 'wallpaper') {
        window.bootstrap.Modal.getOrCreateInstance(q('#wallpaper-modal')).show();
        drawPreview();
        return;
      }
      var label = toggle.innerHTML;
      toggle.disabled = true;
      toggle.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Preparing…';
      loadRegular().then(function (data) {
        return window.SPACE.scheduleExport[kind](data, who);
      }).then(function () {
        shell.notice('Download ready. Check your Downloads folder.', 'success');
      }).catch(function (err) {
        shell.notice(err && err.message ? err.message : 'Could not make the file.');
      }).then(function () {
        toggle.disabled = false;
        toggle.innerHTML = label;
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    S = window.SPACE && window.SPACE.schedule;
    if (!shell || !S) return;
    esc = shell.esc;
    initControls();
    initDownload();
    load(weekFromUrl());
    // Keep Done / Next right while the page stays open.
    setInterval(function () { if (lastData) load(weekFromUrl()); }, 5 * 60 * 1000);
  });
})();
