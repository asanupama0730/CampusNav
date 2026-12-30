import { useState } from "react";
import Icon from "./Icon";
import { minutes } from "../utils/format";

const ICON = {
  start: "pin",
  walk: "walk",
  left: "turnLeft",
  right: "turnRight",
  stairs: "stairs",
  lift: "lift",
  building_exit: "pin",
  end: "pin",
};

function StepIcon({ s }) {
  return (
    <span className={`steps__ic steps__ic--${s.type}`}>
      <Icon name={ICON[s.type]} size={20} />
      {s.dir && (
        <i className="steps__dir">
          <Icon name={s.dir} size={11} />
        </i>
      )}
    </span>
  );
}

function segmentTitle(segment, floors) {
  if (segment.floorId == null) return "Campus map";
  return floors.find((floor) => floor.id === segment.floorId)?.name || segment.floorId;
}

/** Bottom sheet: summary, step-free toggle, step-by-step directions. */
export default function RouteSheet({
  roadOnly,
  approach,
  floors,
  dest,
  route,
  status,
  accessible,
  onAccessible,
  onStep,
  onRetry,
  simulating,
}) {
  const [open, setOpen] = useState(false);

  return (
    <section className="sheet" aria-live="polite">
      {approach && <p className="approach">{approach}</p>}
      <label className="chip-toggle">
        <input type="checkbox" checked={accessible} onChange={(e) => onAccessible(e.target.checked)} />
        <Icon name="access" size={18} /> Step-free route (lift only)
      </label>

      {status === "loading" && (
        <p className="state">
          <span className="spinner" /> Finding the shortest path…
        </p>
      )}
      {status === "error" && (
        <div className="state state--error">
          <p>We couldn’t reach the route service.</p>
          <button className="btn btn--ghost" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}
      {status === "noroute" && (
        <div className="state state--error">
          <p>
            {accessible
              ? "No step-free route to this room. Turn off the step-free option to see the stairs route, or ask at the office."
              : "No walkable route from your start point. Choose another starting point."}
          </p>
        </div>
      )}

      {status === "ready" && route && roadOnly && (
        <p className="state">The mapped approach stops at the road. Confirm the entrance on site.</p>
      )}
      {status === "ready" && route && !roadOnly && (
        <>
          <div className="sheet__summary">
            <b>
              {route.distanceEstimated ? "≈ " : ""}
              {route.distance} m
            </b>
            <span>
              {route.distanceEstimated ? "estimated · " : ""}about {minutes(route.distance)} min
            </span>
          </div>

          <details className="route-segments" aria-label="Route segment distances">
            <summary>Journey breakdown</summary>
            {route.segments.map((segment, index) => (
              <div className="route-segments__row" key={`${segment.floorId ?? "campus"}-${index}`}>
                <span>{segmentTitle(segment, floors)}</span>
                <b>
                  {segment.distanceEstimated ? "≈ " : ""}
                  {segment.distance} m{segment.distanceEstimated ? " (estimate)" : ""}
                </b>
              </div>
            ))}
          </details>

          {simulating && (
            <p className="state">
              Automatic map transitions are simulated route preview, not GPS-based live tracking.
            </p>
          )}
          <button className="sheet__toggle" onClick={() => setOpen(!open)}>
            {open ? "Hide" : "Show"} directions{" "}
            <span className={open ? "flip" : ""}>
              <Icon name="chevron" size={18} />
            </span>
          </button>
          {open && (
            <ol className="steps">
              {route.steps.map((s, i) => (
                <li key={i}>
                  <button className={`steps__row steps__row--${s.type}`} onClick={() => onStep(s)}>
                    <StepIcon s={s} />
                    <span>{s.type === "end" ? "Destination: " + dest.title : s.text}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
