# CampusNav Implementation Progress

## Prior baseline (superseded by Phase 1 below)

- Public Vercel site: https://frontend-dusky-two-27.vercel.app
- The existing Vercel `frontend` project serves a static campus-data snapshot. It uses no hosted backend or database; shortest paths are calculated in the browser.
- The snapshot contains 11 floors, 126 rooms, 278 navigation nodes, and 293 edges. It keeps the supplied campus and ECE/Civil/Mechanical plan images free of duplicate room boxes alongside all Admin Block floors. Routing geometry remains in the data. Faculty emails and unverified outdoor GPS coordinates are omitted.
- Main presentation QR files are generated under `qr/output/`; that directory is ignored by Git.
- The public survey and Wi-Fi calibration pages show an unavailable notice. The site does not provide live indoor Wi-Fi positioning, administrative operations, or database writes.
- GitHub auto-deploy connection was attempted but Vercel could not access `asanupama0730/CampusNav`; use the linked-project CLI deployment instructions in the README until repository access is authorized.

## Implemented project functionality

- Existing React/Vite, Express, MySQL, and shortest-path architecture is retained.
- Backend services support indoor/outdoor map data, search, shortest paths, GPS readings, paired Android Wi-Fi sessions, QR location, and protected calibration/admin APIs.
- The static Vercel mode coexists with the original MySQL-backed API mode; local development continues to use the Express backend.
- Indoor maps include the five existing Admin Block floors plus supplied ECE and Civil/Mechanical plan images, displayed without duplicate room boxes. All buildings use the same searchable, routable map viewer; routes support stairs, lifts, cross-floor and cross-building destinations.
- The Android companion and repository Gradle wrapper are present. An APK build is not evidence of physical device validation.

## Automated verification

- Backend API integration tests require a populated MySQL database and were not run in this environment. Database-independent backend algorithm tests: 4 passed.
- Frontend static-site suite: 5 passed, 0 failed.
- Frontend production build: passed; the build replaces the database-backed survey pages with an unavailable notice.
- Static route graph check: all 147 listed destinations remain reachable from Gate 1, including the overlaid ECE and Civil/Mechanical floors.
- Android debug APK build: passed.
- Tests and builds do not verify GPS accuracy, Wi-Fi fingerprints, real entrances, or physical route accessibility.

## Remaining field and deployment work

- Survey Gate 1, Gate 2, entrances, and outdoor junctions using real phone GPS readings; verify map alignment before enabling GPS-based route origins.
- Confirm each ECE and Civil/Mechanical room, corridor, door, staircase, lift, and graph connection against physical plans and an on-site walk-through.
- Collect real Wi-Fi fingerprints at known rooms, corridors, and staircase landings using the Android scanner; keep BSSID/SSID exports private.
- Deploy a secured live API and explicitly enable the survey tools before collecting data from phones over the public website. The current static site's survey pages remain disabled.
- Pair the Android scanner and website, then test indoor/outdoor transitions and route recalculation on campus in both directions. The current static site does not perform automatic switching.
- Install and test the APK on a physical Android device.
- Preserve the production URL above when updating the existing Vercel project so the presentation QR remains valid.

See [CAMPUS_CALIBRATION.md](./CAMPUS_CALIBRATION.md), [ANDROID_COMPANION.md](./ANDROID_COMPANION.md), and [API.md](./API.md) for field, device, and API procedures.

## Phase 1 checklist (2026-12-30)
- [x] Verify main, branch, inspect measurements and baseline
- [x] Restore segmentation and geometry
- [x] Geographic GPS and matching
- [x] Entry and exit session
- [x] Browser, tests, build and release preflight

Recovered applicable behavior from 8297166 and 8a27cdb on top of 60c83c2. Kept Android, Wi-Fi, API mode and all eleven floor plans. Restored continuous outdoor segments, estimates, Next/Previous and Campus map. Added image-space frontage and Civil corridor bends, a separate geographic map, a raw device marker, matching, rerouting and a destination-independent journey controller.

The project login could not access the local MySQL service. No existing database records were changed. On a separate temporary MySQL instance the original Admin test still expected drawing Y=390. The current source and snapshot both give 430. After correcting the assertion all 29 backend tests passed. Frontend baseline 11 passed, final 17 passed. Production Vite build passed. Headless Edge at 390x844 and 1366x820 rendered all ten requested journeys. Controlled fixes covered permission denial, movement, stop/restart, approach, uncertain state, entry, indoor route, exit, QR, manual entry/exit and destination retention. Remote tiles were blocked in that harness.

The production dependency audit reported zero vulnerabilities. The full frontend install reported two development dependency advisories. No forced upgrades. Existing Hobby project and alias verified, no Git integration configured. Release uses the linked CLI project.

See [Phase 1 navigation](PHASE1_NAVIGATION.md) for sources and input format. The three measured landmarks and public service roads support an estimated Admin-area approach. No surveyed door polygons or entrance pairs were available for automatic campus switching. Physical validation, additional road connections and Phase 2 indoor calibration remain open.

## Responsive navigation update

Continued feature/live-gps-switching-phase1 from c7290f1. The desktop navigation rail and mobile bottom panel share Workspace. Only one live, schematic preview or floor map is mounted. Building filters combine all floors. Map browsing is independent of live fixes. Use Menu for secondary tools. The five image-based plans have traced vector shapes, labelled rooms, stairs and corridor-side approaches. The stored campus measurements and original photographs are unchanged.

The OSM approach road uses consecutive vertices 82 through 99 of way 160729901. It shares two vertices with the existing campus network. They are unnumbered junctions until field verification. The buffer, far-position warning, raw location, heading, confidence thresholds, stable approach arrival and segment routing are described in PHASE1_NAVIGATION.md. The Admin approach remains the only mapped landmark within the configured destination-gap limit.

Verification included 29 isolated backend tests, 20 frontend tests and a production build. Browser checks cover 14 routes per viewport, 360/390/768/1366/1920 widths, one map, full screen and panel sizing, permission retry, live marker input, controlled entry and exit, QR fallback, accessible routing, search, map browsing and destination retention. Screenshots were reviewed. Sampled corridor checks cover the five newly traced floors. These tests do not establish physical door locations, sidewalk access, gate identities, indoor positioning or on-site GPS accuracy.

The local project database account was inaccessible. No credentials, live sessions, test positioning overrides or screenshots belong in the deployed bundle. Still needed from campus: verified gates, road access and building polygons, doorway measurements, Wi-Fi calibration and phone walkthroughs in both directions.

## Campus landmark overlay

All 13 outdoor destinations now have selectable geographic markers and estimated road approaches. See [source evidence and field checks](PHASE1_NAVIGATION.md#campus-landmark-overlay). No new automatic switching sites were enabled.
