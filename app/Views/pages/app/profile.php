<?php
/**
 * SPACE — My profile (owner: FE-1). URL: /app/profile (any logged-in user, inside the app layout).
 * ------------------------------------------------------------------
 * Four parts:
 *   1. Profile card    — photo, name, email, roles, student details (from $user, printed by PHP)
 *   2. Edit my info    — PUT /api/v1/me/profile   (same rules as the first-login form)
 *   3. Settings        — PUT /api/v1/me/preferences {theme | view}  (saved in COOKIES)
 *   4. My QR           — GET /api/v1/me/qr, POST /api/v1/me/qr/reset (drawn in the browser)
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
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Your account</span>
        <h1>My profile</h1>
    </div>
</div>

<div class="sp-cols">
    <div class="sp-col-main">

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

        <!-- 2. Edit my info -->
        <section class="sp-card" aria-labelledby="edit-title">
            <div class="sp-card-head">
                <h2 id="edit-title">Edit my info</h2>
                <span class="sp-hint">Your name shows like this in every list</span>
            </div>
            <form id="profile-form" class="sp-form-grid" novalidate>
                <div class="row g-3">
                    <div class="col-md-6">
                        <label class="form-label" for="pf-last">Last name</label>
                        <input class="form-control" id="pf-last" name="last_name" value="<?= $v($row['last_name']) ?>" maxlength="100" autocomplete="family-name" required>
                        <div class="invalid-feedback" data-error="last_name"></div>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label" for="pf-first">First name</label>
                        <input class="form-control" id="pf-first" name="first_name" value="<?= $v($row['first_name']) ?>" maxlength="100" autocomplete="given-name" required>
                        <div class="invalid-feedback" data-error="first_name"></div>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label" for="pf-middle">Middle name</label>
                        <input class="form-control" id="pf-middle" name="middle_name" value="<?= $v($row['middle_name']) ?>" maxlength="100" autocomplete="additional-name">
                        <div class="invalid-feedback" data-error="middle_name"></div>
                        <div class="form-check mt-2">
                            <input class="form-check-input" type="checkbox" id="pf-nomiddle" name="no_middle_name" <?= !empty($row['no_middle_name']) ? 'checked' : '' ?>>
                            <label class="form-check-label" for="pf-nomiddle">I have no middle name</label>
                        </div>
                    </div>
                    <div class="col-md-6">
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
                    <div class="col-md-6">
                        <label class="form-label" for="pf-sid">Student ID</label>
                        <input class="form-control" id="pf-sid" name="student_id" value="<?= $v($student['student_id'] ?? null) ?>" maxlength="30" inputmode="numeric" required>
                        <div class="invalid-feedback" data-error="student_id"></div>
                    </div>
                    <div class="col-md-3 col-6">
                        <label class="form-label" for="pf-year">Year level</label>
                        <select class="form-select" id="pf-year" name="year_level">
                            <?php foreach ($years as $n => $label): ?>
                                <option value="<?= $n ?>" <?= (int) ($student['year_level'] ?? 1) === $n ? 'selected' : '' ?>><?= e($label) ?></option>
                            <?php endforeach; ?>
                        </select>
                        <div class="invalid-feedback" data-error="year_level"></div>
                    </div>
                    <div class="col-md-3 col-6">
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

    <div class="sp-col-side">
        <!-- 3. Settings (cookies) -->
        <section class="sp-card" aria-labelledby="settings-title">
            <h2 id="settings-title">Settings</h2>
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
        </section>

        <!-- 4. My QR -->
        <section class="sp-card" aria-labelledby="qr-title">
            <div class="sp-card-head">
                <h2 id="qr-title">My QR</h2>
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

<script defer src="<?= e(url('/assets/vendor/qrcode/qrcode.js')) ?>"></script>
