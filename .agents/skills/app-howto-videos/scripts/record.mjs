// Records screen takes of a web app by capturing the page itself (Chrome screencast through Playwright).
// No screen recording permission, no visible window, repeatable.
//
//   node record.mjs takes.json [take ...] [--out DIR] [--dry] [--headed]
//
// takes.json is written by plan.py (or by hand): { "settings": {...}, "takes": { name: { url, len, steps: [...] } } }
// Each step: { at: seconds from take start, do: hover|click|type|key|scroll|goto|wait, sel, text, key, dy, url, zoom, name }
// Output per take: DIR/<take>.mp4, DIR/<take>.marks.json (what happened when, with element boxes), DIR/<take>.sheet.jpg
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const opt = (n, d) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d);
const positional = argv.filter((a, i) => !a.startsWith("--") && argv[i - 1] !== "--out");
if (!positional.length) {
  console.error("usage: node record.mjs takes.json [take ...] [--out DIR] [--dry] [--headed]");
  process.exit(2);
}
const file = path.resolve(positional[0]);
const wanted = positional.slice(1);
const cfg = JSON.parse(fs.readFileSync(file, "utf8"));
const settings = cfg.settings ?? {};
const base = path.dirname(file);
const OUT = path.resolve(opt("--out", path.join(base, "takes")));
fs.mkdirSync(OUT, { recursive: true });
const [vw, vh] = settings.viewport ?? [1600, 900];
const scale = settings.scale ?? 2;

// Playwright comes from the project that owns the app, from this folder, or from PLAYWRIGHT_DIR.
function loadPlaywright() {
  const dirs = [process.env.PLAYWRIGHT_DIR, process.cwd(), base, path.dirname(new URL(import.meta.url).pathname)].filter(Boolean);
  for (const dir of dirs) {
    const req = createRequire(path.join(path.resolve(dir), "noop.js"));
    for (const name of ["playwright", "@playwright/test", "playwright-core"]) {
      try { return req(name); } catch {}
    }
  }
  console.error("Playwright not found. Run `npm i -D playwright && npx playwright install chromium` in this folder,\nor set PLAYWRIGHT_DIR to a folder whose node_modules has it.");
  process.exit(2);
}
const { chromium } = loadPlaywright();

// Optional hooks module: export async function prepare({ page, context, take, name }) {...} runs before the camera starts.
const hooks = settings.hooks ? await import(pathToFileURL(path.resolve(base, settings.hooks)).href) : {};

