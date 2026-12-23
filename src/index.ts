/**
 * mondlift.de - Worker vor den Static Assets.
 *
 * Aufgaben:
 *  - www.* auf die Apex-Domain umleiten
 *  - POST /api/contact entgegennehmen
 *  - sitemap.xml samt Browser-Ansicht, robots.txt und llms.txt erzeugen
 *  - Markdown-Fassungen der Inhaltsseiten und llms-full.txt ausliefern
 *  - Adressen des Vorbesitzers mit 410 Gone beantworten
 *  - die IndexNow-Schluesseldatei ausliefern
 *  - die Anschrift als Bild zeichnen
 *  - das Vorschauvideo mit Teilabrufen ausliefern
 *  - Daten aus site.config.json in die HTML-Seiten einsetzen, samt
 *    hreflang und Sprachumschalter fuer die englische Fassung unter /en
 *  - strukturierte Daten einsetzen und ihren Hash in die CSP schreiben
 *  - Google Analytics samt Einwilligung einbinden, wenn eine Mess-ID
 *    gesetzt ist
 *  - Security-Header auf jede Antwort legen
 *
 * Alles andere ist statisch und kommt aus ./public via Asset-Binding.
 * CSS, JS, Bilder und das Favicon erreichen den Worker gar nicht erst:
 * `run_worker_first` in wrangler.jsonc nimmt sie aus, damit sie keine
 * Worker-Anfragen verbrauchen. Ihre Header stehen in public/_headers.
 */

import { sightingsDe, sightingsEn, sightingsAdmin } from "./sightings";
export { Sightings } from "./sightings";
import { withSecurityHeaders } from "./headers";
import { injectSiteConfig, isHtml } from "./site-config";
import { handleContact, contactJson, contactRedirect } from "./contact";
import { handleSitemap } from "./sitemap";
import { LLMS_PATH, handleLlms } from "./llms";
import { structuredData } from "./structured-data";
import { INDEXNOW_KEY_PATH, handleIndexNowKey } from "./indexnow";
import { ROBOTS_PATH, handleRobots } from "./robots";
import { SITEMAP_XSL_PATH, handleSitemapXsl } from "./sitemap-xsl";
import { handleAddress } from "./address";
import { analyticsId } from "./analytics";
import { legacyAction, goneResponse } from "./legacy-urls";
import { VIDEO_PREFIX, handleVideo } from "./video";
import {
  LLMS_FULL_PATH,
  handleLlmsFull,
  handleMarkdown,
  markdownFor,
  citationFor,
} from "./markdown";
import { findPage, langOf } from "./pages";

const CONTACT_ENDPOINT = "/api/contact";
const SITEMAP_PATH = "/sitemap.xml";
const ADDRESS_PATH = "/address.svg";

/** Erkennt den Weg mit JavaScript: fetch() schickt diesen Accept-Kopf. */
function wantsJson(request: Request): boolean {
  return (request.headers.get("accept") ?? "").includes("application/json");
}

/**
 * Das öffentliche Archiv bekommt dieselbe Behandlung wie die statischen
 * Seiten: hreflang, Sprachschalter, strukturierte Daten, Einwilligung. Die
 * Verwaltung bleibt davon ausgenommen, dort hat Analytics nichts verloren.
 */
async function publicArchive(response: Response, url: URL, env: Env): Promise<Response> {
  let page = findPage(url.pathname);
  // Folgeseiten verweisen auf die gleiche Folgeseite in der anderen Sprache.
  // Die strukturierten Daten beschreiben nur die erste.
  const before = url.searchParams.get("before");
  const paged = before !== null && /^[1-9]\d{0,14}$/.test(before);
  if (page && paged) {
    page = {
      ...page,
      alternates: Object.fromEntries(
        Object.entries(page.alternates).map(([lang, path]) => [lang, `${path}?before=${before}`]),
      ),
    };
  }
  const data = paged ? null : await structuredData(url.pathname);
  const gaId = analyticsId(env);
  const body = injectSiteConfig(response, {
    lang: langOf(url.pathname),
    page,
    analyticsId: gaId,
    jsonLd: data?.json,
  });
  return withSecurityHeaders(body, url, {
    scriptHashes: data ? [data.hash] : [],
    analytics: gaId !== null,
  });
}

