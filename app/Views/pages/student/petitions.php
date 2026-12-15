<?php
/**
 * SPACE — Petitions (owner: FE-1). URL: /student/petitions
 * ------------------------------------------------------------------
 * Petition / summer classes (CLAUDE.md §4.12). A petition only COUNTS how many students need a subject;
 * it is not enrollment. When enough students sign, the Program Head can open the class.
 *   - Browse       GET    /api/v1/petitions            (?mine=1 = only the ones I signed)
 *   - File         POST   /api/v1/petitions            {"subject_id","kind","term_id","availability":[…],"note"?}
 *   - Sign         POST   /api/v1/petitions/{id}/sign  {"availability":[…],"note"?}
 *   - Withdraw     DELETE /api/v1/petitions/{id}/sign
 *   - Lists        GET /api/v1/subjects, GET /api/v1/terms, GET /api/v1/config (15-minute time grid)
 * Script: public/assets/js/pages/student-petitions.js
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Petition and summer classes</span>
        <h1>Petitions</h1>
    </div>
    <div class="sp-page-actions">
        <button type="button" class="btn btn-primary" data-file>
            <i class="bi bi-plus-lg" aria-hidden="true"></i> File a petition
        </button>
    </div>
</div>

<p class="sp-petition-intro">
    A petition shows how many students need a subject. It is not enrollment.
    When enough students sign, the Program Head can open the class and a teacher takes it.
</p>

<div class="sp-filters">
    <div>
        <label class="form-label" for="pet-search">Search</label>
        <div class="sp-search">
            <i class="bi bi-search" aria-hidden="true"></i>
            <input id="pet-search" class="form-control" type="search" placeholder="Subject code or title" autocomplete="off" data-search>
        </div>
    </div>
    <div class="sp-filter-narrow">
        <label class="form-label" for="pet-kind">Kind</label>
        <select id="pet-kind" class="form-select" data-kind>
            <option value="">All</option>
            <option value="SUMMER">Summer class</option>
            <option value="REGULAR">During a semester</option>
        </select>
    </div>
    <div class="sp-filter-narrow">
        <label class="form-label" for="pet-show">Show</label>
        <select id="pet-show" class="form-select" data-show>
            <option value="active">Still taking signatures</option>
            <option value="mine">Only the ones I signed</option>
            <option value="all">All, including closed</option>
        </select>
    </div>
</div>

<div class="sp-petitions" data-list aria-live="polite">
    <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading petitions…</p>
</div>

<!-- File or sign: same window, with the times I can attend -->
<div class="modal fade" id="petition-form" tabindex="-1" aria-labelledby="petition-form-title" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <form class="modal-content" data-form novalidate>
            <div class="modal-header">
                <h2 class="modal-title fs-5" id="petition-form-title">File a petition</h2>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body sp-petition-form">
                <p class="mb-0" data-sign-what hidden></p>

                <div data-file-only>
                    <label class="form-label" for="pf-subject">Subject</label>
                    <select class="form-select" id="pf-subject" name="subject_id" required></select>
                    <div class="invalid-feedback" data-error="subject_id"></div>
                </div>
                <div class="sp-form-row" data-file-only>
                    <div>
                        <label class="form-label" for="pf-kind">Kind</label>
                        <select class="form-select" id="pf-kind" name="kind">
                            <option value="SUMMER">Summer class</option>
                            <option value="REGULAR">During a semester</option>
                        </select>
                    </div>
                    <div>
                        <label class="form-label" for="pf-term">Term</label>
                        <select class="form-select" id="pf-term" name="term_id"></select>
                        <div class="invalid-feedback" data-error="term_id"></div>
                    </div>
                </div>

                <fieldset class="sp-avail">
                    <legend class="form-label">When can you attend?</legend>
                    <p class="sp-avail-hint">Add every day and time that works for you. More choices help find a time most students can make.</p>
                    <div data-avail-rows></div>
                    <button type="button" class="btn btn-outline-secondary btn-sm" data-avail-add>
                        <i class="bi bi-plus" aria-hidden="true"></i> Add another time
                    </button>
                    <div class="invalid-feedback d-block" data-error="availability"></div>
                </fieldset>

                <div>
                    <label class="form-label" for="pf-note">Note <span class="sp-optional">(optional)</span></label>
                    <textarea class="form-control" id="pf-note" name="note" rows="2" maxlength="255"
                              placeholder="Example: I failed this subject last year."></textarea>
                </div>
                <div class="alert alert-danger mb-0" data-form-error hidden></div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Back</button>
                <button type="submit" class="btn btn-primary" data-submit>File petition</button>
            </div>
        </form>
    </div>
</div>
