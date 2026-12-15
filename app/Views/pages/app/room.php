<?php
/**
 * SPACE — Room page (owner: FE-1). URL: /app/room?id=ROOM_ID   (any logged-in user)
 * ------------------------------------------------------------------
 * One room: details, photos, and its schedule for a day or a week, with who holds each time
 * ("Reserved · name" = original holder, "Scheduled · name" = got it by queue or overwrite) and the free times.
 * A released class shows as "Available — There's no class in this hour" with no subject or teacher (§4.7).
 *   - GET  /api/v1/rooms/{id}
 *   - GET  /api/v1/rooms/{id}/schedule?date=YYYY-MM-DD&days=1|7   -> per day: items, free, blocked, queue
 *   - POST /api/v1/me/recent-rooms {"room_id"}   (the "recently viewed rooms" cookie)
 * Script: public/assets/js/pages/app-room.js
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub" data-room-sub><a href="<?= e(url('/app/rooms')) ?>">IT rooms</a></span>
        <h1 data-room-title>Room</h1>
    </div>
    <div class="sp-page-actions" data-room-actions></div>
</div>

<div data-room-error></div>

<div class="sp-cols" data-room-body>
    <div class="sp-col-main">
        <section class="sp-card" aria-labelledby="room-sched-title">
            <div class="sp-card-head">
                <h2 id="room-sched-title">Schedule</h2>
                <div class="sp-segment sp-room-view" role="group" aria-label="Show">
                    <button type="button" data-days="1" aria-pressed="true">Day</button>
                    <button type="button" data-days="7" aria-pressed="false">Week</button>
                </div>
            </div>
            <div class="sp-room-nav">
                <button type="button" class="btn btn-outline-secondary sp-icon-btn" data-step="-1" aria-label="Earlier"><i class="bi bi-chevron-left" aria-hidden="true"></i></button>
                <label class="visually-hidden" for="room-date">Date</label>
                <input class="form-control" type="date" id="room-date" data-date>
                <button type="button" class="btn btn-outline-secondary sp-icon-btn" data-step="1" aria-label="Later"><i class="bi bi-chevron-right" aria-hidden="true"></i></button>
                <button type="button" class="btn btn-outline-secondary" data-today>Today</button>
            </div>
            <div data-schedule aria-live="polite">
                <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading the schedule…</p>
            </div>
        </section>
    </div>

    <aside class="sp-col-side">
        <section class="sp-card" aria-labelledby="room-info-title">
            <h2 id="room-info-title" class="visually-hidden">Room details</h2>
            <div data-room-photos></div>
            <dl class="sp-subject-facts" data-room-facts></dl>
        </section>
        <section class="sp-card sp-rules" aria-labelledby="room-words-title">
            <h2 id="room-words-title">What the words mean</h2>
            <ul>
                <li><i class="bi bi-person" aria-hidden="true"></i> <span><strong>Reserved</strong>: the person who booked it first.</span></li>
                <li><i class="bi bi-arrow-left-right" aria-hidden="true"></i> <span><strong>Scheduled</strong>: the person who got it from the queue or by overwrite.</span></li>
                <li><i class="bi bi-hourglass-split" aria-hidden="true"></i> <span><strong>Queue</strong>: people waiting for that time.</span></li>
            </ul>
        </section>
    </aside>
</div>
