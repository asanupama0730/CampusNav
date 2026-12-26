import test from "node:test";
import assert from "node:assert/strict";
import { estimateWifiPosition, smoothWifiPosition, validateWifiScan } from "../src/services/wifi.js";

test("Wi-Fi scan validation accepts real RSSI shapes", () => {
  assert.equal(validateWifiScan([
    { bssid: "AA:BB:CC:DD:EE:FF", rssi: -55, frequency: 2412 },
  ]).valid, true);
});

test("Wi-Fi scan validation rejects malformed BSSIDs and RSSI", () => {
  assert.equal(validateWifiScan([{ bssid: "not-a-bssid", rssi: -55 }]).valid, false);
  assert.equal(validateWifiScan([{ bssid: "AA:BB:CC:DD:EE:FF", rssi: -200 }]).valid, false);
  assert.equal(validateWifiScan([]).valid, false);
});

test("live Wi-Fi scans require fresh timestamps", () => {
  const now = Date.now();
  const scan = [{ bssid: "AA:BB:CC:DD:EE:FF", rssi: -55, timestamp: now }];
  assert.equal(validateWifiScan(scan, { now, requireTimestamp: true }).valid, true);
  assert.equal(validateWifiScan([{ ...scan[0], timestamp: now - 46000 }], { now, requireTimestamp: true }).reason, "stale-wifi-scan");
  assert.equal(validateWifiScan([{ ...scan[0], timestamp: now + 6000 }], { now, requireTimestamp: true }).reason, "stale-wifi-scan");
  assert.equal(validateWifiScan([{ bssid: scan[0].bssid, rssi: scan[0].rssi }], { now, requireTimestamp: true }).reason, "timestamp-required");
});

test("fingerprint matching needs multiple shared access points and selects a floor", () => {
  const references = [
    {
      referenceId: "near", buildingId: "ADMIN", buildingName: "Admin Block",
      floorId: "G", floorName: "Ground floor", nodeId: "G_ENT", x: 100, y: 200,
      signals: new Map([
        ["aa:bb:cc:dd:ee:01", -50],
        ["aa:bb:cc:dd:ee:02", -60],
        ["aa:bb:cc:dd:ee:03", -70],
      ]),
    },
    {
      referenceId: "nearby", buildingId: "ADMIN", buildingName: "Admin Block",
      floorId: "G", floorName: "Ground floor", nodeId: "G_SEM", x: 110, y: 200,
      signals: new Map([
        ["aa:bb:cc:dd:ee:01", -53],
        ["aa:bb:cc:dd:ee:02", -63],
        ["aa:bb:cc:dd:ee:03", -73],
      ]),
    },
  ];
  const result = estimateWifiPosition(references, [
    { bssid: "AA:BB:CC:DD:EE:01", rssi: -51 },
    { bssid: "AA:BB:CC:DD:EE:02", rssi: -61 },
    { bssid: "AA:BB:CC:DD:EE:03", rssi: -71 },
  ]);
  assert.equal(result.status, "resolved");
  assert.equal(result.floorId, "G");
  assert.ok(result.indoorPosition.x >= 100 && result.indoorPosition.x <= 110);
  assert.ok(result.uncertaintyRadius > 0);

  const oneAccessPoint = estimateWifiPosition(references, [
    { bssid: "AA:BB:CC:DD:EE:01", rssi: -51 },
  ]);
  assert.equal(oneAccessPoint.status, "unknown");
});

test("indoor smoothing only blends positions within the same building and floor", () => {
  const previous = {
    status: "resolved", buildingId: "ADMIN", floorId: "G",
    indoorPosition: { x: 10, y: 20 },
  };
  const next = {
    status: "resolved", buildingId: "ADMIN", floorId: "G",
    indoorPosition: { x: 20, y: 30 },
  };
  assert.deepEqual(smoothWifiPosition(next, previous).indoorPosition, { x: 13.5, y: 23.5 });
  assert.equal(smoothWifiPosition({ ...next, floorId: "F1" }, previous).indoorPosition.x, 20);
});
