import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";

const ICON = { stairs: "stairs", lift: "lift", person: "people", entrance: "pin", washroom: "restroom" };
const iconFor = (i) => ICON[i.kind] ?? "pin";

/**
 * Google-Maps-style field: pick from the drop-down (grouped by floor) OR type to filter.
 * kind="from" also offers "Your location" and "Scan QR".
 */
export default function PlacePicker({ kind, value, onChange, places, current, onScan }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef(null);

  useEffect(() => {
    const h = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", h);
    return () => document.removeEventListener("pointerdown", h);
  }, []);

  const groups = useMemo(() => {
    const t = q.toLowerCase().split(/\s+/).filter(Boolean);
    return places.map((g) => ({ ...g, items: g.items.filter((i) => t.every((w) => `${i.title} ${i.subtitle} ${g.floorName} ${i.alias}`.toLowerCase().includes(w))) }))
      .filter((g) => g.items.length)
      .map(g=>({...g,items:g.items.sort((a,b)=>Number(b.title.toLowerCase()===q.trim().toLowerCase())-Number(a.title.toLowerCase()===q.trim().toLowerCase()))}))
      .sort((a,b) => Number(b.items.some(i=>i.title.toLowerCase()===q.trim().toLowerCase())) -
                     Number(a.items.some(i=>i.title.toLowerCase()===q.trim().toLowerCase())));
  }, [places, q]);

  const choose = (p) => { onChange(p); setOpen(false); setQ(""); };
  const isFrom = kind === "from";

  return (
    <div className="pp" ref={box}>
      <div className={`pp__field${open ? " is-open" : ""}`}>
        <span className={`pp__ic pp__ic--${kind}${value?.current ? " is-live" : ""}`}>
          <Icon name={isFrom ? (value?.current ? "myLocation" : "originDot") : "pin"} size={22} />
        </span>
        {open ? (
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)}
            placeholder={isFrom ? "Type or choose where you are" : "Type or choose destination"}
            onKeyDown={(e) => { if (e.key === "Enter" && groups[0]) choose(groups[0].items[0]); if (e.key === "Escape") setOpen(false); }}
            aria-label={isFrom ? "Starting point" : "Destination"} />
        ) : (
          <button className="pp__show" onClick={() => setOpen(true)} aria-label={isFrom ? "Choose starting point" : "Choose destination"}>
            {value ? <><b>{value.title}</b><small>{value.subtitle}</small></>
              : <span className="pp__ph">{isFrom ? "Choose starting point" : "Choose destination"}</span>}
          </button>
        )}
        <button className="pp__caret" onClick={() => setOpen(!open)} aria-label="Show list"><span className={open ? "flip" : ""}><Icon name="chevron" size={20} /></span></button>
      </div>

      {open && (
        <div className="pp__panel" role="listbox">
          {isFrom && !q && (<>
            <button className="pp__row pp__row--live" onClick={() => { current.onUse(); setOpen(false); }}>
              <span className="pp__dot"><Icon name="myLocation" size={20} /></span>
              <span><b>Your location</b><small>{current.text}</small></span>
            </button>
          </>)}
          {groups.map((g) => (
            <div key={g.floorId} className="pp__group">
              <h4><i>{g.floorId === "MAP" ? "Map" : g.floorId.replace("_", " ")}</i>{g.floorName}</h4>
              {g.items.map((i) => (
                <button key={i.type + i.id} className="pp__row" onClick={() => choose(i)} role="option">
                  <span className={`pp__dot pp__dot--${i.kind}`}><Icon name={iconFor(i)} size={18} /></span>
                  <span><b>{i.title}</b><small>{i.subtitle}</small></span>
                </button>
              ))}
            </div>
          ))}
          {groups.length === 0 && <p className="pp__none">No match for “{q}”. Try A203, Principal or washroom.</p>}
        </div>
      )}
    </div>
  );
}
