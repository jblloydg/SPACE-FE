<?php
/**
 * SPACE — Sections (owner: FE-2). URL: /adviser/sections
 * ------------------------------------------------------------------
 * Sections are made again every term (CLAUDE.md §4.1). Code builder:
 *   year level → pre-elective (3rd/4th year only, picked by hand) → letter → generated code (editable for exceptions)
 *   1st/2nd year: IT + year + letter (e.g. IT1A) · 3rd/4th: IT + pre-elective + year + letter (e.g. ITBAN3A)
 *   The code must be unique in the term. No section codes are written in this page: they come from the API.
 *   - Terms              GET /api/v1/terms (the active one first)
 *   - Pre-electives      GET /api/v1/pre-electives  (admin-managed list, never typed here)
 *   - Preview            GET /api/v1/sections/preview-code?year_level=&pre_elective_id=&letter=
 *   - My sections        GET /api/v1/sections?adviser_id=<me>&term_id=
 *   - Create / edit      POST /api/v1/sections, PUT /api/v1/sections/{id}  {"term_id","year_level","pre_elective_id","letter","code"?}
 *   - Delete             DELETE /api/v1/sections/{id}  (refused while the section still has subjects)
 * Script: public/assets/js/pages/adviser-sections.js (+ staff-ui.js)
 */

// The admin opens the same page for EVERY section (app/Views/pages/admin/sections.php sets $scopeAll = true).
$scopeAll = !empty($scopeAll);
?>
<div class="sp-page-head" data-scope="<?= $scopeAll ? 'all' : 'mine' ?>">
    <div>
        <span class="sp-page-sub"><?= $scopeAll ? 'Admin · every section' : 'Batch adviser' ?></span>
        <h1>Sections</h1>
    </div>
    <div class="sp-page-actions">
        <label class="visually-hidden" for="sc-term-filter">Term</label>
        <select class="form-select" id="sc-term-filter" data-term-filter></select>
    </div>
</div>

<div class="sp-cols">
    <div class="sp-col-main">
        <section class="sp-card" aria-labelledby="list-title">
            <div class="sp-card-head">
                <h2 id="list-title"><?= $scopeAll ? 'Sections' : 'My sections' ?></h2>
                <span class="sp-hint" data-count></span>
            </div>
            <div data-list><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
        </section>
    </div>

    <aside class="sp-col-side">
        <form class="sp-card sp-code-builder" data-form novalidate aria-labelledby="form-title">
            <div class="sp-card-head">
                <h2 id="form-title" data-form-title>New section</h2>
                <button type="button" class="btn btn-outline-secondary btn-sm" data-cancel-edit hidden>Cancel edit</button>
            </div>

            <div>
                <label class="form-label" for="sc-term">Term</label>
                <select class="form-select" id="sc-term" name="term_id"></select>
            </div>

            <?php if ($scopeAll): ?>
            <div>
                <label class="form-label" for="sc-adviser">Batch adviser</label>
                <select class="form-select" id="sc-adviser" name="adviser_id" required></select>
                <div class="invalid-feedback d-block" data-field-error="adviser_id" hidden></div>
            </div>
            <?php endif; ?>

            <fieldset>
                <legend class="form-label">1. Year level</legend>
                <div class="sp-segment" role="group" aria-label="Year level" data-years>
                    <button type="button" data-year="1" aria-pressed="true">1st</button>
                    <button type="button" data-year="2" aria-pressed="false">2nd</button>
                    <button type="button" data-year="3" aria-pressed="false">3rd</button>
                    <button type="button" data-year="4" aria-pressed="false">4th</button>
                </div>
            </fieldset>

            <div data-pe-wrap hidden>
                <label class="form-label" for="sc-pe">2. Pre-elective</label>
                <select class="form-select" id="sc-pe" name="pre_elective_id"></select>
                <div class="form-text">3rd and 4th year sections belong to one pre-elective track. Pick it by hand.</div>
                <div class="invalid-feedback d-block" data-field-error="pre_elective_id" hidden></div>
            </div>

            <div>
                <label class="form-label" for="sc-letter"><span data-letter-step>2</span>. Letter</label>
                <input class="form-control sp-letter-input" id="sc-letter" name="letter" maxlength="1" autocomplete="off" value="A" required
                       aria-describedby="sc-letter-help">
                <div class="form-text" id="sc-letter-help">One letter: A, B, C…</div>
                <div class="invalid-feedback d-block" data-field-error="letter" hidden></div>
            </div>

            <div class="sp-code-preview">
                <span class="sp-code-label">Section code</span>
                <output class="sp-code-value" data-code-preview aria-live="polite">—</output>
                <label class="sp-inline-check"><input class="form-check-input" type="checkbox" data-own-code> Use a different code (exception)</label>
                <input class="form-control" id="sc-code" name="code" maxlength="20" autocomplete="off" data-format="upper-code" hidden aria-label="Section code">
                <div class="invalid-feedback d-block" data-field-error="code" hidden></div>
            </div>

            <div class="sp-form-actions">
                <button type="submit" class="btn btn-primary" data-save>Create section</button>
                <span class="sp-hint" data-form-status role="status"></span>
            </div>
        </form>
    </aside>
</div>

<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
