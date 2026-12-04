# Unterrichtsausfall an Berliner Schulen

Drei in sich geschlossene HTML-Seiten aus einer Datenquelle: der Verlauf des
**Unterrichtsausfalls** an Berliner Schulen über 16 Schuljahre (2010/11 bis
2025/26) – für zwei einzelne Schularten und als Übersicht über alle Schularten.

| Seite | Inhalt | Adresse |
|---|---|---|
| `gemeinschaftsschulen.html` | alle Gemeinschaftsschulen einzeln, mit amtlichem Schulart-Wert, Berlin-Wert und Median | <https://iris-hermes.github.io/berlin-schulen-ausfall/gemeinschaftsschulen.html> |
| `gymnasien.html` | dasselbe für die Gymnasien (95 Schulen) | <https://iris-hermes.github.io/berlin-schulen-ausfall/gymnasien.html> |
| `uebersicht.html` | **keine** Einzelschulen: je Schulart ein Paar aus amtlichem Wert (durchgezogen) und Median der Schulen (gestrichelt), dazu eine Berlin-Linie | <https://iris-hermes.github.io/berlin-schulen-ausfall/uebersicht.html> |

Datenquelle: Berliner Schulverzeichnis, Schulporträt →
„Management und Professionalität › Vertretungsunterricht".
<https://www.bildung.berlin.de/Schulverzeichnis/>

## Struktur

```
scrape.py                     Daten aus dem Schulverzeichnis holen
build.py                      CSV -> dist/*.html (self-contained), drei Ziele
data/vertretungen-alle.csv    Rohdaten aller Schulen, eine Zeile pro Schule und Schuljahr
data/vertretungen-alle.meta.json  Abrufzeitpunkt (schreibt scrape.py)
dist/gemeinschaftsschulen.html Gemeinschaftsschulen   (~1,2 MB, inkl. Plotly)
dist/index.html               Weiterleitung zur Gemeinschaftsschulseite
dist/gymnasien.html           Gymnasien
dist/uebersicht.html          Übersicht aller Schularten
dist/vertretungen-*.csv       die Daten der jeweiligen Seite für den Download-Link
src/template.html             HTML-Gerüst der Schulseiten (Platzhalter)
src/template-uebersicht.html  HTML-Gerüst der Übersichtsseite
src/style.css                 Styles, Hell/Dunkel über prefers-color-scheme
src/palette.js                Farben der Hervorhebung (5 je Hell/Dunkel), von beiden Apps genutzt
src/app.js                    Diagramm, Legende, Interaktion, Export (Schulseiten)
src/app-uebersicht.js         dasselbe für die Übersichtsseite (Paare statt Schulen)
vendor/plotly-basic.min.js    Plotly (basic build, lokal – kein CDN)
.github/workflows/update.yml  jährliches Nachscrapen + Deploy auf GitHub Pages
```

Keine Abhängigkeiten außer der Python-Standardbibliothek (getestet mit 3.12+).

## Benutzen

```bash
python3 scrape.py --all --out data/vertretungen-alle.csv   # alle 1433 Einträge
python3 build.py --schulart Gemeinschaftsschule --out dist/gemeinschaftsschulen.html
python3 build.py --schulart Gymnasien --out dist/gymnasien.html
python3 build.py --modus uebersicht --out dist/uebersicht.html
open dist/gemeinschaftsschulen.html
```

`build.py` liest standardmäßig `data/vertretungen-alle.csv`; `--csv` zeigt auf
eine andere Datei, `--out` bestimmt das Ziel (die Navigation zwischen den drei
Seiten ergibt sich aus dem Dateinamen). `--metrik` kennt drei Kennzahlen:
`ausfall_pct` (Standard), `vertretung_pct`, `anfall_pct`. Für andere Kennzahlen
als `ausfall_pct` fehlen die amtlichen Referenzlinien, weil die Quelle sie nur
für den Ausfall ausweist.

### Wie lange der Scrape dauert

Ein vollständiger Lauf sind **1433 Listeneinträge × 17 Abrufe ≈ 24.000
Requests** (je Schule ein Portrait-Aufruf für das Session-Cookie, dann ein
Aufruf pro Schuljahr). Seriell mit `--delay 0.1` dauert das **gut zwei
Stunden**; das ist der Preis dafür, dass der Schulserver nur eine Verbindung
sieht. Für eine einzelne Schulart geht es entsprechend schneller (Gymnasien:
116 Einträge, ~15 Minuten).

