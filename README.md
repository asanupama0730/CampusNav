# CampusNav

CampusNav is a React/Vite website with an Express API and MySQL map data for SMVITM. It keeps the original campus illustration in the map browser and renders all eleven indoor plans as interactive vectors. Digitized geometry continues to power searchable routing.

## Status and limitations

- [Phase 1 navigation and data guide](docs/PHASE1_NAVIGATION.md) covers GPS, geographic sources, switching tests and field checks.
- Allow location on HTTPS to see the device marker and accuracy circle anywhere. Drag to pause following and tap Recenter to resume. SMVITM shows the campus. The Leaflet map includes OpenStreetMap service roads and three measured landmarks. Distant positions stay off the map until Show me is chosen. Tracking may pause while the browser is suspended. The menu contains the original campus plan, faculty directory and scanner tools.
- The estimated GPS approach currently covers the Admin area from matched campus road positions. For other routes, choose a known start or scan a checkpoint. Confirmation remains necessary where verified door and building data are unavailable.
- Indoor Wi-Fi positioning needs real BSSID/RSSI fingerprints collected with the Android companion. It reports an uncalibrated or unknown result until there is sufficient real data.
- Automatic indoor/outdoor map switching also requires a surveyed geographic boundary for each building. Configure boundaries and Wi-Fi points at `http://localhost:5173/wifi-calibration.html`; no boundary or live position is guessed.
- The ECE and Civil/Mechanical floor drawings, doors, stairs, and cross-floor paths require physical verification. Do not treat simulated route preview as live tracking.
- Browser GPS requires HTTPS (localhost is allowed). Android Wi-Fi scanning requires a compatible Android phone and a reachable HTTPS API.
- The public site is available at [https://frontend-dusky-two-27.vercel.app](https://frontend-dusky-two-27.vercel.app). It serves a static campus-data snapshot without a hosted backend or database.
- In the public demo, browser GPS readings are not snapped to the schematic map; indoor Wi-Fi positioning, survey/calibration writes, and admin operations are disabled. The survey URLs display an explanatory notice.

See [docs/IMPLEMENTATION_PROGRESS.md](./docs/IMPLEMENTATION_PROGRESS.md), [docs/CAMPUS_CALIBRATION.md](./docs/CAMPUS_CALIBRATION.md), and [docs/ANDROID_COMPANION.md](./docs/ANDROID_COMPANION.md) for the current verification state and field procedures.

## Requirements

- Node.js and npm versions supported by the installed project dependencies
- MySQL 8 or compatible MariaDB
- Android Studio/SDK and Java only if building the Wi-Fi companion

## Local development

From the repository root in PowerShell:

```powershell
npm run install:all
```

The script uses the root, backend, and frontend lock files with `npm ci`; it does not upgrade dependency versions.

Create a backend environment file if needed:

```powershell
if (-not (Test-Path .\backend\.env)) {
  Copy-Item .\backend\.env.example .\backend\.env
}
```

Edit `backend\.env` locally. Set the MySQL host, port, user, password, and database name. Use a separate development database such as `campusnav_dev_local`; never paste credentials into chat or commit `.env`. Set a long, random `ADMIN_API_TOKEN` for protected calibration and QR-generation endpoints. The file is ignored by Git.

**Database safety:** `npm run db:init` runs the legacy base initializer and may drop/recreate its map tables. Never run it against an existing or important database. For a fresh, empty local database only, first review `database/schema.sql` and `backend/scripts/init-db.js`, verify the configured database name, and run:

```powershell
npm run db:init
npm run db:migrate
```

For an existing database, do not run `db:init`. Review `backend/scripts/migrate-db.js` and back up the database before running `npm run db:migrate`. The migration preserves Admin Block data and refreshes the supplied ECE/Civil/Mechanical plan images, their routing geometry, and provisional campus paths. Afterward, refresh the static website snapshot with `npm --prefix backend run demo:export`.

Run tests and a production frontend build:

```powershell
npm test
npm run build --prefix frontend
```

Run the API and website together:

```powershell
npm run dev
```

Or use separate PowerShell terminals:

```powershell
npm run dev --prefix backend
npm run dev --prefix frontend
```

Open `http://localhost:5173`. The API listens on port `5000` by default. Check `GET http://localhost:5000/api/health` for API/database status.

## Main API

- `GET /api/health`, `/api/buildings`, `/api/floors`, `/api/places`, `/api/faculty`, `/api/outdoor`
- `GET /api/search?q=Canteen`
- `POST /api/locate` for QR or legacy beacon lookup
- `POST /api/route` with `startNodeId`, `endNodeId`, and optional `accessible`
- `POST /api/gps/update` for browser GPS fixes (map alignment requires surveyed control points)
- `POST /api/wifi/position` for paired Android scans (fingerprinting requires real calibration data)
- `GET /api/positioning/sessions/:id/position` for the paired website to read the latest indoor position

See [docs/API.md](./docs/API.md) for request formats and protected calibration/admin endpoints.

## Survey tools

- The source GPS collection tool can be used in local development at `http://localhost:5173/gps-survey.html` with the local backend. Record actual outdoor readings, download and review the CSV, then import only after verifying the local database target. Do not import guessed coordinates.
- The source Wi-Fi calibration tool can be used in local development at `http://localhost:5173/wifi-calibration.html` with the local backend. Select a building/floor/node, pair the Android app, and collect real measurements while stationary.
- The menu has a separate, clearly labeled indoor map-switch simulation for demonstrations. It uses saved building layouts and nodes only; it is not live tracking and creates no Wi-Fi/GPS readings.
- The admin token is only held in each tool page's memory and sent as a bearer header. Do not publish it. Do not expose exported Wi-Fi identifiers or survey files.
- The public Vercel demo intentionally replaces both tool pages with a disabled notice; it has no backend or admin token.

Detailed field instructions are in [docs/CAMPUS_CALIBRATION.md](./docs/CAMPUS_CALIBRATION.md).

## Android companion

Build the debug APK on Windows from the repository root:

```powershell
Push-Location .\android-wifi-scanner
.\gradlew.bat assembleDebug
Pop-Location
```

The APK output is `android-wifi-scanner\app\build\outputs\apk\debug\app-debug.apk`. The scanner is not considered device-tested until installed on a physical Android phone and connected to the deployed HTTPS API. See [docs/ANDROID_COMPANION.md](./docs/ANDROID_COMPANION.md).

## Static Vercel site and presentation QR

The public site is hosted on the Vercel Hobby plan at [https://frontend-dusky-two-27.vercel.app](https://frontend-dusky-two-27.vercel.app). It is a static site: no Railway service or hosted MySQL database/API is provisioned. The frontend uses the snapshot in `frontend/public/demo-data/` and computes shortest routes in the browser.

The existing Vercel project is named `frontend` and remains linked locally under `frontend\.vercel`; do not create or link a second project. GitHub auto-deploy integration is not connected because Vercel could not access `asanupama0730/CampusNav`. After granting Vercel's GitHub App access to that repository, retry from the `frontend` directory with `vercel git connect https://github.com/asanupama0730/CampusNav.git`.

Until that integration is authorized, deploy an update to the same project and production URL from Windows PowerShell:

```powershell
Push-Location .\frontend
npm.cmd exec --yes --package vercel -- vercel --prod --scope byte-forge-bf6d
if ($LASTEXITCODE -ne 0) { throw "Vercel deployment failed." }
Pop-Location
```

To refresh that snapshot from the configured local MySQL database before a future deployment:

```powershell
npm --prefix backend run demo:export
npm run build --prefix frontend
```

The export omits faculty email addresses and unverified outdoor coordinates. Review the exported JSON before publishing it. The public snapshot is not a live database connection.

Generate only the main presentation QR in PNG/SVG (plus a printable HTML page):

```powershell
npm --prefix backend run qr:generate -- https://frontend-dusky-two-27.vercel.app --access-only
```

This writes `qr\output\CampusNav-Presentation-Access.png`, `qr\output\CampusNav-Presentation-Access.svg`, and `qr\output\CampusNav-Presentation-QR.html`. The QR encodes the public website URL; users select a starting point or grant browser location permission after opening it. To generate the optional location checkpoint QR set instead, omit `--access-only`; verify all checkpoint placements on site before printing them.

## Remaining campus verification

- Survey real GPS positions at campus gates, building entrances, and outdoor junctions; align the map before relying on GPS route origins.
- Confirm ECE and Civil/Mechanical rooms, doors, corridors, stairs, lifts, and cross-floor connections on site.
- Collect real Wi-Fi fingerprints at known rooms, corridors, and staircase landings using the Android companion; keep raw network identifiers private.
- In the Wi-Fi calibration page, click each real survey point on the corresponding saved floor layout, then enter surveyed building boundary vertices (latitude,longitude) in order. Automatic entry requires a surveyed entrance and boundary, an outside approach and sustained accurate readings. See the Phase 1 guide for thresholds.
- After securing and enabling a live HTTPS API and calibration pages, pair the Android scanner and phone website, then test automatic outdoor-GPS/indoor-Wi-Fi transitions and route recalculation in both directions.
- The static frontend supports geographic positioning and transition logic. Physical accuracy and building switching await field validation. Indoor Wi-Fi needs a connected API.

See [docs/CAMPUS_CALIBRATION.md](./docs/CAMPUS_CALIBRATION.md) for the detailed collection steps and verification checklist.
