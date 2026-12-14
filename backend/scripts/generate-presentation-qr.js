import { mkdir, writeFile } from "node:fs/promises";
import QRCode from "qrcode";

const args = process.argv.slice(2);
const publicUrl = process.env.APP_PUBLIC_URL || args.find((arg) => !arg.startsWith("--"));
const accessOnly = args.includes("--access-only");
if (!publicUrl) {
  console.error("Set APP_PUBLIC_URL to the deployed HTTPS website URL before generating visitor QR codes.");
  process.exit(1);
}

let site;
try {
  site = new URL(publicUrl);
} catch {
  console.error("APP_PUBLIC_URL must be an absolute HTTPS URL.");
  process.exit(1);
}
if (site.protocol !== "https:" || ["localhost", "127.0.0.1", "::1"].includes(site.hostname)) {
  console.error("Visitor QR codes require a reachable HTTPS URL; localhost and HTTP URLs are not accepted.");
  process.exit(1);
}
site.search = "";
site.hash = "";

const output = new URL("../../qr/output/", import.meta.url);
await mkdir(output, { recursive: true });

async function writeQr(name, start = null) {
  const url = new URL(site);
  if (start) url.searchParams.set("start", start);
  const png = await QRCode.toBuffer(url.toString(), { type: "png", width: 900, margin: 3, errorCorrectionLevel: "H" });
  const svg = await QRCode.toString(url.toString(), { type: "svg", margin: 3, errorCorrectionLevel: "H" });
  await writeFile(new URL(`${name}.png`, output), png);
  await writeFile(new URL(`${name}.svg`, output), svg);
  return url.toString();
}

const accessUrl = await writeQr("CampusNav-Presentation-Access");
const escapedUrl = accessUrl.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const printable = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>CampusNav — Scan to Navigate Our Campus</title>
<style>
  *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f8eff1;color:#211b1e;font:18px system-ui,sans-serif}
  main{width:min(760px,94vw);padding:48px 28px;text-align:center;background:white;border:2px solid #761536;border-radius:20px}
  h1{margin:.2em 0;color:#761536;font-family:Cambria,Georgia,serif}h2{font-size:1.15rem;font-weight:600}
  img{width:min(62vw,420px);height:auto;margin:20px auto}.url{overflow-wrap:anywhere;color:#51434a}
  @media print{body{min-height:0;background:white}main{width:100%;border:0;border-radius:0;padding:16mm 10mm}}
</style></head>
<body><main><h1>CampusNav</h1><h2>Shri Madhwa Vadiraja Institute of Technology and Management</h2>
<img src="CampusNav-Presentation-Access.svg" alt="CampusNav access QR code">
<p><strong>Scan to Navigate Our Campus</strong></p><p class="url">${escapedUrl}</p></main></body></html>`;
await writeFile(new URL("CampusNav-Presentation-QR.html", output), printable);
if (!accessOnly) {
  for (const [label, nodeId] of [
    ["Gate-1", "O_GATE1"], ["Gate-2", "O_GATE2"],
    ["Admin-Block", "O_ADMIN"], ["Admin-Entrance", "G_ENT"],
    ["ECE-Block", "O_ECE"], ["ECE-Entrance", "ECG_ENT"],
    ["Civil-Mechanical-Block", "O_MECH"], ["Mechanical-Entrance", "MCG_ENT"],
    ["Canteen", "O_CANTEEN"], ["Library-MDAA", "O_LIBRARY"],
    ["Admin-Seminar-Hall", "G_SEM"], ["ECE-Embedded-System-Lab", "ECG_EMBLAB"],
    ["ECE-Project-Lab", "EC2_PROJECT"], ["Mechanical-HOD-Cabin", "MCG_MECHHOD"],
    ["Mechanical-C204", "MC2_C204"],
  ]) {
    await writeQr(`Checkpoint-${label}`, nodeId);
  }
}
console.log(`Generated access PNG/SVG and printable page${accessOnly ? "" : " plus 15 location QR checkpoints"} under ${new URL("../../qr/output/", import.meta.url).pathname}`);
