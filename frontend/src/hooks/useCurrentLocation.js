import { useCallback, useEffect, useRef, useState } from "react";
import { getWifiSessionPosition, locate, updateGpsPosition } from "../services/api";
import { isInsideBuildingBoundary } from "../utils/buildingGeofence";
import { findBuildingAtPosition, getDefaultFloorForBuilding } from "../utils/buildingMapSelection";

const REASON = {
  "gps-not-configured": "Your phone can’t place you indoors. Scan a QR code or choose where you are.",
  "low-accuracy": "GPS is weak here. Scan a QR code or choose where you are.",
  "outside-campus": "You seem to be outside the building. Choose your starting point.",
  "unknown-qr": "That QR code isn’t a CampusNav code.",
  "no-known-beacon": "No CampusNav beacon nearby. Scan a QR code or choose where you are.",
  denied: "Location permission is off. Scan a QR code or choose where you are.",
  noFix: "Couldn’t get a location fix. Scan a QR code or choose where you are.",
  unsupported: "This device can’t share its location. Scan a QR code or choose where you are.",
};

const distanceMeters = (a, b) => {
  const radians = (value) => value * Math.PI / 180;
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};

export function useCurrentLocation(qrStart, buildings = [], floors = []) {
  const [state, setState] = useState({ status: "idle", loc: null, message: "" });
  const [tracking, setTracking] = useState(false);
  const [wifiStatus, setWifiStatus] = useState("idle");
  const watchId = useRef(null);
  const wifiPoll = useRef(null);
  const sessionId = useRef(null);
  const stableGps = useRef(null);
  const latestGps = useRef(null);
  const buildingsRef = useRef(buildings);
  const floorsRef = useRef([]);
  const candidate = useRef({ buildingId: null, floorId: null, count: 0 });
  const activeIndoorBuilding = useRef(null);
  const outsideSince = useRef(0);
  const gpsBuildingId = useRef(null);
  const gpsBuildingCandidate = useRef({ buildingId: null, count: 0 });
  const gpsBuildingOutsideSince = useRef(0);
  const lastWifiUpdate = useRef(null);
  const pollBusy = useRef(false);
  if (!sessionId.current) {
    sessionId.current = sessionStorage.getItem("campusnav-session-id") || crypto.randomUUID();
    sessionStorage.setItem("campusnav-session-id", sessionId.current);
  }

  useEffect(() => { buildingsRef.current = buildings; }, [buildings]);
  useEffect(() => { floorsRef.current = floors; }, [floors]);

  const apply = useCallback((r, fallbackMsg) => {
    if (r.resolved) setState({ status: "found", loc: r, message: "" });
    else setState({ status: "unknown", loc: null, message: REASON[r.reason] || fallbackMsg || "Couldn’t detect where you are." });
  }, []);

  const updateGpsBuilding = useCallback((reading) => {
    if (reading.accuracy > 40) return gpsBuildingId.current;

    const building = findBuildingAtPosition(reading, buildingsRef.current);
    let nextBuildingId = gpsBuildingId.current;
    if (building) {
      gpsBuildingOutsideSince.current = 0;
      if (gpsBuildingCandidate.current.buildingId === building.id) {
        gpsBuildingCandidate.current.count++;
      } else {
        gpsBuildingCandidate.current = { buildingId: building.id, count: 1 };
      }
      if (gpsBuildingCandidate.current.count >= 2) nextBuildingId = building.id;
    } else if (nextBuildingId) {
      gpsBuildingCandidate.current = { buildingId: null, count: 0 };
      if (!gpsBuildingOutsideSince.current) gpsBuildingOutsideSince.current = Date.now();
      if (Date.now() - gpsBuildingOutsideSince.current >= 2500) nextBuildingId = null;
    } else {
      gpsBuildingCandidate.current = { buildingId: null, count: 0 };
    }

    if (nextBuildingId !== gpsBuildingId.current) {
      gpsBuildingId.current = nextBuildingId;
      const nextBuilding = buildingsRef.current.find((item) => item.id === nextBuildingId);
      const floor = getDefaultFloorForBuilding(floorsRef.current, nextBuildingId);
      const details = nextBuildingId ? {
        buildingId: nextBuildingId,
        buildingName: nextBuilding?.name || nextBuildingId,
        floorId: floor?.id || null,
        floorName: floor?.name || null,
        title: `Inside ${nextBuilding?.name || nextBuildingId}`,
        subtitle: floor ? `${nextBuilding?.name || nextBuildingId} · ${floor.name} (GPS boundary)` : "GPS building boundary detected",
      } : {
        buildingId: null,
        buildingName: null,
        floorId: null,
        floorName: null,
        title: "Live GPS position",
        subtitle: "Map alignment pending for route guidance",
      };
      setState((current) => current.loc?.source === "gps"
        ? { ...current, loc: { ...current.loc, ...details } }
        : current);
    }
    return nextBuildingId;
  }, []);

  const fromQr = useCallback(async (text) => {
    setState((s) => ({ ...s, status: "locating" }));
    try { apply(await locate({ qr: text })); } catch { apply({ resolved: false, reason: "noFix" }); }
  }, [apply]);

  const publishGps = useCallback(async (reading, buildingId) => {
    const previous = stableGps.current;
    const movedM = previous ? distanceMeters(previous, reading) : Infinity;
    const movementThresholdM = Math.max(3, reading.accuracy * 0.25);
    if (previous && movedM < movementThresholdM) return;
    stableGps.current = {
      lat: previous ? previous.lat + 0.25 * (reading.lat - previous.lat) : reading.lat,
      lng: previous ? previous.lng + 0.25 * (reading.lng - previous.lng) : reading.lng,
    };
    const rawPosition = { ...reading, lat: stableGps.current.lat, lng: stableGps.current.lng };
    const liveGps = {
      mode: "OUTDOOR_GPS",
      status: "raw-only",
      rawPosition,
      filteredPosition: null,
      snappedPosition: null,
      alignment: "pending-survey",
    };
    const building = buildingId ? buildingsRef.current.find((item) => item.id === buildingId) : null;
    const floor = buildingId ? getDefaultFloorForBuilding(floorsRef.current, buildingId) : null;
    const buildingName = building?.name || buildingId;
    setState({
      status: "found",
      message: "",
      loc: {
        resolved: true,
        source: "gps",
        nodeId: null,
        buildingId: buildingId || null,
        buildingName: buildingName || null,
        floorId: floor?.id || null,
        floorName: floor?.name || null,
        title: buildingId ? `Inside ${buildingName}` : "Live GPS position",
        subtitle: buildingId
          ? `${buildingName} · ${floor?.name || "Ground floor"} (GPS boundary)`
          : "Map alignment pending for route guidance",
        gps: liveGps,
      },
    });

    try {
      const gps = await updateGpsPosition({ ...reading, sessionId: sessionId.current });
      const aligned = gps.status === "aligned";
      setState((s) => s.loc?.source !== "gps" ? s : {
        ...s,
        loc: {
          ...s.loc,
          nodeId: gps.snappedPosition?.nodeId || null,
          title: s.loc.buildingId ? s.loc.title : aligned ? "GPS-aligned campus position" : "Live GPS position",
          subtitle: s.loc.buildingId ? s.loc.subtitle : aligned ? "Campus map aligned" : "Map alignment pending for route guidance",
          gps: { ...gps, rawPosition },
        },
      });
    } catch {
      // Browser GPS remains available if map alignment is unavailable.
    }
  }, []);

  const detect = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setState({ status: "unknown", loc: null, message: REASON.unsupported });
      return;
    }
    setState((s) => ({ ...s, status: "locating" }));
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    setTracking(true);
    watchId.current = navigator.geolocation.watchPosition(
      async (p) => {
        const reading = {
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          accuracy: p.coords.accuracy,
          heading: p.coords.heading,
          speed: p.coords.speed,
          timestamp: p.timestamp,
        };
        latestGps.current = reading;

        const buildingId = updateGpsBuilding(reading);

        if (activeIndoorBuilding.current) {
          const building = buildingsRef.current.find((item) => item.id === activeIndoorBuilding.current);
          const accuracyUsable = reading.accuracy <= 40;
          const inside = accuracyUsable && findBuildingAtPosition(reading, [building].filter(Boolean)) != null;
          if (inside) {
            outsideSince.current = 0;
            return;
          }
          if (!accuracyUsable) {
            outsideSince.current = 0;
            return;
          }
          if (!outsideSince.current) {
            outsideSince.current = Date.now();
            return;
          }
          if (Date.now() - outsideSince.current < 2500) return;
          activeIndoorBuilding.current = null;
          outsideSince.current = 0;
          candidate.current = { buildingId: null, floorId: null, count: 0 };
          setWifiStatus("detecting");
        }

        try {
          await publishGps(reading, buildingId);
        } catch {
          apply({ resolved: false, reason: "noFix" });
        }
      },
      (err) => setState((s) => s.loc?.source === "qr" ? s : {
        status: err.code === 1 ? "denied" : "unknown",
        loc: null,
        message: err.code === 1 ? REASON.denied : REASON.noFix,
      }),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [apply, publishGps, updateGpsBuilding]);

  const stop = useCallback(() => {
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    if (wifiPoll.current) clearInterval(wifiPoll.current);
    wifiPoll.current = null;
    activeIndoorBuilding.current = null;
    candidate.current = { buildingId: null, floorId: null, count: 0 };
    setTracking(false);
    setWifiStatus("idle");
  }, []);

  const connectWifi = useCallback((id, token) => {
    if (!id || !token) throw new Error("Enter the temporary session ID and pairing token.");
    if (wifiPoll.current) clearInterval(wifiPoll.current);
    sessionStorage.setItem("campusnav-wifi-session", id);
    sessionStorage.setItem("campusnav-wifi-token", token);
    lastWifiUpdate.current = null;
    candidate.current = { buildingId: null, floorId: null, count: 0 };
    setWifiStatus("detecting");
    const updateIndoorStatus = (status, message) => {
      setWifiStatus(status);
      setState((current) => {
        if (current.loc?.source !== "wifi") return current;
        return {
          status: "unknown",
          message,
          loc: {
            ...current.loc,
            nodeId: null,
            title: "Indoor Position Unavailable",
            subtitle: message,
            indoorPosition: null,
            uncertaintyRadius: null,
            confidence: null,
          },
        };
      });
    };
    const poll = async () => {
      if (pollBusy.current) return;
      pollBusy.current = true;
      try {
        const result = await getWifiSessionPosition(id, token);
        const position = typeof result.position === "string" ? JSON.parse(result.position) : result.position;
        const updateTime = Date.parse(position?.timestamp || result.updatedAt || "");
        if (!Number.isFinite(updateTime)) {
          updateIndoorStatus("unavailable", "Indoor Wi-Fi readings are unavailable or stale.");
          return;
        }
        if (lastWifiUpdate.current === updateTime) return;
        lastWifiUpdate.current = updateTime;
        const age = Date.now() - updateTime;
        if (age > 45000 || age < -5000) {
          updateIndoorStatus("unavailable", "Indoor Wi-Fi readings are unavailable or stale.");
          return;
        }
        if (position?.status !== "resolved" || !position.indoorPosition ||
            !position.buildingId || !position.floorId || !position.nearestNodeId) {
          candidate.current = { buildingId: null, floorId: null, count: 0 };
          updateIndoorStatus("unavailable", "Indoor Wi-Fi position is weak, uncalibrated, or unavailable.");
          return;
        }

        const building = buildingsRef.current.find((item) => item.id === position.buildingId);
        const gps = latestGps.current;
        const gpsFresh = gps && Date.now() - gps.timestamp <= 30000 && gps.accuracy <= 40;
        if (!building?.geographicBoundary || !gpsFresh || !isInsideBuildingBoundary(gps, building.geographicBoundary)) {
          candidate.current = { buildingId: null, floorId: null, count: 0 };
          updateIndoorStatus(
            building?.geographicBoundary ? "detecting" : "unavailable",
            building?.geographicBoundary ? "Confirming building entry using GPS and Wi-Fi." : "A surveyed building boundary is required for indoor tracking.",
          );
          return;
        }

        if (candidate.current.buildingId === position.buildingId && candidate.current.floorId === position.floorId) {
          candidate.current.count++;
        } else {
          candidate.current = { buildingId: position.buildingId, floorId: position.floorId, count: 1 };
        }
        if (candidate.current.count < 2) {
          updateIndoorStatus("detecting", "Confirming indoor Wi-Fi position.");
          return;
        }

        activeIndoorBuilding.current = position.buildingId;
        outsideSince.current = 0;
        setWifiStatus("active");
        setState({
          status: "found",
          message: "",
          loc: {
            resolved: true,
            source: "wifi",
            mode: "INDOOR_WIFI",
            nodeId: position.nearestNodeId,
            floorId: position.floorId,
            buildingId: position.buildingId,
            buildingName: building.name,
            floorName: position.floorName || position.floorId,
            title: "Indoor Wi-Fi position",
            subtitle: `${building.name} · ${position.floorName || position.floorId}`,
            indoorPosition: {
              ...position.indoorPosition,
              uncertaintyRadius: position.uncertaintyRadius,
            },
            uncertaintyRadius: position.uncertaintyRadius,
            confidence: position.confidence,
            timestamp: position.timestamp,
          },
        });
      } catch {
        updateIndoorStatus("unavailable", "Indoor Wi-Fi readings are unavailable or stale.");
      } finally {
        pollBusy.current = false;
      }
    };
    poll();
    wifiPoll.current = setInterval(poll, 3000);
    return () => {
      if (wifiPoll.current) clearInterval(wifiPoll.current);
      wifiPoll.current = null;
    };
  }, []);

  useEffect(() => {
    if (qrStart) {
      fromQr(qrStart);
      detect();
    } else detect();
  }, []); // eslint-disable-line
  useEffect(() => () => {
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    if (wifiPoll.current) clearInterval(wifiPoll.current);
  }, []);

  useEffect(() => {
    const onPush = (e) => {
      const d = e.detail || {};
      if (d.beacons) locate({ beacons: d.beacons }).then(apply).catch(() => {});
      else if (d.nodeId) fromQr(d.nodeId);
    };
    window.addEventListener("campusnav:location", onPush);
    return () => window.removeEventListener("campusnav:location", onPush);
  }, [apply, fromQr]);

  return { ...state, detect, stop, tracking, wifiStatus, fromQr, connectWifi, sessionId: sessionId.current };
}
