#!/usr/bin/env python3
"""Baut aus der Scrape-CSV eine einzelne, self-contained HTML-Datei.

    python3 build.py --schulart Gemeinschaftsschule --out dist/gemeinschaftsschulen.html
    python3 build.py --schulart Gymnasien            --out dist/gymnasien.html
    python3 build.py --modus uebersicht              --out dist/uebersicht.html
"""
import argparse
import csv
import datetime
import json
import math
import os
import re
import statistics
import sys

HIER = os.path.dirname(os.path.abspath(__file__))

METRIKEN = {
    "ausfall_pct": ("Ausfall von Unterricht", "ausfall_schulart_pct", "ausfall_berlin_pct"),
    "vertretung_pct": ("Vertretung von Unterricht", None, None),
    "anfall_pct": ("Anfall von Vertretung", None, None),
}

# Seiten der Veroeffentlichung: (Datei, Name in der Navigation)
SEITEN = [
    ("gemeinschaftsschulen.html", "Gemeinschaftsschulen"),
    ("gymnasien.html", "Gymnasien"),
    ("uebersicht.html", "Alle Schularten"),
]

# Dativ Plural fuer den Seitentitel ("an Berliner …").
PLURAL = {
    "Gemeinschaftsschule": "Gemeinschaftsschulen",
    "Gymnasien": "Gymnasien",
    "Grundschule": "Grundschulen",
    "Integrierte Sekundarschule": "Integrierten Sekundarschulen",
    "Förderschwerp. - Lernen": "Förderschwerpunkten Lernen",
    "Förderschwerp. - Geistige Entwicklung": "Förderschwerpunkten Geistige Entwicklung",
    "Förderschwerp. - Übrige": "Förderschwerpunkten Übrige",
    "Berufsschule": "Berufsschulen",
    "Berufsfachschule": "Berufsfachschulen",
    "Fachschule": "Fachschulen",
    "Fachoberschule": "Fachoberschulen",
    "Berufsoberschule": "Berufsoberschulen",
    "Berufliches Gymnasium": "Beruflichen Gymnasien",
    "Berufsschule mit sonderpäd. Aufgaben": "Berufsschulen mit sonderpäd. Aufgaben",
}


def plural(art):
    return PLURAL.get(art, art + "n")


def slug(s):
    """Dateiname ohne Umlaute: 'Gymnasien' -> 'gymnasien'"""
    s = s.lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        s = s.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def meta_pfad(csv_pfad):
    """vertretungen-gymnasien.csv -> vertretungen-gymnasien.meta.json"""
    stamm = os.path.splitext(os.path.basename(csv_pfad))[0]
    return os.path.join(os.path.dirname(csv_pfad), stamm + ".meta.json")


def nav_html(stamm):
    teile = []
    for datei, name in SEITEN:
        if datei.rsplit(".", 1)[0] == stamm:
            teile.append('<span class="cur" aria-current="page">%s</span>' % name)
        else:
            teile.append('<a href="%s">%s</a>' % (datei, name))
    return '<span class="trenner">·</span>'.join(teile)


