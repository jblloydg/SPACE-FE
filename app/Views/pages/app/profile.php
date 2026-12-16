<?php
/**
 * SPACE — My profile (owner: FE-1). URL: /app/profile (any logged-in user, inside the app layout).
 * ------------------------------------------------------------------
 * On the page:
 *   1. Profile card    — photo, name, email, roles, student details (from $user, printed by PHP)
 *   2. My schedule     — this week as a grid: GET /api/v1/me/schedule (students) or /api/v1/me/timetable (teachers)
 * In the ☰ menu on the right (a side panel):
 *   3. Edit profile    — PUT /api/v1/me/profile   (same rules as the first-login form)
 *   4. Settings        — PUT /api/v1/me/preferences {theme | view}  (saved in COOKIES)
 *   5. Password        — PUT /api/v1/me/password: "Set a password" when has_password is false
 *                        (made with Google), else "Change password" (needs the current one)
 *   6. My QR           — GET /api/v1/me/qr, POST /api/v1/me/qr/reset (drawn in the browser)
 * The script is public/assets/js/pages/app-profile.js (the layout loads it by itself).
 * The first-login form (/profile) stays as it is; this page is for later changes.
 */

use App\Core\Cookie;

$row       = $user->row;
$data      = $user->toArray();
$student   = $user->studentProfile;                       // null for staff
$isStudent = $student !== null || in_array('STUDENT', $user->roleCodes(), true) || in_array('MAYOR', $user->roleCodes(), true);
$initials  = strtoupper(mb_substr($row['first_name'] ?? '', 0, 1) . mb_substr($row['last_name'] ?? '', 0, 1)) ?: '?';
$years     = [1 => '1st year', 2 => '2nd year', 3 => '3rd year', 4 => '4th year'];
$theme     = Cookie::getTheme();          // light | dark | system
$view      = Cookie::getPreferredView();  // day | week
$v = static fn (?string $x) => e($x ?? '');
$hasPassword = !empty($data['has_password']);  // false = made with Google, no password yet
$pwRules = [
    'length'  => '8 to 72 characters',
    'upper'   => 'An uppercase letter',
    'lower'   => 'A lowercase letter',
    'number'  => 'A number',
    'symbol'  => 'A symbol, like # or !',
    'nospace' => 'No spaces',
];
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Your account</span>
        <h1>My profile</h1>
    </div>
    <div class="sp-page-actions">
        <button type="button" class="btn btn-outline-secondary sp-icon-btn sp-profile-menu-btn" data-bs-toggle="offcanvas"
                data-bs-target="#profile-menu" aria-controls="profile-menu" aria-label="Profile menu: edit profile, settings, password, My QR">
            <i class="bi bi-list" aria-hidden="true"></i>
        </button>
    </div>
</div>

<div class="sp-profile-page">
        <!-- 1. Profile card -->
        <section class="sp-card sp-profile-card" aria-label="Profile summary">
            <div class="sp-profile-top">
                <span class="sp-profile-avatar">
                    <?php if (!empty($row['avatar_url'])): ?>
                        <img src="<?= e($row['avatar_url']) ?>" alt="" referrerpolicy="no-referrer">
                    <?php else: ?>
                        <?= e($initials) ?>
                    <?php endif; ?>
                </span>
                <div class="sp-profile-id">
                    <h2 data-name-display><?= e($data['name_first_last']) ?></h2>
                    <span class="sp-profile-email"><i class="bi bi-envelope" aria-hidden="true"></i><?= e($user->email) ?></span>
                    <div class="sp-profile-roles">
                        <?php foreach ($user->roles() as $code => $role): ?>
                            <span class="sp-chip" data-status="<?= $code === $data['active_role'] ? 'NEXT' : 'UPCOMING' ?>"><?= e($code === 'FACULTY' ? 'Instructor' : $role->label()) ?></span>
                        <?php endforeach; ?>
                    </div>
                </div>
            </div>
            <dl class="sp-profile-facts">
                <div><dt>In class lists</dt><dd data-name-list><?= e($data['name_last_first']) ?></dd></div>
                <?php if ($isStudent): ?>
                    <div><dt>Student ID</dt><dd data-fact="student_id"><?= e($student['student_id'] ?? '—') ?></dd></div>
                    <div><dt>Year level</dt><dd data-fact="year_level"><?= e($years[(int) ($student['year_level'] ?? 0)] ?? '—') ?></dd></div>
                    <div><dt>Pre-elective</dt><dd data-fact="pre_elective"><?= e($student['pre_elective_code'] ?? 'None') ?></dd></div>
                    <div><dt>Section</dt><dd data-fact="sections"><span class="text-body-secondary">Loading…</span></dd></div>
                <?php endif; ?>
            </dl>
        </section>

        <!-- 2. My schedule this week -->
        <section class="sp-card" aria-labelledby="sched-title">
            <div class="sp-card-head">
                <div>
                    <h2 id="sched-title"><?= $isStudent ? 'My schedule' : 'My teaching schedule' ?></h2>
                    <span class="sp-hint" data-week-label>This week</span>
                </div>
                <?php if ($isStudent && is_file(dirname(__DIR__) . '/student/schedule.php')): ?>
                    <a class="sp-more-link" href="<?= e(url('/student/schedule')) ?>">Open Schedule of the Week <i class="bi bi-arrow-right-short" aria-hidden="true"></i></a>
                <?php endif; ?>
            </div>
            <div class="sp-week" data-week data-view="week" data-source="<?= $isStudent ? 'schedule' : 'timetable' ?>">
                <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading your week…</p>
            </div>
        </section>
