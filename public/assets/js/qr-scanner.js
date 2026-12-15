/*
 * SPACE — QR reader for attendance (owner: FE-2). Used by /faculty/attendance.
 * Same method as the mayor's scan page (mayor-scan.js): the phone's built-in BarcodeDetector when it has one,
 * otherwise jsQR (public/assets/vendor/jsqr, Apache-2.0). Nothing leaves the page except the text of the QR.
 *
 *   var scanner = SPACE.qrScanner.create({
 *     video: <video>,                  where the camera picture shows
 *     onText: function (text) {},      a QR was read (the same code is not repeated within 3 seconds)
 *     onState: function (state, message) {}   'on' | 'off' | 'error'
 *   });
 *   scanner.start();  scanner.stop();  scanner.readFile(file) -> Promise(text | null)
 * The camera only works on https or localhost (browser rule); a photo works everywhere.
 */
(function () {
  'use strict';

  function create(opts) {
    var stream = null, looping = false, detector = null, lastRun = 0, busy = false;
    var lastText = '', lastAt = 0;
    var canvas = document.createElement('canvas');

    function makeDetector() {
      if (detector || !('BarcodeDetector' in window)) return Promise.resolve();
      return window.BarcodeDetector.getSupportedFormats().then(function (f) {
        if (f.indexOf('qr_code') >= 0) detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      }).catch(function () { /* use jsQR */ });
    }

    function readFrom(source, w, h) {
      if (detector) {
        return detector.detect(source).then(function (codes) { return codes.length ? codes[0].rawValue : null; }).catch(function () { return null; });
      }
      if (!window.jsQR || !w || !h) return Promise.resolve(null);
      var scale = Math.min(1, 800 / Math.max(w, h));
      canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
      var ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      var img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      var found = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
      return Promise.resolve(found ? found.data : null);
    }

    function emit(text) {
      var now = Date.now();
      if (text === lastText && now - lastAt < 3000) return;   // the same card held in front of the camera
      lastText = text; lastAt = now;
      opts.onText(text);
    }

    function tick(time) {
      if (!looping) return;
      var v = opts.video;
      if (time - lastRun > 180 && v.readyState >= 2 && !busy) {
        lastRun = time; busy = true;
        readFrom(v, v.videoWidth, v.videoHeight).then(function (text) { busy = false; if (text) emit(text); });
      }
      requestAnimationFrame(tick);
    }

    function start() {
      if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        opts.onState('error', 'The camera only works on a secure address (https or localhost). Use "Photo of a QR" instead.');
        return;
      }
      makeDetector().then(function () {
        return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      }).then(function (s) {
        stream = s;
        opts.video.srcObject = s;
        return opts.video.play();
      }).then(function () {
        looping = true;
        opts.onState('on', 'Point the camera at a student\'s QR.');
        requestAnimationFrame(tick);
      }).catch(function (err) {
        stop();
        opts.onState('error', err && err.name === 'NotAllowedError'
          ? 'Camera permission was blocked. Allow the camera in the browser settings, or use "Photo of a QR".'
          : 'Could not open the camera. Use "Photo of a QR" instead.');
      });
    }

    function stop() {
      var was = looping || stream;
      looping = false;
      if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
      if (was) opts.onState('off', '');
    }

    function readFile(file) {
      return new Promise(function (resolve) {
        if (!file) { resolve(null); return; }
        var url = URL.createObjectURL(file), img = new Image();
        img.onload = function () {
          makeDetector().then(function () { return readFrom(img, img.naturalWidth, img.naturalHeight); }).then(function (text) {
            URL.revokeObjectURL(url); resolve(text);
          });
        };
        img.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
        img.src = url;
      });
    }

    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
    window.addEventListener('pagehide', stop);
    return { start: start, stop: stop, readFile: readFile, isOn: function () { return looping; } };
  }

  window.SPACE = window.SPACE || {};
  window.SPACE.qrScanner = { create: create };
})();
