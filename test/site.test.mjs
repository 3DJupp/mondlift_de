/*
 * Testet den gebündelten Worker in workerd, mit echten Dateien aus public/.
 * Nur Turnstile (Siteverify) ist simuliert; Mails verlassen den Rechner nicht.
 *
 *   npm test
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Miniflare, Response, convertV4MiniflareOptions } from "miniflare";

const ROOT = path.resolve(import.meta.dirname, "..");
const PUBLIC = path.join(ROOT, "public");
const SITE = "https://mondlift.de";
const config = JSON.parse(readFileSync(path.join(ROOT, "site.config.json"), "utf8"));
const PATHS = config.pages.flatMap((page) => [page.de.path, page.en.path]);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css" };

let mf, out;
let action = "sighting"; // was Siteverify als Aktion meldet

/** Ersatz für das Asset-Binding: Pfad ohne Endung führt auf die HTML-Datei. */
function assets(request) {
  const { pathname } = new URL(request.url);
  const tries = [pathname, `${pathname}.html`, path.posix.join(pathname, "index.html")];
  const hit = tries.map((name) => path.join(PUBLIC, name)).find((file) => existsSync(file) && path.extname(file));
  const file = hit ?? path.join(PUBLIC, "404.html");
  return new Response(readFileSync(file), {
    status: hit ? 200 : 404,
    headers: { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" },
  });
}

before(async () => {
  out = mkdtempSync(path.join(tmpdir(), "mondlift-test-"));
  execFileSync("npx", ["wrangler", "deploy", "--dry-run", "--outdir", out], { cwd: ROOT, stdio: "pipe" });
  mf = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    modulesRoot: out,
    scriptPath: path.join(out, readdirSync(out).find((name) => name.endsWith(".js"))),
    compatibilityDate: "2026-10-07",
    bindings: {
      TURNSTILE_SITE_KEY: "test",
      TURNSTILE_SECRET_KEY: "test",
      GA_MEASUREMENT_ID: "G-TEST12345",
      SIGHTINGS_ADMIN_USER: "admin",
      SIGHTINGS_ADMIN_PASSWORD: "geheim",
    },
    durableObjects: { SIGHTINGS: { className: "Sightings", useSQLite: true } },
    ratelimits: {
      CONTACT_RATE_LIMIT: { namespace_id: "1", simple: { limit: 3, period: 60 } },
      CONTACT_RATE_LIMIT_STRICT: { namespace_id: "2", simple: { limit: 1, period: 60 } },
    },
    serviceBindings: { ASSETS: assets },
    outboundService: async (request) => {
      const token = new URLSearchParams(await request.text()).get("response");
      return Response.json({ success: token === "ok", action, hostname: "mondlift.de" });
    },
  }));
  await mf.ready;
});

after(async () => {
  await mf?.dispose();
  if (out) rmSync(out, { recursive: true, force: true });
});

const get = (url, headers = {}) => mf.dispatchFetch(SITE + url, { headers, redirect: "manual" });
let visitor = 0;
/** Jede Einsendung kommt von einer eigenen IP, sonst greift das Rate Limit. */
const post = (url, fields, headers = {}) =>
  mf.dispatchFetch(SITE + url, {
    method: "POST",
    redirect: "manual",
    headers: {
      origin: SITE,
      "content-type": "application/x-www-form-urlencoded",
      "cf-connecting-ip": `192.0.2.${++visitor}`,
      ...headers,
    },
    body: new URLSearchParams(fields).toString(),
  });
const report = (extra = {}) => ({
  submission: crypto.randomUUID(),
  fair: "Testkirmes",
  town: "Neuss",
  period: "2022",
  source: "",
  "cf-turnstile-response": "ok",
  ...extra,
});
const attr = (html, pattern) => html.match(pattern)?.[1];

