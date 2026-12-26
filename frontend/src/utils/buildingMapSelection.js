import { isInsideBuildingBoundary } from "./buildingGeofence.js";

const MAX_BUILDING_GPS_ACCURACY_METERS = 40;

export function findBuildingAtPosition(position, buildings) {
  if (!position || !Number.isFinite(position.accuracy) ||
      position.accuracy > MAX_BUILDING_GPS_ACCURACY_METERS) return null;
  return buildings.find((building) =>
    building.buildingType !== "outdoor" &&
    isInsideBuildingBoundary(position, building.geographicBoundary)
  ) || null;
}

export function getDefaultFloorForBuilding(floors, buildingId) {
  const buildingFloors = floors.filter((floor) => floor.buildingId === buildingId);
  return buildingFloors.find((floor) =>
    floor.short?.toUpperCase() === "G" || /\bground\b/i.test(floor.name)
  ) || buildingFloors[0] || null;
}
