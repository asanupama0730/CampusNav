import { useMemo } from "react";

const COLORS = {
  gate: "#1d7a46",
  building: "#761536",
  facility: "#a07a1e",
  junction: "#1a73e8",
};

export default function OutdoorMap({ map, routeNodeIds = [], currentNodeId = null, className = "" }) {
  const nodes = map?.nodes ?? [];
  const edges = map?.edges ?? [];
  const byId = useMemo(() => Object.fromEntries(nodes.map((n) => [n.id, n])), [nodes]);
  const routePoints = routeNodeIds
    .map((id) => byId[id])
    .filter((n) => n && n.x != null && n.y != null && n.buildingId === "CAMPUS")
    .map((n) => `${n.x},${n.y}`)
    .join(" ");

  if (!map) return <p className="state">Campus map unavailable.</p>;
  return (
    <div className={`campus-map ${className}`}>
      <svg viewBox="0 0 1000 1050" role="img" aria-label="SMVITM schematic campus map">
        <ellipse cx="520" cy="555" rx="310" ry="260" className="campus-map__road" />
        {edges.map((e) => {
          const a = byId[e.fromId], b = byId[e.toId];
          if (!a || !b || a.x == null || b.x == null) return null;
          return <line key={`${e.fromId}-${e.toId}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="campus-map__path" />;
        })}
        <polyline points={routePoints} className="campus-map__route" />
        {nodes.map((n) => n.x == null || n.y == null ? null : (
          <g key={n.id} transform={`translate(${n.x} ${n.y})`}>
            <circle r={n.id === currentNodeId ? 17 : 12} fill={COLORS[n.kind] || "#6b6468"} className={n.id === currentNodeId ? "campus-map__current" : ""} />
            <text y="30" textAnchor="middle">{n.name}</text>
          </g>
        ))}
        <text x="520" y="540" textAnchor="middle" className="campus-map__admin-label">Campus paths (schematic)</text>
      </svg>
      <small>Diagram is schematic; geographic alignment and path distances require an on-campus survey.</small>
    </div>
  );
}
