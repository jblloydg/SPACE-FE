<?php
/**
 * Two-step profile form (owner: FE-1). Rendered inside layout/app.php.
 * ------------------------------------------------------------------
 * Keep these when restyling:
 *   - field names:  last_name, first_name, middle_name, no_middle_name,
 *                   suffix, student_id, year_level, pre_elective_id
 *   - form actions: /profile/step1 (POST), /profile (POST)
 *   - the hidden _csrf field in both forms (Csrf::field())
 */
use App\Core\Csrf;

$v   = static fn (string $k) => e($values[$k] ?? '');
$bad = static fn (string $k): bool => !empty($errors[$k]);
$err = static fn (string $k): string => $bad($k) ? e(implode(' ', $errors[$k])) : '';
$cls = static fn (string $k, string $base = 'form-control'): string => $base . ($bad($k) ? ' is-invalid' : '');

$titles = [
    1 => ['Your profile', 'Step 1 of 2 · your name'],
    2 => ['Student details', 'Step 2 of 2 · student number'],
];
[$heading, $sub] = $isStudent ? $titles[$step] : ['Your profile', 'One step · your name'];
?>

<div class="sp-page-head">
    <div>
        <span class="sp-page-sub"><?= e($sub) ?></span>
        <h1><?= e($heading) ?></h1>
    </div>
    <div class="progress sp-form-progress" role="progressbar" aria-label="Profile progress"
         aria-valuenow="<?= $isStudent && $step === 2 ? 100 : 50 ?>" aria-valuemin="0" aria-valuemax="100">
        <div class="progress-bar" style="width: <?= $isStudent && $step === 2 ? 100 : 50 ?>%"></div>
    </div>
</div>

