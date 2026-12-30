# CampusNav Phase 1 navigation

## Using the website

Open the existing HTTPS site and allow precise location. Outside the coverage buffer the map stays centred on campus. Tap Show me to explicitly view a remote position. The geographic map shows the latest accepted device fix in blue. The shaded circle uses the device accuracy in metres. Dragging pauses follow mode. Recenter restores it, SMVITM pans to the campus and Route fits a matched road approach. Use the campus plan for destinations without geographic coverage. GPS received far from campus stays at the actual device position.

Select a room and choose Directions. A reliable road match can start an estimated approach to the Admin area. Road guidance ends at the closest supported road point and cannot establish the final walk to a door. Other destinations may require a known start or a QR checkpoint. The step-free option uses the campus graph only. Public service roads have no verified accessibility classification.

Campus plan distances are separate estimates. Previous and Next browse the route, including single-node staircase landings. Confirm entry or exit only at the actual doorway. An indoor route shows the path from a checkpoint. The simulated preview does not measure movement. Foreground browser tracking can pause when the device locks or suspends the page. Arrival means the end of the mapped road approach only. It requires two reliable fixes spanning at least 3.5 seconds within 7 route metres of the end.

## Geographic sources

- The team supplied the three measurements in `frontend/src/utils/gpsMapProjection.js`. Their image associations match Library/MDAA, Admin and Hostel. All are inside the mapped campus. No coordinates were inferred from the drawing. These are area references without door-level verification.
- `frontend/src/data/osm.json` is a separate geographic extract © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License 1.0. Source ways [225005870](https://www.openstreetmap.org/way/225005870), [806015376](https://www.openstreetmap.org/way/806015376), [806015377](https://www.openstreetmap.org/way/806015377) and [806015378](https://www.openstreetmap.org/way/806015378), retrieved 2026-12-30. The first is the campus outline. Three service roads supply provisional geometry. The contiguous section of [way 160729901](https://www.openstreetmap.org/way/160729901) in frontend/src/data/approach-road.json extends this graph via the two shared OSM junctions. These are road connections, without confirmed gate numbers. The same ODbL attribution applies. No complete internal pedestrian network, labelled gates or building footprints were found in the queried area. Check pedestrian access before relying on a road. No off-campus router is connected.
- Leaflet requests visible [OSM tiles](https://operations.osmfoundation.org/policies/tiles/) directly. Keep attribution visible. Tiles require internet and reveal the viewed map area to the provider. No bulk download or offline prefetch. Static mode does not post device fixes to CampusNav. API mode can submit fixes to the configured backend.
- `campusPlan.js` and `corridors.js` supply display-only bends traced in image pixels. They do not alter survey records or measure distances. The Civil C107 plan lacks a visible direct doorway. Guidance stops at the corridor approach. Check actual access before treating it as a room-level route.

## Navigation state

1. `useCurrentLocation` watches device location and rejects invalid, out-of-order and stale data. Raw readings, filtered readings and optional server nearest-point matches are separate. A backend nearest point alone cannot start guidance.
2. `geography.js` uses a configurable 180 m buffer around the campus outline, suppresses distant auto-pan and requires two credible fixes outside the buffer plus reported accuracy before warning. It checks the campus outline, rejects accuracy worse than 12 m, scores segment projections by distance and heading, and requires a nearby road within the smaller of 10 m and accuracy plus 3 m. Known footprint crossings are excluded. Dijkstra runs on a graph with projected start and end positions. Motion below the jitter threshold keeps the previous route. A significant deviation requires another reliable update before rerouting.
3. The destination road gap must be at most 25 m. The nearest mapped road is approximately 14.6 m from Admin, 51.4 m from Library and 25.4 m from Hostel. Only Admin currently meets the cutoff. A close road does not verify a walkable final connection.
4. `useJourney` owns the route origin, current building, road leg and map choice. App retains the destination. `transitions.js` requires a recent outside approach within 22 m of the relevant entrance, accuracy within 10 m, three distinct inside readings spanning at least four seconds, less than or equal to ten seconds between readings and clearance beyond accuracy plus 2 m. Ambiguous and stale readings interrupt confirmation. A ten-second hold follows a switch. Exit requires sustained fixes beyond the boundary. These configurable limits await field validation.
5. The state progresses from outdoor through entry pending, indoor guidance and exit pending to outdoor. Uncertain evidence preserves the last confirmed building. QR and manual confirmation reset the origin. Validated Wi-Fi updates can supply real indoor fixes in API mode. Preview events do not update the sensor state.
6. Static and server route builders group consecutive outdoor nodes into one segment. Indoor maps use building and floor IDs. The active segment index is independent of GPS tracking.

## One-map interface and floor geometry

Workspace keeps one map visible. Desktop uses a left rail. On phones the arrow expands the bottom sheet and the corner button hides the controls. Choose a building or type across all floors, including faculty. Campus maps, faculty, Wi-Fi pairing and simulation live in the menu. On a route, Previous and Next inspect segments without confirming a change of physical location.

The API and static snapshot retain original node IDs, pixel measurements and assets. The UI applies vectorPlans.js in the original image coordinate spaces for ECG, EC1, EC2, MC1 and MC2. It also maps static routing nodes to their corridor approaches. Estimated graph weights are retained. The drawing does not establish exact doors. Admin access gaps use existing room nodes on rectangular boundaries. The five retraced floors stop inside the visible circulation region and do not claim exact door coordinates. Review original JPEGs under frontend/public/maps. No satellite service or commercial map key is required.

## Data needed to enable more coverage

The existing local MySQL service denied access using the project defaults. An isolated test database contains no team measurements. Ask the data owner for a read-only export of relevant rows and measurement metadata from `gps_control_points`, `outdoor_nodes`, `outdoor_edges`, `building_entrances` and `building_geofences`. Include node IDs, location labels, coordinate order, accuracy, measurement date, building IDs, indoor and outdoor links, boundary vertices, path bends, access restrictions and verification status. Do not export credentials or live session tokens.

Review and transfer approved public geometry into `frontend/src/data/survey.json`. Use WGS84 decimal degrees in latitude, longitude order. Leave unknown entries absent.

| Field | Format |
|---|---|
| entrances | Building ID ADMIN, ECE or MECH mapped to the measured entrance pair |
| boundaries | Building ID mapped to an ordered array of at least three distinct vertex pairs |
| nodes | Existing outdoor node ID mapped to its verified approach pair |
| paths | Array of walkable polylines, each an ordered array of coordinate pairs |

Join paths at shared, identical vertices, splitting both lines at each junction. Include only pedestrian-permitted segments. Confirm the explicit entrance links in `doors` before changing the selected entrance. Rebuild and run tests after data review. Database building boundaries can also come from the buildings endpoint. Do not promote a landmark to an entrance based on proximity.

For Phase 2, keep exports of `wifi_access_points`, `wifi_reference_points` and `wifi_measurements` private, linked by IDs with floor, node, pixel position, BSSID, RSSI and scan time. Calibrate the Android scanner, check repeated measurements and validate position error, uncertainty and floor confusion on real devices.

## Verification

Run `npm test --prefix frontend`, `npm run build --prefix frontend`, then `npm run test:browser --prefix frontend`. Playwright needs installed Chromium or set `$env:BROWSER_CHANNEL='msedge'` in PowerShell for installed Edge. The browser harness serves the production build on loopback, blocks remote tiles and fonts, and supplies controlled fixes and a test-only building in intercepted JSON. No fixtures ship in the site. Use an isolated populated test database for `npm test --prefix backend`.

Field checks still needed include smartphone permission, marker accuracy while walking, both gate identities, road safety and accessibility, all entrance links and polygons, nearby-building false positives, indoor signal loss, repeated entry/exit with the same destination, stairs, Civil access points and the printed QR.

## Campus landmark overlay

The 22 exported outdoor nodes are schematic. The 13 non-junction entries are selectable on the directions map. During guidance, tapping a pin only shows information so the current journey is preserved. The approximation sign applies to geographic labels and dashed outlines. The ATM is informational, from [OSM node 8187931826](https://www.openstreetmap.org/node/8187931826).

The 18 outlines in frontend/src/data/footprints.json are a local subset of [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints), India quadkey 123303210, 2026-02-03 release. Coordinates were reordered to latitude and longitude and rounded to seven decimals for storage. The [CDLA Permissive 2.0 license](../frontend/public/microsoft-footprints-license.txt) is included. These machine detections have no building names. Seven outlines are left unnamed.

The supplied illustration and database layout put the gates below the academic block, while OSM places the road connections to the north. We used relative relationships around the academic block, without projecting pixels onto latitude and longitude.

| Label | Evidence and required checks |
| --- | --- |
| Admin, Library/MDAA, Hostel | Team area anchors near the distinctive central block, broad southwest building and western residential cluster. Confirm individual outlines and hostel identity. |
| ECE, Civil and Mechanical, Niramaya | Estimated sequence along the east side from the gate inward. Verify order and shared wings. |
| Canteen, Workshop | Estimated from the separate building across the west branch and long building beyond Admin. Verify occupancy. |
| Temple, two-wheeler parking, Power House | Low confidence matches based on proximity to the gate fork, eastern access and workshop respectively. Check exact structures and inventory additional parking. |
| Gate 1, Gate 2 | Actual OSM junctions. Eastern and western numbering inferred from the schematic. Verify numbers, gate setbacks and pedestrian restrictions. |

The geographic graph excludes the eastern junction segment conflicting with a roof. Stops for estimated buildings use the closest eligible service-road projection of a footprint vertex within 25 m. Admin retains its team reference and gates use road junctions. No final link to an assumed door is drawn. Check sidewalk continuity, public-road walking access, crossings, stairs, fences, locked gates and ramps before relying on these approaches. Collect door fixes and surveyed boundaries separately. Neither the estimates nor these outlines populate switching data.
