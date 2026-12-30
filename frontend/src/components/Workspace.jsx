import { useState } from "react";
import { Brand } from "./AppHeader";
import Logo from "./Logo";
import Icon from "./Icon";

export default function Workspace({ loc, children, map, menu, title, subtitle, onBack, expand = false }) {
  const [full, setFull] = useState(false),
    [open, setOpen] = useState(false),
    [more, setMore] = useState(false);
  const {hiddenWarning:hidden,dismissWarning:setHidden}=loc;
  const warning = loc.outside ? "Location detected. You are outside the campus navigation area." : loc.gpsMessage;
  const status =
    loc.wifiStatus === "active"
      ? "Wi-Fi active"
      : !loc.tracking
        ? "GPS off"
        : loc.fix
          ? "GPS ±" + Math.round(loc.fix.accuracy) + " m"
          : "Locating…";
  return (
    <main className={"workspace" + (full ? " immersive" : "") + (open || expand ? " expanded" : "")}>
      <header className="topline">
        <Logo size={40} />
        <Brand />
        <span className="school">SMVITM · Bantakal</span>
        <button
          className="device"
          onClick={loc.tracking ? loc.stop : loc.detect}
          title={loc.tracking ? "Stop tracking" : "Start tracking"}
        >
          <i className={loc.fix ? "on" : ""} />
          {status}
        </button>
        <button className="more" aria-label="Menu" onClick={() => setMore(!more)} aria-expanded={more}>
          <svg width="22" height="20" viewBox="0 0 24 20" stroke="currentColor" strokeWidth="2">
            <path d="M2 4h20M2 10h20M2 16h20" />
          </svg>
        </button>
        {more && (
          <div className="tools" onClick={() => setMore(false)}>
            {menu}
            <button onClick={loc.tracking ? loc.stop : loc.detect}>
              <Icon name="gps" />
              {loc.tracking ? "Stop tracking" : "Start tracking"}
            </button>
            {loc.tracking && <button onClick={loc.detect}>Retry GPS</button>}
          </div>
        )}
      </header>
      <div className="stage">
        {map}
        <button
          className="maximize"
          aria-label={full ? "Restore controls" : "Full screen map"}
          onClick={() => setFull(!full)}
        >
          <Icon name={full ? "close" : "fit"} />
        </button>
        {warning && hidden !== warning && (
          <div className="notice" role="status">
            <span>{warning}</span>
            {!loc.outside && <button onClick={loc.detect}>Retry</button>}
            <button aria-label="Dismiss" onClick={() => setHidden(warning)}>
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
      </div>
      <aside className="rail">
        <div className="rail-top">
          {onBack && (
            <button onClick={onBack} aria-label="Back to search">
              <Icon name="back" />
            </button>
          )}
          <div>
            <small>{subtitle}</small>
            <h1>{title}</h1>
          </div>
          <button
            className="expand"
            onClick={() => setOpen(!open)}
            aria-label={open ? "Collapse panel" : "Expand panel"}
            aria-expanded={open}
          >
            <Icon name={open ? "down" : "up"} />
          </button>
        </div>
        {children}
      </aside>
    </main>
  );
}
