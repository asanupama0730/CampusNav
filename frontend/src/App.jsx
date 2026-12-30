import Tools from "./pages/Tools";
import {vectorFloor} from "./utils/vectorPlans";
import { approach, targetFor, sitesFor } from './utils/geography';
import { useEffect, useState } from "react";
import Home from "./pages/Home";
import Faculty from "./pages/Faculty";
import Navigate from "./pages/Navigate";
import CampusMaps from "./pages/CampusMaps";
import QrScanner from "./components/QrScanner";
import { DEMO_MODE, getBuildings, getFloors, getOutdoorMap, listPlaces, search } from "./services/api";
import { useCurrentLocation } from "./hooks/useCurrentLocation";

/**
 * home | faculty | navigate | maps. "From" follows the detected location (QR, beacon, GPS)
 * until the user picks a start point by hand.  QR codes encode  https://<site>/?start=NODE_ID
 */
export default function App() {
  const qrStart = new URLSearchParams(window.location.search).get("start");
  const [view, setView] = useState("home");
  const [floors, setFloors] = useState(null);
  const [buildings, setBuildings] = useState([]);
  const [places, setPlaces] = useState([]);
  const [outdoor, setOutdoor] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [from, setFromRaw] = useState(null);
  const [manual, setManual] = useState(false);
  const [to, setTo] = useState(null);
  const [accessible, setAccessible] = useState(false);
  const [scan, setScan] = useState(false);
  const [toast, setToast] = useState("");
  const loc = useCurrentLocation(qrStart, buildings, floors ?? []);

  const say = (m) => { setToast(m); setTimeout(() => setToast(""), 3200); };
  const load = () => { setLoadError(false); Promise.all([getFloors(), listPlaces(), getOutdoorMap(), getBuildings()]).then(([f, p, o, b]) => { setFloors(f.map(vectorFloor)); setPlaces(p); setOutdoor(o); setBuildings(b); }).catch(() => setLoadError(true)); };
  useEffect(load, []);

  const current = loc.loc && {
    type: "current", current: ["gps", "wifi"].includes(loc.loc.source), roomId: null, nodeId: loc.loc.nodeId, floorId: loc.loc.floorId,
    buildingId: loc.loc.buildingId, title: loc.loc.source==="qr"?loc.loc.title:"Your location", subtitle: `${loc.loc.title} · ${loc.loc.subtitle}`, source: loc.loc.source,
    gps: loc.loc.gps,
    indoorPosition: loc.loc.indoorPosition,
    confidence: loc.loc.confidence,
  };
  useEffect(() => { if (view!=="navigate" && !manual) setFromRaw(current || null); }, [loc.loc, manual, view]); // eslint-disable-line

  const setFrom = (p, byHand) => { setFromRaw(p); if (byHand) setManual(true); };
  const useCurrent = () => { setManual(false); if (current?.source==="qr") {loc.useGps(); if(!loc.tracking) loc.detect();} else if(current) setFromRaw(current); else loc.detect(); };
  const swap = () => { if (!from || !to) return; setFromRaw(to); setManual(true); setTo(from); };

  const go = (dest = to) => {
    if (!dest) return say("Choose a destination.");
    if (!from?.nodeId || (from.source==="gps" && !from.floorId)) {
      const target=targetFor(dest,floors);
      const leg=!accessible && approach(loc.fix,target,sitesFor(buildings).map(s=>s.polygon).filter(Boolean));
      if(!leg) {
        setTo(dest);
        return say("No reliable mapped GPS route. Choose a known starting point or scan a checkpoint.");
      }
      setFromRaw({source:"gps",current:true,nodeId:target.id,title:"GPS approach",subtitle:"Estimated road approach",floorId:null});
    } else if (from.nodeId === dest.nodeId) return say("You’re already there. Choose a different destination.");
    setTo(dest); setView("navigate");
  };
  const quick = async (q) => { const [hit] = await search(q); hit ? go(hit) : say("Room not found."); };
  const onScanned = async (text) => { setScan(false); setManual(false); await loc.fromQr(text); };

  if (loadError) return (
    <div className="fullstate"><h1>Map data didn’t load</h1><p>{DEMO_MODE ? "Campus map data could not be loaded. Try again." : "Check your connection (or that the backend is running) and try again."}</p>
      <button className="btn" onClick={load}>Reload maps</button></div>
  );
  if (!floors && view !== "maps") return <div className="fullstate"><span className="spinner" /><p>Loading floor maps…</p></div>;

  return (
    <>
      {view === "maps" && <CampusMaps floors={floors ?? []} outdoor={outdoor}
        livePosition={loc.fix} buildings={buildings}
        liveLocation={loc.loc} wifiStatus={loc.wifiStatus}
        onBack={() => setView("home")} />}
      {view==="tools" && <Tools loc={loc} floors={floors} outdoor={outdoor} demoMode={DEMO_MODE} onBack={()=>setView("home")}/>}
      {view === "home" && (
        <Home onTools={()=>setView("tools")} buildings={buildings} demoMode={DEMO_MODE} floors={floors ?? []} places={places} outdoor={outdoor} from={from} to={to} setFrom={setFrom} setTo={setTo} loc={loc}
          current={{ text: loc.status === "found" ? `${loc.loc.title} · ${loc.loc.subtitle}` : loc.status === "locating" ? "Detecting…" : loc.message || "Tap to detect", onUse: useCurrent }}
          accessible={accessible} setAccessible={setAccessible} onScan={() => setScan(true)}
          onQuick={quick} onPickPerson={go} onDirections={() => go()} onSwap={swap} onFaculty={() => setView("faculty")}
          onMaps={() => setView("maps")} />
      )}
      {view === "faculty" && <Faculty demoMode={DEMO_MODE} onBack={() => setView("home")} onPick={(p) => { setView("home"); go(p); }} />}
      {view === "navigate" && from && to && (
        <Navigate loc={loc} buildings={buildings} onScan={()=>setScan(true)} demoMode={DEMO_MODE} floors={floors} outdoor={outdoor} from={from} to={to} accessible={accessible} onAccessible={setAccessible} onBack={() => setView("home")} />
      )}
      {scan && <QrScanner onResult={onScanned} onClose={() => setScan(false)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
