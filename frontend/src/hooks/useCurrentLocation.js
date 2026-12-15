import { useCallback, useEffect, useRef, useState } from "react";
import { getWifiSessionPosition, locate, updateGpsPosition } from "../services/api";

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

/**
 * Works out the user's current floor / room automatically:
 *  QR (?start=NODE_ID or scanner)  >  BLE beacons  >  GPS (outdoors).
 * Beacon / native apps can push a position:  window.dispatchEvent(new CustomEvent("campusnav:location", { detail: { beacons:[{id,rssi}] } }))
 * Nothing is stored; only the latest position is kept in memory.
 */
export function useCurrentLocation(qrStart) {
  const [state, setState] = useState({ status: "idle", loc: null, message: "" });
  const [tracking, setTracking] = useState(false);
  const watchId = useRef(null);
  const wifiPoll = useRef(null);
  const sessionId = useRef(null);
  const wifiSeenAt = useRef(0);
  const stableGps = useRef(null);
  if (!sessionId.current) {
    sessionId.current = sessionStorage.getItem("campusnav-session-id") || crypto.randomUUID();
    sessionStorage.setItem("campusnav-session-id", sessionId.current);
  }

  const apply = useCallback((r, fallbackMsg) => {
    if (r.resolved) setState({ status: "found", loc: r, message: "" });
    else setState({ status: "unknown", loc: null, message: REASON[r.reason] || fallbackMsg || "Couldn’t detect where you are." });
  }, []);

  const fromQr = useCallback(async (text) => {
    setState((s) => ({ ...s, status: "locating" }));
    try { apply(await locate({ qr: text })); } catch { apply({ resolved: false, reason: "noFix" }); }
  }, [apply]);

  const detect = useCallback(() => {
    if (!("geolocation" in navigator)) return setState({ status: "unknown", loc: null, message: REASON.unsupported });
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
        try {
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
          if (wifiSeenAt.current && Date.now() - wifiSeenAt.current < 15000) return;
          setState({
            status: "found",
            message: "",
            loc: {
              resolved: true,
              source: "gps",
              nodeId: null,
              floorId: null,
              title: "Live GPS position",
              subtitle: "Map alignment pending for route guidance",
              gps: liveGps,
            },
          });

          try {
            const gps = await updateGpsPosition({ ...reading, sessionId: sessionId.current });
            if (wifiSeenAt.current && Date.now() - wifiSeenAt.current < 15000) return;
            const aligned = gps.status === "aligned";
            setState((s) => s.loc?.source !== "gps" ? s : {
              ...s,
              loc: {
                ...s.loc,
                nodeId: gps.snappedPosition?.nodeId || null,
                title: aligned ? "GPS-aligned campus position" : "Live GPS position",
                subtitle: aligned ? "Campus map aligned" : "Map alignment pending for route guidance",
                gps: {
                  ...gps,
                  rawPosition,
                },
              },
            });
          } catch {
            // Browser GPS remains available even when map alignment is unavailable.
          }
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
  }, [apply]);

  const stop = useCallback(() => {
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    setTracking(false);
  }, []);

  const connectWifi = useCallback((id, token) => {
    if (wifiPoll.current) clearInterval(wifiPoll.current);
    if (!id || !token) throw new Error("Enter the temporary session ID and pairing token.");
    sessionStorage.setItem("campusnav-wifi-session", id);
    sessionStorage.setItem("campusnav-wifi-token", token);
    const poll = async () => {
      try {
        const result = await getWifiSessionPosition(id, token);
        const position = result.position;
        if (result.mode === "INDOOR_WIFI" && position?.status === "resolved" && position.nearestNodeId) {
          wifiSeenAt.current = Date.now();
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
              title: position.referencePointId || "Indoor Wi-Fi position",
              subtitle: `${position.buildingId} · ${position.floorId}`,
              confidence: position.confidence,
            },
          });
        }
      } catch {
        setState((s) => ({ ...s, message: "Wi-Fi companion session is unavailable or expired." }));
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

  return { ...state, detect, stop, tracking, fromQr, connectWifi, sessionId: sessionId.current };
}
