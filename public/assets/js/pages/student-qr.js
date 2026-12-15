/**
 * SPACE — My QR (owner: FE-1). Page: app/Views/pages/student/qr.php
 * ------------------------------------------------------------------
 *   - GET  /api/v1/me/qr        -> data.payload = "SPACE-QR:…" (drawn here with window.qrcode)
 *   - POST /api/v1/me/qr/reset  -> new payload; the old QR stops working
 * The screen is kept awake while the QR shows (when the phone allows it), so it doesn't dim during scanning.
 */
(function () {
  'use strict';

  var shell, wake = null;

  function draw(payload) {
    var box = document.querySelector('[data-qr]');
    if (!window.qrcode) { box.innerHTML = '<div class="alert alert-danger">The QR tool did not load. Reload the page.</div>'; return; }
    var qr = window.qrcode(0, 'M');
    qr.addData(payload);
    qr.make();
    box.innerHTML = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
    var svg = box.querySelector('svg');
    if (svg) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Your attendance QR code'); }
  }

  function load() {
    shell.call('GET', '/me/qr').then(function (res) {
      if (!res.ok) {
        document.querySelector('[data-qr]').innerHTML = '<div class="alert alert-danger" role="alert">' + shell.esc(res.error.message || 'Could not load your QR.') + '</div>';
        return;
      }
      draw(res.data.payload);
    });
  }

  function keepAwake() {
    if (!('wakeLock' in navigator)) return;
    navigator.wakeLock.request('screen').then(function (lock) { wake = lock; }).catch(function () { /* not allowed: fine */ });
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    load();
    keepAwake();
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && !wake) keepAwake(); });

    document.querySelector('[data-qr-reset]').addEventListener('click', function () {
      if (!window.confirm('Make a new QR? Your old QR will stop working.')) return;
      var btn = this;
      btn.disabled = true;
      shell.call('POST', '/me/qr/reset').then(function (res) {
        btn.disabled = false;
        if (!res.ok) { shell.notice(res.error.message || 'Could not make a new QR.'); return; }
        draw(res.data.payload);
        shell.notice('New QR made. The old one no longer works.', 'success');
      });
    });
  });
})();
