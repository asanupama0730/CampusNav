import { findBuildingAtPosition } from "../utils/buildingMapSelection";
import { useCallback, useEffect, useRef, useState } from "react";
import { getWifiSessionPosition, locate, updateGpsPosition } from "../services/api";
import { isInsideBuildingBoundary } from "../utils/buildingGeofence";
import { doors, outsideCount, fresh, describe, gpsError, metres, sitesFor } from "../utils/geography";
import { transition } from "../utils/transitions";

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



export function useCurrentLocation(qrStart, buildings = [], floors = []) {
  const [state, setState] = useState({ status: "idle", loc: null, message: "" });
  const [hiddenWarning,dismissWarning]=useState("");
  const [far,setFar]=useState(0);
  const [fix,setFix] = useState(null);
  const [gpsMessage,setGpsMessage] = useState("");
  const generation=useRef(0);
  const detection=useRef({mode:"LOCATION_UNKNOWN",building:null,count:0});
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

  const fromQr = useCallback(async (text) => {
    setState((s) => ({ ...s, status: "locating" }));
    try { apply(await locate({ qr: text })); } catch { apply({ resolved: false, reason: "noFix" }); }
  }, [apply]);

  const publishGps = useCallback(async (reading, buildingId) => {
    const previous=stableGps.current;
    const smooth=previous && fresh(previous) && metres(previous,reading)<40;
    const filteredPosition=smooth ? {...reading,lat:(previous.lat+reading.lat)/2,lng:(previous.lng+reading.lng)/2} : reading;
    stableGps.current=filteredPosition;
    const entrance=doors[buildingId]?.[1];
    const floor=entrance && floorsRef.current.find(f=>f.nodes.some(n=>n.id===entrance));
    const gps={rawPosition:reading,filteredPosition,snappedPosition:null};
    setState(s=>s.loc?.source==="qr" ? s : {status:"found",message:"",loc:{
      source:"gps",resolved:true,buildingId,floorId:floor?.id || null,nodeId:entrance||null,
      title:buildingId?floor?.buildingName:"Device location",subtitle:buildingId?"Entrance checkpoint":describe(reading),gps
    }});
    try {
      const result=await updateGpsPosition({...reading,sessionId:sessionId.current});
      if(latestGps.current!==reading) return;
      // A backend nearest point is advisory. Only a verified path match can start guidance.
      setState(s=>s.loc?.gps===gps ? {...s,loc:{...s.loc,gps:{...result,...gps,serverMatch:result.snappedPosition}}}:s);
    } catch { /* Local geographic tracking remains available offline. */ }
  }, []);

  const useGps = useCallback(()=>{
    setState({status:"locating",loc:null,message:""});
    if(fresh(latestGps.current)) publishGps(latestGps.current,null);
  },[publishGps]);

  const detect = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setState({ status: "unknown", loc: null, message: REASON.unsupported });
      return;
    }
    setState((s) => ({ ...s, status: "locating" }));
    if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    dismissWarning("");
    setGpsMessage("");
    setTracking(true);
    const token=++generation.current;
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
        if(token!==generation.current || latestGps.current?.timestamp>=reading.timestamp) return;
        if(!fresh(reading)){
          if(!fresh(latestGps.current)) setGpsMessage("Invalid or stale fix. Waiting for GPS.");
          return;
        }
        latestGps.current = reading;
        setFar(count=>outsideCount(count,reading));
        setFix(reading);
        setGpsMessage("");
        const sites=sitesFor(buildingsRef.current);
        const nearby=sites.find(s=>s.entrance && metres(reading,s.entrance)<22);
        detection.current=transition(detection.current,reading,sites,nearby?.id);
        const buildingId=detection.current.building;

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
      (err) => {
        if(token!==generation.current) return;
        const message=gpsError(err.code);
        setGpsMessage(message);
        setFix(null);setFar(0);
        latestGps.current=null;
        if(err.code===1) setTracking(false);
        setState(s=>["wifi","qr"].includes(s.loc?.source)?s:{status:err.code===1?"denied":"unknown",loc:null,message});
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [apply, publishGps]);

  const stop = useCallback(() => {
    generation.current++;
    latestGps.current=stableGps.current=null;
    setFix(null);setFar(0);
    setGpsMessage("Tracking stopped");
    setState(s=>s.loc?.source==="qr"?s:{status:"idle",loc:null,message:"Tracking stopped"});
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

        const age = Date.now() - updateTime;
        if (age > 45000 || age < -5000) {
          updateIndoorStatus("unavailable", "Indoor Wi-Fi readings are unavailable or stale.");
          return;
        }
        if (lastWifiUpdate.current === updateTime) return;
        lastWifiUpdate.current = updateTime;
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
    generation.current++;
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

  useEffect(()=>{
    if(!fix) return;
    const timer=setTimeout(()=>{
      setFix(null);setFar(0);
      setGpsMessage("Location stale. Waiting for a fresh fix.");
      setState(s=>s.loc?.source==="gps"?{status:"unknown",loc:null,message:"Waiting for a fresh fix."}:s);
    },Math.max(0,fix.timestamp+15001-Date.now()));
    return ()=>clearTimeout(timer);
  },[fix]);
  return { ...state, hiddenWarning,dismissWarning, outside:far>=2, fix, gpsMessage, useGps, detect, stop, tracking, wifiStatus, fromQr, connectWifi, sessionId: sessionId.current };
}