Der Scraper ist **nicht resumierbar** – er schreibt die CSV von vorn. Ein
abgebrochener Lauf muss also wiederholt werden. Wer nur einzelne Schularten
braucht, schreibt sie in eigene Dateien (`--schulart`, oder `--schularten "A|B"`
für mehrere) und baut daraus; für die Übersichtsseite werden aber alle
Schularten mit Daten gebraucht.

### Plotly aktualisieren

```bash
curl -sL https://unpkg.com/plotly.js-basic-dist-min/plotly-basic.min.js \
  -o vendor/plotly-basic.min.js
python3 build.py
```

Der `basic`-Build (~1,2 MB) reicht für Linien-, Hover- und Export-Funktionen.
Der volle Build wäre ~3,5 MB – für eine Seite, die auch per Link auf dem Handy
geöffnet wird, unnötig.

## Die Übersichtsseite: warum nur wenige Schularten farbig sind

15 Schularten mit Daten ergeben 15 Linienpaare. Alle gleichzeitig in 15 Farben
zu zeichnen ist nicht lesbar – 30 Linien überlagern sich, und keine Palette der
Welt hält 15 Farben in einem Diagramm auseinander. Deshalb:

- **Alle Paare stehen gedämpft grau im Diagramm.** Der Unterschied innerhalb
  eines Paares ist die Strichart: durchgezogen = amtlicher Wert der Schulart,
  gestrichelt = Median ihrer Schulen. Weil das Paar dieselbe Farbe trägt,
  gehört es sichtbar zusammen.
- **Höchstens fünf Paare sind farbig** – die angeklickten (bleiben) oder das,
  über dessen Legendenzeile der Zeiger steht (Vorschau). Alle anderen blenden
  dabei weiter ab. Ab dem sechsten Paar sind alle ausgewählten blau: mehr als
  fünf Farben lassen sich in einem Diagramm nicht mehr zuordnen.
- **Die Legende ist die Rangliste**: je Schulart der aktuelle Median (fett),
  der amtliche Wert (klein darunter), die Gruppenzugehörigkeit und die Zahl der
  Schulen. Sortiert nach Wert oder A–Z, Reihenfolge im Diagramm kommt aus
  `build.py`.
- **Die Berlin-Linie ist neutral grau** und gilt für alle Schularten; sie lässt
  sich wie alles andere ausblenden.

Verworfen wurden: 15 Farbpaare mit Filter „allgemeinbildend/beruflich" (7 bzw.
8 Farben bleiben grenzwertig, und der Filter versteckt genau den Vergleich, um
den es geht), zwei getrennte Diagramme (zwei Achsen, zwei Bildhälften) und
kleine Vielfache in 15 Feldern (lesbar, aber auf dem Handy eine sehr lange
Spalte und viel Code für wenig Zusatznutzen).

Im Bild-Export steht die Legende für jedes hervorgehobene Paar (bis fünf, je in
seiner Farbe); ohne Hervorhebung oder ab dem sechsten Paar für ein Musterpaar
mit allgemeiner Beschriftung.

## Bedienung

Alle Seiten folgen automatisch dem Hell-/Dunkelmodus von System bzw. Browser
(`prefers-color-scheme`) und schalten live um, ohne Neuladen. Der Bild-Export
ist dagegen immer hell – ein PNG mit dunklem Hintergrund druckt schlecht und
sieht in Mailprogrammen wie ein Fehler aus.

### Schulseiten (Gemeinschaftsschulen, Gymnasien)

Jede Schule hat genau drei Zustände:

| Zustand | Darstellung | So setzt man ihn |
|---|---|---|
| hervorgehoben | eigene Farbe, Chip in der Legende in derselben Farbe | Klick auf die Zeile (Mobil: Tipp) |
| grau | dünne graue Linie | Ausgangszustand |
| ausgeblendet | Zeile durchgestrichen, Linie weg | Häkchen in der Zeile entfernen |

