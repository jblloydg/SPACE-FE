/**
 * SPACE — My Subjects (owner: FE-1). Page: app/Views/pages/student/subjects.php
 * ------------------------------------------------------------------
 *   - Regular weekly classes   GET /api/v1/me/schedule              -> days, times, rooms, teacher
 *   - This week                GET /api/v1/me/schedule?week_of=<today> -> online / moved this week
 * Search and the class-mode filter work in the browser (no extra calls).
 */
(function () {
  'use strict';

  var shell, S, esc;
  var cards = [];          // one per subject, built once
  var hasPage = {};
  var DAY = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  function q(sel) { return document.querySelector(sel); }
  function base() {
    var m = document.querySelector('meta[name="space-base"]');
    return m ? m.content.replace(/\/$/, '') : '';
  }

  /** "Mon, Wed · 8:00 – 10:00 AM · RM-101 (Lab)" lines, grouped by time + room + type. */
  function scheduleLines(entries) {
    var groups = {}, order = [];
    entries.forEach(function (e) {
      var key = S.range(e.start_time, e.end_time) + '|' + S.place(e) + '|' + e.slot_type;
      if (!groups[key]) { groups[key] = { days: [], time: S.range(e.start_time, e.end_time), room: S.place(e), lab: e.slot_type === 'LAB' }; order.push(key); }
      if (groups[key].days.indexOf(e.day_of_week) < 0) groups[key].days.push(e.day_of_week);
    });
    return order.map(function (k) {
      var g = groups[k];
      g.days.sort();
      return { when: g.days.map(function (d) { return DAY[d]; }).join(', ') + ' · ' + g.time + (g.lab ? ' (Lab)' : ''), room: g.room };
    });
  }

  function build(regular, week) {
    var byOffering = {};
    S.flatten(regular.days).forEach(function (e) { (byOffering[e.offering_id] = byOffering[e.offering_id] || []).push(e); });
    var weekBy = {};
    S.flatten(week ? week.days : {}).forEach(function (e) { (weekBy[e.offering_id] = weekBy[e.offering_id] || []).push(e); });

    cards = (regular.offerings || []).slice().sort(function (a, b) { return a.subject_code < b.subject_code ? -1 : 1; }).map(function (o) {
      var entries = (byOffering[o.offering_id] || []).sort(function (a, b) {
        return a.day_of_week - b.day_of_week || S.minutes(a.start_time) - S.minutes(b.start_time);
      });
      var thisWeek = weekBy[o.offering_id] || [];
      var online = thisWeek.filter(function (e) { return S.isOnline(e); });
      var teacher = (entries.filter(function (e) { return e.teacher; })[0] || {}).teacher || '';
      var nextOnline = online.filter(function (e) { return e.time_status !== 'DONE' && e.meet_link; })[0];
      return {
        o: o, teacher: teacher, lines: scheduleLines(entries),
        mode: online.length ? 'ONLINE' : 'F2F', nextOnline: nextOnline,
        changes: thisWeek.filter(function (e) { return e.status !== 'SCHEDULED' && e.status !== 'ONLINE'; }),
        text: (o.subject_code + ' ' + o.subject_title + ' ' + teacher + ' ' + o.section_code).toLowerCase(),
      };
    });
  }

  function cardHtml(c) {
    var o = c.o;
    var rooms = c.lines.map(function (l) { return l.room; }).filter(function (r, i, a) { return a.indexOf(r) === i; });
    var change = c.changes.map(function (e) {
      var day = S.parseDate(e.date).toLocaleDateString('en-US', { weekday: 'short' });
      var what = e.status === 'RELEASED' ? 'no class'
        : e.status === 'MOVED' ? 'moved to ' + S.place(e) + ', ' + S.range(e.start_time, e.end_time)
        : (e.status === 'HOLIDAY' || e.status === 'SUSPENDED') ? (e.note || S.STATUS_LABEL[e.status]) + ', no class'
        : (S.STATUS_LABEL[e.status] || e.status).toLowerCase();
      return day + ': ' + what;
    }).join(' · ');
    return '<article class="sp-subject">' +
      '<div class="sp-subject-top">' +
        '<span class="sp-code-tag">' + esc(o.subject_code) + '</span>' +
        (c.mode === 'ONLINE'
          ? '<span class="sp-chip" data-mode="ONLINE"><i class="bi bi-camera-video" aria-hidden="true"></i> Online this week</span>'
          : '<span class="sp-chip" data-mode="F2F">Face-to-face</span>') +
      '</div>' +
      '<h2 class="sp-subject-title">' + esc(o.subject_title) + '</h2>' +
      '<dl class="sp-subject-facts">' +
        '<dt>Teacher</dt><dd>' + esc(c.teacher || 'No teacher yet') + '</dd>' +
        '<dt>Section</dt><dd>' + esc(o.section_code) + '</dd>' +
        '<dt>Schedule</dt><dd>' + (c.lines.length ? c.lines.map(function (l) { return '<span class="d-block">' + esc(l.when) + '</span>'; }).join('') : 'Not set yet') + '</dd>' +
        '<dt>Room</dt><dd>' + esc(rooms.join(', ') || '—') + '</dd>' +
        '<dt>Units</dt><dd>' + esc(Number(o.units) || '—') + '</dd>' +
      '</dl>' +
      (change ? '<p class="sp-subject-change"><i class="bi bi-info-circle" aria-hidden="true"></i> This week · ' + esc(change) + '</p>' : '') +
      '<div class="sp-subject-actions">' +
        (c.nextOnline ? S.meetButton(c.nextOnline) : '') +
        (hasPage['student/schedule'] ? '<a class="btn btn-outline-secondary" href="' + esc(base() + '/student/schedule') + '">See in schedule</a>' : '') +
        (hasPage['student/attendance'] ? '<a class="btn btn-outline-secondary" href="' + esc(base() + '/student/attendance?offering=' + o.offering_id) + '">My attendance</a>' : '') +
      '</div>' +
    '</article>';
  }

  function draw() {
    var text = q('[data-search]').value.trim().toLowerCase();
    var mode = q('[data-mode]').value;
    var list = cards.filter(function (c) {
      return (mode === 'all' || c.mode === mode) && (!text || c.text.indexOf(text) >= 0);
    });
    q('[data-count]').textContent = cards.length + (cards.length === 1 ? ' subject' : ' subjects') + ' enrolled' +
      (list.length !== cards.length ? ' · showing ' + list.length : '');
    var box = q('[data-subjects]');
    if (!cards.length) {
      box.innerHTML = '<div class="sp-card"><div class="sp-empty"><i class="bi bi-journal" aria-hidden="true"></i>' +
        '<strong>No subjects yet</strong>Once your join request is confirmed, your subjects show here.' +
        (hasPage['student/join'] ? '<div class="mt-3"><a class="btn btn-primary" href="' + esc(base() + '/student/join') + '">Join a class</a></div>' : '') +
        '</div></div>';
      return;
    }
    box.innerHTML = list.length ? list.map(cardHtml).join('')
      : '<div class="sp-card"><div class="sp-empty"><i class="bi bi-search" aria-hidden="true"></i><strong>No match</strong>Try another word or "All".</div></div>';
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    S = window.SPACE && window.SPACE.schedule;
    if (!shell || !S) return;
    esc = shell.esc;
    try { JSON.parse(document.body.getAttribute('data-pages') || '[]').forEach(function (p) { hasPage[p] = true; }); } catch (e) { /* none */ }

    Promise.all([
      shell.call('GET', '/me/schedule'),
      shell.call('GET', '/me/schedule?week_of=' + S.isoDate(new Date())),
    ]).then(function (r) {
      if (!r[0].ok) {
        q('[data-subjects]').innerHTML = '<div class="alert alert-danger" role="alert">' + esc(r[0].error.message || 'Could not load your subjects.') + '</div>';
        return;
      }
      if (r[0].data.term) q('[data-term]').textContent = r[0].data.term.label;
      if (!r[1].ok) shell.notice(r[1].error.message || 'Could not load this week, so online classes are not marked.');
      build(r[0].data, r[1].ok ? r[1].data : null);
      draw();
    });
    q('[data-search]').addEventListener('input', draw);
    q('[data-mode]').addEventListener('change', draw);
  });
})();
