# Frontend Integration Handover

## Existing UI preserved

The teammate owns the React theme and layout. Backend changes add API contracts without redesigning the UI.

## Minimum integration items

- Use `GET /api/buildings` for building selection.
- Use `GET /api/outdoor` for the schematic outdoor map.
- Use `GET /api/floors?buildingId=ECE` and `...?buildingId=MECH` for floor lists.
- Use `POST /api/gps/update` for browser `watchPosition()` readings.
- Display the GPS response's `rawPosition`, `alignment`, and `snappedPosition` separately.
- Do not move the marker over a route unless `rawPosition` or `snappedPosition` is actually provided.
- Use `POST /api/wifi/position` after pairing for companion scan submissions.
- Display `uncalibrated`, `unknown`, `low-confidence`, or `resolved` explicitly.
- Retain the existing route preview only as a preview.
- Use QR checkpoint correction through the existing `/api/locate` behavior or `/api/qr/checkpoints/:id`.

## Frontend API exports

The following functions are available in `frontend/src/services/api.js`:

- `getBuildings()`
- `getBuildingFloors(id)`
- `getOutdoorMap()`
- `updateGpsPosition(position)`
- `submitWifiPosition(body)`
- `pairWifiSession()`

## Browser geolocation

Real geolocation is only reliable on HTTPS or localhost.
If Android Chrome shows location unavailable, grant fine-location permission and enable device location services.
