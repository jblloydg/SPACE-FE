<?php
/**
 * SPACE — Claim subjects (owner: FE-2). URL: /faculty/claim
 * ------------------------------------------------------------------
 * The batch adviser decides which section takes which subject (an "offering"); teachers claim them.
 * First claim wins (CLAUDE.md §4.2); the batch adviser or the admin can reassign.
 *   - Open     subjects with no teacher yet       GET /api/v1/offerings?unclaimed=1
 *   - Mine     subjects I teach (+ Give up)       GET /api/v1/offerings?mine=1, POST /offerings/{id}/unclaim
 *   - Taken    "Claimed by [Teacher]"             GET /api/v1/offerings  (teacher_id set, not me)
 *   - Weekly classes on each card                 GET /api/v1/meeting-slots
 * Lock indicator (CLAUDE.md §4.10, handoff §5.4): pressing Claim takes the lock first
 *   POST /slot-locks {"offering_id","action":"CLAIM"}; others see "[Name] is claiming this subject…"
 *   (GET /slot-locks/status?offering_id= every 2 s); 423 = someone else is first. Then POST /offerings/{id}/claim.
 * Script: public/assets/js/pages/faculty-claim.js
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub" data-term>Teaching assignments</span>
        <h1>Claim subjects</h1>
    </div>
</div>

<p class="sp-page-help"><i class="bi bi-info-circle" aria-hidden="true"></i>
    The first teacher to claim a subject gets it. The batch adviser or the admin can reassign it later.</p>

<div class="sp-claim-tools">
    <div class="sp-segment sp-claim-tabs" role="group" aria-label="Which subjects">
        <button type="button" data-tab="open" aria-pressed="true"><i class="bi bi-hand-index" aria-hidden="true"></i> Open <span class="badge" data-count="open"></span></button>
        <button type="button" data-tab="mine" aria-pressed="false"><i class="bi bi-person-check" aria-hidden="true"></i> Mine <span class="badge" data-count="mine"></span></button>
        <button type="button" data-tab="taken" aria-pressed="false"><i class="bi bi-people" aria-hidden="true"></i> Taken <span class="badge" data-count="taken"></span></button>
    </div>
    <div class="sp-claim-search">
        <label class="visually-hidden" for="claim-search">Search subjects</label>
        <div class="sp-input-icon">
            <i class="bi bi-search" aria-hidden="true"></i>
            <input class="form-control" type="search" id="claim-search" placeholder="Search code, title or section" autocomplete="off">
        </div>
        <label class="visually-hidden" for="claim-year">Year level</label>
        <select class="form-select" id="claim-year">
            <option value="">All years</option>
            <option value="1">1st year</option>
            <option value="2">2nd year</option>
            <option value="3">3rd year</option>
            <option value="4">4th year</option>
        </select>
    </div>
</div>

<div class="sp-claim-list" data-list aria-live="polite">
    <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading subjects…</p>
</div>

<!-- Confirm claim / give up -->
<div class="modal fade" id="claim-confirm" tabindex="-1" aria-labelledby="claim-confirm-title" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
            <div class="modal-header">
                <h2 class="modal-title fs-5" id="claim-confirm-title">Claim this subject?</h2>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body" data-confirm-body></div>
            <div class="modal-footer">
                <span class="me-auto small" data-confirm-status role="status"></span>
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
                <button type="button" class="btn btn-primary" data-confirm-go>Claim</button>
            </div>
        </div>
    </div>
</div>
