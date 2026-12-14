# CampusNav Implementation Progress

## Current demonstration

- Public Vercel site: https://frontend-dusky-two-27.vercel.app
- The existing Vercel `frontend` project serves a static, read-only snapshot. It uses no hosted backend or database; shortest paths are calculated in the browser.
- The snapshot contains 11 floors, 125 rooms, 263 navigation nodes, and 279 edges. Faculty emails and unverified outdoor GPS coordinates are omitted.
- Main presentation QR files are generated under `qr/output/`; that directory is ignored by Git.
- The public survey and Wi-Fi calibration pages show a disabled-demo notice. The site does not provide live indoor Wi-Fi positioning, administrative operations, or database writes.
- GitHub auto-deploy connection was attempted but Vercel could not access `asanupama0730/CampusNav`; use the linked-project CLI deployment instructions in the README until repository access is authorized.

## Implemented project functionality

- Existing React/Vite, Express, MySQL, and shortest-path architecture is retained.
- Backend services support indoor/outdoor map data, search, shortest paths, GPS readings, paired Android Wi-Fi sessions, QR location, and protected calibration/admin APIs.
- The static Vercel mode coexists with the original MySQL-backed API mode; local development continues to use the Express backend.
- Indoor maps include the five Admin Block floors plus ECE and Civil/Mechanical floors. Routes support stairs, lifts, cross-floor and cross-building destinations.
- The Android companion and repository Gradle wrapper are present. An APK build is not evidence of physical device validation.

## Automated verification

- Backend/API/algorithm suite: 25 passed, 0 failed.
- Frontend static-demo suite: 4 passed, 0 failed.
- Frontend production build: passed; the build replaces the database-backed survey pages with the read-only notice.
- Android debug APK build: passed.
- Browser route checks from the Gate 1 QR start resolved Canteen (730 m), Admin Block (300 m), and Seminar Hall (349 m). These schematic distances are not physical measurements.
- Tests and builds do not verify GPS accuracy, Wi-Fi fingerprints, real entrances, or physical route accessibility.

## Remaining field and deployment work

- Survey Gate 1, Gate 2, entrances, and outdoor junctions using real phone GPS readings; verify map alignment before enabling GPS-based route origins.
- Confirm each ECE and Civil/Mechanical room, corridor, door, staircase, lift, and graph connection against physical plans and an on-site walk-through.
- Collect real Wi-Fi fingerprints at known rooms, corridors, and staircase landings using the Android scanner; keep BSSID/SSID exports private.
- Deploy a secured live API and explicitly enable the survey tools before collecting data from phones over the public website. The current static demo's survey pages remain disabled.
- Pair the Android scanner and website, then test indoor/outdoor transitions and route recalculation on campus in both directions. The current static demo does not perform automatic switching.
- Install and test the APK on a physical Android device.
- Preserve the production URL above when updating the existing Vercel project so the presentation QR remains valid.

See [CAMPUS_CALIBRATION.md](./CAMPUS_CALIBRATION.md), [ANDROID_COMPANION.md](./ANDROID_COMPANION.md), and [API.md](./API.md) for field, device, and API procedures.
