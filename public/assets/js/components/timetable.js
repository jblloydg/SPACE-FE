/**
 * SPACE — components/timetable.js  (owner: FE-2)
 * Weekly timetable grid (and a day list) for schedules.
 *
 *   SPACE.Timetable(container, {
 *     days: schedule.days,              // { Monday: [entry, ...], ... } — same shape as GET /students/{id}/schedule
 *     view: 'week' | 'day',
 *     onEntryClick: (entry) => { ... },
 *   });
 *
 * entry: { start_time, end_time, subject_code, section_code, slot_type, room: { code }, status, note, date }
 * status RELEASED shows "There's no class in this hour"; MOVED / OVERWRITTEN show a badge.
 */
(function (global) {
  'use strict';
  const SPACE = (global.SPACE = global.SPACE || {});
  const { esc, time, badge } = SPACE.ui;

  const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const toMin = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };

  SPACE.Timetable = function Timetable(container, opts) {
    const o = { view: 'week', startHour: 7, endHour: 20, ...opts };
    let view = o.view === 'day' ? 'day' : 'week';
    let day = WEEK[(new Date().getDay() + 6) % 7];

    function entriesOf(d) { return ((o.days || {})[d] || []).slice().sort((a, b) => toMin(a.start_time) - toMin(b.start_time)); }

    function entryHtml(e) {
      const released = e.status === 'RELEASED';
      return `<div class="space-tt-title">${esc(e.subject_code)} <span class="text-muted">${esc(e.slot_type || '')}</span></div>
        <div class="space-tt-meta">${esc(e.section_code || '')} · ${esc(e.room ? e.room.code : '')}</div>
        <div class="space-tt-meta">${time(e.start_time)}–${time(e.end_time)}</div>
        ${released ? `<div class="space-tt-note">There's no class in this hour.</div>` : ''}
        ${e.status && !['SCHEDULED', 'RELEASED'].includes(e.status) ? badge(e.status) : ''}`;
    }

    function weekHtml() {
      const days = WEEK.filter((d, i) => i < 6 || entriesOf(d).length); // Sunday only when used
      const total = (o.endHour - o.startHour) * 60;
      const hours = [];
      for (let h = o.startHour; h <= o.endHour; h++) hours.push(h);
      return `<div class="space-tt" style="--tt-cols:${days.length}">
        <div class="space-tt-head"><div></div>${days.map((d) => `<div>${d.slice(0, 3)}</div>`).join('')}</div>
        <div class="space-tt-body">
          <div class="space-tt-hours">${hours.map((h) => `<div style="top:${((h - o.startHour) * 60 / total) * 100}%">${time(`${h}:00`)}</div>`).join('')}</div>
          ${days.map((d) => `<div class="space-tt-col" aria-label="${d}">
            ${hours.map((h) => `<div class="space-tt-line" style="top:${((h - o.startHour) * 60 / total) * 100}%"></div>`).join('')}
            ${entriesOf(d).map((e, i) => {
              const top = ((toMin(e.start_time) - o.startHour * 60) / total) * 100;
              const height = ((toMin(e.end_time) - toMin(e.start_time)) / total) * 100;
              return `<button type="button" class="space-tt-entry ${e.status === 'RELEASED' ? 'is-released' : ''} ${e.slot_type === 'LAB' ? 'is-lab' : ''}"
                style="top:${top}%;height:${height}%" data-day="${d}" data-i="${i}">${entryHtml(e)}</button>`;
            }).join('')}
          </div>`).join('')}
        </div></div>`;
    }

    function dayHtml() {
      const list = entriesOf(day);
      return `<div class="btn-group flex-wrap mb-3" role="group" aria-label="Day">${WEEK.slice(0, 6).map((d) =>
        `<button type="button" class="btn btn-sm ${d === day ? 'btn-primary' : 'btn-outline-primary'}" data-pick="${d}">${d.slice(0, 3)}</button>`).join('')}</div>
        ${list.length ? `<div class="list-group">${list.map((e, i) => `<button type="button" class="list-group-item list-group-item-action space-tt-row ${e.status === 'RELEASED' ? 'is-released' : ''}" data-day="${day}" data-i="${i}">
            <div class="fw-semibold">${time(e.start_time)} – ${time(e.end_time)}</div>${entryHtml(e)}</button>`).join('')}</div>`
          : SPACE.ui.empty(`No classes on ${day}.`, 'calendar-x')}`;
    }

    function render() {
      container.innerHTML = `<div class="d-flex justify-content-end mb-2"><div class="btn-group btn-group-sm" role="group" aria-label="View">
          <button type="button" class="btn ${view === 'week' ? 'btn-secondary' : 'btn-outline-secondary'}" data-view="week">Week</button>
          <button type="button" class="btn ${view === 'day' ? 'btn-secondary' : 'btn-outline-secondary'}" data-view="day">Day</button></div></div>
        ${view === 'week' ? weekHtml() : dayHtml()}`;
      container.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
        view = b.dataset.view;
        render();
        // Remember the preferred view in the back end's cookie (CLAUDE.md §11). Ignore failures.
        SPACE.api.put('/me/preferences', { view }).catch(() => {});
      }));
      container.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => { day = b.dataset.pick; render(); }));
      container.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => {
        if (o.onEntryClick) o.onEntryClick(entriesOf(b.dataset.day)[Number(b.dataset.i)]);
      }));
    }

    render();
    return { setDays(days) { o.days = days; render(); } };
  };
})(window);
