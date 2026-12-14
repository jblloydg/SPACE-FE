<?php
/**
 * SPACE — Petition classes for teachers (owner: FE-2). URL: /faculty/petitions
 * ------------------------------------------------------------------
 * CLAUDE.md §4.12: students petition → threshold reached → the Program Head OPENS the class →
 * a teacher CLAIMS it (first claim wins) → the Program Head confirms the claim → it is scheduled → closed.
 *   - GET  /api/v1/petitions               all petitions this term (subject, kind, signatures, status, claimed_by)
 *   - POST /api/v1/petitions/{id}/claim    teacher; 409 ALREADY_CLAIMED when someone was faster
 *   - GET  /api/v1/me                      my id (to find "my" petition classes)
 * Script: public/assets/js/pages/faculty-petitions.js
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Summer and petitioned classes</span>
        <h1>Petition classes</h1>
    </div>
</div>

<p class="sp-page-help"><i class="bi bi-info-circle" aria-hidden="true"></i>
    <span>When enough students petition a subject, the Program Head opens the class. The first teacher to claim it gets it, after the Program Head confirms.</span></p>

<div class="sp-petition-flow" aria-label="Steps of a petition class">
    <span>Students petition</span><i class="bi bi-chevron-right" aria-hidden="true"></i>
    <span>Enough signatures</span><i class="bi bi-chevron-right" aria-hidden="true"></i>
    <span class="is-you">Opened: teachers claim</span><i class="bi bi-chevron-right" aria-hidden="true"></i>
    <span>Program Head confirms</span><i class="bi bi-chevron-right" aria-hidden="true"></i>
    <span>Scheduled</span>
</div>

<div class="sp-stack">
<section class="sp-card" aria-labelledby="open-title">
    <div class="sp-card-head">
        <h2 id="open-title">Open for teachers</h2>
        <span class="sp-hint" data-open-count></span>
    </div>
    <div data-open><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
</section>

<section class="sp-card" aria-labelledby="mine-title">
    <div class="sp-card-head"><h2 id="mine-title">My petition classes</h2></div>
    <div data-mine></div>
</section>

<section class="sp-card" aria-labelledby="other-title">
    <div class="sp-card-head">
        <h2 id="other-title">Other petitions</h2>
        <span class="sp-hint">Not open for teachers yet, or taken</span>
    </div>
    <div data-other></div>
</section>
</div>

<div class="modal fade" id="pt-modal" tabindex="-1" aria-labelledby="pt-modal-title" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
            <div class="modal-header">
                <h2 class="modal-title fs-5" id="pt-modal-title">Claim this petition class?</h2>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body" data-modal-body></div>
            <div class="modal-footer">
                <span class="me-auto small text-danger" data-modal-status role="status"></span>
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
                <button type="button" class="btn btn-primary" data-modal-go>Claim</button>
            </div>
        </div>
    </div>
</div>