// A headless page has no mouse pointer, so the page draws one. Also hides whatever settings.hide lists.
const overlay = (hide) => {
  const install = () => {
    if (document.getElementById("__cursor")) return;
    const style = document.createElement("style");
    style.textContent = `
      ${hide ? hide + "{display:none!important}" : ""}
      #__cursor{position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;
        background:rgba(20,20,20,.18);border:2px solid rgba(20,20,20,.75);z-index:2147483647;pointer-events:none;transition:transform .12s ease}
      #__cursor.down{transform:scale(.7)}
      .__ripple{position:fixed;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:2px solid rgba(0,120,90,.9);
        z-index:2147483646;pointer-events:none;animation:__r .55s ease-out forwards}
      @keyframes __r{to{transform:scale(3.4);opacity:0}}`;
    document.head.appendChild(style);
    const c = document.createElement("div");
    c.id = "__cursor";
    c.style.transform = "translate(-100px,-100px)";
    document.body.appendChild(c);
    let x = -100, y = -100;
    addEventListener("mousemove", (e) => { x = e.clientX; y = e.clientY; c.style.left = x + "px"; c.style.top = y + "px"; c.style.transform = ""; }, true);
    addEventListener("mousedown", () => {
      c.classList.add("down");
      const r = document.createElement("div"); r.className = "__ripple"; r.style.left = x + "px"; r.style.top = y + "px";
      document.body.appendChild(r); setTimeout(() => r.remove(), 600);
    }, true);
    addEventListener("mouseup", () => c.classList.remove("down"), true);
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", install); else install();
};

function camera(context, page, name) {
  const dir = path.join(OUT, name + "-frames");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const frames = [];
  let cdp, t0;
  return {
    async start() {
      cdp = await context.newCDPSession(page);
      cdp.on("Page.screencastFrame", async (f) => {
        const jpg = path.join(dir, `${String(frames.length).padStart(5, "0")}.jpg`);
        frames.push({ jpg, ts: f.metadata.timestamp });
        fs.writeFileSync(jpg, Buffer.from(f.data, "base64"));
        // Chrome stops sending frames until each one is acknowledged.
        await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
      });
      await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: vw * scale, maxHeight: vh * scale, everyNthFrame: 1 });
      t0 = Date.now() / 1000;
      return t0;
    },
    async stop(len) {
      await cdp.send("Page.stopScreencast").catch(() => {});
      await new Promise((r) => setTimeout(r, 400));
      if (!frames.length) throw new Error("no frames captured");
      // Chrome sends a frame only when the page changes, so each frame is shown until the next one arrives.
      const lines = [`file '${frames[0].jpg}'`, `duration ${Math.max(0.001, frames[0].ts - t0).toFixed(4)}`];
      for (let i = 0; i < frames.length; i++) {
        const next = i + 1 < frames.length ? frames[i + 1].ts : Math.max(frames[i].ts + 0.05, t0 + len);
        lines.push(`file '${frames[i].jpg}'`, `duration ${Math.max(0.001, next - frames[i].ts).toFixed(4)}`);
      }
      lines.push(`file '${frames[frames.length - 1].jpg}'`);
      const list = path.join(OUT, `${name}.concat.txt`);
      fs.writeFileSync(list, lines.join("\n"));
      const mp4 = path.join(OUT, `${name}.mp4`);
      execFileSync("ffmpeg", ["-nostdin", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list, "-vf", "fps=30,format=yuv420p",
        "-t", String(len), "-c:v", "libx264", "-crf", "14", "-preset", "slow", mp4]);
      // Six frames on one sheet, for a quick look at what the take shows.
      execFileSync("ffmpeg", ["-nostdin", "-y", "-v", "error", "-i", mp4, "-vf", `fps=${(6 / len).toFixed(4)},scale=800:-1,tile=3x2`, "-frames:v", "1", path.join(OUT, `${name}.sheet.jpg`)]);
      fs.rmSync(dir, { recursive: true, force: true });
      fs.rmSync(list, { force: true });
      return frames.length;
    },
  };
}

function actions(page, marks, now) {
  let mx = vw - 100, my = vh - 40;
  const loc = (s) => page.locator(s.sel).first();
  // Fail fast with a clear message when a selector matches nothing visible.
  const need = async (s) => {
    try { await loc(s).waitFor({ state: "visible", timeout: s.timeout ?? 4000 }); }
    catch { throw new Error(`nothing visible matches ${s.sel}`); }
  };
  const glide = async (x, y) => {
    const n = 18;
    for (let i = 1; i <= n; i++) {
      const k = 1 - Math.pow(1 - i / n, 3);
      await page.mouse.move(mx + (x - mx) * k, my + (y - my) * k);
      await page.waitForTimeout(14);
    }
    mx = x; my = y;
  };
  const moveTo = async (s, click = false) => {
    const l = loc(s);
    await l.scrollIntoViewIfNeeded().catch(() => {});
    const b = await l.boundingBox();
    if (!b) throw new Error("element not visible");
    await glide(b.x + b.width / 2, b.y + b.height / 2);
    if (click) { await page.waitForTimeout(80); await page.mouse.down(); await page.waitForTimeout(70); await page.mouse.up(); }
  };
  const mark = async (s, withBox = true) => {
    const b = withBox && s.sel ? await loc(s).boundingBox().catch(() => null) : null;
    marks.push({ at: Number(now().toFixed(3)), name: s.name ?? s.sel ?? s.key ?? s.do, do: s.do, zoom: !!s.zoom,
      box: b ? [b.x, b.y, b.width, b.height].map((v) => Math.round(v)) : null });
  };
  return {
    start: async () => { await page.mouse.move(mx, my); },
    hover: async (s) => { await need(s); await moveTo(s); await mark(s); },
    click: async (s) => { await need(s); await loc(s).scrollIntoViewIfNeeded().catch(() => {}); await mark(s); await moveTo(s, true); },
    type: async (s) => {
      await need(s);
      await moveTo(s, true);
      if (s.clear) await page.keyboard.press(process.platform === "darwin" ? "Meta+A" : "Control+A");
      await mark(s);
      await page.keyboard.type(s.text ?? "", { delay: s.delay ?? 45 });
    },
    key: async (s) => { await mark(s, false); await page.keyboard.press(s.key); },
    scroll: async (s) => { await mark(s, false); const n = 12; for (let i = 0; i < n; i++) { await page.mouse.wheel(0, (s.dy ?? 400) / n); await page.waitForTimeout(25); } },
    goto: async (s) => { await mark(s, false); await page.goto(s.url); },
    wait: async (s) => { if (s.sel) await need(s); await mark(s); },
  };
}

