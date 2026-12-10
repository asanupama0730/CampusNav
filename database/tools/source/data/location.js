// How CampusNav works out "where am I".
// BEACONS: ILLUSTRATIVE ids -> graph nodes. Replace with the real beacon ids once installed and surveyed (Member 4).
export const BEACONS = {
  "BLE-G-ENTRY": "G_HB", "BLE-G-LIFT": "G_HL", "BLE-G-CORR1": "G_C1b",
  "BLE-F1-JUNCTION": "F1_JA", "BLE-F1-CORR4": "F1_K2",
  "BLE-F2-CSE": "F2_O1", "BLE-F2-CORR9": "F2_M2",
  "BLE-F3-DS": "F3_W0", "BLE-F3-CORR12": "F3_E2",
  "BLE-B-AIML": "B_X0", "BLE-B-CORR17": "B_U2",
};
// GPS is only used outdoors: when the phone is within radiusM of the main entrance we place the user at the entrance.
// Set entrance to the surveyed point, e.g. { lat: 00.0000, lng: 00.0000 } (or VITE_ENTRANCE_LAT / VITE_ENTRANCE_LNG).
export const GEO = { entrance: null, radiusM: 40, maxAccuracyM: 50 };
