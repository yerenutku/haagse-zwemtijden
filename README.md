# Haagse Zwemtijden

Every swimming session in The Hague's municipal pools, by week and pool, as a small web app for phones.

- `build.py` fetches the schedule from denhaag.nl and writes the site to `docs/` (served by GitHub Pages).
- `template.html` + `page.js` are the page; `make_icons.py` draws the icons in `assets/`.

Refresh: `python3 build.py`, then commit and push `docs/`.
