// Farben fuer hervorgehobene Elemente (Schulen bzw. Schularten).
//
// Bis zu MAX Auswahlen bekommen je eine eigene Farbe; darueber ist keine
// Palette mehr unterscheidbar, deshalb faellt dann alles auf die Akzentfarbe
// zurueck. Platz 1 IST die Akzentfarbe: eine einzelne Hervorhebung sieht
// dadurch aus wie vor der Farbwahl, und der Rueckfall ab MAX+1 nutzt dieselbe
// Farbe.
//
// Rot, Violett und Petrol fehlen bewusst – sie sind auf den Schulseiten schon
// an Median, Schulart- und Berlin-Referenz vergeben.
//
// Diese Datei wird von build.py als {{PALETTE}} in alle drei Seiten eingebettet:
// nach einer Aenderung hier alle drei Seiten neu bauen, sonst weicht dist/ ab.
(function () {
  'use strict';

  window.__PICK__ = {
    max: 5,
    light: ['#2563eb', '#ea580c', '#15803d', '#be185d', '#a16207'],
    dark: ['#60a5fa', '#fb923c', '#4ade80', '#f472b6', '#facc15']
  };
})();