def lies(pfad):
    with open(pfad, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


# Namen wie "10. Schule (Gemeinschaftsschule)" sind berlinweit mehrdeutig.
# Solche Eintraege werden mit ihrer Schulnummer angezeigt.
ORDINAL = re.compile(r"^\s*\d+\.\s*Schule\b")


def anzeige(s):
    """-> (label, sub) fuer die Anzeige"""
    name = s["name"] or ""
    bsn = s["bsn"] or ""
    bezirk = s["bezirk"] or ""
    if bsn and ORDINAL.match(name):
        return "Schule " + bsn, bezirk
    return name, " · ".join(t for t in [bsn, bezirk] if t)


def f(x):
    if x in (None, "", "NA"):
        return None
    try:
        return round(float(x), 1)
    except ValueError:
        return None


def perzentil(vals, p):
    """einfaches Perzentil (nearest rank)"""
    v = sorted(x for x in vals if x is not None)
    if not v:
        return None
    k = int(round((len(v) - 1) * p / 100.0))
    return v[max(0, min(len(v) - 1, k))]


def y_skala(schulwerte, refwerte):
    """Robuste Obergrenze der y-Achse.

    Einzelne Ausreisser (eine Schule mit 25 % Ausfall) wuerden die Achse sonst so
    weit strecken, dass alle uebrigen Linien unten zusammenkleben. Die Grenze
    liegt beim 99. Perzentil, mindestens bei 4 % und ueber allen Referenzlinien.
    """
    p99 = perzentil(schulwerte, 99)
    refmax = max([x for x in refwerte if x is not None] or [0])
    grenze = max(p99 or 0, refmax, 4)
    y_max = int(math.ceil(grenze / 2.0) * 2)
    vmax = max([x for x in schulwerte if x is not None] or [0])
    # Liegt der groesste Wert nur wenig ueber der Grenze, ist die volle Achse
    # lesbar – dann nicht beschneiden (die bestehende Seite bleibt unveraendert).
    if vmax <= y_max * 1.25:
        return {"max": None, "ueber": 0}
    ueber = sum(1 for x in schulwerte if x is not None and x > y_max)
    return {"max": y_max, "ueber": ueber}


def baue(rows, schulart, metrik_key):
    label, ref_art_col, ref_ber_col = METRIKEN[metrik_key]
    rows = [r for r in rows if r["schulart"] == schulart]
    jahre = sorted({r["schuljahr"] for r in rows})
    idx = {j: i for i, j in enumerate(jahre)}
    gesamt = len({r["schul_id"] for r in rows})

    schulen = {}
    for r in rows:
        sid = r["schul_id"]
        s = schulen.setdefault(sid, {
            "id": sid, "bsn": r["bsn"], "name": r["schulname"],
            "bezirk": r["bezirk"], "ortsteil": r["ortsteil"],
            "v": [None] * len(jahre), "rr": [None] * len(jahre),
        })
        i = idx[r["schuljahr"]]
        s["v"][i] = f(r[metrik_key])
        s["rr"][i] = f(r["ausfall_region_pct"])

    schulen = [s for s in schulen.values() if any(x is not None for x in s["v"])]
    for s in schulen:
        s["label"], s["sub"] = anzeige(s)
    schulen.sort(key=lambda s: (s["label"] or "").lower())

    # Amtliche Referenzen: pro Jahr eindeutig (geprüft), nimm den ersten Wert.
    ref_art, ref_ber = [None] * len(jahre), [None] * len(jahre)
    if ref_art_col:
        for r in rows:
            i = idx[r["schuljahr"]]
            if ref_art[i] is None:
                ref_art[i] = f(r[ref_art_col])
                ref_ber[i] = f(r[ref_ber_col])

    # Median / Mittel / n über die Schulen mit Wert
    median, mittel, n = [], [], []
    for i in range(len(jahre)):
        vs = [s["v"][i] for s in schulen if s["v"][i] is not None]
        if vs:
            median.append(round(statistics.median(vs), 1))
            mittel.append(round(sum(vs) / len(vs), 1))
        else:
            median.append(None)
            mittel.append(None)
        n.append(len(vs))

    alle_werte = [v for s in schulen for v in s["v"] if v is not None]

    return {
        "meta": {
            "schulart": schulart,
            "plural": plural(schulart),
            "metrik": label,
            "schulen_gesamt": gesamt,
            "schulen_ohne_daten": gesamt - len(schulen),
            "y": y_skala(alle_werte, ref_art + ref_ber),
            "jahre": jahre,
            "stand": jahre[-1] if jahre else "",
            "erzeugt": datetime.date.today().isoformat(),
            "quelle": ("Senatsverwaltung für Bildung, Jugend und Familie – "
                       "Schulverzeichnis, Schulporträt „Management und Professionalität › "
                       "Vertretungsunterricht“"),
            "quelle_url": "https://www.bildung.berlin.de/Schulverzeichnis/",
            "hinweis": ("Alle Werte in Prozent des Unterrichtsbedarfs. Die amtlichen "
                        "Referenzwerte sind Mittelwerte; der Median ist aus den "
                        "Einzelschulen berechnet. n = Schulen mit Wert im jeweiligen Jahr."),
        },
        "years": jahre,
        "schools": schulen,
        "agg": {"median": median, "mean": mittel, "n": n},
        "refs": {"schulart": ref_art, "berlin": ref_ber},
    }


# Schularten, die das Berliner Schulsystem zu den beruflichen Schulen zaehlt.
BERUFLICH = {
    "Berufsschule", "Berufsfachschule", "Fachschule", "Fachoberschule",
    "Berufsoberschule", "Berufliches Gymnasium",
    "Berufsschule mit sonderpäd. Aufgaben",
}

# Kurzform fuer die Legendenzeile
KURZ = {
    "Integrierte Sekundarschule": "ISS",
    "Förderschwerp. - Geistige Entwicklung": "Förderschw. Geistige Entw.",
    "Förderschwerp. - Übrige": "Förderschw. Übrige",
    "Förderschwerp. - Lernen": "Förderschw. Lernen",
    "Berufsschule mit sonderpäd. Aufgaben": "Berufsschule sonderpäd. Aufg.",
}


def modus(vals):
    """haeufigster Wert; bei Gleichstand der kleinere (deterministisch)"""
    c = {}
    for v in vals:
        c[v] = c.get(v, 0) + 1
    if not c:
        return None
    return min(c.items(), key=lambda kv: (-kv[1], kv[0]))[0]


def baue_uebersicht(rows, metrik_key):
    """Aggregat pro Schulart: amtliche Referenz, Median der Schulen, n, Schulzahl.

    Es werden keine Einzelschulen gezeichnet, deshalb enthaelt der Datensatz nur
    Kennzahlen. Schulen mit derselben BSN innerhalb einer Schulart (Schulzweige)
    werden zusammengefasst, damit der Median sie nicht doppelt gewichtet.
    """
    label, ref_art_col, ref_ber_col = METRIKEN[metrik_key]
    jahre = sorted({r["schuljahr"] for r in rows})
    idx = {j: i for i, j in enumerate(jahre)}
    n_j = len(jahre)

    schulen = {}
    berlin_werte = [[] for _ in jahre]
    for r in rows:
        i = idx[r["schuljahr"]]
        b = f(r[ref_ber_col]) if ref_ber_col else None
        if b is not None:
            berlin_werte[i].append(b)
        v = f(r[metrik_key])
        rr = f(r[ref_art_col]) if ref_art_col else None
        if v is None and rr is None:
            continue
        art = r["schulart"]
        key = r["bsn"] or r["schul_id"]
        s = schulen.setdefault(art, {}).setdefault(
            key, {"v": [None] * n_j, "rr": [None] * n_j})
        if v is not None and s["v"][i] is None:
            s["v"][i] = v
        if rr is not None and s["rr"][i] is None:
            s["rr"][i] = rr

    arten, schulen_mit_daten = [], set()
    for art, schulmap in schulen.items():
        median, referenz, n = [], [], []
        for i in range(n_j):
            vs = [s["v"][i] for s in schulmap.values() if s["v"][i] is not None]
            n.append(len(vs))
            median.append(round(statistics.median(vs), 1) if vs else None)
            referenz.append(modus([s["rr"][i] for s in schulmap.values()
                                   if s["rr"][i] is not None]))
        if not any(v is not None for v in median):
            continue
        # Schulen mit Daten; die Schluessel sind die BSN, damit eine Schule, die
        # unter mehreren Schularten steht, nur einmal gezaehlt wird.
        schulen_mit_daten |= {k for k, s in schulmap.items()
                              if any(x is not None for x in s["v"])}

        def letzter(v):
            for x in reversed(v):
                if x is not None:
                    return x
            return None

        arten.append({
            "art": art,
            "kurz": KURZ.get(art, art),
            "gruppe": "beruflich" if art in BERUFLICH else "allgemeinbildend",
            "referenz": referenz,
            "median": median,
            "n": n,
            "schulzahl": sum(1 for s in schulmap.values()
                             if any(x is not None for x in s["v"])),
            "median_aktuell": letzter(median),
            "referenz_aktuell": letzter(referenz),
        })

    # Lesereihenfolge: hoechster aktueller Median zuerst (kommt aus build.py,
    # damit Legende und Trace-Reihenfolge identisch bleiben)
    arten.sort(key=lambda a: (-(a["median_aktuell"] if a["median_aktuell"] is not None else -1),
                              a["art"]))

    berlin = [modus(w) for w in berlin_werte]
    alle = [v for a in arten for v in a["median"]] + [v for a in arten for v in a["referenz"]]

    return {
        "meta": {
            "schulart": "alle",
            "metrik": label,
            "schulen_mit_daten": len(schulen_mit_daten),
            "jahre": jahre,
            "stand": jahre[-1] if jahre else "",
            "erzeugt": datetime.date.today().isoformat(),
            "quelle": ("Senatsverwaltung für Bildung, Jugend und Familie – "
                       "Schulverzeichnis, Schulporträt „Management und Professionalität › "
                       "Vertretungsunterricht“"),
            "quelle_url": "https://www.bildung.berlin.de/Schulverzeichnis/",
            "hinweis": ("Alle Werte in Prozent des Unterrichtsbedarfs. Referenz = amtlicher "
                        "Mittelwert der Schulart, Median = aus den Schulen der Schulart "
                        "berechnet. n = Schulen mit Wert im jeweiligen Jahr."),
            "y": y_skala([x for x in alle if x is not None], berlin),
        },
        "years": jahre,
        "arten": arten,
        "refs": {"berlin": berlin},
    }


def schreibe_csv_schule(zeilen, schulart, ziel):
    """Die Zeilen dieser Schulart als Download-CSV (gleiche Spalten wie die Quelle)."""
    feld = [k for k in zeilen[0].keys()]
    with open(ziel, "w", encoding="utf-8-sig", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=feld)
        w.writeheader()
        for r in zeilen:
            if r["schulart"] == schulart:
                w.writerow(r)


def schreibe_csv_uebersicht(daten, ziel):
    """Kennzahlen je Schulart als Download-CSV (Semikolon, Dezimalkomma)."""
    def de(v):
        return "" if v is None else ("%.1f" % v).replace(".", ",")

    kopf = ["kennzahl", "schulart", "gruppe", "schulzahl"] + daten["years"]
    with open(ziel, "w", encoding="utf-8-sig", newline="") as fh:
        fh.write(";".join(kopf) + "\r\n")
        for a in daten["arten"]:
            basis = [a["art"], a["gruppe"], str(a["schulzahl"])]
            for kennzahl, werte in (("MEDIAN", a["median"]), ("REFERENZ", a["referenz"])):
                fh.write(";".join([kennzahl] + basis + [de(v) for v in werte]) + "\r\n")
            fh.write(";".join(["n"] + basis + [str(x) for x in a["n"]]) + "\r\n")
        fh.write(";".join(["REFERENZ", "Berlin (amtlich)", "", ""] +
                         [de(v) for v in daten["refs"]["berlin"]]) + "\r\n")


def de_datum(iso):
    """2026-12-03T09:06:12+01:00 -> 03.12.2026"""
    if not iso or len(iso) < 10:
        return "unbekannt"
    y, m, d = iso[:10].split("-")
    return "%s.%s.%s" % (d, m, y)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", default=os.path.join(HIER, "data", "vertretungen-alle.csv"))
    ap.add_argument("--out", default=os.path.join(HIER, "dist", "gemeinschaftsschulen.html"))
    ap.add_argument("--schulart", default="Gemeinschaftsschule")
    ap.add_argument("--metrik", default="ausfall_pct", choices=list(METRIKEN))
    ap.add_argument("--modus", default="schule", choices=["schule", "uebersicht"])
    args = ap.parse_args()

    zeilen = lies(args.csv)
    if args.modus == "uebersicht":
        daten = baue_uebersicht(zeilen, args.metrik)
        titel = "Unterrichtsausfall an Berliner Schulen nach Schulart"
        seite = "uebersicht"
        beschreibung = ("Verlauf des Unterrichtsausfalls aller Berliner Schularten: "
                        "amtlicher Mittelwert der Schulart (durchgezogen) neben dem "
                        "Median der Schulen dieser Schulart (gestrichelt).")
    else:
        daten = baue(zeilen, args.schulart, args.metrik)
        titel = "Unterrichtsausfall an Berliner %s" % plural(args.schulart)
        seite = slug(plural(args.schulart))
        beschreibung = ("Verlauf des Unterrichtsausfalls an Berliner %s im Vergleich zum "
                        "amtlichen Mittelwert der Schulart und zum Median der Schulen."
                        % plural(args.schulart))

    csvname = "vertretungen-%s.csv" % seite

    if args.modus == "uebersicht":
        untertitel = ("%s · %s bis %s · %d Schularten · Quelle: Berliner Schulverzeichnis"
                      % (daten["meta"]["metrik"], daten["years"][0], daten["years"][-1],
                         len(daten["arten"])))
        lesart = (
            "„Ausfall von Unterricht“ = Anteil der ersatzlos ausgefallenen Unterrichtsstunden "
            "am Unterrichtsbedarf. Jede Schulart erscheint als Paar in einer Farbe: "
            "<b>durchgezogen</b> ist der amtliche Mittelwert, <b>gestrichelt</b> der aus den "
            "Einzelschulen dieser Schulart berechnete <b>Median</b>; die graue Linie ist der "
            "amtliche Wert für Berlin. Der amtliche Wert ist ein gewichteter Mittelwert der "
            "Schulaufsicht, der Median ist ungewichtet – große Schulen mit viel Ausfall "
            "ziehen den Mittelwert nach oben. <b>Die amtliche Referenz gilt für die "
            "Statistikgruppe, nicht für jede Listenschulart einzeln</b>: ISS und "
            "Gemeinschaftsschulen, die sechs beruflichen Schularten sowie die "
            "Förderschwerpunkte teilen sich jeweils denselben Wert – gleiche durchgezogene "
            "Linien sind daher kein Fehler.")
        hinweis = (
            "<b>Hinweis:</b> Von den Einträgen der Schulliste führen nicht alle eine "
            "Vertretungsstatistik im Schulporträt; berücksichtigt sind die %d Schularten mit "
            "Werten (%d Schulen). Diese Seite setzt keine Cookies, lädt nichts nach außen und "
            "erhebt keine Nutzungsdaten. <a href=\"%s\">Kennzahlen als CSV</a>"
            % (len(daten["arten"]), daten["meta"]["schulen_mit_daten"], csvname))
    else:
        untertitel = ("%s · %s bis %s · %d Schulen · Quelle: Berliner Schulverzeichnis"
                      % (daten["meta"]["metrik"], daten["years"][0], daten["years"][-1],
                         len(daten["schools"])))
        lesart = (
            "„Ausfall von Unterricht“ = Anteil der ersatzlos ausgefallenen Unterrichtsstunden "
            "am Unterrichtsbedarf. Die amtlichen Referenzwerte (Schulart, Berlin) sind "
            "Mittelwerte der Schulaufsicht; der <b>Median</b> ist aus den Einzelschulen dieser "
            "Seite berechnet und daher robuster gegen Ausreißer. <b>n</b> = Zahl der Schulen mit "
            "Wert im jeweiligen Jahr – sie steigt über die Jahre, weil nach und nach mehr "
            "Schulen in die Statistik aufgenommen wurden.")
        hinweis = (
            "<b>Hinweis:</b> Von %d Schulen dieser Schulart führen %d keine "
            "Vertretungsstatistik im Schulporträt (private Schulen, einzelne Schulzweige) und "
            "fehlen daher. Diese Seite setzt keine Cookies, lädt nichts nach außen und erhebt "
            "keine Nutzungsdaten. <a href=\"%s\">Rohdaten als CSV</a>"
            % (daten["meta"]["schulen_gesamt"], daten["meta"]["schulen_ohne_daten"], csvname))

    # Abrufzeitpunkt der Daten (schreibt scrape.py), sonst Build-Datum
    abgerufen = None
    if os.path.exists(meta_pfad(args.csv)):
        with open(meta_pfad(args.csv), encoding="utf-8") as fh:
            abgerufen = json.load(fh).get("abgerufen")
    daten["meta"]["abgerufen"] = abgerufen or daten["meta"]["erzeugt"]
    daten["meta"]["titel"] = titel
    daten["meta"]["seite"] = seite
    daten["meta"]["csv"] = csvname

    def lies_txt(p):
        with open(os.path.join(HIER, p), encoding="utf-8") as fh:
            return fh.read()

    vorlage = "src/template-uebersicht.html" if args.modus == "uebersicht" else "src/template.html"
    app = "src/app-uebersicht.js" if args.modus == "uebersicht" else "src/app.js"
    html = lies_txt(vorlage)
    # {{PALETTE}} muss vor {{APP}} eingebettet werden: app.js liest
    # window.__PICK__ beim Start, ein spaeteres Script kaeme zu spaet.
    ersatz = {
        "{{CSS}}": lies_txt("src/style.css"),
        "{{PALETTE}}": lies_txt("src/palette.js"),
        "{{APP}}": lies_txt(app),
        "{{PLOTLY}}": lies_txt("vendor/plotly-basic.min.js"),
        "{{DATA}}": json.dumps(daten, ensure_ascii=False, separators=(",", ":")),
        "{{TITEL}}": titel,
        "{{NAV}}": nav_html(seite),
        "{{BESCHREIBUNG}}": beschreibung,
        "{{UNTERTITEL}}": untertitel,
        "{{LESART}}": lesart,
        "{{HINWEIS}}": hinweis,
        "{{STAND}}": daten["meta"]["stand"],
        "{{ABGERUFEN}}": de_datum(daten["meta"]["abgerufen"]),
        "{{ERZEUGT}}": daten["meta"]["erzeugt"],
        "{{CSVNAME}}": csvname,
    }
    for k, v in ersatz.items():
        html = html.replace(k, v)

    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as fh:
        fh.write(html)

    # CSV für den Download-Link: nur die Daten dieser Seite
    csvziel = os.path.join(os.path.dirname(args.out), csvname)
    if args.modus == "uebersicht":
        schreibe_csv_uebersicht(daten, csvziel)
    else:
        schreibe_csv_schule(zeilen, args.schulart, csvziel)

    kb = os.path.getsize(args.out) / 1024
    if args.modus == "uebersicht":
        print("%s  (%.0f KB, %d Schularten, %d Jahre)" %
              (args.out, kb, len(daten["arten"]), len(daten["years"])))
    else:
        print("%s  (%.0f KB, %d Schulen, %d Jahre)" %
              (args.out, kb, len(daten["schools"]), len(daten["years"])))


if __name__ == "__main__":
    sys.exit(main())
