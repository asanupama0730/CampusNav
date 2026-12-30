import { useState, useMemo, useEffect } from "react";
import FloorMap from "../components/FloorMap";
import OutdoorMap from "../components/OutdoorMap";
import AppHeader from "../components/AppHeader";
export default function Tools({ loc, floors, outdoor, demoMode, onBack }) {
  const [pairId, setPairId] = useState(() => sessionStorage.getItem("campusnav-wifi-session") || "");
  const [pairToken, setPairToken] = useState(() => sessionStorage.getItem("campusnav-wifi-token") || "");
  const [wifiError, setWifiError] = useState("");
  const [wifiConsent, setWifiConsent] = useState(false);
  const [simulationMode, setSimulationMode] = useState("stopped");
  const [simulationBuildingId, setSimulationBuildingId] = useState("");
  const [simulationFloorId, setSimulationFloorId] = useState("");
  const [simulationNodeId, setSimulationNodeId] = useState("");
  const indoorFloors = useMemo(
    () => floors.filter((floor) => floor.buildingId && floor.buildingId !== "CAMPUS"),
    [floors],
  );
  const simulationBuildings = useMemo(
    () => [
      ...new Map(
        indoorFloors.map((floor) => [
          floor.buildingId,
          { id: floor.buildingId, name: floor.buildingName || floor.buildingId },
        ]),
      ).values(),
    ],
    [indoorFloors],
  );
  const simulationFloors = useMemo(
    () => indoorFloors.filter((floor) => floor.buildingId === simulationBuildingId),
    [indoorFloors, simulationBuildingId],
  );
  const simulationFloor =
    simulationFloors.find((floor) => floor.id === simulationFloorId) || simulationFloors[0] || null;
  const simulationNode =
    simulationFloor?.nodes.find((node) => node.id === simulationNodeId) || simulationFloor?.nodes[0] || null;
  useEffect(() => {
    if (!simulationBuildings.some((building) => building.id === simulationBuildingId)) {
      setSimulationBuildingId(simulationBuildings[0]?.id || "");
    }
  }, [simulationBuildings, simulationBuildingId]);
  useEffect(() => {
    if (!simulationFloors.some((floor) => floor.id === simulationFloorId)) {
      setSimulationFloorId(simulationFloors[0]?.id || "");
    }
  }, [simulationFloors, simulationFloorId]);
  useEffect(() => {
    if (!simulationFloor?.nodes.some((node) => node.id === simulationNodeId)) {
      setSimulationNodeId(simulationFloor?.nodes[0]?.id || "");
    }
  }, [simulationFloor, simulationNodeId]);
  const connectWifi = () => {
    if (!wifiConsent) {
      setWifiError("Consent is required before connecting the Wi-Fi scanner.");
      return;
    }
    try {
      if (!loc.tracking) loc.detect();
      loc.connectWifi(pairId.trim(), pairToken.trim());
      setWifiError("");
    } catch (e) {
      setWifiError(e.message);
    }
  };
  return (
    <>
      <AppHeader
        right={
          <button className="btn" onClick={onBack}>
            Back
          </button>
        }
      />
      <main className="page">
        {demoMode ? (
          <section className="tracking-tools" aria-label="Indoor Wi-Fi positioning disabled">
            <h2 className="section-title">Indoor Wi-Fi positioning is unavailable</h2>
            <p>
              Indoor Wi-Fi location is unavailable until a scanner is connected and campus fingerprints are
              collected. Browser location uses GPS and device/network positioning where supported.
            </p>
          </section>
        ) : (
          <section className="tracking-tools" aria-label="Indoor Wi-Fi pairing">
            <h2 className="section-title">Indoor Wi-Fi positioning</h2>
            <p>
              Pair the Android scanner with a temporary session. Positioning remains uncalibrated until real campus
              fingerprints are collected.
            </p>
            <label>
              Session ID
              <input value={pairId} onChange={(e) => setPairId(e.target.value)} autoComplete="off" />
            </label>
            <label>
              Temporary pairing token
              <input
                type="password"
                value={pairToken}
                onChange={(e) => setPairToken(e.target.value)}
                autoComplete="off"
              />
            </label>
            <label className="tracking-tools__consent">
              <input type="checkbox" checked={wifiConsent} onChange={(e) => setWifiConsent(e.target.checked)} />I
              consent to live Wi-Fi RSSI scans being sent for this session. No location history is stored.
            </label>
            <p className="note">
              Browsers cannot scan nearby Wi-Fi. Use the supported Android companion; connection to a Wi-Fi network
              is not used as location evidence.
            </p>
            <div className="tracking-tools__actions">
              <button className="btn btn--ghost" onClick={connectWifi} disabled={!wifiConsent}>
                Connect scanner updates
              </button>
              <button
                className="btn btn--ghost"
                onClick={() => {
                  loc.stop();
                  setPairId("");
                  setPairToken("");
                  setWifiConsent(false);
                  sessionStorage.removeItem("campusnav-wifi-session");
                  sessionStorage.removeItem("campusnav-wifi-token");
                }}
              >
                Disconnect all tracking
              </button>
            </div>
            {wifiError && <p className="state state--error">{wifiError}</p>}
            {loc.wifiStatus === "unavailable" && (
              <p className="state state--error">
                Indoor Position Unavailable. Check the scanner, boundary survey, and Wi-Fi calibration.
              </p>
            )}
          </section>
        )}

        <section
          className="tracking-tools tracking-tools--simulation"
          aria-label="Demo-only map switching simulation"
        >
          <h2 className="section-title">Indoor tracking simulation (demo only)</h2>
          <p>
            This separate simulation uses the saved building layouts and navigation nodes. It does not scan Wi-Fi
            or GPS, create readings, or change real tracking.
          </p>
          <label>
            Simulated building
            <select
              value={simulationBuildingId}
              onChange={(event) => {
                setSimulationBuildingId(event.target.value);
                setSimulationFloorId("");
                setSimulationNodeId("");
              }}
            >
              {simulationBuildings.map((building) => (
                <option key={building.id} value={building.id}>
                  {building.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Simulated floor
            <select
              value={simulationFloor?.id || ""}
              onChange={(event) => {
                setSimulationFloorId(event.target.value);
                setSimulationNodeId("");
              }}
              disabled={!simulationFloors.length}
            >
              {simulationFloors.map((floor) => (
                <option key={floor.id} value={floor.id}>
                  {floor.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Simulated position
            <select
              value={simulationNode?.id || ""}
              onChange={(event) => setSimulationNodeId(event.target.value)}
              disabled={!simulationFloor?.nodes.length}
            >
              {(simulationFloor?.nodes || []).map((node) => (
                <option key={node.id} value={node.id}>
                  {node.name || node.id}
                </option>
              ))}
            </select>
          </label>
          <div className="tracking-tools__actions">
            {simulationMode === "stopped" ? (
              <button
                className="btn btn--ghost"
                onClick={() => setSimulationMode("outdoor")}
                disabled={!simulationFloor || !simulationNode}
              >
                Start map-switch simulation
              </button>
            ) : (
              <>
                <button
                  className="btn btn--ghost"
                  onClick={() => setSimulationMode("indoor")}
                  disabled={!simulationFloor || !simulationNode}
                >
                  Simulate building entry
                </button>
                <button className="btn btn--ghost" onClick={() => setSimulationMode("outdoor")}>
                  Simulate building exit
                </button>
                <button className="btn btn--ghost" onClick={() => setSimulationMode("stopped")}>
                  Stop simulation
                </button>
              </>
            )}
          </div>
          {simulationMode !== "stopped" && (
            <>
              <p className="tracking-banner tracking-banner--simulation" role="status" aria-live="polite">
                SIMULATION ONLY —{" "}
                {simulationMode === "indoor"
                  ? `${simulationFloor?.buildingName || simulationBuildingId} · ${simulationFloor?.name} · ${simulationNode?.name || simulationNode?.id}`
                  : "Outdoor campus map"}
              </p>
              <div className="home-floor-map">
                {simulationMode === "indoor" && simulationFloor && simulationNode ? (
                  <FloorMap
                    key={simulationFloor.id}
                    floor={simulationFloor}
                    segment={null}
                    startNode={null}
                    youNode={simulationNode}
                    destNode={null}
                  />
                ) : (
                  <OutdoorMap map={outdoor} />
                )}
              </div>
            </>
          )}
        </section>
      </main>
    </>
  );
}
