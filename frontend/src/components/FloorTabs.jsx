/** Basement / Ground / 1 / 2 / 3. A dot marks floors the current route passes through. */
export default function FloorTabs({ floors, active, onChange, marked = [] }) {
  return (
    <div className="tabs" role="tablist" aria-label="Floors">
      {floors.map((f) => (
        <button key={f.id} role="tab" aria-selected={active === f.id} aria-label={f.name}
          className={`tabs__tab ${active === f.id ? "is-active" : ""}`} onClick={() => onChange(f.id)}>
          <b>{f.short}</b>
          <small>{f.name.split(" ")[0]}</small>
          {marked.includes(f.id) && <i className="tabs__dot" aria-label="route on this floor" />}
        </button>
      ))}
    </div>
  );
}
