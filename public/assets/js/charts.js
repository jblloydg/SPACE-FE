/*
 * SPACE — charts for the staff dashboards and reports (owner: FE-2). Uses Chart.js 4 (public/assets/vendor/chartjs, MIT).
 *
 *   SPACE.charts.bar(box, data, opts)
 *     box   an empty element; the chart, its legend and a "Show as a table" view are put inside
 *     data  the API's chart shape: {labels: [...], series: [{name, values: [...]}, ...]}
 *     opts  {horizontal: true|false, stacked: false, height: px, unit: 'classes', ariaLabel: '...'}
 *
 * Colours: a fixed categorical order (blue, orange, aqua), validated for colour-blind safety in light and dark
 * (dataviz validator: worst CVD ΔE 12.6 light / 12.8 dark). Light-mode orange and aqua are below 3:1 contrast,
 * so every chart also ships the table view. More than 3 series fold into "Other" (never a new colour).
 * The chart is redrawn with the dark colours when the theme changes.
 */
(function () {
  'use strict';

  var LIGHT = ['#257de0', '#f47230', '#00b894'];
  var DARK = ['#338ced', '#e76624', '#00a888'];
  var charts = [];

  function isDark() { return document.documentElement.getAttribute('data-bs-theme') === 'dark'; }
  function cssVar(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  /** At most 3 series; the rest add up into "Other". */
  function fold(series) {
    if (series.length <= 3) return series;
    var keep = series.slice(0, 2), rest = series.slice(2);
    var other = { name: 'Other', values: rest[0].values.map(function (_, i) { return rest.reduce(function (n, s) { return n + (Number(s.values[i]) || 0); }, 0); }) };
    return keep.concat([other]);
  }

  function tableHtml(data, unit) {
    return '<details class="sp-chart-table"><summary>Show as a table</summary><div class="table-responsive"><table class="table table-sm mb-0">' +
      '<thead><tr><th scope="col"></th>' + data.series.map(function (s) { return '<th scope="col" class="text-end">' + esc(s.name) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      data.labels.map(function (l, i) {
        return '<tr><th scope="row">' + esc(l) + '</th>' + data.series.map(function (s) { return '<td class="text-end">' + esc(s.values[i]) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>' + (unit ? '<p class="small text-body-secondary mb-0 mt-1">Numbers are ' + esc(unit) + '.</p>' : '') + '</details>';
  }

  function config(data, opts) {
    var dark = isDark(), colors = dark ? DARK : LIGHT;
    var ink = cssVar('--sp-muted', dark ? '#b5bac1' : '#4a4a4a');
    var grid = cssVar('--sp-line-soft', dark ? '#35373c' : '#ece6dc');
    var surface = cssVar('--sp-surface', dark ? '#2b2d31' : '#ffffff');
    var horizontal = !!opts.horizontal, many = data.series.length > 1;
    return {
      type: 'bar',
      data: {
        labels: data.labels,
        datasets: data.series.map(function (s, i) {
          return {
            label: s.name, data: s.values.map(Number), backgroundColor: colors[i % colors.length],
            borderColor: surface, borderWidth: opts.stacked ? (horizontal ? { top: 0, right: 2, bottom: 0, left: 0 } : { top: 2, right: 0, bottom: 0, left: 0 }) : 0,   // a thin gap between stacked parts
            borderRadius: 4, borderSkipped: 'start', maxBarThickness: 28, categoryPercentage: 0.7, barPercentage: 0.9,
          };
        }),
      },
      options: {
        indexAxis: horizontal ? 'y' : 'x',
        responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: many, position: 'top', align: 'start', labels: { color: ink, boxWidth: 12, boxHeight: 12, usePointStyle: true, pointStyle: 'rectRounded' } },
          tooltip: { callbacks: { label: function (c) { return ' ' + c.dataset.label + ': ' + c.formattedValue + (opts.unit ? ' ' + opts.unit : ''); } } },
        },
        scales: {
          x: { stacked: !!opts.stacked, beginAtZero: true, grid: { display: horizontal, color: grid, drawTicks: false }, border: { display: false },
               ticks: { color: ink, precision: 0, autoSkip: true, maxRotation: 0 } },
          y: { stacked: !!opts.stacked, beginAtZero: true, grid: { display: !horizontal, color: grid, drawTicks: false }, border: { display: false },
               ticks: { color: ink, precision: 0 } },
        },
      },
    };
  }

  function bar(box, data, opts) {
    opts = opts || {};
    if (!box) return null;
    // Drawing again in the same box: free the old chart first.
    charts = charts.filter(function (e) {
      if (box.contains(e.canvas)) { e.chart.destroy(); return false; }
      return true;
    });
    data = { labels: (data && data.labels) || [], series: fold((data && data.series) || []) };
    var total = data.series.reduce(function (n, s) { return n + s.values.reduce(function (a, v) { return a + (Number(v) || 0); }, 0); }, 0);
    if (!data.labels.length || !data.series.length) {
      box.innerHTML = '<p class="sp-empty-line">No data for this period.</p>';
      return null;
    }
    var height = opts.height || (opts.horizontal ? Math.max(140, 36 * data.labels.length + 40) : 240);
    box.innerHTML = '<div class="sp-chart" style="height:' + height + 'px"><canvas role="img" aria-label="' + esc(opts.ariaLabel || 'Chart') + '"></canvas></div>' +
      (total === 0 ? '<p class="sp-empty-line">All values are zero for this period.</p>' : '') + tableHtml(data, opts.unit);
    if (!window.Chart) { box.querySelector('.sp-chart').remove(); return null; }
    var canvas = box.querySelector('canvas');
    var entry = { canvas: canvas, data: data, opts: opts, chart: new window.Chart(canvas, config(data, opts)) };
    charts.push(entry);
    return entry.chart;
  }

  /** Redraw every chart with the colours of the new theme. */
  new MutationObserver(function () {
    charts = charts.filter(function (e) { return document.body.contains(e.canvas); });
    charts.forEach(function (e) { e.chart.destroy(); e.chart = new window.Chart(e.canvas, config(e.data, e.opts)); });
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] });

  window.SPACE = window.SPACE || {};
  window.SPACE.charts = { bar: bar, LIGHT: LIGHT, DARK: DARK };
})();
