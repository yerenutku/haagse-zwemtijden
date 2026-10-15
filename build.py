"""Fetch the current pool schedule from denhaag.nl and build the web app into docs/.

Usage: python3 build.py            (fetches this week + the next 13 weeks)
Only the Python standard library is used.
"""
import json, os, shutil, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__))
API = ("https://www.denhaag.nl/nl/wp-json/nl-design-system/v1/events"
       "?posts_per_page=50&max_occurrence=100&location-type=1589&origin=activity-calendar&date={d}&paged={p}")
DAYS = 7 * 14  # enough to cover a monthly refresh
TZ = ZoneInfo("Europe/Amsterdam")


def get(url):
    # Plain request on purpose: the site's bot filter rejects fake browser user agents.
    with urllib.request.urlopen(urllib.request.Request(url, headers={"Accept": "application/json"}), timeout=60) as r:
        return json.load(r), int(r.headers.get("X-WP-TotalPages") or 1)


def fetch_day(d):
    rows, page, pages = [], 1, 1
    while page <= pages:
        for attempt in range(3):
            try:
                data, pages = get(API.format(d=d, p=page))
                break
            except Exception:
                if attempt == 2:
                    raise
        rows += data
        page += 1
    return d, rows


def main():
    now = datetime.now(TZ)
    start = now.date() - timedelta(days=now.weekday())  # Monday of this week
    days = [(start + timedelta(days=i)).isoformat() for i in range(DAYS)]
    with ThreadPoolExecutor(6) as ex:
        results = dict(ex.map(fetch_day, days))

    T, P, C, U, D = [], [], [], [], {}
    def idx(lst, v):
        if v not in lst:
            lst.append(v)
        return lst.index(v)
    for d in days:
        seen, out = set(), []
        for e in results[d]:
            pool = " / ".join(l["title"] for l in e.get("locations") or []) or "Other"
            row = [e["time_start"].replace(".", ""), e["time_end"].replace(".", ""),
                   idx(T, e["post_title"]), idx(P, pool), idx(C, e.get("comment") or ""),
                   idx(U, e.get("details_page_url") or "")]
            key = (row[0], row[1], e["post_title"], pool, e.get("comment") or "")
            if key not in seen:
                seen.add(key)
                out.append(row)
        if out:
            D[d] = out
    total = sum(len(v) for v in D.values())
    if total < 50:
        sys.exit(f"Only {total} sessions found; not writing the page (the site may be blocking or changed).")

    data = {"from": days[0], "updated": now.isoformat(timespec="minutes"),
            "updatedLabel": now.strftime("%-d %b %Y, %H:%M"), "T": T, "P": P, "C": C, "U": U, "D": D}
    template = open(os.path.join(HERE, "template.html"), encoding="utf-8").read()
    js = open(os.path.join(HERE, "page.js"), encoding="utf-8").read()
    blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    html = template.replace("<!--SCRIPT-->", f"<script>\nconst DATA={blob};\n{js}</script>")

    site = os.path.join(HERE, "docs")  # GitHub Pages serves this folder
    os.makedirs(site, exist_ok=True)
    open(os.path.join(site, "index.html"), "w", encoding="utf-8").write(html)
    for f in os.listdir(os.path.join(HERE, "assets")):
        shutil.copy(os.path.join(HERE, "assets", f), os.path.join(site, f))
    manifest = {
        "name": "Haagse Zwemtijden", "short_name": "Zwemtijden",
        "description": "Every swimming session in The Hague's municipal pools, by week and pool.",
        "start_url": "./", "scope": "./", "display": "standalone",
        "background_color": "#f3f7f8", "theme_color": "#0a7c95",
        "icons": [
            {"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
            {"src": "icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
        ],
    }
    json.dump(manifest, open(os.path.join(site, "manifest.webmanifest"), "w"), indent=2)
    sw = SW.replace("__VERSION__", now.strftime("%Y%m%d%H%M"))
    open(os.path.join(site, "sw.js"), "w").write(sw)
    open(os.path.join(site, ".nojekyll"), "w").close()
    print(f"Wrote {site}: {total} sessions, {len(D)} days, last {max(D)}")


# Offline support: always try the network first so new data shows up, fall back to the saved copy.
SW = """const CACHE = "zwemtijden-__VERSION__";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "favicon-64.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
});
"""


if __name__ == "__main__":
    main()
