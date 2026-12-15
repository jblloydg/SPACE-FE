# SPACE screenshots: every page (FE-1 and FE-2)

Taken on **Dec 15, 2026** (with the S.P.A.C.E name) against the real API, using the seed data (fictional test users, `@example.edu`). The back end's email + password update (Dec 14) was applied, so the sign-in and sign-up pages show how they will look after integration.
Desktop = 1440 px wide; `-phone` = 390 px wide. Light theme. Full page (long pages are tall). Every page also works in dark theme and on tablets.
Images are 256-colour PNGs to keep the repository small.

## Signed out
| File | Page (URL) |
|---|---|
| `auth-login.png` | Sign in: email + password, test sign-in on local computers (`/login`) |
| `auth-register.png` | Create an account (`/register`), needs the back end's Dec 14 update |
| `profile-form.png` | First sign-in: complete your profile (`/profile`), seen as student1 |

## Student and class mayor (FE-1)
| File | Page (URL) | Seen as |
|---|---|---|
| `student-dashboard.png` | Home: happening now, today's classes, announcements (`/student`) | student1 |
| `student-schedule.png` | Schedule of the Week (`/student/schedule`) | student1 |
| `student-schedule-class-detail.png` | Class details window (tap a class) | student1 |
| `student-schedule-wallpaper-window.png` | Download → Phone wallpaper (colour + preview) | student1 |
| `student-schedule-download-wallpaper.png` | The downloaded phone wallpaper | student1 |
| `student-schedule-download-week.png` | The downloaded week picture | student1 |
| `student-subjects.png` | Subjects (`/student/subjects`) | student1 |
| `student-join.png` | Join a class (`/student/join`) | student2 |
| `student-join-request-window.png` | "Ask to join" window | student3 |
| `student-attendance.png` | My attendance (`/student/attendance`) | student1 |
| `student-petitions.png` | Petitions (`/student/petitions`) | student1 |
| `student-petitions-file-window.png` | File a petition window | student1 |
| `student-qr.png` | My QR (`/student/qr`) | student1 |
| `mayor-dashboard.png` | Join requests: confirm or reject (`/mayor`) | mayor1 |
| `mayor-scan.png` | Scan QR (`/mayor/scan`) | mayor1 |
| `mayor-scan-result.png` | After a scan (taken Dec 7: needs a camera) | mayor1 |
| `mayor-rooms.png` | Request a room (`/mayor/rooms`) | mayor1 |

## Everyone (FE-1)
| File | Page (URL) | Seen as |
|---|---|---|
| `app-profile.png` | My profile with this week's schedule and the ☰ menu (`/app/profile`) | student1 |
| `app-rooms.png` | Find a free room (`/app/rooms`) | student1 |
| `app-room.png` | One room: schedule, holders, free times (`/app/room?id=…`) | student1 |
| `app-notifications.png` | Notifications (`/app/notifications`) | student1 |
| `app-announcements.png` | Announcements (`/app/announcements`) | student1 |
| `app-settings.png` | Account settings: theme, view, recent rooms (cookies), QR (`/app/settings`) | student1 |
| `app-style-guide.png` | Design system (`/app/style-guide`) | student1 |

## Instructor (FE-2), seen as faculty1
| File | Page (URL) |
|---|---|
| `faculty-dashboard.png` | Dashboard: today, needs you, teaching load (`/faculty`) |
| `faculty-timetable.png` | My schedule, week grid (`/faculty/timetable`) |
| `faculty-timetable-class-window.png` | Manage one class: turn off/on, move, online, undo |
| `faculty-slots.png` | Class times: weekly default schedule (`/faculty/slots`) |
| `faculty-attendance.png` | Attendance: take attendance, recent sessions (`/faculty/attendance`) |
| `faculty-attendance-roll-call.png` | One session: roll call, room used, QR mode |
| `faculty-classes.png` | My classes: join requests, class list, CSV (`/faculty/classes`) |
| `faculty-reservations.png` | Room reservations: book, queue, overwrite, history (`/faculty/reservations`) |
| `faculty-claim.png` | Claim subjects (`/faculty/claim`) |
| `faculty-petitions.png` | Petition classes to claim (`/faculty/petitions`) |

## Batch adviser (FE-2), seen as adviser1
| File | Page (URL) |
|---|---|
| `adviser-dashboard.png` | Dashboard (`/adviser`) |
| `adviser-sections.png` | My sections + section code builder (`/adviser/sections`) |
| `adviser-offerings.png` | Subjects & teachers: assign, reassign, class times (`/adviser/offerings`) |
| `adviser-students.png` | Students: add, remove, class mayor (`/adviser/students`) |

## Program Head (FE-2), seen as programhead
| File | Page (URL) |
|---|---|
| `program-head-dashboard.png` | Dashboard: today at a glance, who teaches today (`/program-head`) |
| `program-head-approvals.png` | Approvals inbox (`/program-head/approvals`) |
| `program-head-petitions.png` | Petitions: demand, best slot, open, confirm, schedule (`/program-head/petitions`) |
| `program-head-schedules.png` | Class schedules: daily status of every class (`/program-head/schedules`) |
| `program-head-faculty-load.png` | Faculty teaching load (`/program-head/faculty-load`) |
| `program-head-reports.png` | Reports: faculty activity, room usage (`/program-head/reports`) |
| `program-head-announcements.png` | Announcements (`/program-head/announcements`) |

## Admin (FE-2), seen as admin
| File | Page (URL) |
|---|---|
| `admin-dashboard.png` | Dashboard: tiles and charts (`/admin`) |
| `admin-users.png` | Manage users: add staff, roles, disable, password reset (`/admin/users`) |
| `admin-rooms.png` | Rooms: add, edit, hide, photos (`/admin/rooms`) |
| `admin-sections.png` | Sections, every section (`/admin/sections`) |
| `admin-offerings.png` | Subjects & teachers, every section (`/admin/offerings`) |
| `admin-students.png` | Students, every section (`/admin/students`) |
| `admin-terms.png` | Terms (`/admin/terms`) |
| `admin-pre-electives.png` | Pre-electives (`/admin/pre-electives`) |
| `admin-subjects.png` | Subjects (`/admin/subjects`) |
| `admin-blocked-dates.png` | Blocked dates: holidays, admin blocks, suspensions (`/admin/blocked-dates`) |
| `admin-blocked-dates-suspension-window.png` | Declaring a class suspension (warning) |
| `admin-import-export.png` | Import (CSV / Google Sheet) and export reports (`/admin/import-export`) |
| `admin-import-export-result.png` | After a schedule import with a clash warning |
| `admin-integrations.png` | Outside services: mode, health, test buttons (`/admin/integrations`) |
| `admin-settings.png` | Settings (`/admin/settings`) |
| `admin-api-keys.png` | API keys (`/admin/api-keys`) |
| `admin-api-keys-new-window.png` | New API key with per-part access |
| `admin-audit-log.png` | Audit log (`/admin/audit-log`) |

Not shown: the 403/404/500 page (`app/Views/errors/error.php`) until it is connected in `public/index.php` (leader).
