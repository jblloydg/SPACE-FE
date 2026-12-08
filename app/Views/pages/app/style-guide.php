<?php
/**
 * SPACE — style guide (owner: FE-1). URL: /app/style-guide (any logged-in user, not in the menu).
 * Shows every shared component from theme.css / app.css with sample data, so FE-1 and FE-2
 * build pages the same way. Copy the HTML from here into your page.
 * Sample values only (generic placeholders, no real section codes).
 */
$statuses = ['SCHEDULED' => 'Scheduled', 'MOVED' => 'Moved', 'ONLINE' => 'Online class', 'RELEASED' => "There's no class in this hour.",
    'WAITING_ROOM' => 'Waiting for the room', 'OVERWRITTEN' => 'Overwritten', 'HOLIDAY' => 'Holiday', 'SUSPENDED' => 'Classes suspended'];
$requests = ['PENDING' => 'Pending', 'APPROVED' => 'Approved', 'CONFIRMED' => 'Confirmed', 'REJECTED' => 'Declined', 'CANCELLED' => 'Cancelled',
    'PRESENT' => 'Present', 'LATE' => 'Late', 'ABSENT' => 'Absent', 'EXCUSED' => 'Excused'];
$time = ['DONE' => 'Done', 'ONGOING' => 'Ongoing', 'NEXT' => 'Next', 'UPCOMING' => 'Upcoming'];
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Design system · for FE-1 and FE-2</span>
        <h1>Style guide</h1>
    </div>
    <div class="sp-page-actions">
        <button class="btn btn-outline-secondary" type="button">Secondary</button>
        <button class="btn btn-dark" type="button">Dark</button>
        <button class="btn btn-primary" type="button">Main action</button>
    </div>
</div>

<div class="sp-stats">
    <div class="sp-stat"><span class="sp-stat-label">Classes today</span><span class="sp-stat-value">4</span><span class="sp-stat-note">2 done · 2 left</span></div>
    <div class="sp-stat"><span class="sp-stat-label">Students today</span><span class="sp-stat-value">86</span><span class="sp-stat-note">across your classes</span></div>
    <div class="sp-stat"><span class="sp-stat-label">Pending requests</span><span class="sp-stat-value">3</span><span class="sp-stat-note">waiting for you</span></div>
    <div class="sp-stat"><span class="sp-stat-label">Teaching load</span><span class="sp-stat-value">18 hrs</span><span class="sp-stat-note">this week</span></div>
</div>

