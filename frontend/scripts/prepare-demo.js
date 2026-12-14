import { copyFile } from "node:fs/promises";
import { resolve } from "node:path";

const disabledPage = resolve("dist", "demo-disabled.html");
for (const page of ["gps-survey.html", "wifi-calibration.html"]) {
  await copyFile(disabledPage, resolve("dist", page));
}
console.log("Disabled database-backed survey tools in the static demo build.");
