import { useState } from "react";
import Icon from "./Icon";
const groups = { ADMIN: "Admin Block", ECE: "ECE Block", MECH: "Civil & Mechanical", CAMPUS: "Campus facilities" };
export const groupOf = (p) => (p.floorId ? p.buildingId : "CAMPUS");
export function PlaceList({ items, onChoose, initial = "", current, onScan, onClose }) {
  const [group, setGroup] = useState(initial),
    [q, setQ] = useState("");
  const words = q.toLowerCase().trim().split(/\s+/);
  const matches = items
    .filter(
      (p) =>
        (!group || groupOf(p) === group) &&
        words.every((w) =>
          [p.title, p.alias, p.subtitle, p.role, groups[groupOf(p)], p.buildingId]
            .join(" ")
            .toLowerCase()
            .includes(w),
        ),
    )
    .sort(
      (a, b) =>
        Number(b.title.toLowerCase().startsWith(q.toLowerCase())) -
          Number(a.title.toLowerCase().startsWith(q.toLowerCase())) || a.title.localeCompare(b.title),
    );
  return (
    <div className="chooser">
      <div className="picker-head">
        <button onClick={group ? () => setGroup("") : onClose} aria-label="Back">
          <Icon name="back" />
        </button>
        <strong>{groups[group] || (current ? "Starting point" : "Destination")}</strong>
        <button aria-label="Close search" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <label>
        <Icon name="search" size={18} />
        <input
          autoFocus
          value={q}
          placeholder="Room, building or faculty"
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
            if (e.key === "Enter" && q && matches[0]) onChoose(matches[0]);
          }}
        />
      </label>
      {!group && !q && current && (
        <>
          <button onClick={current.onUse}>
            <Icon name="gps" />
            Use my current live location
          </button>
          <button onClick={onScan}>
            <Icon name="qr" />
            Scan QR checkpoint
          </button>
          <small>Choose manually</small>
        </>
      )}
      {!group && !q ? (
        Object.entries(groups).map(([id, name]) => (
          <button key={id} onClick={() => setGroup(id)}>
            <Icon name="pin" />
            {name}
            <Icon name="chevron" size={16} />
          </button>
        ))
      ) : (
        <div role="listbox">
          {matches.map((p) => (
            <button key={p.type + p.id} className="pp__row" role="option" onClick={() => onChoose(p)}>
              <span>
                <b>{p.title}</b>
                <small>
                  {p.roomName || groups[groupOf(p)]} · {p.level || "Outdoors"}
                </small>
              </span>
            </button>
          ))}
          {!matches.length && <p>No matching places.</p>}
        </div>
      )}
    </div>
  );
}
export default function PlacePicker({ start, value, onClick }) {
  return (
    <button
      className="pp__show"
      aria-label={start ? "Choose starting point" : "Choose destination"}
      onClick={onClick}
    >
      <Icon name={start ? "originDot" : "pin"} size={19} />
      <span>
        <small>{start ? "From" : "To"}</small>
        <b>{value?.title || (start ? "Choose starting point" : "Choose destination")}</b>
      </span>
    </button>
  );
}
