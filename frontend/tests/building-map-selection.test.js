import assert from "node:assert/strict";
import test from "node:test";
import { findBuildingAtPosition, getDefaultFloorForBuilding } from "../src/utils/buildingMapSelection.js";

const boundary = [
  [13.25, 74.78],
  [13.25, 74.79],
  [13.26, 74.79],
  [13.26, 74.78],
];

test("building selection requires an accurate GPS fix inside a non-outdoor boundary", () => {
  const buildings = [
    { id: "CAMPUS", buildingType: "outdoor", geographicBoundary: boundary },
    { id: "ADMIN", buildingType: "indoor", geographicBoundary: boundary },
  ];
  assert.equal(findBuildingAtPosition({ lat: 13.255, lng: 74.785, accuracy: 20 }, buildings)?.id, "ADMIN");
  assert.equal(findBuildingAtPosition({ lat: 13.255, lng: 74.785, accuracy: 50 }, buildings), null);
  assert.equal(findBuildingAtPosition({ lat: 13.255, lng: 74.785 }, buildings), null);
  assert.equal(findBuildingAtPosition({ lat: 13.27, lng: 74.785, accuracy: 20 }, buildings), null);
});

test("ground floor is the default even when another floor is listed first", () => {
  const floors = [
    { id: "B", name: "Basement", short: "B", buildingId: "ADMIN" },
    { id: "G", name: "Ground floor", short: "G", buildingId: "ADMIN" },
    { id: "ECG", name: "ECE Ground floor", short: "G", buildingId: "ECE" },
  ];
  assert.equal(getDefaultFloorForBuilding(floors, "ADMIN").id, "G");
  assert.equal(getDefaultFloorForBuilding(floors, "ECE").id, "ECG");
  assert.equal(getDefaultFloorForBuilding(floors, "MISSING"), null);
});
