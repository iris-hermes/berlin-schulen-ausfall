# Unterrichtsausfall an Berliner Gemeinschaftsschulen

Eine einzelne, in sich geschlossene HTML-Seite, die den Verlauf des
**Unterrichtsausfalls** aller Berliner Gemeinschaftsschulen über 16 Schuljahre
zeigt – zusammen mit dem amtlichen Mittelwert der Schulart, dem amtlichen
Berliner Mittelwert und dem aus den Einzelschulen berechneten **Median**.

Datenquelle: Berliner Schulverzeichnis, Schulporträt →
„Management und Professionalität › Vertretungsunterricht".
<https://www.bildung.berlin.de/Schulverzeichnis/>

Veröffentlicht unter <https://iris-hermes.github.io/berlin-schulen-ausfall/>.

## Struktur

```
scrape.py                     Daten aus dem Schulverzeichnis holen
build.py                      CSV -> dist/index.html (self-contained)
data/vertretungen.csv         Rohdaten, eine Zeile pro Schule und Schuljahr
dist/index.html               die fertige Seite (~1,2 MB, inkl. Plotly)
dist/vertretungen.csv         Kopie der Rohdaten für den Download-Link
src/template.html             HTML-Gerüst mit Platzhaltern
src/style.css                 Styles
src/app.js                    Diagramm, Legende, Interaktion, Export
vendor/plotly-basic.min.js    Plotly (basic build, lokal – kein CDN)
.github/workflows/update.yml  jährliches Nachscrapen + Deploy auf GitHub Pages
```

Keine Abhängigkeiten außer der Python-Standardbibliothek (getestet mit 3.12+).

## Benutzen

```bash
python3 scrape.py                     # alle Gemeinschaftsschulen, ~10 min
python3 build.py                      # -> dist/index.html
open dist/index.html
```

Optionen:

```bash
python3 scrape.py --schulart Grundschule --delay 0.2
python3 scrape.py --all               # alle 1433 Einträge (dauert lange)
python3 build.py --schulart Grundschule --metrik vertretung_pct
```

`build.py` kennt drei Kennzahlen: `ausfall_pct` (Standard),
`vertretung_pct`, `anfall_pct`. Für andere Kennzahlen als `ausfall_pct`
fehlen die amtlichen Referenzlinien, weil die Quelle sie nur für den Ausfall
ausweist.

### Plotly aktualisieren

```bash
curl -sL https://unpkg.com/plotly.js-basic-dist-min/plotly-basic.min.js \
  -o vendor/plotly-basic.min.js
python3 build.py
```

Der `basic`-Build (~1,2 MB) reicht für Linien-, Hover- und Export-Funktionen.
Der volle Build wäre ~3,5 MB – für eine Seite, die auch per Link auf dem Handy
geöffnet wird, unnötig.

## Bedienung

Die Seite folgt automatisch dem Hell-/Dunkelmodus von System bzw. Browser
(`prefers-color-scheme`) und schaltet live um, ohne Neuladen. Der Bild-Export
ist dagegen immer hell – ein PNG mit dunklem Hintergrund druckt schlecht und
sieht in Mailprogrammen wie ein Fehler aus.

Jede Schule hat genau drei Zustände:

| Zustand | Darstellung | So setzt man ihn |
|---|---|---|
| hervorgehoben | blaue Linie, Eintrag in der Legende blau | Klick auf die Zeile (Mobil: Tipp) |
| grau | dünne graue Linie | Ausgangszustand |
| ausgeblendet | Zeile durchgestrichen, Linie weg | Häkchen in der Zeile entfernen |

| Desktop | Mobil |
|---|---|
| Zeiger über eine Linie → Werte-Overlay | Linie antippen oder Finger waagerecht ziehen |
| Hover in der Legende → kurze Vorschau (andere blassen ab) | – |
| Klick in der Legende → dauerhaft hervorheben | Tipp auf die Legendenzeile |
| Shift+Klick → ausblenden | Häkchen in der Zeile |
| Häkchen bei „Schulen (n)" → alle ein-/ausblenden | dito |
| „Alle" → alles zurücksetzen | „Alle" |

