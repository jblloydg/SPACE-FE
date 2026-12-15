/**
 * SPACE — download My Schedule as a picture or PDF (owner: FE-1)
 * ------------------------------------------------------------------
 * Replaces the hand-made "schedule pictures" (CLAUDE.md §4.5). Everything is drawn in the browser
 * on a <canvas>: no library, no server work, works offline on XAMPP.
 *
 *   SPACE.scheduleExport.wallpaper(data, who, style) -> PNG 1080 × 2340 (phone lock screen)
 *        style lavender | peach | sky | mint = cute "Class Schedule" look (schedule-wallpaper.js), dark = simple look
 *   SPACE.scheduleExport.preview(canvas, data, style) -> same picture, small, inside the page
 *   SPACE.scheduleExport.weekImage(data, who)  -> PNG of the week sheet (landscape)
 *   SPACE.scheduleExport.pdf(data, who)        -> A4 landscape PDF of the same sheet (the picture inside a PDF page)
 *
 * data = the answer of GET /api/v1/me/schedule WITHOUT week_of = the regular weekly classes
 *        (one-day changes like Moved / Online / No class are not in it: those change every week).
 * who  = { name: "One S. Student", student_id: "2026-0002" }
 * Needs schedule-ui.js (window.SPACE.schedule) for the time helpers.
 */
