<?php
/**
 * SPACE — Manage users (owner: FE-2). URL: /admin/users
 * ------------------------------------------------------------------
 *   - List           GET /api/v1/users?q=&role=&status=        names as "Last, First M."
 *   - Add staff      POST /api/v1/users {"email","first_name","last_name","roles":[…]}  (students usually sign up themselves)
 *   - Roles          PUT /api/v1/users/{id}/roles {"roles":[…]}  (a person may hold several roles; mayor is a student role)
 *   - Edit name      PUT /api/v1/users/{id}
 *   - Disable        DELETE /api/v1/users/{id} (history stays) · enable again: PUT {"status":"ACTIVE"}
 *   - Reset password POST /api/v1/users/{id}/password {"password"}  (docs/api/contracts/auth.md, Dec 14 back-end update)
 * Script: public/assets/js/pages/admin-users.js (+ staff-ui.js, auth-rules.js)
 */
?>
<div class="sp-page-head">
    <div><span class="sp-page-sub">Admin</span><h1>Manage users</h1></div>
    <div class="sp-page-actions"><button type="button" class="btn btn-primary" data-add><i class="bi bi-person-plus" aria-hidden="true"></i> Add staff</button></div>
</div>

<section class="sp-card">
    <div class="sp-crud-tools">
        <div class="sp-crud-filters">
            <label class="visually-hidden" for="us-q">Search</label>
            <input class="form-control" type="search" id="us-q" placeholder="Search name, email or student ID" autocomplete="off">
            <label class="visually-hidden" for="us-role">Role</label>
            <select class="form-select" id="us-role"><option value="">Every role</option></select>
            <label class="visually-hidden" for="us-status">Status</label>
            <select class="form-select" id="us-status"><option value="">Active and disabled</option><option value="ACTIVE">Active</option><option value="DISABLED">Disabled</option></select>
        </div>
    </div>
    <p class="sp-hint mb-2" data-count aria-live="polite"></p>
    <div data-list><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
</section>

<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
<script defer src="<?= e(url('/assets/js/auth-rules.js')) ?>"></script>
