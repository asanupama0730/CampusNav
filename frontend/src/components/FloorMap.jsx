import {vectorTrace} from "../utils/vectorPlans";
import {traceCorridors} from "../utils/corridors";
import { useEffect, useRef, useState } from "react";
import Icon, { Glyph } from "./Icon";

const MARK = { stairs: "#5b3fd1", lift: "#0b7f7f" };
const clampK = (k) => Math.min(5, Math.max(0.7, k));

/** Greedy word wrap by estimated character width. */
function wrap(label, fs, maxW) {
  const max = Math.max(4, Math.floor(maxW / (fs * 0.56)));
  const lines = [];
  label.split(" ").forEach((w) => {
    const cur = lines[lines.length - 1];
    if (cur && (cur + " " + w).length <= max) lines[lines.length - 1] = cur + " " + w;
    else lines.push(w);
  });
  return lines;
}

function Marker({ x, y, m, type }) {
  return (
    <g transform={`translate(${x - m} ${y - m}) scale(${(2 * m) / 24})`} className={`mark mark--${type}`}>
      <rect width="24" height="24" rx="5.5" fill={MARK[type]} stroke="#fff" strokeWidth="1.4" />
      <g color="#fff"><Glyph name={type} /></g>
    </g>
  );
}

function ShapeLabel({ s, u }) {
  if (!s.label) return null;
  if (s.type === "stairs" || s.type === "lift") {
    const m = u * 1.15, tw = s.label.length * u * 0.55;
    if (s.w >= s.h * 1.6) {
      const total = 2 * m + u * 0.5 + tw, x0 = s.lx - total / 2;
      return (<g><Marker x={x0 + m} y={s.ly} m={m} type={s.type} />
        <text className="lbl lbl--room" x={x0 + 2 * m + u * 0.5} y={s.ly} fontSize={u} dominantBaseline="central">{s.label}</text></g>);
    }
    const showLabel = s.h >= u * 5;
    return (<g><Marker x={s.lx} y={showLabel ? s.ly - u * 0.9 : s.ly} m={m} type={s.type} />
      {showLabel && <text className="lbl lbl--room" x={s.lx} y={s.ly + m + u * 0.4} fontSize={u} textAnchor="middle" dominantBaseline="central">{s.label}</text>}</g>);
  }
  if(s.pts && ["hall","corridor"].includes(s.type)) return null;
  const area = s.type === "corridor" || s.type === "hall" || s.type === "balcony";
  const fs = area ? u * 0.85 : u;
  const rot = s.w != null && s.h > 2 * s.w;
  const lines = s.w != null ? wrap(s.label, fs, (rot ? s.h : s.w) * 0.92) : [s.label];
  const lh = fs * 1.18, y0 = s.ly - ((lines.length - 1) * lh) / 2;
  return (
    <text className={`lbl ${area ? "lbl--area" : "lbl--room"}`} fontSize={fs} textAnchor="middle" dominantBaseline="central"
      transform={rot ? `rotate(-90 ${s.lx} ${s.ly})` : undefined}>
      {lines.map((t, i) => <tspan key={i} x={s.lx} y={y0 + i * lh}>{t}</tspan>)}
    </text>
  );
}