export default {
  async fetch(request, env, _ctx): Promise<Response> {
    const url = new URL(request.url);

    // www.mondlift.de -> mondlift.de, Pfad und Query bleiben erhalten.
    // Auch diese Antwort bekommt die Security-Header: HSTS gehoert gerade an
    // die Weiterleitung, denn sie ist bei einem Aufruf von www oft die erste
    // und einzige Antwort, die der Browser von dieser Domain sieht.
    if (url.hostname.startsWith("www.")) {
      const target = new URL(url);
      target.hostname = url.hostname.slice(4);
      return withSecurityHeaders(
        new Response(null, {
          status: 301,
          headers: { location: target.toString() },
        }),
        url,
      );
    }

    if ([sightingsDe, sightingsEn, sightingsAdmin].includes(url.pathname)) {
      const archive = env.SIGHTINGS.get(env.SIGHTINGS.idFromName("archive"));
      const response = await archive.fetch(request);
      const secured = url.pathname === sightingsAdmin || !isHtml(response)
        ? withSecurityHeaders(response, url)
        : await publicArchive(response, url, env);
      secured.headers.set("Cache-Control", "private, no-store");
      if (url.pathname === sightingsAdmin) secured.headers.set("X-Robots-Tag", "noindex");
      return secured;
    }

    // --- Kontaktformular -------------------------------------------------
    if (url.pathname === CONTACT_ENDPOINT) {
      if (request.method !== "POST") {
        return withSecurityHeaders(
          new Response("Method Not Allowed", {
            status: 405,
            headers: {
              allow: "POST",
              "content-type": "text/plain; charset=utf-8",
            },
          }),
          url,
        );
      }
      const status = await handleContact(request, env);
      const response = wantsJson(request)
        ? contactJson(status)
        : contactRedirect(status, url);
      return withSecurityHeaders(response, url);
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return withSecurityHeaders(
        new Response("Method Not Allowed", {
          status: 405,
          headers: {
            allow: "GET, HEAD",
            "content-type": "text/plain; charset=utf-8",
          },
        }),
        url,
      );
    }

    // --- Erzeugte Dateien ------------------------------------------------
    // Alle drei kommen aus site.config.json statt aus public/, damit
    // Seitenliste, Schluessel und Anschrift nur an einer Stelle stehen. Sie
    // bekommen den ganzen Request, weil sie ein passendes If-None-Match mit
    // 304 beantworten - siehe src/cache.ts.
    if (url.pathname === SITEMAP_PATH) {
      return withSecurityHeaders(handleSitemap(request), url);
    }

    if (url.pathname === LLMS_PATH) {
      return withSecurityHeaders(handleLlms(request), url);
    }

    // Volltext und Markdown-Fassungen lesen die HTML-Seiten aus dem
    // Asset-Binding, siehe src/markdown.ts.
    if (url.pathname === LLMS_FULL_PATH) {
      return withSecurityHeaders(await handleLlmsFull(request, url, env), url);
    }

    if (url.pathname.endsWith(".md")) {
      const markdown = await handleMarkdown(request, url, env);
      if (markdown) return withSecurityHeaders(markdown, url);
    }

    if (url.pathname === ADDRESS_PATH) {
      return withSecurityHeaders(handleAddress(request), url);
    }

    // Die Browser-Ansicht der Sitemap. Muss vor den Altlasten stehen, aber
    // das tut sie als erzeugte Datei ohnehin.
    if (url.pathname === SITEMAP_XSL_PATH) {
      return withSecurityHeaders(handleSitemapXsl(request), url);
    }

    if (url.pathname === ROBOTS_PATH) {
      return withSecurityHeaders(handleRobots(request), url);
    }

    if (INDEXNOW_KEY_PATH !== null && url.pathname === INDEXNOW_KEY_PATH) {
      return withSecurityHeaders(handleIndexNowKey(request), url);
    }

    // --- Altlasten der Domain --------------------------------------------
    // Vor dieser Seite lief hier ein WordPress. Seine Adressen ruft Google
    // weiter ab; sie bekommen 410 Gone statt 404, damit sie schneller aus
    // dem Index fallen. Steht hinter den erzeugten Dateien, damit kein
    // Muster versehentlich eine davon trifft. Siehe src/legacy-urls.ts.
    const legacy = legacyAction(url);
    if (legacy?.kind === "gone") {
      return withSecurityHeaders(goneResponse(), url);
    }
    if (legacy?.kind === "redirect") {
      return withSecurityHeaders(
        new Response(null, { status: 301, headers: { location: legacy.target } }),
        url,
      );
    }

    // --- Auslieferung ----------------------------------------------------
    try {
      // Das Vorschauvideo. Es darf von fremden Seiten eingebunden werden,
      // sonst koennte es in keiner Link-Vorschau laufen. Siehe src/video.ts.
      if (url.pathname.startsWith(VIDEO_PREFIX)) {
        const video = await handleVideo(request, url, env);
        if (video) return withSecurityHeaders(video, url, { embeddable: true });
      }

      // Das Asset-Binding soll die Query nicht sehen: ?status=... gehört
      // zur Seitenlogik, nicht zum Dateinamen, und würde sonst den Cache
      // unnötig aufteilen.
      const assetUrl = new URL(url);
      assetUrl.search = "";
      const asset = await env.ASSETS.fetch(new Request(assetUrl, request));

      if (!isHtml(asset)) return withSecurityHeaders(asset, url);

      // Die strukturierten Daten und der Hash dafuer gehoeren zusammen:
      // der Block kommt in den Kopf der Seite, der Hash in die CSP. Beide
      // aus derselben Zeichenkette, siehe src/structured-data.ts.
      const data = await structuredData(url.pathname);
      const gaId = analyticsId(env);
      const body = injectSiteConfig(asset, {
        lang: langOf(url.pathname),
        page: findPage(url.pathname),
        turnstileSiteKey: env.TURNSTILE_SITE_KEY,
        analyticsId: gaId,
        status: url.searchParams.get("status"),
        jsonLd: data?.json,
        markdownHref: markdownFor(url.pathname),
        citation: citationFor(url.pathname),
      });
      return withSecurityHeaders(body, url, {
        scriptHashes: data ? [data.hash] : [],
        analytics: gaId !== null,
      });
    } catch (error) {
      // Strukturiert loggen, nach aussen nichts Internes preisgeben.
      console.error(
        JSON.stringify({
          event: "asset_fetch_failed",
          path: url.pathname,
          message: error instanceof Error ? error.message : String(error),
        }),
      );
      return withSecurityHeaders(
        new Response("Interner Fehler", {
          status: 500,
          headers: { "content-type": "text/plain; charset=utf-8" },
        }),
        url,
      );
    }
  },
} satisfies ExportedHandler<Env>;
