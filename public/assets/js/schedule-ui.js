/**
 * SPACE — shared helpers for class schedules (owner: FE-1)
 * ------------------------------------------------------------------
 * Used by Student Home and Schedule of the Week (and later the mayor and teacher pages).
 * Pages load it with:  <script defer src="/assets/js/schedule-ui.js"></script>
 * and use it inside DOMContentLoaded as  window.SPACE.schedule.
 *
 * One schedule entry comes from GET /api/v1/me/schedule  (data.days.<Day>[]):
 *   subject_code, subject_title, section_code, teacher, slot_type LEC|LAB, date, start_time "08:00", end_time,
 *   room {code,name} | null, room_other, status, note, meet_link, original {room,start_time,end_time},
 *   time_status DONE | ONGOING | NEXT | UPCOMING
 * status = SCHEDULED | MOVED | ONLINE | RELEASED | WAITING_ROOM | OVERWRITTEN | HOLIDAY | SUSPENDED
 */
(function () {
  'use strict';

  /** No class is held: released by the teacher, holiday, or class suspension. */
  var OFF = { RELEASED: true, HOLIDAY: true, SUSPENDED: true };

  var STATUS_LABEL = {
    MOVED: 'Moved',
    ONLINE: 'Online',
    RELEASED: 'No class',
    WAITING_ROOM: 'Waiting for room',
    OVERWRITTEN: 'Overwritten',
    HOLIDAY: 'Holiday',
    SUSPENDED: 'Suspended',
  };
  var TIME_LABEL = { DONE: 'Done', ONGOING: 'Ongoing', NEXT: 'Next class', UPCOMING: 'Upcoming' };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** "13:30" -> { h: 1, m: "30", ap: "PM" } */
  function parts(hhmm) {
    var p = String(hhmm || '00:00').split(':');
    var h = parseInt(p[0], 10), m = p[1] || '00';
    return { h: h % 12 === 0 ? 12 : h % 12, m: m, ap: h < 12 ? 'AM' : (h === 12 && m === '00' ? 'NN' : 'PM') };
  }
  /** "13:30" -> "1:30 PM";  "12:00" -> "12:00 NN" */
  function time(hhmm) { var t = parts(hhmm); return t.h + ':' + t.m + ' ' + t.ap; }
  /** "08:00","10:00" -> "8:00 – 10:00 AM"; "11:00","13:00" -> "11:00 AM – 1:00 PM" */
  function range(a, b) {
    var x = parts(a), y = parts(b);
    if (x.ap === y.ap) return x.h + ':' + x.m + ' – ' + y.h + ':' + y.m + ' ' + y.ap;
    return x.h + ':' + x.m + ' ' + x.ap + ' – ' + y.h + ':' + y.m + ' ' + y.ap;
  }
  /** "08:00" -> 480 (minutes after midnight) */
  function minutes(hhmm) { var p = String(hhmm || '0:0').split(':'); return parseInt(p[0], 10) * 60 + parseInt(p[1] || 0, 10); }

  /** Local date as "2026-12-07" (never UTC: the Philippines is UTC+8). */
  function isoDate(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  /** "2026-12-07" -> Date at local midnight */
  function parseDate(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }

  function isOff(e) { return !!OFF[e.status]; }
  function isOnline(e) { return e.status === 'ONLINE'; }

  /** Room text: "RM-101", the typed "Others" room, or a fallback. */
  function place(e) {
    if (isOnline(e)) return 'Google Meet';
    if (e.room && e.room.code) return e.room.code;
    if (e.room_other) return e.room_other;
    return 'Room to be announced';
  }

  /** "Face-to-face · RM-101 · One S. Faculty"  (teacher never shown for a released class) */
  function meta(e, withTeacher) {
    if (e.status === 'RELEASED') return "There's no class in this hour.";
    if (e.status === 'HOLIDAY' || e.status === 'SUSPENDED') return e.note || STATUS_LABEL[e.status];
    var bits = [isOnline(e) ? 'Online via Google Meet' : 'Face-to-face · ' + place(e)];
    if (withTeacher !== false && e.teacher) bits.push(e.teacher);
    return bits.join(' · ');
  }

  /** Extra line under a class: where it moved from, overwrite record, queue message. */
  function note(e) {
    if (e.status === 'MOVED' && e.original) {
      var from = [];
      if (e.original.room && e.original.room.code && (!e.room || e.room.code !== e.original.room.code)) from.push(e.original.room.code);
      if (e.original.start_time !== e.start_time || e.original.end_time !== e.end_time) from.push(range(e.original.start_time, e.original.end_time));
      var text = from.length ? 'Moved from ' + from.join(', ') : 'Moved';
      return e.note ? text + ' · ' + e.note : text;
    }
    if (e.status === 'OVERWRITTEN' || e.status === 'WAITING_ROOM') return e.note || '';
    return '';
  }

  /** The chips for one entry: its day status (if not a plain class) and its time status. */
  function chips(e) {
    var out = '';
    if (STATUS_LABEL[e.status]) out += '<span class="sp-chip" data-status="' + esc(e.status) + '">' + esc(STATUS_LABEL[e.status]) + '</span>';
    if (!isOff(e) && TIME_LABEL[e.time_status]) {
      out += '<span class="sp-chip" data-status="' + esc(e.time_status) + '">' + esc(TIME_LABEL[e.time_status]) + '</span>';
    }
    return out;
  }

  /** Row class for the look: done (gray), next/ongoing (orange), off (dashed). */
  function rowClass(e) {
    if (isOff(e)) return 'is-off';
    if (e.time_status === 'ONGOING') return 'is-ongoing';
    if (e.time_status === 'NEXT') return 'is-next';
    if (e.time_status === 'DONE') return 'is-done';
    return '';
  }

  function meetButton(e, small) {
    if (!isOnline(e) || !e.meet_link || e.time_status === 'DONE') return '';
    return '<a class="btn btn-primary' + (small ? ' btn-sm' : '') + '" href="' + esc(e.meet_link) +
      '" target="_blank" rel="noopener noreferrer"><i class="bi bi-camera-video" aria-hidden="true"></i> Join Google Meet</a>';
  }

  /** One class as a row (Home "Today's classes", day list on phones). */
  function classRow(e) {
    var extra = note(e);
    return '<article class="sp-class ' + rowClass(e) + (isOnline(e) ? ' is-online' : '') + '">' +
      '<div class="sp-class-time">' + esc(range(e.start_time, e.end_time)) + '</div>' +
      '<div class="sp-class-body">' +
        '<span class="sp-class-title">' + esc(e.subject_code) + ' · ' + esc(e.subject_title) + '</span>' +
        '<span class="sp-class-meta">' + esc(meta(e)) + '</span>' +
        (extra ? '<span class="sp-class-note">' + esc(extra) + '</span>' : '') +
      '</div>' +
      '<div class="sp-class-side">' + chips(e) + meetButton(e) + '</div>' +
    '</article>';
  }

  /** All entries of the week in one sorted list (date, then start time). */
  function flatten(days) {
    var all = [];
    Object.keys(days || {}).forEach(function (k) { (days[k] || []).forEach(function (e) { all.push(e); }); });
    all.sort(function (a, b) { return a.date === b.date ? minutes(a.start_time) - minutes(b.start_time) : (a.date < b.date ? -1 : 1); });
    return all;
  }

  window.SPACE = window.SPACE || {};
  window.SPACE.schedule = {
    esc: esc, time: time, range: range, minutes: minutes, isoDate: isoDate, parseDate: parseDate,
    isOff: isOff, isOnline: isOnline, place: place, meta: meta, note: note, chips: chips,
    rowClass: rowClass, meetButton: meetButton, classRow: classRow, flatten: flatten,
    STATUS_LABEL: STATUS_LABEL, TIME_LABEL: TIME_LABEL,
  };
})();
