# Physical Campus Calibration

The digital maps and schematic paths are not a substitute for an on-site survey. Do not invent or estimate physical coordinates, Wi-Fi readings, door positions, or completed tests.

## Current deployment limitation

The public website is a static site at https://frontend-dusky-two-27.vercel.app. Its `/gps-survey.html` and `/wifi-calibration.html` routes show an unavailable notice; it has no public Express API, database, or admin-token workflow. Do not enter credentials on the public site. The source collection tools can be exercised against the local development backend at `http://localhost:5173` and `http://localhost:5000`; real campus data must still be collected in person. Public calibration requires a separately secured HTTPS backend and deliberately enabled survey pages.

## GPS: survey outdoor map nodes

When a secured live backend and survey page are available, open the survey page on a phone over HTTPS. For local software testing, use `http://localhost:5173/gps-survey.html` with the local backend at `http://localhost:5000`. Browser geolocation requires HTTPS outside localhost.

At Gate 1, Gate 2, each building entrance, and major outdoor path junction:

1. Stand outdoors at the exact physical point represented by the selected outdoor node. Avoid roofs and walls that interfere with GPS.
2. Enter the backend API's HTTPS URL and tap **Load outdoor nodes**. Select the matching node from the returned list. The label marks unsurveyed map positions as provisional; do not assume the schematic node is physically aligned.
3. Give the point a group ID and descriptive name, allow location access, and tap **Start GPS readings**.
4. Stay still while the reading stabilizes. Save several readings at least a few seconds apart; only readings with reported accuracy of 25 m or better can be imported.
5. Tap **Stop**, review the actual coordinates and accuracy, then download the survey CSV. Save a private backup. Discard readings whose accuracy is insufficient; never edit guessed values into the file.
6. With an authorized administrator token, select the reviewed CSV in **Import verified readings**. The API validates the records and updates the GPS control-point data for the selected outdoor nodes.

The CSV columns are `record_id, location_id, building, outdoor_node_id, entrance_or_junction, latitude, longitude, accuracy_m, timestamp, verification_notes`. Each saved sample has a unique ID. Do not put an admin token in a CSV.

After importing, check `GET /api/gps/coverage` using the admin bearer token and inspect `GET /api/outdoor`. The outdoor map remains schematic until the physical map and path geometry are aligned. A GPS fix only becomes a route origin when the server can align it to a surveyed control point; collecting a GPS reading alone does not verify GPS navigation.

## Wi-Fi: collect indoor fingerprints

The public site's `/wifi-calibration.html` is unavailable. Use `http://localhost:5173/wifi-calibration.html` with the local backend for authorized local testing, or a future secured HTTPS deployment. Build and install the Android companion as described in [ANDROID_COMPANION.md](./ANDROID_COMPANION.md).

For each known room, laboratory, corridor junction, and staircase landing on every ECE and Civil/Mechanical floor:

1. Confirm the building, floor, room/corridor, floor-map position, and navigation node against the physical plans and the actual building. If they do not match, stop and correct the map before collecting a fingerprint.
2. Enter the backend HTTPS URL and administrator token on the calibration page, then tap **Connect and load maps**.
3. Select the building, floor, and matching node. Give the reference point a descriptive name. Check the displayed X/Y map location; adjust it only from verified floor-plan information.
4. Tap **Create reference point**, then **Create one-hour Android calibration session**. Enter the backend URL, shown temporary token, and reference point ID into the Android companion.
5. Enable Wi-Fi and location services, grant the app's requested permissions, stand still at the selected point, and scan for at least one minute. Wait for successful scan/upload feedback.
6. Stop the scanner before moving. Repeat at several times/occupancy conditions and create a separate reference point/token at each physical location.
7. Refresh the coverage list and confirm the measurement count increases. Export reviewed JSON/CSV for a private backup. Do not publish BSSIDs, SSIDs, or raw Wi-Fi surveys.

Only real phone observations may be used. The Android app's readings should be labelled with their collection time and conditions. Import existing measurements only from reviewed CSV/JSON exported or recorded with the same reference-point IDs. Synthetic data is excluded from live matching.

## Indoor/outdoor transition and route walk test

1. Establish real GPS control points and align outdoor paths/entrances to the campus map.
2. Establish Wi-Fi reference points and verify repeated positions on the physical floors.
3. After the live pages and API are securely deployed, open the HTTPS site on a phone, allow location permission, and pair the Android scanner using a temporary session token. The current static site does not perform this transition.
4. Walk from a surveyed outdoor node through a surveyed building entrance. Confirm the source changes from GPS to resolved Wi-Fi only when reliable companion measurements arrive; verify the building/floor and route node.
5. Walk between points and confirm the route updates only when a new map-aligned position is received. Try a cross-floor route and physically verify the real stairs/lift before relying on its instructions.
6. Test the reverse transition outside and record failed or ambiguous transitions. QR is a location fallback, not continuous tracking.

## Demo-only map-switch simulation

The Home page includes a separate indoor tracking simulation for demonstrations. Select a building, floor, and saved navigation node, then use the entry/exit controls to switch between the outdoor campus map and that database-backed floor layout. The marker and status are explicitly labeled as simulation only. This mode does not scan Wi-Fi/GPS, create calibration records, alter live tracking, or demonstrate physical positioning accuracy.

## Map verification checklist

- Confirm every room label, room number, door, and corridor connection.
- Confirm each staircase's landing and graph connection on both floors.
- Confirm whether lifts exist and are accessible; do not assume them.
- Verify building entrances and the campus paths that connect them.
- Record restricted/closed areas and survey each proposed route with a campus representative.

## Safety and evidence

GPS collection and indoor Wi-Fi calibration are fieldwork, not simulated software tests. Keep survey files private and obtain permission before collecting or exporting network identifiers. Do not claim room-level, metre-level, seamless transition, or shortest-physical-route accuracy until representative walk tests demonstrate it.
