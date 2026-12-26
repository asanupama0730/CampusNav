import { useEffect, useMemo, useState } from "react";
import Icon from "../components/Icon";
import AppHeader from "../components/AppHeader";
import PlacePicker from "../components/PlacePicker";
import OutdoorMap from "../components/OutdoorMap";
import FloorMap from "../components/FloorMap";
import MapStatusBanner from "../components/MapStatusBanner";
import { listFaculty } from "../services/api";
import { COLLEGE } from "../data/college";
import { getDefaultFloorForBuilding } from "../utils/buildingMapSelection";

const QUICK = ["Canteen", "Admin Block", "Seminar Hall", "A203", "ECE Lab", "Mechanical"];
const SRC = { qr: "QR checkpoint", beacon: "legacy beacon", gps: "GPS", wifi: "Wi-Fi fingerprint" };

export default function Home({ demoMode, floors, places, outdoor, from, to, setFrom, setTo, loc, current, accessible, setAccessible, onScan, onQuick, onPickPerson, onDirections, onSwap, onFaculty, onMaps }) {
  const [leaders, setLeaders] = useState([]);
  const [pairId, setPairId] = useState(() => sessionStorage.getItem("campusnav-wifi-session") || "");
  const [pairToken, setPairToken] = useState(() => sessionStorage.getItem("campusnav-wifi-token") || "");
  const [wifiError, setWifiError] = useState("");
  const [wifiConsent, setWifiConsent] = useState(false);
  const [simulationMode, setSimulationMode] = useState("stopped");
  const [simulationBuildingId, setSimulationBuildingId] = useState("");
  const [simulationFloorId, setSimulationFloorId] = useState("");
  const [simulationNodeId, setSimulationNodeId] = useState("");
  const indoorFloors = useMemo(() => floors.filter((floor) => floor.buildingId && floor.buildingId !== "CAMPUS"), [floors]);
  const simulationBuildings = useMemo(() => [...new Map(indoorFloors.map((floor) => [
    floor.buildingId, { id: floor.buildingId, name: floor.buildingName || floor.buildingId },
  ])).values()], [indoorFloors]);
  const simulationFloors = useMemo(
    () => indoorFloors.filter((floor) => floor.buildingId === simulationBuildingId),
    [indoorFloors, simulationBuildingId],
  );
  const simulationFloor = simulationFloors.find((floor) => floor.id === simulationFloorId) || simulationFloors[0] || null;
  const simulationNode = simulationFloor?.nodes.find((node) => node.id === simulationNodeId) || simulationFloor?.nodes[0] || null;
  useEffect(() => { listFaculty().then((l) => setLeaders(l.filter((x) => x.kind === "person"))).catch(() => {}); }, []);
  useEffect(() => {
    if (!simulationBuildings.some((building) => building.id === simulationBuildingId)) {
      setSimulationBuildingId(simulationBuildings[0]?.id || "");
    }
  }, [simulationBuildings, simulationBuildingId]);
  useEffect(() => {
    if (!simulationFloors.some((floor) => floor.id === simulationFloorId)) {
      setSimulationFloorId(simulationFloors[0]?.id || "");
    }
  }, [simulationFloors, simulationFloorId]);
  useEffect(() => {
    if (!simulationFloor?.nodes.some((node) => node.id === simulationNodeId)) {
      setSimulationNodeId(simulationFloor?.nodes[0]?.id || "");
    }
  }, [simulationFloor, simulationNodeId]);
  const connectWifi = () => {
    if (!wifiConsent) { setWifiError("Consent is required before connecting the Wi-Fi scanner."); return; }
    try {
      if (!loc.tracking) loc.detect();
      loc.connectWifi(pairId.trim(), pairToken.trim());
      setWifiError("");
    }
    catch (e) { setWifiError(e.message); }
  };
  const trackingStatus = loc.wifiStatus === "active" ? "Indoor Wi-Fi Active"
    : loc.tracking && loc.loc?.source === "gps" && loc.loc.buildingId ? "Building Boundary Detected"
      : loc.tracking && loc.loc?.source === "gps" ? "Outdoor GPS Active"
      : loc.wifiStatus === "unavailable" ? "Indoor Position Unavailable"
        : loc.wifiStatus === "detecting" || loc.tracking ? "Detecting Building" : "Tracking Stopped";
  const trackingTone = trackingStatus === "Indoor Wi-Fi Active" || trackingStatus === "Building Boundary Detected" ? "indoor"
    : trackingStatus === "Indoor Position Unavailable" ? "unavailable" : "outdoor";
  const indoorFloor = loc.loc?.source === "wifi"
    ? floors.find((floor) => floor.id === loc.loc.floorId && floor.buildingId === loc.loc.buildingId)
    : loc.loc?.source === "gps" && loc.loc.buildingId
      ? floors.find((floor) => floor.id === loc.loc.floorId && floor.buildingId === loc.loc.buildingId) ||
        getDefaultFloorForBuilding(floors, loc.loc.buildingId)
      : null;
  const showIndoor = Boolean(indoorFloor);

  return (
    <>
      <AppHeader right={<button className="icon-btn icon-btn--glass" onClick={onFaculty} aria-label="Leadership and staff rooms"><Icon name="people" /></button>} />
      <main className="home">
        {demoMode && <MapStatusBanner />}
        <section className="hero">
          <h1>Find your way around campus.</h1>
          <p>Search rooms across campus, choose where you’re going, and follow the route floor by floor.</p>
        </section>

        <section className="dir" aria-label="Directions">
          <div className="dir__row">
            <div className="dir__fields">
              <PlacePicker kind="from" value={from} onChange={(p) => setFrom(p, true)} places={places} current={current} onScan={onScan} />
              <PlacePicker kind="to" value={to} onChange={setTo} places={places} />
            </div>
            <button className="dir__swap" onClick={onSwap} aria-label="Swap start and destination" disabled={!from || !to}><Icon name="swap" size={22} /></button>
          </div>

          <div className={`locstat locstat--${loc.status}`} aria-live="polite">
            {loc.status === "locating" && <><span className="spinner" /> Detecting where you are…</>}
            {loc.status === "found" && <><Icon name="myLocation" size={16} /> You’re at <b>{loc.loc.title}</b>, {loc.loc.subtitle} <i>via {SRC[loc.loc.source]}</i>
              {loc.loc.confidence != null && <i>· confidence {Math.round(loc.loc.confidence * 100)}%</i>}
              {loc.loc.gps?.rawPosition && <i>· GPS accuracy {Math.round(loc.loc.gps.rawPosition.accuracy)} m</i>}
            </>}
            {(loc.status === "unknown" || loc.status === "denied") && (<>
              <span>{loc.message}</span>
              <span className="locstat__actions">
                <button onClick={loc.detect}><Icon name="myLocation" size={15} /> Try again</button>
                <button onClick={onScan}><Icon name="qr" size={15} /> Scan QR</button>
              </span></>)}
          </div>
          {demoMode && loc.loc?.source === "gps" && loc.loc.gps?.rawPosition && (
            <p className="demo-gps-reading">
              Actual browser GPS reading (not map-aligned): {loc.loc.gps.rawPosition.lat.toFixed(6)}, {loc.loc.gps.rawPosition.lng.toFixed(6)}
              {" "}±{Math.round(loc.loc.gps.rawPosition.accuracy)} m. This reading stays in this browser and cannot start a mapped route.
            </p>
          )}

          <label className="chip-toggle">
            <input type="checkbox" checked={accessible} onChange={(e) => setAccessible(e.target.checked)} />
            <Icon name="access" size={18} /> Step-free route (lift only)
          </label>
          <button className="cta" onClick={onDirections}><Icon name="directions" size={22} /> Directions</button>
          <div className="tracking-controls" role="status" aria-live="polite">
            <strong className={`tracking-controls__status tracking-controls__status--${trackingTone}`}>
              {trackingStatus}
            </strong>
            <div>
              <button className="btn btn--ghost" onClick={loc.detect}>Start Tracking</button>
              <button className="btn btn--ghost" onClick={loc.stop} disabled={!loc.tracking && loc.wifiStatus === "idle"}>Stop Tracking</button>
            </div>
          </div>
        </section>

        {demoMode
          ? <section className="tracking-tools" aria-label="Indoor Wi-Fi positioning disabled">
              <h2 className="section-title">Indoor Wi-Fi positioning is unavailable</h2>
              <p>Indoor Wi-Fi location is unavailable until a scanner is connected and campus fingerprints are collected. Browser location uses GPS and device/network positioning where supported.</p>
            </section>
          : <section className="tracking-tools" aria-label="Indoor Wi-Fi pairing">
              <h2 className="section-title">Indoor Wi-Fi positioning</h2>
              <p>Pair the Android scanner with a temporary session. Positioning remains uncalibrated until real campus fingerprints are collected.</p>
              <label>Session ID<input value={pairId} onChange={(e) => setPairId(e.target.value)} autoComplete="off" /></label>
              <label>Temporary pairing token<input type="password" value={pairToken} onChange={(e) => setPairToken(e.target.value)} autoComplete="off" /></label>
              <label className="tracking-tools__consent">
                <input type="checkbox" checked={wifiConsent} onChange={(e) => setWifiConsent(e.target.checked)} />
                I consent to live Wi-Fi RSSI scans being sent for this session. No location history is stored.
              </label>
              <p className="note">Browsers cannot scan nearby Wi-Fi. Use the supported Android companion; connection to a Wi-Fi network is not used as location evidence.</p>
              <div className="tracking-tools__actions">
                <button className="btn btn--ghost" onClick={connectWifi} disabled={!wifiConsent}>Connect scanner updates</button>
                <button className="btn btn--ghost" onClick={() => { loc.stop(); setPairId(""); setPairToken(""); setWifiConsent(false); sessionStorage.removeItem("campusnav-wifi-session"); sessionStorage.removeItem("campusnav-wifi-token"); }}>Disconnect all tracking</button>
              </div>
              {wifiError && <p className="state state--error">{wifiError}</p>}
              {loc.wifiStatus === "unavailable" && <p className="state state--error">Indoor Position Unavailable. Check the scanner, boundary survey, and Wi-Fi calibration.</p>}
            </section>}

        <section className="tracking-tools tracking-tools--simulation" aria-label="Demo-only map switching simulation">
          <h2 className="section-title">Indoor tracking simulation (demo only)</h2>
          <p>This separate simulation uses the saved building layouts and navigation nodes. It does not scan Wi-Fi or GPS, create readings, or change real tracking.</p>
          <label>Simulated building
            <select value={simulationBuildingId} onChange={(event) => {
              setSimulationBuildingId(event.target.value);
              setSimulationFloorId("");
              setSimulationNodeId("");
            }}>
              {simulationBuildings.map((building) => <option key={building.id} value={building.id}>{building.name}</option>)}
            </select>
          </label>
          <label>Simulated floor
            <select value={simulationFloor?.id || ""} onChange={(event) => {
              setSimulationFloorId(event.target.value);
              setSimulationNodeId("");
            }} disabled={!simulationFloors.length}>
              {simulationFloors.map((floor) => <option key={floor.id} value={floor.id}>{floor.name}</option>)}
            </select>
          </label>
          <label>Simulated position
            <select value={simulationNode?.id || ""} onChange={(event) => setSimulationNodeId(event.target.value)} disabled={!simulationFloor?.nodes.length}>
              {(simulationFloor?.nodes || []).map((node) => <option key={node.id} value={node.id}>{node.name || node.id}</option>)}
            </select>
          </label>
          <div className="tracking-tools__actions">
            {simulationMode === "stopped" ? (
              <button className="btn btn--ghost" onClick={() => setSimulationMode("outdoor")} disabled={!simulationFloor || !simulationNode}>Start map-switch simulation</button>
            ) : (
              <>
                <button className="btn btn--ghost" onClick={() => setSimulationMode("indoor")} disabled={!simulationFloor || !simulationNode}>Simulate building entry</button>
                <button className="btn btn--ghost" onClick={() => setSimulationMode("outdoor")}>Simulate building exit</button>
                <button className="btn btn--ghost" onClick={() => setSimulationMode("stopped")}>Stop simulation</button>
              </>
            )}
          </div>
          {simulationMode !== "stopped" && (
            <>
              <p className="tracking-banner tracking-banner--simulation" role="status" aria-live="polite">
                SIMULATION ONLY — {simulationMode === "indoor"
                  ? `${simulationFloor?.buildingName || simulationBuildingId} · ${simulationFloor?.name} · ${simulationNode?.name || simulationNode?.id}`
                  : "Outdoor campus map"}
              </p>
              <div className="home-floor-map">
                {simulationMode === "indoor" && simulationFloor && simulationNode
                  ? <FloorMap key={simulationFloor.id} floor={simulationFloor} segment={null} startNode={null} youNode={null} destNode={null}
                      livePosition={{ x: simulationNode.x, y: simulationNode.y }} />
                  : <OutdoorMap map={outdoor} />}
              </div>
            </>
          )}
        </section>

        <section>
          <h2 className="section-title">{showIndoor ? `${indoorFloor.buildingName || indoorFloor.buildingId} · ${indoorFloor.name}` : "Campus overview"}</h2>
          {showIndoor && loc.loc.source === "gps" && <p className="tracking-banner" role="status">
            Building boundary detected · showing the ground floor until indoor positioning identifies your floor.
          </p>}
          {showIndoor && loc.loc.source === "wifi" && <p className={`tracking-banner${loc.wifiStatus === "active" ? " tracking-banner--active" : ""}`} role="status">
            {loc.wifiStatus === "active" ? "Indoor Wi-Fi Tracking Active" : loc.wifiStatus === "idle" ? "Indoor Wi-Fi Tracking Stopped" : "Indoor Position Unavailable"}
            {loc.wifiStatus === "active" && loc.loc.confidence != null && ` · confidence ${Math.round(loc.loc.confidence * 100)}%`}
          </p>}
          {showIndoor
            ? <div className="home-floor-map">
                <FloorMap key={indoorFloor.id} floor={indoorFloor} segment={null} startNode={null} youNode={null} destNode={null}
                  livePosition={loc.wifiStatus === "active" ? loc.loc.indoorPosition : null} />
              </div>
            : <OutdoorMap map={outdoor}
                currentNodeId={loc.loc?.gps?.snappedPosition?.nodeId || loc.loc?.nodeId}
                livePosition={loc.loc?.source === "gps" ? loc.loc.gps?.rawPosition : null} />}
        </section>

        <section className="maps-promo">
          <div>
            <h2>Explore campus maps</h2>
            <p>Browse the campus overview and available building floor plans.</p>
          </div>
          <button className="btn btn--ghost" onClick={onMaps}><Icon name="pin" size={18} /> View maps</button>
        </section>

        <section>
          <h2 className="section-title">Popular destinations</h2>
          <div className="chips">{QUICK.map((q) => <button key={q} className="chip" onClick={() => onQuick(q)}>{q}</button>)}</div>
        </section>

        <section>
          <h2 className="section-title">Find leadership</h2>
          <ul className="cards">
            {leaders.map((p) => (
              <li key={p.id}>
                <button className="card" onClick={() => onPickPerson(p)}>
                  <span className="avatar">{p.name.replace(/^Dr\.\s*/, "")[0]}</span>
                  <span><strong>{p.name}</strong><small>{p.role}</small><small>{p.roomName} · {p.floorId === "G" ? "Ground floor" : `Floor ${p.floorId.replace("F", "")}`}</small></span>
                  <em>Go</em>
                </button>
              </li>
            ))}
          </ul>
          <button className="link" onClick={onFaculty}>All staff rooms</button>
        </section>

        <footer className="college">
          <b>{COLLEGE.name}</b>
          <span>{COLLEGE.group}</span>
          <span>{COLLEGE.address}</span>
          <a href={`tel:${COLLEGE.phone.replace(/\s/g, "")}`}><Icon name="phone" size={14} /> {COLLEGE.phone}</a>
          <span className="college__tags">{COLLEGE.tags.map((t) => <i key={t}>{t}</i>)}</span>
          <a href={COLLEGE.site} target="_blank" rel="noreferrer">sode-edu.in/smvitm</a>
          <small>Leadership details come from sode-edu.in and may change. Added building routes and outdoor paths are provisional pending an on-site survey.</small>
        </footer>
      </main>
    </>
  );
}
