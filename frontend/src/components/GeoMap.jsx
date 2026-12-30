import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { covered, campus, roads, landmarks, describe, sitesFor } from "../utils/geography";
import survey from "../data/survey.json";

export default function GeoMap({ fix, leg, buildings = [], message }) {
  const container = useRef(),
    layers = useRef();
  const [remote,setRemote]=useState(false);
  const [follow, setFollow] = useState(true);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const map = L.map(container.current, { attributionControl: false, zoomSnap:0.25, zoomAnimation:false,fadeAnimation:false }).setView(landmarks.O_ADMIN, 17);
    L.control.attribution({ prefix: false }).addTo(map);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      maxZoom: 19,
    })
      .on("tileerror", () => setOffline(true))
      .on("tileload", () => setOffline(false))
      .addTo(map);
    L.polygon(campus, { color: "#761536", weight: 2, fillOpacity: 0.04, dashArray: "5 6" }).addTo(map);
    roads.forEach((path) => L.polyline(path, { color: "#896e54", weight: 3, dashArray: "4 5" }).addTo(map));
    for (const [id, point] of Object.entries({ ...landmarks, ...survey.nodes })) {
      const title = { O_ADMIN: "Admin Block", O_LIBRARY: "Library / MDAA", O_HOSTEL: "Hostel" }[id] || id;
      L.circleMarker(point, { radius: 5, color: "#761536" }).bindTooltip(title, { permanent:true,direction:id==="O_HOSTEL"?"left":id==="O_LIBRARY"?"right":"top" }).addTo(map);
    }
    for(const access of [roads[1][0], roads[2][0]]) {
      L.circleMarker(access,{color:"#296c56",fillOpacity:1,radius:5}).bindTooltip("Campus road junction").addTo(map);
    }
    map.fitBounds(campus,{padding:[30,35],animate:false});
    const dynamic = L.layerGroup().addTo(map);
    const buildingsLayer = L.layerGroup().addTo(map);
    const dot = L.marker([0, 0], {
      icon: L.divIcon({ className: "gps-dot", iconSize: [20, 20] }),
      interactive: false,
    });
    const ring = L.circle([0, 0], { color: "#176fee", weight: 1, fillOpacity: 0.13 });
    layers.current = { map, dynamic, dot, ring, buildingsLayer };
    map.on("dragstart", () => setFollow(false));
    const observer = new ResizeObserver(() => {map.invalidateSize();if(!map.hasLayer(dot))map.fitBounds(campus,{padding:[24,35],animate:false})});
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      map.stop();
      map.remove();
    };
  }, []);
  useEffect(() => {
    const layer = layers.current.buildingsLayer.clearLayers();
    for (const site of sitesFor(buildings)) {
      if (site.polygon?.length) L.polygon(site.polygon, { color: "#761536" }).bindTooltip(site.id).addTo(layer);
      if (site.entrance)
        L.circleMarker(site.entrance, { color: "green" })
          .bindTooltip(site.id + " entrance")
          .addTo(layer);
    }
  }, [buildings]);
  useEffect(() => {
    const { map, dot, ring, dynamic } = layers.current;
    dynamic.clearLayers();
    if (leg) {
      L.polyline(leg.line, { className: "gps-route", weight: 6, color: "#761536" }).addTo(dynamic);
      L.circleMarker(leg.line.at(-1), { radius: 6, color: "#761536", fillOpacity: 1 })
        .bindTooltip("Road approach ends here")
        .addTo(dynamic);
    }
    if (!fix || (!covered(fix) && !remote)) {
      dot.remove();
      ring.remove();
      if(fix && follow)map.fitBounds(campus,{padding:[30,35],animate:false});
      return;
    }
    const point = [fix.lat, fix.lng];
    ring.setLatLng(point).setRadius(fix.accuracy).addTo(map);
    dot.setLatLng(point).addTo(map);
    if (follow) map.panTo(point, { animate: map.distance(map.getCenter(), point) < 60, duration: 0.32 });
  }, [fix, follow, leg,remote]);
  return (
    <div className="geo">
      <div ref={container} className="geo-view" aria-label="Geographic map" />
      <div className="geo-controls">
        {leg && (
          <button
            onClick={() => {
              setFollow(false);
              layers.current.map.fitBounds(leg.line, { padding: [45, 45], maxZoom: 18 });
            }}
          >
            Route
          </button>
        )}
        {fix && (covered(fix)||remote) && <button aria-pressed={follow} onClick={() => setFollow((v) => !v)}>
          {follow ? "Following" : "Follow me"}
        </button>}
        {fix && <button
          onClick={() => {
            setRemote(true);setFollow(true);
            layers.current.map.setView([fix.lat, fix.lng], 18);
          }}
        >
          {fix&&!covered(fix)&&!remote?"Show me":"Recenter"}
        </button>}
        <button
          onClick={() => {
            setFollow(false);
            setRemote(false);layers.current.map.fitBounds(campus,{padding:[30,35],animate:false});
          }}
        >
          SMVITM
        </button>
      </div>
      <div className="geo-caption">
        {fix ? (
          <>
            <b>{covered(fix)||remote?describe(fix):"GPS active"}</b> {fix.speed>0.7 && Number.isFinite(fix.heading) && fix.accuracy<=15 && <span>{Math.round(fix.heading)}&deg;</span>} · ±{Math.round(fix.accuracy)} m · {new Date(fix.timestamp).toLocaleTimeString()}
          </>
        ) : (
          message ? "GPS unavailable" : "Waiting for location"
        )}
        {leg && <progress aria-label="Road progress" value={Math.max(0,leg.total-leg.distance)} max={leg.total||1}/>}
        {offline && " · Base tiles unavailable"}
      </div>
    </div>
  );
}
