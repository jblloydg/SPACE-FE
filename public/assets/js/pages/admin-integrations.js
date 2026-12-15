/**
 * SPACE — Integrations (owner: FE-2). Page: app/Views/pages/admin/integrations.php
 * One card per outside service, with its mode (test or real), health and test buttons.
 */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var shell = window.SPACE && window.SPACE.shell, U = window.SPACE && window.SPACE.staff;
    if (!shell || !U) return;
    var esc = shell.esc;
    var box = document.querySelector('[data-box]'), data = null;
    var me = '';
    shell.call('GET', '/me').then(function (res) { if (res.ok && res.data) me = res.data.email || (res.data.user && res.data.user.email) || ''; });

    function when(ts) {
      if (!ts) return 'never';
      var p = String(ts).split(' ');
      return U.dateText(p[0]) + (p[1] ? ', ' + U.timeText(p[1]) : '');
    }
    function chip(real, setUp) {
      if (!real) return '<span class="sp-chip" data-status="PENDING">Test mode</span>';
      return setUp === false ? '<span class="sp-chip" data-status="REJECTED">Not set up</span>' : '<span class="sp-chip" data-status="APPROVED">Live</span>';
    }
    function card(icon, title, statusHtml, lines, actions, extra) {
      return '<section class="sp-card sp-service"><div class="sp-card-head"><div class="sp-service-title">' +
        '<i class="bi bi-' + icon + '" aria-hidden="true"></i><h2>' + esc(title) + '</h2></div>' + statusHtml + '</div>' +
        '<ul class="sp-service-lines">' + lines.filter(Boolean).map(function (l) { return '<li>' + l + '</li>'; }).join('') + '</ul>' +
        (extra || '') + (actions ? '<div class="sp-service-actions">' + actions + '</div>' : '') + '</section>';
    }

    function draw() {
      var d = data, dr = d.drivers || {}, cal = d.calendar || {}, rc = d.recaptcha || {};
      var mailReal = dr.mail && dr.mail !== 'fake', calReal = dr.calendar && dr.calendar !== 'fake', shReal = dr.sheets && dr.sheets !== 'fake';
      var calErrors = (cal.recent_errors || []);
      var html = '<div class="sp-service-grid">' +
        card('person-badge', 'Sign-in', dr.auth === 'google' ? '<span class="sp-chip" data-status="APPROVED">Google</span>' : '<span class="sp-chip" data-status="PENDING">Test sign-in</span>', [
          dr.auth === 'google' ? 'People sign in with their school Google account.' : 'The test sign-in page is on (local computer only). Google sign-in is off.',
        ]) +
        card('envelope', 'Email (Brevo)', chip(mailReal, mailReal ? !!d.mail_from : undefined), [
          mailReal ? 'Sends from <strong>' + esc(d.mail_from || 'no sender set') + '</strong>.' : 'Emails are written to <code>storage/logs/mail.log</code> instead of being sent.',
          d.email_notifications ? 'Every notification is also sent by email.' : 'Email for notifications is <strong>off</strong> (Settings). Only the test email goes out.',
        ], '<button type="button" class="btn btn-outline-secondary btn-sm" data-test-email><i class="bi bi-send" aria-hidden="true"></i> Send a test email</button>') +
        card('calendar-week', 'Shared Google Calendar', calReal ? chip(true, !!d.calendar_id_set) : chip(false), [
          calReal ? (d.calendar_id_set ? 'Approved bookings and petition classes go on the shared IT calendar.' : 'No shared calendar is set (GOOGLE_SHARED_CALENDAR_ID).')
            : 'Calendar events are written to <code>storage/fake-calendar.json</code>.',
          esc((cal.synced || 0) + ' of ' + (cal.events || 0) + ' events are up to date') + (cal.failing ? ' · <strong class="text-danger">' + esc(cal.failing) + ' failing</strong>' : '') + '.',
          'Last synced: ' + esc(when(cal.last_synced_at)) + '. It syncs by itself every minute.',
        ], '<button type="button" class="btn btn-outline-secondary btn-sm" data-cal-sync><i class="bi bi-arrow-repeat" aria-hidden="true"></i> Sync now</button>',
        calErrors.length ? '<details class="sp-service-errors"><summary>' + calErrors.length + ' recent calendar errors</summary><ul>' +
          calErrors.map(function (e) { return '<li>' + esc(typeof e === 'string' ? e : JSON.stringify(e)) + '</li>'; }).join('') + '</ul></details>' : '') +
        card('table', 'Google Sheets', shReal ? chip(true, !!d.sheet_id_set) : chip(false), [
          'Used for the class schedule import and for sending reports to a sheet.',
          shReal ? (d.sheet_id_set ? 'The schedule sheet is set.' : 'No sheet is set (GOOGLE_SHEETS_SCHEDULE_ID).') : 'Reads and writes sample files in <code>storage/fake-sheets/</code>.',
        ], '<a class="btn btn-outline-secondary btn-sm" href="' + esc(U.base() + '/admin/import-export') + '"><i class="bi bi-arrow-left-right" aria-hidden="true"></i> Import and export</a>') +
        card('calendar-x', 'Holidays (Nager.Date)', chip(dr.holidays && dr.holidays !== 'fake'), [
          dr.holidays && dr.holidays !== 'fake' ? 'Public holidays come from Nager.Date.' : 'Uses a built-in sample holiday list.',
          'Booking keeps working when the service is down.',
        ], '<a class="btn btn-outline-secondary btn-sm" href="' + esc(U.base() + '/admin/blocked-dates') + '"><i class="bi bi-calendar-x" aria-hidden="true"></i> Blocked dates</a>') +
        card('shield-check', 'reCAPTCHA', chip(dr.recaptcha && dr.recaptcha !== 'fake'), [
          rc.widget || rc.enabled ? 'The check box shows on the sign-in and sign-up forms.' : 'The check box is not shown on the forms.',
          dr.recaptcha && dr.recaptcha !== 'fake' ? 'Answers are checked with Google.' : 'Answers are always accepted (test mode).',
        ]) +
      '</div>';
      var fails = d.recent_failures || [];
      html += '<section class="sp-card mt-3" aria-labelledby="int-fail"><div class="sp-card-head"><div><h2 id="int-fail">Recent problems</h2>' +
        '<span class="sp-hint">From storage/logs/integrations.log. A problem here never stops SPACE; it only means a message or event did not go out.</span></div></div>' +
        (fails.length ? '<ul class="sp-log-lines">' + fails.slice().reverse().map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>'
          : '<p class="sp-empty-line mb-0"><i class="bi bi-check-circle text-success" aria-hidden="true"></i> No problems recorded.</p>') + '</section>';
      box.innerHTML = html;
    }

    function load() {
      box.setAttribute('aria-busy', 'true');
      return shell.call('GET', '/integrations').then(function (res) {
        box.removeAttribute('aria-busy');
        if (!res.ok) { box.innerHTML = U.errorBox(U.errorText(res.error)); return; }
        data = res.data; draw();
      });
    }

    function testEmail() {
      U.dialog({
        title: 'Send a test email', go: 'Send',
        html: '<label class="form-label" for="int-to">Send to</label>' +
          '<input class="form-control" type="email" id="int-to" name="to" value="' + esc(me) + '" placeholder="Your email" autocomplete="email">' +
          '<div class="form-text">Leave it empty to send it to your own email.</div><div class="invalid-feedback d-block" data-field-error="to" hidden></div>' +
          (data && data.drivers.mail === 'fake' ? '<p class="small text-body-secondary mt-2 mb-0">Test mode: it is written to storage/logs/mail.log, not sent.</p>' : ''),
        init: function (body) { body.querySelector('input').focus(); },
        run: function (body) {
          var to = body.querySelector('input').value.trim();
          return shell.call('POST', '/integrations/test-email', to ? { to: to } : {}).then(function (res) {
            if (!res.ok && res.error && res.error.code === 'MAIL_SERVICE_DOWN') return U.stop(res.error.message);
            return res;
          });
        },
        after: function (res) {
          shell.notice((res.data.driver === 'fake' ? 'Test email written to the mail log for ' : 'Test email sent to ') + res.data.sent_to + '.', 'success');
          load();
        },
      });
    }

    function calSync() {
      U.dialog({
        title: 'Sync the shared calendar now?', go: 'Sync now',
        html: '<p>Sends new and changed bookings and petition classes to the shared calendar. It also does this by itself every minute.</p>' +
          '<label class="sp-inline-check"><input class="form-check-input" type="checkbox" name="full"> Send every event again</label>' +
          '<div class="form-text">Only needed when events were deleted by hand in Google Calendar.</div>',
        run: function (body) { return shell.call('POST', '/integrations/calendar-sync', { full: body.querySelector('[name="full"]').checked }); },
        after: function (res) {
          var r = res.data.result || {};
          var parts = [r.ADDED + ' added', r.UPDATED + ' updated', r.REMOVED + ' removed'].filter(function (t) { return !/^0 /.test(t); });
          shell.notice('Calendar synced' + (parts.length ? ': ' + parts.join(', ') : '; nothing to send') + '.' + (r.FAILED ? ' ' + r.FAILED + ' failed; see Recent problems.' : ''), r.FAILED ? undefined : 'success');
          load();
        },
      });
    }

    box.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-test-email]')) testEmail();
      else if (ev.target.closest('[data-cal-sync]')) calSync();
    });
    document.querySelector('[data-reload]').addEventListener('click', function () { load().then(function () { shell.notice('Checked again.', 'success'); }); });
    load();
  });
})();
