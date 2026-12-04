(function () {
  'use strict';

  var D = window.__DATA__;
  var YEARS = D.years;
  var N = YEARS.length;
  var SCHULEN = D.schools;
  var NC = SCHULEN.length;
  var I_SCHOOLS = SCHULEN.map(function (_, i) { return i; });
  var ART = D.meta.plural || D.meta.schulart;   // z. B. "Gymnasien"

  // Farben fuer hervorgehobene Schulen (src/palette.js): bis zu PICK_MAX
  // Auswahlen in eigenen Farben, danach alles in der Akzentfarbe.
  var PICK = window.__PICK__ || { max: 5, light: ['#2563eb'], dark: ['#60a5fa'] };
  var PICK_MAX = PICK.max || 5;

  // Farbschema – folgt der System-/Browser-Einstellung (prefers-color-scheme)
  var THEME = {
    light: {
      paper: '#ffffff', ink: '#1f2328', grid: '#eef0f2', zero: '#d8dcdf',
      tick: '#8b949e', ann: '#a2a9b0', spike: 'rgba(37,99,235,.55)',
      school: '#9aa4ae', schoolHi: '#2563eb', pick: PICK.light,
      median: '#b91c1c', schulart: '#7c3aed', berlin: '#0e7490',
      tipBg: 'rgba(23,25,29,.96)', tipBorder: 'rgba(255,255,255,.14)',
      tipFg: '#f6f8fa'
    },
    dark: {
      paper: '#171a1e', ink: '#e6e9ec', grid: 'rgba(255,255,255,.08)',
      zero: 'rgba(255,255,255,.18)', tick: '#8b96a1', ann: '#7d8792',
      spike: 'rgba(96,165,250,.6)',
      school: '#79838e', schoolHi: '#60a5fa', pick: PICK.dark,
      median: '#f87171', schulart: '#a78bfa', berlin: '#22d3ee',
      tipBg: 'rgba(46,51,57,.98)', tipBorder: 'rgba(255,255,255,.16)',
      tipFg: '#eef1f4'
    }
  };

  var mqDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function pal() { return (mqDark && mqDark.matches) ? THEME.dark : THEME.light; }

  var FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

  var gd = document.getElementById('chart');
  var wrap = document.getElementById('chart-wrap');
  var listEl = document.getElementById('legend-list');
  var legendEl = document.getElementById('legend');
  var searchEl = document.getElementById('search');
  var sortEl = document.getElementById('sort');
  var resetBtn = document.getElementById('reset');
  var skalaBtn = document.getElementById('skala');

  // Robuste y-Skala: bei vielen Schulen reisst ein einzelner Ausreisser die
  // Achse auf und alle anderen Linien kleben unten. Die Obergrenze kommt aus
  // build.py (99. Perzentil); liegt nichts darueber, gibt es keinen Umschalter.
  var YM = D.meta.y || {};
  var yCap = (YM.max && YM.ueber > 0) ? YM.max : null;

  // Drei Zustaende je Schule: hervorgehoben (blau), grau, ausgeblendet.
  // legendHover/hoverSchool sind nur Vorschau und werden nicht gespeichert.
  var S = {
    hidden: new Set(),
    highlighted: new Set(),
    legendHover: null,
    hoverSchool: null,
    skala: yCap ? 'robust' : 'auto',
    show: { median: true, schulart: true, berlin: true }
  };

  // ---------- Formatierung ----------

  function fmt(v) { return v == null ? '–' : v.toFixed(1).replace('.', ',') + ' %'; }
  function fmtPp(v) {
    if (v == null) return '';
    var s = v > 0 ? '+' : (v < 0 ? '−' : '±');
    return s + Math.abs(v).toFixed(1).replace('.', ',') + ' Pp';
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function kurz(j) { return String(j).slice(2); }
  function latest(v) {
    for (var i = v.length - 1; i >= 0; i--) if (v[i] != null) return v[i];
    return null;
  }

  // ---------- Daten -> Traces ----------

  function schoolCustom(s) {
    return YEARS.map(function (jahr, i) {
      var v = s.v[i], prev = i > 0 ? s.v[i - 1] : null;
      return [
        esc(s.label || s.name) + (s.sub ? ' <span style="opacity:.6">' + esc(s.sub) + '</span>' : ''),
        fmt(v),
        v != null && prev != null ? fmtPp(v - prev) : '',
        fmt(D.refs.schulart[i]),
        fmt(s.rr ? s.rr[i] : null),
        fmt(D.refs.berlin[i]),
        fmt(D.agg.median[i]),
        fmt(D.agg.mean[i]),
        String(D.agg.n[i])
      ];
    });
  }

  var HOVER_SCHOOL =
    '<b>%{customdata[0]}</b><br>' +
    'Schuljahr %{x}<br>' +
    '<b style="font-size:14px">Ausfall: %{customdata[1]}</b> ' +
    '<span style="opacity:.7">%{customdata[2]}</span><br>' +
    '<span style="font-size:11px;color:#a8b3bd">' +
    'Schulart %{customdata[3]} · Bezirk %{customdata[4]} · Berlin %{customdata[5]}<br>' +
    'Median %{customdata[6]} · Mittel %{customdata[7]} (n=%{customdata[8]})' +
    '</span><extra></extra>';

  var HOVER_REF =
    '<b>%{customdata[0]}</b><br>Schuljahr %{x}<br>' +
    '<b style="font-size:14px">%{customdata[1]}</b>' +
    '<span style="font-size:11px;color:#a8b3bd"><br>%{customdata[2]}</span><extra></extra>';

  function refCustom(label, arr, note) {
    return YEARS.map(function (jahr, i) { return [label, fmt(arr[i]), note]; });
  }

  var traces = SCHULEN.map(function (s) {
    return {
      type: 'scatter', mode: 'lines', name: s.label || s.name,
      x: YEARS, y: s.v, connectgaps: false,
      line: { color: pal().school, width: 1, shape: 'spline', smoothing: 0.4 },
      opacity: 0.45,
      hovertemplate: HOVER_SCHOOL,
      customdata: schoolCustom(s),
      hoverlabel: { namelength: -1 },
      showlegend: false
    };
  });

  traces.push({
    type: 'scatter', mode: 'lines', name: 'Median der ' + ART,
    x: YEARS, y: D.agg.median, connectgaps: false,
    line: { color: pal().median, width: 2.8, shape: 'spline', smoothing: 0.4 },
    hovertemplate: HOVER_REF,
    customdata: refCustom('Median der ' + ART, D.agg.median,
      'berechnet aus den Einzelschulen · robuster gegen Ausreißer')
  });
  traces.push({
    type: 'scatter', mode: 'lines', name: 'Referenz Schulart (amtlich)',
    x: YEARS, y: D.refs.schulart, connectgaps: false,
    line: { color: pal().schulart, width: 2, shape: 'spline', smoothing: 0.4 },
    hovertemplate: HOVER_REF,
    customdata: refCustom('Referenz Schulart (amtlich)', D.refs.schulart,
      'Mittelwert der Schulaufsicht für ' + ART)
  });
  traces.push({
    type: 'scatter', mode: 'lines', name: 'Referenz Berlin (amtlich)',
    x: YEARS, y: D.refs.berlin, connectgaps: false,
    line: { color: pal().berlin, width: 2, shape: 'spline', smoothing: 0.4 },
    hovertemplate: HOVER_REF,
    customdata: refCustom('Referenz Berlin (amtlich)', D.refs.berlin,
      'Mittelwert aller allgemeinbildenden Schulen Berlins')
  });

  var I_MEDIAN = NC, I_SCHULART = NC + 1, I_BERLIN = NC + 2;
  var I_REFS = { median: I_MEDIAN, schulart: I_SCHULART, berlin: I_BERLIN };

  // ---------- Layout ----------

  var P = pal();

  var layout = {
    margin: { l: 52, r: 16, t: 8, b: 64 },
    paper_bgcolor: P.paper,
    plot_bgcolor: P.paper,
    showlegend: false,
    font: { family: FONT, size: 12, color: P.ink },
    hovermode: 'closest',
    hoverdistance: 28,
    dragmode: false,
    hoverlabel: {
      bgcolor: P.tipBg,
      bordercolor: P.tipBorder,
      font: { family: FONT, size: 12.5, color: P.tipFg },
      align: 'left'
    },
    annotations: [{
      xref: 'paper', yref: 'paper', x: 1, y: -0.105,
      xanchor: 'right', yanchor: 'top', showarrow: false,
      text: quelleText(),
      font: { size: 10, color: P.ann }
    }],
    xaxis: {
      showgrid: false, zeroline: false,
      tickfont: { size: 11, color: P.tick },
      showspikes: true, spikemode: 'across', spikesnap: 'data',
      spikethickness: 1, spikedash: 'dot', spikecolor: P.spike,
      fixedrange: true, automargin: true
    },
    yaxis: {
      showgrid: true, gridcolor: P.grid, gridwidth: 1,
      zeroline: true, zerolinecolor: P.zero,
      rangemode: 'tozero',
      ticksuffix: ' %',
      dtick: 2,
      tickfont: { size: 11, color: P.tick },
      fixedrange: true, automargin: true,
      range: yCap ? [0, yCap] : undefined
    }
  };

  // Auf schmalen Displays jedes 2. bzw. 3. Jahr beschriften
  var tickStep = 0, quelleKurz = null;

  // Quellenzeile: auf schmalen Displays kuerzer, damit sie nicht beschnitten wird
  function quelleText() {
    var w = wrap.clientWidth || 900;
    var kurz = w < 620;
    quelleKurz = kurz;
    return kurz
      ? 'Berliner Schulverzeichnis · ' + D.meta.stand
      : 'Quelle: Berliner Schulverzeichnis · Datenstand ' + D.meta.stand +
        ' · Werte in % des Unterrichtsbedarfs · n = Schulen mit Wert';
  }

  function tickConfig() {
    var w = wrap.clientWidth || 900;
    var step = w > 640 ? 1 : (w > 420 ? 2 : 3);
    tickStep = step;
    var vals = [], txt = [];
    for (var i = 0; i < N; i += step) { vals.push(YEARS[i]); txt.push(kurz(YEARS[i])); }
    if (vals[vals.length - 1] !== YEARS[N - 1]) {
      vals.push(YEARS[N - 1]); txt.push(kurz(YEARS[N - 1]));
    }
    return { tickmode: 'array', tickvals: vals, ticktext: txt };
  }

  var config = {
    displayModeBar: false,
    responsive: true,
    doubleClick: false,
    scrollZoom: false,
    displaylogo: false
  };

  // ---------- Highlight / Sichtbarkeit ----------

  var restyleTimer = null;

  // Reihenfolge der Auswahl = Reihenfolge der Farben. Die Menge behaelt die
  // Einfuegereihenfolge, deshalb genuegt die Position darin: faellt eine Schule
  // weg, ruecken die folgenden Farben nach.
  function hlRank(id) {
    var r = -1, i = 0;
    S.highlighted.forEach(function (x) {
      if (r >= 0) return;
      if (x === id) r = i;
      i++;
    });
    return r;
  }

  // null = nicht hervorgehoben; ab PICK_MAX+1 gibt es keine eigenen Farben mehr
  function hlColor(id, P) {
    var r = hlRank(id);
    if (r < 0) return null;
    return S.highlighted.size <= PICK_MAX ? P.pick[r] : P.schoolHi;
  }

  function applyStyles(P) {
    P = P || pal();
    var hover = S.legendHover || S.hoverSchool;
    var vis = [], color = [], width = [], op = [];
    SCHULEN.forEach(function (s) {
      var on = !S.hidden.has(s.id);
      var sel = hlColor(s.id, P);
      var hi = sel !== null || hover === s.id;
      vis.push(on ? true : false);
      color.push(sel !== null ? sel : (hi ? P.schoolHi : P.school));
      width.push(hi ? 2.4 : 1);
      op.push(!on ? 0 : (hi ? 1 : (hover ? 0.12 : 0.45)));
    });
    Plotly.restyle(gd, {
      visible: vis,
      'line.color': color,
      'line.width': width,
      opacity: op
    }, I_SCHOOLS);
    syncLegend(P);
  }

  function applyRefVisibility() {
    Object.keys(I_REFS).forEach(function (k) {
      Plotly.restyle(gd, { visible: S.show[k] }, [I_REFS[k]]);
    });
  }

  // Layout-Anteile, die vom Farbschema abhaengen
  function themeRelayout(P) {
    return {
      paper_bgcolor: P.paper,
      plot_bgcolor: P.paper,
      'font.color': P.ink,
      'hoverlabel.bgcolor': P.tipBg,
      'hoverlabel.bordercolor': P.tipBorder,
      'hoverlabel.font.color': P.tipFg,
      'xaxis.tickfont.color': P.tick,
      'xaxis.spikecolor': P.spike,
      'yaxis.gridcolor': P.grid,
      'yaxis.zerolinecolor': P.zero,
      'yaxis.tickfont.color': P.tick,
      'annotations[0].font.color': P.ann
    };
  }

  // Umschalten, wenn das System zwischen Hell und Dunkel wechselt
  function applyTheme(P) {
    P = P || pal();
    Plotly.relayout(gd, themeRelayout(P));
    Plotly.restyle(gd, { 'line.color': [P.median, P.schulart, P.berlin] },
      [I_MEDIAN, I_SCHULART, I_BERLIN]);
    applyStyles(P);
  }

  function scheduleApply() {
    if (restyleTimer) return;
    restyleTimer = requestAnimationFrame(function () {
      restyleTimer = null;
      applyStyles();
    });
  }

  // ---------- Legende ----------

  var REFS = [
    { key: 'median', cls: 'median', name: 'Median der ' + ART, note: 'berechnet, robust gegen Ausreißer', arr: function () { return D.agg.median; } },
    { key: 'schulart', cls: 'schulart', name: 'Referenz Schulart', note: 'amtlicher Mittelwert', arr: function () { return D.refs.schulart; } },
    { key: 'berlin', cls: 'berlin', name: 'Referenz Berlin', note: 'amtlicher Mittelwert', arr: function () { return D.refs.berlin; } }
  ];

  function refRow(r) {
    return '<div class="row ref" data-key="' + r.key + '">' +
      '<span class="sw ' + r.cls + '"></span>' +
      '<span class="txt"><span class="nm">' + esc(r.name) + '</span>' +
      '<span class="bs">' + esc(r.note) + '</span></span>' +
      '<span class="vv">' + fmt(latest(r.arr())) + '</span></div>';
  }

  function buildLegend() {
    var q = (searchEl.value || '').toLowerCase().trim();
    var mode = sortEl.value;
    var parts = [];

    parts.push('<div class="lg-group">Referenzlinien</div>');
    REFS.forEach(function (r) { parts.push(refRow(r)); });

    // Reihenfolge kommt aus build.py (nach Anzeigename sortiert) – dieselbe
    // Reihenfolge wie die Traces im Diagramm; nur "Wert" sortiert hier um.
    var schulen = SCHULEN.slice();
    if (mode === 'wert') {
      schulen.sort(function (a, b) {
        var va = latest(a.v), vb = latest(b.v);
        if (va == null) return 1;
        if (vb == null) return -1;
        return vb - va;
      });
    }
    if (q) {
      schulen = schulen.filter(function (s) {
        return (s.name + ' ' + (s.bsn || '') + ' ' + (s.bezirk || '')).toLowerCase().indexOf(q) >= 0;
      });
    }

    parts.push('<div class="lg-group lg-sch">' +
      '<span class="cb all" role="checkbox" tabindex="0" aria-checked="true" ' +
      'aria-label="Alle Schulen ein- oder ausblenden" title="Alle ein-/ausblenden"></span>' +
      'Schulen (' + schulen.length + ')</div>');
    schulen.forEach(function (s) {
      var off = S.hidden.has(s.id);
      var hl = S.highlighted.has(s.id);
      parts.push(
        '<div class="row sch' + (off ? ' off' : '') + (hl ? ' hl' : '') + '" data-id="' + s.id + '">' +
        '<span class="cb" role="checkbox" tabindex="0" aria-checked="' + (off ? 'false' : 'true') +
        '" aria-label="Sichtbarkeit"></span>' +
        // Chip-Spalte ist immer da (kein Layoutsprung), sichtbar nur bei Auswahl
        '<span class="sw hl-sw" aria-hidden="true"></span>' +
        '<span class="txt"><span class="nm">' + esc(s.label || s.name) + '</span>' +
        '<span class="bs">' + esc(s.sub || '') + '</span></span>' +
        '<span class="vv">' + fmt(latest(s.v)) + '</span></div>'
      );
    });

    listEl.innerHTML = parts.join('');
    syncLegend();
  }

  function syncLegend(P) {
    P = P || pal();
    var hover = S.legendHover;
    var rows = listEl.querySelectorAll('.row.sch');
    var sichtbar = 0;
    Array.prototype.forEach.call(rows, function (el) {
      var id = el.dataset.id;
      var off = S.hidden.has(id);
      if (!off) sichtbar++;
      var c = hlColor(id, P);
      el.classList.toggle('hl', c !== null || hover === id);
      el.classList.toggle('off', off);
      // Chip und Zeilenfarbe folgen der Auswahl; Vorschau (Hover) bleibt blau.
      if (c) el.style.setProperty('--hl', c);
      else el.style.removeProperty('--hl');
      var sw = el.querySelector('.sw.hl-sw');
      if (sw) sw.style.background = c || '';
      var cb = el.querySelector('.cb');
      if (cb) cb.setAttribute('aria-checked', off ? 'false' : 'true');
    });
    var alle = listEl.querySelector('.cb.all');
    if (alle) {
      alle.setAttribute('aria-checked',
        sichtbar === 0 ? 'false' : (sichtbar === rows.length ? 'true' : 'mixed'));
    }
    Array.prototype.forEach.call(listEl.querySelectorAll('.row.ref'), function (el) {
      el.classList.toggle('off', !S.show[el.dataset.key]);
    });
  }

  listEl.addEventListener('pointerover', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    var row = e.target.closest('.row.sch');
    if (!row) return;
    S.legendHover = row.dataset.id;
    scheduleApply();
  });

  listEl.addEventListener('pointerout', function (e) {
    var row = e.target.closest('.row.sch');
    if (!row) return;
    S.legendHover = null;
    scheduleApply();
  });

  // Eine Legendenzeile reagiert je nach Typ unterschiedlich.
  function activateRow(row, shiftKey) {
    if (row.classList.contains('ref')) {
      var k = row.dataset.key;
      S.show[k] = !S.show[k];
      applyRefVisibility();
      syncLegend();
      return;
    }
    if (shiftKey) { toggleHidden(row.dataset.id); return; }
    toggleHighlight(row.dataset.id);
  }

  function toggleCb(cb) {
    if (cb.classList.contains('all')) { toggleAll(); return; }
    var row = cb.closest('.row');
    if (row) toggleHidden(row.dataset.id);
  }

  // Auf Touch-Geräten ist 'click' nicht verlässlich: Safari bricht die Geste
  // bei der kleinsten Fingerbewegung als Scroll ab (pointercancel, kein click).
  // Deshalb wird der Tap selbst ausgewertet – und zwar VOR dem click, der
  // dann unterdrückt wird, damit nicht doppelt umgeschaltet wird.
  var touchStart = null, suppressClick = false;

  listEl.addEventListener('pointerdown', function (e) {
    touchStart = {
      row: e.target.closest('.row'),
      cb: e.target.closest('.cb'),
      x: e.clientX, y: e.clientY, t: Date.now(), type: e.pointerType
    };
  });

  listEl.addEventListener('pointerup', function (e) {
    var start = touchStart;
    touchStart = null;
    if (!start || start.type === 'mouse') return;
    if (Math.abs(e.clientX - start.x) > 10) return;    // gewischt, nicht getippt
    if (Math.abs(e.clientY - start.y) > 10) return;    // gescrollt
    if (Date.now() - start.t > 800) return;            // zu langsam für einen Tap

    var cb = e.target.closest('.cb');
    if (start.cb && cb === start.cb) {                 // Häkchen
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 500);
      toggleCb(cb);
      return;
    }
    if (!start.row || e.target.closest('.row') !== start.row) return;

    suppressClick = true;
    setTimeout(function () { suppressClick = false; }, 500);
    activateRow(start.row, false);
  });

  listEl.addEventListener('pointercancel', function () { touchStart = null; });

  listEl.addEventListener('click', function (e) {
    var cb = e.target.closest('.cb');
    if (cb) { e.preventDefault(); toggleCb(cb); return; }

    var row = e.target.closest('.row');
    if (!row) return;

    // Auf Touch bereits per pointerup erledigt
    if (suppressClick) { e.preventDefault(); return; }

    activateRow(row, e.shiftKey);
  });

  // Tastaturbedienung der Häkchen
  listEl.addEventListener('keydown', function (e) {
    var cb = e.target.closest('.cb');
    if (!cb) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggleCb(cb); }
  });

  function toggleHighlight(id) {
    if (S.highlighted.has(id)) {
      S.highlighted.delete(id);
    } else {
      S.highlighted.add(id);
      S.hidden.delete(id);          // hervorgehoben und ausgeblendet schliessen sich aus
    }
    applyStyles();
    updateHash();
  }

  function toggleHidden(id) {
    if (S.hidden.has(id)) {
      S.hidden.delete(id);
    } else {
      S.hidden.add(id);
      S.highlighted.delete(id);
    }
    applyStyles();
    updateHash();
  }

  // true = einblenden, false = ausblenden
  function setAllHidden(hide) {
    SCHULEN.forEach(function (s) {
      if (hide) { S.hidden.add(s.id); S.highlighted.delete(s.id); }
      else { S.hidden.delete(s.id); }
    });
    applyStyles();
    updateHash();
  }

  // Sammelschalter: sind welche sichtbar -> alle aus, sonst alle an
  function toggleAll() {
    var einigeSichtbar = SCHULEN.some(function (s) { return !S.hidden.has(s.id); });
    setAllHidden(einigeSichtbar);
  }

  function updateHash() {
    try {
      var bsns = SCHULEN.filter(function (s) { return S.highlighted.has(s.id); })
        .map(function (s) { return s.bsn; })
        .filter(Boolean);
      if (bsns.length) history.replaceState(null, '', '#s=' + bsns.join(','));
      else history.replaceState(null, '', location.pathname + location.search);
    } catch (err) { /* file:// */ }
  }

  searchEl.addEventListener('input', buildLegend);
  sortEl.addEventListener('change', buildLegend);
  resetBtn.addEventListener('click', function () {
    S.hidden.clear();
    S.highlighted.clear();
    S.legendHover = null;
    searchEl.value = '';
    Object.keys(S.show).forEach(function (k) { S.show[k] = true; });
    applyRefVisibility();
    buildLegend();
    applyStyles();
    try { history.replaceState(null, '', location.pathname + location.search); } catch (err) {}
  });

  // ---------- Export ----------

  function fileBase() {
    return 'unterrichtsausfall-' + D.meta.seite + '-' + D.meta.stand.replace('/', '-');
  }

  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  var Poll = {
    // Plotly rendert das Bild selbst (inkl. aller Styles) und liefert eine data-URL.
    exportImage: function (format, w, h, cb) {
      return Plotly.toImage(gd, { format: format, width: w, height: h, scale: format === 'png' ? 2 : 1 })
        .then(function (url) {
          if (format === 'png') {
            var bin = atob(url.split(',')[1]);
            var buf = new Uint8Array(bin.length);
            for (var i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
            cb(new Blob([buf], { type: 'image/png' }));
          } else {
            cb(new Blob([decodeURIComponent(url.split(',')[1])],
              { type: 'image/svg+xml;charset=utf-8' }));
          }
        })
        .catch(function () { exportFallback(format); });
    }
  };

  // Titel + Untertitel nur für den Bild-Export einblenden, danach wieder entfernen
  var EXPORT_TITLE = D.meta.titel;
  var EXPORT_SUB = D.meta.metrik + ' · ' + YEARS[0] + ' bis ' + YEARS[N - 1] +
    ' · ' + NC + ' Schulen · Quelle: Berliner Schulverzeichnis';
  function exportNote() {
    var n = S.highlighted.size;
    return 'Datenstand ' + D.meta.stand +
      ' · Werte in % des Unterrichtsbedarfs · n = Schulen mit Wert' +
      (n > PICK_MAX ? ' · ' + n + ' Schulen hervorgehoben (alle in einer Farbe)' : '') +
      (S.skala === 'robust' ? ' · Skala 0–' + yCap + ' %' : '');
  }

  var EXPORT_TOP = 62, EXPORT_BOTTOM = 76;

  // Die waagerechte Bild-Legende bricht je nach Namenslaenge unterschiedlich
  // um. Statt das zu raten, wird sie nach dem Rendern gemessen und der
  // Fussraum danach bemessen – sonst ueberdeckt sie die Datenstand-Zeile.
  function legendeNachziehen() {
    var lg = gd.querySelector('g.legend');
    var lh = lg ? lg.getBoundingClientRect().height : 18;
    var h = wrap.getBoundingClientRect().height || 340;
    var rand = EXPORT_BOTTOM + Math.max(0, lh - 18);
    var plotH = Math.max(80, h - EXPORT_TOP - rand);
    return Plotly.relayout(gd, {
      'margin.b': rand,
      'legend.y': -10 / plotH,
      'annotations[0].y': -(10 + lh + 12) / plotH
    });
  }

  function noteAnno(text, y, color) {
    return {
      xref: 'paper', yref: 'paper', x: 1, y: y,
      xanchor: 'right', yanchor: 'top', showarrow: false,
      text: text, font: { size: 10, color: color }
    };
  }

  // Kopfblock + Fußzeile fürs Bild; die Annotationen des Live-Diagramms
  // (Quellenzeile) werden dafür ersetzt und danach wiederhergestellt.
  function mitTitel(fn) {
    var L = THEME.light;
    var upd = themeRelayout(L);
    // Das komplette annotations-Array wird unten gesetzt; ein zusätzlicher
    // Zugriff auf annotations[0].font.color im selben Aufruf lehnt Plotly ab.
    delete upd['annotations[0].font.color'];
    Plotly.restyle(gd, { 'line.color': [L.median, L.schulart, L.berlin] },
      [I_MEDIAN, I_SCHULART, I_BERLIN]);
    applyStyles(L);
    // Die Bild-Farben sollen nicht in die sichtbare Legende lecken
    syncLegend(pal());

    // Bild-Legende: die hervorgehobenen Schulen in ihrer Farbe. Ab PICK_MAX+1
    // sind alle blau – dann bleibt es bei der generischen Referenz-Legende.
    var auswahl = [];
    S.highlighted.forEach(function (id) { auswahl.push(id); });
    var mitSchulen = auswahl.length > 0 && auswahl.length <= PICK_MAX;

    // Pixel-Abstände in Papier-Einheiten umrechnen (1 = Oberkante Plotfläche)
    var h = wrap.getBoundingClientRect().height || 340;
    var plotH = Math.max(80, h - EXPORT_TOP - EXPORT_BOTTOM);

    var kopf = [
      noteAnno(exportNote(), -46 / plotH, L.ann),
      noteAnno('', -0.105, L.ann),
      {
        xref: 'paper', yref: 'paper', x: 0, y: 1 + (EXPORT_TOP - 8) / plotH,
        xanchor: 'left', yanchor: 'top', showarrow: false,
        text: '<b>' + EXPORT_TITLE + '</b>',
        font: { size: 15, color: L.ink }
      },
      {
        xref: 'paper', yref: 'paper', x: 0, y: 1 + (EXPORT_TOP - 34) / plotH,
        xanchor: 'left', yanchor: 'top', showarrow: false,
        text: EXPORT_SUB,
        font: { size: 11, color: L.ann }
      }
    ];

    // Jede hervorgehobene Schule bekommt einen Legendeneintrag in ihrer Farbe
    // (der Trace-Name ist der Schulanzeigename); sonst nur die Referenzen.
    Plotly.restyle(gd, {
      showlegend: SCHULEN.map(function (s) {
        return mitSchulen && auswahl.indexOf(s.id) >= 0;
      })
    }, I_SCHOOLS);

    Plotly.relayout(gd, Object.assign(upd, {
      'margin.t': EXPORT_TOP,
      'annotations': kopf,
      'showlegend': true,
      'legend.x': 0, 'legend.xanchor': 'left',
      'legend.y': -10 / plotH, 'legend.yanchor': 'top',
      'legend.orientation': 'h',
      'legend.font': { size: 11, color: '#57606a' },
      'legend.bgcolor': 'rgba(255,255,255,0)'
    }))
      .then(legendeNachziehen)
      .then(fn)
      .then(zuruecksetzen)
      .catch(function (err) {
        // Layout zurücksetzen und den Fehler sichtbar machen, statt still nichts zu tun
        zuruecksetzen();
        window.alert('Bild-Export fehlgeschlagen: ' + (err && err.message ? err.message : err));
      });
  }

  // Live-Layout wiederherstellen (auch margin.b, das der Export vergroessert)
  function zuruecksetzen() {
    Plotly.restyle(gd, {
      showlegend: SCHULEN.map(function () { return false; })
    }, I_SCHOOLS);
    Plotly.relayout(gd, {
      'margin.t': 8,
      'margin.b': 64,
      'annotations': [noteAnno(quelleText(), -0.105, pal().ann)],
      'showlegend': false
    });
    applyTheme();
  }

  function exportPng() {
    var r = wrap.getBoundingClientRect();
    mitTitel(function () {
      return Poll.exportImage('png', Math.round(r.width), Math.round(r.height), function (blob) {
        download(blob, fileBase() + '.png');
      });
    });
  }

  function exportFallback() {
    window.alert('Der Bild-Export hat in diesem Browser nicht geklappt. ' +
      'Bitte einen Screenshot verwenden.');
  }

  function exportSvg() {
    var r = wrap.getBoundingClientRect();
    mitTitel(function () {
      return Poll.exportImage('svg', Math.round(r.width), Math.round(r.height), function (blob) {
        download(blob, fileBase() + '.svg');
      });
    });
  }

  function exportCsv() {
    var sichtbar = SCHULEN.filter(function (s) { return !S.hidden.has(s.id); });
    var head = ['schulname', 'bsn', 'bezirk'].concat(YEARS);
    var lines = [head.join(';')];
    var de = function (v) { return v == null ? '' : v.toFixed(1).replace('.', ','); };
    sichtbar.forEach(function (s) {
      lines.push([q(s.name), q(s.bsn || ''), q(s.bezirk || '')]
        .concat(s.v.map(de)).join(';'));
    });
    lines.push(['MEDIAN ' + ART, '', ''].concat(D.agg.median.map(de)).join(';'));
    lines.push(['MITTELWERT ' + ART, '', ''].concat(D.agg.mean.map(de)).join(';'));
    lines.push(['n (Schulen mit Wert)', '', ''].concat(D.agg.n.map(String)).join(';'));
    lines.push(['REFERENZ Schulart (amtlich)', '', ''].concat(D.refs.schulart.map(de)).join(';'));
    lines.push(['REFERENZ Berlin (amtlich)', '', ''].concat(D.refs.berlin.map(de)).join(';'));
    download(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }),
      fileBase() + '.csv');
  }

  function q(s) {
    s = String(s);
    return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-dl]');
    if (!b) return;
    var k = b.dataset.dl;
    if (k === 'png') exportPng();
    else if (k === 'svg') exportSvg();
    else if (k === 'csv') exportCsv();
  });

  // ---------- Chart-Events ----------

  // Plotly-Hover: welcher Trace liegt unter dem Zeiger? (fuer Legenden-Sync optional)
  gd.addEventListener('plotly_hover', function (ev) {
    var p = ev && ev.points && ev.points[0];
    if (!p) return;
    if (typeof p.curveNumber === 'number' && p.curveNumber < NC) {
      S.hoverSchool = SCHULEN[p.curveNumber].id;
      syncLegend();
    } else if (S.hoverSchool) {
      S.hoverSchool = null;
      syncLegend();
    }
  });
  gd.addEventListener('plotly_unhover', function () {
    if (S.hoverSchool) { S.hoverSchool = null; syncLegend(); }
  });

  // ---------- Boot ----------

  // ---------- y-Skala ----------

  function skalaLabel() {
    if (!skalaBtn) return;
    var robust = S.skala === 'robust';
    skalaBtn.textContent = robust ? 'Skala 0–' + yCap + ' %' : 'Skala auto';
    skalaBtn.title = robust
      ? YM.ueber + ' Werte liegen über ' + yCap + ' % und sind in dieser Skala abgeschnitten. ' +
        'Klick zeigt die volle Achse.'
      : 'Volle Achse inklusive Ausreißer. Klick begrenzt auf 0–' + yCap + ' %.';
  }

  function setSkala(modus) {
    S.skala = modus;
    if (!gd || !gd.data) return;
    if (modus === 'robust') {
      Plotly.relayout(gd, { 'yaxis.range': [0, yCap], 'yaxis.autorange': false });
    } else {
      Plotly.relayout(gd, { 'yaxis.autorange': true });
    }
    skalaLabel();
  }

  if (skalaBtn && yCap) {
    skalaBtn.hidden = false;
    skalaBtn.addEventListener('click', function () {
      setSkala(S.skala === 'robust' ? 'auto' : 'robust');
    });
    skalaLabel();
  }

  function resizePlot() {
    if (!gd || !gd.data) return;
    var w = wrap.clientWidth || 900;
    var step = w > 640 ? 1 : (w > 420 ? 2 : 3);
    var upd = {};
    if (step !== tickStep) {
      var tc = tickConfig();
      upd['xaxis.tickvals'] = tc.tickvals;
      upd['xaxis.ticktext'] = tc.ticktext;
    }
    var kurz = w < 620;
    if (kurz !== quelleKurz) upd['annotations[0].text'] = quelleText();
    if (Object.keys(upd).length) Plotly.relayout(gd, upd);
    Plotly.Plots.resize(gd);
  }

  function render() {
    var tc = tickConfig();
    layout.xaxis.tickmode = tc.tickmode;
    layout.xaxis.tickvals = tc.tickvals;
    layout.xaxis.ticktext = tc.ticktext;
    Plotly.newPlot(gd, traces, layout, config).then(function () {
      applyRefVisibility();
      applyStyles();
      var m = /(?:^|[#&])s=([0-9A-Za-z,]+)/.exec(location.hash || '');
      if (m) {
        for (var i = 0; i < SCHULEN.length; i++) {
          if (m[1].split(',').indexOf(SCHULEN[i].bsn) >= 0) S.highlighted.add(SCHULEN[i].id);
        }
        applyStyles();
      }
      if (window.ResizeObserver) {
        new ResizeObserver(function () { resizePlot(); }).observe(wrap);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { buildLegend(); render(); });
  } else {
    buildLegend();
    render();
  }

  window.addEventListener('resize', resizePlot);
  window.addEventListener('orientationchange', function () { setTimeout(resizePlot, 150); });

  if (mqDark) {
    var onScheme = function () { if (gd && gd.data) applyTheme(); };
    if (mqDark.addEventListener) mqDark.addEventListener('change', onScheme);
    else if (mqDark.addListener) mqDark.addListener(onScheme);
  }
})();