test("jede Seite hat Titel, passende Beschreibung, Canonical und hreflang", async () => {
  for (const url of PATHS) {
    const response = await get(url);
    const html = await response.text();
    assert.equal(response.status, 200, url);
    assert.ok(attr(html, /<title>([^<]+)<\/title>/), `${url}: Titel`);
    const descriptions = [...html.matchAll(/name="description"\s+content="([^"]*)"/g)];
    assert.equal(descriptions.length, 1, `${url}: genau eine Beschreibung`);
    assert.ok(descriptions[0][1].length <= 160, `${url}: Beschreibung zu lang`);
    assert.equal(new URL(attr(html, /rel="canonical" href="([^"]+)"/)).pathname, url);
    for (const lang of ["de-DE", "en", "x-default"])
      assert.ok(html.includes(`rel="alternate" hreflang="${lang}"`), `${url}: hreflang ${lang}`);
    assert.match(html, /property="og:image"/, url);
    assert.equal(html.match(/<h1/g).length, 1, `${url}: eine h1`);
  }
});

test("interne Links führen auf vorhandene Seiten und Dateien", async () => {
  const seen = new Set();
  for (const url of PATHS) {
    const html = await (await get(url)).text();
    for (const [, target] of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) seen.add(target);
  }
  for (const target of seen) assert.equal((await get(target)).status, 200, target);
});

test("Skripte und Styles kommen nur von erlaubten Quellen, kein CDN", async () => {
  for (const url of PATHS) {
    const response = await get(url);
    const html = await response.text();
    assert.ok(!response.headers.get("content-security-policy").includes("jsdelivr"), url);
    for (const [, src] of html.matchAll(/<(?:script|link rel="(?:stylesheet|modulepreload)")[^>]*(?:src|href)="(https?:[^"]+)"/g))
      assert.equal(new URL(src).hostname, "challenges.cloudflare.com", url);
  }
});

test("Datenschutzerklärung verspricht mit Analytics kein „kein Tracking“", async () => {
  assert.doesNotMatch(await (await get("/datenschutz")).text(), /kein Tracking|Keine Cookies/);
  assert.doesNotMatch(await (await get("/en/privacy")).text(), /no tracking/i);
});

test("strukturierte Daten im Archiv passen zum Hash in der CSP", async () => {
  const response = await get("/gastspiele");
  const json = attr(await response.text(), /<script type="application\/ld\+json">(.*?)<\/script>/);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(json));
  const hash = `'sha256-${Buffer.from(digest).toString("base64")}'`;
  assert.ok(response.headers.get("content-security-policy").includes(hash));
  assert.ok(JSON.parse(json)["@graph"].some((node) => node["@type"] === "CollectionPage"));
});

test("Folgeseiten des Archivs verweisen auf sich und ihr Gegenstück", async () => {
  const html = await (await get("/gastspiele?before=40")).text();
  assert.match(html, /rel="canonical" href="https:\/\/mondlift\.de\/gastspiele\?before=40"/);
  assert.match(html, /hreflang="en" href="https:\/\/mondlift\.de\/en\/sightings\?before=40"/);
  assert.doesNotMatch(html, /ld\+json/);
});

test("fehlerhafte Meldung behält die Eingaben und benennt das Feld", async () => {
  const response = await post("/gastspiele", report({ fair: 'Dom "<b>', source: "javascript:alert(1)" }));
  const html = await response.text();
  assert.equal(response.status, 400);
  assert.ok(html.includes('value="Dom &quot;&lt;b&gt;"'));
  assert.match(html, /id="source"[^>]*aria-invalid="true"/);
  assert.doesNotMatch(html, /id="fair"[^>]*aria-invalid/);
  const english = await post("/en/sightings", report({ town: " " }));
  assert.match(await english.text(), /Please name the town/);
});

test("ohne gültiges Token und bei zu vielen Versuchen bleibt das Formular ausgefüllt", async () => {
  const bad = await post("/gastspiele", report({ "cf-turnstile-response": "falsch" }));
  assert.equal(bad.status, 400);
  assert.match(await bad.text(), /value="Testkirmes"/);
  let last;
  for (let i = 0; i < 4; i += 1)
    last = await post("/gastspiele", report({ town: "" }), { "cf-connecting-ip": "198.51.100.1" });
  assert.equal(last.status, 429);
  assert.match(await last.text(), /value="Testkirmes"/);
});

test("fremde Herkunft wird abgewiesen", async () => {
  assert.equal((await post("/gastspiele", report(), { origin: "https://example.org" })).status, 403);
});

test("melden, freigeben, in beiden Sprachen sichtbar, zurücknehmen", async () => {
  const entry = report({ fair: "Schützenfest E2E" });
  for (let i = 0; i < 2; i += 1) {
    const sent = await post("/gastspiele", entry); // zweimal: darf nur einmal ankommen
    assert.equal(sent.status, 303);
    assert.ok(sent.headers.get("location").endsWith("/gastspiele?received=1#danke"));
  }
  assert.doesNotMatch(await (await get("/gastspiele")).text(), /Schützenfest E2E/);

  action = "admin_login";
  const login = await post("/admin/gastspiele", {
    action: "login", username: "admin", password: "geheim", "cf-turnstile-response": "ok",
  });
  action = "sighting";
  assert.equal(login.status, 303);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const admin = await get("/admin/gastspiele", { cookie });
  const html = await admin.text();
  assert.equal(admin.headers.get("x-robots-tag"), "noindex");
  assert.doesNotMatch(html, /ga-measurement-id/);
  assert.equal(html.match(/Schützenfest E2E/g).length, 1);
  const id = attr(html, /name="id" value="(\d+)"/);

  assert.equal((await post("/admin/gastspiele", { id, decision: "approve" }, { cookie })).status, 303);
  for (const url of ["/gastspiele", "/en/sightings"])
    assert.match(await (await get(url)).text(), /Schützenfest E2E/);
  await post("/admin/gastspiele", { id, decision: "withdraw" }, { cookie });
  assert.doesNotMatch(await (await get("/gastspiele")).text(), /Schützenfest E2E/);
});
