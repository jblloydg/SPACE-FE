# Images used by the layout (FE-1)

Put the two images from the team's design export (`assets/` folder of "SPACE Website Layout") here,
with these exact names:

| File | What it is | Where it shows |
|---|---|---|
| `space-logo.png` | IT Program / FaCET DOrSU logo (round) | header, left of "SPACE" |
| `campus.jpg` | campus photo (monument) | right side of the header, fading at the bottom and left |

Both are optional: without them the header shows an "IT" circle and the page has no photo.
`app/Views/layout/app.php` checks for these names.
