<?php
/**
 * SPACE — Account settings (owner: FE-1). URL: /app/settings   ("Account settings" in the user menu)
 * ------------------------------------------------------------------
 * The settings kept in COOKIES (CLAUDE.md §11 — the defense must see setting, storing and retrieving):
 *   - Theme            PUT /api/v1/me/preferences {"theme":"light|dark|system"}  -> cookie "theme"
 *   - Schedule view    PUT /api/v1/me/preferences {"view":"week|day"}            -> cookie "view"
 *   - Recent rooms     read from GET /api/v1/me (preferences.last_viewed_rooms)  -> cookie set when a room page opens
 * plus My QR (GET /api/v1/me/qr, POST /api/v1/me/qr/reset) and links to the profile and the session/cookie page.
 * PHP reads the cookies below (Cookie::getTheme / getPreferredView) so the right buttons are pressed on load.
 * Script: public/assets/js/pages/app-settings.js
 */

use App\Core\Cookie;

$theme = Cookie::getTheme();          // light | dark | system
$view  = Cookie::getPreferredView();  // day | week
$isStudent = (bool) array_intersect(['STUDENT', 'MAYOR'], $user->roleCodes());
$pressed = static fn (bool $on): string => $on ? 'true' : 'false';
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Your account</span>
        <h1>Settings</h1>
    </div>
</div>

<div class="sp-cols">
    <div class="sp-col-main">
        <section class="sp-card" aria-labelledby="set-look-title">
            <div class="sp-card-head">
                <h2 id="set-look-title">Look</h2>
                <span class="sp-hint">Saved on this browser (cookie)</span>
            </div>
            <div class="sp-setting">
                <div class="sp-setting-text">
                    <strong id="set-theme-label">Theme</strong>
                    <span>"Device" follows your phone or computer setting.</span>
                </div>
                <div class="sp-segment" role="group" aria-labelledby="set-theme-label" data-pref="theme">
                    <button type="button" data-value="light" aria-pressed="<?= $pressed($theme === 'light') ?>"><i class="bi bi-sun" aria-hidden="true"></i> Light</button>
                    <button type="button" data-value="dark" aria-pressed="<?= $pressed($theme === 'dark') ?>"><i class="bi bi-moon" aria-hidden="true"></i> Dark</button>
                    <button type="button" data-value="system" aria-pressed="<?= $pressed($theme !== 'light' && $theme !== 'dark') ?>"><i class="bi bi-circle-half" aria-hidden="true"></i> Device</button>
                </div>
            </div>
            <div class="sp-setting">
                <div class="sp-setting-text">
                    <strong id="set-view-label">Schedule view</strong>
                    <span>How weekly schedules open on a computer. Phones always show the day list.</span>
                </div>
                <div class="sp-segment" role="group" aria-labelledby="set-view-label" data-pref="view">
                    <button type="button" data-value="week" aria-pressed="<?= $pressed($view === 'week') ?>"><i class="bi bi-calendar-week" aria-hidden="true"></i> Week</button>
                    <button type="button" data-value="day" aria-pressed="<?= $pressed($view === 'day') ?>"><i class="bi bi-list-ul" aria-hidden="true"></i> Day list</button>
                </div>
            </div>
        </section>

        <section class="sp-card" aria-labelledby="set-rooms-title">
            <div class="sp-card-head">
                <h2 id="set-rooms-title">Recently viewed rooms</h2>
                <span class="sp-hint">Saved on this browser (cookie)</span>
            </div>
            <div data-recent><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
        </section>

        <section class="sp-card" aria-labelledby="set-acc-title">
            <div class="sp-card-head"><h2 id="set-acc-title">Account</h2></div>
            <div class="sp-setting-links">
                <a class="sp-shortcut" href="<?= e(is_file(__DIR__ . '/profile.php') ? url('/app/profile') : url('/profile')) ?>">
                    <span class="sp-shortcut-icon" aria-hidden="true"><i class="bi bi-person"></i></span>
                    <span class="sp-shortcut-text"><strong>My profile</strong><span><?= $isStudent ? 'Name, student ID, year level' : 'Your name as shown in SPACE' ?></span></span>
                    <i class="bi bi-chevron-right sp-shortcut-go" aria-hidden="true"></i>
                </a>
                <a class="sp-shortcut" href="<?= e(url('/demo/state')) ?>">
                    <span class="sp-shortcut-icon" aria-hidden="true"><i class="bi bi-cookie"></i></span>
                    <span class="sp-shortcut-text"><strong>Session and cookies</strong><span>What SPACE keeps about this login</span></span>
                    <i class="bi bi-chevron-right sp-shortcut-go" aria-hidden="true"></i>
                </a>
            </div>
        </section>
    </div>

    <aside class="sp-col-side">
        <section class="sp-card" aria-labelledby="set-qr-title">
            <div class="sp-card-head">
                <h2 id="set-qr-title">My QR</h2>
                <?php if ($isStudent && is_file(dirname(__DIR__) . '/student/qr.php')): ?>
                    <a class="sp-more-link" href="<?= e(url('/student/qr')) ?>">Show big <i class="bi bi-arrows-angle-expand" aria-hidden="true"></i></a>
                <?php endif; ?>
            </div>
            <p class="sp-hint mb-0">For attendance scanning. It holds a random code only, never your ID number.</p>
            <div class="sp-qr" data-qr><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Making your QR…</p></div>
            <button type="button" class="btn btn-outline-secondary" data-qr-reset>
                <i class="bi bi-arrow-repeat" aria-hidden="true"></i> Make a new QR
            </button>
        </section>
    </aside>
</div>

<script defer src="<?= e(url('/assets/vendor/qrcode/qrcode.js')) ?>"></script>
