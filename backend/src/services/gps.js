const haversineM = (a, b) => {
  const R = 6371000;
  const rad = (n) => n * Math.PI / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

export function validateGpsReading(reading, { now = Date.now(), maxAgeMs = 60000, futureMs = 10000 } = {}) {
  if (!reading || !["lat", "lng", "accuracy"].every((k) => typeof reading[k] === "number")) {
    return { valid: false, reason: "invalid-coordinates" };
  }
  if (!Number.isFinite(reading.lat) || reading.lat < -90 || reading.lat > 90 ||
      !Number.isFinite(reading.lng) || reading.lng < -180 || reading.lng > 180) {
    return { valid: false, reason: "invalid-coordinates" };
  }
  if (!Number.isFinite(reading.accuracy) || reading.accuracy < 0 || reading.accuracy > 500) {
    return { valid: false, reason: "invalid-accuracy" };
  }
  if (reading.timestamp !== undefined) {
    if (!Number.isFinite(reading.timestamp) || reading.timestamp < 0) {
      return { valid: false, reason: "invalid-timestamp" };
    }
    if (reading.timestamp < now - maxAgeMs) return { valid: false, reason: "stale-reading" };
    if (reading.timestamp > now + futureMs) return { valid: false, reason: "future-reading" };
  }
  return { valid: true };
}

export class GpsFilter {
  constructor({ alpha = 0.25, movementThresholdM = 1.5 } = {}) {
    this.alpha = alpha;
    this.movementThresholdM = movementThresholdM;
    this.raw = null;
    this.filtered = null;
  }
  update(reading) {
    const p = { lat: reading.lat, lng: reading.lng };
    if (!this.filtered) {
      this.raw = p;
      this.filtered = p;
      return { raw: p, filtered: p, movedM: 0, accepted: true };
    }
    const movedM = haversineM(this.filtered, p);
    if (movedM < this.movementThresholdM) {
      this.raw = p;
      return { raw: p, filtered: { ...this.filtered }, movedM, accepted: false };
    }
    const filtered = {
      lat: this.filtered.lat + this.alpha * (p.lat - this.filtered.lat),
      lng: this.filtered.lng + this.alpha * (p.lng - this.filtered.lng),
    };
    this.raw = p;
    this.filtered = filtered;
    return { raw: p, filtered, movedM, accepted: true };
  }
}

export function distanceBetweenGps(a, b) {
  return haversineM(a, b);
}
