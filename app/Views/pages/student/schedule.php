<?php
/**
 * SPACE — Schedule of the Week (owner: FE-1). URL: /student/schedule   (?week_of=YYYY-MM-DD for another week)
 * ------------------------------------------------------------------
 * Design: team export "Schedule.dc.html".
 *   - Week grid Monday–Saturday (Sunday only when a class falls on it), today in orange
 *   - Day list instead of the grid on phones, or everywhere when the "view" cookie is "day"
 *   - Every daily status: Moved, Online (+ Meet link), "There's no class in this hour.", Waiting for room,
 *     Overwritten, Holiday, Suspended; Done (gray) and Next class (orange)
 *   - Tap a class for its details (teacher, room, note, Meet link)
 *   - "This week's subjects by class mode" (face-to-face / online)
 *   - Download: phone wallpaper (PNG), PDF to print, week picture — drawn in the browser (schedule-export.js)
 *     from GET /api/v1/me/schedule WITHOUT week_of (the regular weekly classes)
 * Data: GET /api/v1/me/schedule?week_of=…   View switch: PUT /api/v1/me/preferences {"view": "day"|"week"} (cookie)
 * Script: public/assets/js/pages/student-schedule.js + the shared public/assets/js/schedule-ui.js
 */

use App\Core\Cookie;

$view = Cookie::getPreferredView();   // day | week (cookie)
$me   = $user->toArray();              // name for the downloaded schedule
?>
<div class="sp-page-head sp-week-head">
    <div>
        <span class="sp-page-sub" data-term>Your classes</span>
        <h1>Schedule of the Week</h1>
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
        <div class="dropdown" data-download
             data-name="<?= e($me['name_first_last'] ?? '') ?>" data-student-id="<?= e($user->studentProfile['student_id'] ?? '') ?>">
            <button type="button" class="btn btn-dark dropdown-toggle" data-bs-toggle="dropdown" aria-expanded="false">
                <i class="bi bi-download" aria-hidden="true"></i> Download
            </button>
            <ul class="dropdown-menu dropdown-menu-end sp-download-menu">
                <li><span class="dropdown-header">Your regular weekly classes</span></li>
                <li><button type="button" class="dropdown-item" data-export="wallpaper">
                    <i class="bi bi-phone" aria-hidden="true"></i>
                    <span><strong>Phone wallpaper</strong><small>Picture for your lock screen</small></span></button></li>
                <li><button type="button" class="dropdown-item" data-export="pdf">
                    <i class="bi bi-file-earmark-pdf" aria-hidden="true"></i>
                    <span><strong>PDF to print</strong><small>A4, landscape</small></span></button></li>
                <li><button type="button" class="dropdown-item" data-export="weekImage">
                    <i class="bi bi-image" aria-hidden="true"></i>
                    <span><strong>Week picture</strong><small>PNG, landscape</small></span></button></li>
            </ul>
        </div>
    </div>
</div>

<div class="sp-week-tools">
    <ul class="sp-legend" aria-label="What the colours mean">
        <li><span class="sp-legend-swatch is-f2f" aria-hidden="true"></span>Face-to-face</li>
        <li><span class="sp-legend-swatch is-online" aria-hidden="true"></span>Online (Google Meet)</li>
        <li><span class="sp-legend-swatch is-next" aria-hidden="true"></span>Next class</li>
        <li><span class="sp-legend-swatch is-done" aria-hidden="true"></span>Done</li>
        <li><span class="sp-legend-swatch is-off" aria-hidden="true"></span>No class</li>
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

<section class="sp-modes" aria-labelledby="modes-title">
    <h2 id="modes-title">This week's subjects by class mode</h2>
    <div class="sp-modes-grid" data-modes></div>
</section>

<!-- Phone wallpaper: pick a colour, see a preview, download -->
<div class="modal fade" id="wallpaper-modal" tabindex="-1" aria-labelledby="wallpaper-title" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
            <div class="modal-header">
                <h2 class="modal-title fs-5" id="wallpaper-title">Phone wallpaper</h2>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body sp-wallpaper">
                <div class="sp-wallpaper-preview">
                    <canvas data-wallpaper-preview role="img" aria-label="Preview of your wallpaper"></canvas>
                </div>
                <div class="sp-wallpaper-side">
                    <p class="sp-wallpaper-label" id="wallpaper-colours">Colour</p>
                    <div class="sp-swatches" role="group" aria-labelledby="wallpaper-colours">
                        <button type="button" data-style="lavender" aria-pressed="true"><span class="sp-swatch is-lavender" aria-hidden="true"></span>Lavender</button>
                        <button type="button" data-style="peach" aria-pressed="false"><span class="sp-swatch is-peach" aria-hidden="true"></span>Peach</button>
                        <button type="button" data-style="sky" aria-pressed="false"><span class="sp-swatch is-sky" aria-hidden="true"></span>Sky</button>
                        <button type="button" data-style="mint" aria-pressed="false"><span class="sp-swatch is-mint" aria-hidden="true"></span>Mint</button>
                        <button type="button" data-style="dark" aria-pressed="false"><span class="sp-swatch is-dark" aria-hidden="true"></span>Simple dark</button>
                    </div>
                    <p class="sp-wallpaper-note">Your regular weekly classes, sized for a phone lock screen (1080 × 2340).</p>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Close</button>
                <button type="button" class="btn btn-primary" data-wallpaper-save><i class="bi bi-download" aria-hidden="true"></i> Download wallpaper</button>
            </div>
        </div>
    </div>
</div>

<!-- Class details (opened by tapping a class in the grid) -->
<div class="modal fade" id="class-detail" tabindex="-1" aria-labelledby="class-detail-title" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
            <div class="modal-header">
                <h2 class="modal-title fs-5" id="class-detail-title">Class</h2>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body" data-detail-body></div>
        </div>
    </div>
</div>

<script defer src="<?= e(url('/assets/js/schedule-ui.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/schedule-grid.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/schedule-wallpaper.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/schedule-export.js')) ?>"></script>
