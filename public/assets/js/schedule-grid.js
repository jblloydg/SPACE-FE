/**
 * SPACE — shared week grid for class schedules (owner: FE-1)
 * ------------------------------------------------------------------
 * Used by Schedule of the Week (student) and My profile (student schedule or teacher timetable).
 *   G = window.SPACE.scheduleGrid
 *   G.visibleDays(weekStart, entries)       -> ["2026-12-07", … Saturday] (+ Sunday when a class falls on it)
 *   G.grid(days, entries, todayIso, opts)   -> { html, entries }  (one row = 15 minutes, one column = one day;
 *                                              opts.section = also show the section code, for teachers;
 *                                              every class is a <button data-entry="…"> for the details window)
 *   G.openDetail(entry)                     -> fills and opens the #class-detail window (the page prints it)
 * Needs schedule-ui.js (window.SPACE.schedule) loaded first.
 */
(function () {
  'use strict';

  var S = window.SPACE && window.SPACE.schedule;
  var DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function esc(v) { return S.esc(v); }
  function q(sel) { return document.querySelector(sel); }
  function addDays(iso, n) { var d = S.parseDate(iso); d.setDate(d.getDate() + n); return S.isoDate(d); }
  function fmt(iso, opts) { return S.parseDate(iso).toLocaleDateString('en-US', opts); }

  /** Monday to Saturday; Sunday too when a class falls on it. */
  function visibleDays(start, all) {
    var out = [];
    for (var i = 0; i < 6; i++) out.push(addDays(start, i));
    var sunday = addDays(start, 6);
    if (all.some(function (e) { return e.date === sunday; })) out.push(sunday);
    return out;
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

  function grid(days, all, todayIso, opts) {
    opts = opts || {};
    var entries = {};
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
        entries[id] = e;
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
          '<span class="sp-wk-code">' + esc(e.subject_code + (opts.section && e.section_code ? ' · ' + e.section_code : '')) + (e.slot_type === 'LAB' ? ' <small>Lab</small>' : '') +
            (top ? ' <span class="sp-wk-flag">' + top + '</span>' : '') + '</span>' +
          '<span class="sp-wk-line">' + esc(second) + '</span>' +
          (third ? '<span class="sp-wk-line">' + esc(third) + '</span>' : '') +
          '</button>';
      });
    });

    return { html: html + '</div></div>', entries: entries };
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

  window.SPACE = window.SPACE || {};
  window.SPACE.scheduleGrid = { visibleDays: visibleDays, grid: grid, openDetail: openDetail };
})();
