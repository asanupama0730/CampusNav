import { useEffect, useMemo, useState } from "react";
import Icon from "../components/Icon";
import AppHeader from "../components/AppHeader";
import FloorMap from "../components/FloorMap";
import FloorTabs from "../components/FloorTabs";
import RouteSheet from "../components/RouteSheet";
import OutdoorMap from "../components/OutdoorMap";
import MapStatusBanner from "../components/MapStatusBanner";
import { getOutdoorMap, getRoute } from "../services/api";

const HOP_MS = 1300;
const connector = (x) => (x.type === "lift" ? "the lift" : x.name);

/** Full-map overlay while moving between floors: shows the stairs / lift symbol and the direction. */
function HopOverlay({ hop, floors }) {
  const to = floors.find((f) => f.id === hop.toFloorId).name;
  return (
    <div className={`hop hop--${hop.type}`} role="status" aria-live="assertive">
      <div className="hop__card">
        <span className="hop__icon"><Icon name={hop.type} size={46} /><i className={`hop__arrow hop__arrow--${hop.dir}`}><Icon name={hop.dir} size={24} /></i></span>
        <b>Taking {connector(hop)} {hop.dir}</b>
        <span>to the {to}</span>
      </div>
    </div>
  );
}

export default function Navigate({ demoMode, floors, outdoor: initialOutdoor, from, to, accessible, onAccessible, onBack }) {
  const [route, setRoute] = useState(null);
  const [status, setStatus] = useState("loading");
  const [floorId, setFloorId] = useState(from.floorId);
  const [segmentIndex, setSegmentIndex] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [hop, setHop] = useState(null);
  const [sim, setSim] = useState(null);
  const [outdoor, setOutdoor] = useState(initialOutdoor);

  const nodeMap = useMemo(() => Object.fromEntries([
    ...floors.flatMap((f) => f.nodes),
    ...(outdoor?.nodes ?? []).map((n) => ({ ...n, floorId: null })),
  ].map((n) => [n.id, n])), [floors, outdoor]);

  useEffect(() => {
    if (!outdoor) getOutdoorMap().then(setOutdoor).catch(() => {});
  }, [outdoor]);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading"); setSim(null); setHop(null);
    getRoute({ startNodeId: from.nodeId, endNodeId: to.nodeId, accessible })
      .then((r) => {
        if (cancelled) return;
        if (!r.found) { setRoute(null); setStatus("noroute"); return; }
        setRoute(r); setStatus("ready"); setSegmentIndex(0); setFloorId(r.segments[0].floorId ?? null);
      })
      .catch(() => !cancelled && setStatus("error"));
    return () => { cancelled = true; };
  }, [from.nodeId, to.nodeId, accessible, attempt]);

  // show the symbol, then bring up the next floor's map
  const hopTo = (exit, after) => {
    setHop(exit);
    setTimeout(() => {
      const next = route?.segments.findIndex((item) => item.floorId === exit.toFloorId) ?? -1;
      if (next >= 0) setSegmentIndex(next);
      setFloorId(exit.toFloorId);
      setHop(null);
      after?.();
    }, HOP_MS);
  };

  // This is a simulated route preview; it does not use or change live location tracking.
  useEffect(() => {
    if (sim == null || !route || hop) return;
    if (sim >= route.nodeIds.length - 1) { const t = setTimeout(() => setSim(null), 1800); return () => clearTimeout(t); }
    const cur = nodeMap[route.nodeIds[sim]], nxt = nodeMap[route.nodeIds[sim + 1]];
    const t = setTimeout(() => {
      const currentIndex = route.segments.findIndex((item) => item.nodeIds.includes(cur.id));
      const nextIndex = route.segments.findIndex((item) => item.nodeIds.includes(nxt.id));
      if (nextIndex !== currentIndex && nextIndex >= 0) {
        const transition = route.segments[currentIndex]?.exit;
        if (transition && ["stairs", "lift"].includes(transition.type)) {
          hopTo({ ...transition, toFloorId: route.segments[nextIndex].floorId }, () => setSim((i) => i + 1));
        } else {
          setSegmentIndex(nextIndex);
          setFloorId(route.segments[nextIndex].floorId);
          setSim((i) => i + 1);
        }
      } else setSim(sim + 1);
    }, sim === 0 ? 500 : 520);
    return () => clearTimeout(t);
  }, [sim, route, hop]); // eslint-disable-line

  const toggleSim = () => {
    if (sim != null) return setSim(null);
    const firstIndex = route.segments.findIndex((item) => item.nodeIds.includes(route.nodeIds[0]));
    setSegmentIndex(firstIndex);
    setFloorId(route.segments[firstIndex].floorId);
    setSim(0);
  };

  const selectSegment = (index) => {
    if (!route?.segments[index]) return;
    setSim(null);
    setSegmentIndex(index);
    setFloorId(route.segments[index].floorId);
  };
  const selectFloor = (id) => {
    const index = route?.segments.findIndex((item) => item.floorId === id) ?? -1;
    setSim(null);
    setSegmentIndex(index >= 0 ? index : null);
    setFloorId(id);
  };
  const floor = floors.find((f) => f.id === floorId) ?? null;
  const segIndex = segmentIndex ?? -1;
  const segment = segIndex >= 0 ? route?.segments[segIndex] ?? null : null;
  const prevFloorId = segIndex > 0 ? route.segments[segIndex - 1]?.floorId : null;
  const prevFloor = segment?.entry && prevFloorId ? floors.find((f) => f.id === prevFloorId)?.name : null;
  const startNode = nodeMap[from.nodeId], destNode = nodeMap[to.nodeId];
  const youRaw = sim != null && route ? nodeMap[route.nodeIds[sim]] : from.current ? startNode : null;
  const youNode = youRaw?.floorId === floorId ? youRaw : null;
  const exit = ["stairs", "lift"].includes(segment?.exit?.type) ? segment.exit : null;
  const outdoorRouteNodeIds = route?.nodeIds.filter((id) => nodeMap[id]?.floorId == null) ?? [];
  const outdoorStartNodeId = outdoorRouteNodeIds[0] ?? null;
  const outdoorEndNodeId = outdoorRouteNodeIds[outdoorRouteNodeIds.length - 1] ?? null;

  return (
    <div className="nav">
      <AppHeader left={<button className="icon-btn icon-btn--glass" onClick={onBack} aria-label="Back to search"><Icon name="back" /></button>} />
      {demoMode && <MapStatusBanner />}
      <div className="routebar">
        <span className="routebar__rail"><Icon name={from.current ? "myLocation" : "originDot"} size={18} /><i /><Icon name="pin" size={18} /></span>
        <span className="routebar__txt">
          <span><b>{from.current ? "Your location" : from.title}</b><small>{from.subtitle}</small></span>
          <span><b>{to.title}</b><small>{to.subtitle}</small></span>
        </span>
      </div>
      <div className="nav__tabs"><FloorTabs floors={floors} active={floorId} onChange={selectFloor} marked={route?.segments.map((s) => s.floorId).filter(Boolean)} /></div>

      <div className="nav__stage">
        {floor ? <FloorMap floor={floor} segment={segment} destRoomId={to.roomId}
          transition={exit ? `${exit.type === "lift" ? "Lift" : exit.name} ${exit.dir === "up" ? "▲" : "▼"} ${floors.find((f) => f.id === exit.toFloorId).name.replace(" floor", "")}` : null}
          arrival={prevFloor ? `Arrive from ${prevFloor}` : null}
          startNode={startNode.floorId === floorId ? startNode : null} youNode={youNode}
          destNode={destNode.floorId === floorId ? destNode : null} />
          : <OutdoorMap map={outdoor} routeNodeIds={segment?.nodeIds ?? []} currentNodeId={youNode?.id ?? null}
            routeStartNodeId={outdoorStartNodeId} routeEndNodeId={outdoorEndNodeId}
            className="campus-map--navigation" />}
        {exit && !hop && (
          <button className={`hopfab hopfab--${exit.type}`} onClick={() => hopTo(exit)}>
            <Icon name={exit.type} size={22} />
            <span><small>{connector(exit) === "the lift" ? "Take the lift" : `Take ${exit.name}`} {exit.dir}</small>Go to {floors.find((f) => f.id === exit.toFloorId).name}</span>
            <Icon name={exit.dir} size={20} />
          </button>
        )}
        {hop && <HopOverlay hop={hop} floors={floors} />}
      </div>

      <RouteSheet floors={floors} dest={to} route={route} status={status} accessible={accessible}
        activeSegmentIndex={segIndex} liveTracking={from.current} onAccessible={onAccessible}
        onStep={(step) => {
          const index = route?.segments.findIndex((item) => item.nodeIds.includes(step.nodeId)) ?? -1;
          if (index >= 0) selectSegment(index);
          else selectFloor(step.floorId);
        }}
        onSegmentChange={selectSegment} onClose={onBack} onRetry={() => setAttempt((a) => a + 1)}
        onSim={toggleSim} simulating={sim != null} />
    </div>
  );
}