/** Interactive SVG floor viewer: drag to pan, pinch / wheel / buttons to zoom. Auto-fits the route. */
export default function FloorMap({ floor, segment, startNode, youNode, destNode, transition, arrival, destRoomId, livePosition }) {
  const W = floor.w, H = floor.h, u = floor.fs;
  const [v, setV] = useState({ k: 1, x: 0, y: 0 });
  const svgRef = useRef(null);
  const ptrs = useRef(new Map());
  const byId = Object.fromEntries(floor.nodes.map((n) => [n.id, n]));
  const nodes=segment?.nodeIds.map(id=>byId[id]).filter(Boolean)??[];
  const pts=floor.vector?vectorTrace(floor,nodes):traceCorridors(nodes);
  const last = pts[pts.length - 1], first = pts[0];

  const fit = () => {
    const all = [...pts, startNode, destNode].filter(Boolean);
    if (!all.length) return { k: 1, x: 0, y: 0 };
    const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
    const bw = Math.max(...xs) - Math.min(...xs) + 14 * u, bh = Math.max(...ys) - Math.min(...ys) + 14 * u;
    const k = Math.min(pts.length===1?1.25:2.1, Math.max(1, Math.min(W / bw, H / bh)));
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    return { k, x: W / 2 - k * cx, y: H / 2 - k * cy };
  };
  useEffect(() => setV(fit()), [floor.id, segment, startNode, destNode]); // eslint-disable-line

  const zoom = (f) => setV((p) => {
    const k = clampK(p.k * f), r = k / p.k;
    return { k, x: W / 2 - (W / 2 - p.x) * r, y: H / 2 - (H / 2 - p.y) * r };
  });
  const down = (e) => { svgRef.current.setPointerCapture(e.pointerId); ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const up = (e) => ptrs.current.delete(e.pointerId);
  const move = (e) => {
    const m = ptrs.current, prev = m.get(e.pointerId);
    if (!prev) return;
    const r = svgRef.current.getBoundingClientRect(), s = Math.max(W / r.width, H / r.height);
    if (m.size === 1) setV((p) => ({ ...p, x: p.x + (e.clientX - prev.x) * s, y: p.y + (e.clientY - prev.y) * s }));
    else if (m.size === 2) {
      const o = [...m.values()].find((p) => p !== prev);
      const d0 = Math.hypot(prev.x - o.x, prev.y - o.y), d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      if (d0 > 0) zoom(d1 / d0);
    }
    m.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };

  const poly = pts.map((p) => `${p.x},${p.y}`).join(" ");
  const buildingName = floor.buildingName || floor.dept || floor.buildingId;
  const subtitle = floor.dept && floor.dept !== buildingName ? `${buildingName} · ${floor.dept}` : buildingName;
  return (
    <div className={`map${floor.vector ? " map--vector" : ""}`}>
      <div className="map__chip"><b>{floor.name}</b><span>{subtitle}</span></div>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="map__svg" role="img" aria-label={`${floor.name} map`}
        onPointerDown={down} onPointerUp={up} onPointerCancel={up} onPointerMove={move} onWheel={(e) => zoom(e.deltaY < 0 ? 1.12 : 0.89)}>
        <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`}>
          {floor.shapes.map((s, i) => {
            const cls = `shape shape--${s.type}${s.roomId && s.roomId === destRoomId ? " is-dest" : ""}`;
            const geo = s.pts ? <polygon className={cls} points={s.pts.map((p) => p.join(",")).join(" ")} />
              : s.d ? <path className={cls} d={s.d} />
              : <rect className={cls} x={s.x} y={s.y} width={s.w} height={s.h} rx={3} />;
            return <g key={i}>{geo}<ShapeLabel s={s} u={u} /></g>;
          })}

          {/* Existing Admin room nodes on a plan wall mark its access point. */}
          {floor.buildingId==="ADMIN" && floor.shapes.filter(s=>s.roomId && s.w).map(s=>{
            const n=byId[s.roomId.replace("ADMIN_","")];
            if(!n)return null;
            const vertical=(n.x===s.x || n.x===s.x+s.w)&&n.y>s.y&&n.y<s.y+s.h;
            const horizontal=(n.y===s.y || n.y===s.y+s.h)&&n.x>s.x&&n.x<s.x+s.w;
            return vertical||horizontal?<line key={s.roomId} x1={n.x-(horizontal?u*.42:0)} x2={n.x+(horizontal?u*.42:0)}
              y1={n.y-(vertical?u*.42:0)} y2={n.y+(vertical?u*.42:0)} stroke="#fff" strokeWidth={u*.3}/>:null;
          })}
          {pts.length > 1 && (<>
            <polyline className="route-halo" points={poly} style={{ strokeWidth: u * 0.95 }} />
            <polyline className="route" points={poly} style={{ strokeWidth: u * 0.5, strokeDasharray: `${u * 0.05} ${u * 1.05}` }} />
          </>)}

          {startNode && (!youNode || youNode.id !== startNode.id) && <circle cx={startNode.x} cy={startNode.y} r={u * 0.75} className="mk-origin" style={{ strokeWidth: u * 0.3 }} />}
          {youNode && (<g><circle cx={youNode.x} cy={youNode.y} r={u * 2.2} className="mk-pulse" />
            <circle cx={youNode.x} cy={youNode.y} r={u * 0.85} className="mk-you" style={{ strokeWidth: u * 0.32 }} /></g>)}
          {livePosition && livePosition.x != null && livePosition.y != null && (
            <g transform={`translate(${livePosition.x} ${livePosition.y})`} className="indoor-live-location" aria-label="Live indoor Wi-Fi location">
              {livePosition.uncertaintyRadius > 0 && <circle r={livePosition.uncertaintyRadius} className="indoor-live-location__uncertainty" />}
              <circle r={u * 2.2} className="mk-pulse" />
              <circle r={u * 0.9} className="mk-you" style={{ strokeWidth: u * 0.32 }} />
            </g>
          )}
          {destNode && (
            <g transform={`translate(${destNode.x} ${destNode.y}) scale(${u / 12})`} className="mk-dest">
              <path d="M0 0C-10-14-14-20-14-27a14 14 0 0128 0C14-20 10-14 0 0z" /><circle cy="-27" r="5" />
            </g>
          )}
          {transition && last && (<g>
            <circle cx={last.x} cy={last.y} r={u * 1.7} className="ring" style={{ strokeWidth: u * 0.3 }} />
            </g>)}
          {arrival && first && (<g>
            <circle cx={first.x} cy={first.y} r={u * 1.7} className="ring" style={{ strokeWidth: u * 0.3 }} />
            </g>)}
        </g>
      </svg>

      <div className="map__legend" aria-label="Map symbols">
        <span><i className="sym sym--stairs"><Icon name="stairs" size={14} /></i>Stairs</span>
        <span><i className="sym sym--lift"><Icon name="lift" size={14} /></i>Lift</span>
        {youNode && <span><i className="sym sym--you" />Preview</span>}
        <span><i className="sym sym--dest"><Icon name="pin" size={14} /></i>Destination</span>
      </div>
      <div className="map__controls">
        <button onClick={() => zoom(1.3)} aria-label="Zoom in"><Icon name="plus" /></button>
        <button onClick={() => zoom(0.77)} aria-label="Zoom out"><Icon name="minus" /></button>
        <button onClick={() => setV(fit())} aria-label="Fit route"><Icon name="fit" /></button>
      </div>
    </div>
  );
}
