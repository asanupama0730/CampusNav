import { useState, useEffect } from "react";
import Workspace from "../components/Workspace";
import PlacePicker, { PlaceList } from "../components/PlacePicker";
import GeoMap from "../components/GeoMap";
import FloorMap from "../components/FloorMap";
import Icon from "../components/Icon";
import { listFaculty } from "../services/api";

export default function Home({
  buildings,
  floors,
  places,
  from,
  to,
  setFrom,
  setTo,
  loc,
  current,
  accessible,
  setAccessible,
  onScan,
  onDirections,
  onSwap,
  onFaculty,
  onMaps,
  onTools,
}) {
  const [picker, setPicker] = useState(null),
    [faculty, setFaculty] = useState([]);
  useEffect(() => {
    listFaculty()
      .then((list) => setFaculty(list.filter((p) => p.nodeId && p.type === "person")))
      .catch(() => {});
  }, []);
  const items = [...places.flatMap((g) => g.items), ...faculty].map((p) => ({
    ...p,
    level: floors.find((f) => f.id === p.floorId)?.name,
  }));
  const detected = loc.loc;
  const indoor =
    detected?.floorId &&
    (detected.source !== "wifi" || loc.wifiStatus === "active") &&
    floors.find((f) => f.id === detected.floorId);
  const close = () => setPicker(null);
  const menu = (
    <>
      <button onClick={onMaps}>
        <Icon name="fit" />
        Campus maps
      </button>
      <button onClick={onFaculty}>
        <Icon name="people" />
        Faculty directory
      </button>
      <button onClick={onTools}>
        <Icon name="gps" />
        Wi-Fi & simulation
      </button>
    </>
  );
  return (
    <Workspace
      loc={loc}
      title="Directions"
      subtitle="Campus navigation"
      menu={menu}
      expand={!!picker}
      map={
        indoor ? (
          <FloorMap floor={indoor} livePosition={detected.source === "wifi" ? detected.indoorPosition : null} />
        ) : (
          <GeoMap onDestination={(id) => {
            const place = items.find(p => p.nodeId === id);
            if (place) {
              setTo(place);
              close();
            } else setPicker({ group: "CAMPUS" });
          }} buildings={buildings} fix={loc.fix} message={loc.gpsMessage} />
        )
      }
    >
      {picker ? (
        <PlaceList
          items={items}
          current={
            picker.start
              ? {
                  ...current,
                  onUse: () => {
                    current.onUse();
                    close();
                  },
                }
              : null
          }
          initial={picker.group}
          onClose={close}
          onScan={() => {
            close();
            onScan();
          }}
          onChoose={(p) => {
            picker.start ? setFrom(p, true) : setTo(p);
            close();
          }}
        />
      ) : (
        <>
          <div className="journey-input">
            <PlacePicker start value={from} onClick={() => setPicker({ start: true })} />
            <PlacePicker value={to} onClick={() => setPicker({})} />
            <button aria-label="Swap" className="swap" onClick={onSwap} disabled={!from?.nodeId || !to}>
              <Icon name="swap" />
            </button>
          </div>
          <div className="preferences">
            <label>
              <input type="checkbox" checked={accessible} onChange={(e) => setAccessible(e.target.checked)} />{" "}
              Step-free
            </label>
            <button onClick={onScan}>
              <Icon name="qr" size={18} /> Scan QR
            </button>
          </div>
          <button className="cta" onClick={to ? onDirections : () => setPicker({})}>
            <Icon name="directions" /> {to ? "Get directions" : "Find destination"}
          </button>
          <section className="browse">
            <h2>Explore by building</h2>
            {Object.entries({
              ADMIN: "Admin Block",
              ECE: "ECE Block",
              MECH: "Civil & Mechanical",
              CAMPUS: "Campus facilities",
            }).map(([id, name], i) => (
              <button key={id} onClick={() => setPicker({ group: id })}>
                <i>{["A", "E", "C", "•"][i]}</i>
                <span>
                  {name}
                  <small>
                    {id === "CAMPUS"
                      ? "Gates, library & more"
                      : floors.filter((f) => f.buildingId === id).length + " floors"}
                  </small>
                </span>
                <Icon name="chevron" size={17} />
              </button>
            ))}
          </section>
          <button className="openmaps" onClick={onMaps}>
            <Icon name="fit" size={17} /> Browse campus maps
          </button>
        </>
      )}
    </Workspace>
  );
}
