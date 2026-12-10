import { useEffect, useState } from "react";
import Icon from "../components/Icon";
import AppHeader from "../components/AppHeader";
import PlacePicker from "../components/PlacePicker";
import { listFaculty } from "../services/api";
import { COLLEGE } from "../data/college";

const QUICK = ["A203", "A103", "Principal", "HOD CSE", "Seminar Hall", "Washroom"];
const SRC = { qr: "QR code", beacon: "Bluetooth beacon", gps: "GPS" };

export default function Home({ places, from, to, setFrom, setTo, loc, current, accessible, setAccessible, onScan, onQuick, onPickPerson, onDirections, onSwap, onFaculty }) {
  const [leaders, setLeaders] = useState([]);
  useEffect(() => { listFaculty().then((l) => setLeaders(l.filter((x) => x.kind === "person"))).catch(() => {}); }, []);

  return (
    <>
      <AppHeader right={<button className="icon-btn icon-btn--glass" onClick={onFaculty} aria-label="Leadership and staff rooms"><Icon name="people" /></button>} />
      <main className="home">
        <section className="hero">
          <h1>Find any room in the Admin Block.</h1>
          <p>We find where you are, you pick where you’re going. CampusNav shows the way, floor by floor.</p>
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
            {loc.status === "found" && <><Icon name="myLocation" size={16} /> You’re at <b>{loc.loc.title}</b>, {loc.loc.subtitle} <i>via {SRC[loc.loc.source]}</i></>}
            {(loc.status === "unknown" || loc.status === "denied") && (<>
              <span>{loc.message}</span>
              <span className="locstat__actions">
                <button onClick={loc.detect}><Icon name="myLocation" size={15} /> Try again</button>
                <button onClick={onScan}><Icon name="qr" size={15} /> Scan QR</button>
              </span></>)}
          </div>

          <label className="chip-toggle">
            <input type="checkbox" checked={accessible} onChange={(e) => setAccessible(e.target.checked)} />
            <Icon name="access" size={18} /> Step-free route (lift only)
          </label>
          <button className="cta" onClick={onDirections}><Icon name="directions" size={22} /> Directions</button>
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
          <small>Leadership details come from sode-edu.in and may change. Maps are digitised from the Admin Block drawings; distances are estimates until surveyed.</small>
        </footer>
      </main>
    </>
  );
}