Die Hervorhebung ist ein Zustand, kein Hover: sie bleibt beim Herunterladen des
Bildes erhalten. Ist genau **eine** Schule hervorgehoben, erscheint sie im
Bild zusätzlich als Legendeneintrag; bei mehreren bewusst nicht, weil die
Zuordnung ohne eigene Farbe nicht lesbar wäre (siehe Idee unten).

Weitere Funktionen im Chart-Fuß:

- **Bild (PNG)** – 2× Auflösung, mit Titel, Untertitel, Legende und Quellenzeile;
  immer im hellen Schema, unabhängig vom Systemmodus
- **Bild (SVG)** – vektoriell, zum Weiterbearbeiten
- **Daten (CSV)** – die aktuell sichtbaren Schulen, Semikolon + Dezimalkomma
  (deutsches Excel), inklusive Median-, Mittelwert- und n-Zeile

Die geteilte Ansicht steht im URL-Fragment: `…#s=09K02` öffnet die Seite mit
hervorgehobener Schule 09K02, mehrere gehen mit Komma (`#s=09K02,02K02`).

## Offene Idee: mehrere Schulen unterscheidbar hervorheben

Aktuell werden alle hervorgehobenen Schulen gleich blau gezeichnet. Für mehr
als eine Schule wäre eine feste Palette (max. 5, danach ist es nicht mehr
lesbar) sinnvoll: die erste hervorgehobene Schule blau, dann Rot, Violett,
Grün, Orange – in Legende und Bild identisch, mit einem Hinweis beim Versuch,
die sechste hinzuzunehmen. Noch nicht umgesetzt.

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
git commit -m "Unterrichtsausfall an Berliner Gemeinschaftsschulen"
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

- **jährlich am 15. November**: neu scrapen, Seite bauen, CSV zurück ins Repo
  committen, deployen. Committet wird nur, wenn sich die Daten geändert haben.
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
Fehlermeldung ab – dann lokal scrapen, `data/vertretungen.csv` committen und
pushen; der Deploy-Schritt läuft trotzdem.

## Datenqualität und Lesart

- Alle Werte sind **Prozent des Unterrichtsbedarfs**. Geprüfte Invariante:
  `Anfall = Vertretung + Ausfall` (stimmt in allen Zeilen auf 0,1 Prozentpunkte).
- **Nicht alle Schulen haben Daten.** Von 50 Einträgen der Schulart
  „Gemeinschaftsschule" liefern 27 Werte. Private Schulen (Schulnummern wie
  `12P11`) und einzelne Schulzweige führen keine Vertretungsstatistik im
  Schulporträt.
- **n steigt über die Jahre** (2010/11: 14 Schulen, 2025/26: 27), weil nach und
  nach mehr Schulen aufgenommen wurden. Median und Mittelwert beziehen sich
  immer auf die Schulen *mit* Wert im jeweiligen Jahr – deshalb steht n im
  Tooltip.
- Die amtlichen Referenzen sind **gewichtete Mittelwerte** der Schulaufsicht,
  der hier gezeichnete Mittelwert ist **ungewichtet**. Dass beide so nah
  beieinanderliegen, ist ein gutes Zeichen für die Datenqualität: der Median
  trifft den amtlichen Schulart-Wert fast punktgenau, der ungewichtete
  Mittelwert liegt in den späteren Jahren etwas darüber (einzelne große Schulen
  mit viel Ausfall ziehen ihn nach oben).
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
- **Deploy Keys sind in neuen Organisationen standardmäßig gesperrt** (seit
  Oktober 2024 über Org-Policy gesteuert): *Org → Settings → Member privileges
  → Deploy keys → Enabled*. Der Schalter gilt org-weit und muss **anbleiben** –
  Zurücksetzen deaktiviert alle vorhandenen Deploy Keys. Ein Deploy Key kann
  nur einem Repo zugeordnet werden; GitHub lehnt eine Wiederverwendung mit
  „already in use in another repository" ab.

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

## Datenschutz

Die Seite setzt keine Cookies, lädt keine externen Ressourcen (Plotly ist
eingebettet), enthält kein Tracking und spricht keine APIs an. Sie lässt sich
aus dem Dateisystem (`file://`) genauso benutzen wie von einem Webserver.
