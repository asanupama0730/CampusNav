import test from "node:test";
import assert from "node:assert/strict";
import { validateWifiScan } from "../src/services/wifi.js";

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
