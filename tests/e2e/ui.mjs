// Browser test against a running server. Usage: node tests/e2e/ui.mjs [baseUrl] [screenshotDir] [adminToken]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const [base = "http://127.0.0.1:3000", shots = ".", token = "devtoken"] = process.argv.slice(2);
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? "ok  " : "FAIL"} ${msg}`); if (!cond) failed++; };
const b = await chromium.launch();
for (const [w, h, tag] of [[1280, 900, "desktop"], [390, 844, "phone"]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const noOverflow = async (what) => ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: no horizontal scroll on ${what}`);

  await p.goto(base); ok((await p.textContent("h1")).includes("Discover the People"), `${tag}: home renders`); await noOverflow("home");
  await p.screenshot({ path: `${shots}/${tag}-home.png`, fullPage: true });

  await p.fill('input[name="q"]', "Aster Aweke"); await p.press('input[name="q"]', "Enter"); await p.waitForURL(/search/);
  ok(await p.locator("article", { hasText: "Aster Aweke" }).count() > 0, `${tag}: search finds Aster Aweke`); await noOverflow("search");
  await p.screenshot({ path: `${shots}/${tag}-search.png`, fullPage: true });

  await p.goto(`${base}/people/aster-aweke`);
  ok((await p.textContent("h1")).includes("Aster Aweke"), `${tag}: profile renders`);
  ok(await p.locator("sup.cite").count() > 0, `${tag}: biography has citations`);
  ok(await p.locator("text=Reported").count() > 0, `${tag}: status labels shown`);
  ok(await p.locator('[lang="am"]').count() > 0, `${tag}: Amharic content present`);
  await noOverflow("profile"); await p.screenshot({ path: `${shots}/${tag}-profile.png`, fullPage: true });

  if (tag === "desktop") {
    await p.fill('textarea[name="message"]', "Test correction from automated UI test");
    await p.click("text=Send to editors"); await p.waitForURL(/sent=1/); ok(true, "correction submitted");
    await p.goto(`${base}/search?q=${encodeURIComponent("Pastor Sofi")}`);
    ok(await p.locator("text=No documented Ethiopian public figure").count() > 0, "Pastor Sofi: honest no-match message");
    ok(await p.locator("text=set aside").count() > 0, "Pastor Sofi: title set aside");
    await p.screenshot({ path: `${shots}/desktop-search-pastor-sofi.png`, fullPage: true });
    await p.goto(`${base}/search?q=${encodeURIComponent("Pastor Dawit")}`);
    ok(await p.locator("text=A single name is not enough").count() > 0, "Pastor Dawit: asks for father's name");
    ok(await p.locator("text=documented people match this name").count() > 0, "Pastor Dawit: ambiguity warning, nothing merged");
    await p.screenshot({ path: `${shots}/desktop-search-pastor-dawit.png`, fullPage: true });
    await p.click("text=Start research file"); await p.waitForURL(/\/research\//);
    ok((await p.textContent("h1")).trim() === "Dawit", "research file opened with title stripped");
    await p.fill('input[name="url"]', "https://www.tiktok.com/@example");
    await p.fill('textarea[name="claim"]', "Public TikTok account posting worship music (lead only)");
    await p.click("text=Add as unconfirmed evidence"); await p.waitForLoadState();
    ok(await p.locator("text=Unconfirmed").count() > 0 && await p.locator("text=low credibility").count() > 0, "research evidence is Unconfirmed + low credibility");
    const html = await p.content(); ok(html.includes('content="noindex, nofollow"'), "research file is noindex");
    await p.goto(`${base}/admin?token=${token}`);
    ok(await p.locator("text=Test correction from automated UI test").count() > 0, "admin sees the correction");
    const robots = await (await p.request.get(`${base}/robots.txt`)).text(); ok(robots.includes("Disallow: /research"), "robots hides research files");
    const sitemap = await (await p.request.get(`${base}/sitemap.xml`)).text(); ok(sitemap.includes("/people/aster-aweke") && !sitemap.includes("/research/"), "sitemap lists profiles only");
    const ld = await p.request.get(`${base}/people/aster-aweke`).then((r) => r.text()); ok(ld.includes('"@type":"Person"'), "JSON-LD present");
  }
  await p.goto(`${base}/connections`); ok((await p.textContent("h1")).includes("Connections"), `${tag}: connections page renders`); await noOverflow("connections");
  if (tag === "desktop") {
    const g = await (await p.request.get(`${base}/api/graph`)).json();
    ok(Array.isArray(g.nodes) && Array.isArray(g.edges) && g.edges.every((e) => g.nodes.some((n) => n.id === e.from) && g.nodes.some((n) => n.id === e.to)), "graph API is consistent");
    ok(!JSON.stringify(g).includes("research-"), "graph never includes research files");
    if (g.edges.length) ok(await p.locator('svg[role="img"]').count() > 0, "connections map drawn");
  }
  ok(errs.length === 0, `${tag}: no JS errors ${errs.join(" | ")}`);
  await p.close();
}
await b.close();
console.log(failed ? `${failed} FAILED` : "ALL PASSED"); process.exit(failed ? 1 : 0);
