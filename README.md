# mondlift.de

Private Fan-Hommage an den Mondlift, ein Huss Enterprise auf Reisen, und
ein kleines Nachschlagewerk zu diesem Gerät und zu seiner Bauform. Die Seite
ist **inoffiziell** und hat keine Verbindung zum Betreiber oder Hersteller
des Fahrgeschäfts.

Technisch: ein Cloudflare Worker mit Static Assets. Die Startseiten-Szene nutzt Three.js als ES-Modul aus `public/assets/vendor/` (selbst ausgeliefert, kein CDN); wenn das Modul oder WebGL nicht verfügbar ist, startet die bisherige Canvas-Animation als Fallback. HTML, CSS und JavaScript liegen fertig in `public/`, TypeScript gibt es nur im Worker.

## Aufbau

```
public/                     ausgelieferte Dateien (keine Build-Ausgabe)
  index.html                Startseite mit der Animation und dem Einstieg
  mondlift.html             das Gerät: Steckbrief und Geschichte
  enterprise.html           die Bauform: Herkunft, Technik, Hersteller
  glossar.html              Hülle für das erzeugte Glossar
  fragen.html               Hülle für die FAQ, dazu Quellen und Methode
  kontakt.html              Kontaktformular
  impressum.html            § 5 DDG
  datenschutz.html
  sitemap.html              Hülle für die erzeugte Seitenübersicht
  en.html                   englische Startseite (/en)
  en/                       die übrigen englischen Seiten: mondlift, enterprise,
                            glossary, faq, contact, legal-notice, privacy, sitemap
  404.html  favicon.svg     404 auf Deutsch und Englisch untereinander
  assets/css/style.css      gemeinsames Stylesheet
  assets/js/enterprise.js   Canvas-2D-Fallback für die Startanimation
  assets/js/enterprise-3d.js Three.js-Szene mit prozeduralem 3D-Modell
  assets/img/back-wall.webp Wandbild der Rückwand als Textur (Herkunft siehe unten)
  assets/js/contact.js      Formular, schrittweise Verbesserung
  assets/js/consent.js      Einwilligungsbanner für Google Analytics (nur mit Mess-ID)
  assets/vendor/            Three.js 0.180.0 samt Lizenz, Version steht im Pfad
  assets/og/mondlift.png    Standbild für die Link-Vorschau (erzeugt)
  video/mondlift.mp4        die Startanimation als Video für die Link-Vorschau (erzeugt)
src/
  index.ts                  Routing, www-Redirect, Fehlerfälle
  headers.ts                Security-Header inkl. CSP
  pages.ts                  Seiten und Sprachen: welche Seite unter welcher Adresse
  site-config.ts            setzt site.config.json per HTMLRewriter ein, samt hreflang
  structured-data.ts        JSON-LD je Seite und der Hash für die CSP
  glossary.ts               die Begriffe, als Daten, je Sprache
  faq.ts                    die häufigen Fragen, als Daten, je Sprache
  html.ts                   Maskierung und Sprungmarken
  sitemap.ts                erzeugt /sitemap.xml
  sitemap-xsl.ts            die Browser-Ansicht darauf, /sitemap.xsl
  page-list.ts              erzeugt die lesbare Liste unter /sitemap und /en/sitemap
  robots.ts                 erzeugt /robots.txt
  legacy-urls.ts            410 Gone für die Adressen des Vorbesitzers
  llms.ts                   erzeugt /llms.txt
  markdown.ts               Markdown-Fassungen der Seiten, /llms-full.txt
  indexnow.ts               liefert die IndexNow-Schlüsseldatei
  video.ts                  liefert /video/ mit Teilabrufen (Range) aus
  address.ts                zeichnet /address.svg
  address-glyphs.ts         Zeichenumrisse dafür (erzeugt)
  contact.ts                POST /api/contact
  turnstile.ts              serverseitige Token-Prüfung
  validation.ts             Feldprüfung und Längengrenzen
  env.d.ts                  Typen der Secrets
.github/workflows/
  indexnow.yml              meldet nach jedem Push auf main
test/
  site.test.mjs             End-to-End-Tests gegen den gebündelten Worker
scripts/
  indexnow.mjs              meldet Änderungen an die Suchmaschinen
  og-image.mjs              rendert das Standbild (läuft selten)
  og-video.mjs              nimmt das Vorschauvideo auf (läuft selten)
  og-stage.mjs              was beide teilen: Server, Chromium, Uhr
  glyphs.py                 erzeugt address-glyphs.ts (läuft selten)
docs/superpowers/specs/     Entwürfe, aus denen größere Umbauten kamen
site.config.json            Name, Anschrift, E-Mail, Steckbrief, Seitenliste
wrangler.jsonc              Worker-Konfiguration
```

`sitemap.xml`, `robots.txt` und `llms.txt` liegen bewusst **nicht** in
`public/`: sie werden aus `site.config.json` erzeugt, siehe unten. Dasselbe gilt für
Glossar und FAQ, deren Text in `src/` steht — warum, steht im Abschnitt
über die Inhaltsseiten.

**Sprache im Code.** Bezeichner, Dateinamen, CSS-Klassen und
data-Attribute sind englisch, Kommentare und die Doku bleiben deutsch.
Sichtbare Texte gibt es in beiden Sprachen, Deutsch ist die Hauptsprache.

### Warum ein Worker vor den Assets

`run_worker_first` steht auf `["/*", "!/assets/*", "!/favicon.svg"]`.
Der Worker läuft also vor jeder Seite, aber nicht vor CSS, JS, Bildern und
dem Favicon. Die liefert Cloudflare direkt aus, ohne einen Worker zu
starten, und solche Abrufe zählen nicht gegen das Anfragekontingent. Ein
Seitenaufruf kostet damit eine Worker-Anfrage statt fünf oder sechs. Die
Security-Header für diese Dateien stehen in `public/_headers`; wer
`src/headers.ts` ändert, sieht dort mit nach.

Vor den Seiten kann der Worker sieben Dinge tun, die rein statisch nicht
gingen:

1. **Security-Header** auf jede Antwort legen.
2. **`www.mondlift.de`** dauerhaft auf die Apex-Domain umleiten.
3. **Personendaten einsetzen.** Name, Anschrift und E-Mail stehen nur in
   `site.config.json`. Die HTML-Dateien enthalten Platzhalter
   (`<span data-site="owner.name">`), die der HTMLRewriter serverseitig
   füllt. Es läuft also kein Client-JavaScript dafür — das Impressum ist
   auch mit abgeschaltetem JavaScript vollständig.
4. **Die Rückmeldung des Formulars rendern**, ebenfalls ohne JavaScript.
5. **`sitemap.xml`, `llms.txt`, die IndexNow-Schlüsseldatei und das
   Anschrift-Bild erzeugen**, alle aus derselben `site.config.json`.
6. **Strukturierte Daten einsetzen** und den dazu passenden sha256-Hash in
   die CSP schreiben — beides aus derselben Zeichenkette.
7. **Google Analytics einbinden**, aber nur, wenn eine Mess-ID gesetzt ist.
   Siehe „Reichweite".

Wer die Anschrift ändern will, ändert `site.config.json` und sonst nichts.
Für eine neue Seite gilt dasselbe: ein Eintrag in `pages`, und Sitemap wie
IndexNow-Meldung kennen sie.

### Die Animation

`public/assets/js/enterprise.js` zeichnet ein Huss Enterprise auf Canvas 2D,
ohne Libraries. Gerechnet wird in Metern im Weltsystem, projiziert mit einer
leichten Zentralprojektion und einer Kamera, die etwas von oben schaut.

Die Kamera steht auf der Seite der Kippachse. Man sieht das aufgerichtete
Rad also von vorn, und der Träger liegt dahinter — so, wie man das Geschäft
vom Platz davor kennt.

Zwei Dinge sind bewusst physikalisch statt nach Gefühl gelöst:

- **Das Kippen.** Das Rad dreht sich um eine waagerechte Achse an seiner
  hinteren Felgenkante. Genau so hebt sich das echte Fahrgeschäft aus der
  Waagerechten in die Senkrechte, und die Nabe steigt dabei von rund 2,6 m
  auf gut 10 m.
- **Die Gondelstellung.** Jede Gondel zeigt in Richtung der resultierenden
  Kraft aus Zentrifugalkraft und Schwerkraft. Daraus ergibt sich von selbst
  das richtige Bild: flach und langsam hängen die Gondeln nach unten, steil
  und schnell stehen sie radial ab. Es gibt dafür keine Sonderfälle im Code.

Das Aussehen folgt Referenzfotos eines Huss Enterprise:

- **Rad als Fachwerk.** Zwanzig Hauptträger, ein innerer Ring auf halbem
  Radius, dazwischen Dreiecke, die zusammen Rauten um den Ring bilden, und
  außen eine doppelte Felge mit Zickzack-Streben.