<div class="sp-cols">
    <div class="sp-col-main">
        <section class="sp-card">
            <div class="sp-card-head">
                <h2>Today's classes</h2>
                <a class="sp-more-link" href="#">Open full week <i class="bi bi-chevron-right" aria-hidden="true"></i></a>
            </div>
            <div>
                <article class="sp-class is-done">
                    <div class="sp-class-time">7:30 – 9:00 AM</div>
                    <div class="sp-class-body"><span class="sp-class-title">IT 101 · Introduction to Computing</span><span class="sp-class-meta">Face-to-face · RM-101 · One S. Faculty</span></div>
                    <span class="sp-chip" data-status="DONE">Done</span>
                </article>
                <article class="sp-class is-next">
                    <div class="sp-class-time">10:30 AM – 12:00 NN</div>
                    <div class="sp-class-body"><span class="sp-class-title">IT 102 · Computer Programming 1</span><span class="sp-class-meta"><b>Face-to-face</b> · LAB-201</span></div>
                    <span class="sp-chip" data-status="NEXT">Next class</span>
                </article>
                <article class="sp-class">
                    <div class="sp-class-time">1:00 – 2:30 PM</div>
                    <div class="sp-class-body"><span class="sp-class-title">IT 103 · Discrete Mathematics</span><span class="sp-class-meta">Online via Google Meet</span></div>
                    <span class="sp-chip" data-mode="ONLINE"><i class="bi bi-camera-video" aria-hidden="true"></i>Online</span>
                    <div class="sp-class-actions"><a class="btn btn-primary" href="#">Join Google Meet</a></div>
                </article>
                <article class="sp-class is-off">
                    <div class="sp-class-time">3:00 – 4:30 PM</div>
                    <div class="sp-class-body"><span class="sp-class-title">IT 104 · Sample Subject</span><span class="sp-class-meta">There's no class in this hour.</span></div>
                    <span class="sp-chip" data-status="RELEASED">No class</span>
                </article>
            </div>
        </section>

        <section class="sp-card">
            <div class="sp-card-head"><h2>Table</h2><span class="sp-hint">Scrolls sideways on phones</span></div>
            <div class="sp-table-wrap">
                <table class="table">
                    <thead><tr><th scope="col">Room</th><th scope="col">Date and time</th><th scope="col">Purpose</th><th scope="col">Status</th><th scope="col"></th></tr></thead>
                    <tbody>
                        <tr><td>RM-101</td><td>Mon, Dec 7 · 1:00 – 3:00 PM</td><td>Make-up class</td><td><span class="sp-chip" data-status="PENDING">Pending</span></td><td><a href="#">Cancel</a></td></tr>
                        <tr><td>LAB-201</td><td>Tue, Dec 8 · 8:00 – 10:00 AM</td><td>Defense</td><td><span class="sp-chip" data-status="APPROVED">Approved</span></td><td><a href="#">View</a></td></tr>
                    </tbody>
                </table>
            </div>
        </section>
    </div>

    <div class="sp-col-side">
        <section class="sp-card">
            <h2>Chips</h2>
            <p class="small text-body-secondary mb-0">Class on a date</p>
            <div class="d-flex flex-wrap gap-2">
                <?php foreach ($statuses as $code => $label): ?><span class="sp-chip" data-status="<?= e($code) ?>"><?= e($label) ?></span><?php endforeach; ?>
            </div>
            <p class="small text-body-secondary mb-0">Time</p>
            <div class="d-flex flex-wrap gap-2">
                <?php foreach ($time as $code => $label): ?><span class="sp-chip" data-status="<?= e($code) ?>"><?= e($label) ?></span><?php endforeach; ?>
            </div>
            <p class="small text-body-secondary mb-0">Requests and attendance</p>
            <div class="d-flex flex-wrap gap-2">
                <?php foreach ($requests as $code => $label): ?><span class="sp-chip" data-status="<?= e($code) ?>"><?= e($label) ?></span><?php endforeach; ?>
            </div>
            <p class="small text-body-secondary mb-0">Class mode</p>
            <div class="d-flex flex-wrap gap-2">
                <span class="sp-chip" data-mode="F2F"><i class="bi bi-building" aria-hidden="true"></i>Face-to-face</span>
                <span class="sp-chip" data-mode="ONLINE"><i class="bi bi-camera-video" aria-hidden="true"></i>Online</span>
            </div>
        </section>

        <section class="sp-card">
            <h2>Form</h2>
            <div>
                <label class="form-label" for="sg-room">Room</label>
                <select class="form-select" id="sg-room"><option>RM-101</option><option>LAB-201</option></select>
            </div>
            <div>
                <label class="form-label" for="sg-date">Date</label>
                <input class="form-control is-invalid" id="sg-date" type="date" aria-describedby="sg-date-err">
                <div class="invalid-feedback" id="sg-date-err">Pick a date from today on.</div>
            </div>
            <div class="form-check">
                <input class="form-check-input" type="checkbox" id="sg-check" checked>
                <label class="form-check-label" for="sg-check">Notify the students</label>
            </div>
            <div class="d-flex flex-wrap gap-2"><button class="btn btn-primary" type="button">Send request</button><button class="btn btn-outline-secondary" type="button">Clear</button></div>
        </section>

        <section class="sp-card">
            <h2>Announcements</h2>
            <div class="sp-list">
                <div class="sp-list-item"><div class="sp-list-main"><span class="sp-list-title">Welcome to SPACE</span><span class="sp-list-sub">Program Head · Dec 6</span></div></div>
                <div class="sp-list-item"><div class="sp-list-main"><span class="sp-list-title">Room 102 closed for repairs</span><span class="sp-list-sub">Admin · Dec 5</span></div><span class="sp-chip" data-status="PENDING">New</span></div>
            </div>
        </section>

        <section class="sp-card">
            <div class="sp-empty"><i class="bi bi-inbox" aria-hidden="true"></i><strong>No requests yet</strong>Requests you send will show here.</div>
        </section>
    </div>
</div>
