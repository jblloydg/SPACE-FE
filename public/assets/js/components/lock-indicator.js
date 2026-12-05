/**
 * SPACE — components/lock-indicator.js  (owner: FE-2)
 * Live "who is claiming" indicator (CLAUDE.md §4.10).
 * While a claim / overwrite screen is open it asks the server every few seconds
 * who holds the slot lock, and shows "[Name] is claiming this room…".
 *
 *   const lock = SPACE.LockIndicator(el, { room_id: 3, date: '2026-12-07', start_time: '08:00', end_time: '10:00', action: 'OVERWRITE' });
 *   lock.start();  ...  lock.stop();
 *   lock.isLocked  -> true while somebody else holds the lock (disable your Save button)
 *
 * Endpoint (proposed for BE-2): GET /slot-locks/status?room_id&date&start_time&end_time  (or ?offering_id for claims)
 *   -> { locked, holder: { id, name }, action, expires_at }
 */
(function (global) {
  'use strict';
  const SPACE = (global.SPACE = global.SPACE || {});

  SPACE.LockIndicator = function LockIndicator(el, params, opts) {
    const o = { interval: 2000, onChange: null, ...(opts || {}) };
    let timer = null;
    let locked = false;

    function show(status) {
      const wasLocked = locked;
      locked = !!status.locked;
      const verb = (status.action || 'CLAIM') === 'OVERWRITE' ? 'overwriting' : 'claiming';
      el.innerHTML = locked
        ? `<div class="alert alert-warning d-flex align-items-center gap-2 py-2 mb-0" role="status" aria-live="polite">
            <span class="spinner-grow spinner-grow-sm" aria-hidden="true"></span>
            <span><strong>${SPACE.ui.esc(status.holder ? status.holder.name : 'Someone')}</strong> is ${verb} this ${params.offering_id ? 'subject' : 'room'}… please wait.</span></div>`
        : `<div class="alert alert-success py-2 mb-0" role="status" aria-live="polite"><i class="bi bi-unlock"></i> Free: nobody else is ${verb} this right now.</div>`;
      if (wasLocked !== locked && o.onChange) o.onChange(locked, status);
    }

    async function poll() {
      try {
        const { data } = await SPACE.api.get('/slot-locks/status', params);
        show(data);
      } catch (e) {
        el.innerHTML = `<div class="text-muted small">Lock status unavailable (${SPACE.ui.esc(e.message)}).</div>`;
      }
    }

    return {
      start() { this.stop(); poll(); timer = setInterval(poll, o.interval); return this; },
      stop() { if (timer) clearInterval(timer); timer = null; },
      get isLocked() { return locked; },
    };
  };
})(window);
