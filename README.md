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

| Desktop | Mobil |
|---|---|
| Zeiger über eine Linie → Werte-Overlay | Linie antippen oder Finger waagerecht ziehen |
| Hover in der Legende → Linie wird hervorgehoben | – |
| Klick in der Legende → nur diese Schule | Tipp auf die Legendenzeile |
| Shift+Klick → nur diese Schule ausblenden | lange drücken auf die Zeile |
| Häkchen → Sichtbarkeit umschalten | Häkchen |
| „Alle" → alles zurücksetzen | „Alle" |

Weitere Funktionen im Chart-Fuß:

- **Bild (PNG)** – 2× Auflösung, mit Titel, Legende und Quellenzeile
- **Bild (SVG)** – vektoriell, zum Weiterbearbeiten
- **Daten (CSV)** – die aktuell sichtbaren Schulen, Semikolon + Dezimalkomma
  (deutsches Excel), inklusive Median-, Mittelwert- und n-Zeile

Die geteilte Ansicht steht im URL-Fragment: `…#s=09K02` öffnet die Seite mit
isolierter Schule 09K02.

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

# 2. Lokal committen – ohne deinen Klarnamen in den Commits
git init
git config --local user.name  "ih-bot"
git config --local user.email "ih-bot@users.noreply.github.com"
git add .
git commit -m "Unterrichtsausfall Berliner Gemeinschaftsschulen"

# 3. Repo "berlin-schulen-ausfall" in der Organisation anlegen, dann pushen
git remote add origin git@github.com:iris-hermes/berlin-schulen-ausfall.git
git branch -M main
git push -u origin main

# 4. Im Repo: Settings -> Pages -> Source: "GitHub Actions"
```

Die `ih-bot@users.noreply.github.com`-Adresse ist bewusst keine echte
GitHub-Identität: der Commit-Autor verlinkt auf kein Profil. Das ist auch für
weitere öffentliche Projekte der Organisation so gedacht – der Bot bleibt als
`ih-bot` erkennbar, aber ohne Personenbezug.

Danach läuft `.github/workflows/update.yml`:

- **jährlich am 15. November** (die Quelle aktualisiert Ende Oktober):
  neu scrapen, Seite bauen, CSV zurück ins Repo committen, deployen
- **bei Push auf `main`**: nur bauen und deployen (kein Scrape)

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
