import { useEffect, useState } from "react";
import Icon from "../components/Icon";
import AppHeader from "../components/AppHeader";
import { listFaculty } from "../services/api";
import MapStatusBanner from "../components/MapStatusBanner";

export default function Faculty({ demoMode, onBack, onPick }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState(false);
  const [q, setQ] = useState("");
  const load = () => { setError(false); setList(null); listFaculty().then(setList).catch(() => setError(true)); };
  useEffect(load, []);

  const shown = (list ?? []).filter((f) => `${f.name} ${f.role} ${f.roomName}`.toLowerCase().includes(q.toLowerCase()));
  const groups = [["Leadership", shown.filter((f) => f.kind === "person")], ["Staff rooms", shown.filter((f) => f.kind === "staffroom")]];

  return (
    <>
      <AppHeader left={<button className="icon-btn icon-btn--soft" onClick={onBack} aria-label="Back"><Icon name="back" /></button>} />
      {demoMode && <MapStatusBanner />}
      <main className="page">
        <h1 className="page__title">Leadership & staff rooms</h1>
        <label className="search__field search__field--solo">
          <Icon name="search" />
          <input type="search" placeholder="Search by name, role or room" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>

        {!list && !error && <p className="state"><span className="spinner" /> Loading directory…</p>}
        {error && (<div className="state state--error"><p>The directory could not be loaded.</p>
          <button className="btn btn--ghost" onClick={load}>Try again</button></div>)}
        {list && shown.length === 0 && <p className="state">Nothing matches “{q}”.</p>}

        {groups.map(([title, items]) => items.length > 0 && (
          <section key={title}>
            <h2 className="section-title">{title}</h2>
            <ul className="cards">
              {items.map((f) => (
                <li key={f.id}>
                  <button className="card" onClick={() => onPick(f)}>
                    <span className="avatar">{f.kind === "person" ? f.name.replace(/^Dr\.\s*/, "")[0] : <Icon name="people" size={18} />}</span>
                    <span><strong>{f.name}</strong><small>{f.role}</small>
                      <small>{f.kind === "person" ? f.subtitle.split(" · ").pop() : f.roomName}</small></span>
                    <em>Go</em>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </>
  );
}