// The flag makes the screencast deliver frames at the full pixel size (viewport x scale).
const browser = await chromium.launch({ headless: !flag("--headed"), args: [`--force-device-scale-factor=${scale}`] });
let failed = 0;

async function run(name, take) {
  const steps = flag("--dry") ? take.steps.map((s, i) => ({ ...s, at: 1.2 + i * 1.5 })) : take.steps;
  const len = flag("--dry") ? 1.2 + steps.length * 1.5 + 2 : take.len;
  const state = take.storageState ?? settings.storageState;
  const context = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: scale,
    storageState: state ? path.resolve(base, state) : undefined, locale: settings.locale });
  await context.addInitScript(overlay, (settings.hide ?? []).join(","));
  for (const glob of settings.block ?? []) await context.route(glob, (r) => r.abort());
  const page = await context.newPage();
  // A link that opens a new tab would leave the recorded page behind, so extra tabs are closed.
  context.on("page", (p) => { if (p !== page) p.close().catch(() => {}); });
  page.setDefaultTimeout(15000);
  // A url without a scheme is a file next to takes.json.
  if (take.url) await page.goto(/^[a-z][a-z0-9+.-]*:/i.test(take.url) ? take.url : pathToFileURL(path.resolve(base, take.url.split("#")[0])).href + (take.url.includes("#") ? "#" + take.url.split("#")[1] : ""));
  if (hooks.prepare) await hooks.prepare({ page, context, take, name });
  if (take.waitFor) await page.locator(take.waitFor).first().waitFor();
  await page.waitForTimeout(1200);
  const marks = [];
  const cam = camera(context, page, name);
  const t0 = await cam.start();
  const act = actions(page, marks, () => Date.now() / 1000 - t0);
  await act.start();
  for (const s of steps) {
    const w = t0 + s.at - Date.now() / 1000;
    if (w > 0) await page.waitForTimeout(w * 1000);
    else if (w < -0.3) console.warn(`  ${name}: "${s.name ?? s.sel ?? s.do}" started ${(-w).toFixed(2)}s late (the step before it took too long)`);
    try { await act[s.do](s); } catch (e) { failed++; console.error(`  ! ${name}: ${s.do} ${s.sel ?? ""} failed: ${e.message.split("\n")[0]}`); }
  }
  const w = t0 + len - Date.now() / 1000;
  if (w > 0) await page.waitForTimeout(w * 1000);
  const n = await cam.stop(len);
  fs.writeFileSync(path.join(OUT, `${name}.marks.json`), JSON.stringify(marks, null, 1));
  await context.close();
  console.log(`saved ${name}: ${len.toFixed(2)}s, ${n} frames, ${marks.length} steps`);
}

for (const [name, take] of Object.entries(cfg.takes)) {
  if (wanted.length && !wanted.includes(name)) continue;
  await run(name, take);
}
await browser.close();
if (failed) { console.error(`${failed} step(s) failed. Fix the selectors and record those takes again.`); process.exit(1); }
