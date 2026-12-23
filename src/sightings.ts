import { escapeHtml as esc } from "./html";
import { verifyTurnstile } from "./turnstile";

export const sightingsDe = "/gastspiele";
export const sightingsEn = "/en/sightings";
export const sightingsAdmin = "/admin/gastspiele";

type Entry = { id: number; fair: string; town: string; period: string; source: string };

// Kopf und Fuss wie auf den statischen Seiten. Sprachschalter, hreflang,
// strukturierte Daten und das Einwilligungsbanner setzt der Worker ein,
// siehe src/index.ts und src/site-config.ts.
const archiveNav = {
  de: `<nav class="nav" aria-label="Seiten">
      <a class="nav__home" href="/">Mondlift</a>
      <div class="nav__links">
        <a href="/mondlift">Das Gerät</a>
        <a href="/gastspiele" aria-current="page">Gastspiele</a>
        <a href="/enterprise">Der Typ</a>
        <a href="/glossar">Glossar</a>
        <a href="/fragen">Fragen</a>
      </div>
      <span class="lang" data-lang-toggle><a href="/en/sightings" hreflang="en" lang="en">EN</a></span>
    </nav>`,
  en: `<nav class="nav" aria-label="Pages">
      <a class="nav__home" href="/en">Mondlift</a>
      <div class="nav__links">
        <a href="/en/mondlift">The ride</a>
        <a href="/en/sightings" aria-current="page">Sightings</a>
        <a href="/en/enterprise">The type</a>
        <a href="/en/glossary">Glossary</a>
        <a href="/en/faq">FAQ</a>
      </div>
      <span class="lang" data-lang-toggle><a href="/gastspiele" hreflang="de" lang="de">DE</a></span>
    </nav>`,
};

const archiveFoot = {
  de: `<footer class="foot foot--page">
      <ul class="foot__nav">
        <li><a href="/sitemap">Übersicht</a></li>
        <li><a href="/impressum">Impressum</a></li>
        <li><a href="/datenschutz">Datenschutz</a></li>
        <li><a href="/kontakt">Kontakt</a></li>
        <li><a data-lang-switch href="/en/sightings">English</a></li>
      </ul>
      <p class="disclaimer"><strong>Inoffizielle Fan-Seite.</strong> Diese Seite ist ein privates
        Hobbyprojekt und hat keine Verbindung zum Betreiber oder Hersteller
        des Fahrgeschäfts. Namen und Marken gehören den jeweiligen Inhabern.</p>
    </footer>`,
  en: `<footer class="foot foot--page">
      <ul class="foot__nav">
        <li><a href="/en/sitemap">Overview</a></li>
        <li><a href="/en/legal-notice">Legal notice</a></li>
        <li><a href="/en/privacy">Privacy</a></li>
        <li><a href="/en/contact">Contact</a></li>
        <li><a data-lang-switch href="/gastspiele">Deutsch</a></li>
      </ul>
      <p class="disclaimer"><strong>Unofficial fan site.</strong> This site is a private hobby
        project with no connection to the operator or the manufacturer of the
        ride. Names and trademarks belong to their respective owners.</p>
    </footer>`,
};

function archiveHead(en: boolean, title: string, url: URL) {
  const description = en
    ? "Explore documented Mondlift appearances by fair, town and year, check the sources and report your own sighting."
    : "Wo war der Mondlift zu Gast? Entdecke belegte Gastspiele mit Volksfest, Ort, Jahr und Quelle oder melde deine eigene Sichtung.";
  const image = "https://mondlift.de/assets/og/mondlift.png";
  return `<meta name="description" content="${description}">
    <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
    <link rel="canonical" href="${esc(url.href)}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Mondlift">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${esc(url.href)}">
    <meta property="og:locale" content="${en ? "en_GB" : "de_DE"}">
    <meta property="og:locale:alternate" content="${en ? "de_DE" : "en_GB"}">
    <meta property="og:image" content="${image}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${en ? "Drawing of an Enterprise ride with its wheel lit up at night." : "Gezeichnetes Fahrgeschäft vom Typ Enterprise mit beleuchtetem Rad bei Nacht."}">
    <meta name="twitter:card" content="summary_large_image">`;
}

