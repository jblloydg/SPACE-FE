<?php
/**
 * SPACE — menus for each role (owner: FE-1). Used by layout/app.php.
 * ------------------------------------------------------------------
 * Each item = one page file:
 *   area 'student', page 'schedule'  ->  app/Views/pages/student/schedule.php  ->  /student/schedule
 *   page 'dashboard'                 ->  /student
 * The layout shows an item ONLY when its page file exists, so the menu grows
 * by itself as FE-1 and FE-2 add pages (no dead links during the demo).
 *
 * Item: [page, label, icon, place]
 *   icon  = Bootstrap Icons name (https://icons.getbootstrap.com)
 *   place = 'main' or 'more' (only the order inside the menu), 'hidden' = not in the menu.
 * Top menu (Dec 16), every role: Home/Dashboard + one dropdown per group
 *   (Mayor ▾ for mayors, Student ▾ or the staff role ▾, and More ▾ = the shared 'app' pages).
 *   The 'dashboard' item is the Home/Dashboard link; the mayor's dashboard stays in Mayor ▾.
 * Labels follow the team's design ("SPACE Website Layout").
 */
return [
    // ---- Student layout ----
    'student' => [
        ['dashboard',  'Home',                 'house',           'main'],
        ['schedule',   'Schedule of the Week', 'calendar-week',   'main'],
        ['subjects',   'Subjects',             'journal-bookmark', 'main'],
        ['join',       'Join a class',         'person-plus',     'main'],
        ['attendance', 'Attendance',           'clipboard-check', 'more'],
        ['petitions',  'Petitions',            'megaphone',       'more'],
        ['qr',         'My QR',                'qr-code',         'more'],
    ],
    'mayor' => [
        ['dashboard', 'Join requests',  'person-check', 'main'],
        ['scan',      'Scan QR',        'qr-code-scan', 'main'],
        ['rooms',     'Room requests',  'door-open',    'main'],
    ],

    // ---- Staff layouts ----
    'faculty' => [
        ['dashboard',    'Dashboard',         'grid-1x2'],
        ['timetable',    'My schedule',       'calendar3'],
        ['slots',        'Class times',       'clock'],
        ['attendance',   'Attendance',        'clipboard-check'],
        ['classes',      'My classes',        'people'],
        ['reservations', 'Room reservations', 'door-open'],
        ['claim',        'Claim subjects',    'hand-index'],
        ['petitions',    'Petition classes',  'megaphone'],
    ],
    'adviser' => [
        ['dashboard', 'Dashboard',           'grid-1x2'],
        ['sections',  'Sections',            'collection'],
        ['offerings', 'Subjects & teachers', 'journal-bookmark'],
        ['students',  'Students',            'people'],
    ],
    'program-head' => [
        ['dashboard',     'Dashboard',             'grid-1x2'],
        ['faculty-load',  'Faculty teaching load', 'briefcase'],
        ['petitions',     'Petitions',             'file-earmark-check'],
        ['schedules',     'Class schedules',       'calendar3'],
        ['approvals',     'Approvals',             'check2-square'],
        ['reports',       'Reports',               'bar-chart'],
        ['announcements', 'Announcements',         'broadcast'],
    ],
    'admin' => [
        ['dashboard',     'Dashboard',            'grid-1x2'],
        ['users',         'Manage users',         'people'],
        ['rooms',         'Rooms & reservations', 'building'],
        ['sections',      'Sections & subjects',  'collection'],
        ['terms',         'Terms',                'calendar3'],
        ['pre-electives', 'Pre-electives',        'diagram-3'],
        ['subjects',      'Subjects',             'book'],
        ['blocked-dates', 'Blocked dates',        'calendar-x'],
        ['import-export', 'Import and export',    'arrow-left-right'],
        ['integrations',  'Integrations',         'plug'],
        ['settings',      'Settings',             'sliders'],
        ['api-keys',      'API keys',             'key'],
        ['audit-log',     'Audit log',            'journal-text'],
    ],

    // ---- Shared pages (every logged-in user) ----
    'app' => [
        ['profile',       'My profile',    'person-circle', 'more'],
        ['rooms',         'Find a room',   'search',    'more'],
        ['announcements', 'Announcements', 'broadcast', 'more'],
        ['notifications', 'Notifications', 'bell',      'hidden'],  // opened from the bell
        ['settings',      'Settings',      'gear',      'hidden'],  // opened from the account menu
    ],
];
