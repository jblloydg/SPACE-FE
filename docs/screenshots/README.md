# SPACE screenshots — FE-1 pages (student, mayor, shared)

Taken on Dec 7, 2026 against the real API with the seed data (fictional test users, `@example.edu`).
Desktop = 1440 px wide; `-phone` = 390 px wide. Light theme. Every page also works in dark theme.

| File | Page (URL) | Seen as |
|---|---|---|
| `auth-login.png` | Login (`/login`) | signed out |
| `profile-form.png` | First-login profile form (`/profile`) | student1 |
| `app-profile.png` | My profile: info, settings, QR (`/app/profile`) | student1 |
| `app-style-guide.png` | Design system showcase (`/app/style-guide`) | student1 |
| `student-dashboard.png` | Home: next class, today's classes, announcements (`/student`) | student1 |
| `student-schedule.png` | Schedule of the Week: grid, statuses, subjects by mode (`/student/schedule`) | student1 |
| `student-schedule-class-detail.png` | Class details window (tap a class) | student1 |
| `student-schedule-wallpaper-window.png` | Download → Phone wallpaper (colour choice + preview) | student1 |
| `student-schedule-download-wallpaper.png` | The downloaded phone wallpaper (1080 × 2340) | student1 |
| `student-schedule-download-week.png` | The downloaded week picture (same sheet as the PDF) | student1 |
| `student-subjects.png` | Subjects (`/student/subjects`) | student1 |
| `student-join.png` | Join a class: one subject (irregular) + My requests (`/student/join`) | student2 |
| `student-join-request-window.png` | "Ask to join" window | student3 |
| `student-attendance.png` | Attendance per subject + class days (`/student/attendance`) | student1 |
| `student-petitions.png` | Petitions (`/student/petitions`) | student1 |
| `student-petitions-file-window.png` | File a petition (subject, kind, term, times) | student1 |
| `student-qr.png` | My QR, big (`/student/qr`) | student1 |
| `mayor-dashboard.png` | Join requests: Confirm / Reject (`/mayor`) | mayor1 |
| `mayor-scan.png` | Scan QR (`/mayor/scan`) | mayor1 |
| `mayor-scan-result.png` | After a scan: name + Present/Late only | mayor1 |
| `mayor-rooms.png` | Request a room (`/mayor/rooms`) | mayor1 |
| `app-rooms.png` | Find a free room (`/app/rooms`) | student1 |
| `app-room.png` | Room page: schedule, holders, free times (`/app/room?id=…`) | student1 |
| `app-notifications.png` | Notifications (`/app/notifications`) | student1 |
| `app-announcements.png` | Announcements (`/app/announcements`) | student1 |
| `app-settings.png` | Settings: theme, view, recent rooms (cookies), My QR (`/app/settings`) | student1 |

Not shown: the 403/404/500 page (`app/Views/errors/error.php`) until it is connected in `public/index.php` (leader).
Faculty, adviser, Program Head and admin pages are FE-2's.
