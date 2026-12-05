/**
 * SPACE — components/charts.js  (owner: FE-2)
 * One Chart.js setup for every chart in SPACE, so all charts look the same.
 *
 *   SPACE.charts.bar(canvas, { labels: [...], series: [{ name: 'Reservations', values: [...] }] });
 *   SPACE.charts.line(canvas, { labels, series });
 *   SPACE.charts.horizontalBar(canvas, { labels, series });
 *
 * Rules (team data-viz guide):
 *   - series colours come from a fixed, colour-blind-checked order (never random, never cycled);
 *   - one series -> no legend (the card title names it); 2+ series -> legend shown;
 *   - thin bars with 4px rounded ends, 2px lines, light grid; tooltips on hover;
 *   - dark mode uses its own colour steps (picked when <html data-theme="dark">).
 */
(function (global) {
  'use strict';
  const SPACE = (global.SPACE = global.SPACE || {});

  // Validated categorical order (blue, orange, aqua, yellow, magenta, green, violet, red).
  const LIGHT = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
  const DARK = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];

  function isDark() {
    const t = document.documentElement.getAttribute('data-theme');
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function theme() {
    const dark = isDark();
    return {
      series: dark ? DARK : LIGHT,
      text: dark ? '#efefef' : '#191919',
      muted: dark ? '#9c9c9c' : '#666666',
      grid: dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)',
      surface: dark ? '#191919' : '#ffffff',
    };
  }

  const instances = new WeakMap(); // canvas -> Chart, so re-drawing replaces the old chart

  function base(t, multi, extra) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: multi, position: 'top', align: 'start', labels: { color: t.text, boxWidth: 12, boxHeight: 12, usePointStyle: true } },
        tooltip: { backgroundColor: t.surface, titleColor: t.text, bodyColor: t.text, borderColor: t.grid, borderWidth: 1, padding: 10 },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: t.muted }, border: { color: t.grid } },
        y: { beginAtZero: true, grid: { color: t.grid }, ticks: { color: t.muted, precision: 0 }, border: { display: false } },
      },
      ...extra,
    };
  }

  function draw(canvas, type, { labels, series, horizontal, stacked }) {
    if (!global.Chart) {
      canvas.replaceWith(Object.assign(document.createElement('div'), { className: 'text-muted small', textContent: 'Chart.js did not load.' }));
      return null;
    }
    const t = theme();
    const multi = series.length > 1;
    const datasets = series.map((s, i) => {
      const color = t.series[i % t.series.length]; // more than 8 series should be folded into "Other" by the page
      return type === 'line'
        ? { label: s.name, data: s.values, borderColor: color, backgroundColor: color, borderWidth: 2, pointRadius: 3, pointHoverRadius: 5, tension: 0.25 }
        : { label: s.name, data: s.values, backgroundColor: color, borderRadius: 4, borderSkipped: 'start',
          maxBarThickness: 28, borderColor: t.surface, borderWidth: multi && stacked ? 2 : 0 };
    });

    if (instances.has(canvas)) instances.get(canvas).destroy();
    const options = base(t, multi, horizontal ? { indexAxis: 'y' } : {});
    if (horizontal) {
      options.scales = { x: { ...options.scales.y }, y: { ...options.scales.x } };
    }
    if (stacked) { options.scales.x.stacked = true; options.scales.y.stacked = true; }
    const chart = new global.Chart(canvas, { type, data: { labels, datasets }, options });
    instances.set(canvas, chart);
    return chart;
  }

  SPACE.charts = {
    bar: (canvas, d) => draw(canvas, 'bar', d),
    horizontalBar: (canvas, d) => draw(canvas, 'bar', { ...d, horizontal: true }),
    stackedBar: (canvas, d) => draw(canvas, 'bar', { ...d, stacked: true }),
    line: (canvas, d) => draw(canvas, 'line', d),
    colors: () => theme().series,
  };
})(window);
