/**
 * SPACE — My attendance (owner: FE-1). Page: app/Views/pages/student/attendance.php
 * ------------------------------------------------------------------
 *   - Records    GET /api/v1/attendance-records?per_page=100&page=N   (all pages, newest first)
 *   - Titles     GET /api/v1/me/schedule                               (offerings: code + title)
 * Statuses: PRESENT, LATE, ABSENT, EXCUSED. "Attended" counts Present + Late.
 */
(function () {
  'use strict';

  var shell, esc;
  var records = [];
  var subjects = {};      // offering_id -> {code, title, section}
  var LABEL = { PRESENT: 'Present', LATE: 'Late', ABSENT: 'Absent', EXCUSED: 'Excused' };
  var ORDER = ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED'];

  function q(sel) { return document.querySelector(sel); }

  /** Loads every page of my records (max 10 pages = 1,000 rows, more than a term has). */
  function loadAll(page, acc) {
    return shell.call('GET', '/attendance-records?per_page=100&page=' + page).then(function (res) {
      if (!res.ok) throw new Error(res.error.message || 'Could not load your attendance.');
      acc = acc.concat(res.data || []);
      var pages = (res.meta && res.meta.total_pages) || 1;
      return page < pages && page < 10 ? loadAll(page + 1, acc) : acc;
    });
  }

  function dateText(r) {
    var p = String(r.session_date).split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var t = String(r.start_time || '').slice(0, 5);
    var timeText = '';
    if (t) {
      var h = +t.slice(0, 2), m = t.slice(3);
      timeText = ', ' + ((h % 12) || 12) + ':' + m + ' ' + (h < 12 ? 'AM' : (h === 12 && m === '00' ? 'NN' : 'PM'));
    }
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + timeText;
  }

  function subjectName(id, r) {
    var s = subjects[id];
    return s ? s.code + ' · ' + s.title : (r && r.subject_code) || 'Subject';
  }

  function drawSummary(list) {
    var by = {};
    list.forEach(function (r) {
      var b = by[r.offering_id] = by[r.offering_id] || { id: r.offering_id, total: 0, PRESENT: 0, LATE: 0, ABSENT: 0, EXCUSED: 0, r: r };
      b.total++; b[r.status] = (b[r.status] || 0) + 1;
    });
    var rows = Object.keys(by).map(function (k) { return by[k]; })
      .sort(function (a, b) { return subjectName(a.id, a.r) < subjectName(b.id, b.r) ? -1 : 1; });
    var box = q('[data-summary]');
    if (!rows.length) {
      box.innerHTML = '<div class="sp-card"><div class="sp-empty"><i class="bi bi-clipboard-check" aria-hidden="true"></i>' +
        '<strong>No attendance yet</strong>Your teachers\' roll calls and QR scans show here.</div></div>';
      return;
    }
    box.innerHTML = rows.map(function (b) {
      var attended = b.PRESENT + b.LATE;
      var pct = Math.round(attended / b.total * 100);
      return '<article class="sp-att-card">' +
        '<div class="sp-att-head"><h2 class="sp-att-title">' + esc(subjectName(b.id, b.r)) + '</h2>' +
          '<span class="sp-att-pct" title="Present + Late">' + pct + '%<small>attended</small></span></div>' +
        '<div class="sp-att-bar" role="img" aria-label="' + esc(ORDER.map(function (s) { return b[s] + ' ' + LABEL[s].toLowerCase(); }).join(', ')) + '">' +
          ORDER.map(function (s) {
            return b[s] ? '<span class="is-' + s.toLowerCase() + '" style="flex-grow:' + b[s] + '"></span>' : '';
          }).join('') + '</div>' +
        '<ul class="sp-att-counts">' + ORDER.map(function (s) {
          return '<li><span class="sp-chip" data-status="' + s + '">' + LABEL[s] + '</span> ' + b[s] + '</li>';
        }).join('') + '</ul>' +
      '</article>';
    }).join('');
  }

  function drawRecords(list) {
    var box = q('[data-records]');
    if (!list.length) { box.innerHTML = '<p class="sp-empty-line">No class days recorded yet.</p>'; return; }
    box.innerHTML = '<div class="sp-table-wrap"><table class="table sp-att-table mb-0"><thead><tr>' +
      '<th scope="col">Date</th><th scope="col">Subject</th><th scope="col">Status</th><th scope="col">Note</th><th scope="col">How</th>' +
      '</tr></thead><tbody>' + list.map(function (r) {
        return '<tr><td>' + esc(dateText(r)) + '</td>' +
          '<td>' + esc(subjects[r.offering_id] ? subjects[r.offering_id].code : r.subject_code) + '</td>' +
          '<td><span class="sp-chip" data-status="' + esc(r.status) + '">' + esc(LABEL[r.status] || r.status) + '</span></td>' +
          '<td>' + esc(r.remarks || '') + '</td>' +
          '<td>' + (r.method === 'QR' ? '<i class="bi bi-qr-code" aria-hidden="true"></i> QR scan' : 'Roll call') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function draw() {
    var only = q('[data-subject]').value;
    var list = records.filter(function (r) { return !only || String(r.offering_id) === only; });
    q('[data-count]').textContent = list.length + (list.length === 1 ? ' class day' : ' class days');
    drawSummary(list);
    drawRecords(list);
  }

  function fillSubjects() {
    var sel = q('[data-subject]');
    var ids = {};
    records.forEach(function (r) { ids[r.offering_id] = r; });
    Object.keys(subjects).forEach(function (id) { if (!ids[id]) ids[id] = null; });
    Object.keys(ids).sort(function (a, b) { return subjectName(a, ids[a]) < subjectName(b, ids[b]) ? -1 : 1; }).forEach(function (id) {
      var opt = document.createElement('option');
      opt.value = id; opt.textContent = subjectName(id, ids[id]);
      sel.appendChild(opt);
    });
    var want = new URLSearchParams(location.search).get('offering');
    if (want && sel.querySelector('option[value="' + CSS.escape(want) + '"]')) sel.value = want;
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    Promise.all([shell.call('GET', '/me/schedule'), loadAll(1, [])]).then(function (r) {
      if (r[0].ok) {
        if (r[0].data.term) q('[data-term]').textContent = r[0].data.term.label;
        (r[0].data.offerings || []).forEach(function (o) {
          subjects[o.offering_id] = { code: o.subject_code, title: o.subject_title, section: o.section_code };
        });
      }
      records = r[1];
      fillSubjects();
      draw();
    }).catch(function (err) {
      q('[data-summary]').innerHTML = '<div class="alert alert-danger" role="alert">' + esc(err.message) + '</div>';
      q('[data-records]').innerHTML = '';
    });
    q('[data-subject]').addEventListener('change', function () {
      var v = q('[data-subject]').value;
      var u = new URL(location.href);
      if (v) u.searchParams.set('offering', v); else u.searchParams.delete('offering');
      history.replaceState(null, '', u.toString());
      draw();
    });
  });
})();
