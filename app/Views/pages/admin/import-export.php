<?php
/**
 * SPACE — Import and export (owner: FE-2). URL: /admin/import-export
 * ------------------------------------------------------------------
 * Import (Admin):  POST /api/v1/imports/rooms|schedule
 *                  {"source":"csv","csv":"<file text>","strict"?}  or  {"source":"sheets","range"?,"strict"?}
 *                  All-or-nothing. 422 IMPORT_ROW_INVALID names the row; IMPORT_EMPTY; 502 SHEETS_SERVICE_DOWN.
 *                  Weekly clashes come back as warnings (or stop everything with strict).
 *                  Columns: database/import/templates/README.md (the page can download a template).
 * Export:          GET  /api/v1/exports/{report}          table as JSON (preview)
 *                  GET  /api/v1/exports/{report}?format=csv   download
 *                  POST /api/v1/exports/{report}          its own tab of the Google Sheet
 *                  report = daily | teaching-load | faculty-activity | room-usage | petition-demand
 * Script: public/assets/js/pages/admin-import-export.js (+ staff-ui.js)
 */
?>
<div class="sp-page-head">
    <div><span class="sp-page-sub">Admin</span><h1>Import and export</h1></div>
</div>

<div class="sp-stack">
    <section class="sp-card" aria-labelledby="im-title">
        <div class="sp-card-head"><div><h2 id="im-title">Import</h2>
            <span class="sp-hint">Load rooms or the posted class schedule from a CSV file or the Google Sheet. Rows with the same code are updated, not doubled.</span></div></div>
        <form data-import novalidate>
            <div class="sp-fields">
                <fieldset>
                    <legend class="form-label">What</legend>
                    <label class="sp-inline-check me-3"><input class="form-check-input" type="radio" name="type" value="rooms" checked> Rooms</label>
                    <label class="sp-inline-check"><input class="form-check-input" type="radio" name="type" value="schedule"> Class schedule</label>
                    <div class="form-text" data-type-help></div>
                </fieldset>
                <fieldset>
                    <legend class="form-label">From</legend>
                    <label class="sp-inline-check me-3"><input class="form-check-input" type="radio" name="source" value="csv" checked> A CSV file</label>
                    <label class="sp-inline-check"><input class="form-check-input" type="radio" name="source" value="sheets"> The Google Sheet</label>
                    <div class="form-text" data-sheet-help></div>
                </fieldset>
                <div class="sp-fields-wide" data-csv-box>
                    <label class="form-label" for="im-file">CSV file</label>
                    <input class="form-control" type="file" id="im-file" accept=".csv,text/csv">
                    <div class="form-text" data-file-info>Save the sheet as "CSV UTF-8". The first row must be the column names.</div>
                    <div class="invalid-feedback d-block" data-field-error="csv" hidden></div>
                </div>
                <div data-range-box hidden>
                    <label class="form-label" for="im-range">Sheet tab <span class="text-body-secondary">(optional)</span></label>
                    <input class="form-control" id="im-range" maxlength="100" placeholder="rooms">
                    <div class="form-text">Leave empty to use the tab with the usual name.</div>
                </div>
                <div class="sp-fields-wide" data-strict-box hidden>
                    <label class="sp-inline-check"><input class="form-check-input" type="checkbox" id="im-strict"> Stop the whole import if a class clashes with another</label>
                    <div class="form-text">Off: clashing classes are still added and listed as warnings so you can fix them after.</div>
                </div>
            </div>
            <details class="sp-columns mt-3">
                <summary>Columns and a template</summary>
                <div data-columns></div>
            </details>
            <div class="d-flex flex-wrap gap-2 mt-3">
                <button type="submit" class="btn btn-primary" data-run><i class="bi bi-upload" aria-hidden="true"></i> Import</button>
            </div>
        </form>
        <div class="mt-3" data-result aria-live="polite"></div>
    </section>

    <section class="sp-card" aria-labelledby="ex-title">
        <div class="sp-card-head">
            <div><h2 id="ex-title">Export a report</h2><span class="sp-hint">Download it as CSV (opens in Excel) or send it to its own tab of the Google Sheet.</span></div>
        </div>
        <div class="sp-crud-tools">
            <div class="sp-crud-filters" data-ex-filters>
                <label class="visually-hidden" for="ex-report">Report</label>
                <select class="form-select" id="ex-report">
                    <option value="daily">Daily class status</option>
                    <option value="teaching-load">Teaching load</option>
                    <option value="faculty-activity">Faculty activity (month)</option>
                    <option value="room-usage">Room usage</option>
                    <option value="petition-demand">Petition demand</option>
                </select>
                <span data-ex-params class="sp-contents"></span>
            </div>
            <span data-ex-export class="d-inline-flex gap-2"></span>
        </div>
        <div data-ex-preview></div>
    </section>
</div>

<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
