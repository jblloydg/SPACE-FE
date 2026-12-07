<?php
/**
 * SPACE — Mayor: Scan QR (owner: FE-1). URL: /mayor/scan
 * ------------------------------------------------------------------
 * Only when the teacher set the class's QR mode to "Teacher + mayor" (CLAUDE.md §4.11).
 * The mayor sees ONLY the name of the person just scanned — never the class list (FRONTEND-HANDOFF §5.8).
 *   - Classes open for me    GET  /api/v1/attendance-sessions/qr-open
 *   - Send one scan          POST /api/v1/attendance-sessions/{id}/scan {"qr":"SPACE-QR:…"}  -> {"scanned": name, "status"}
 * Reading the QR: the phone camera (BarcodeDetector when the browser has it, otherwise the saved jsQR library in
 * public/assets/vendor/jsqr). The camera needs https or localhost; on a plain http address the
 * "Take a photo" button still works (the photo is read in the browser, nothing is uploaded).
 * Script: public/assets/js/pages/mayor-scan.js
 */
?>
<div class="sp-page-head">
    <div>
        <span class="sp-page-sub">Class mayor · attendance</span>
        <h1>Scan QR</h1>
    </div>
    <div class="sp-page-actions">
        <button type="button" class="btn btn-outline-secondary" data-refresh><i class="bi bi-arrow-clockwise" aria-hidden="true"></i> Refresh</button>
    </div>
</div>

<div class="sp-cols">
    <div class="sp-col-main">
        <section class="sp-card" aria-labelledby="scan-class-title">
            <div class="sp-card-head"><h2 id="scan-class-title">1. Choose the class</h2></div>
            <div data-sessions aria-live="polite">
                <p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Looking for classes open for scanning…</p>
            </div>
        </section>

        <section class="sp-card" aria-labelledby="scan-cam-title" data-scanner hidden>
            <div class="sp-card-head">
                <h2 id="scan-cam-title">2. Scan</h2>
                <span class="sp-hint" data-scan-count>0 scanned</span>
            </div>

            <div class="sp-scan-result" data-result role="status" aria-live="assertive" hidden></div>

            <div class="sp-scan-view" data-view hidden>
                <video data-video playsinline muted></video>
                <span class="sp-scan-frame" aria-hidden="true"></span>
            </div>
            <p class="sp-scan-help" data-help>Point the camera at a classmate's QR. Each code is sent once.</p>

            <div class="sp-scan-buttons">
                <button type="button" class="btn btn-primary" data-camera-start><i class="bi bi-camera-video" aria-hidden="true"></i> Start camera</button>
                <button type="button" class="btn btn-outline-secondary" data-camera-stop hidden><i class="bi bi-stop-circle" aria-hidden="true"></i> Stop camera</button>
                <label class="btn btn-outline-secondary mb-0" for="scan-photo"><i class="bi bi-image" aria-hidden="true"></i> Take a photo of the QR</label>
                <input class="visually-hidden" type="file" id="scan-photo" accept="image/*" capture="environment" data-photo>
            </div>
        </section>
    </div>

    <aside class="sp-col-side">
        <section class="sp-card sp-rules" aria-labelledby="scan-rules-title">
            <h2 id="scan-rules-title">Good to know</h2>
            <ul>
                <li><i class="bi bi-person-badge" aria-hidden="true"></i> <span>You only see the name of the person you just scanned, never the class list.</span></li>
                <li><i class="bi bi-clock-history" aria-hidden="true"></i> <span>Scans after the late time count as <strong>Late</strong>.</span></li>
                <li><i class="bi bi-toggle-on" aria-hidden="true"></i> <span>No class here? The teacher must set QR scanning to "Teacher + mayor".</span></li>
            </ul>
        </section>
    </aside>
</div>

<script defer src="<?= e(url('/assets/vendor/jsqr/jsQR.js')) ?>"></script>
