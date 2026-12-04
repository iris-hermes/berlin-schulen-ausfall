#!/usr/bin/env python3
"""Scrape Vertretungsunterricht-Kennzahlen aus dem Berliner Schulverzeichnis.

Quelle: https://www.bildung.berlin.de/Schulverzeichnis/management.aspx?view=vunt
Die Schule wird serverseitig per Session gesetzt -> vor jeder Schule einmal
Schulportrait.aspx?IDSchulzweig=<id> abrufen.

Aufruf:
    python3 scrape.py                     # alle 1433 Eintraege (gut 2 Stunden)
    python3 scrape.py --schulart Gymnasien --out data/vertretungen-gymnasien.csv
    python3 scrape.py --schularten "Grundschule|Gymnasien"

Zu jeder CSV entsteht eine gleichnamige Metadatei (vertretungen-alle.csv ->
vertretungen-alle.meta.json), damit mehrere Seiten nebeneinander existieren
koennen.
"""
import argparse
import csv
import datetime
import html
import os
import random
import re
import ssl
import sys
import time
import urllib.error
import urllib.request
import http.cookiejar
import json

BASE = "https://www.bildung.berlin.de/Schulverzeichnis/"
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/120.0 Safari/537.36")

JAHRE = ["%d/%02d" % (y, (y + 1) % 100) for y in range(2010, 2026)]

FELDER = [
    ("Anfall von Vertretung", "anfall_pct"),
    ("Vertretung von Unterricht", "vertretung_pct"),
    ("Ausfall von Unterricht", "ausfall_pct"),
    ("Ausfall von Unterricht in der Schulart", "ausfall_schulart_pct"),
    ("Ausfall von Unterricht in der Region", "ausfall_region_pct"),
    ("Ausfall von Unterricht in Berlin", "ausfall_berlin_pct"),
]
FELD_MAP = dict(FELDER)

COLS = (["schul_id", "bsn", "schulname", "schulart", "bezirk", "ortsteil", "schuljahr"]
        + [c for _, c in FELDER])

cj = http.cookiejar.CookieJar()
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
op.addheaders = [("User-Agent", UA), ("Accept-Language", "de-DE,de;q=0.9")]


def fetch(url, tries=5):
    last = None
    for i in range(tries):
        try:
            with op.open(url, timeout=45) as r:
                return r.read().decode("utf-8", "replace")
        except (urllib.error.URLError, ssl.SSLError, OSError, TimeoutError) as e:
            last = e
            time.sleep(min(8, 1.5 ** i) + random.random())
    raise RuntimeError("fetch failed: %s (%s)" % (url, last))


def schulliste():
    """-> [(id, name, schulart, ortsteil, bezirk), ...]"""
    s = fetch(BASE + "SchulListe.aspx")
    pat = (r'IDSchulzweig=(\d+)"[^>]*>(.*?)</a><br\s*/?>\s*<span[^>]*>(.*?)</span><br\s*/?>\s*'
           r'<span[^>]*>(.*?)</span>.*?<span[^>]*>(.*?)</span>')
    out = []
    for sid, name, art, ort, bez in re.findall(pat, s, re.S):
        clean = lambda x: html.unescape(re.sub(r"<[^>]+>", "", x)).strip()
        out.append((sid, clean(name), clean(art), clean(ort), clean(bez)))
    return out


def portrait(sid):
    """-> (name, bsn)"""
    s = fetch(BASE + "Schulportrait.aspx?IDSchulzweig=%s" % sid)
    m = re.search(r'id="ContentPlaceHolderMenuListe_lblSchulname"[^>]*>(.*?)</span>', s, re.S)
    if not m:
        return None, None
    txt = html.unescape(re.sub(r"<[^>]+>", "", m.group(1))).strip()
    mm = re.match(r"^(.*?)\s*-\s*([0-9A-Z]{5})$", txt)
    return (mm.group(1), mm.group(2)) if mm else (txt, None)