Die Farben folgen der **Reihenfolge der Auswahl**: die erste hervorgehobene
Schule ist blau, dann Orange, Grün, Pink, Ocker. Fällt eine weg, rücken die
folgenden nach. Ab der **sechsten** Schule sind alle hervorgehobenen blau –
sechs Farben in einem Liniendiagramm sind nicht mehr zuzuordnen. Dieselbe
Regel gilt auf der Übersichtsseite.

| Desktop | Mobil |
|---|---|
| Zeiger über eine Linie → Werte-Overlay | Linie antippen oder Finger waagerecht ziehen |
| Hover in der Legende → kurze Vorschau (andere blassen ab) | – |
| Klick in der Legende → dauerhaft hervorheben | Tipp auf die Legendenzeile |
| Shift+Klick → ausblenden | Häkchen in der Zeile |
| Häkchen bei „Schulen (n)" → alle ein-/ausblenden | dito |
| „Alle" → alles zurücksetzen | „Alle" |

Die Hervorhebung ist ein Zustand, kein Hover: sie bleibt beim Herunterladen des
Bildes erhalten. Jede hervorgehobene Schule erscheint im Bild zusätzlich als
Legendeneintrag in ihrer Farbe – bis zu fünf, denn ab der sechsten sind alle
blau und die Zuordnung wäre nicht mehr lesbar.

### Übersichtsseite

| Desktop | Mobil |
|---|---|
| Hover in der Legende → Paar tritt farbig hervor | – |
| Klick in die Zeile → Paar bleibt farbig (mehrere möglich) | Tipp auf die Zeile |
| Häkchen → Paar ausblenden | dito |
| Häkchen bei „Schularten (n)" → alle ein-/ausblenden | dito |
| Sortierung „Wert ↓" / „A–Z" | dito |

Die Hervorhebung steht im URL-Fragment: `uebersicht.html#a=ISS` öffnet die
Seite mit einer hervorgehobenen Schulart, `uebersicht.html#a=ISS,Gymnasien`
mit zweien – die Reihenfolge im Fragment bestimmt die Farben.

### Gemeinsam

Weitere Funktionen im Chart-Fuß:

- **Bild (PNG)** – 2× Auflösung, mit Titel, Untertitel, Legende und Quellenzeile;
  immer im hellen Schema, unabhängig vom Systemmodus
- **Bild (SVG)** – vektoriell, zum Weiterbearbeiten
- **Daten (CSV)** – die aktuell sichtbaren Schulen bzw. Schularten, Semikolon +
  Dezimalkomma (deutsches Excel); auf den Schulseiten inklusive Median-,
  Mittelwert- und n-Zeile

### y-Achse bei vielen Schulen

Bei den Gymnasien reißt eine einzelne Schule mit 25 % Ausfall im Jahr 2022/23
die Achse so weit auf, dass alle übrigen 94 Linien unten zusammenkleben. Die
Achse endet deshalb standardmäßig beim 99. Perzentil (auf gerade Prozentwerte
aufgerundet, mindestens 4 %, nie unter der höchsten Referenzlinie). Der Knopf
**„Skala 0–n %"** im Chart-Fuß schaltet auf die volle Achse um; im Bild steht
die gewählte Skala in der Fußzeile. Liegt der größte Wert nur wenig über der
Grenze (weniger als ein Viertel), wird gar nicht beschnitten – die
Gemeinschaftsschulen-Seite bleibt dadurch unverändert.

## Farben der Hervorhebung

`src/palette.js` hält fünf Farben je Hell- und Dunkelmodus, `max` ist die
Grenze, ab der alle Hervorhebungen blau werden. Platz 1 ist bewusst die
Akzentfarbe: eine einzelne Hervorhebung sieht damit aus wie vor der Farbwahl,
und der Rückfall ab dem sechsten Element nutzt dieselbe Farbe.

Rot, Violett und Petrol fehlen in der Palette, weil sie auf den Schulseiten
schon an Median, Schulart- und Berlin-Referenz vergeben sind. Schwächstes
Paar ist Ocker/Orange (hell) bzw. Gelb/Orange (dunkel) – liegt das zu dicht
beieinander, dort zuerst nachjustieren.

Die Farbe hängt an der Reihenfolge der Auswahl, nicht am Element: dieselbe URL
ergibt dadurch immer dieselben Farben. Legende, Diagramm und Bild-Export lesen
die Farbe aus derselben Funktion (`hlColor` bzw. `selColor`), können also nicht
auseinanderlaufen.

