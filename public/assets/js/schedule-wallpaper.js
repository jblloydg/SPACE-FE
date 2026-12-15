/**
 * SPACE — cute "Class Schedule" phone wallpaper (owner: FE-1)
 * ------------------------------------------------------------------
 * Look asked for by the team: pastel background with a grid, a big flower shape, a bubbly "CLASS / Schedule"
 * title, one card per day with a day tab (left, right, left …) and small stickers around.
 * All stickers are simple shapes drawn here (balloons, notebook, tumbler, pencil, macaron, mushroom, sparkles):
 * no outside pictures are used.
 *
 * Used by schedule-export.js:  SPACE.wallpaperArt.draw(ctx, P, themeName)
 *   ctx = canvas 2D context already scaled so the page is 360 × 780 units (1080 × 2340 px at 3×)
 *   P   = prepared schedule from schedule-export.js (entries, days, term, sections, color …)
 * Themes: lavender (default), peach (SPACE colours), sky, mint.
 */
(function () {
  'use strict';

  var W = 360, H = 780;
  var DAY_LONG = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  var BODY = '"Inter", system-ui, sans-serif';
  var DISPLAY = '"Space Grotesk", "Inter", system-ui, sans-serif';
  var SERIF = 'Georgia, "Times New Roman", serif';

  var THEMES = {
    lavender: {
      bg: ['#f7cdf2', '#dcb9f6', '#f3c6ee'], band: 'rgba(255,255,255,0.28)', grid: 'rgba(150,90,215,0.34)',
      blob: '#5b3aa6', vein: 'rgba(255,255,255,0.10)', pill: '#c17ce6', pillInk: '#26123d',
      card: 'rgba(234,196,248,0.94)', ink: '#23123a', soft: '#5a3a82',
      title: ['#c9a0ff', '#9257e3'], titleEdge: '#4a2392', deco: ['#8d58df', '#b78ef1', '#6a3fbf', '#f2b8d8'],
    },
    peach: {
      bg: ['#ffe6d1', '#f9d0ad', '#ffe9d8'], band: 'rgba(255,255,255,0.32)', grid: 'rgba(230,120,40,0.26)',
      blob: '#2E3063', vein: 'rgba(255,255,255,0.10)', pill: '#F6B27A', pillInk: '#3a1d06',
      card: 'rgba(255,242,230,0.95)', ink: '#2b1a0e', soft: '#7a4a24',
      title: ['#ffb27a', '#F47920'], titleEdge: '#2E3063', deco: ['#F47920', '#F6B27A', '#2E3063', '#f7c6b0'],
    },
    sky: {
      bg: ['#d4e9ff', '#bcd5fb', '#dcedff'], band: 'rgba(255,255,255,0.32)', grid: 'rgba(70,120,210,0.28)',
      blob: '#2c4c9e', vein: 'rgba(255,255,255,0.10)', pill: '#8db6f4', pillInk: '#0e2246',
      card: 'rgba(224,237,255,0.95)', ink: '#12223e', soft: '#3a5684',
      title: ['#a8cbff', '#4f86e6'], titleEdge: '#1d3c8a', deco: ['#4f86e6', '#9cc1fa', '#2c4c9e', '#f4c2d6'],
    },
    mint: {
      bg: ['#d6f6e8', '#bdeacf', '#def8ec'], band: 'rgba(255,255,255,0.32)', grid: 'rgba(40,150,110,0.26)',
      blob: '#1f6a4f', vein: 'rgba(255,255,255,0.10)', pill: '#86d5b2', pillInk: '#0c3223',
      card: 'rgba(227,249,238,0.95)', ink: '#10281e', soft: '#2f5f4b',
      title: ['#9fe6c6', '#2fa37a'], titleEdge: '#14563f', deco: ['#2fa37a', '#8bd9b8', '#1f6a4f', '#f5c3cf'],
    },
  };

  // ---------- helpers ----------
  function font(ctx, weight, size, family) { ctx.font = weight + ' ' + size + 'px ' + (family || BODY); }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function ellipse(ctx, x, y, rx, ry, rot, fill) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function fit(ctx, text, maxW) {
    text = String(text == null ? '' : text);
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > maxW) text = text.slice(0, -1);
    return text + '…';
  }
  function minutes(t) { var p = String(t).split(':'); return +p[0] * 60 + +(p[1] || 0); }
  /** "13:00","14:30" -> "1–2:30 PM";  "11:00","12:00" -> "11 AM–12 NN" */
  function shortRange(a, b) {
    function parts(t) {
      var p = String(t).split(':'), h = +p[0], m = p[1] || '00';
      return { t: (h % 12 || 12) + (m === '00' ? '' : ':' + m), ap: h < 12 ? 'AM' : (h === 12 && m === '00' ? 'NN' : 'PM') };
    }
    var x = parts(a), y = parts(b);
    return x.ap === y.ap ? x.t + '–' + y.t + ' ' + y.ap : x.t + ' ' + x.ap + '–' + y.t + ' ' + y.ap;
  }

  /** Little face: two eyes, a smile, pink cheeks. s = size. */
  function face(ctx, x, y, s, ink) {
    ctx.fillStyle = ink || '#2a1640';
    ellipse(ctx, x - 0.32 * s, y, 0.085 * s, 0.1 * s, 0); ctx.fill();
    ellipse(ctx, x + 0.32 * s, y, 0.085 * s, 0.1 * s, 0); ctx.fill();
    ctx.strokeStyle = ink || '#2a1640'; ctx.lineWidth = Math.max(0.8, 0.06 * s); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y + 0.05 * s, 0.13 * s, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ellipse(ctx, x - 0.52 * s, y + 0.17 * s, 0.13 * s, 0.08 * s, 0, 'rgba(255,140,170,0.55)');
    ellipse(ctx, x + 0.52 * s, y + 0.17 * s, 0.13 * s, 0.08 * s, 0, 'rgba(255,140,170,0.55)');
  }
  function sparkle(ctx, x, y, r, color) {
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fillStyle = color; ctx.fill();
  }

  // ---------- background ----------
  function background(ctx, T) {
    var g = ctx.createLinearGradient(0, 0, W * 0.4, H);
    g.addColorStop(0, T.bg[0]); g.addColorStop(0.5, T.bg[1]); g.addColorStop(1, T.bg[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // soft wavy bands
    [[90, 26, 1.1, 0.4], [330, 34, 0.8, 2.2], [640, 30, 1.3, 1.1]].forEach(function (b) {
      ctx.beginPath(); ctx.moveTo(0, b[0]);
      for (var x = 0; x <= W; x += 6) ctx.lineTo(x, b[0] + Math.sin(x / W * Math.PI * 2 * b[2] + b[3]) * 18);
      for (var x2 = W; x2 >= 0; x2 -= 6) ctx.lineTo(x2, b[0] + b[1] + Math.sin(x2 / W * Math.PI * 2 * b[2] + b[3] + 0.8) * 18);
      ctx.closePath(); ctx.fillStyle = T.band; ctx.fill();
    });

    // grid
    ctx.strokeStyle = T.grid; ctx.lineWidth = 1.1;
    for (var gx = 15; gx < W; gx += 34) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
    for (var gy = 12; gy < H; gy += 34) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

    // big four-petal flower in the middle
    var cx = 180, cy = 480;
    ctx.save(); ctx.globalAlpha = 0.92;
    for (var i = 0; i < 4; i++) {
      var a = Math.PI / 4 + i * Math.PI / 2;
      ellipse(ctx, cx + Math.cos(a) * 78, cy + Math.sin(a) * 92, 98, 84, a, T.blob);
    }
    ellipse(ctx, cx, cy, 90, 100, 0, T.blob);
    ctx.restore();
    ctx.strokeStyle = T.vein; ctx.lineWidth = 1.4;
    for (var v = 0; v < 4; v++) {
      var av = Math.PI / 4 + v * Math.PI / 2;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(cx + Math.cos(av + 0.25) * 80, cy + Math.sin(av + 0.25) * 90, cx + Math.cos(av) * 160, cy + Math.sin(av) * 180);
      ctx.stroke();
    }
  }

  // ---------- stickers ----------
  function balloons(ctx, x, y, T) {
    [[x + 34, y + 30, 25, T.deco[1]], [x, y, 27, T.deco[0]]].forEach(function (b) {
      ctx.strokeStyle = 'rgba(60,30,90,0.45)'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(b[0], b[1] + b[2] * 1.15);
      ctx.bezierCurveTo(b[0] - 10, b[1] + 60, b[0] + 12, b[1] + 80, b[0] - 4, b[1] + 110); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(b[0] - 4, b[1] + b[2] * 1.2); ctx.lineTo(b[0] + 4, b[1] + b[2] * 1.2); ctx.lineTo(b[0], b[1] + b[2] * 1.08);
      ctx.fillStyle = b[3]; ctx.fill();
      ellipse(ctx, b[0], b[1], b[2], b[2] * 1.15, 0, b[3]);
      ellipse(ctx, b[0] - b[2] * 0.4, b[1] - b[2] * 0.45, b[2] * 0.22, b[2] * 0.3, -0.5, 'rgba(255,255,255,0.35)');
      face(ctx, b[0], b[1] + 3, b[2] * 0.6);
    });
  }
  function notebook(ctx, x, y, rot, T) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    rr(ctx, -27, -34, 54, 68, 5); ctx.fillStyle = T.deco[0]; ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(-27, -34, 7, 68);
    rr(ctx, -12, -20, 30, 11, 2); ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.fill();
    rr(ctx, 22, -6, 9, 14, 3); ctx.fillStyle = T.deco[2]; ctx.fill();
    for (var i = 0; i < 5; i++) ellipse(ctx, -6 + (i % 3) * 11, 6 + Math.floor(i / 3) * 12, 3, 3, 0, 'rgba(255,255,255,0.35)');
    ctx.restore();
  }
  function tumbler(ctx, x, y, rot, T) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.strokeStyle = T.deco[2]; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(15, -2, 12, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    rr(ctx, -15, -30, 30, 62, 6); ctx.fillStyle = '#eceaf2'; ctx.fill();
    ctx.fillStyle = T.deco[0]; ctx.fillRect(-15, 0, 30, 12);
    rr(ctx, -17, -38, 34, 11, 4); ctx.fillStyle = T.deco[2]; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-10, -24, 4, 20);
    ctx.restore();
  }
  function pencil(ctx, x, y, rot, T) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    rr(ctx, -6, -42, 12, 70, 3); ctx.fillStyle = T.deco[1]; ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(-2, -42, 4, 70);
    rr(ctx, -6, -52, 12, 12, 3); ctx.fillStyle = T.deco[3]; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6, 28); ctx.lineTo(6, 28); ctx.lineTo(0, 44); ctx.closePath(); ctx.fillStyle = '#f3e3c7'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-2.2, 38); ctx.lineTo(2.2, 38); ctx.lineTo(0, 44); ctx.closePath(); ctx.fillStyle = T.deco[2]; ctx.fill();
    ctx.restore();
  }
  function macaron(ctx, x, y, T) {
    ctx.save(); ctx.translate(x, y);
    ellipse(ctx, 0, 9, 30, 13, 0, T.deco[1]);
    ctx.beginPath(); ctx.moveTo(-29, 2);
    for (var i = -29; i <= 29; i += 5) ctx.lineTo(i, 2 + (i / 5 % 2 === 0 ? 3 : 0));
    ctx.lineTo(29, -2); ctx.lineTo(-29, -2); ctx.closePath(); ctx.fillStyle = '#fff5fb'; ctx.fill();
    ellipse(ctx, 0, -8, 30, 14, 0, T.deco[1]);
    ellipse(ctx, -10, -13, 8, 3, -0.2, 'rgba(255,255,255,0.35)');
    face(ctx, 0, -7, 14);
    ctx.restore();
  }
  function mushroom(ctx, x, y, T) {
    ctx.save(); ctx.translate(x, y);
    rr(ctx, -13, -4, 26, 34, 9); ctx.fillStyle = '#f6eefa'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -4, 36, 28, 0, Math.PI, 0); ctx.closePath(); ctx.fillStyle = T.deco[0]; ctx.fill();
    [[-18, -14, 5], [2, -22, 6], [18, -10, 4.5], [-4, -10, 3]].forEach(function (d) { ellipse(ctx, d[0], d[1], d[2], d[2], 0, 'rgba(255,255,255,0.55)'); });
    face(ctx, 0, 10, 12);
    ctx.restore();
  }
  function clockIcon(ctx, x, y, T) {
    ellipse(ctx, x - 6, y - 8, 3.4, 3.4, 0, T.deco[2]);
    ellipse(ctx, x + 6, y - 8, 3.4, 3.4, 0, T.deco[2]);
    ellipse(ctx, x, y, 9.5, 9.5, 0, T.deco[0]);
    ellipse(ctx, x, y, 7, 7, 0, '#ffffff');
    ctx.strokeStyle = T.ink; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 4.5); ctx.moveTo(x, y); ctx.lineTo(x + 3.2, y + 1.5); ctx.stroke();
  }

  // ---------- title ----------
  function title(ctx, P, T, y) {
    font(ctx, 700, 66, DISPLAY);
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    var cx = 184;
    ctx.fillStyle = T.titleEdge; ctx.fillText('CLASS', cx + 3, y + 4);          // shadow
    ctx.strokeStyle = T.titleEdge; ctx.lineWidth = 6; ctx.strokeText('CLASS', cx, y);
    var g = ctx.createLinearGradient(0, y - 50, 0, y);
    g.addColorStop(0, T.title[0]); g.addColorStop(1, T.title[1]);
    ctx.fillStyle = g; ctx.fillText('CLASS', cx, y);
    font(ctx, 'italic 700', 36, SERIF);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5; ctx.strokeText('Schedule', cx + 34, y + 30);
    ctx.fillStyle = T.titleEdge; ctx.fillText('Schedule', cx + 34, y + 30);
    var sub = [P.term, P.sections.join(', ')].filter(Boolean).join(' · ');
    if (sub) {
      font(ctx, 600, 8.5);
      ctx.fillStyle = T.soft; ctx.fillText(sub, cx + 34, y + 45);
    }
    ctx.textAlign = 'left';
  }

  // ---------- day cards ----------
  function draw(ctx, P, themeName) {
    var T = THEMES[themeName] || THEMES.lavender;
    background(ctx, T);

    // Top corners (lock-screen clock sits in the middle, so keep it clear)
    balloons(ctx, 34, 52, T);
    notebook(ctx, 318, 78, 0.28, T);
    sparkle(ctx, 112, 40, 7, 'rgba(255,255,255,0.9)');
    sparkle(ctx, 258, 132, 5, 'rgba(255,255,255,0.85)');

    title(ctx, P, T, 232);

    var groups = P.days.map(function (d) {
      return { day: d, list: P.entries.filter(function (e) { return e.day_of_week === d; }) };
    }).filter(function (g) { return g.list.length; });

    // Measure the columns once (same for every card)
    var rowH = 15.5, pillH = 22, pillOver = 9, cardPadTop = 15, cardPadBot = 9, gap = 13;
    font(ctx, 700, 8.6);
    var timeW = 0, codeW = 0;
    P.entries.forEach(function (e) {
      timeW = Math.max(timeW, ctx.measureText(shortRange(e.start_time, e.end_time)).width);
      codeW = Math.max(codeW, ctx.measureText(e.subject_code).width);
    });

    var need = groups.reduce(function (s, g) {
      return s + pillH - pillOver + cardPadTop + g.list.length * rowH + cardPadBot + gap;
    }, 0);
    var top = 268, bottom = H - 30;
    // Few classes: spread the days out a little instead of leaving one big empty space at the bottom.
    if (need < bottom - top - 80 && groups.length) {
      var extra = Math.min(26, (bottom - top - 80 - need) / groups.length);
      gap += extra; need += extra * groups.length;
    }
    var k = Math.min(1, (bottom - top) / need);
    ctx.save();
    ctx.translate((W - W * k) / 2, top);
    ctx.scale(k, k);

    var cardX = 34, cardW = W - 68, y = 0;
    var rightSide = [tumbler, macaron, notebook];
    var leftSide = [pencil, tumbler];
    var layout = groups.map(function (g, i) {
      var left = i % 2 === 0;
      var cardY = y + pillH - pillOver;
      var cardH = cardPadTop + g.list.length * rowH + cardPadBot;
      var item = { g: g, left: left, pillY: y, cardY: cardY, cardH: cardH };
      y = cardY + cardH + gap;
      return item;
    });

    // Cards
    layout.forEach(function (it) {
      ctx.save();
      ctx.shadowColor = 'rgba(40,10,70,0.18)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
      rr(ctx, cardX, it.cardY, cardW, it.cardH, 9); ctx.fillStyle = T.card; ctx.fill();
      ctx.restore();

      // day tab
      font(ctx, 700, 13, SERIF);
      var label = DAY_LONG[it.g.day];
      var pw = ctx.measureText(label).width + 30;
      var px = it.left ? cardX + 14 : cardX + cardW - 14 - pw;
      rr(ctx, px, it.pillY, pw, pillH, 7); ctx.fillStyle = T.pill; ctx.fill();
      ctx.fillStyle = T.pillInk; ctx.textAlign = 'center';
      ctx.fillText(label, px + pw / 2, it.pillY + 15.5);
      ctx.textAlign = 'left';

      // rows
      var x0 = cardX + 16, xCode = x0 + timeW + 10, xTitle = xCode + codeW + 10;
      it.g.list.forEach(function (e, n) {
        var ry = it.cardY + cardPadTop + n * rowH + 10.5;
        ctx.fillStyle = T.ink;
        font(ctx, 700, 8.6); ctx.fillText(shortRange(e.start_time, e.end_time), x0, ry);
        ctx.fillText(e.subject_code, xCode, ry);
        font(ctx, 600, 8.6);
        var t = e.subject_title + (e.slot_type === 'LAB' ? ' (Lab)' : '');
        ctx.fillText(fit(ctx, t, cardX + cardW - 10 - xTitle), xTitle, ry);
      });

      // little alarm clock on the card's corner
      clockIcon(ctx, it.left ? cardX + 2 : cardX + cardW - 2, it.cardY + 6, T);
    });

    // Stickers on the card edge opposite the day tab (they only cover the empty margin, never the text)
    layout.forEach(function (it, i) {
      var sx = it.left ? W - 17 : 17;
      var sy = it.cardY + Math.min(it.cardH, 70) / 2 + 4;
      // Wide stickers only on the right (where the titles end early); narrow ones on the left, near the times.
      var n = Math.floor(i / 2);
      var fn = it.left ? rightSide[n % rightSide.length] : leftSide[n % leftSide.length];
      if (fn === macaron) { macaron(ctx, sx + 6, sy, T); return; }
      if (it.left) { fn(ctx, sx, sy, 0.3, T); return; }
      // left edge: mirrored, so a tumbler's handle points away from the class times
      ctx.save(); ctx.translate(sx - 4, sy); ctx.scale(-1, 1); fn(ctx, 0, 0, 0.3, T); ctx.restore();
    });
    ctx.restore();

    // Bottom
    var used = top + y * k;
    if (bottom - used > 70) mushroom(ctx, 46, Math.min(H - 70, used + 46), T);
    sparkle(ctx, 316, H - 58, 6, 'rgba(255,255,255,0.85)');
    font(ctx, 600, 7.5); ctx.fillStyle = T.soft; ctx.textAlign = 'right';
    ctx.fillText('S.P.A.C.E · IT Program', W - 22, H - 16); ctx.textAlign = 'left';
  }

  window.SPACE = window.SPACE || {};
  window.SPACE.wallpaperArt = { draw: draw, themes: Object.keys(THEMES) };
})();
