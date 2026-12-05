# FE-2 work in progress (paused Dec 5, 2026 — handed over when FE-2 and BE-2 swapped)

Branch: `feature/fe-staff-mock-shell` (from SPACE-FE `main`).

## Done
- `js/api.js` — one fetch() wrapper. USE_MOCKS = on | off | auto (auto: real API for modules that
  exist in the back end, mocks for the rest). Converts the back end's `{data,meta}` / `{error:{message,details}}`
  into the team envelope `{ok,data,meta}` / `{ok:false,error:{code,message,fields}}`. Sends X-CSRF-Token
  (token from GET /me).
- `js/mock-server.js` — in-browser fake back end for all staff endpoints, including the BE-2 ones
  that do not exist yet (rooms, vacant finder, reservations + check/queue/overwrite, release,
  slot-lock status, overwrites/undo, petitions, approvals, blocked dates + sync, api keys, reports,
  sheets import/export, settings). Data must come from `public/assets/mock/<module>/list.json`.
- `js/components/ui.js` (toast, confirm, form dialog with server field errors, badges, formatters),
  `data-table.js` (search/filter/sort/paging table + config-driven CRUD page), `timetable.js`
  (week/day grid, "There's no class in this hour"), `lock-indicator.js` ("[Name] is claiming…"),
  `charts.js` (Chart.js, validated colour order).
- `js/app.js` — page registry/boot: views print `<div id="page-root" data-page="...">`, scripts call
  `SPACE.page('name', async (root, { me }) => ...)`.
- `css/staff.css` — placeholder styles until FE-1's design system.

## Not done
1. Staff layout `app/Views/layout/staff.php` (sidebar per role, CDN Bootstrap 5 / Icons / Chart.js,
   meta tags space-base, space-use-mocks, csrf-token; body data-role).
2. Mock JSON files in `public/assets/mock/` (BE-1 ones can be copied from the real API responses).
3. Pages: Faculty (dashboard, timetable + release, claim, meeting slots, reservations + queue/overwrite
   + chain, attendance roll call, students/join requests), Batch Adviser (sections + code builder,
   assign subjects/reassign, students), Program Head (approvals, petitions demand, overwrite disputes
   + undo, anonymous reports), Admin (dashboard charts, terms, pre-electives, subjects, rooms + photos,
   users + roles, blocked dates + suspensions, Sheets import/export, settings, API keys).
4. Browser test in mock and live mode; screenshots; §17 Report.

Nothing here has been tested in a browser yet.
