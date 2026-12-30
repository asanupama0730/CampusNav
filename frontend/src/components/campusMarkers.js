import L from "leaflet";
import footprints from "../data/footprints.json";
import survey from "../data/survey.json";
import { campus, gateJunctions, landmarks } from "../utils/geography";

// Label positions in the overview, as fractions of the campus bounding box.
// These are screen offsets only. Never use inferred identities for GPS.
const labels = {
  O_GATE2: ["Gate 2", .60, -.04],
  O_GATE1: ["Gate 1", .89, -.04],
  O_PARKING: ["2W parking", .87, .07],
  O_TEMPLE: ["Temple", .69, .17],
  O_CANTEEN: ["Canteen", .47, .22],
  O_ECE: ["ECE", .92, .22],
  O_ADMIN: ["Admin Block", .72, .33],
  O_MECH: ["Civil & Mech", .86, .45],
  O_LIBRARY: ["Library / MDAA", .53, .48],
  O_NIRAMAYA: ["Niramaya", .88, .56],
  O_POWER: ["Power house", .82, .76],
  O_WORKSHOP: ["Workshop", .57, .72],
  O_HOSTEL: ["Hostel", .33, .62],
  ATM: ["ATM", .40, .05],
};

export function addCampusMarkers(map, select) {
  const points = {
    ...landmarks,
    ...gateJunctions,
    ATM: [13.2554989, 74.7848589],
    ...survey.nodes,
  };
  const bounds = L.latLngBounds(campus);
  const shape = { color: "#92576a", weight: 1, fillOpacity: .19, dashArray: "3 2" };
  for (const polygon of footprints.other)
    L.polygon(polygon, { ...shape, interactive: false }).addTo(map);

  for (const [id, [name, x, y]] of Object.entries(labels)) {
    const polygon = footprints[id];
    const point = points[id] || L.latLngBounds(polygon).getCenter();
    const estimated = !survey.nodes[id] && id !== "ATM";
    const title = name + (estimated ? " (estimated location)" : "");
    const marker = L.marker(point, {
      title, alt: title, riseOnHover: true,
      icon: L.divIcon({
        className: "campus-pin", iconSize: [10,10],
        html: `<i></i><span>${estimated ? "≈ " : ""}${name}</span>`,
      }),
    }).addTo(map);
    const el = marker.getElement();
    el.setAttribute("aria-label", title);
    const choose = () => {
      if (id === "ATM" || !select.current)
        marker.bindPopup(id === "ATM" ? "Karnataka Bank ATM · OpenStreetMap" : title).openPopup();
      else select.current(id);
    };
    marker.on("click", choose);
    el.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        e.stopPropagation();
        choose();
      }
    });
    if (polygon) L.polygon(polygon, shape).addTo(map).on("click", choose);
    const layout = () => {
      const nw = map.latLngToLayerPoint(bounds.getNorthWest());
      const size = map.latLngToLayerPoint(bounds.getSouthEast()).subtract(nw);
      const delta = nw.add([size.x*x, size.y*y]).subtract(map.latLngToLayerPoint(point));
      const scale = Math.min(1, 410 / size.x);
      const line = el.firstChild;
      line.style.width = delta.distanceTo([0,0])*scale + "px";
      line.style.transform = `rotate(${Math.atan2(delta.y,delta.x)}rad)`;
      const tag = el.lastChild;
      tag.style.transform = `translate(-50%,-50%) translate(${delta.x*scale}px,${delta.y*scale}px)`;
      tag.hidden = size.x < 260;
      line.hidden = tag.hidden;
      tag.style.fontSize = Math.min(13, size.x / 30) + "px";
    };
    map.on("zoomend", layout);
    layout();
  }
  for (const [id, point] of Object.entries(survey.nodes))
    if (!labels[id]) L.circleMarker(point).bindTooltip(id).addTo(map);
}
