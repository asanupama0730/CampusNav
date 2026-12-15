# CampusNav Implementation Progress

## Current deployment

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
- Pair the Android scanner and website, then test indoor/outdoor transitions and route recalculation on campus in both directions. The simulated route preview automatically switches between floor and campus maps; live switching still requires verified map-aligned location updates.
- Install and test the APK on a physical Android device.
- Preserve the production URL above when updating the existing Vercel project so the presentation QR remains valid.

See [CAMPUS_CALIBRATION.md](./CAMPUS_CALIBRATION.md), [ANDROID_COMPANION.md](./ANDROID_COMPANION.md), and [API.md](./API.md) for field, device, and API procedures.
