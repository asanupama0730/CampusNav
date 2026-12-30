import { useEffect, useMemo, useRef, useState } from "react";
import { covered, doors, progress, sitesFor, targetFor } from "../utils/geography";
import { checkpoint, transition } from "../utils/transitions";

export function useJourney(origin, to, floors, buildings, loc, accessible, preview) {
  const previousEvidence = useRef(loc.loc);
  const [from, setFrom] = useState(origin);
  const buildingFor = (p) => floors.find((f) => f.id === p.floorId)?.buildingId || null;
  const [state, setState] = useState(() => checkpoint(buildingFor(origin), origin.floorId ? Date.now() : 0));
  const [leg, setLeg] = useState(null);
  const [geographic, setGeographic] = useState(origin.source === "gps" || covered(loc.fix));
  const target = useMemo(() => targetFor(to, floors), [to, floors]);
  const next = buildingFor(to);
  const sites = useMemo(() => sitesFor(buildings), [buildings]);
  function resume(building, source = "confirmed") {
    const id = building ? doors[building][1] : doors[state.building]?.[0];
    if (!id) return;
    const floor = floors.find((f) => f.nodes.some((n) => n.id === id));
    setFrom({
      source,
      nodeId: id,
      floorId: floor?.id ?? null,
      buildingId: building,
      title: floor?.buildingName || state.building + " exit",
      subtitle: building ? "Entrance checkpoint" : "Outdoor checkpoint",
    });
    setState(checkpoint(building));
    setLeg(null);
    setGeographic(!building);
  }
  useEffect(() => {
    if (preview) return;
    const p = loc.loc;
    if (previousEvidence.current === p) return;
    previousEvidence.current = p;
    if (!p?.nodeId || !(p.source === "qr" || (p.source === "wifi" && loc.wifiStatus === "active"))) return;
    if (p.nodeId === from.nodeId && p.source === "wifi") {
      setFrom({ ...p, current: true });
      return;
    }
    setFrom({ ...p, current: p.source === "wifi" });
    setState(checkpoint(buildingFor(p)));
    setGeographic(!p.floorId && covered(loc.fix));
    setLeg(null);
  }, [loc.loc, loc.wifiStatus, preview]);
  useEffect(() => {
    if (preview) return;
    const updated = loc.outside && !state.building ? {...checkpoint(null,0),mode:"OUTSIDE_COVERAGE"} : transition(state, loc.fix, sites, next);
    if (updated.building !== state.building) {
      resume(updated.building, "automatic");
      return;
    }
    setState(updated);
    if (!state.building && !accessible && target) {
      const route = progress(leg, loc.fix, target, sites.map((s) => s.polygon).filter(Boolean));
      setLeg(route);
      if (route && !leg) setGeographic(true);
    } else setLeg(null);
  }, [loc.fix, loc.outside, sites, next, accessible, preview, target, state.building]);
  return { from, state, next, resume, leg, geographic, setGeographic };
}
