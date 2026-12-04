#!/usr/bin/env python3
"""Baut aus data/vertretungen.csv eine einzelne, self-contained HTML-Datei.

    python3 build.py                 # -> dist/index.html
    python3 build.py --schulart Gemeinschaftsschule --metrik ausfall_pct
"""
import argparse
import csv
import datetime
import json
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


def baue(rows, schulart, metrik_key):
    label, ref_art_col, ref_ber_col = METRIKEN[metrik_key]
    rows = [r for r in rows if r["schulart"] == schulart]
    jahre = sorted({r["schuljahr"] for r in rows})
    idx = {j: i for i, j in enumerate(jahre)}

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

    return {
        "meta": {
            "schulart": schulart,
            "metrik": label,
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


def de_datum(iso):
    """2026-12-03T09:06:12+01:00 -> 03.12.2026"""
    if not iso or len(iso) < 10:
        return "unbekannt"
    y, m, d = iso[:10].split("-")
    return "%s.%s.%s" % (d, m, y)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", default=os.path.join(HIER, "data", "vertretungen.csv"))
    ap.add_argument("--out", default=os.path.join(HIER, "dist", "index.html"))
    ap.add_argument("--schulart", default="Gemeinschaftsschule")
    ap.add_argument("--metrik", default="ausfall_pct", choices=list(METRIKEN))
    args = ap.parse_args()

    daten = baue(lies(args.csv), args.schulart, args.metrik)

    # Abrufzeitpunkt der Daten (schreibt scrape.py), sonst Build-Datum
    meta_datei = os.path.join(os.path.dirname(args.csv), "meta.json")
    abgerufen = None
    if os.path.exists(meta_datei):
        with open(meta_datei, encoding="utf-8") as fh:
            abgerufen = json.load(fh).get("abgerufen")
    daten["meta"]["abgerufen"] = abgerufen or daten["meta"]["erzeugt"]

    def lies_txt(p):
        with open(os.path.join(HIER, p), encoding="utf-8") as fh:
            return fh.read()

    html = lies_txt("src/template.html")
    ersatz = {
        "{{CSS}}": lies_txt("src/style.css"),
        "{{APP}}": lies_txt("src/app.js"),
        "{{PLOTLY}}": lies_txt("vendor/plotly-basic.min.js"),
        "{{DATA}}": json.dumps(daten, ensure_ascii=False, separators=(",", ":")),
        "{{TITEL}}": "Unterrichtsausfall an Berliner %s" % args.schulart + "n",
        "{{UNTERTITEL}}": ("%s · %s bis %s · %d Schulen · Quelle: Berliner Schulverzeichnis"
                           % (daten["meta"]["metrik"], daten["years"][0], daten["years"][-1],
                              len(daten["schools"]))),
        "{{STAND}}": daten["meta"]["stand"],
        "{{ABGERUFEN}}": de_datum(daten["meta"]["abgerufen"]),
        "{{ERZEUGT}}": daten["meta"]["erzeugt"],
    }
    for k, v in ersatz.items():
        html = html.replace(k, v)

    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as fh:
        fh.write(html)

    # CSV für den Download-Link mitkopieren
    with open(args.csv, encoding="utf-8-sig", newline="") as src, \
            open(os.path.join(os.path.dirname(args.out), "vertretungen.csv"), "w",
                 encoding="utf-8-sig", newline="") as dst:
        dst.write(src.read())

    kb = os.path.getsize(args.out) / 1024
    print("%s  (%.0f KB, %d Schulen, %d Jahre)" %
          (args.out, kb, len(daten["schools"]), len(daten["years"])))


if __name__ == "__main__":
    sys.exit(main())
