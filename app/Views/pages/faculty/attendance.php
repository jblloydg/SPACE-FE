<?php
/**
 * SPACE — Attendance (owner: FE-2). URL: /faculty/attendance   (?session=ID opens one session)
 * ------------------------------------------------------------------
 * CLAUDE.md §4.11, FRONTEND-HANDOFF §5.7–§5.8.
 * Start
 *   - Subject + date → GET /attendance-sessions/room-suggestion?offering_id=&date=  (class time + scheduled room + rooms)
 *   - Room used is REQUIRED: the scheduled room is chosen first; the list ends with "Others…" (typed place → room_other).
 *     A room other than the scheduled one marks the class as MOVED there for that date (warning shown).
 *   - POST /attendance-sessions {"offering_id","session_date","start_time","end_time","room_id"|"room_other","default_status":"PRESENT"}
 *   - Past sessions: GET /attendance-sessions
 * One session (?session=ID)
 *   - GET /attendance-sessions/{id} (records = every enrolled student; everyone starts PRESENT)
 *   - Roll call: POST /attendance-sessions/{id}/records {"records":[{"student_id","status"}]}  Present / Late / Absent / Excused
 *   - QR: PUT /attendance-sessions/{id}/qr-mode {"mode":"OFF|TEACHER|TEACHER_MAYOR"}; scan with the camera or a photo:
 *     POST /attendance-sessions/{id}/scan {"qr"}   (scans after the late time count as LATE)
 *   - Room used: PUT /attendance-sessions/{id} {"room_id"|"room_other"}
 *   - Close / reopen: PUT /attendance-sessions/{id} {"status":"CLOSED"|"OPEN"}; delete: DELETE /attendance-sessions/{id}
 * Scripts: public/assets/js/pages/faculty-attendance.js, public/assets/js/qr-scanner.js, vendor jsQR
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub" data-head-sub>Roll call and QR</span>
        <h1 data-head-title>Attendance</h1>
    </div>
    <div class="sp-page-actions" data-back hidden>
        <a class="btn btn-outline-secondary" href="<?= e(url('/faculty/attendance')) ?>"><i class="bi bi-arrow-left" aria-hidden="true"></i> All sessions</a>
    </div>
</div>

<!-- ===================== Start a session ===================== -->
<div data-start-view>
    <div class="sp-cols">
        <div class="sp-col-main">
            <form class="sp-card" data-start-form novalidate aria-labelledby="start-title">
                <div class="sp-card-head">
                    <h2 id="start-title">Take attendance</h2>
                    <span class="sp-hint">Everyone starts as Present; mark the others</span>
                </div>
                <div class="sp-fields">
                    <div class="sp-fields-wide">
                        <label class="form-label" for="at-offering">Class</label>
                        <select class="form-select" id="at-offering" name="offering_id" required></select>
                    </div>
                    <div>
                        <label class="form-label" for="at-date">Date</label>
                        <input class="form-control" type="date" id="at-date" name="session_date" required>
                    </div>
                    <div>
                        <label class="form-label" for="at-start">Starts</label>
                        <select class="form-select" id="at-start" name="start_time"></select>
                    </div>
                    <div>
                        <label class="form-label" for="at-end">Ends</label>
                        <select class="form-select" id="at-end" name="end_time"></select>
                    </div>
                    <div class="sp-fields-wide">
                        <label class="form-label" for="at-room">Room used</label>
                        <select class="form-select" id="at-room" name="room_id" required></select>
                        <input class="form-control mt-2" type="text" id="at-room-other" name="room_other" maxlength="100"
                               placeholder="Where was the class? Example: Covered court" hidden aria-label="Other place">
                        <div class="invalid-feedback d-block" data-error="room" hidden></div>
                    </div>
                </div>
                <div class="sp-at-hint" data-class-hint aria-live="polite"></div>
                <div class="alert alert-warning mb-0" data-moved-warning hidden>
                    <i class="bi bi-signpost-split" aria-hidden="true"></i>
                    Using a room that is not the scheduled one marks the class as <strong>Moved</strong> there for that date.
                    If someone else had that room, it is recorded as an overwrite.
                </div>
                <div class="sp-form-actions">
                    <button type="submit" class="btn btn-primary" data-start-go><i class="bi bi-play-circle" aria-hidden="true"></i> Start attendance</button>
                    <span class="sp-hint" data-start-status role="status"></span>
                </div>
            </form>
        </div>
        <aside class="sp-col-side">
            <section class="sp-card" aria-labelledby="past-title">
                <div class="sp-card-head"><h2 id="past-title">Recent sessions</h2></div>
                <div data-past><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
            </section>
        </aside>
    </div>
</div>

<!-- ===================== One session ===================== -->
<div data-session-view hidden>
    <section class="sp-card sp-at-summary" aria-label="This session">
        <div class="sp-at-facts" data-facts></div>
        <div class="sp-at-counts" data-counts></div>
        <div class="sp-at-buttons">
            <button type="button" class="btn btn-outline-secondary" data-change-room><i class="bi bi-door-open" aria-hidden="true"></i> Room used</button>
            <button type="button" class="btn btn-dark" data-close><i class="bi bi-lock" aria-hidden="true"></i> Close session</button>
            <button type="button" class="btn btn-outline-secondary" data-reopen hidden><i class="bi bi-unlock" aria-hidden="true"></i> Reopen</button>
            <button type="button" class="btn btn-outline-danger" data-delete><i class="bi bi-trash" aria-hidden="true"></i> Delete</button>
        </div>
    </section>

    <div class="sp-cols">
        <div class="sp-col-main">
            <section class="sp-card" aria-labelledby="roll-title">
                <div class="sp-card-head">
                    <h2 id="roll-title">Roll call</h2>
                    <div class="sp-at-search">
                        <label class="visually-hidden" for="roll-search">Find a student</label>
                        <input class="form-control form-control-sm" type="search" id="roll-search" placeholder="Find a student" autocomplete="off">
                    </div>
                </div>
                <p class="sp-at-closed" data-closed-note hidden><i class="bi bi-lock" aria-hidden="true"></i> This session is closed. Reopen it to make changes.</p>
                <div data-roll aria-live="polite"></div>
            </section>
        </div>
        <aside class="sp-col-side">
            <section class="sp-card" aria-labelledby="qr-title">
                <div class="sp-card-head"><h2 id="qr-title">QR scanning</h2></div>
                <div class="sp-segment sp-at-qrmode" role="group" aria-label="Who can scan QR codes" data-qr-mode>
                    <button type="button" data-mode="OFF" aria-pressed="true">Off</button>
                    <button type="button" data-mode="TEACHER" aria-pressed="false">Teacher</button>
                    <button type="button" data-mode="TEACHER_MAYOR" aria-pressed="false">Teacher + mayor</button>
                </div>
                <p class="small text-body-secondary m-0" data-qr-help>Turn QR scanning on to scan the students' account QR. The mayor can scan only with "Teacher + mayor", and never sees the list.</p>
                <div data-scanner hidden>
                    <div class="sp-scan-result" data-scan-result role="status" aria-live="assertive" hidden></div>
                    <div class="sp-scan-view" data-scan-view hidden>
                        <video data-video playsinline muted></video>
                        <span class="sp-scan-frame" aria-hidden="true"></span>
                    </div>
                    <p class="sp-scan-help" data-scan-help></p>
                    <div class="sp-scan-buttons">
                        <button type="button" class="btn btn-primary" data-cam-start><i class="bi bi-camera-video" aria-hidden="true"></i> Start camera</button>
                        <button type="button" class="btn btn-outline-secondary" data-cam-stop hidden><i class="bi bi-stop-circle" aria-hidden="true"></i> Stop camera</button>
                        <label class="btn btn-outline-secondary mb-0" for="at-photo"><i class="bi bi-image" aria-hidden="true"></i> Photo of a QR</label>
                        <input class="visually-hidden" type="file" id="at-photo" accept="image/*" capture="environment" data-photo>
                    </div>
                </div>
            </section>
        </aside>
    </div>
</div>

<!-- Room used / delete window -->
<div class="modal fade" id="at-modal" tabindex="-1" aria-labelledby="at-modal-title" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
        <form class="modal-content" data-modal-form novalidate>
            <div class="modal-header">
                <h2 class="modal-title fs-5" id="at-modal-title">Room used</h2>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body" data-modal-body></div>
            <div class="modal-footer">
                <span class="me-auto small text-danger" data-modal-status role="status"></span>
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
                <button type="submit" class="btn btn-primary" data-modal-go>Save</button>
            </div>
        </form>
    </div>
</div>

<script defer src="<?= e(url('/assets/vendor/jsqr/jsQR.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/qr-scanner.js')) ?>"></script>