</div>

<!-- ☰ menu: Edit profile, Settings, Password, My QR (a side panel that opens from the right) -->
<div class="offcanvas offcanvas-end sp-profile-menu" tabindex="-1" id="profile-menu" aria-labelledby="profile-menu-title">
    <div class="offcanvas-header">
        <button type="button" class="btn btn-outline-secondary sp-icon-btn" data-menu-back hidden aria-label="Back to the menu">
            <i class="bi bi-arrow-left" aria-hidden="true"></i>
        </button>
        <h2 class="offcanvas-title fs-5" id="profile-menu-title" data-menu-title>Menu</h2>
        <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
    </div>
    <div class="offcanvas-body">
        <nav class="sp-menu-list" data-menu-home aria-label="Profile menu">
            <button type="button" class="sp-menu-item" data-menu-open="edit" data-title="Edit profile">
                <i class="bi bi-pencil-square" aria-hidden="true"></i>
                <span><strong>Edit profile</strong><small>Name<?= $isStudent ? ', student ID, year level' : '' ?></small></span>
                <i class="bi bi-chevron-right sp-shortcut-go" aria-hidden="true"></i>
            </button>
            <button type="button" class="sp-menu-item" data-menu-open="settings" data-title="Settings">
                <i class="bi bi-gear" aria-hidden="true"></i>
                <span><strong>Settings</strong><small>Theme and schedule view</small></span>
                <i class="bi bi-chevron-right sp-shortcut-go" aria-hidden="true"></i>
            </button>
            <button type="button" class="sp-menu-item" data-menu-open="password" data-title="<?= $hasPassword ? 'Change password' : 'Set a password' ?>">
                <i class="bi bi-key" aria-hidden="true"></i>
                <span><strong data-pw-menu-label><?= $hasPassword ? 'Change password' : 'Set a password' ?></strong><small data-pw-menu-hint><?= $hasPassword ? 'Sign in with your email and password' : 'So you can sign in without Google, even offline' ?></small></span>
                <i class="bi bi-chevron-right sp-shortcut-go" aria-hidden="true"></i>
            </button>
            <button type="button" class="sp-menu-item" data-menu-open="qr" data-title="My QR">
                <i class="bi bi-qr-code" aria-hidden="true"></i>
                <span><strong>My QR</strong><small>For attendance scanning</small></span>
                <i class="bi bi-chevron-right sp-shortcut-go" aria-hidden="true"></i>
            </button>
        </nav>

        <div class="sp-menu-panel" data-menu-panel="edit" hidden>
        <!-- Edit profile -->
        <section class="sp-menu-section" aria-labelledby="edit-title">
            <div class="sp-card-head">
                <h2 id="edit-title" class="visually-hidden">Edit profile</h2>
                <span class="sp-hint">Your name shows like this in every list.</span>
            </div>
            <form id="profile-form" class="sp-form-grid" novalidate>
                <div class="row g-3">
                    <div class="col-12">
                        <label class="form-label" for="pf-last">Last name</label>
                        <input class="form-control" id="pf-last" name="last_name" value="<?= $v($row['last_name']) ?>" maxlength="100" autocomplete="family-name" required>
                        <div class="invalid-feedback" data-error="last_name"></div>
                    </div>
                    <div class="col-12">
                        <label class="form-label" for="pf-first">First name</label>
                        <input class="form-control" id="pf-first" name="first_name" value="<?= $v($row['first_name']) ?>" maxlength="100" autocomplete="given-name" required>
                        <div class="invalid-feedback" data-error="first_name"></div>
                    </div>
                    <div class="col-12">
                        <label class="form-label" for="pf-middle">Middle name</label>
                        <input class="form-control" id="pf-middle" name="middle_name" value="<?= $v($row['middle_name']) ?>" maxlength="100" autocomplete="additional-name">
                        <div class="invalid-feedback" data-error="middle_name"></div>
                        <div class="form-check mt-2">
                            <input class="form-check-input" type="checkbox" id="pf-nomiddle" name="no_middle_name" <?= !empty($row['no_middle_name']) ? 'checked' : '' ?>>
                            <label class="form-check-label" for="pf-nomiddle">I have no middle name</label>
                        </div>
                    </div>
                    <div class="col-12">
                        <label class="form-label" for="pf-suffix">Suffix <span class="fw-normal">(optional)</span></label>
                        <select class="form-select" id="pf-suffix" name="suffix">
                            <option value="">None</option>
                            <?php foreach (\App\Services\ProfileService::SUFFIXES as $s): ?>
                                <option <?= ($row['suffix'] ?? '') === $s ? 'selected' : '' ?>><?= e($s) ?></option>
                            <?php endforeach; ?>
                        </select>
                        <div class="invalid-feedback" data-error="suffix"></div>
                    </div>

                    <?php if ($isStudent): ?>
                    <div class="col-12">
                        <label class="form-label" for="pf-sid">Student ID</label>
                        <input class="form-control" id="pf-sid" name="student_id" value="<?= $v($student['student_id'] ?? null) ?>" inputmode="numeric" data-format="student-id" placeholder="2026-0001" aria-describedby="pf-sid-help" required>
                        <div class="form-text" id="pf-sid-help">YYYY-XXXX, numbers only. The dash is added for you.</div>
                        <div class="invalid-feedback" data-error="student_id"></div>
                    </div>
                    <div class="col-6">
                        <label class="form-label" for="pf-year">Year level</label>
                        <select class="form-select" id="pf-year" name="year_level">
                            <?php foreach ($years as $n => $label): ?>
                                <option value="<?= $n ?>" <?= (int) ($student['year_level'] ?? 1) === $n ? 'selected' : '' ?>><?= e($label) ?></option>
                            <?php endforeach; ?>
                        </select>
                        <div class="invalid-feedback" data-error="year_level"></div>
                    </div>
                    <div class="col-6">
                        <label class="form-label" for="pf-pre">Pre-elective</label>
                        <select class="form-select" id="pf-pre" name="pre_elective_id" data-current="<?= (int) ($student['pre_elective_id'] ?? 0) ?>">
                            <option value="">None</option>
                        </select>
                        <div class="form-text">Required for 3rd and 4th year</div>
                        <div class="invalid-feedback" data-error="pre_elective_id"></div>
                    </div>
                    <?php endif; ?>
                </div>
                <div class="sp-form-actions justify-content-end">
                    <span class="me-auto small" data-form-status role="status"></span>
                    <button type="reset" class="btn btn-outline-secondary">Undo changes</button>
                    <button type="submit" class="btn btn-primary">Save changes</button>
                </div>
            </form>
        </section>
        </div>
        <div class="sp-menu-panel" data-menu-panel="settings" hidden>
        <!-- Settings -->
        <section class="sp-menu-section" aria-labelledby="settings-title">
            <h2 id="settings-title" class="visually-hidden">Settings</h2>
            <div>
                <span class="form-label d-block" id="theme-label">Theme</span>
                <div class="sp-segment" role="group" aria-labelledby="theme-label" data-pref="theme">
                    <button type="button" data-value="light" aria-pressed="<?= $theme === 'light' ? 'true' : 'false' ?>"><i class="bi bi-sun" aria-hidden="true"></i>Light</button>
                    <button type="button" data-value="dark" aria-pressed="<?= $theme === 'dark' ? 'true' : 'false' ?>"><i class="bi bi-moon-stars" aria-hidden="true"></i>Dark</button>
                    <button type="button" data-value="system" aria-pressed="<?= $theme === 'system' ? 'true' : 'false' ?>"><i class="bi bi-laptop" aria-hidden="true"></i>Device</button>
                </div>
            </div>
            <div>
                <span class="form-label d-block" id="view-label">Schedule opens in</span>
                <div class="sp-segment" role="group" aria-labelledby="view-label" data-pref="view">
                    <button type="button" data-value="day" aria-pressed="<?= $view === 'day' ? 'true' : 'false' ?>"><i class="bi bi-calendar-day" aria-hidden="true"></i>Day view</button>
                    <button type="button" data-value="week" aria-pressed="<?= $view === 'week' ? 'true' : 'false' ?>"><i class="bi bi-calendar-week" aria-hidden="true"></i>Week view</button>
                </div>
            </div>
            <p class="small text-body-secondary m-0">Saved on this device (in a cookie).</p>
            <a class="sp-more-link" href="<?= e(url('/app/settings')) ?>">All settings (recent rooms) <i class="bi bi-arrow-right-short" aria-hidden="true"></i></a>
        </section>

        </div>
        <div class="sp-menu-panel" data-menu-panel="password" hidden>
        <!-- Password: set (Google accounts) or change -->
        <section class="sp-menu-section" aria-labelledby="password-title">
            <h2 id="password-title" class="visually-hidden" data-pw-title><?= $hasPassword ? 'Change password' : 'Set a password' ?></h2>
            <p class="small text-body-secondary m-0" data-pw-intro><?= $hasPassword
                ? 'Type your current password, then the new one. Other devices that remembered you will need to sign in again.'
                : 'You signed up with Google. Set a password so you can also sign in with your email and password, even with no internet.' ?></p>
            <form id="password-form" class="sp-form-grid" data-has-password="<?= $hasPassword ? '1' : '0' ?>" novalidate>
                <div data-pw-current<?= $hasPassword ? '' : ' hidden' ?>>
                    <label class="form-label" for="pw-current">Current password</label>
                    <div class="input-group">
                        <input class="form-control" type="password" id="pw-current" name="current_password" maxlength="72"
                               autocomplete="current-password" aria-describedby="pw-current-error">
                        <button type="button" class="btn btn-outline-secondary" data-toggle-password="pw-current" aria-controls="pw-current" aria-pressed="false">Show</button>
                    </div>
                    <div class="invalid-feedback d-block" id="pw-current-error" hidden></div>
                </div>
                <div>
                    <label class="form-label" for="pw-new">New password</label>
                    <div class="input-group">
                        <input class="form-control" type="password" id="pw-new" name="password" maxlength="72"
                               autocomplete="new-password" aria-describedby="pw-new-rules pw-new-error" required>
                        <button type="button" class="btn btn-outline-secondary" data-toggle-password="pw-new" aria-controls="pw-new" aria-pressed="false">Show</button>
                    </div>
                    <ul class="sp-pw-rules" id="pw-new-rules" data-pw-rules="pw-new" aria-label="Password rules">
                        <?php foreach ($pwRules as $key => $label): ?>
                            <li data-rule="<?= e($key) ?>"><i class="bi bi-circle" aria-hidden="true"></i><span class="visually-hidden">not yet: </span><?= e($label) ?></li>
                        <?php endforeach; ?>
                    </ul>
                    <div class="invalid-feedback d-block" id="pw-new-error" hidden></div>
                </div>
                <div>
                    <label class="form-label" for="pw-confirm">Confirm new password</label>
                    <div class="input-group">
                        <input class="form-control" type="password" id="pw-confirm" name="password_confirm" maxlength="72"
                               autocomplete="new-password" aria-describedby="pw-confirm-error" required>
                        <button type="button" class="btn btn-outline-secondary" data-toggle-password="pw-confirm" aria-controls="pw-confirm" aria-pressed="false">Show</button>
                    </div>
                    <div class="invalid-feedback d-block" id="pw-confirm-error" hidden></div>
                </div>
                <div class="d-flex align-items-center gap-2 flex-wrap">
                    <span class="me-auto small" data-pw-status role="status"></span>
                    <button type="submit" class="btn btn-primary" data-pw-submit><?= $hasPassword ? 'Change password' : 'Set password' ?></button>
                </div>
            </form>
        </section>
        </div>
        <div class="sp-menu-panel" data-menu-panel="qr" hidden>
        <!-- My QR -->
        <section class="sp-menu-section" aria-labelledby="qr-title">
            <div class="sp-card-head">
                <h2 id="qr-title" class="visually-hidden">My QR</h2>
                <span class="sp-hint">For attendance</span>
            </div>
            <div class="sp-qr" data-qr>
                <div class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span>Loading…</div>
            </div>
            <p class="small text-body-secondary m-0" data-qr-note>Show this to your teacher (or class mayor) to be marked present.</p>
            <button type="button" class="btn btn-outline-secondary" data-qr-reset><i class="bi bi-arrow-repeat" aria-hidden="true"></i>Make a new QR</button>
        </section>
        </div>
    </div>
</div>

<!-- Class details (tap a class in the grid) -->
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

<script defer src="<?= e(url('/assets/vendor/qrcode/qrcode.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/schedule-ui.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/schedule-grid.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/auth-rules.js')) ?>"></script>
