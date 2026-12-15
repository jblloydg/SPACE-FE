/**
 * SPACE — Account settings (owner: FE-1). Page: app/Views/pages/app/settings.php
 * ------------------------------------------------------------------
 *   - Theme / view   PUT  /api/v1/me/preferences {"theme"} | {"view"}   (the back end writes the cookies)
 *                    The theme goes through the header's theme menu, so the page changes colour at once.
 *   - Recent rooms   GET  /api/v1/me (preferences.last_viewed_rooms) + GET /api/v1/rooms for the names
 *   - My QR          GET  /api/v1/me/qr, POST /api/v1/me/qr/reset (drawn here with window.qrcode)
 */
(function () {
  'use strict';

  var shell, esc;

  function q(sel) { return document.querySelector(sel); }
  function base() { var m = document.querySelector('meta[name="space-base"]'); return m ? m.content.replace(/\/$/, '') : ''; }

  function initPrefs() {
    document.querySelectorAll('[data-pref]').forEach(function (group) {
      var key = group.getAttribute('data-pref');
      group.addEventListener('click', function (event) {
        var btn = event.target.closest('button[data-value]');
        if (!btn || btn.getAttribute('aria-pressed') === 'true') return;
        var before = group.querySelector('[aria-pressed="true"]');
        var press = function (b) { group.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); };
        press(btn);
        var value = btn.getAttribute('data-value');
        if (key === 'theme') {
          var themeBtn = document.querySelector('[data-theme-choice="' + value + '"]');
          if (themeBtn) { themeBtn.click(); shell.notice('Theme saved.', 'success'); return; }
        }
        var body = {}; body[key] = value;
        shell.call('PUT', '/me/preferences', body).then(function (res) {
          if (!res.ok) { press(before); shell.notice(res.error.message || 'Could not save.'); }
          else shell.notice('Saved.', 'success');
        });
      });
    });
  }

  function loadRecent() {
    var box = q('[data-recent]');
    Promise.all([shell.call('GET', '/me'), shell.call('GET', '/rooms?per_page=100')]).then(function (r) {
      if (!r[0].ok) { box.innerHTML = '<div class="alert alert-danger mb-0">' + esc(r[0].error.message || 'Could not load.') + '</div>'; return; }
      var ids = (r[0].data.preferences && r[0].data.preferences.last_viewed_rooms) || [];
      var byId = {};
      (r[1].ok ? r[1].data : []).forEach(function (room) { byId[room.id] = room; });
      if (!ids.length) {
        box.innerHTML = '<p class="sp-empty-line">None yet. Rooms you open in <a href="' + esc(base() + '/app/rooms') + '">Find a free room</a> show here.</p>';
        return;
      }
      box.innerHTML = '<div class="sp-recent-list">' + ids.map(function (id) {
        var room = byId[id];
        return '<a class="sp-recent-chip" href="' + esc(base() + '/app/room?id=' + id) + '">' + esc(room ? room.code + ' · ' + room.name : 'Room ' + id) + '</a>';
      }).join('') + '</div>';
    });
  }

  function drawQr(payload) {
    var box = q('[data-qr]');
    if (!window.qrcode) { box.innerHTML = '<div class="alert alert-danger mb-0">The QR tool did not load. Reload the page.</div>'; return; }
    var qr = window.qrcode(0, 'M');
    qr.addData(payload); qr.make();
    box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
    var svg = box.querySelector('svg');
    if (svg) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Your attendance QR code'); }
  }

  function initQr() {
    shell.call('GET', '/me/qr').then(function (res) {
      if (!res.ok) { q('[data-qr]').innerHTML = '<div class="alert alert-danger mb-0">' + esc(res.error.message || 'Could not load your QR.') + '</div>'; return; }
      drawQr(res.data.payload);
    });
    q('[data-qr-reset]').addEventListener('click', function () {
      if (!window.confirm('Make a new QR? Your old QR will stop working.')) return;
      var btn = this; btn.disabled = true;
      shell.call('POST', '/me/qr/reset').then(function (res) {
        btn.disabled = false;
        if (!res.ok) { shell.notice(res.error.message || 'Could not make a new QR.'); return; }
        drawQr(res.data.payload);
        shell.notice('New QR made. The old one no longer works.', 'success');
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    initPrefs();
    loadRecent();
    initQr();
  });
})();