- **Gondeln als Käfige.** Dach, farbige Außenschale mit Zierband, offene
  Seiten mit Gitterstäben, Sitzschale innen. Die Schale ist der Rücken der
  Fahrgäste und dreht sich mit der Gondel: hängt sie, zeigt die Schale
  nach außen, steht sie radial ab, zeigt die Schale gegen die Achse.
- **Nabenkappe, Träger, Trailer.** Eine große glatte Kappe mit Lampenkranz,
  ein Kastenträger von der Kippachse zur Nabe mit zwei Hydraulikzylindern,
  darunter Trailer, Lagerböcke und ein Podest mit Lampen an der Kante.
- **Lampen dicht an dicht** auf der Felge, zwei auf jedem Träger, ein Kranz
  um die Kappe und je eine am Gondeldach.

Körper werden als Flächen mit einfacher Lambert-Schattierung gezeichnet,
und welche Seite einer Fläche zu sehen ist, entscheidet ihre Normale gegen
die echte Kameraposition. Der Bildausschnitt wird nicht geschätzt, sondern
aus der projizierten Hülle aller Gondelstellungen berechnet
(`fitScene()`), damit das Rad in jeder Neigung ins Bild passt und oben Platz
für den Titel bleibt.

Rücksicht auf das Gerät: Auflösung skaliert mit `devicePixelRatio` (gedeckelt
bei 2), bei dauerhaft langsamen Bildern wird die Zeichenfläche eine Stufe
kleiner, im versteckten Tab läuft keine Schleife, und bei
`prefers-reduced-motion: reduce` wird nur ein Standbild gezeichnet.

Ein Hinweis für alle, die daran weiterbauen: Die Glühbirnen werden
**unskaliert** aus vorgerenderten Sprites gestempelt. Ein skaliertes
`drawImage` lässt den Browser jedes Mal neu filtern und kostete in der
Messung rund 50 ms pro Bild — bei über 140 Lampen ist das der Unterschied
zwischen 12 und 60 Bildern pro Sekunde. Deshalb gibt es die Größenleiter in
`buildGlowSprites()`. Das Fachwerk dagegen ist billig: Linien kosten fast
nichts, und die Streben eines Feldes gehen in drei Pfaden auf einmal raus.

### Die 3D-Szene

`public/assets/js/enterprise-3d.js` ist das, was die Startseite tatsächlich
zeigt; die Canvas-Fassung oben springt nur ein, wenn Three.js oder WebGL
fehlen. Die Szene bildet den Mondlift nach, wie er am Platz steht:

- **Podium.** Runder Umlauf mit Geländern, vorn drei Stufen in
  Regenbogenfarben links und rechts der Kasse, in der Mitte die Grube mit
  dem Auflieger.
- **Ausleger.** Das Gelenk sitzt vorn hinter der Kasse. In Ruhe liegt der
  Ausleger waagerecht in der Grube, zwei Hydraulikzylinder heben ihn auf
  87 Grad. Aufgerichtet steht das Rad vorn über dem Eingang und zeigt mit der
  Nabenkappe zum Publikum, die Rückwand bleibt dahinter stehen.
- **Rad.** Kranz als Fachwerk, zwanzig Speichen in der Radebene und zwanzig
  Abspannungen vom Nabenkegel, um eine halbe Teilung versetzt. Lampen auf
  Felge und Abspannungen laufen als Lauflicht in drei Phasen.
- **Gondeln.** Zwanzig Tandemgondeln hängen an Konsolen direkt am Kranz und
  schwenken um eine Achse entlang der Felge: Wanne mit runden Enden,
  offener Rohrkäfig, farbiges Dach.
- **Fahrtablauf.** Stehen, anfahren bis 14 Umdrehungen in der Minute,
  aufrichten, oben halten, absenken, auslaufen. Die Fliehkraft an der
  Gondel folgt aus der Drehzahl (ω² · r / g, bei voller Fahrt gut 2 g), die
  Gondelstellung wie oben aus der resultierenden Kraft.

Damit die Seite flüssig läuft und schnell lädt:

- Feste Teile werden je Werkstoff zu einem Netz verschmolzen, die Gondeln
  als Instanzen gezeichnet. Ein Bild kostet rund 70 Zeichenaufrufe und
  90.000 Dreiecke, Schattendurchgang eingerechnet.
- Three.js kommt als verkleinerte Fassung (rund 166 kB übertragen statt
  375 kB) und wird in `index.html` per `modulepreload` schon im Kopf
  angefordert.
- Sobald der Text die Bühne verdeckt, wird nicht mehr gezeichnet; ebenso
  bei verstecktem Tab.
- Bleibt ein Gerät vier Sekunden lang unter 27 Bildern in der Sekunde,
  rechnet die Szene erst mit weniger Pixeln, danach ohne Schatten.

`/?t=30` friert die Fahrt bei Sekunde 30 ein. Das hilft beim Vergleich mit
Fotos und beim Erzeugen von Standbildern.