Die Bild-Legende wächst mit: nach dem Rendern wird ihre tatsächliche Höhe
gemessen und der Fußraum danach bemessen (`legendeNachziehen`), damit sie die
Datenstand-Zeile nicht überdeckt.

## Veröffentlichen (GitHub Pages, neutrale Organisation)

Ziel: eine URL, die keinen Personennamen enthält – `https://<org-login>.github.io/<repo>/`.
GitHub Pages unter einem persönlichen Account würde `https://<account>.github.io/`
ergeben, deshalb der Umweg über eine Organisation. Die Organisation ist
kostenlos und wird von deinem persönlichen Account getragen; sichtbar ist nur
der Organisationsname.

Der Anzeigename der Organisation ("Iris & Hermes") darf Sonderzeichen enthalten,
der **Login** nicht – der besteht nur aus Buchstaben, Ziffern und einzelnen
Bindestrichen. Der Login ist das, was in der URL steht, hier im Beispiel
`iris-hermes`.

```bash
# 1. Organisation anlegen (im Browser): github.com/organizations/plan -> Free
#    Anzeigename:  Iris & Hermes
#    Login:        iris-hermes      <- erscheint in der URL

# 2. Repo "berlin-schulen-ausfall" in der Organisation anlegen:
#    komplett leer (kein README, kein .gitignore) und öffentlich
#    (Pages im Free-Plan gibt es nur für public Repos)

# 3. Lokal initialisieren – SHA-256, sonst scheitert der Push (siehe Fallstricke)
git init --object-format=sha256
git config --local user.name  "ih-bot"
git config --local user.email "ih-bot@iris-hermes.invalid"
git add .
git commit -m "Unterrichtsausfall an Berliner Schulen"
git branch -M main
git remote add origin github-ausfall:iris-hermes/berlin-schulen-ausfall.git
git push -u origin main

# 4. Im Repo: Settings -> Pages -> Source: "GitHub Actions"
```

`github-ausfall:` ist ein `Host`-Alias aus `~/.ssh/config`, der auf einen
**Deploy Key mit Schreibrecht** an genau diesem Repo zeigt – kein
GitHub-Konto beteiligt. Auf der Platte liegt nur der `.pub`-Stub, signiert
wird der Key in 1Password.

Die Adresse `ih-bot@iris-hermes.invalid` verlinkt bewusst auf **kein** Profil.
`.invalid` ist per RFC 2606 reserviert und löst nie auf, kann also keinem
GitHub-Konto zugeordnet werden. Das ist auch für weitere öffentliche Projekte
der Organisation so gedacht – der Bot bleibt als `ih-bot` erkennbar, aber ohne
Personenbezug.

Nicht `ih-bot@users.noreply.github.com` verwenden: das ist die noreply-Adresse
des gleichnamigen, fremden GitHub-Kontos `ih-bot`, und Commits damit werden
diesem Konto zugeschrieben.

Danach läuft `.github/workflows/update.yml`:

- **jährlich am 15. November**: alle Schulen neu scrapen, alle drei Seiten
  bauen, CSV zurück ins Repo committen, deployen. Committet wird nur, wenn sich
  die Daten geändert haben. Der Scrape-Schritt hat ein Zeitlimit von 300
  Minuten; die Standardgrenze des Jobs liegt bei 6 Stunden.
- **bei Push auf `main`**: nur bauen und deployen (kein Scrape)

Zur Einordnung des Termins: die Statistik für das Schuljahr **X/X+1**
(Stichtag 01.11.X) erscheint laut Quelle „jährlich Ende Oktober" des
**Folgejahres X+1** – also nach Ende des Schuljahres. Das Schuljahr 2025/26
war Anfang Dezember 2026 verfügbar, 2026/27 folgt Ende Oktober 2027. Der
15. November liegt damit jeweils hinter der Veröffentlichung des gerade
abgeschlossenen Schuljahres.

Manuell auslösbar über *Actions → Daten aktualisieren und veröffentlichen → Run workflow*.

