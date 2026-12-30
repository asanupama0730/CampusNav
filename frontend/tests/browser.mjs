// Isolated browser harness. All coordinates and building overrides here are test fixtures.
import { chromium, expect } from "@playwright/test";
import { preview } from "vite";
import { roads } from "../src/utils/geography.js";
const server = await preview({ preview: { host: "127.0.0.1", port: 4178, strictPort: true } });
const browser = await chromium.launch(process.env.BROWSER_CHANNEL ? { channel: process.env.BROWSER_CHANNEL } : {});
const errors = [];
const routes = [
  ["Gate 1", "Canteen"],
  ["Gate 1", "Admin Block"],
  ["Gate 1", "Seminar Hall"],
  ["Gate 2", "Embedded System"],
  ["Gate 1", "A204"],
  ["C204", "A204"],
  ["A204", "C204"],
  ["ECE and Communication", "Civil and Mechanical Department"],
  ["A204", "Canteen"],
  ["Seminar Hall", "A204"],
];
async function pick(page, field, text) {
  await page.getByLabel("Choose " + field, { exact: true }).click();
  await page.locator(".dir input[placeholder]").fill(text);
  await page
    .locator(".pp__row b")
    .filter({ hasText: new RegExp("^" + text, "i") })
    .first()
    .click();
}
async function directions(page, text) {
  await pick(page, "destination", text);
  await page.locator(".cta").first().click();
  await expect(page.locator(".sheet__summary")).toBeVisible();
  await expect(page.locator(".sheet__head h2")).toContainText(text);
}
try {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1366, height: 820 },
  ]) {
    const page = await browser.newPage({ viewport });
    page.on("pageerror", (e) => {
      console.error(e.message);
      errors.push(e);
    });
    await page.route("https://**/*", (r) => r.abort());
    await page.addInitScript(() => {
      // Drive the real production watch callback with deterministic test events.
      let watcher;
      Object.defineProperty(navigator, "geolocation", {
        value: {
          watchPosition(cb, error) {
            watcher = cb;
            window.deny = () => error({ code: 1 });
            return 3;
          },
          clearWatch() {
            watcher = null;
          },
        },
      });
      window.feed = (latitude, longitude, accuracy = 3) =>
        watcher?.({ coords: { latitude, longitude, accuracy }, timestamp: Date.now() });
    });
    await page.goto("http://127.0.0.1:4178");
    await page.locator(".geo").waitFor();
    await page.evaluate(() => window.deny());
    await expect(page.locator(".locstat")).toContainText("denied");
    for (const [start, end] of routes) {
      await pick(page, "starting point", start);
      await directions(page, end);
      const controls = page.locator(".segment-controls");
      let visited = 0;
      do {
        if (!(await page.locator(".nav__stage polyline.route, .nav__stage polyline.campus-map__route").count()))
          await expect(page.locator(".hopfab")).toBeVisible();
        else
          await expect(
            page.locator(".nav__stage polyline.route, .nav__stage polyline.campus-map__route"),
          ).toBeVisible();
        const poly = page.locator(".nav__stage polyline.campus-map__route");
        if (await poly.count()) expect((await poly.getAttribute("points")).split(" ").length).toBeGreaterThan(1);
        expect((await page.locator(".nav__stage").boundingBox()).height).toBeGreaterThan(140);
        visited++;
        if (await controls.getByText("Next").isDisabled()) break;
        await controls.getByText("Next").click();
      } while (visited < 14);
      if (visited > 1) await controls.getByText("Previous").click();
      await page.getByLabel("Back to search").click();
      console.log(viewport.width, start, end, visited);
    }
    const [lat, lng] = roads[1][3];
    await page.route("**/demo-data/buildings.json", async (r) => {
      const response = await r.fetch(),
        json = await response.json();
      Object.assign(
        json.find((b) => b.id === "ADMIN"),
        {
          geographicEntrance: { lat, lng },
          geographicBoundary: [
            [lat, lng - 0.0002],
            [lat, lng + 0.0002],
            [lat + 0.0003, lng + 0.0002],
            [lat + 0.0003, lng - 0.0002],
          ],
        },
      );
      await r.fulfill({ response, json });
    });
    await page.reload();
    await page.locator(".geo").waitFor();
    let offset = 0;
    await page.evaluate(() => {
      const start = Date.now();
      window.advance = (t) => {
        Date.now = () => start + t;
      };
    });
    const feed = async (a, b, accuracy = 3) => {
      offset += 2500;
      await page.evaluate(
        ([a, b, t, accuracy]) => {
          window.advance(t);
          window.feed(a, b, accuracy);
        },
        [a, b, offset, accuracy],
      );
      await page.waitForTimeout(80);
    };
    await feed(12, 75);
    await expect(page.locator(".geo-caption")).toContainText("Outside campus");
    await expect(page.locator(".gps-dot")).toBeVisible();
    await page.getByRole("button",{name:"Following"}).click();
    const marker = page.locator(".gps-dot");
    const before = await marker.getAttribute("style");
    await feed(12.0001,75);
    await expect(marker).not.toHaveAttribute("style", before);
    await page.getByRole("button",{name:"Recenter"}).click();
    await page.getByText("Stop Tracking", { exact: true }).click();
    await expect(page.locator(".gps-dot")).toHaveCount(0);
    await page.getByText("Start Tracking", { exact: true }).click();
    await feed(...roads[1][4]);
    await expect(page.locator(".geo-caption")).not.toContainText("Outside campus");
    await directions(page, "A204");
    await expect(page.locator(".gps-route")).toBeVisible();
    const mode = async (m) => expect(page.locator(".journey-state")).toHaveAttribute("data-mode", m);
    await feed(lat - 0.00008, lng);
    await mode("ENTRY_PENDING");
    await feed(lat + 0.0001, lng, 40);
    await mode("LOCATION_UNCERTAIN");
    await feed(lat - 0.00008, lng);
    for (let i = 0; i < 3; i++) await feed(lat + 0.0001, lng);
    await mode("INDOOR");
    await expect(page.locator(".map__svg")).toHaveAttribute("aria-label", /Ground/i);
    await expect(page.locator("polyline.route")).toBeVisible();
    await expect(page.locator(".sheet__head h2")).toHaveText("A204");
    for (let i = 0; i < 4; i++) await feed(lat + 0.0001, lng);
    await feed(lat - 0.00012, lng);
    await mode("EXIT_PENDING");
    for (let i = 0; i < 2; i++) await feed(lat - 0.00012, lng);
    await mode("OUTDOOR");
    await expect(page.locator(".gps-dot")).toBeVisible();
    await expect(page.locator(".sheet__head h2")).toHaveText("A204");
    await page.evaluate(() =>
      window.dispatchEvent(new CustomEvent("campusnav:location", { detail: { nodeId: "G_ENT" } })),
    );
    await mode("INDOOR");
    await expect(page.locator(".map__svg")).toBeVisible();
    await expect(page.locator(".sheet__head h2")).toHaveText("A204");
    console.log("GPS, approach, entry, exit, QR and destination verified", viewport.width);
    await page.getByRole("button", { name: "Confirm exit" }).click();
    await expect(page.locator(".gps-dot")).toBeVisible();
    await page.getByRole("button", { name: /I entered/ }).click();
    await expect(page.locator(".map__svg")).toBeVisible();
    await expect(page.locator(".sheet__head h2")).toHaveText("A204");
    await page.close();
  }
  expect(errors).toEqual([]);
} finally {
  await browser.close();
  server.httpServer.close();
}
