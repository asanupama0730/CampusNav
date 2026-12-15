import { useEffect, useState } from "react";
import Icon from "../components/Icon";
import AppHeader from "../components/AppHeader";
import PlacePicker from "../components/PlacePicker";
import OutdoorMap from "../components/OutdoorMap";
import MapStatusBanner from "../components/MapStatusBanner";
import { listFaculty } from "../services/api";
import { COLLEGE } from "../data/college";

const QUICK = ["Canteen", "Admin Block", "Seminar Hall", "A203", "ECE Lab", "Mechanical"];
const SRC = { qr: "QR checkpoint", beacon: "legacy beacon", gps: "GPS", wifi: "Wi-Fi fingerprint" };

export default function Home({ demoMode, places, outdoor, from, to, setFrom, setTo, loc, current, accessible, setAccessible, onScan, onQuick, onPickPerson, onDirections, onSwap, onFaculty, onMaps }) {
  const [leaders, setLeaders] = useState([]);
  const [pairId, setPairId] = useState(() => sessionStorage.getItem("campusnav-wifi-session") || "");
  const [pairToken, setPairToken] = useState(() => sessionStorage.getItem("campusnav-wifi-token") || "");
  const [wifiError, setWifiError] = useState("");
  useEffect(() => { listFaculty().then((l) => setLeaders(l.filter((x) => x.kind === "person"))).catch(() => {}); }, []);
  const connectWifi = () => {
    try { loc.connectWifi(pairId.trim(), pairToken.trim()); setWifiError(""); }
    catch (e) { setWifiError(e.message); }
  };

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
          {loc.tracking && <button className="link" onClick={loc.stop}>Stop live GPS tracking</button>}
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
              <div className="tracking-tools__actions">
                <button className="btn btn--ghost" onClick={connectWifi}>Connect scanner updates</button>
                <button className="btn btn--ghost" onClick={() => { loc.stop(); setPairId(""); setPairToken(""); sessionStorage.removeItem("campusnav-wifi-session"); sessionStorage.removeItem("campusnav-wifi-token"); }}>Disconnect</button>
              </div>
              {wifiError && <p className="state state--error">{wifiError}</p>}
            </section>}

        <section>
          <h2 className="section-title">Campus overview</h2>
          <OutdoorMap map={outdoor}
            currentNodeId={loc.loc?.gps?.snappedPosition?.nodeId || loc.loc?.nodeId}
            livePosition={loc.loc?.source === "gps" ? loc.loc.gps?.rawPosition : null} />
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