Hinweis: Der Scrape-Lauf in der GitHub-Action kommt von einer
Rechenzentrums-IP. Falls die Quelle das blockiert, bricht der Job mit einer
Fehlermeldung ab – dann lokal scrapen, `data/vertretungen-alle.csv` committen
und pushen; der Deploy-Schritt läuft trotzdem.

## Datenqualität und Lesart

- Alle Werte sind **Prozent des Unterrichtsbedarfs**. Die Invariante
  `Anfall = Vertretung + Ausfall` gilt **ab 2016/17** in allen Zeilen auf
  0,1 Prozentpunkte. In den Jahren 2010/11 bis 2015/16 weichen 1.523 Zeilen ab,
  vor allem Grund- und Förderschulen; die größten Abweichungen stehen bei
  Förderschulen mit sehr kleinem Unterrichtsbedarf, wo einzelne Stunden den
  Prozentwert verschieben (Beispiel Nils-Holgersson-Schule 2010/11: Anfall
  46,5 %, Vertretung 0,8 %, Ausfall 0,0 % – so steht es in der Quelle, geprüft).
  `ausfall_pct` und `vertretung_pct` sind davon nicht betroffen, `anfall_pct`
  ist für diese Jahre mit Vorsicht zu lesen.
- **Nicht alle Schulen haben Daten.** Die Schulliste hat 1433 Einträge
  (1095 verschiedene Schulnummern – Schulzweige stehen mehrfach in der Liste).
  Davon liefern 950 Einträge Werte; das sind **716 verschiedene Schulen** in
  15 Schularten. Ohne Werte bleiben private Schulen (Schulnummern wie `12P11`),
  Schulpraktische Seminare, künstlerische und sonstige Ergänzungsschulen.
- **Die amtliche „Schulart“-Referenz ist ein Feld pro Schule und gilt für die
  Statistikgruppe, nicht für die Listenschulart.** Die 15 Schularten mit Daten
  bilden nur **7 verschiedene Referenzreihen**: alle sechs beruflichen
  Schularten teilen einen Wert, ISS und Gemeinschaftsschulen einen zweiten,
  Förderschwerpunkte (Übrige, Lernen, Berufsschule mit sonderpäd. Aufgaben)
  einen dritten, Geistige Entwicklung fast denselben. In der Übersicht liegen
  diese durchgezogenen Linien deshalb übereinander – das ist kein Fehler.
  Die Übersichtsseite nimmt pro Schulart und Jahr den **häufigsten Wert** ihrer
  Schulen, weil einzelne Schulzweige eine andere Gruppe melden (ISS 2025/26:
  107 × 3,5 %, 8 × 2,8 %, 1 × 3,4 %).
- **Listenschulart ≠ Statistikgruppe.** „Schule am Rosenhain“ steht dreimal in
  der Liste (Förderschwerpunkt Lernen, ISS, Förderschwerpunkt Übrige), jeweils
  mit derselben Referenz. Für den Median werden Schulen innerhalb einer
  Schulart nach BSN zusammengefasst, damit Schulzweige nicht doppelt zählen.
- **n steigt über die Jahre** (Gemeinschaftsschulen 2010/11: 14 Schulen,
  2025/26: 27), weil nach und nach mehr Schulen aufgenommen wurden. Median und
  Mittelwert beziehen sich immer auf die Schulen *mit* Wert im jeweiligen Jahr –
  deshalb steht n im Tooltip.
- Die amtlichen Referenzen sind **gewichtete Mittelwerte** der Schulaufsicht,
  der hier gezeichnete Mittelwert ist **ungewichtet**. Der Median trifft den
  amtlichen Schulart-Wert meist fast punktgenau, der ungewichtete Mittelwert
  liegt in den späteren Jahren etwas darüber (einzelne große Schulen mit viel
  Ausfall ziehen ihn nach oben).
- **„Ausfall in Berlin" gilt für die allgemeinbildenden Schulen** ohne die
  beruflichen Schulen (laut Hilfeseite `hilfe/Vertretungsunterricht.html`).
  Deshalb liegt die Berlin-Linie in der Übersicht auch unter den beruflichen
  Schularten.
