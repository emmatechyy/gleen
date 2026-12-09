
const { chromium } = require(process.env.PW_PATH || "playwright");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = [];
  p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  await p.goto("http://localhost:3311", { waitUntil: "networkidle" });
  await (await p.$(".block")).screenshot({ path: "/tmp/gl-table.png" });
  await p.screenshot({ path: "/tmp/gl-top.png" });
  await p.selectOption("#currency", "JPY");
  await p.check("input[name=kind] >> nth=2");
  await p.waitForTimeout(400);
  await p.click(".ev-details summary");
  await p.click(".how summary");
  await (await p.$(".receipt")).screenshot({ path: "/tmp/gl-jpy.png" });
  await (await p.$("#evidence")).screenshot({ path: "/tmp/gl-ev.png" });
  console.log("amount:", await p.inputValue("#amount"), "errors:", errs.length);
  // keyboard: tab order first controls
  await p.goto("http://localhost:3311", { waitUntil: "networkidle" });
  const seq = [];
  for (let i = 0; i < 6; i++) { await p.keyboard.press("Tab"); seq.push(await p.evaluate(() => document.activeElement.id || document.activeElement.name || document.activeElement.textContent.slice(0, 20))); }
  console.log("tab:", seq.join(" > "));
  await b.close();
})();
