<?php
/**
 * SPACE — My schedule, teacher's timetable (owner: FE-2). URL: /faculty/timetable  (?week_of=YYYY-MM-DD)
 * ------------------------------------------------------------------
 *   - Week grid (Monday–Saturday) or day list, same look as the student's Schedule of the Week
 *   - Each class shows its status for that date: Moved, Online, Off ("There's no class in this hour."),
 *     Waiting for the room, Overwritten, Holiday, Suspended; Done (gray) and Next (orange)
 *   - Tap a class → "Manage this class": turn it OFF (this date or every week), back ON, Move, Online, Undo
 *     (public/assets/js/class-manage.js)
 *   - My subjects this term: units and student counts
 * Data: GET /api/v1/me/timetable?week_of=…   View switch: PUT /api/v1/me/preferences {"view"} (cookie)
 * Script: public/assets/js/pages/faculty-timetable.js
 */

use App\Core\Cookie;

$view = Cookie::getPreferredView();   // day | week (cookie)
?>
<div class="sp-page-head sp-week-head">
    <div>
        <span class="sp-page-sub" data-term>Your classes</span>
        <h1>My schedule</h1>
    </div>
    <div class="sp-week-nav" role="group" aria-label="Choose a week">
        <button type="button" class="btn btn-outline-secondary sp-icon-btn" data-week-go="-1" aria-label="Previous week">
            <i class="bi bi-chevron-left" aria-hidden="true"></i>
        </button>
        <span class="sp-week-range" data-range aria-live="polite">This week</span>
        <button type="button" class="btn btn-outline-secondary sp-icon-btn" data-week-go="1" aria-label="Next week">
            <i class="bi bi-chevron-right" aria-hidden="true"></i>
        </button>
        <button type="button" class="btn btn-primary" data-week-go="0">This week</button>
    </div>
</div>

<p class="sp-page-help"><i class="bi bi-hand-index" aria-hidden="true"></i>
    Tap a class to turn it off for a day, move it to another room or time, or hold it online.</p>

<div class="sp-week-tools">
    <ul class="sp-legend" aria-label="What the colours mean">
        <li><span class="sp-legend-swatch is-f2f" aria-hidden="true"></span>Face-to-face</li>
        <li><span class="sp-legend-swatch is-online" aria-hidden="true"></span>Online</li>
        <li><span class="sp-legend-swatch is-moved" aria-hidden="true"></span>Moved / waiting</li>
        <li><span class="sp-legend-swatch is-next" aria-hidden="true"></span>Next class</li>
        <li><span class="sp-legend-swatch is-done" aria-hidden="true"></span>Done</li>
        <li><span class="sp-legend-swatch is-off" aria-hidden="true"></span>Off</li>
    </ul>
    <div class="sp-segment sp-view-switch" role="group" aria-label="Show the week as">
        <button type="button" data-view="week" aria-pressed="<?= $view === 'week' ? 'true' : 'false' ?>"><i class="bi bi-calendar-week" aria-hidden="true"></i> Week</button>
        <button type="button" data-view="day" aria-pressed="<?= $view === 'day' ? 'true' : 'false' ?>"><i class="bi bi-list-ul" aria-hidden="true"></i> Day list</button>
    </div>
</div>

<div data-warnings></div>

<div class="sp-week" data-week data-view="<?= e($view) ?>">
    <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading your week…</p>
</div>

<section class="sp-card" aria-labelledby="load-title">
    <div class="sp-card-head">
        <h2 id="load-title">My subjects this term</h2>
        <span class="sp-hint" data-load-total></span>
    </div>
    <div data-offerings></div>
</section>

<script defer src="<?= e(url('/assets/js/schedule-ui.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/schedule-grid.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/class-manage.js')) ?>"></script>
