import { planNode, traceRoads } from "../utils/campusPlan";
import { useMemo } from "react";

const COLORS = {
  gate: "#1d7a46",
  building: "#761536",
  facility: "#a07a1e",
  junction: "#1a73e8",
};

const NODE_LABEL_OFFSETS = {
  O_J1: { x: 0, y: -30 },
  O_J3: { x: 95, y: 65 },
};

export default function OutdoorMap({ map, routeNodeIds = [], currentNodeId = null, routeStartNodeId = null, routeEndNodeId = null, className = "" }) {
  const nodes = useMemo(() => (map?.nodes ?? []).map(planNode), [map]);
  const edges = map?.edges ?? [];
  const routeNodes = new Set(routeNodeIds);
  const byId = useMemo(() => Object.fromEntries(nodes.map((n) => [n.id, n])), [nodes]);
  const routePoints = traceRoads(routeNodeIds
    .map((id) => byId[id])
    .filter((n) => n && n.x != null && n.y != null)
    );

  if (!map) return <p className="state">Campus map unavailable.</p>;
  const width = map.width || 1000, height = map.height || 1050;
  return (
    <div className={`campus-map${map.mapImage ? " campus-map--image" : ""} ${className}`}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="SMVITM campus map with route">
        {map.mapImage
          ? <image href={map.mapImage} x="0" y="0" width={width} height={height} preserveAspectRatio="none" />
          : <rect width={width} height={height} className="campus-map__ground" />}
        {edges.map((e) => {
          const a = byId[e.fromId], b = byId[e.toId];
          if (!a || !b || a.x == null || b.x == null) return null;
          return (
            <g key={`${e.fromId}-${e.toId}`}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="campus-map__path-halo" />
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="campus-map__path" />
            </g>
          );
        })}
        <polyline points={routePoints} className="campus-map__route-halo" />
        <polyline points={routePoints} className="campus-map__route" />
        {nodes.map((n) => {
          if (n.x == null || n.y == null) return null;
          const isRouteNode = routeNodes.has(n.id);
          const isCurrent = n.id === currentNodeId;
          const isRouteStart = n.id === routeStartNodeId;
          const isRouteEnd = n.id === routeEndNodeId;
          const isReference = n.kind === "junction" || n.kind === "gate";
          if (!isReference && !isRouteNode && !isCurrent) return null;
          const label = NODE_LABEL_OFFSETS[n.id] || { x: 0, y: 30 };
          const showLabel = isRouteNode || isCurrent;
          const entrance = map.entrances?.find((item) => item.outdoorNodeId === n.id);
          const name = entrance?.name || n.name || "Campus route point";
          const labelWidth = Math.max(70, name.length * 7 + 16);
          return (
            <g key={n.id} transform={`translate(${n.x} ${n.y})`}
              data-route-start={isRouteStart ? "true" : undefined} data-route-end={isRouteEnd ? "true" : undefined}>
              <circle r={isCurrent ? 15 : isRouteStart || isRouteEnd ? 17 : isRouteNode ? 12 : 9}
                fill={isRouteStart ? "#1d7a46" : isRouteEnd ? "#d93025" : COLORS[n.kind] || "#6b6468"}
                className={`${isCurrent ? "campus-map__current" : ""}${isRouteStart ? " campus-map__route-start" : ""}${isRouteEnd ? " campus-map__route-end" : ""}`} />
              {showLabel && (
                <g transform={`translate(${label.x} ${label.y})`}>
                  <rect x={-labelWidth / 2} y="-12" width={labelWidth} height="24" rx="8" className="campus-map__node-label-bg" />
                  <text className="campus-map__node-label" textAnchor="middle" dominantBaseline="central">{name}</text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <div className="campus-map__legend" aria-label="Campus map legend">
        <span><i className="campus-map__legend-path" />Estimated paths</span>
        <span><i className="campus-map__legend-junction" />Junctions</span>
        <span><i className="campus-map__legend-gate" />Campus gates</span>
        <span><i className="campus-map__legend-start" />Start</span>
        <span><i className="campus-map__legend-end" />Destination approach</span>
        <span>Building names are printed on the map</span>
      </div>
      <small>Campus layout, paths, and distances are provisional pending an on-site survey.</small>
    </div>
  );
}