def vunt(jahr):
    """Liefert {feldname: '6,4%'} oder None wenn keine Daten."""
    s = fetch(BASE + "management.aspx?view=vunt&jahr=%s" % jahr)
    if "Anfall von Vertretung" not in s:
        return None
    i = s.find("Anfall von Vertretung")
    rows = re.findall(r"<tr.*?</tr>", s[max(0, i - 4000): i + 4000], re.S)
    out = {}
    for r in rows:
        cells = [html.unescape(re.sub(r"<[^>]+>", "", c)).strip()
                 for c in re.findall(r"<t[dh].*?</t[dh]>", r, re.S)]
        cells = [c for c in cells if c]
        if len(cells) >= 2 and cells[0] in FELD_MAP and "%" in cells[-1]:
            out[cells[0]] = cells[-1]
    return out or None


def zahl(v):
    if not v:
        return ""
    v = v.replace("%", "").replace("\xa0", "").strip().replace(".", "").replace(",", ".")
    try:
        return "%.1f" % float(v)
    except ValueError:
        return ""


def meta_pfad(csv_pfad):
    """vertretungen-gymnasien.csv -> vertretungen-gymnasien.meta.json"""
    stamm = os.path.splitext(os.path.basename(csv_pfad))[0]
    return os.path.join(os.path.dirname(csv_pfad), stamm + ".meta.json")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--schulart", default="",
                    help="eine Schulart (Standard: alle Eintraege der Liste)")
    ap.add_argument("--schularten", default="",
                    help="mehrere Schularten, mit | getrennt (Reihenfolge der Liste bleibt)")
    ap.add_argument("--all", action="store_true",
                    help="alle Eintraege (ist bereits der Standard)")
    ap.add_argument("--out", default="data/vertretungen-alle.csv")
    ap.add_argument("--delay", type=float, default=0.12)
    args = ap.parse_args()

    ziele = schulliste()
    arten = [a.strip() for a in args.schularten.split("|") if a.strip()]
    if arten:
        ziele = [z for z in ziele if z[2] in arten]
    elif args.schulart:
        ziele = [z for z in ziele if z[2] == args.schulart]
    print("%d Schulen (%s)" % (len(ziele),
                                " | ".join(arten) if arten else (args.schulart or "alle")),
          flush=True)

    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    rows, ohne_daten, warnungen = [], [], []

    with open(args.out, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f, delimiter=",")
        w.writerow(COLS)
        for n, (sid, name, art, ort, bez) in enumerate(ziele, 1):
            name_full, bsn = portrait(sid)
            name = name_full or name
            haben = 0
            for jahr in JAHRE:
                try:
                    d = vunt(jahr)
                except RuntimeError as e:
                    print("  !! %s %s: %s" % (sid, jahr, e), flush=True)
                    warnungen.append((sid, jahr, str(e)))
                    d = None
                if d:
                    haben += 1
                    vals = [zahl(d.get(k)) for k, _ in FELDER]
                    # Invariante: Anfall = Vertretung + Ausfall
                    try:
                        a, v, x = (float(z) if z else None for z in vals[:3])
                        if None not in (a, v, x) and abs(a - (v + x)) > 0.15:
                            warnungen.append((sid, jahr, "Anfall!=Vertretung+Ausfall (%s != %s+%s)" % (a, v, x)))
                    except (ValueError, TypeError):
                        pass
                else:
                    vals = [""] * len(FELDER)
                w.writerow([sid, bsn or "", name, art, bez, ort, jahr] + vals)
                f.flush()
                time.sleep(args.delay)
            if haben == 0:
                ohne_daten.append((sid, name, art))
            print("[%3d/%3d] %-50s %-9s %2d/%d Jahre" %
                  (n, len(ziele), name[:50], bsn or "-", haben, len(JAHRE)), flush=True)

    meta = {
        "abgerufen": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
        "schulart": (" | ".join(arten) if arten else (args.schulart or "alle")),
        "schulen_gesamt": len(ziele),
        "schulen_mit_daten": len(ziele) - len(ohne_daten),
        "jahre": JAHRE,
        "warnungen": len(warnungen),
    }
    with open(meta_pfad(args.out), "w", encoding="utf-8") as fh:
        json.dump(meta, fh, ensure_ascii=False, indent=2)
        fh.write("\n")

    print("\nfertig -> %s" % args.out)
    print("ohne Daten: %d %s" % (len(ohne_daten), ohne_daten[:10]))
    if warnungen:
        print("Warnungen: %d" % len(warnungen))
        for x in warnungen[:20]:
            print("   ", x)


if __name__ == "__main__":
    main()
