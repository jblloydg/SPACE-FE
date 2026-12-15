<?php
/**
 * SPACE — Weekly class times (owner: FE-2). URL: /faculty/slots   (?offering=ID highlights one subject)
 * ------------------------------------------------------------------
 * The weekly default schedule of each subject I teach (CLAUDE.md §4.3): it repeats every week until
 * it is changed or the term ends. One subject can have several class times (Lecture / Lab), each with
 * its own day, room and 15-minute start/end times.
 *   - My subjects        GET /api/v1/offerings?mine=1
 *   - Class times        GET /api/v1/meeting-slots   (grouped by offering_id)
 *   - Add / change       POST /api/v1/meeting-slots {"offering_id","slot_type","day_of_week","start_time","end_time","room_id"}
 *                        PUT  /api/v1/meeting-slots/{id}
 *                        409 WEEKLY_CONFLICT = the room, the teacher or the section is busy at that time every week
 *                        answer.effects: {notified: students told, queued_dates: dates that wait for the room}
 *   - Remove             DELETE /api/v1/meeting-slots/{id}
 *   - Rooms, 15-min grid GET /api/v1/rooms, GET /api/v1/config
 * Script: public/assets/js/pages/faculty-slots.js
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Weekly schedule</span>
        <h1>Class times</h1>
    </div>
</div>

<p class="sp-page-help"><i class="bi bi-info-circle" aria-hidden="true"></i>
    <span>These times repeat every week until the term ends. For one day only, use <strong>My schedule</strong> (turn off, move or online).</span></p>

<div class="sp-slot-list" data-list aria-live="polite">
    <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading your subjects…</p>
</div>

<!-- Add / change a class time -->
<div class="modal fade" id="slot-form-modal" tabindex="-1" aria-labelledby="slot-form-title" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
        <form class="modal-content" data-slot-form novalidate>
            <div class="modal-header">
                <h2 class="modal-title fs-5" id="slot-form-title">Add a class time</h2>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body">
                <p class="small text-body-secondary" data-slot-subject></p>
                <div class="sp-fields">
                    <div>
                        <label class="form-label" for="sl-type">Kind</label>
                        <select class="form-select" id="sl-type" name="slot_type">
                            <option value="LEC">Lecture</option>
                            <option value="LAB">Laboratory</option>
                        </select>
                    </div>
                    <div>
                        <label class="form-label" for="sl-day">Day</label>
                        <select class="form-select" id="sl-day" name="day_of_week">
                            <option value="1">Monday</option>
                            <option value="2">Tuesday</option>
                            <option value="3">Wednesday</option>
                            <option value="4">Thursday</option>
                            <option value="5">Friday</option>
                            <option value="6">Saturday</option>
                            <option value="0">Sunday</option>
                        </select>
                    </div>
                    <div>
                        <label class="form-label" for="sl-start">Starts</label>
                        <select class="form-select" id="sl-start" name="start_time"></select>
                    </div>
                    <div>
                        <label class="form-label" for="sl-end">Ends</label>
                        <select class="form-select" id="sl-end" name="end_time"></select>
                    </div>
                    <div class="sp-fields-wide">
                        <label class="form-label" for="sl-room">Room</label>
                        <select class="form-select" id="sl-room" name="room_id"></select>
                    </div>
                </div>
                <div class="alert alert-danger mt-3 mb-0" data-slot-error role="alert" hidden></div>
                <p class="small text-body-secondary mt-3 mb-0">Students in this class are told about the change. Future dates where the room is already booked wait in the queue and come back by themselves.</p>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
                <button type="submit" class="btn btn-primary" data-slot-save>Save</button>
            </div>
        </form>
    </div>
</div>

<!-- Remove a class time -->
<div class="modal fade" id="slot-remove-modal" tabindex="-1" aria-labelledby="slot-remove-title" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
            <div class="modal-header">
                <h2 class="modal-title fs-5" id="slot-remove-title">Remove this class time?</h2>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body" data-remove-body></div>
            <div class="modal-footer">
                <span class="me-auto small text-danger" data-remove-status role="status"></span>
                <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
                <button type="button" class="btn btn-danger" data-remove-go>Remove</button>
            </div>
        </div>
    </div>
</div>
