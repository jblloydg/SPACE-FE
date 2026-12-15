<?php
/**
 * SPACE — Rooms (owner: FE-2). URL: /admin/rooms
 * ------------------------------------------------------------------
 * Rooms are plain rooms (no equipment or PC tracking, CLAUDE.md §2). "Delete" hides a room; history stays.
 *   - GET /api/v1/rooms?include_hidden=1&q=&room_type=   POST /rooms   PUT /rooms/{id} ({"restore":true} shows it again)
 *   - DELETE /rooms/{id} (hide)
 *   - Photos: GET /rooms/{id} (photos), POST /rooms/{id}/photos (multipart "photo": jpg/png/webp, max 3 MB, "caption"),
 *     DELETE /rooms/{id}/photos/{photoId}
 * Reservations themselves are managed by the people who book; the room's own page shows its week (/app/room?id=).
 * Script: public/assets/js/pages/admin-rooms.js (+ staff-ui.js, admin-crud.js)
 */
?>
<div class="sp-page-head">
    <div><span class="sp-page-sub">Admin</span><h1>Rooms</h1></div>
    <div class="sp-page-actions"><a class="btn btn-outline-secondary" href="<?= e(url('/app/rooms')) ?>"><i class="bi bi-search" aria-hidden="true"></i> Room finder</a></div>
</div>
<section class="sp-card" data-crud aria-label="Rooms"></section>
<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/admin-crud.js')) ?>"></script>
