<?php
/**
 * SPACE — Vacant Room Finder (owner: FE-1). URL: /app/rooms   (any logged-in user)
 * ------------------------------------------------------------------
 * Which IT rooms are free now, or at a chosen date + time, for how long, with enough seats (CLAUDE.md §4.6).
 *   - Free rooms     GET /api/v1/rooms/vacant?at=YYYY-MM-DDTHH:MM&duration=60&capacity=30&room_type=
 *   - Recent rooms   GET /api/v1/me (preferences.last_viewed_rooms, a cookie) + GET /api/v1/rooms
 *   - Time steps     GET /api/v1/config (time_grid: 15-minute steps)
 * A released class leaves its room free: it simply shows here as a free room (no teacher name).
 * Script: public/assets/js/pages/app-rooms.js
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">IT rooms</span>
        <h1>Find a free room</h1>
    </div>
</div>

<form class="sp-filters sp-finder" data-finder novalidate>
    <div class="sp-filter-when">
        <span class="form-label" id="finder-when">When</span>
        <div class="sp-segment" role="group" aria-labelledby="finder-when">
            <button type="button" data-when="now" aria-pressed="true">Now</button>
            <button type="button" data-when="later" aria-pressed="false">Pick a time</button>
        </div>
    </div>
    <div data-later hidden>
        <label class="form-label" for="finder-date">Date</label>
        <input class="form-control" type="date" id="finder-date">
    </div>
    <div data-later hidden>
        <label class="form-label" for="finder-time">From</label>
        <select class="form-select" id="finder-time"></select>
    </div>
    <div>
        <label class="form-label" for="finder-duration">For how long</label>
        <select class="form-select" id="finder-duration">
            <option value="30">30 minutes</option>
            <option value="60" selected>1 hour</option>
            <option value="90">1 hour 30 minutes</option>
            <option value="120">2 hours</option>
            <option value="180">3 hours</option>
            <option value="240">4 hours</option>
        </select>
    </div>
    <div>
        <label class="form-label" for="finder-capacity">At least (seats)</label>
        <input class="form-control" type="number" id="finder-capacity" min="0" step="5" inputmode="numeric" placeholder="Any">
    </div>
    <div>
        <label class="form-label" for="finder-type">Room type</label>
        <select class="form-select" id="finder-type">
            <option value="">Any</option>
            <option value="CLASSROOM">Classroom</option>
            <option value="LABORATORY">Laboratory</option>
        </select>
    </div>
</form>

<div class="sp-recent" data-recent hidden>
    <span class="sp-recent-label">Recently viewed:</span>
    <div class="sp-recent-list" data-recent-list></div>
</div>

<section aria-labelledby="finder-result-title">
    <h2 class="visually-hidden" id="finder-result-title">Free rooms</h2>
    <p class="sp-finder-summary" data-summary aria-live="polite"></p>
    <div class="sp-room-grid" data-results>
        <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Looking for free rooms…</p>
    </div>
</section>