(function () {
  'use strict';

  var S;
  var C = {
    paper: '#ffffff', bg: '#f5f1ea', ink: '#2b2b2b', muted: '#5f5f5f', faint: '#8a8178',
    line: '#ddd6cb', soft: '#ece6dc', orange: '#F47920', peach: '#F6B27A', charcoal: '#313338',
    navy: '#2E3063', cream: '#F3E3C7',
  };
  // One colour per subject (team palette): fill, side bar, text
  var PALETTE = [
    ['#FDE8D7', '#F47920', '#8A3B05'],
    ['#E6E7F2', '#2E3063', '#2E3063'],
    ['#E2F0E5', '#1F6B3A', '#1F6B3A'],
    ['#F3E3C7', '#B34D06', '#6B3A0A'],
    ['#F6E0DE', '#9A2A1F', '#9A2A1F'],
    ['#EFEAE2', '#4A4A4A', '#333333'],
  ];
  var DAY_LONG = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  var DAY_SHORT = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var DISPLAY = '"Space Grotesk", "Inter", system-ui, sans-serif';
  var BODY = '"Inter", system-ui, sans-serif';

  // ---------- small drawing helpers ----------
  function font(ctx, weight, size, family) { ctx.font = weight + ' ' + size + 'px ' + (family || BODY); }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  /** Shorten text with "…" so it fits maxW. */
  function fit(ctx, text, maxW) {
    text = String(text == null ? '' : text);
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > maxW) text = text.slice(0, -1);
    return text + '…';
  }
  /** Woven stripe like the site header: orange / cream / navy. */
  function stripe(ctx, x, y, w, h, unit) {
    var colors = [C.orange, C.cream, C.navy, C.orange, C.peach, C.navy];
    for (var i = 0, px = x; px < x + w; i++, px += unit) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(px, y, Math.min(unit, x + w - px), h);
    }
  }

  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all([
      document.fonts.load('700 20px "Space Grotesk"'),
      document.fonts.load('400 20px "Inter"'),
      document.fonts.load('600 20px "Inter"'),
      document.fonts.load('700 20px "Inter"'),
    ]).catch(function () { /* system font is fine */ });
  }

  // ---------- data ----------
  function prepare(data) {
    var entries = [];
    Object.keys(data.days || {}).forEach(function (k) {
      (data.days[k] || []).forEach(function (e) { entries.push(e); });
    });
    entries.sort(function (a, b) {
      return a.day_of_week - b.day_of_week || S.minutes(a.start_time) - S.minutes(b.start_time);
    });
    var subjects = (data.offerings || []).slice().sort(function (a, b) { return a.subject_code < b.subject_code ? -1 : 1; });
    var color = {};
    subjects.forEach(function (o, i) { color[o.offering_id] = PALETTE[i % PALETTE.length]; });
    entries.forEach(function (e) { if (!color[e.offering_id]) color[e.offering_id] = PALETTE[5]; });
    var teacher = {};
    entries.forEach(function (e) { if (e.teacher) teacher[e.offering_id] = e.teacher; });
    var sections = {};
    subjects.forEach(function (o) { if (o.section_code) sections[o.section_code] = true; });
    var days = [1, 2, 3, 4, 5, 6];
    if (entries.some(function (e) { return e.day_of_week === 7; })) days.push(7);
    return {
      entries: entries, subjects: subjects, color: color, teacher: teacher, days: days,
      sections: Object.keys(sections).sort(), term: data.term ? data.term.label : '', units: data.total_units,
    };
  }

  function room(e) { return e.room && e.room.code ? e.room.code : (e.room_other || 'Room TBA'); }
  function today() { return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }

  function canvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  // ---------- 1. Week sheet (landscape, 842 × 595 points = A4) ----------
  function drawSheet(ctx, P, who) {
    var W = 842, H = 595, M = 28;
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);

    // Header band
    ctx.fillStyle = C.charcoal; ctx.fillRect(0, 0, W, 50);
    stripe(ctx, 0, 50, W, 4, 14);
    ctx.fillStyle = '#ffffff'; font(ctx, 700, 20, DISPLAY); ctx.textBaseline = 'alphabetic';
    ctx.fillText('S.P.A.C.E', M, 32);
    var nameW = ctx.measureText('S.P.A.C.E').width;
    ctx.fillStyle = C.peach; font(ctx, 600, 9.5);
    ctx.fillText('Information Technology Program · DOrSU', M + nameW + 14, 31);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff'; font(ctx, 600, 10);
    ctx.fillText('Class schedule' + (P.term ? ' · ' + P.term : ''), W - M, 31);
    ctx.textAlign = 'left';

    // Who
    ctx.fillStyle = C.ink; font(ctx, 700, 16, DISPLAY);
    ctx.fillText(fit(ctx, who.name || '', 480), M, 80);
    var line = [who.student_id, P.sections.join(', '), P.units ? P.units + ' units' : '', 'Regular weekly classes'].filter(Boolean).join('  ·  ');
    ctx.fillStyle = C.muted; font(ctx, 400, 9.5);
    ctx.fillText(line, M, 96);

    // Space: subject table at the bottom, grid fills the rest
    var rowH = 15, tableH = 20 + rowH * Math.max(1, P.subjects.length);
    var footY = H - 16;
    var tableTop = footY - 14 - tableH;
    var gTop = 108, gBottom = tableTop - 14;
    var gLeft = M, gRight = W - M, timeW = 38, headH = 20;
    var first = Math.min.apply(null, P.entries.map(function (e) { return S.minutes(e.start_time); }));
    var last = Math.max.apply(null, P.entries.map(function (e) { return S.minutes(e.end_time); }));
    var startH = Math.min(7, Math.floor(first / 60)), endH = Math.max(17, Math.ceil(last / 60));
    var hourH = (gBottom - gTop - headH) / (endH - startH);
    var colW = (gRight - gLeft - timeW) / P.days.length;
    var yOf = function (hhmm) { return gTop + headH + (S.minutes(hhmm) - startH * 60) / 60 * hourH; };

    // Grid frame + day heads
    ctx.strokeStyle = C.line; ctx.lineWidth = 0.6;
    rr(ctx, gLeft, gTop, gRight - gLeft, gBottom - gTop, 6); ctx.stroke();
    ctx.fillStyle = C.bg; ctx.save(); rr(ctx, gLeft, gTop, gRight - gLeft, headH, 6); ctx.clip();
    ctx.fillRect(gLeft, gTop, gRight - gLeft, headH); ctx.restore();
    P.days.forEach(function (d, i) {
      var x = gLeft + timeW + i * colW;
      ctx.fillStyle = C.ink; font(ctx, 700, 9.5); ctx.fillText(DAY_LONG[d], x + 6, gTop + 13.5);
      ctx.strokeStyle = C.soft; ctx.beginPath(); ctx.moveTo(x, gTop); ctx.lineTo(x, gBottom); ctx.stroke();
    });
    for (var h = startH; h <= endH; h++) {
      var y = gTop + headH + (h - startH) * hourH;
      ctx.strokeStyle = h === startH ? C.line : C.soft;
      ctx.beginPath(); ctx.moveTo(gLeft, y); ctx.lineTo(gRight, y); ctx.stroke();
      if (h < endH) {
        ctx.fillStyle = C.faint; font(ctx, 400, 7.5); ctx.textAlign = 'right';
        ctx.fillText(S.time(String(h).padStart(2, '0') + ':00').replace(':00 ', ' '), gLeft + timeW - 5, y + 9);
        ctx.textAlign = 'left';
      }
    }

    // Classes
    P.entries.forEach(function (e) {
      var col = P.days.indexOf(e.day_of_week);
      if (col < 0) return;
      var x = gLeft + timeW + col * colW + 2.5, w = colW - 5;
      var y1 = yOf(e.start_time) + 1.5, y2 = yOf(e.end_time) - 1.5, bh = y2 - y1;
      var pal = P.color[e.offering_id];
      ctx.save();
      rr(ctx, x, y1, w, bh, 4); ctx.fillStyle = pal[0]; ctx.fill(); ctx.clip();
      ctx.fillStyle = pal[1]; ctx.fillRect(x, y1, 3, bh);
      var tx = x + 8, ty = y1 + 11, tw = w - 12;
      ctx.fillStyle = pal[2]; font(ctx, 700, 9);
      ctx.fillText(fit(ctx, e.subject_code + (e.slot_type === 'LAB' ? ' · Lab' : ''), tw), tx, ty);
      var lines = [room(e), S.range(e.start_time, e.end_time)];
      if (bh < 34) lines = [room(e) + ' · ' + S.range(e.start_time, e.end_time)];   // 1-hour class: one line
      else if (P.teacher[e.offering_id]) lines.push(P.teacher[e.offering_id]);
      font(ctx, 400, 7.5); ctx.fillStyle = C.ink;
      lines.forEach(function (t, n) {
        var ly = ty + 10.5 * (n + 1);
        if (ly < y2 - 2) ctx.fillText(fit(ctx, t, tw), tx, ly);
      });
      ctx.restore();
    });

    // Subject table
    var cols = [[M, 'Code'], [M + 70, 'Subject'], [M + 340, 'Section'], [M + 420, 'Teacher'], [W - M - 30, 'Units']];
    ctx.fillStyle = C.faint; font(ctx, 600, 8);
    cols.forEach(function (c) { ctx.fillText(c[1], c[0] + (c[1] === 'Code' ? 12 : 0), tableTop + 10); });
    ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(M, tableTop + 15); ctx.lineTo(W - M, tableTop + 15); ctx.stroke();
    P.subjects.forEach(function (o, i) {
      var y = tableTop + 20 + rowH * i + 8.5;
      ctx.fillStyle = P.color[o.offering_id][1]; rr(ctx, M, y - 7, 7, 7, 2); ctx.fill();
      ctx.fillStyle = C.ink; font(ctx, 700, 8.5); ctx.fillText(o.subject_code, M + 12, y);
      font(ctx, 400, 8.5);
      ctx.fillText(fit(ctx, o.subject_title, 260), M + 70, y);
      ctx.fillText(o.section_code || '', M + 340, y);
      ctx.fillText(fit(ctx, P.teacher[o.offering_id] || 'No teacher yet', 200), M + 420, y);
      ctx.fillText(String(Number(o.units) || ''), W - M - 30, y);
    });

    // Footer
    ctx.fillStyle = C.faint; font(ctx, 400, 7.5);
    ctx.fillText('Made with S.P.A.C.E on ' + today() + '. One-day changes (moved, online, no class) show only on the website.', M, footY);
    ctx.textAlign = 'right'; ctx.fillText('IT Program · FaCET · DOrSU', W - M, footY); ctx.textAlign = 'left';
  }

  function sheetCanvas(P, who, scale) {
    var c = canvas(Math.round(842 * scale), Math.round(595 * scale));
    var ctx = c.getContext('2d');
    ctx.scale(scale, scale);
    drawSheet(ctx, P, who);
    return c;
  }

  // ---------- 2. Phone wallpaper, simple dark look (360 × 780 units, drawn at 3× = 1080 × 2340 px) ----------
  function drawWallpaper(ctx, P) {
    var W = 360, H = 780, M = 26;
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2b2b2b'); g.addColorStop(1, '#1a1a1a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    stripe(ctx, 0, H - 6, W, 6, 9);

    // Days with classes
    var groups = P.days.map(function (d) {
      return { day: d, list: P.entries.filter(function (e) { return e.day_of_week === d; }) };
    }).filter(function (gr) { return gr.list.length; });

    var dayHead = 24, row = 30, gap = 14, head = 30;
    var need = head + groups.reduce(function (s, gr) { return s + dayHead + gr.list.length * row + gap; }, 0);
    var top = 268, bottom = H - 54;                 // leave the top for the lock-screen clock
    var k = Math.min(1, (bottom - top) / need);
    ctx.save();
    ctx.translate(M + (W - 2 * M) * (1 - k) / 2, top + Math.max(0, (bottom - top - need) / 2) * 0.35);
    ctx.scale(k, k);
    var cw = W - 2 * M, y = 0;

    ctx.fillStyle = C.peach; font(ctx, 600, 10);
    ctx.fillText('My classes' + (P.term ? ' · ' + P.term : ''), 0, y + 12);
    y += head;

    groups.forEach(function (gr) {
      ctx.fillStyle = '#ffffff'; font(ctx, 700, 13, DISPLAY);
      ctx.fillText(DAY_LONG[gr.day], 0, y + 15);
      y += dayHead;
      gr.list.forEach(function (e) {
        var pal = P.color[e.offering_id];
        ctx.fillStyle = 'rgba(255,255,255,0.07)'; rr(ctx, 0, y, cw, row - 5, 6); ctx.fill();
        ctx.fillStyle = pal[1] === C.navy ? '#8f93d6' : (pal[1] === '#4A4A4A' ? '#bdb5aa' : pal[1]);
        rr(ctx, 0, y, 3.5, row - 5, 2); ctx.fill();
        ctx.fillStyle = '#d9d2c7'; font(ctx, 500, 9);
        ctx.fillText(S.range(e.start_time, e.end_time), 10, y + 16);
        ctx.fillStyle = '#ffffff'; font(ctx, 700, 10.5);
        ctx.fillText(fit(ctx, e.subject_code + (e.slot_type === 'LAB' ? ' Lab' : ''), 92), 118, y + 16.5);
        ctx.textAlign = 'right'; ctx.fillStyle = '#d9d2c7'; font(ctx, 500, 9);
        ctx.fillText(fit(ctx, room(e), 80), cw - 9, y + 16);
        ctx.textAlign = 'left';
        y += row;
      });
      y += gap;
    });
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,0.45)'; font(ctx, 500, 8);
    ctx.fillText('S.P.A.C.E · IT Program · updated ' + today(), M, H - 24);
  }

  function paintWallpaper(ctx, P, style, scale) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (style !== 'dark' && window.SPACE.wallpaperArt) window.SPACE.wallpaperArt.draw(ctx, P, style);
    else drawWallpaper(ctx, P);
  }

  // ---------- 3. A4 PDF with the sheet picture inside (hand-made PDF, no library) ----------
  function pdfBlob(jpegDataUrl, pxW, pxH) {
    var bin = atob(jpegDataUrl.split(',')[1]);
    var img = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) img[i] = bin.charCodeAt(i);
    var pw = 842, ph = 595;                                   // A4 landscape in points
    var enc = new TextEncoder();
    var parts = [], offsets = [], length = 0;
    function add(x) { var b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); length += b.length; }
    function obj(n, body) { offsets[n] = length; add(n + ' 0 obj\n'); body(); add('\nendobj\n'); }
    var content = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im0 Do Q';

    add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, function () { add('<< /Type /Catalog /Pages 2 0 R >>'); });
    obj(2, function () { add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'); });
    obj(3, function () {
      add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] ' +
          '/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
    });
    obj(4, function () {
      add('<< /Type /XObject /Subtype /Image /Width ' + pxW + ' /Height ' + pxH +
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + img.length + ' >>\nstream\n');
      add(img);
      add('\nendstream');
    });
    obj(5, function () { add('<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream'); });
    obj(6, function () { add('<< /Title (S.P.A.C.E class schedule) /Producer (S.P.A.C.E) >>'); });
    var xref = length;
    var x = 'xref\n0 7\n0000000000 65535 f \n';
    for (var n = 1; n <= 6; n++) x += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
    add(x + 'trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    return new Blob(parts, { type: 'application/pdf' });
  }

  // ---------- save ----------
  function save(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function toBlob(c, type, quality) {
    return new Promise(function (resolve) { c.toBlob(resolve, type, quality); });
  }
  function slug(who) { return (who.student_id || 'my').replace(/[^0-9A-Za-z-]/g, ''); }

  function start(data) {
    S = window.SPACE && window.SPACE.schedule;
    var P = prepare(data);
    if (!P.entries.length) return Promise.reject(new Error('You have no regular classes yet, so there is nothing to download.'));
    return fontsReady().then(function () { return P; });
  }

  window.SPACE = window.SPACE || {};
  window.SPACE.scheduleExport = {
    /** style: lavender | peach | sky | mint (cute look, schedule-wallpaper.js) or dark (simple SPACE look) */
    wallpaper: function (data, who, style) {
      return start(data).then(function (P) {
        var c = canvas(1080, 2340);
        paintWallpaper(c.getContext('2d'), P, style, 3);
        return toBlob(c, 'image/png');
      }).then(function (b) { save(b, 'SPACE-schedule-wallpaper-' + slug(who) + '.png'); });
    },
    /** Small preview of the wallpaper in an existing <canvas> (no download). */
    preview: function (el, data, style) {
      return start(data).then(function (P) {
        var scale = 1.5;
        el.width = 360 * scale; el.height = 780 * scale;
        paintWallpaper(el.getContext('2d'), P, style, scale);
      });
    },
    weekImage: function (data, who) {
      return start(data).then(function (P) { return toBlob(sheetCanvas(P, who, 2), 'image/png'); })
        .then(function (b) { save(b, 'SPACE-schedule-week-' + slug(who) + '.png'); });
    },
    pdf: function (data, who) {
      return start(data).then(function (P) {
        var c = sheetCanvas(P, who, 2339 / 842);                   // about 200 dots per inch
        save(pdfBlob(c.toDataURL('image/jpeg', 0.92), c.width, c.height), 'SPACE-schedule-' + slug(who) + '.pdf');
      });
    },
  };
})();