function page(title: string, body: string, en = false, status = 200, archiveUrl?: URL) {
  const lang = en ? "en" : "de";
  const headTitle = !archiveUrl ? `${title} · Mondlift`
    : en ? "Mondlift at funfairs – appearances and sightings"
    : "Mondlift auf der Kirmes – Gastspiele und Sichtungen";
  return new Response(`<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${headTitle}</title>
    ${archiveUrl ? archiveHead(en, headTitle, archiveUrl) : ""}
    <meta name="theme-color" content="#070a12">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="/assets/css/style.css">
    </head><body class="page"><a class="skip" href="#inhalt">${en ? "Skip to content" : "Zum Inhalt springen"}</a>
    ${archiveUrl ? archiveNav[lang] : ""}<main class="wrap" id="inhalt">${archiveUrl ? "" : `<p><a href="${en ? "/en/mondlift" : "/mondlift"}">← Mondlift</a></p>`}
    <h1>${title}</h1>${body}</main>${archiveUrl ? archiveFoot[lang] : ""}</body></html>`, {
    status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

function problem(text: string, status: number, en: boolean) {
  return page(en ? "Sighting" : "Gastspiel", `<p>${text}</p><p><a href="${en ? sightingsEn : sightingsDe}">${en ? "Back to the form" : "Zurück zum Formular"}</a></p>`, en, status);
}

function item(row: Entry, en: boolean) {
  const link = row.source ? ` · <a href="${esc(row.source)}" rel="ugc noreferrer">${en ? "Source" : "Quelle"}</a>` : "";
  return `<strong>${esc(row.fair)}</strong> · ${esc(row.town)} · ${esc(row.period)}${link}`;
}

type Details = Omit<Entry, "id">;

type Field = keyof Details;
const LIMITS: Record<Field, number> = { fair: 120, town: 120, period: 80, source: 500 };
const FIELDS = Object.keys(LIMITS) as Field[];

/** Die Eingaben, wie sie kamen, und welche Felder so nicht gehen. */
function checkDetails(fields: URLSearchParams): { values: Details; invalid: Field[] } {
  const value = (key: Field) => fields.get(key)?.trim() ?? "";
  const values: Details = { fair: value("fair"), town: value("town"), period: value("period"), source: value("source") };
  const invalid = FIELDS.filter(key => {
    const text = values[key];
    if (text.length > LIMITS[key]) return true;
    if (key !== "source") return !text;
    return text !== "" && (!URL.canParse(text) || !["http:", "https:"].includes(new URL(text).protocol));
  });
  return { values, invalid };
}

const FIELD_ERRORS: Record<"de" | "en", Record<Field, string>> = {
  de: {
    fair: "Bitte das Volksfest nennen, höchstens 120 Zeichen.",
    town: "Bitte den Ort nennen, höchstens 120 Zeichen.",
    period: "Bitte ein Jahr oder einen Zeitraum nennen, höchstens 80 Zeichen.",
    source: "Bitte einen vollständigen Link angeben, der mit https:// oder http:// beginnt, oder das Feld leer lassen.",
  },
  en: {
    fair: "Please name the funfair, 120 characters at most.",
    town: "Please name the town, 120 characters at most.",
    period: "Please give a year or period, 80 characters at most.",
    source: "Please give a full link starting with https:// or http://, or leave the field empty.",
  },
};

function detailFields(en: boolean, values?: Details, invalid: Field[] = []) {
  const fields: [Field, string, string][] = [
    ["fair", en ? "Funfair" : "Volksfest", en ? "e.g. Hamburger Dom" : "z. B. Hamburger Dom"],
    ["town", en ? "Town" : "Ort", en ? "e.g. Hamburg" : "z. B. Hamburg"],
    ["period", en ? "When was it? An approximate year is fine." : "Wann war das? Das ungefähre Jahr reicht.", en ? "e.g. summer 2024" : "z. B. Sommer 2024"],
    ["source", en ? "Link to a programme or photo (optional)" : "Link zum Programm oder Foto (optional)", "https://…"],
  ];
  return fields.map(([name, label, example]) => {
    const wrong = invalid.includes(name);
    return `<div class="field"><label for="${name}">${label}</label>
      <input id="${name}" name="${name}" maxlength="${LIMITS[name]}" value="${esc(values?.[name] ?? "")}" placeholder="${example}" ${name === "source" ? 'type="url"' : "required"}${wrong ? ` aria-invalid="true" aria-describedby="${name}-error"` : ""}>
      ${wrong ? `<p class="field__error" id="${name}-error">${FIELD_ERRORS[en ? "en" : "de"][name]}</p>` : ""}</div>`;
  }).join("");
}

/** Eine abgewiesene Einsendung: Das Formular kommt mit den Eingaben zurück. */
interface Draft { values: Details; invalid: Field[]; message: string; status: number; id: string }

function form(en: boolean, key: string, draft?: Draft) {
  const path = en ? sightingsEn : sightingsDe;
  return `<section class="sighting-form" id="melden" aria-labelledby="report-title"><h2 id="report-title">${en ? "Report a sighting" : "Gastspiel melden"}</h2>
    ${draft ? `<p class="status__msg status__msg--warn" role="alert">${draft.message}</p>` : ""}
    <p>${en ? "After review, the details and source link can appear here. Please leave out personal details." :
    "Nach Prüfung können die Angaben und der Quellenlink hier erscheinen. Bitte lass persönliche Daten weg."}</p>
    <form class="form" method="post" action="${path}#melden">
    <input type="hidden" name="submission" value="${draft?.id ?? crypto.randomUUID()}">
    ${detailFields(en, draft?.values, draft?.invalid)}
    <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
    <div class="cf-turnstile" data-sitekey="${esc(key)}" data-action="sighting" data-language="${en ? "en" : "de"}"></div>
    <noscript>${en ? "JavaScript is required for spam protection." : "Für den Spamschutz wird JavaScript benötigt."}</noscript>
    <button class="btn">${en ? "Submit for review" : "Zur Prüfung einreichen"}</button></form>
    <p><a href="${en ? "/en/privacy" : "/datenschutz"}">${en ? "Privacy" : "Datenschutz"}</a></p></section>`;
}

const COOKIE = "__Secure-mondlift-admin";
const SESSION_SECONDS = 3600;

function loginPage(siteKey: string, failed = false) {
  return page("Gastspiele verwalten", `
    ${failed ? '<p role="alert">Anmeldung fehlgeschlagen. Bitte Zugangsdaten prüfen und den Spamschutz erneut bestätigen.</p>' : ""}
    <form class="form" method="post" action="${sightingsAdmin}">
      <input type="hidden" name="action" value="login">
      <div class="field"><label for="username">Benutzername</label>
        <input id="username" name="username" autocomplete="username" required></div>
      <div class="field"><label for="password">Passwort</label>
        <input id="password" name="password" type="password" autocomplete="current-password" required></div>
      <script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
      <div class="cf-turnstile" data-sitekey="${esc(siteKey)}" data-action="admin_login"></div>
      <noscript>Bitte JavaScript für den Spamschutz aktivieren.</noscript>
      <button class="btn">Anmelden</button>
    </form>`, false, failed ? 401 : 200);
}

const digest = (parts: string[]) =>
  crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(parts)));

async function sessionKey(token: string, env: Env) {
  const hash = await digest([token, env.SIGHTINGS_ADMIN_USER!, env.SIGHTINGS_ADMIN_PASSWORD!]);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

function sessionRedirect(token: string, age: number) {
  return new Response(null, { status: 303, headers: {
    location: sightingsAdmin,
    "set-cookie": `${COOKIE}=${token}; Path=${sightingsAdmin}; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`,
  } });
}

// Ein Objekt pro Archiv. Erst die Freigabe macht einen Datensatz öffentlich.
export class Sightings {
  private sql: SqlStorage;
  private storage: DurableObjectStorage;
  private env: Env;
  constructor(state: DurableObjectState, env: Env) {
    this.storage = state.storage;
    this.sql = state.storage.sql;
    this.env = env;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS sightings (
      id INTEGER PRIMARY KEY AUTOINCREMENT, submission TEXT UNIQUE NOT NULL, fair TEXT NOT NULL,
      town TEXT NOT NULL, period TEXT NOT NULL, source TEXT NOT NULL, approved INTEGER NOT NULL DEFAULT 0)`);
    this.sql.exec("CREATE TABLE IF NOT EXISTS admin_sessions (key TEXT PRIMARY KEY, expires INTEGER NOT NULL)");
    this.sql.exec("CREATE INDEX IF NOT EXISTS sightings_status ON sightings(approved,id)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS notification_queue (id INTEGER PRIMARY KEY)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS archive_migrations (name TEXT PRIMARY KEY)");
    this.storage.transactionSync(() => {
      const applied = this.sql.exec("INSERT OR IGNORE INTO archive_migrations VALUES ('editorial-2026-12') RETURNING name").toArray();
      if (!applied.length) return;
      this.sql.exec("ALTER TABLE sightings ADD COLUMN revision INTEGER NOT NULL DEFAULT 0");
      for (const [fair, town, period, source] of [
        ["Oktoberfest", "München", "2019", "https://www.youtube.com/watch?v=Ui7m5RH9axQ"],
        ["Herbstdult", "Passau", "2019", "https://www.kirmes-index.de/category/fahrgeschaefte-ehemalig/exm/mondlift-zehle/"],
        ["Sommerdom", "Hamburg", "2024", "https://www.kirmesecke.de/regionen/101614-Mondlift-Zettl-/"],
      ]) {
        this.sql.exec(`INSERT INTO sightings(submission,fair,town,period,source,approved)
          SELECT ?,?,?,?,?,1 WHERE NOT EXISTS (SELECT 1 FROM sightings WHERE fair=? AND town=? AND period=?)`,
          "editorial:" + town + ":" + period, fair, town, period, source, fair, town, period);
      }
    });
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const admin = url.pathname === sightingsAdmin;
    const en = url.pathname === sightingsEn;
    if (!admin && !en && url.pathname !== sightingsDe) return new Response(null, { status: 404 });
    let currentSession = "";
    if (admin) {
      if (!this.env.SIGHTINGS_ADMIN_USER || !this.env.SIGHTINGS_ADMIN_PASSWORD ||
          !this.env.TURNSTILE_SITE_KEY || !this.env.TURNSTILE_SECRET_KEY ||
          (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)))
        return new Response("Administration nicht eingerichtet.", { status: 503 });
      const token = (req.headers.get("cookie") ?? "").split(/;\s*/)
        .find(part => part.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
      if (token && /^[a-f0-9-]{36}$/.test(token)) {
        const key = await sessionKey(token, this.env);
        if (this.sql.exec("SELECT 1 FROM admin_sessions WHERE key=? AND expires>?", key, Date.now()).toArray().length)
          currentSession = key;
      }
      if (!currentSession && (req.method === "GET" || req.method === "HEAD"))
        return loginPage(this.env.TURNSTILE_SITE_KEY);
    }
    if (req.method === "POST") {
      let limited = false;
      if (req.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
      if (req.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded")
        return new Response(null, { status: 415 });
      if (!admin || !currentSession) {
        const key = (admin ? "admin-login:" : "sighting:") + (req.headers.get("cf-connecting-ip") ?? "local");
        limited = !(await this.env.CONTACT_RATE_LIMIT.limit({ key })).success;
        if (limited && admin) return problem("Bitte in einer Minute erneut versuchen.", 429, false);
      }
      const reader = req.body?.getReader();
      if (!reader) return new Response(null, { status: 400 });
      const decoder = new TextDecoder();
      let bytes = 0;
      let body = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > 16000) {
          await reader.cancel();
          return new Response(null, { status: 413 });
        }
        body += decoder.decode(value, { stream: true });
      }
      const fields = new URLSearchParams(body + decoder.decode());
      if (admin) {
        if (!currentSession) {
          if (fields.get("action") !== "login") return new Response("Anmeldung erforderlich.", { status: 401 });
          return this.login(fields, req, url);
        }
        if (fields.get("action") === "logout") {
          this.sql.exec("DELETE FROM admin_sessions WHERE key=?", currentSession);
          return sessionRedirect("", 0);
        }
        return this.moderate(fields, url);
      }
      return this.submit(fields, req, url, en, limited);
    }
    if (req.method !== "GET" && req.method !== "HEAD")
      return new Response(null, { status: 405, headers: { allow: "GET, HEAD, POST" } });
    if (admin && (url.searchParams.has("new") || url.searchParams.has("edit"))) {
      let entry: (Entry & { revision: number; approved: number }) | undefined;
      if (url.searchParams.has("edit")) {
        entry = this.sql.exec<Entry & { revision: number; approved: number }>(
          "SELECT * FROM sightings WHERE id=?", Number(url.searchParams.get("edit"))).toArray()[0];
        if (!entry) return new Response("Gastspiel nicht gefunden.", { status: 404 });
      }
      return page(entry ? "Gastspiel bearbeiten" : "Gastspiel anlegen", `
        <form class="form" method="post" action="${sightingsAdmin}">
        <input type="hidden" name="action" value="${entry ? "edit" : "create"}">
        ${entry ? `<input type="hidden" name="id" value="${entry.id}">
          <input type="hidden" name="revision" value="${entry.revision}">
          <input type="hidden" name="approved" value="${entry.approved}">` :
          `<input type="hidden" name="submission" value="${crypto.randomUUID()}">`}
        ${detailFields(false, entry)}
        <button class="btn">${entry ? "Änderungen speichern" : "Anlegen und veröffentlichen"}</button></form>
        <p><a href="${sightingsAdmin}">Zur Verwaltung</a></p>`);
    }
    return this.list(url, admin, en);
  }

  /** Die Liste: das öffentliche Archiv oder die Verwaltung. */
  private list(url: URL, admin: boolean, en: boolean, draft?: Draft) {
    const published = !admin || url.searchParams.get("view") === "published";
    const before = Number(url.searchParams.get("before")) || Number.MAX_SAFE_INTEGER;
    const rows = this.sql.exec<Entry>("SELECT id,fair,town,period,source FROM sightings WHERE approved=? AND id<? ORDER BY id DESC LIMIT 51",
      Number(published), before).toArray();
    const entries = rows.slice(0, 50).map(row => {
      const buttons = published ? '<button name="decision" value="withdraw">Veröffentlichung zurücknehmen</button>' :
        '<button name="decision" value="approve">Freigeben</button> <button name="decision" value="reject">Ablehnen</button>';
      return `<li>${item(row, en)}${admin ? ` · <a href="?edit=${row.id}">Bearbeiten</a><form method="post" action="${sightingsAdmin}"><input type="hidden" name="id" value="${row.id}">${buttons}</form>` : ""}</li>`;
    });
    let list = entries.length ? `<ul>${entries.join("")}</ul>` :
      `<p>${admin && !published ? "Keine offenen Meldungen." : en ? "No published sightings here yet." : "Hier sind noch keine Gastspiele veröffentlicht."}</p>`;
    if (rows.length > 50 && rows[49]) {
      url.searchParams.set("before", String(rows[49].id));
      list += `<p><a href="${esc(url.pathname + url.search)}">${en ? "More" : "Weitere anzeigen"}</a></p>`;
    }
    if (admin) return page("Gastspiele verwalten", `<form method="post" action="${sightingsAdmin}">
      <button name="action" value="logout">Abmelden</button></form><nav><a href="${sightingsAdmin}">Offene Meldungen</a> ·
      <a href="?view=published">Veröffentlicht</a> · <a href="?new=1">Gastspiel anlegen</a></nav><h2>${published ? "Veröffentlicht" : "Offene Meldungen"}</h2>${list}`);
    const thanks = url.searchParams.has("received") ? `<p class="status__msg status__msg--ok" id="danke" role="status">${en ? "Thank you. Your sighting is awaiting review." : "Danke! Dein Gastspiel wartet auf Prüfung."}</p>` : "";
    const enabled = this.env.TURNSTILE_SITE_KEY && this.env.TURNSTILE_SECRET_KEY && this.env.SIGHTINGS_ADMIN_USER && this.env.SIGHTINGS_ADMIN_PASSWORD;
    const submit = enabled ? form(en, this.env.TURNSTILE_SITE_KEY, draft) :
      `<p id="melden">${en ? "Submissions are currently closed." : "Das Meldeformular ist zurzeit geschlossen."}</p>`;
    const canonical = new URL(url.pathname, "https://mondlift.de");
    if (Number.isSafeInteger(before) && before > 0 && before < Number.MAX_SAFE_INTEGER)
      canonical.searchParams.set("before", String(before));
    return page(en ? "Mondlift sightings" : "Gastspiele des Mondlifts",
      `${thanks}<p class="lead">${en ? "Where have you seen the Mondlift? Add the fair, town and year to the archive." : "Wo hast du den Mondlift gesehen? Ergänze das Archiv mit Volksfest, Ort und Jahr."}</p>
      ${enabled ? `<a class="btn contribute" href="#melden">${en ? "Report a sighting" : "Gastspiel melden"} →</a>` : ""}
      <h2>${en ? "Published sightings" : "Veröffentlichte Gastspiele"}</h2>${list}${submit}`, en, draft?.status ?? 200, canonical);
  }

  async alarm() {
    const rows = this.sql.exec<{ id: number }>("SELECT id FROM notification_queue ORDER BY id LIMIT 20").toArray();
    if (!rows.length) return;
    // Bei Zustellfehlern bleibt der Auftrag erhalten, auch nach einem Neustart.
    await this.storage.setAlarm(Date.now() + 15 * 60_000);
    const { CONTACT_MAILER, CONTACT_FROM_EMAIL, CONTACT_TO_EMAIL } = this.env;
    if (!CONTACT_FROM_EMAIL || !CONTACT_TO_EMAIL) throw new Error("Gastspiel-Mailadressen fehlen");
    for (const { id } of rows) {
      await CONTACT_MAILER.send({
        from: { email: CONTACT_FROM_EMAIL, name: "Mondlift Gastspielarchiv" },
        to: CONTACT_TO_EMAIL,
        subject: `Neue Gastspielmeldung #${id}`,
        text: `Eine Gastspielmeldung ist eingegangen. Zur Prüfung: https://mondlift.de${sightingsAdmin}`,
      });
      this.sql.exec("DELETE FROM notification_queue WHERE id=?", id);
    }
    if (this.sql.exec("SELECT id FROM notification_queue LIMIT 1").toArray().length)
      await this.storage.setAlarm(Date.now() + 1000);
  }

  private async login(fields: URLSearchParams, req: Request, url: URL) {
    const captcha = await verifyTurnstile(fields.get("cf-turnstile-response") ?? "",
      this.env.TURNSTILE_SECRET_KEY!, url.hostname, req.headers.get("cf-connecting-ip"), "admin_login");
    if (!captcha) return loginPage(this.env.TURNSTILE_SITE_KEY, true);
    const [actual, expected] = await Promise.all([
      digest([fields.get("username") ?? "", fields.get("password") ?? ""]),
      digest([this.env.SIGHTINGS_ADMIN_USER!, this.env.SIGHTINGS_ADMIN_PASSWORD!]),
    ]);
    if (!crypto.subtle.timingSafeEqual(actual, expected)) return loginPage(this.env.TURNSTILE_SITE_KEY, true);
    const token = crypto.randomUUID();
    const key = await sessionKey(token, this.env);
    this.sql.exec("DELETE FROM admin_sessions WHERE expires<=?", Date.now());
    this.sql.exec("INSERT INTO admin_sessions (key,expires) VALUES (?,?)", key, Date.now() + SESSION_SECONDS * 1000);
    return sessionRedirect(token, SESSION_SECONDS);
  }

  private moderate(fields: URLSearchParams, url: URL) {
    const action = fields.get("action");
    if (action === "create" || action === "edit") {
      const { values, invalid } = checkDetails(fields);
      if (invalid.length) return new Response("Bitte Volksfest, Ort, Zeitraum und Quellenlink prüfen.", { status: 400 });
      const { fair, town, period, source } = values;
      const published = action === "create" || fields.get("approved") === "1";
      if (action === "create") {
        const token = fields.get("submission") ?? "";
        if (!/^[0-9a-f-]{36}$/.test(token)) return new Response(null, { status: 400 });
        this.sql.exec("INSERT INTO sightings(submission,fair,town,period,source,approved) VALUES (?,?,?,?,?,1) ON CONFLICT(submission) DO NOTHING",
          token, fair, town, period, source);
      } else {
        const saved = this.sql.exec(`UPDATE sightings SET fair=?, town=?, period=?, source=?, revision=revision+1
          WHERE id=? AND revision=? AND approved=? RETURNING id`,
          fair, town, period, source, fields.get("id"), fields.get("revision"), Number(published)).toArray();
        if (!saved.length) return page("Eintrag inzwischen geändert", `<p>Bitte die aktuelle Fassung prüfen.</p><a href="${sightingsAdmin}">Zur Verwaltung</a>`, false, 409);
      }
      return Response.redirect(new URL(sightingsAdmin + (published ? "?view=published" : ""), url).href, 303);
    }
    const id = Number(fields.get("id"));
    if (!Number.isSafeInteger(id) || id < 1) return new Response(null, { status: 400 });
    const decision = fields.get("decision");
    if (decision === "approve") this.sql.exec("UPDATE sightings SET approved=1 WHERE id=? AND approved=0", id);
    else if (decision === "reject") this.sql.exec("DELETE FROM sightings WHERE id=? AND approved=0", id);
    else if (decision === "withdraw") this.sql.exec("DELETE FROM sightings WHERE id=? AND approved=1", id);
    else return new Response(null, { status: 400 });
    return Response.redirect(new URL(sightingsAdmin + (decision === "withdraw" ? "?view=published" : ""), url).href, 303);
  }

  private async submit(fields: URLSearchParams, req: Request, url: URL, en: boolean, limited: boolean) {
    const secret = this.env.TURNSTILE_SECRET_KEY;
    if (!secret || !this.env.TURNSTILE_SITE_KEY || !this.env.SIGHTINGS_ADMIN_USER || !this.env.SIGHTINGS_ADMIN_PASSWORD)
      return problem(en ? "Submissions are closed." : "Das Formular ist geschlossen.", 503, en);
    const { values: details, invalid } = checkDetails(fields);
    const sent = fields.get("submission") ?? "";
    const id = /^[0-9a-f-]{36}$/.test(sent) ? sent : crypto.randomUUID();
    const retry = (message: string, status: number) =>
      this.list(new URL(url.pathname, url), false, en, { values: details, invalid, message, status, id });
    if (limited)
      return retry(en ? "That was a bit fast. Please try again in a minute, your entries are still here." :
        "Das ging etwas schnell. Bitte in einer Minute erneut versuchen, deine Angaben sind noch da.", 429);
    if (invalid.length)
      return retry(en ? "Not sent yet. Please check the marked fields." : "Noch nicht gesendet. Bitte die markierten Felder prüfen.", 400);
    if (!await verifyTurnstile(fields.get("cf-turnstile-response") ?? "", secret, url.hostname, req.headers.get("cf-connecting-ip"), "sighting"))
      return retry(en ? "Not sent yet. Please repeat the spam check." : "Noch nicht gesendet. Bitte den Spamschutz erneut bestätigen.", 400);
    // Den Wecker vor dem Schreiben stellen. Die Meldung und der Versandauftrag
    // werden danach synchron in derselben SQLite-Transaktion gespeichert.
    if (await this.storage.getAlarm() === null) await this.storage.setAlarm(Date.now() + 1000);
    this.storage.transactionSync(() => {
      const row = this.sql.exec<{ id: number }>(
        "INSERT INTO sightings (submission,fair,town,period,source) VALUES (?,?,?,?,?) ON CONFLICT(submission) DO NOTHING RETURNING id",
        id, details.fair, details.town, details.period, details.source).toArray()[0];
      if (row) this.sql.exec("INSERT INTO notification_queue(id) VALUES (?)", row.id);
    });
    return Response.redirect(new URL(url.pathname + "?received=1#danke", url).href, 303);
  }
}
