import "dotenv/config";
import { chromium } from "playwright";

const GAME_LINK = process.argv[2];
if (!GAME_LINK) {
  console.error("Usage: npx tsx capture-preview.ts <gameLink>");
  process.exit(1);
}

async function capturePreview() {
  const browser = await chromium.launch({ headless: false, slowMo: 500 });
  const context = await browser.newContext({
  viewport: { width: 700, height: 900 },
  deviceScaleFactor: 2,
});
  const page = await context.newPage();

  console.log("Navigating...");
  // Vite's own dev server keeps a background connection alive (HMR's
  // websocket), which can prevent "networkidle" from ever firing —
  // "domcontentloaded" is enough, confirmed by the real page rendering
  // fully and fast once loaded.
  await page.goto(GAME_LINK, { waitUntil: "domcontentloaded" });

  console.log("Dismissing start modal...");
  await page.getByText("Start Game").click();
  await page.waitForTimeout(500); // let the modal's own exit animation finish

  console.log("Looking for the treasure box...");
  const box = page.locator(".treasure-box").first();
  await box.waitFor({ state: "visible", timeout: 15000 });

  console.log("Hovering...");
  await box.hover();
  await page.waitForTimeout(1000);

  await page.screenshot({ path: "scripts/gif-generation/treasure-box-preview.png" });

  await browser.close();
  console.log("Saved screenshot.");
}

capturePreview();