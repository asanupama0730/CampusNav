import GeoMap from "../components/GeoMap";
import { useEffect, useMemo, useState } from "react";
import AppHeader from "../components/AppHeader";
import FloorMap from "../components/FloorMap";
import Icon from "../components/Icon";
import OutdoorMap from "../components/OutdoorMap";
import { getDefaultFloorForBuilding } from "../utils/buildingMapSelection";

const buildingTabId = (name) => `map-building-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
const BUILDING_NAMES = {
  CAMPUS: "Campus",
  ADMIN: "Admin Block",
  ECE: "Electronics & Communication",
  MECH: "Civil & Mechanical",
};

export default function CampusMaps({ buildings, floors, outdoor, livePosition, liveLocation, wifiStatus, onBack }) {
  const groups = useMemo(() => {
    const byBuilding = new Map([["CAMPUS", { id: "CAMPUS", maps: [] }]]);
    floors.forEach((floor) => {
      if (!byBuilding.has(floor.buildingId)) byBuilding.set(floor.buildingId, { id: floor.buildingId, maps: [] });
      byBuilding.get(floor.buildingId).maps.push(floor);
    });
    return [...byBuilding.values()].map((group) => ({
      ...group,
      name: BUILDING_NAMES[group.id] || group.maps[0]?.buildingName || group.id,
    }));
  }, [floors]);
  const [buildingId, setBuildingId] = useState("CAMPUS");
  const [floorId, setFloorId] = useState(null);
  const group = groups.find((item) => item.id === buildingId) ?? groups[0];
  const floor = group?.maps.find((item) => item.id === floorId) ??
    (group?.id === "CAMPUS" ? null : getDefaultFloorForBuilding(group?.maps ?? [], group?.id));
  const subtitle = floor && `${floor.buildingName || BUILDING_NAMES[floor.buildingId] || floor.buildingId} · ${floor.dept}`;

  useEffect(() => {
    if (liveLocation?.source === "wifi" && wifiStatus === "active") {
      const nextGroup = groups.find((item) => item.id === liveLocation.buildingId);
      if (nextGroup) {
        setBuildingId(nextGroup.id);
        setFloorId(liveLocation.floorId);
      }
    } else if (liveLocation?.source === "gps") {
      const nextGroup = groups.find((item) => item.id === liveLocation.buildingId);
      if (nextGroup) {
        setBuildingId(nextGroup.id);
        setFloorId(
          nextGroup.maps.some((item) => item.id === liveLocation.floorId)
            ? liveLocation.floorId
            : getDefaultFloorForBuilding(nextGroup.maps, nextGroup.id)?.id ?? null,
        );
      } else {
        setBuildingId("CAMPUS");
        setFloorId(null);
      }
    }
  }, [groups, liveLocation, wifiStatus]);

  const selectBuilding = (item) => {
    setBuildingId(item.id);
    setFloorId(getDefaultFloorForBuilding(item.maps, item.id)?.id ?? null);
  };

  return (
    <div className="maps-page">
      <AppHeader left={<button className="icon-btn icon-btn--glass" onClick={onBack} aria-label="Back to home"><Icon name="back" /></button>} />
      <main className="maps-content">
        <header className="maps-heading">
          <h1>Campus maps</h1>
          <p>Browse every building and floor. Choose a room on the home screen for searchable destinations and walking directions.</p>
        </header>

        <div className="maps-buildings" role="tablist" aria-label="Buildings">
          {groups.map((item) => (
            <button key={item.id} id={buildingTabId(item.name)} role="tab" aria-selected={group?.id === item.id}
              aria-controls="campus-map-panel" className={`maps-building ${group?.id === item.id ? "is-active" : ""}`}
              onClick={() => selectBuilding(item)}>
              {item.name}
            </button>
          ))}
        </div>

        {group?.maps.length > 1 && (
          <div className="tabs maps-floor-tabs" role="tablist" aria-label={`${group.name} floors`}>
            {group.maps.map((item) => (
              <button key={item.id} role="tab" aria-selected={floor?.id === item.id}
                aria-controls="campus-map-panel" className={`tabs__tab ${floor?.id === item.id ? "is-active" : ""}`}
                onClick={() => setFloorId(item.id)}>
                <b>{item.short}</b>
                <small>{item.name}</small>
              </button>
            ))}
          </div>
        )}

        {group?.id === "CAMPUS" ? (
          <section id="campus-map-panel" role="tabpanel" aria-labelledby={buildingTabId(group.name)} className="maps-card">
            <div className="maps-card__heading">
              <div>
                <h2>Campus overview</h2>
                <p>Outdoor paths and landmarks are provisional pending an on-site survey.</p>
              </div>
            </div>
            <GeoMap buildings={buildings} fix={livePosition}/>
            <div className="maps-canvas maps-canvas--outdoor">
              <OutdoorMap map={outdoor} />
            </div>
            <small className="maps-hint">Choose a building to browse its available floor plans.</small>
          </section>
        ) : floor ? (
          <section id="campus-map-panel" role="tabpanel" aria-labelledby={buildingTabId(group.name)} className="maps-card">
            <div className="maps-card__heading">
              <div>
                <h2>{floor.name}</h2>
                <p>{subtitle}</p>
              </div>
            </div>
            <div className="maps-canvas">
              <FloorMap key={floor.id} floor={floor} segment={null} startNode={null} youNode={null} destNode={null}
                livePosition={wifiStatus === "active" && liveLocation?.floorId === floor.id ? liveLocation.indoorPosition : null} />
            </div>
            <small className="maps-hint">Pan and zoom to inspect this plan. Select a destination on Home to get directions.</small>
          </section>
        ) : (
          <p className="state state--error">Map data is unavailable. Check the backend connection and try again.</p>
        )}
      </main>
    </div>
  );
}
