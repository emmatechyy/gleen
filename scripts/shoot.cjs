
// Screenshot helper: node scripts/shoot.cjs <url> <name>
const { chromium } = require(process.env.PW_PATH || "playwright");
(async () => {
  const [url, name] = process.argv.slice(2);
  const b = await chromium.launch();
  for (const [tag, vp] of [["desktop", { width: 1440, height: 1000 }], ["mobile", { width: 390, height: 844 }]]) {
    const p = await b.newPage({ viewport: vp, deviceScaleFactor: 2 });
    await p.goto(url, { waitUntil: "networkidle" });
    await p.waitForTimeout(600);
    await p.screenshot({ path: "screenshots/" + name + "-" + tag + ".png", fullPage: true });
    await p.screenshot({ path: "screenshots/" + name + "-" + tag + "-fold.png" });
    if (tag === "mobile") { const el = await p.$(".receipt"); if (el) await el.screenshot({ path: "screenshots/" + name + "-mobile-receipt.png" }); }
    await p.close();
  }
  await b.close();
})();
