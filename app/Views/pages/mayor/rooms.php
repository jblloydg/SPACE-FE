<?php
/**
 * SPACE — Mayor: Request a room (owner: FE-1). URL: /mayor/rooms
 * ------------------------------------------------------------------
 * The mayor asks for a room for a review session or an org activity (CLAUDE.md §3, §4.6).
 * Requests from students and mayors always wait for the Program Head (FRONTEND-HANDOFF §5.2: read the returned status).
 *   - Lists       GET  /api/v1/reservations/types, GET /api/v1/rooms, GET /api/v1/sections (my section), GET /api/v1/config (15-min steps)
 *   - Dry run     POST /api/v1/reservations/check   -> ok_to_book, conflicts, suggestions
 *   - Send        POST /api/v1/reservations         {"room_id","type","date","start_time","end_time","purpose","section_id"?}
 *   - Mine        GET  /api/v1/reservations?mine=1
 *   - Cancel      POST /api/v1/reservations/{id}/cancel {"reason"?}
 * Script: public/assets/js/pages/mayor-rooms.js
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Class mayor</span>
        <h1>Request a room</h1>
    </div>
</div>

<div class="sp-cols">
    <div class="sp-col-main">
        <form class="sp-card" data-room-form novalidate aria-labelledby="rr-title">
            <div class="sp-card-head">
                <h2 id="rr-title">New request</h2>
                <span class="sp-hint">For review sessions and org activities</span>
            </div>

            <div class="sp-fields">
                <div>
                    <label class="form-label" for="rr-type">What for?</label>
                    <select class="form-select" id="rr-type" name="type" required></select>
                </div>
                <div data-section-wrap>
                    <label class="form-label" for="rr-section">Section</label>
                    <select class="form-select" id="rr-section" name="section_id"></select>
                </div>
                <div>
                    <label class="form-label" for="rr-room">Room</label>
                    <select class="form-select" id="rr-room" name="room_id" required></select>
                    <div class="invalid-feedback" data-error="room_id"></div>
                </div>
                <div>
                    <label class="form-label" for="rr-date">Date</label>
                    <input class="form-control" type="date" id="rr-date" name="date" required>
                    <div class="invalid-feedback" data-error="date"></div>
                </div>
                <div>
                    <label class="form-label" for="rr-start">Starts</label>
                    <select class="form-select" id="rr-start" name="start_time" required></select>
                    <div class="invalid-feedback" data-error="start_time"></div>
                </div>
                <div>
                    <label class="form-label" for="rr-end">Ends</label>
                    <select class="form-select" id="rr-end" name="end_time" required></select>
                    <div class="invalid-feedback" data-error="end_time"></div>
                </div>
            </div>
            <div>
                <label class="form-label" for="rr-purpose">Purpose</label>
                <input class="form-control" type="text" id="rr-purpose" name="purpose" maxlength="255" required
                       placeholder="Example: Midterm review session for IT 101">
                <div class="invalid-feedback" data-error="purpose"></div>
            </div>

            <div class="sp-room-check" data-check aria-live="polite"></div>

            <div class="sp-form-actions">
                <button type="submit" class="btn btn-primary" data-send disabled>Send request</button>
                <span class="sp-hint" data-send-hint>Pick a room, date and time first.</span>
            </div>
        </form>
    </div>

    <aside class="sp-col-side">
        <section class="sp-card" aria-labelledby="rr-mine-title">
            <div class="sp-card-head"><h2 id="rr-mine-title">My room requests</h2></div>
            <div data-mine>
                <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p>
            </div>
        </section>
    </aside>
</div>