- Die Bezirksreferenz („Region") wird bewusst **nicht** als Linie gezeichnet –
  sie gilt pro Bezirk, nicht für Berlin. Im Tooltip steht der exakte Wert der
  jeweiligen Schule.

## Bekannte Fallstricke

- **Objektformat SHA-256 vs. SHA-1.** Neue GitHub-Repos werden mit SHA-256
  angelegt, `git init` erzeugt lokal aber SHA-1. Der Push scheitert dann mit
  `fatal: the receiving end does not support this repository's hash algorithm`.
  Abhilfe: `git init --object-format=sha256` – oder einmalig
  `git config --global init.defaultObjectFormat sha256`. Das Format der
  Gegenseite zeigt
  `GIT_TRACE_PACKET=1 git ls-remote <remote> 2>&1 | grep -o 'object-format=[a-z0-9]*'`.
  `actions/checkout` muss in solchen Repos `@v7` oder neuer sein, sonst bricht
  der Workflow beim Auschecken ab.
- **Deploy Keys sind in neuen Organisationen standardmäßig gesperrt** (seit
  Oktober 2024 über Org-Policy gesteuert): *Org → Settings → Member privileges
  → Deploy keys → Enabled*. Der Schalter gilt org-weit und muss **anbleiben** –
  Zurücksetzen deaktiviert alle vorhandenen Deploy Keys. Ein Deploy Key kann
  nur einem Repo zugeordnet werden; GitHub lehnt eine Wiederverwendung mit
  „already in use in another repository" ab.
- `git ls-remote` funktioniert auch dann, wenn `git push` am Hash-Algorithmus
  scheitert – es ist kein Beweis dafür, dass der Key in Ordnung ist.
- Ein **Force-Push löst keinen Workflow-Lauf aus**; danach den Lauf manuell
  starten.
- Die Schule wird serverseitig über ein **Session-Cookie** gesetzt. Vor jeder
  Schule muss deshalb einmal `Schulportrait.aspx?IDSchulzweig=<id>` abgerufen
  werden, sonst liefern die Unterseiten Daten der vorherigen Schule bzw.
  Redirects.
- Der Server bricht gelegentlich mit `SSL: UNEXPECTED_EOF_WHILE_READING` ab.
  `scrape.py` wiederholt solche Requests mit Backoff.
- `schulpersonal.aspx` / `management.aspx` ohne vorherigen Portrait-Aufruf
  antworten mit einem 145-Byte-Redirect auf `index.aspx` – nicht als
  „keine Daten" fehlinterpretieren.
- Ein Schuljahr kann leer sein, obwohl die Schule existiert (Schulartwechsel,
  Neugründung). Diese Jahre bleiben Lücken, die Linie wird dort unterbrochen
  (`connectgaps: false`).
- **Plotly lehnt `annotations[0].font.color` im selben `relayout` ab, in dem das
  komplette `annotations`-Array gesetzt wird** (`cannot set ... and a parent
  attribute simultaneously`). Der Bild-Export bricht dann still ab – deshalb
  wird der Eintrag im Export vorher gelöscht.
- **Ein `Plotly.restyle` im `plotly_hover`-Handler zerstört den Hover selbst**:
  der Neuaufbau der Linien löst `plotly_unhover` aus, die Hervorhebung ist
  sofort wieder weg. Auf den Schulseiten wird beim Chart-Hover deshalb nur die
  Legende synchronisiert, in der Übersicht färbt ausschließlich die Legende.
- **Die Höhe der waagerechten Bild-Legende ist nicht vorhersagbar**: Plotly
  bricht nach eigener Breitenrechnung um, eine Schätzung aus der Namenslänge
  liegt daneben. Der Export misst deshalb nach dem ersten Rendern die
  tatsächliche Legendenhöhe (`g.legend`) und setzt `margin.b` und die
  Datenstand-Zeile in einem zweiten Durchgang nach. Beim Zurücksetzen muss
  `margin.b` wieder auf 64 – sonst bleibt der Fußraum nach einem Export
  vergrößert.
- `git ls-remote` und Downloads: Chrome blockiert mehrere automatische
  Downloads hintereinander – beim Testen des Exports einen nach dem anderen
  auslösen.

## Datenschutz

Die Seiten setzen keine Cookies, laden keine externen Ressourcen (Plotly ist
eingebettet), enthalten kein Tracking und sprechen keine APIs an. Sie lassen
sich aus dem Dateisystem (`file://`) genauso benutzen wie von einem Webserver.
