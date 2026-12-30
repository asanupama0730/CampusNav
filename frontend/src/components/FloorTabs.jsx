const BUILDING_NAMES = {
  ADMIN: "Admin Block",
  ECE: "Electronics & Communication",
  MECH: "Civil & Mechanical",
};

/** Select a building, then a floor. A dot marks floors the current route passes through. */
export default function FloorTabs({ floors, active, onChange, marked = [] }) {
  const buildings = [...new Map(floors.map((floor) => [floor.buildingId, floor])).values()];
  const currentBuildingId = floors.find((floor) => floor.id === active)?.buildingId || null;
  const visibleFloors = floors.filter((floor) => floor.buildingId === currentBuildingId);
  const buildingName = (floor) => floor && (BUILDING_NAMES[floor.buildingId] || floor.buildingName || floor.buildingId);
  return (
    <>
      <div className="maps-buildings nav__buildings" role="tablist" aria-label="Buildings">
        <button role="tab" aria-selected={active === null}
          className={`maps-building ${active === null ? "is-active" : ""}`}
          onClick={() => onChange(null)}>
          Campus
        </button>
        {buildings.map((floor) => (
          <button key={floor.buildingId} role="tab" aria-selected={floor.buildingId === currentBuildingId}
            className={`maps-building ${floor.buildingId === currentBuildingId ? "is-active" : ""}`}
            onClick={() => onChange(floors.find((item) => item.buildingId === floor.buildingId && item.short==="G")?.id || floor.id)}>
            {{ADMIN:"Admin",ECE:"ECE",MECH:"Civil / Mech"}[floor.buildingId] || buildingName(floor)}
          </button>
        ))}
      </div>
      {visibleFloors.length > 0 && (
        <div className="tabs" role="tablist" aria-label={`${buildingName(visibleFloors[0])} floors`}>
          {visibleFloors.map((f) => (
            <button key={f.id} role="tab" aria-selected={active === f.id} aria-label={f.name}
              className={`tabs__tab ${active === f.id ? "is-active" : ""}`} onClick={() => onChange(f.id)}>
              <b>{f.short}</b>
              <small>{f.name.split(" ").at(-2) || f.name}</small>
              {marked.includes(f.id) && <i className="tabs__dot" aria-label="route on this floor" />}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
