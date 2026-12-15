<?php
/**
 * SPACE — API keys (owner: FE-2). URL: /admin/api-keys
 * ------------------------------------------------------------------
 *   GET  /api/v1/api-keys            list (never the key or its hash; status ACTIVE / REVOKED / EXPIRED)
 *   GET  /api/v1/api-keys/scopes     modules + levels (read, write, *)
 *   POST /api/v1/api-keys            {"name","user_id"?,"scopes":["rooms:read", …] or ["*"],"expires_at"?}
 *                                    -> the full key, shown ONCE (copy it now)
 *   POST /api/v1/api-keys/{id}/revoke
 * A key acts as its user (their roles still apply) and is limited by its scopes.
 * Use: header "X-API-Key: space_…" on any /api/v1 call.
 * Script: public/assets/js/pages/admin-api-keys.js (+ staff-ui.js)
 */
?>
<div class="sp-page-head">
    <div><span class="sp-page-sub">Admin</span><h1>API keys</h1></div>
    <div class="sp-page-actions"><button type="button" class="btn btn-primary" data-add><i class="bi bi-key" aria-hidden="true"></i> New key</button></div>
</div>

<section class="sp-card">
    <p class="sp-hint">For other programs (e.g. Postman) that call the SPACE API. A program sends its key in the <code>X-API-Key</code> header. A key can do only what its user may do, and only in the parts you allow.</p>
    <div class="sp-crud-tools">
        <div class="sp-crud-filters">
            <label class="visually-hidden" for="ak-status">Status</label>
            <select class="form-select" id="ak-status">
                <option value="ACTIVE">Active keys</option>
                <option value="">All keys</option>
                <option value="REVOKED">Revoked</option>
                <option value="EXPIRED">Expired</option>
            </select>
        </div>
    </div>
    <p class="sp-hint mb-2" data-count aria-live="polite"></p>
    <div data-list><p class="sp-loading"><span class="spinner-border spinner-border-sm" aria-hidden="true"></span> Loading…</p></div>
</section>

<script defer src="<?= e(url('/assets/js/staff-ui.js')) ?>"></script>