**Herkunft des Wandbilds.** `public/assets/img/back-wall.webp` ist aus acht
Tafeln der Mondlift-Rückwand zusammengesetzt. Die Vorlagen stammen aus dem
Planet-Coaster-Modell „Mondlift“ von Chaos im Steam Workshop
(<https://steamcommunity.com/sharedfiles/filedetails/?id=2860665873>) und
zeigen die Bemalung des echten Geschäfts. Die Rechte an der Malerei liegen
nicht bei diesem Projekt. Wer die Seite ohne die Datei ausliefert, bekommt
an ihrer Stelle eine einfarbige Rückwand, sonst ändert sich nichts.

### Das Kontaktformular

`POST /api/contact` nimmt Name, E-Mail und Nachricht entgegen. Der Ablauf:
Rate Limit, Feldprüfung, Turnstile, Zustellung per Mail. Fehlermeldungen
sind bewusst allgemein gehalten und verraten nichts über die Innereien.

Vier Sperren gegen Spam:

| Sperre | Wirkung |
|--------|---------|
| Honigtopf-Feld | für Besucher unsichtbar; ausgefüllt heißt abgewiesen |
| Rate Limit pro IP | 3 Einsendungen je Minute |
| Strenges Rate Limit | 1 je Minute, nur ohne Turnstile-Token (greift nur, wenn `REQUIRE_TURNSTILE` aus ist) |
| Cloudflare Turnstile | Pflicht, serverseitig geprüft, inklusive Aktion und Hostname |

Zwei Entscheidungen, die man kennen sollte:

**Ohne JavaScript kein Formular.** Turnstile braucht JavaScript, um
überhaupt ein Token zu erzeugen. Anfangs durfte das Formular auch ohne
JavaScript senden und war dann nur über das strenge Rate Limit gesichert.
Genau darüber kam Spam herein, deshalb steht `REQUIRE_TURNSTILE` in
`src/contact.ts` jetzt auf `true`: Einsendungen ohne gültiges Token werden
mit dem Status `nojs` abgewiesen, und die Seite verweist auf die direkte
E-Mail-Adresse (auch per `<noscript>` schon vor dem Absenden). Auf `false`
gesetzt, gilt wieder der alte Weg mit strengem Rate Limit.

**Die Absenderadresse ist immer die eigene Domain**, niemals die des
Besuchers. Sonst sähe die Mail wie eine Fälschung aus und würde an SPF und
DMARC scheitern. Die Adresse des Besuchers steht in `Reply-To`, man kann
also einfach antworten.

Das Rate-Limiting-Binding kennt nur Zeitfenster von 10 oder 60 Sekunden.
Längere Fenster, etwa „fünf pro Stunde", bräuchten KV oder ein Durable
Object — für diese Seite wäre das überdimensioniert.

### Gastspielarchiv

Unter `/gastspiele` und `/en/sightings` können Besucher ein Gastspiel mit Volksfest, Ort, Zeitraum und optionalem Quellenlink einreichen. Beide Sprachfassungen zeigen dieselben freigegebenen Meldungen. In der Verwaltung unter `/admin/gastspiele` lassen sich offene und veröffentlichte Einträge bearbeiten. Eine offene Meldung bleibt nach dem Speichern offen. „Freigeben“ veröffentlicht sie, „Ablehnen“ entfernt sie. Eigene Einträge erscheinen mit „Anlegen und veröffentlichen“ sofort im Archiv. Veröffentlichungen lassen sich später zurücknehmen.

Jede neue Besuchermeldung erzeugt einen Versandauftrag an `CONTACT_TO_EMAIL` über `CONTACT_MAILER` und `CONTACT_FROM_EMAIL`. Die Nachricht enthält die Meldungsnummer und den Link zur geschützten Warteliste. Falls die Zustellung scheitert, bleibt der Auftrag für den nächsten Versuch gespeichert. Bei einem Abbruch nach erfolgter Zustellung und vor der Bestätigung im Archiv kann eine Mail erneut eintreffen.

Die Worker-Secrets `SIGHTINGS_ADMIN_USER` und `SIGHTINGS_ADMIN_PASSWORD` enthalten die Zugangsdaten. Zum Anlegen oder Wechseln jeweils `npx wrangler secret put <NAME>` verwenden, lokal beide in `.dev.vars` setzen. Die Anmeldung prüft beide Werte und ein Turnstile-Token mit der Aktion `admin_login`. Eine Sitzung gilt eine Stunde und endet beim Abmelden. Eine Änderung der Zugangsdaten macht laufende Sitzungen ungültig. Die Administration ist nur über den direkten Pfad erreichbar. Das SQLite-basierte Durable Object wird über die Migration in `wrangler.jsonc` bereitgestellt.

Das öffentliche Archiv läuft in `src/index.ts` durch denselben HTMLRewriter wie die statischen Seiten und bekommt so hreflang, Sprachschalter, strukturierte Daten und das Einwilligungsbanner. Die Verwaltung bleibt ausgenommen, dort lädt kein Analytics. Wird eine Meldung abgewiesen, kommt das Formular mit den Eingaben und einem Hinweis am betroffenen Feld zurück.

### Tests

`npm test` bündelt den Worker, startet ihn in workerd und prüft alle Seiten aus `site.config.json` (Titel, Beschreibung, Canonical, hreflang, interne Links, CSP) sowie den Weg einer Gastspielmeldung vom Absenden über die Freigabe bis zur Rücknahme. Turnstile ist dabei simuliert, Mails werden nicht verschickt.

## Die Inhaltsseiten

Bis vor kurzem hatte die Seite vier Seiten, davon zwei rechtliche, und auf
der Startseite stand außer Titel und Tagline kein Satz. Für eine Hommage
reicht das; für etwas, das gefunden und zitiert werden kann, nicht. Dazu
kamen deshalb vier Seiten:

| Pfad | Inhalt |
|------|--------|
| `/mondlift` | Das Gerät: Steckbrief, Besitzergeschichte, Ablauf der Fahrt |
| `/enterprise` | Die Bauform: Herkunft bei Schwarzkopf und Huss, Technik, Hersteller, Varianten |
| `/glossar` | Zwanzig Begriffe von Radkranz bis Beschickung |
| `/fragen` | Häufige Fragen, die Quellenlage und die strittigen Angaben |

### Die Regel für den Inhalt

Bei der Recherche kam heraus, dass sich die zugänglichen Quellen an
mehreren Stellen widersprechen: das Baujahr des Mondlifts (1976 oder 1978),
die Stückzahl der gebauten Enterprise (74, rund 50, über 75 oder etwa 64),
die Drehzahl, die Wiesn-Teilnahme nach dem Besitzerwechsel.

Daraus folgt die Regel, nach der alle Inhaltsseiten geschrieben sind:
**jede Zahl nennt ihre Quelle, und strittige Zahlen bleiben strittig.** Wo
die Quellen auseinandergehen, stehen beide Werte, und am Ende jeder Seite
steht, welche Quelle welche Angabe trägt.

Das ist keine Koketterie mit der eigenen Unsicherheit, sondern der Grund,
warum die Seite überhaupt als Quelle taugen kann. Eine Fanseite, die sich
sicherer gibt als ihre Quellen, ist für niemanden zitierfähig — für ein
Sprachmodell so wenig wie für einen Menschen.

### Warum Glossar und FAQ in `src/` stehen

Von diesen beiden Listen gibt es jeweils zwei Fassungen: die sichtbare und
die maschinenlesbare (`DefinedTermSet` und `FAQPage`). Zwei Fassungen
desselben Textes laufen auseinander, sobald jemand nur eine davon anfasst —
und bei FAQ-Daten verlangt Google ausdrücklich, dass beide übereinstimmen.

Deshalb steht der Text einmal als Daten in `src/glossary.ts` und
`src/faq.ts`, je Sprache eine Liste, und beide Fassungen entstehen daraus:
das HTML serverseitig über die Platzhalter `<div data-glossary>` und
`<div data-faq>`, die strukturierten Daten in `src/structured-data.ts`.
Wer einen Begriff ändert, ändert eine Zeile, und die Zeile in der anderen
Sprache steht an derselben Stelle der anderen Liste.

Prosaseiten bleiben dagegen normales HTML in `public/`. Dort gibt es nichts
zu synchronisieren, und eine Textseite, die man nur noch über einen
Generator lesen kann, wäre ein schlechter Tausch.

### Der Steckbrief steht in der Config

Die Daten des Geräts — Hersteller, Baujahr, Maße, Gondeln, Betreiber —
stehen unter `ride` in `site.config.json` und werden an zwei Stellen
eingesetzt: in die Tabelle auf `/mondlift` über die vorhandenen
`data-site`-Platzhalter (`<dd data-site="ride.height">`) und in die
strukturierten Daten. Eine Zahl, zwei Ausgaben. Es ist dieselbe Regel, nach
der Anschrift und Sitemap schon arbeiten.

## Zwei Sprachen

Die Seite gibt es auf Deutsch und Englisch. Deutsch ist die Hauptsprache
und liegt an der Wurzel, Englisch unter `/en` mit englischen Adressen:

| Deutsch | Englisch |
|---------|----------|
| `/` | `/en` |
| `/mondlift` | `/en/mondlift` |
| `/enterprise` | `/en/enterprise` |
| `/glossar` | `/en/glossary` |
| `/fragen` | `/en/faq` |
| `/sitemap` | `/en/sitemap` |
| `/kontakt` | `/en/contact` |
| `/impressum` | `/en/legal-notice` |
| `/datenschutz` | `/en/privacy` |

Die englischen Seiten sind eigene HTML-Dateien in `public/en/` (die
Startseite ist `public/en.html`, damit sie unter `/en` ohne Schrägstrich
liegt). Übersetzt wird von Hand, nicht zur Laufzeit. Was der Worker selbst
schreibt, kennt beide Sprachen und richtet sich nach dem Pfad: alles unter
`/en` ist Englisch.

- **hreflang.** Jede Seite bekommt im Kopf Verweise auf alle Fassungen und
  `x-default` auf die deutsche. Die stehen nicht in den HTML-Dateien,
  sondern kommen aus `pages` in `site.config.json`, genau wie die
  Sitemap.
- **Sprachumschalter.** `<a data-lang-switch>` in Navigation und Fußzeile
  zeigt auf dieselbe Seite in der anderen Sprache.
- **Glossar, FAQ, Seitenliste, Steckbrief, Datum und Zitiervorschlag**
  setzt der Worker in der Sprache der Seite ein.
- **Kontaktformular.** Die englische Seite schickt an
  `/api/contact?lang=en`; Rückmeldung, Weiterleitung und Turnstile-Widget
  sind dann englisch.
- **Strukturierte Daten.** Gerät, Bauform, Herausgeber und Website haben
  in beiden Sprachen dieselbe `@id`, die Seiten verweisen über
  `workTranslation` und `translationOfWork` aufeinander.
- **Markdown und llms.txt.** Die englischen Inhaltsseiten haben eigene
  `.md`-Fassungen (`/en/mondlift.md` usw.), `llms.txt` bekommt einen
  englischen Abschnitt, `llms-full.txt` enthält beide Sprachen.
- **Impressum und Datenschutz** sind auf Englisch als Übersetzung
  gekennzeichnet; rechtlich maßgeblich bleibt die deutsche Fassung.

Eine neue Seite braucht damit: die HTML-Datei in beiden Sprachen und einen
Eintrag in `pages` mit beiden Blöcken. Fehlt eine Sprache, bekommt die
Seite keine hreflang-Verweise, und der Umschalter führt zur Startseite der
anderen Sprache.

## Strukturierte Daten

`GET` auf eine Inhaltsseite liefert im Kopf einen Block
`<script type="application/ld+json">` mit `WebSite`, `Person`, `WebPage`,
`BreadcrumbList` und — je nach Seite — dem Steckbrief des Geräts, der
Bauform, dem Glossar als `DefinedTermSet` oder den Fragen als `FAQPage`.

### Wie das mit der engen CSP zusammengeht

Im BACKLOG stand lange, dass das nicht geht, und die Begründung war
richtig: `script-src 'self'` erlaubt keine Inline-Skripte, und JSON-LD ist
technisch eines. Erlauben ließe es sich über einen sha256-Hash in der CSP —
aber der müsste bei jeder Änderung des Blocks von Hand nachgezogen werden,
und wenn das jemand vergisst, verschwinden die Daten stillschweigend.

Der Schluss daraus war nicht nötig. Der Worker erzeugt den Block **und**
rechnet den Hash über genau die Zeichenkette, die er ausliefert:

```
const daten = await strukturierteDaten(url.pathname);   // { json, hash }
injectSiteConfig(asset, { jsonLd: daten?.json });       // in den <head>
withSecurityHeaders(body, url, [daten.hash]);           // in die CSP
```

Beide kommen aus derselben Quelle, also kann der Hash nicht veralten, und
von Hand steht er nirgends im Repo. Die CSP bleibt eng: kein
`'unsafe-inline'`, pro Seite genau ein zusätzlicher Hash — und Seiten ohne
Block, etwa Impressum und Datenschutz, bekommen auch keinen.

Zwei Kleinigkeiten, die daran hängen:

- Der Block wird mit `element.append(..., { html: true })` eingefügt, nicht
  mit `setInnerContent` als Text. Maskierter Text wäre eine andere
  Zeichenkette als die, über die der Hash gerechnet wurde — der Browser
  würde den Block dann verwerfen.
- Im JSON wird jedes `<` als `\u003c` geschrieben. Sonst könnte ein Text
  darin die Folge `</script>` bilden und das Element vorzeitig schließen.

Gerechnet wird einmal je Isolate und Pfad; danach kommen Block und Hash aus
einer Map.

## llms.txt und die KI-Crawler

Die Seite möchte als Quelle benutzt werden — von Suchmaschinen und von
Sprachmodellen. Zwei kleine Dinge sagen das ausdrücklich.

**`robots.txt`** nennt GPTBot, ClaudeBot, PerplexityBot, Google-Extended und
die übrigen namentlich und erlaubt ihnen alles. Erlaubt waren sie durch
`User-agent: *` schon vorher; der Unterschied ist, dass es jetzt dasteht —
bei diesen Crawlern wird eine fehlende Erlaubnis oft als Verbot gelesen.

**`GET /llms.txt`** liefert ein kurzes Inhaltsverzeichnis in Markdown, nach
der Konvention von llmstxt.org und aus derselben Seitenliste erzeugt wie
die Sitemap: Titel, ein Satz zur Seite, die Seiten mit je einer Zeile, der
Steckbrief, die strittigen Angaben — und ein letzter Abschnitt, der der
eigentliche Grund für die Datei ist: **wofür diese Seite keine Quelle
ist.** Kein Terminkalender, keine Preise, keine Herstellerunterlagen. Ein
Modell, das daraus sonst einen Termin für das nächste Volksfest ableitet,
hätte ein Datum erfunden und diese Seite als Beleg genannt.

Die Datei zeigt auf die **Markdown-Fassungen** der Inhaltsseiten und nennt
zu jeder die HTML-Adresse, unter der zu zitieren ist. Dazu kommt ein
Abschnitt „Kurz gesagt" mit den fünf Sätzen, die ein Modell am ehesten
braucht, jeder mit einer Angabe, die auf den Seiten belegt ist.

### Markdown-Fassungen und llms-full.txt

Jede Inhaltsseite gibt es zusätzlich als Markdown unter derselben Adresse
mit `.md`: `/index.md`, `/mondlift.md`, `/enterprise.md`, `/fragen.md`,
`/glossar.md`. `/llms-full.txt` enthält alle fünf in einer Datei.

Gedacht ist das für Modelle und Werkzeuge, die eine Seite zur Laufzeit
abholen, um eine Antwort zu belegen: ohne Navigation und Fußzeile, mit
Adresse, Stand und Herausgeber im Kopf, damit ein Zitat beides trägt.

Erzeugt werden die Fassungen aus dem ausgelieferten HTML selbst, nach dem
Einsetzen von Config-Werten, Glossar und FAQ (`src/markdown.ts`). Es gibt
also keinen zweiten Text im Repo, der auseinanderlaufen könnte. Gelesen
wird nur `<main>`; der Umwandler kennt genau die Elemente, die in `public/`
vorkommen. Wer dort ein neues Element einführt, sollte einen Blick auf die
`.md`-Fassung werfen.

Für Suchmaschinen bleibt die HTML-Seite maßgeblich: jede Markdown-Antwort
trägt `Link: <…>; rel="canonical"` auf sie, es entsteht kein doppelter
Inhalt. Umgekehrt verweist jede Inhaltsseite im Kopf mit
`<link rel="alternate" type="text/markdown">` auf ihre Fassung.

### Zitiervorschlag

Unter jeder Inhaltsseite steht ein fertiger Zitiervorschlag: Titel, Seite,
Stand, Adresse. Der Worker setzt ihn über `<p data-citation>` aus der
Seitenliste ein, das Datum ist das `lastmod` der Seite. Personennamen
stehen bewusst nicht darin; wer hinter der Seite steht, sagt das Impressum.

In den strukturierten Daten trägt jede Seite dazu `author`,
`datePublished` und `dateModified`, und die Fragen-Seite ist mit dem Gerät
und der Bauform verknüpft.

## Link-Vorschau

`og:image` zeigt auf `/assets/og/mondlift.png`, ein Standbild von 1200×630
Pixeln. Die Startseite trägt zusätzlich `og:video` mit
`/video/mondlift.mp4`. Beide zeigen dieselbe Bühne, den Kopf der Startseite
mit Namensschild, Unterzeile und der 3D-Szene: das Bild mit aufgerichtetem
Rad, das Video fünfzehn Sekunden lang, wie das Rad anfährt und sich
aufrichtet (H.264, ohne Ton).

```bash
node scripts/og-image.mjs
node scripts/og-video.mjs
```

Beide Skripte öffnen die Startseite in Chromium und steuern es über das
DevTools-Protokoll; eine Bibliothek braucht es dafür nicht. Was sie teilen,
steht in `scripts/og-stage.mjs`. Gebraucht werden Chromium, Netz für
Three.js und ffmpeg — fürs Video zwingend, fürs Bild nur, um es auf 256
Farben und damit auf rund 130 kB zu bringen.

Damit das Ergebnis nach jedem Lauf gleich aussieht, bekommt die Seite eine
eigene Uhr untergeschoben: `performance.now()` und `requestAnimationFrame`
laufen nur weiter, wenn das Skript einen Schritt macht, und die
CSS-Animationen des Namensschilds folgen derselben Zeit. Das Video entsteht
so Bild für Bild, und es spielt keine Rolle, wie schnell der Rechner die
Szene zeichnet. Das Standbild friert die Fahrt mit `?t=24` ein.

Zwei Dinge weichen von der Seite ab: Der Sprunglink am unteren Rand fehlt,
und die Unterzeile steht unten statt unter dem Schild. Im flachen
Vorschauformat reicht das aufgerichtete Rad bis unter das Schild und würde
sie sonst verdecken.

Der Weg über Dateien ist Absicht: `og:image` braucht ein Rasterbild, SVG
nimmt dort fast niemand an, und ein PNG-Encoder im Worker hätte keinen
zweiten Verwendungszweck. Bild und Video sind damit die Stelle, an der die
Regel „alles aus `site.config.json`" nicht trägt — neu gebaut werden müssen
beide, wenn sich die Szene, das Schild oder der Kopf der Startseite ändert.

**Wer das Video abspielt.** Nur Dienste, die Videos fremder Seiten in der
Vorschau zulassen, etwa Discord oder Telegram. Alle anderen nehmen das
Standbild, deshalb bleibt `twitter:card` unverändert. Die Unterseiten haben
das Video nicht; dort wäre ein Fahrgeschäft in Bewegung über einem Glossar
eher Ablenkung.

**Warum das Video über den Worker läuft.** Cloudflare beantwortet eine
Anfrage mit `Range` an ein Static Asset mit `200` und der ganzen Datei.
Safari und alles, was auf Apples Abspieler aufsetzt, spielt ein Video aber
nur ab, wenn der Server Teilstücke liefert. Das Video liegt deshalb nicht
unter `/assets/`, sondern unter `/video/`, und `src/video.ts` schneidet das
verlangte Stück selbst heraus (`206`, `Accept-Ranges`, `If-Range`, `416`).
Das kostet eine Worker-Anfrage je Abruf; bei einer Datei, die nur
Link-Vorschauen laden, fällt das nicht ins Gewicht.

**Fremde Seiten dürfen beides einbinden.** Bild und Video tragen
`Cross-Origin-Resource-Policy: cross-origin`, alles andere bleibt bei
`same-origin`. Manche Foren und Web-Clients binden Vorschauen direkt im
Browser des Lesers ein, und der würde sie sonst verwerfen. Fürs Bild steht
die Ausnahme in `public/_headers`, fürs Video in `src/headers.ts`.

## Reichweite

Wie sich messen lässt, ob das alles etwas bringt — und warum die Empfehlung
nicht Google Analytics heißt —, steht in [BACKLOG.md](BACKLOG.md). Kurz:
Search Console und Bing Webmaster Tools kosten keine Zeile Code und keinen
Cookie-Banner, und sie beantworten die Fragen, um die es hier geht.

### Google Analytics

GA4 ist eingebaut und an (`GA_MEASUREMENT_ID` = `G-6T0V4MT2S8` in
`wrangler.jsonc`), geladen wird `gtag.js` direkt. Abgeschaltet ist es,
sobald dort die `GA_MEASUREMENT_ID` leer ist. Dann ändert sich gegenüber vorher
nichts: kein Banner, kein Skript, keine Google-Quellen in der CSP, die
Datenschutzerklärung in der Fassung ohne Tracking.

Einschalten heißt: eine GA4-Mess-ID (`G-...`) oder eine Container-ID des
Tag Managers (`GTM-...`) eintragen und deployen. Mit `G-` lädt die Seite
`gtag.js` direkt, mit `GTM-` lädt sie `gtm.js`, und was dann gemessen wird,
steht im Container. Das Snippet, das Google für den Tag Manager vorgibt,
wird dafür nicht eingefügt: sein Inline-Skript ließe die CSP nicht zu, und
es würde vor der Einwilligung laden. `consent.js` macht dasselbe, nur
später. Danach

- bekommt jede Seite `<meta name="ga-measurement-id">` und
  `/assets/js/consent.js` (Texte auf Deutsch oder Englisch, je nach Seite),
- erscheint beim ersten Besuch unten ein Banner mit „Ablehnen" und
  „Zulassen", beide gleich gewichtet,
- lädt `gtag.js` bzw. `gtm.js` erst nach „Zulassen"; vorher geht keine
  Anfrage an Google,
- erlaubt die CSP die Quellen von Google (`src/headers.ts`),
- zeigt die Datenschutzerklärung den GA-Abschnitt samt Knopf zum Ändern der
  Wahl. Die Blöcke dafür tragen `data-analytics="on"` bzw. `"off"`, der
  Worker lässt nur die passende Fassung stehen.

Die Wahl liegt zwölf Monate im localStorage. Ein Widerruf löscht die
GA-Cookies und lädt die Seite neu. Mit einer `G-`-ID sind Google Signals
und Werbefunktionen im Code abgeschaltet; mit dem Tag Manager gehört das in
die GA-Verwaltung (Datenerfassung, Google Signals aus). Der Container
sollte nur das GA4-Tag enthalten: Tags mit eigenem Inline-Code („Benutzer-
definiertes HTML“) blockiert die CSP, und Werbe-Tags deckt die
Datenschutzerklärung nicht ab. Im GA-Konto gehören außerdem erledigt: die
Datenverarbeitungsbedingungen akzeptieren und die Datenaufbewahrung auf
14 Monate stellen, weil die Datenschutzerklärung das so nennt.

Previews haben eine eigene, leere `GA_MEASUREMENT_ID`, damit Testbesuche
nicht in der Statistik landen. Lokal lässt sich das Banner mit
`npx wrangler dev --var GA_MEASUREMENT_ID:G-TEST12345` ansehen.

## Sitemap

`GET /sitemap.xml` wird vom Worker aus `site.config.json` erzeugt. Die
Seitenliste steht dort unter `pages`, die Domain unter `site.url`:

```json
"pages": [
  {
    "id": "glossary",
    "changefreq": "monthly",
    "priority": "0.7",
    "de": { "path": "/glossar", "title": "Glossar", "summary": "…", "lastmod": "2026-10-18" },
    "en": { "path": "/en/glossary", "title": "Glossary", "summary": "…", "lastmod": "2026-11-25" }
  }
]
```

Jede Seite steht einmal da, mit einem Block pro Sprache. Daraus macht
`src/pages.ts` eine flache Liste, in der jede Fassung ihre Gegenstücke
kennt. In der Sitemap steht jede Adresse einzeln, jeweils mit
`xhtml:link`-Verweisen auf alle Sprachfassungen und `x-default` auf die
deutsche.

Eine fertige Datei in `public/` wäre die zweite Stelle im Repo, an der
Seitenliste, Domain und Datum stehen — und die läuft mit der Zeit
auseinander. So gibt es nur eine, und `scripts/indexnow.mjs` liest dieselbe
Liste.

Von den drei Angaben je Seite wertet Google nur `lastmod` aus; `changefreq`
und `priority` ignoriert es seit Jahren. Sie stehen trotzdem drin, weil
andere Suchmaschinen sie weiterhin lesen und sie nichts kosten.

### Lesbar im Browser

`sitemap.xml` ist eine Datei für Maschinen. Damit sie trotzdem lesbar ist,
steht in Zeile zwei eine Verarbeitungsanweisung:

```xml
<?xml-stylesheet type="text/xsl" href="/sitemap.xsl"?>
```

Der Browser wandelt das XML damit beim Anzeigen in HTML um — eine Tabelle
mit Adresse, Datum, Häufigkeit und Priorität, im Seitenlayout. Für
Suchmaschinen ändert sich nichts: sie lesen das unveränderte XML, die
Anweisung ist für sie ein Kommentar.

Das Aussehen kommt aus `/assets/css/style.css`, mit denselben Klassen wie
jede andere Seite (`page`, `nav`, `wrap`, `tabelle`, `foot`). Deshalb steht
in `src/sitemap-xsl.ts` kein eigenes Farbschema, das beim nächsten Umbau des
Stylesheets zurückbliebe — die Ansicht erbt die CI, statt sie nachzubauen.
Ein `<style>`-Block wäre ohnehin nicht möglich: die CSP dieser Antwort
erlaubt keine Inline-Styles, und sie gilt auch für das Ergebnis der
Umwandlung.

**Mit Verfallsdatum.** Chrome entfernt XSLT mit Version 158 am 17. November
2026, Firefox und WebKit haben dasselbe angekündigt
([Ankündigung](https://developer.chrome.com/docs/web-platform/deprecating-xslt)).
Danach zeigt ein Browser hier wieder rohes XML — kein Schaden, nur der
Zustand von vorher, und die Sitemap funktioniert davon unabhängig weiter.

Für die Zeit danach gibt es `/sitemap`: dieselbe Liste als gewöhnliche
Seite, aus derselben `pages`-Liste erzeugt (`src/page-list.ts`), mit dem
Satz zu jeder Seite und dem Stand der letzten Änderung. Die braucht kein
XSLT. Beide Fassungen sind in der XSLT-Ansicht verlinkt, und in der
`sitemap.xml` steht ein Kommentar mit dem Hinweis.

| Adresse | für | Form |
|---------|-----|------|
| `/sitemap.xml` | Suchmaschinen | XML, mit Stylesheet-Anweisung |
| `/sitemap.xsl` | Browser | die Ansicht darüber, solange es XSLT gibt |
| `/sitemap` | Menschen | eine normale Seite, dauerhaft |

## robots.txt

Wird ebenfalls vom Worker aus `site.config.json` erzeugt (`src/robots.ts`).
Vorher lag die Datei in `public/` und trug die Sitemap-Adresse
ausgeschrieben — damit stand die Domain an einer zweiten Stelle, die
niemand anfasst, wenn sie sich ändert.

Inhaltlich: alles offen, für Suchmaschinen und für KI-Crawler. Die
einzelnen KI-Crawler stehen ausdrücklich mit `Allow: /` da, weil bei ihnen
sonst oft angenommen wird, eine fehlende Erlaubnis sei ein Verbot.

Nicht gesperrt sind die Adressen des Vorbesitzers — warum, steht im
nächsten Abschnitt.

## Die Altlasten der Domain

Vor dieser Seite lief unter `mondlift.de` ein WordPress mit völlig anderem
Inhalt. Google kennt diese Adressen noch und ruft sie weiter ab; in der
Search Console tauchen sie als Beispiele auf:

```
/zwillingsseelen-und-sexualitat/
/page/2/
/wp-content/plugins/*
```

Das ist normal für eine übernommene Domain und schadet dem Ranking nicht —
es sind Fehler auf Adressen, die es nicht gibt, keine Mängel auf Seiten,
die es gibt. Es verschwindet aber nur, wenn die Antwort stimmt.

**Was nicht hilft:**

- *Auf die Startseite weiterleiten.* Eine Weiterleitung auf etwas
  thematisch Fremdes wertet Google als „Soft 404" und behandelt sie
  schlechter als einen klaren Fehler.
- *In `robots.txt` sperren.* Eine gesperrte Adresse darf nicht abgerufen
  werden — also erfährt die Suchmaschine nie, dass es sie nicht mehr gibt.
  Gesperrte Altlasten bleiben länger stehen als offene. Sie müssen abrufbar
  bleiben, um sterben zu können.
- *Das Entfernen-Werkzeug der Search Console.* Blendet eine Adresse ein
  halbes Jahr aus und löscht nichts.

**Was hilft**, ist die genauere Antwort: `410 Gone` statt `404 Not Found`.
Beides nimmt die Adresse mit der Zeit aus dem Index, `410` sagt dabei
„endgültig weg" statt „gerade nicht da" und wird schneller verarbeitet.

`src/legacy-urls.ts` erkennt zwei Gruppen:

1. **WordPress-Spuren.** `/wp-*`, `/xmlrpc.php`, `*.php`, `/page/2/`,
   `/category/…`, `/2021/07/`, `/feed/`, dazu Query-Parameter wie `?p=123`
   auf der Startseite. Das kann es hier nie geben — dieses Projekt ist ein
   Worker mit neun statischen Seiten in zwei Sprachen.
2. **Adressen mit Schrägstrich am Ende.** Keine Adresse dieser Seite endet
   so, WordPress-Permalinks dagegen immer. Ist es sonst eine echte Seite
   (`/glossar/`), wird auf die kanonische Form umgeleitet; sonst `410`.

Alles andere bleibt `404`: ein Tippfehler in einem fremden Link soll ein
weicher Fehler bleiben, kein Grabstein. Die eigenen Seiten werden vor allen
Mustern geprüft, damit ein fremder Zählparameter am Link nie eine Seite
beerdigt, die es gibt.

Nebeneffekt, nicht der Zweck: ein großer Teil der automatischen
Angriffsversuche sucht genau diese Pfade und bekommt jetzt eine kurze
Antwort, ohne das Asset-Binding zu beschäftigen.

### Warum das Datum pro Seite steht

Hier stand vorher ein Datum für alle Seiten, `site.lastUpdated`, mit der
Begründung: die Seiten werden gemeinsam deployt, ein zweites Datum je Seite
wäre Buchhaltung ohne Nutzen. Die Annahme stimmt nicht. Die Seiten ändern
sich nicht gemeinsam — der Kontakt stand zuletzt am 7.10. an, die
Inhaltsseiten am 8.10. Mit einem gemeinsamen Datum behauptet die Sitemap
bei jeder Textänderung irgendwo, alle Seiten seien neu. Seit das
Nachschlagewerk dazugekommen ist, gilt das erst recht: an einem Glossar
ändert sich etwas, ohne dass das Impressum davon weiß.

Das ist nicht nur ungenau, es kostet die Angabe ihre Wirkung: Google
benutzt `lastmod` nur so lange, wie es dem Verhalten der Seiten entspricht,
und verwirft das Feld, wenn es sich als unzuverlässig erweist. Ein Datum,
das für alle Seiten gleichzeitig springt, ist genau dieser Fall.

Deshalb hat jede Seite ihr eigenes `lastmod`. Die Regel dafür ist
unverändert: **Datum der letzten inhaltlichen Änderung**. Wer den Text einer
Seite ändert, zieht deren Datum mit; wer nur an der Technik schraubt, lässt
alle stehen. Fehlt der Eintrag bei einer Seite, nimmt der Worker
`site.lastUpdated` als Rückfall.

`site.lastUpdated` bleibt dafür und für seine zweite Aufgabe: es steht als
„Stand:“ unter Impressum und Datenschutz.

`priority` ist absichtlich als Zeichenkette notiert. Als Zahl würde `1.0`
beim Serialisieren zu `1`, und das ist ein unnötiger Unterschied zwischen
Config und ausgelieferter Datei.

### ETag für die erzeugten Dateien

Sitemap, Anschriftsbild und IndexNow-Schlüsseldatei entstehen im Worker und
ändern sich nur mit einem Deploy. Sie bekommen deshalb in `src/cache.ts`
einen ETag über ihren Inhalt, und ein passendes `If-None-Match` beantwortet
der Worker mit `304` ohne Rumpf.

Das zahlt sich vor allem bei der Sitemap aus, die Googlebot regelmäßig
nachsieht, und beim Anschriftsbild, das bei jedem Besuch des Impressums
geladen wird. Nebeneffekt: der Inhalt wird einmal je Isolate erzeugt statt
einmal pro Anfrage — die Glyphenumrisse der Anschrift werden also nicht
mehr bei jedem Aufruf zusammengesetzt.

Der ETag ist ein FNV-1a-Hash über den Inhalt mit der Byte-Länge davor, als
schwacher ETag (`W/"…"`) ausgezeichnet. Keine Kryptografie, und das ist
richtig so: ein ETag muss sich ändern, wenn sich der Inhalt ändert, und
nicht fälschungssicher sein.

## IndexNow

IndexNow ist ein Protokoll, mit dem man Suchmaschinen aktiv mitteilt, dass
sich eine Adresse geändert hat, statt auf den nächsten Crawl zu warten.
Teilnehmer sind unter anderem Bing, Yandex, Seznam und Naver — **Google
nicht**; dort zählt weiter die Sitemap.

Zwei Teile:

**Die Schlüsseldatei.** Das Protokoll verlangt einen Nachweis, dass man die
Domain kontrolliert: der Schlüssel muss unter
`https://mondlift.de/<schlüssel>.txt` abrufbar sein und genau den Schlüssel
enthalten. Der Worker beantwortet diesen einen Pfad; der Schlüssel steht in
`site.config.json` unter `indexNow.key`.

Er gehört **nicht** in `wrangler secret put`. Er ist öffentlich — jede
Suchmaschine lädt die Datei — und als Secret oder `vars`-Eintrag stünde
derselbe Wert zweimal im Repo, einmal für den Worker und einmal für das
Skript. Geheim muss er nicht sein, nur schwer zu erraten; deshalb eine
Zufallsfolge. Wechseln heißt: neuen Wert eintragen, deployen, neu melden.
Erlaubt sind 8 bis 128 Zeichen aus `a-z`, `A-Z`, `0-9` und Bindestrich.

**Die Meldung.** Die hängt am Push auf `main`, nicht am Deploy — warum,
steht gleich unten. `.github/workflows/indexnow.yml`:

```yaml
- run: node scripts/indexnow.mjs --changed --recent --wait-live
```

Dazu bleibt der npm-Hook für den Fall, dass jemand von Hand deployt:

```json
"deploy":     "wrangler deploy",
"postdeploy": "node scripts/indexnow.mjs --changed --recent"
```

Von Hand geht natürlich weiter alles:

```bash
npm run indexnow                        # alle Seiten aus der Config
npm run indexnow -- /kontakt            # nur diese Seite
npm run indexnow -- --changed           # nur was dieser Commit ändert
npm run indexnow -- --recent            # nur kürzlich geänderte (7 Tage)
npm run indexnow -- --recent=30         # dasselbe mit anderem Fenster
npm run indexnow -- --since=2026-10-01  # alles ab diesem Datum
npm run indexnow -- --dry-run           # nur zeigen, was gesendet würde
npm run indexnow -- --curl              # dieselbe Meldung als curl-Befehle
```

Das Skript prüft zuerst, ob die Schlüsseldatei live erreichbar ist und den
richtigen Wert enthält — der häufigste Fehler ist ein Melden vor dem
Deploy, und ohne diese Prüfung sieht man das erst am `403` der
Suchmaschine. Danach geht eine Anfrage an `api.indexnow.org`, die an alle
teilnehmenden Suchmaschinen verteilt. `200` heißt angenommen, `202` heißt
angenommen und der Schlüssel wird noch geprüft — beides ist Erfolg.

### Warum am Push und nicht am Deploy

Der naheliegende Ort war der npm-Hook `postdeploy`: `npm run deploy` deployt
und meldet. Nur deployt hier niemand von Hand. Dieses Repo ist über
**Workers Builds** mit Cloudflare verbunden, und das führt bei einem Push
seinen eigenen Befehl aus — voreingestellt `npx wrangler deploy`
([Cloudflare-Doku](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)).

Daran ist npm gar nicht beteiligt. Ein npm-Hook löst nur aus, wenn jemand
das zugehörige npm-Skript startet:

```
npm run deploy      ->  deploy, danach postdeploy
npx wrangler deploy ->  nur wrangler, npm sieht davon nichts
```

Die Meldung unterblieb deshalb stillschweigend — kein Fehler, keine
Warnung, nur nichts.

Der Workflow hängt sie stattdessen an den Push, der den Deploy auslöst.
Damit ist es egal, wer deployt. Die Alternative wäre, im Dashboard unter
*Settings → Build* den Deploy-Befehl auf `npm run deploy` zu setzen; dann
liefe der Hook wieder. Das steht aber nur im Cloudflare-Dashboard, also an
einer Stelle, die niemand im Repo sieht und die beim nächsten Neuverbinden
der Git-Anbindung auf die Voreinstellung zurückfällt. Genau so ist die
Meldung schon einmal ausgefallen.

### Was gemeldet wird: `--changed`

IndexNow ist dafür gedacht, **Änderungen** zu melden. Alle neun Seiten bei
jedem Push zu melden macht aus dem Signal Rauschen.

`--changed` liest `site.config.json` aus dem vorigen Commit (`HEAD~1`) und
nimmt die Seiten, deren `lastmod` sich geändert hat oder die neu sind. Das
Feld muss man beim Bearbeiten einer Seite ohnehin nachziehen, sonst stimmt
die Sitemap nicht — die Meldung hängt sich also an eine Angabe, die schon
gepflegt wird.

Das Zeitfenster `--recent` steht im Workflow als Rückfall dahinter, falls
der Vergleich mit git einmal nicht möglich ist. Es allein wäre zu grob: eine
Seite mit jungem Datum würde bei jedem Push der folgenden Woche erneut
gemeldet, obwohl sich nichts geändert hat.

Ändert sich keine Seite, meldet das Skript nichts und endet erfolgreich —
ein Deploy ohne Inhaltsänderung soll nicht als Fehlschlag aussehen.

### Wann gemeldet wird: `--wait-live`

Der Workflow startet **gleichzeitig** mit dem Cloudflare-Build, nicht
danach. Ohne Vorkehrung würde er melden, während noch die alte Fassung
ausgeliefert wird; die Suchmaschine käme vorbei, fände nichts Neues und
hätte gelernt, dass die Meldungen dieser Domain nichts bedeuten.

`--wait-live` sieht deshalb erst in der live ausgelieferten `sitemap.xml`
nach, ob die gemeldeten Seiten dort schon mit dem erwarteten `lastmod`
stehen, und meldet erst dann — höchstens zehn Minuten lang, danach bricht
es mit der Liste der Seiten ab, die noch fehlen. Verglichen wird gegen die
Sitemap, weil die aus derselben Config kommt wie die Meldung: steht dort das
neue Datum, ist der neue Worker live.

Danach prüft es wie bisher die Schlüsseldatei, mit bis zu vier Versuchen und
wachsendem Abstand.

Einen Cron im Worker gibt es aus demselben Grund nicht: ein Cron ohne Gedächtnis kann
nicht wissen, ob sich seit dem letzten Lauf etwas geändert hat, und würde
entweder immer melden oder nie. Ein Zustand dafür bräuchte KV oder ein
Durable Object — für eine Seite dieser Größe wäre das überdimensioniert.
Der Deploy
weiß es, also hängt die Meldung daran.

### Von Hand mit curl

Das Skript braucht dieses Repo. Wer die Meldung von einem anderen Rechner
aus abschicken will, aus einer Pipeline heraus, oder nach einer abgelehnten
Meldung selbst nachsehen will, was der Endpunkt antwortet, lässt sich die
Aufrufe ausgeben:

```bash
npm run indexnow -- --curl            # alle Seiten
npm run indexnow -- --curl /glossar   # nur diese
```

Ausgegeben wird, was unten steht — aus derselben Seitenliste wie die
Sitemap, also ohne Gefahr, dass beides auseinanderläuft.

**Erst prüfen, ob die Schlüsseldatei live ist.** Fehlt sie, antwortet jede
Suchmaschine mit `403`:

```bash
curl -sS https://mondlift.de/366baf56aa87ec95c4bb8fcf1da73011.txt; echo
```

**Alle Seiten in einer Anfrage** (`POST`, bis 10 000 Adressen erlaubt):

```bash
curl -sS -i -X POST https://api.indexnow.org/indexnow \
  -H 'content-type: application/json; charset=utf-8' \
  --data '{"host":"mondlift.de","key":"366baf56aa87ec95c4bb8fcf1da73011","keyLocation":"https://mondlift.de/366baf56aa87ec95c4bb8fcf1da73011.txt","urlList":["https://mondlift.de/","https://mondlift.de/mondlift","https://mondlift.de/enterprise","https://mondlift.de/glossar","https://mondlift.de/fragen","https://mondlift.de/kontakt","https://mondlift.de/impressum","https://mondlift.de/datenschutz"]}'
```

**Eine einzelne Seite** geht auch als `GET` — der kürzeste Weg, wenn sich
nur eine Adresse geändert hat:

```bash
curl -sS -i 'https://api.indexnow.org/indexnow?url=https%3A%2F%2Fmondlift.de%2Fglossar&key=366baf56aa87ec95c4bb8fcf1da73011&keyLocation=https%3A%2F%2Fmondlift.de%2F366baf56aa87ec95c4bb8fcf1da73011.txt'
```

Der Schlüssel darf im Klartext in einem Befehl stehen: er ist öffentlich,
die Schlüsseldatei liefert ihn an jeden aus. Was er beweist, ist nur, dass
wer meldet auch auf dem Server schreiben darf.

**Ein Endpunkt genügt** — `api.indexnow.org` verteilt an alle teilnehmenden
Suchmaschinen. Dieselben Anfragen nehmen auch die einzelnen Dienste direkt
an, falls einer davon einmal nicht antwortet:

| Dienst | Endpunkt |
|--------|----------|
| alle zusammen | `https://api.indexnow.org/indexnow` |
| Bing | `https://www.bing.com/indexnow` |
| Yandex | `https://yandex.com/indexnow` |
| Seznam | `https://search.seznam.cz/indexnow` |
| Naver | `https://searchadvisor.naver.com/indexnow` |

Google steht nicht in der Liste und wird dort auch nicht auftauchen; für
Google zählt die Sitemap, eingereicht in der Search Console.

### Die Alternative ohne Code

Cloudflare kann das auch selbst: **Crawler Hints** im Dashboard unter
Caching → Configuration meldet IndexNow für die ganze Zone, ohne Schlüssel
und ohne Skript. Das ist weniger genau — Cloudflare entscheidet, was als
Änderung gilt — aber es kostet nichts und läuft von allein. Beides
gleichzeitig schadet nicht.

## Die Anschrift als Bild

Im Impressum steht die Anschrift nicht als Text, sondern als Bild unter
`/address.svg`. Grund ist Adresshandel: Programme durchsuchen Impressen
nach Anschriften, und was dort als Text steht, landet in Adresslisten.

Drei Dinge, die man dazu wissen sollte.

**Es sind Umrisse, kein `<text>` im SVG.** Text in einem SVG ist genauso
auslesbar wie Text in HTML — der Umweg wäre sonst wirkungslos. Der Worker
setzt jeden Buchstaben als Pfad zusammen; in der ausgelieferten Datei kommt
die Anschrift als Zeichenfolge nicht vor. Die Umrisse stehen in
`src/address-glyphs.ts`.

**Die Anschrift steht weiter nur in `site.config.json`.** Ein fertiges Bild
im Repo wäre die zweite Stelle mit der Adresse, und eine Änderung müsste
jemand in einem Grafikprogramm nachziehen. Es bleibt also dabei: wer die
Anschrift ändert, ändert `site.config.json` und sonst nichts.

**Barrierefreiheit ist eingeschränkt, und das ist eine Abwägung.** Wer das
Bild nicht sehen kann, liest die Anschrift nicht. Der `alt`-Text nennt sie
deshalb bewusst nicht — er würde sie den Sammelprogrammen gleich wieder
servieren. Stattdessen steht unter dem Bild, dass es die Anschrift auf
Anfrage als Text gibt, und E-Mail-Adresse wie Kontaktformular bleiben
durchgehend Text. Niemand ist also vom Kontakt abgeschnitten.

Wer das anders gewichtet, setzt die Anschrift in den `alt`-Text des `<img>`
in `public/impressum.html`. Dann ist die Seite barrierefrei und der Schutz
praktisch dahin — beides gleichzeitig geht hier nicht.

In der Datenschutzerklärung steht die Anschrift nicht noch einmal: Abschnitt
1 nennt Name und E-Mail-Adresse und verweist für die Anschrift auf das
Impressum.

### Farbe und Größe

Die Farbe ist in `src/address.ts` als `#b3bdd1` eingetragen und entspricht
`--ink-soft` in `style.css`. `currentColor` geht nicht: ein per `<img>`
eingebundenes SVG erbt die Farbe der Seite nicht, sondern löst gegen Schwarz
auf — auf dem dunklen Hintergrund also unsichtbar. Wer die Farbe im
Stylesheet ändert, ändert sie dort mit.

Breite und Höhe rechnet der Worker aus und schreibt sie ins SVG, das `<img>`
im HTML braucht deshalb keine Maße und die Seite springt beim Laden nicht.

### Die Zeichenumrisse

`src/address-glyphs.ts` ist **erzeugt** und wird nicht von Hand
geändert. Darin stehen 134 Zeichen: Buchstaben, Ziffern und die Satzzeichen,
die in Namen und Anschriften vorkommen, dazu die Buchstaben des
Latin-1-Nachtrags für Umlaute und Akzente. Zeichen wie `$ % # @` fehlen
absichtlich — sie haben die größten Pfade und kommen in keiner Adresse vor.

Fehlt ein Zeichen doch, zeichnet der Worker ein leeres Kästchen an seine
Stelle und schreibt es in die Workers Logs. Lieber sichtbar falsch als
stillschweigend verschluckt: ein fehlender Buchstabe in einer Anschrift
fällt sonst niemandem auf.

Neu erzeugen muss man die Datei nur, wenn Schrift oder Zeichenvorrat
wechseln sollen. Dafür braucht es Python und fontTools, beides sonst
nirgends im Projekt:

```bash
pip install fonttools
python3 scripts/glyphs.py
```

Die Schrift ist DejaVu Sans; der Lizenzhinweis steht im Kopf der erzeugten
Datei.

## Entwicklung

Voraussetzung: Node 20 oder neuer.

```bash
npm install
cp .dev.vars.example .dev.vars   # lokale Secrets, ist in .gitignore
npm run dev                      # http://127.0.0.1:8787
npm run typecheck                # erzeugt Binding-Typen und prüft den Worker
```

`worker-configuration.d.ts` wird von `wrangler types` erzeugt und ist
absichtlich nicht eingecheckt. `npm run typecheck` erzeugt die Datei vorher
selbst, es ist also kein zusätzlicher Schritt nötig.

Für lokales Arbeiten am Formular reichen die Turnstile-Testschlüssel:
Site Key `1x00000000000000000000AA` und Secret Key
`1x0000000000000000000000000000000AA`.

## Deployment

```bash
npm run deploy
```

Das deployt den Worker **und** meldet anschließend die kürzlich geänderten
Seiten bei IndexNow — siehe den Abschnitt dort. Nur deployen, ohne Meldung:
`npx wrangler deploy`.

Einmalig im Cloudflare-Dashboard nötig:

1. Die Zone `mondlift.de` muss im Account liegen.
2. Beim ersten `wrangler deploy` legt Wrangler die Custom Domains
   `mondlift.de` und `www.mondlift.de` an und trägt die DNS-Einträge ein.
3. Account-ID bei Bedarf über die Umgebungsvariable `CLOUDFLARE_ACCOUNT_ID`
   setzen. Sie steht bewusst nicht in `wrangler.jsonc`, weil das Repo
   öffentlich ist.

## Variablen und Secrets

Es gibt drei Orte, und welcher es ist, entscheidet eine Frage: *Ist der Wert
geheim, und gehört er zum Inhalt oder zum Betrieb?*

| Wert | Ort | Nötig für |
|------|-----|-----------|
| `site.*`, `contact.*` | `site.config.json` | Impressum, Datenschutz, Titel; `site.tagline` je Sprache |
| `owner.*` | `site.config.json` | Impressum und das Anschrift-Bild |
| `ride.*` | `site.config.json` | Steckbrief auf `/mondlift`, strukturierte Daten, `llms.txt`; Zahlen gemeinsam, Text unter `ride.de` und `ride.en` |
| `pages` | `site.config.json` | Sitemap, IndexNow-Meldung, `llms.txt`, Brotkrumen |
| `indexNow.key` | `site.config.json` | Schlüsseldatei, öffentlich |
| `TURNSTILE_SITE_KEY` | `wrangler.jsonc` → `vars` | Turnstile-Widget im Formular |
| `TURNSTILE_SECRET_KEY` | `wrangler secret put` | Prüfung des Turnstile-Tokens |
| `CONTACT_TO_EMAIL` | `wrangler secret put` | Zustellung des Formulars |
| `CONTACT_FROM_EMAIL` | `wrangler secret put` | Absenderadresse der Mail |

Dazu kommen die Bindings aus `wrangler.jsonc`, die Wrangler selbst anlegt:
`ASSETS`, `CONTACT_RATE_LIMIT`, `CONTACT_RATE_LIMIT_STRICT` und
`CONTACT_MAILER`. Für die ist nichts einzutragen.

Alles ist optional typisiert und der Worker kommt mit fehlenden Werten
zurecht, statt beim Start umzufallen — er schaltet dann die betroffene
Funktion ab:

| Fehlt | Folge |
|-------|-------|
| `TURNSTILE_SITE_KEY` | kein Widget, kein Turnstile-Skript; solange `REQUIRE_TURNSTILE` an ist, nimmt das Formular dann gar nichts mehr an (Status `nojs`) |
| `TURNSTILE_SECRET_KEY` | ein eintreffendes Token kann nicht geprüft werden, die Einsendung wird abgewiesen |
| `CONTACT_TO_EMAIL` / `CONTACT_FROM_EMAIL` | das Formular nimmt an, stellt aber nicht zu und meldet einen Fehler |
| `indexNow.key` (ungültig) | keine Schlüsseldatei; `npm run indexnow` bricht mit einer Meldung ab |

### Secrets

Im Repo steht **nichts** Geheimes. Secrets kommen über
`wrangler secret put <NAME>` in die Produktion und lokal in `.dev.vars`
(von Git ausgeschlossen). `.dev.vars.example` zeigt die nötigen Namen.

| Name | Zweck |
|------|-------|
| `TURNSTILE_SECRET_KEY` | serverseitige Prüfung des Turnstile-Tokens |
| `CONTACT_TO_EMAIL` | verifizierte Zieladresse des Kontaktformulars |
| `CONTACT_FROM_EMAIL` | Absenderadresse auf der eigenen Domain |

```bash
npx wrangler secret put TURNSTILE_SECRET_KEY
npx wrangler secret put CONTACT_TO_EMAIL
npx wrangler secret put CONTACT_FROM_EMAIL
```

### Der Site Key

Der **Site Key** von Turnstile ist öffentlich und steht als `vars`-Eintrag
in `wrangler.jsonc` — der **Secret Key** gehört dort nicht hin. Das ist der
häufigste Fehler an dieser Stelle.

In der Produktion steht der Site Key des angelegten Widgets:
`0x4AAAAAAFRtdEHO2PO0lLFd`. Der `previews`-Block trägt dagegen weiter den
offiziellen Testschlüssel `1x00000000000000000000AA` — ein Preview soll
nicht am echten Widget drehen, und ohne gesetztes Secret prüft es ohnehin
kein Token.

Ist `TURNSTILE_SITE_KEY` leer, entfernt der Worker sowohl das Widget als
auch das Turnstile-Skript aus der Seite. Das Formular funktioniert dann
weiter, nur eben ohne diese Prüfung — und die Seite lädt überhaupt nichts
von fremden Servern.

## Turnstile einrichten

Das Widget ist angelegt, der Site Key steht in `wrangler.jsonc`. Es fehlt
nur noch der Secret Key:

```bash
npx wrangler secret put TURNSTILE_SECRET_KEY
```

Den Wert zeigt das Dashboard unter **Turnstile** → Widget → **Settings**,
oder `npx wrangler turnstile widget get 0x4AAAAAAFRtdEHO2PO0lLFd`. Er gehört
nicht ins Repo und nicht in `wrangler.jsonc`.

Beim Widget selbst sind zwei Dinge wichtig:

- **Hostnames**: `mondlift.de` und `www.mondlift.de`. `localhost` nur
  hinzufügen, wenn lokal mit dem echten Widget getestet werden soll — für
  die Produktion ist es nicht nötig und besser, es wegzulassen. Fehlt ein
  Hostname, liefert Siteverify `success: false`, und das Formular antwortet
  mit `spam`.
- **Widget Mode**: **Managed**.

Ein neues Widget wird im Dashboard über **Turnstile** → **Add widget**
angelegt; danach Site Key in `wrangler.jsonc` unter `vars` eintragen und
den Secret Key wie oben setzen.

Der Worker prüft nicht nur `success`, sondern auch, dass die Aktion
`kontakt` lautet und der Hostname zu dem passt, unter dem die Seite
ausgeliefert wurde. Ein Token, das auf einer anderen Seite desselben
Widgets erzeugt wurde, lässt sich hier also nicht einlösen.

## Cloudflare Email Routing einrichten

Das geht nur im Dashboard, nicht über Wrangler:

1. Dashboard → **Compute** → **Email Service** → **Email Routing** →
   aktivieren. Cloudflare legt die nötigen MX- und TXT-Einträge selbst an.
2. Unter **Destination addresses** die private Zieladresse eintragen und die
   Bestätigungsmail anklicken. Ohne diesen Schritt nimmt Cloudflare keine
   Zustellung an.
3. Unter **Routing rules** eine Regel `kontakt@mondlift.de` → diese
   Zieladresse anlegen. Damit funktioniert der E-Mail-Empfang.
4. Dieselbe verifizierte Adresse als `CONTACT_TO_EMAIL` setzen.

Das `send_email`-Binding darf nur an **verifizierte Zieladressen** des
Accounts senden. Das genügt für ein Kontaktformular, das an das eigene
Postfach geht, und ist auf allen Plänen kostenlos. Was damit nicht geht,
ist eine automatische Empfangsbestätigung an den Absender — dafür bräuchte
es Email Sending auf einem bezahlten Plan oder einen externen Dienst.
