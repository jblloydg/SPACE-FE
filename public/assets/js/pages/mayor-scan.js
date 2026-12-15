/**
 * SPACE — Mayor: Scan QR (owner: FE-1). Page: app/Views/pages/mayor/scan.php
 * ------------------------------------------------------------------
 *   - GET  /api/v1/attendance-sessions/qr-open           classes where the teacher allows mayor scanning
 *   - POST /api/v1/attendance-sessions/{id}/scan {"qr"}   -> {"scanned":"First M. Last","status":"PRESENT|LATE"}
 * Reading: BarcodeDetector (built into many phones) or window.jsQR (public/assets/vendor/jsqr, Apache-2.0).
 * Only the last scanned name is shown, never a list (the mayor must not see the class list).
 */
(function () {
  'use strict';

  var shell, esc;
  var sessionId = null;
  var stream = null, detector = null, looping = false, lastRun = 0;
  var canvas = document.createElement('canvas');
  var lastCode = '', lastAt = 0, sending = false, count = 0;
  var STATUS = { PRESENT: 'Present', LATE: 'Late', ABSENT: 'Absent', EXCUSED: 'Excused' };

  function q(sel) { return document.querySelector(sel); }
  function timeText(t) {
    t = String(t || '').slice(0, 5);
    if (!t) return '';
    var h = +t.slice(0, 2), m = t.slice(3);
    return ((h % 12) || 12) + ':' + m + ' ' + (h < 12 ? 'AM' : (h === 12 && m === '00' ? 'NN' : 'PM'));
  }

  // ---------- 1. classes open for scanning ----------
  function loadSessions() {
    var box = q('[data-sessions]');
    box.innerHTML = '<p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Looking for classes open for scanning…</p>';
    shell.call('GET', '/attendance-sessions/qr-open').then(function (res) {
      if (!res.ok) { box.innerHTML = '<div class="alert alert-danger" role="alert">' + esc(res.error.message || 'Could not load classes.') + '</div>'; return; }
      var list = res.data || [];
      if (!list.some(function (s) { return String(s.id) === String(sessionId); })) { sessionId = null; stopCamera(); }
      if (!list.length) {
        q('[data-scanner]').hidden = true;
        box.innerHTML = '<div class="sp-empty"><i class="bi bi-qr-code" aria-hidden="true"></i><strong>No class is open for scanning</strong>' +
          'The teacher turns this on during class (QR mode "Teacher + mayor"). Tap Refresh after they do.</div>';
        return;
      }
      if (list.length === 1) sessionId = list[0].id;
      box.innerHTML = '<div class="sp-pick" role="group" aria-label="Classes open for scanning">' + list.map(function (s) {
        var p = String(s.session_date).split('-');
        var day = new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        var on = String(s.id) === String(sessionId);
        return '<button type="button" class="sp-pick-item sp-session' + (on ? ' is-on' : '') + '" data-session="' + esc(s.id) + '" aria-pressed="' + on + '">' +
          '<span class="sp-pick-main"><span class="sp-pick-title">' + esc(s.subject_code) + ' · ' + esc(s.section_code) + '</span>' +
          '<span class="sp-pick-sub">' + esc(s.subject_title) + '</span>' +
          '<span class="sp-pick-sub">' + esc(day + ', ' + timeText(s.start_time) + ' – ' + timeText(s.end_time)) + '</span></span>' +
          '<i class="bi ' + (on ? 'bi-check-circle-fill' : 'bi-circle') + ' sp-session-tick" aria-hidden="true"></i>' +
        '</button>';
      }).join('') + '</div>';
      q('[data-scanner]').hidden = !sessionId;
    });
  }

  // ---------- result ----------
  function show(kind, html) {
    var box = q('[data-result]');
    box.className = 'sp-scan-result is-' + kind;
    box.innerHTML = html;
    box.hidden = false;
  }

  function send(text) {
    text = String(text || '').trim();
    var now = Date.now();
    if (!text || sending || (text === lastCode && now - lastAt < 4000)) return;   // same code: once
    lastCode = text; lastAt = now;
    if (text.indexOf('SPACE-QR:') !== 0) { show('bad', '<i class="bi bi-x-octagon" aria-hidden="true"></i> This is not a SPACE QR code.'); return; }
    if (!sessionId) { show('bad', 'Choose the class first.'); return; }
    sending = true;
    shell.call('POST', '/attendance-sessions/' + encodeURIComponent(sessionId) + '/scan', { qr: text }).then(function (res) {
      sending = false;
      if (!res.ok) {
        show('bad', '<i class="bi bi-x-octagon" aria-hidden="true"></i> ' + esc(res.error.message || 'Not recorded.'));
        if (navigator.vibrate) navigator.vibrate([60, 60, 60]);
        if (res.error.code === 'NOT_FOUND' || res.error.code === 'FORBIDDEN') loadSessions();
        return;
      }
      count++;
      q('[data-scan-count]').textContent = count + ' scanned';
      var st = res.data.status;
      show(st === 'LATE' ? 'late' : 'ok', '<i class="bi bi-check-circle-fill" aria-hidden="true"></i> <strong>' + esc(res.data.scanned) + '</strong>' +
        '<span class="sp-chip" data-status="' + esc(st) + '">' + esc(STATUS[st] || st) + '</span>');
      if (navigator.vibrate) navigator.vibrate(80);
    });
  }

  // ---------- reading a QR from a picture or a video frame ----------
  function readFrom(source, w, h) {
    if (detector) {
      return detector.detect(source).then(function (codes) { return codes.length ? codes[0].rawValue : null; }).catch(function () { return null; });
    }
    if (!window.jsQR) return Promise.resolve(null);
    var scale = Math.min(1, 800 / Math.max(w, h));
    canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    var img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    var found = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
    return Promise.resolve(found ? found.data : null);
  }

  function makeDetector() {
    if (detector || !('BarcodeDetector' in window)) return Promise.resolve();
    return window.BarcodeDetector.getSupportedFormats().then(function (f) {
      if (f.indexOf('qr_code') >= 0) detector = new window.BarcodeDetector({ formats: ['qr_code'] });
    }).catch(function () { /* use jsQR */ });
  }

  // ---------- camera ----------
  function startCamera() {
    var help = q('[data-help]');
    if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      help.innerHTML = '<span class="text-danger">The camera only works on a secure address (https or localhost).</span> Use "Take a photo of the QR" instead.';
      return;
    }
    makeDetector().then(function () {
      return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    }).then(function (s) {
      stream = s;
      var v = q('[data-video]');
      v.srcObject = s;
      return v.play();
    }).then(function () {
      q('[data-view]').hidden = false;
      q('[data-camera-start]').hidden = true;
      q('[data-camera-stop]').hidden = false;
      help.textContent = 'Point the camera at a classmate\'s QR. Each code is sent once.';
      looping = true;
      requestAnimationFrame(tick);
    }).catch(function (err) {
      stopCamera();
      help.innerHTML = '<span class="text-danger">' + esc(err && err.name === 'NotAllowedError'
        ? 'Camera permission was blocked. Allow the camera in the browser settings, or take a photo instead.'
        : 'Could not open the camera. Take a photo of the QR instead.') + '</span>';
    });
  }

  function tick(time) {
    if (!looping) return;
    var v = q('[data-video]');
    if (time - lastRun > 180 && v.readyState >= 2 && !sending) {
      lastRun = time;
      readFrom(v, v.videoWidth, v.videoHeight).then(function (text) { if (text) send(text); });
    }
    requestAnimationFrame(tick);
  }

  function stopCamera() {
    looping = false;
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    var view = q('[data-view]'); if (view) view.hidden = true;
    var a = q('[data-camera-start]'); if (a) a.hidden = false;
    var b = q('[data-camera-stop]'); if (b) b.hidden = true;
  }

  // ---------- photo ----------
  function readPhoto(file) {
    if (!file) return;
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      makeDetector().then(function () { return readFrom(img, img.naturalWidth, img.naturalHeight); }).then(function (text) {
        URL.revokeObjectURL(url);
        if (text) { lastCode = ''; send(text); }
        else show('bad', '<i class="bi bi-exclamation-triangle" aria-hidden="true"></i> No QR found in the photo. Hold the phone closer and try again.');
      });
    };
    img.onerror = function () { URL.revokeObjectURL(url); show('bad', 'Could not open that picture.'); };
    img.src = url;
  }

  document.addEventListener('DOMContentLoaded', function () {
    shell = window.SPACE && window.SPACE.shell;
    if (!shell) return;
    esc = shell.esc;
    loadSessions();

    q('[data-refresh]').addEventListener('click', loadSessions);
    q('[data-camera-start]').addEventListener('click', startCamera);
    q('[data-camera-stop]').addEventListener('click', stopCamera);
    q('[data-photo]').addEventListener('change', function () { readPhoto(this.files[0]); this.value = ''; });
    q('[data-sessions]').addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-session]');
      if (!b) return;
      sessionId = b.getAttribute('data-session');
      count = 0; q('[data-scan-count]').textContent = '0 scanned';
      q('[data-result]').hidden = true;
      document.querySelectorAll('[data-session]').forEach(function (x) {
        var on = x === b;
        x.classList.toggle('is-on', on);
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
        var i = x.querySelector('.sp-session-tick');
        if (i) i.className = 'bi ' + (on ? 'bi-check-circle-fill' : 'bi-circle') + ' sp-session-tick';
      });
      q('[data-scanner]').hidden = false;
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stopCamera(); });
    window.addEventListener('pagehide', stopCamera);
  });
})();
