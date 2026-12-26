export function isInsideBuildingBoundary(point, boundary) {
  if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lng) ||
      !Array.isArray(boundary) || boundary.length < 3) return false;

  let inside = false;
  for (let i = 0, j = boundary.length - 1; i < boundary.length; j = i++) {
    const [latI, lngI] = boundary[i] || [];
    const [latJ, lngJ] = boundary[j] || [];
    if (![latI, lngI, latJ, lngJ].every(Number.isFinite)) return false;
    const crosses = (latI > point.lat) !== (latJ > point.lat) &&
      point.lng < ((lngJ - lngI) * (point.lat - latI)) / (latJ - latI) + lngI;
    if (crosses) inside = !inside;
  }
  return inside;
}
