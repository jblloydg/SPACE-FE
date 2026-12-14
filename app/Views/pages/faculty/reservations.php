<?php
/**
 * SPACE — Room reservations for teachers (owner: FE-2). URL: /faculty/reservations  (?tab=book|mine|queue|overwrites)
 * ------------------------------------------------------------------
 * CLAUDE.md §4.6–§4.10, FRONTEND-HANDOFF §5.2–§5.5.
 *   Book      type → (class / section) → room, date, 15-minute times, purpose
 *             live dry run: POST /reservations/check  -> free / conflicts / suggestions / can_queue / can_overwrite
 *             Book            POST /reservations                      (read the answer's status: PENDING = waits for the Program Head)
 *             Join the queue  POST /queue                             (first in line gets the slot when it frees up)
 *             Overwrite       POST /reservations/{id}/overwrite  or  POST /meeting-slots/{id}/overwrite {"date"}  (reason required)
 *             Request slot    POST /reservations {"on_overwrite_id"}  (an overwritten slot cannot be overwritten again)
 *             Lock indicator  GET /slot-locks/status?room_id=&date= every 2 s; POST /slot-locks before acting; DELETE after
 *   My bookings   GET /reservations?mine=1, cancel POST /reservations/{id}/cancel, chain GET /reservations/{id}
 *   Queue         GET /queue, leave DELETE /queue/{id}
 *   Overwrites    GET /overwrites (+ chain GET /overwrites/{id}), Undo POST /overwrites/{id}/undo (Scheduled or Reserved only)
 *                 requests on slots I hold: GET /approvals -> overwrite_requests, POST /reservations/{id}/approve|reject
 * Script: public/assets/js/pages/faculty-reservations.js
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Rooms</span>
        <h1>Room reservations</h1>
    </div>
</div>

<div class="sp-segment sp-res-tabs" role="group" aria-label="Room reservations">
    <button type="button" data-tab="book" aria-pressed="true"><i class="bi bi-plus-circle" aria-hidden="true"></i> Book a room</button>
    <button type="button" data-tab="mine" aria-pressed="false"><i class="bi bi-calendar-check" aria-hidden="true"></i> My bookings <span class="badge" data-count="mine"></span></button>
    <button type="button" data-tab="queue" aria-pressed="false"><i class="bi bi-hourglass-split" aria-hidden="true"></i> Queue <span class="badge" data-count="queue"></span></button>
    <button type="button" data-tab="overwrites" aria-pressed="false"><i class="bi bi-arrow-left-right" aria-hidden="true"></i> Overwrites <span class="badge" data-count="overwrites"></span></button>
</div>

<!-- Book a room -->
<section data-panel="book">
    <div class="sp-cols">
        <div class="sp-col-main">
            <form class="sp-card" data-book-form novalidate aria-labelledby="book-title">
                <div class="sp-card-head">
                    <h2 id="book-title">Book a room</h2>
                    <span class="sp-hint">Times go in 15-minute steps</span>
                </div>
                <div class="sp-fields">
                    <div>
                        <label class="form-label" for="bk-type">What for?</label>
                        <select class="form-select" id="bk-type" name="type" required></select>
                        <div class="form-text" data-type-note></div>
                    </div>
                    <div data-offering-wrap hidden>
                        <label class="form-label" for="bk-offering">Which class?</label>
                        <select class="form-select" id="bk-offering" name="offering_id"></select>
                        <div class="invalid-feedback" data-error="offering_id"></div>
                    </div>
                    <div data-section-wrap hidden>
                        <label class="form-label" for="bk-section">Section</label>
                        <select class="form-select" id="bk-section" name="section_id"></select>
                        <div class="invalid-feedback" data-error="section_id"></div>
                    </div>
                    <div>
                        <label class="form-label" for="bk-room">Room</label>
                        <select class="form-select" id="bk-room" name="room_id" required></select>
                        <div class="invalid-feedback" data-error="room_id"></div>
                    </div>
                    <div>
                        <label class="form-label" for="bk-date">Date</label>
                        <input class="form-control" type="date" id="bk-date" name="date" required>
                        <div class="invalid-feedback" data-error="date"></div>
                    </div>
                    <div>
                        <label class="form-label" for="bk-start">Starts</label>
                        <select class="form-select" id="bk-start" name="start_time" required></select>
                        <div class="invalid-feedback" data-error="start_time"></div>
                    </div>
                    <div>
                        <label class="form-label" for="bk-end">Ends</label>
                        <select class="form-select" id="bk-end" name="end_time" required></select>
                        <div class="invalid-feedback" data-error="end_time"></div>
                    </div>
                </div>
                <div>
                    <label class="form-label" for="bk-purpose">Purpose</label>
                    <input class="form-control" type="text" id="bk-purpose" name="purpose" maxlength="255" required
                           placeholder="Example: Make-up class for the missed lecture">
                    <div class="invalid-feedback" data-error="purpose"></div>
                </div>
            </form>
        </div>

        <aside class="sp-col-side">
            <section class="sp-card sp-res-check" aria-labelledby="check-title">
                <div class="sp-card-head"><h2 id="check-title">Is it free?</h2></div>
                <div data-lock aria-live="polite"></div>
                <div data-check aria-live="polite">
                    <p class="sp-empty-line">Pick a room, date and time. SPACE checks it right away.</p>
                </div>
            </section>
        </aside>
    </div>
</section>

<!-- My bookings -->
<section data-panel="mine" hidden>
    <div class="sp-card">
        <div class="sp-card-head">
            <h2>My bookings</h2>
            <label class="sp-inline-check"><input class="form-check-input" type="checkbox" data-show-past> Show past and cancelled</label>
        </div>
        <div data-mine><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
    </div>
</section>

<!-- Queue -->
<section data-panel="queue" hidden>
    <div class="sp-card">
        <div class="sp-card-head">
            <h2>My queue</h2>
            <span class="sp-hint">When a slot frees up, the first in line gets it at once.</span>
        </div>
        <div data-queue><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
    </div>
</section>

<!-- Overwrites -->
<section data-panel="overwrites" hidden>
    <div class="sp-card" data-requests-card hidden>
        <div class="sp-card-head">
            <h2>Requests for slots you hold</h2>
            <span class="sp-hint">Someone asks for a slot you took by overwrite</span>
        </div>
        <div data-requests></div>
    </div>
    <div class="sp-card">
        <div class="sp-card-head">
            <h2>Overwrites</h2>
            <span class="sp-hint">Only the Scheduled or the Reserved person can undo</span>
        </div>
        <div data-overwrites><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
    </div>
</section>

<!-- Confirm window: book / queue / overwrite / request / cancel / undo -->
<div class="modal fade" id="res-confirm" tabindex="-1" aria-labelledby="res-confirm-title" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <form class="modal-content" data-confirm-form novalidate>
            <div class="modal-header">
                <h2 class="modal-title fs-5" id="res-confirm-title">Confirm</h2>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body" data-confirm-body></div>
            <div class="modal-footer">
                <span class="me-auto small" data-confirm-status role="status"></span>
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Back</button>
                <button type="submit" class="btn btn-primary" data-confirm-go>Confirm</button>
            </div>
        </form>
    </div>
</div>

<!-- Overwrite chain (original → A → B …) -->
<div class="modal fade" id="res-chain" tabindex="-1" aria-labelledby="res-chain-title" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content">
            <div class="modal-header">
                <h2 class="modal-title fs-5" id="res-chain-title">Who held this slot</h2>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body" data-chain-body></div>
        </div>
    </div>
</div>
