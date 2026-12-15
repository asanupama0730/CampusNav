import { useEffect, useId, useMemo, useRef, useState } from "react";
import Icon from "./Icon";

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

export default function OutdoorMap({ map, routeNodeIds = [], currentNodeId = null, className = "" }) {
  const nodes = map?.nodes ?? [];
  const edges = map?.edges ?? [];
  const routeNodes = new Set(routeNodeIds);
  const byId = useMemo(() => Object.fromEntries(nodes.map((n) => [n.id, n])), [nodes]);
  const width = map?.width || 1000, height = map?.height || 1050;
  const clipId = `campus-map-clip-${useId().replace(/:/g, "")}`;
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const svgRef = useRef(null);
  const pointers = useRef(new Map());
  const routeKey = routeNodeIds.join("|");
  const routeCoordinates = [];
  for (let index = 0; index < routeNodeIds.length - 1; index++) {
    const fromId = routeNodeIds[index], toId = routeNodeIds[index + 1];
    const from = byId[fromId], to = byId[toId];
    if (!from || !to || from.x == null || from.y == null || to.x == null || to.y == null) continue;
    const edge = edges.find((candidate) =>
      (candidate.fromId === fromId && candidate.toId === toId) ||
      (candidate.fromId === toId && candidate.toId === fromId));
    const points = edge?.points?.length
      ? (edge.fromId === fromId ? edge.points : [...edge.points].reverse())
      : [[from.x, from.y], [to.x, to.y]];
    routeCoordinates.push(...(routeCoordinates.length ? points.slice(1) : points));
  }
  const routePoints = routeCoordinates.map(([x, y]) => `${x},${y}`).join(" ");

  const fit = () => {
    const points = routeNodeIds.map((id) => byId[id]).filter((n) => n && n.x != null && n.y != null);
    if (!points.length) return { k: 1, x: 0, y: 0 };
    const xs = points.map((n) => n.x), ys = points.map((n) => n.y);
    const bw = Math.max(...xs) - Math.min(...xs) + 160;
    const bh = Math.max(...ys) - Math.min(...ys) + 160;
    const k = Math.min(2.4, Math.max(1, Math.min(width / bw, height / bh)));
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
    const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    return { k, x: width / 2 - k * cx, y: height / 2 - k * cy };
  };
  useEffect(() => setView(fit()), [map, routeKey]); // eslint-disable-line
  const zoom = (factor) => setView((previous) => {
    const k = Math.min(5, Math.max(0.7, previous.k * factor)), ratio = k / previous.k;
    return {
      k,
      x: width / 2 - (width / 2 - previous.x) * ratio,
      y: height / 2 - (height / 2 - previous.y) * ratio,
    };
  });
  const pointerDown = (event) => {
    svgRef.current.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
  };
  const pointerUp = (event) => pointers.current.delete(event.pointerId);
  const pointerMove = (event) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scale = Math.max(width / rect.width, height / rect.height);
    if (pointers.current.size === 1) {
      setView((current) => ({
        ...current,
        x: current.x + (event.clientX - previous.x) * scale,
        y: current.y + (event.clientY - previous.y) * scale,
      }));
    } else if (pointers.current.size === 2) {
      const other = [...pointers.current.values()].find((pointer) => pointer !== previous);
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);
      if (before > 0) zoom(after / before);
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
  };
  if (!map) return <p className="state">Campus map unavailable.</p>;
  return (
    <div className={`campus-map${map.mapImage ? " campus-map--image" : ""} ${className}`}>
      <div className="map__chip"><b>Campus map</b><span>Outdoor paths and landmarks</span></div>
      <svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="SMVITM campus map"
        onPointerDown={pointerDown} onPointerUp={pointerUp} onPointerCancel={pointerUp} onPointerMove={pointerMove}
        onWheel={(event) => zoom(event.deltaY < 0 ? 1.12 : 0.89)}>
      <defs>
        <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
          <rect width={width} height={height} />
        </clipPath>
      </defs>
      <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`} clipPath={`url(#${clipId})`}>
          {map.mapImage
            ? <image href={map.mapImage} x="0" y="0" width={width} height={height} preserveAspectRatio="none" />
            : <rect width={width} height={height} className="campus-map__ground" />}
          {edges.map((e) => {
            const a = byId[e.fromId], b = byId[e.toId];
            if (!a || !b || a.x == null || b.x == null) return null;
            const points = e.points?.length ? e.points : [[a.x, a.y], [b.x, b.y]];
            return (
              <g key={`${e.fromId}-${e.toId}`}>
                <polyline fill="none" points={points.map(([x, y]) => `${x},${y}`).join(" ")} className="campus-map__path-halo" />
                <polyline fill="none" points={points.map(([x, y]) => `${x},${y}`).join(" ")} className="campus-map__path" />
              </g>
            );
          })}
          <polyline points={routePoints} className="campus-map__route-halo" />
          <polyline points={routePoints} className="campus-map__route" />
          {nodes.map((n) => {
            if (n.x == null || n.y == null) return null;
            const isRouteNode = routeNodes.has(n.id);
            const isCurrent = n.id === currentNodeId;
            const isReference = n.kind === "junction" || n.kind === "gate";
            if (!isReference && !isRouteNode && !isCurrent) return null;
            const label = NODE_LABEL_OFFSETS[n.id] || { x: 0, y: 30 };
            const showLabel = isRouteNode || isCurrent;
            const labelWidth = Math.max(70, n.name.length * 7 + 16);
            return (
              <g key={n.id} transform={`translate(${n.x} ${n.y})`}>
                <circle r={isCurrent ? 15 : isRouteNode ? 12 : 9} fill={COLORS[n.kind] || "#6b6468"}
                  className={isCurrent ? "campus-map__current" : ""} />
                {showLabel && (
                  <g transform={`translate(${label.x} ${label.y})`}>
                    <rect x={-labelWidth / 2} y="-12" width={labelWidth} height="24" rx="8" className="campus-map__node-label-bg" />
                    <text className="campus-map__node-label" textAnchor="middle" dominantBaseline="central">{n.name}</text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>
      <div className="map__controls">
        <button onClick={() => zoom(1.3)} aria-label="Zoom in"><Icon name="plus" /></button>
        <button onClick={() => zoom(0.77)} aria-label="Zoom out"><Icon name="minus" /></button>
        <button onClick={() => setView(fit())} aria-label="Fit campus map"><Icon name="fit" /></button>
      </div>
      <div className="campus-map__legend" aria-label="Campus map legend">
        <span><i className="campus-map__legend-path" />Walkable paths</span>
        <span><i className="campus-map__legend-junction" />Junctions</span>
        <span><i className="campus-map__legend-gate" />Campus gates</span>
        <span>Building names are printed on the map</span>
      </div>
      <small>Campus layout, paths, and distances are provisional pending an on-site survey.</small>
    </div>
  );
}
