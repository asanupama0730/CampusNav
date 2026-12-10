import { useCallback, useEffect, useState } from "react";
import { locate } from "../services/api";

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

/**
 * Works out the user's current floor / room automatically:
 *  QR (?start=NODE_ID or scanner)  >  BLE beacons  >  GPS (outdoors).
 * Beacon / native apps can push a position:  window.dispatchEvent(new CustomEvent("campusnav:location", { detail: { beacons:[{id,rssi}] } }))
 * Nothing is stored; only the latest position is kept in memory.
 */
export function useCurrentLocation(qrStart) {
  const [state, setState] = useState({ status: "idle", loc: null, message: "" });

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
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        try { apply(await locate({ gps: { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy } })); }
        catch { apply({ resolved: false, reason: "noFix" }); }
      },
      (err) => setState({ status: err.code === 1 ? "denied" : "unknown", loc: null, message: err.code === 1 ? REASON.denied : REASON.noFix }),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
    );
  }, [apply]);

  useEffect(() => { qrStart ? fromQr(qrStart) : detect(); }, []); // eslint-disable-line

  useEffect(() => {
    const onPush = (e) => {
      const d = e.detail || {};
      if (d.beacons) locate({ beacons: d.beacons }).then(apply).catch(() => {});
      else if (d.nodeId) fromQr(d.nodeId);
    };
    window.addEventListener("campusnav:location", onPush);
    return () => window.removeEventListener("campusnav:location", onPush);
  }, [apply, fromQr]);

  return { ...state, detect, fromQr };
}