<div class="sp-cols">
    <div class="sp-col-main">
        <section class="sp-card">
            <?php if ($step === 1): ?>
                <form class="sp-form-grid" method="post" action="<?= e(url('/profile/step1')) ?>">
                    <?= Csrf::field() ?>

                    <div class="row g-3">
                        <div class="col-12 col-md-6">
                            <label class="form-label" for="last_name">Last name</label>
                            <input class="<?= $cls('last_name') ?>" id="last_name" name="last_name"
                                   value="<?= $v('last_name') ?>" required maxlength="100"
                                   autocomplete="family-name" <?= $bad('last_name') ? 'aria-describedby="last_name-err"' : '' ?>>
                            <?php if ($bad('last_name')): ?><div class="invalid-feedback" id="last_name-err"><?= $err('last_name') ?></div><?php endif; ?>
                        </div>
                        <div class="col-12 col-md-6">
                            <label class="form-label" for="first_name">First name</label>
                            <input class="<?= $cls('first_name') ?>" id="first_name" name="first_name"
                                   value="<?= $v('first_name') ?>" required maxlength="100"
                                   autocomplete="given-name" <?= $bad('first_name') ? 'aria-describedby="first_name-err"' : '' ?>>
                            <?php if ($bad('first_name')): ?><div class="invalid-feedback" id="first_name-err"><?= $err('first_name') ?></div><?php endif; ?>
                        </div>
                        <div class="col-12 col-md-6">
                            <label class="form-label" for="middle_name">Middle name</label>
                            <input class="<?= $cls('middle_name') ?>" id="middle_name" name="middle_name"
                                   value="<?= $v('middle_name') ?>" maxlength="100"
                                   autocomplete="additional-name" <?= $bad('middle_name') ? 'aria-describedby="middle_name-err"' : '' ?>>
                            <?php if ($bad('middle_name')): ?><div class="invalid-feedback" id="middle_name-err"><?= $err('middle_name') ?></div><?php endif; ?>
                        </div>
                        <div class="col-12 col-md-6">
                            <label class="form-label" for="suffix">Suffix</label>
                            <select class="<?= $cls('suffix', 'form-select') ?>" id="suffix" name="suffix"
                                    <?= $bad('suffix') ? 'aria-describedby="suffix-err"' : '' ?>>
                                <option value="">None</option>
                                <?php foreach ($suffixes as $s): ?>
                                    <option <?= ($values['suffix'] ?? '') === $s ? 'selected' : '' ?>><?= e($s) ?></option>
                                <?php endforeach; ?>
                            </select>
                            <?php if ($bad('suffix')): ?><div class="invalid-feedback" id="suffix-err"><?= $err('suffix') ?></div><?php endif; ?>
                        </div>
                    </div>

                    <div class="form-check">
                        <input class="form-check-input" type="checkbox" id="no_middle_name" name="no_middle_name" value="1"
                               <?= !empty($values['no_middle_name']) ? 'checked' : '' ?>>
                        <label class="form-check-label" for="no_middle_name">I have no middle name</label>
                    </div>

                    <div class="sp-form-actions">
                        <button class="btn btn-primary" type="submit"><?= $isStudent ? 'Next' : 'Save' ?></button>
                    </div>
                </form>
            <?php else: ?>
                <form class="sp-form-grid" method="post" action="<?= e(url('/profile')) ?>">
                    <?= Csrf::field() ?>

                    <div>
                        <label class="form-label" for="student_id">Student ID</label>
                        <input class="<?= $cls('student_id') ?>" id="student_id" name="student_id"
                               value="<?= $v('student_id') ?>" placeholder="<?= e($example) ?>" required
                               inputmode="numeric" data-format="student-id"
                               aria-describedby="student_id-help<?= $bad('student_id') ? ' student_id-err' : '' ?>">
                        <div class="form-text" id="student_id-help">YYYY-XXXX: the year you started, a dash, then 4 numbers. Numbers only; the dash is added for you.</div>
                        <?php if ($bad('student_id')): ?><div class="invalid-feedback" id="student_id-err"><?= $err('student_id') ?></div><?php endif; ?>
                    </div>

                    <div class="row g-3">
                        <div class="col-12 col-md-4">
                            <label class="form-label" for="year_level">Year level</label>
                            <select class="<?= $cls('year_level', 'form-select') ?>" id="year_level" name="year_level"
                                    <?= $bad('year_level') ? 'aria-describedby="year_level-err"' : '' ?>>
                                <?php for ($y = 1; $y <= 4; $y++): ?>
                                    <option value="<?= $y ?>" <?= (int) ($values['year_level'] ?? 1) === $y ? 'selected' : '' ?>><?= $y ?></option>
                                <?php endfor; ?>
                            </select>
                            <?php if ($bad('year_level')): ?><div class="invalid-feedback" id="year_level-err"><?= $err('year_level') ?></div><?php endif; ?>
                        </div>
                        <div class="col-12 col-md-8">
                            <label class="form-label" for="pre_elective_id">Pre-elective (3rd/4th year)</label>
                            <select class="<?= $cls('pre_elective_id', 'form-select') ?>" id="pre_elective_id" name="pre_elective_id"
                                    <?= $bad('pre_elective_id') ? 'aria-describedby="pre_elective_id-err"' : '' ?>>
                                <option value="">None</option>
                                <?php foreach ($preElectives as $pe): ?>
                                    <option value="<?= (int) $pe['id'] ?>" <?= (int) ($values['pre_elective_id'] ?? 0) === (int) $pe['id'] ? 'selected' : '' ?>><?= e($pe['code']) ?></option>
                                <?php endforeach; ?>
                            </select>
                            <?php if ($bad('pre_elective_id')): ?><div class="invalid-feedback" id="pre_elective_id-err"><?= $err('pre_elective_id') ?></div><?php endif; ?>
                        </div>
                    </div>

                    <div class="sp-form-actions">
                        <a class="btn btn-outline-secondary" href="<?= e(url('/profile?step=1')) ?>">Back</a>
                        <button class="btn btn-primary" type="submit">Save profile</button>
                    </div>
                </form>
            <?php endif; ?>
        </section>
    </div>

    <div class="sp-col-side">
        <section class="sp-card">
            <h2>How your name appears</h2>
            <p class="sp-hint">Lists and attendance</p>
            <p class="sp-preview"><?= $preview['lf'] !== '' ? e($preview['lf']) : '<span class="text-body-secondary">Last, First M.</span>' ?></p>
            <p class="sp-hint">Display</p>
            <p class="sp-preview"><?= $preview['fl'] !== '' ? e($preview['fl']) : '<span class="text-body-secondary">First M. Last</span>' ?></p>
            <p class="sp-hint">The system formats the name for you, so every list in SPACE looks the same.</p>
        </section>

        <section class="sp-card">
            <h2>Good to know</h2>
            <p class="sp-hint">Step 1 is kept in your session, so going back or reloading keeps what you typed.</p>
        </section>
    </div>
</div>
