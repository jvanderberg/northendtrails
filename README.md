# North End Trails

A friendly, installable map guide to the **North End trails of Palisades Park** — every wayfinding sign and its trail, on your phone.

## 🔗 Live app

**https://jvanderberg.github.io/northendtrails/**

Open it on your phone, then **Share → Add to Home Screen** to install it as a full-screen app (PWA). It works offline for areas you've already viewed.

## Features

- **Map tab** — OpenStreetMap base with all park trails drawn in, 50 named landmarks, and the 18 sign posts as numbered pins colored by each sign's color (orange / yellow / red / white). Tap a pin to see every sign on that post.
- **Signs tab** — every sign post as a card, grouped by location, with its physical description, shape/direction, and field notes. Live search across names and notes.
- **Tap a sign → jump to the map**, centered and zoomed on that post with its details popped open.
- **Where am I?** — the ◎ button drops a live "you are here" dot (with GPS accuracy halo), recenters the map, and auto-refreshes your position every 30 seconds while the map is open. Tap again to stop.

## Data sources

- `North End Trails - Sign Locations` (sign inventory: text, color, shape, location, notes, lat/lon)
- `Palisades Park` CalTopo KML export (trail lines + named landmarks)

Both are baked into [`data.js`](data.js) at build time, so the app has no backend and loads instantly.

## Project layout

| File | Purpose |
| --- | --- |
| `index.html` | App shell (tab bar, map + list containers) |
| `styles.css` | Styling |
| `app.js` | Map rendering, sign list, geolocation, tab logic |
| `data.js` | Signs, trails, and landmarks as JSON |
| `manifest.webmanifest` | PWA manifest |
| `sw.js` | Service worker (offline app shell + tile caching) |
| `vendor/` | Leaflet (vendored locally) |
| `icons/` | App icons |

## Running locally

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Geolocation and "Add to Home Screen" require `https://` or `localhost`.
