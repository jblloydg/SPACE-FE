/**
 * SPACE — Student Home (owner: FE-1). Page: app/Views/pages/student/dashboard.php
 * ------------------------------------------------------------------
 *   - Today's classes + reminder   GET /api/v1/me/schedule?week_of=<today>   (we keep today's date only)
 *   - Subject count                same answer: data.offerings
 *   - Announcements                GET /api/v1/announcements
 * Helpers for times, chips and class rows: public/assets/js/schedule-ui.js (window.SPACE.schedule).
 * The list reloads every 5 minutes so "Done / Next class" stays right while the page is open.
 */
(function () {
  'use strict';

  var shell, S, esc;
  var hasPage = {};

  function q(sel) { return document.querySelector(sel); }

  function errorBox(msg) {
    return '<div class="alert alert-danger mb-0" role="alert"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ' + esc(msg) + '</div>';
  }

  // ---------- Header line: "Home · Monday, December 7" ----------
  function todayLabel() {
    var box = q('[data-today-label]');
    if (box) box.textContent = 'Home · ' + new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  }

  // ---------- Reminder banner ----------
  function startsIn(e) {
    var now = new Date();
    var mins = S.minutes(e.start_time) - (now.getHours() * 60 + now.getMinutes());
    if (mins <= 0 || mins > 180) return '';
    if (mins < 60) return 'starts in ' + mins + ' minute' + (mins === 1 ? '' : 's');
    var h = Math.floor(mins / 60), m = mins % 60;
    return 'starts in ' + h + ' h' + (m ? ' ' + m + ' min' : '');
  }

  function where(e) { return S.isOnline(e) ? 'Online via Google Meet' : 'Face-to-face in ' + S.place(e); }

  function showReminder(today, later) {
    var box = q('[data-reminder]');
    if (!box) return;
    var held = today.filter(function (e) { return !S.isOff(e); });
    var now = held.filter(function (e) { return e.time_status === 'ONGOING'; })[0];
    var next = held.filter(function (e) { return e.time_status === 'NEXT' || e.time_status === 'UPCOMING'; })[0];
    var title, meta, entry, quiet = false;

    if (now) {
      entry = now;
      title = 'Happening now: ' + now.subject_code + ' until ' + S.time(now.end_time);
      meta = [now.subject_title, where(now)].join(' · ');
    } else if (next) {
      entry = next;
      title = 'Class reminder: your next class starts at ' + S.time(next.start_time);
      meta = [next.subject_code, next.subject_title, where(next), startsIn(next)].filter(Boolean).join(' · ');
    } else if (later) {
      entry = later;
      quiet = true;
      var day = S.parseDate(later.date).toLocaleDateString('en-US', { weekday: 'long' });
      title = 'No more classes today';
      meta = 'Next: ' + day + ', ' + S.time(later.start_time) + ' · ' + later.subject_code + ' · ' + where(later);
    } else {
      box.hidden = true;
      return;
    }
    box.classList.toggle('is-quiet', quiet);
    q('[data-reminder-title]').textContent = title;
    q('[data-reminder-meta]').textContent = meta;
    var actions = (quiet ? '' : S.meetButton(entry));
    if (hasPage['student/schedule']) {
      actions += '<a class="btn ' + (quiet ? 'btn-outline-secondary' : 'btn-dark') + '" href="' +
        esc(base() + '/student/schedule') + '">View in schedule</a>';
    }
    q('[data-reminder-actions]').innerHTML = actions;
    box.hidden = false;
  }

  function base() {
    var m = document.querySelector('meta[name="space-base"]');
    return m ? m.content.replace(/\/$/, '') : '';
  }

  // ---------- Today's classes ----------
  function showToday(data) {
    var box = q('[data-today]');
    var todayIso = S.isoDate(new Date());
    var all = S.flatten(data.days);
    var today = all.filter(function (e) { return e.date === todayIso; });
    var later = all.filter(function (e) { return e.date > todayIso && !S.isOff(e); })[0];

    showReminder(today, later);
    showSubjectCount(data.offerings || []);

    if (!(data.offerings || []).length) {
      box.innerHTML = '<div class="sp-empty"><i class="bi bi-person-plus" aria-hidden="true"></i>' +
        '<strong>You are not in a class yet</strong>Ask to join your section, then your classes show here.' +
        (hasPage['student/join'] ? '<div class="mt-3"><a class="btn btn-primary" href="' + esc(base() + '/student/join') + '">Join a class</a></div>' : '') +
        '</div>';
      return;
    }
    if (!today.length) {
      box.innerHTML = '<div class="sp-empty"><i class="bi bi-cup-hot" aria-hidden="true"></i>' +
        '<strong>No classes today</strong>' + (later ? 'Your next class is on ' +
        esc(S.parseDate(later.date).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })) + '.' : 'Nothing else is scheduled this week.') +
        '</div>';
      return;
    }
    box.innerHTML = today.map(S.classRow).join('');
  }

  function showSubjectCount(offerings) {
    var box = q('[data-subject-count]');
    if (!box) return;
    var codes = {};
    offerings.forEach(function (o) { codes[o.subject_code] = true; });
    var n = Object.keys(codes).length;
    box.textContent = n ? n + (n === 1 ? ' subject' : ' subjects') + ' this semester' : 'No subjects yet';
  }

  function loadSchedule() {
    shell.call('GET', '/me/schedule?week_of=' + S.isoDate(new Date())).then(function (res) {
      if (!res.ok) {
        q('[data-today]').innerHTML = errorBox(res.error.message || 'Could not load your classes.');
        var c = q('[data-subject-count]'); if (c) c.textContent = '—';
        return;
      }
      showToday(res.data);
    });
  }

  // ---------- Announcements ----------
  function loadAnnouncements() {
    var box = q('[data-announcements]');
    if (!box) return;
    shell.call('GET', '/announcements').then(function (res) {
      if (!res.ok) { box.innerHTML = errorBox(res.error.message || 'Could not load announcements.'); return; }
      var list = (res.data || []).slice(0, 4);
      if (!list.length) {
        box.innerHTML = '<p class="sp-empty-line">No announcements right now.</p>';
        return;
      }
      box.innerHTML = '<div class="sp-list">' + list.map(function (a) {
        return '<article class="sp-list-item sp-announcement">' +
          '<div class="sp-list-main">' +
            '<span class="sp-list-title">' + esc(a.title) + '</span>' +
            (a.body ? '<p class="sp-announcement-body">' + esc(a.body) + '</p>' : '') +
            '<span class="sp-list-sub">' + esc(shell.when(a.published_at)) + '</span>' +
          '</div></article>';
      }).join('') + '</div>';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    S = window.SPACE && window.SPACE.schedule;
    if (!shell || !S) return;
    esc = shell.esc;
    try {
      JSON.parse(document.body.getAttribute('data-pages') || '[]').forEach(function (p) { hasPage[p] = true; });
    } catch (e) { /* no list: links stay hidden */ }
    todayLabel();
    loadSchedule();
    loadAnnouncements();
    setInterval(loadSchedule, 5 * 60 * 1000);
  });
})();
