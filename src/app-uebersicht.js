(function () {
  'use strict';

  var D = window.__DATA__;
  var YEARS = D.years;
  var N = YEARS.length;
  var ARTEN = D.arten;
  var NA = ARTEN.length;
  var BERLIN = D.refs.berlin;

  // Farben fuer hervorgehobene Schularten (src/palette.js): bis zu PICK_MAX
  // Auswahlen in eigenen Farben, danach alles in der Akzentfarbe. 15 Schularten
  // gleichzeitig in 15 Farben waeren nicht lesbar – deshalb bleiben nicht
  // hervorgehobene Paare gedaempft grau.
  var PICK = window.__PICK__ || { max: 5, light: ['#2563eb'], dark: ['#60a5fa'] };
  var PICK_MAX = PICK.max || 5;

  // Farbschema – folgt der System-/Browser-Einstellung (prefers-color-scheme).
  var THEME = {
    light: {
      paper: '#ffffff', ink: '#1f2328', grid: '#eef0f2', zero: '#d8dcdf',
      tick: '#8b949e', ann: '#a2a9b0', spike: 'rgba(37,99,235,.55)',
      mute: '#9aa4ae', berlin: '#4b5563',
      tipBg: 'rgba(23,25,29,.96)', tipBorder: 'rgba(255,255,255,.14)',
      tipFg: '#f6f8fa',
      schoolHi: '#2563eb', pick: PICK.light
    },
    dark: {
      paper: '#171a1e', ink: '#e6e9ec', grid: 'rgba(255,255,255,.08)',
      zero: 'rgba(255,255,255,.18)', tick: '#8b96a1', ann: '#7d8792',
      spike: 'rgba(96,165,250,.6)',
      mute: '#79838e', berlin: '#aeb8c2',
      tipBg: 'rgba(46,51,57,.98)', tipBorder: 'rgba(255,255,255,.16)',
      tipFg: '#eef1f4',
      schoolHi: '#60a5fa', pick: PICK.dark
    }
  };

  var mqDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function pal() { return (mqDark && mqDark.matches) ? THEME.dark : THEME.light; }

  var FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

  var gd = document.getElementById('chart');
  var wrap = document.getElementById('chart-wrap');
  var listEl = document.getElementById('legend-list');
  var sortEl = document.getElementById('sort');
  var resetBtn = document.getElementById('reset');
  var skalaBtn = document.getElementById('skala');

  var YM = D.meta.y || {};
  var yCap = (YM.max && YM.ueber > 0) ? YM.max : null;

  // sel: dauerhaft hervorgehobene Schularten (Indizes, in Auswahlreihenfolge =
  // Farbfolge) | hover: Vorschau aus der Legende. Ein Restyle direkt im
  // Chart-Hover ist hier nicht moeglich: der Neuaufbau der Linien loest
  // plotly_unhover aus und die Hervorhebung waere sofort wieder weg. Das
  // Faerben uebernimmt daher die Legende.
  var S = {
    hidden: new Set(),
    sel: [],
    hover: null,
    showBerlin: true,
    skala: yCap ? 'robust' : 'auto',
    sort: 'wert'
  };

  // ---------- Formatierung ----------

  function fmt(v) { return v == null ? '–' : v.toFixed(1).replace('.', ',') + ' %'; }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function kurz(j) { return String(j).slice(2); }
  function latest(v) {
    for (var i = v.length - 1; i >= 0; i--) if (v[i] != null) return v[i];
    return null;
  }

  // ---------- Traces: je Schulart Referenz (durchgezogen) + Median (gestrichelt) ----------

  function I_REF(i) { return 2 * i; }
  function I_MED(i) { return 2 * i + 1; }
  var I_BERLIN = 2 * NA;

  var HOVER_PAAR =
    '<b>%{customdata[0]}</b><br>Schuljahr %{x}<br>' +
    'Referenz Schulart <b>%{customdata[1]}</b><br>' +
    'Median der Schulen <b>%{customdata[2]}</b>' +
    '<span style="font-size:11px;color:#a8b3bd"><br>n = %{customdata[3]} Schulen mit Wert</span>' +
    '<extra></extra>';

  var HOVER_BERLIN =
    '<b>Referenz Berlin (amtlich)</b><br>Schuljahr %{x}<br>' +
    '<b style="font-size:14px">%{customdata[0]}</b>' +
    '<span style="font-size:11px;color:#a8b3bd"><br>Mittelwert der allgemeinbildenden ' +
    'Schulen Berlins</span><extra></extra>';

  function artCustom(a) {
    return YEARS.map(function (jahr, i) {
      return [a.kurz, fmt(a.referenz[i]), fmt(a.median[i]), String(a.n[i])];
    });
  }

  var traces = [];
  ARTEN.forEach(function (a, i) {
    var c = artCustom(a);
    traces.push({
      type: 'scatter', mode: 'lines', name: 'Referenz ' + a.kurz,
      x: YEARS, y: a.referenz, connectgaps: false,
      line: { color: pal().mute, width: 1.3, dash: 'solid', shape: 'spline', smoothing: 0.4 },
      opacity: 0.55, hovertemplate: HOVER_PAAR, customdata: c,
      hoverlabel: { namelength: -1 }, showlegend: false
    });
    traces.push({
      type: 'scatter', mode: 'lines', name: 'Median ' + a.kurz,
      x: YEARS, y: a.median, connectgaps: false,
      line: { color: pal().mute, width: 1.1, dash: 'dash', shape: 'spline', smoothing: 0.4 },
      opacity: 0.55, hovertemplate: HOVER_PAAR, customdata: c,
      hoverlabel: { namelength: -1 }, showlegend: false
    });
  });
  traces.push({
    type: 'scatter', mode: 'lines', name: 'Referenz Berlin (amtlich)',
    x: YEARS, y: BERLIN, connectgaps: false,
    line: { color: pal().berlin, width: 2.2, shape: 'spline', smoothing: 0.4 },
    hovertemplate: HOVER_BERLIN,
    customdata: YEARS.map(function (jahr, i) { return [fmt(BERLIN[i])]; }),
    showlegend: false
  });

  var ALL_TRACES = traces.map(function (_, i) { return i; });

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
      bgcolor: P.tipBg, bordercolor: P.tipBorder,
      font: { family: FONT, size: 12.5, color: P.tipFg }, align: 'left'
    },
    annotations: [{
      xref: 'paper', yref: 'paper', x: 1, y: -0.105,
      xanchor: 'right', yanchor: 'top', showarrow: false,
      text: quelleText(), font: { size: 10, color: P.ann }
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
      rangemode: 'tozero', ticksuffix: ' %', dtick: 2,
      tickfont: { size: 11, color: P.tick },
      fixedrange: true, automargin: true,
      range: yCap ? [0, yCap] : undefined
    }
  };

  var tickStep = 0, quelleKurz = null;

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
    displayModeBar: false, responsive: true, doubleClick: false,
    scrollZoom: false, displaylogo: false
  };

  // ---------- Styling ----------

  // Reihenfolge der Auswahl = Reihenfolge der Farben; faellt eine Schulart weg,
  // ruecken die folgenden Farben nach. null = nicht hervorgehoben.
  function selColor(i, P) {
    var r = S.sel.indexOf(i);
    if (r < 0) return null;
    return S.sel.length <= PICK_MAX ? P.pick[r] : P.schoolHi;
  }

  function applyStyles(P) {
    P = P || pal();
    var anySel = S.sel.length > 0;
    // Ohne Hervorhebung treten die Mediane (gestrichelt, bewegt) deutlicher
    // hervor als die amtlichen Werte (durchgezogen, fast waagerecht) – sonst
    // sehen 15 flache Linien wie Gitterlinien aus.
    var opMute = [0.22, 0.5];
    var vis = [], color = [], width = [], op = [];
    ARTEN.forEach(function (a, i) {
      var on = !S.hidden.has(a.art);
      var c = selColor(i, P);
      var hi = c !== null;
      var prev = !hi && S.hover === i;      // Vorschau: noch nicht ausgewaehlt
      var vorn = hi || prev;
      var linie = hi ? c : (prev ? P.schoolHi : P.mute);
      vis.push(on, on);
      color.push(linie, linie);
      width.push(vorn ? 2.6 : 1.3, vorn ? 2.2 : 1.1);
      op.push(on ? (vorn ? 1 : (anySel ? 0.1 : opMute[0])) : 0,
              on ? (vorn ? 1 : (anySel ? 0.1 : opMute[1])) : 0);
    });
    Plotly.restyle(gd, {
      visible: vis, 'line.color': color, 'line.width': width, opacity: op
    }, ALL_TRACES.slice(0, 2 * NA));
    Plotly.restyle(gd, {
      visible: S.showBerlin, 'line.color': [P.berlin]
    }, [I_BERLIN]);
    syncLegend(P);
  }

  function themeRelayout(P) {
    return {
      paper_bgcolor: P.paper, plot_bgcolor: P.paper,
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

  function applyTheme(P) {
    P = P || pal();
    Plotly.relayout(gd, themeRelayout(P));
    applyStyles(P);
  }

  // ---------- Legende (Rangliste der Schularten) ----------

  function sortiert() {
    var a = ARTEN.map(function (x, i) { return { a: x, i: i }; });
    if (S.sort === 'name') {
      a.sort(function (x, y) { return x.a.kurz.localeCompare(y.a.kurz, 'de'); });
    }
    return a;
  }

  function buildLegend() {
    var teile = [];

    teile.push('<div class="row ref paar" data-key="berlin">' +
      '<span class="cb" role="checkbox" tabindex="0" aria-checked="' + (S.showBerlin ? 'true' : 'false') +
      '" aria-label="Berlin-Linie ein- oder ausblenden"></span>' +
      '<span class="sw berlin-neutral"></span>' +
      '<span class="txt"><span class="nm">Referenz Berlin</span>' +
      '<span class="bs">amtlicher Mittelwert, gilt für alle Schularten</span></span>' +
      '<span class="vv"><b>' + fmt(latest(BERLIN)) + '</b></span></div>');

    teile.push('<div class="lg-group lg-sch">' +
      '<span class="cb all" role="checkbox" tabindex="0" aria-checked="true" ' +
      'aria-label="Alle Schularten ein- oder ausblenden" title="Alle ein-/ausblenden"></span>' +
      'Schularten (' + ARTEN.length + ')</div>');

    sortiert().forEach(function (o) {
      var a = o.a;
      var off = S.hidden.has(a.art);
      teile.push(
        '<div class="row sch paar' + (off ? ' off' : '') +
        '" data-i="' + o.i + '" data-art="' + esc(a.art) + '" title="' + esc(a.art) + '">' +
        '<span class="cb" role="checkbox" tabindex="0" aria-checked="' + (off ? 'false' : 'true') +
        '" aria-label="Sichtbarkeit"></span>' +
        // Farbe setzt syncLegend: eigener Ton bei Auswahl, sonst gedaempft
        '<span class="sw2"><i></i><i class="d"></i></span>' +
        '<span class="txt"><span class="nm">' + esc(a.kurz) + '</span>' +
        '<span class="bs">' + esc(a.gruppe === 'beruflich' ? 'beruflich' : 'allgemeinbildend') +
        ' · ' + a.schulzahl + ' Schulen</span></span>' +
        '<span class="vv"><b>' + fmt(a.median_aktuell) + '</b>' +
        '<span class="amt">amtl. ' + fmt(a.referenz_aktuell) + '</span></span></div>'
      );
    });

    listEl.innerHTML = teile.join('');
    syncLegend();
  }

  function syncLegend(P) {
    P = P || pal();
    var rows = listEl.querySelectorAll('.row.sch');
    var sichtbar = 0;
    Array.prototype.forEach.call(rows, function (el) {
      var i = Number(el.dataset.i);
      var off = S.hidden.has(el.dataset.art);
      if (!off) sichtbar++;
      var c = selColor(i, P);
      el.classList.toggle('hl', c !== null || S.hover === i);
      el.classList.toggle('off', off);
      // Chip und Zeilenfarbe folgen der Auswahl; Vorschau (Hover) bleibt blau.
      if (c) el.style.setProperty('--hl', c);
      else el.style.removeProperty('--hl');
      var sw = el.querySelector('.sw2');
      if (sw) sw.style.color = c || P.mute;
      var cb = el.querySelector('.cb');
      if (cb) cb.setAttribute('aria-checked', off ? 'false' : 'true');
    });
    var alle = listEl.querySelector('.cb.all');
    if (alle) {
      alle.setAttribute('aria-checked',
        sichtbar === 0 ? 'false' : (sichtbar === rows.length ? 'true' : 'mixed'));
    }
    var br = listEl.querySelector('.row.ref');
    if (br) {
      br.classList.toggle('off', !S.showBerlin);
      var bcb = br.querySelector('.cb');
      if (bcb) bcb.setAttribute('aria-checked', S.showBerlin ? 'true' : 'false');
    }
  }

  // ---------- Interaktion ----------

  function toggleSel(i) {
    var r = S.sel.indexOf(i);
    if (r >= 0) {
      S.sel.splice(r, 1);
    } else {
      S.sel.push(i);
      if (S.hidden.has(ARTEN[i].art)) S.hidden.delete(ARTEN[i].art);
    }
    applyStyles();
    updateHash();
  }

  function toggleHidden(i) {
    var art = ARTEN[i].art;
    if (S.hidden.has(art)) {
      S.hidden.delete(art);
    } else {
      S.hidden.add(art);
      var r = S.sel.indexOf(i);
      if (r >= 0) S.sel.splice(r, 1);
    }
    applyStyles();
    updateHash();
  }

  function toggleAll() {
    var einigeSichtbar = ARTEN.some(function (a) { return !S.hidden.has(a.art); });
    ARTEN.forEach(function (a) {
      if (einigeSichtbar) S.hidden.add(a.art);
      else S.hidden.delete(a.art);
    });
    if (einigeSichtbar) S.sel = [];
    applyStyles();
    updateHash();
  }

  function toggleCb(cb) {
    if (cb.classList.contains('all')) { toggleAll(); return; }
    var row = cb.closest('.row');
    if (!row) return;
    if (row.classList.contains('ref')) {
      S.showBerlin = !S.showBerlin;
      applyStyles();
      return;
    }
    toggleHidden(Number(row.dataset.i));
  }

  function activateRow(row) {
    if (row.classList.contains('ref')) {
      S.showBerlin = !S.showBerlin;
      applyStyles();
      return;
    }
    toggleSel(Number(row.dataset.i));
  }

  listEl.addEventListener('pointerover', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    var row = e.target.closest('.row.sch');
    if (!row) return;
    S.hover = Number(row.dataset.i);
    applyStyles();
  });

  listEl.addEventListener('pointerout', function (e) {
    var row = e.target.closest('.row.sch');
    if (!row) return;
    S.hover = null;
    applyStyles();
  });

  // Auf Touch-Geräten ist 'click' unzuverlässig (Safari bricht die Geste bei
  // Fingerbewegung als Scroll ab). Der Tap wird daher über pointerup ausgewertet.
  var touchStart = null, suppressClick = false;

  listEl.addEventListener('pointerdown', function (e) {
    touchStart = {
      row: e.target.closest('.row'), cb: e.target.closest('.cb'),
      x: e.clientX, y: e.clientY, t: Date.now(), type: e.pointerType
    };
  });

  listEl.addEventListener('pointerup', function (e) {
    var start = touchStart;
    touchStart = null;
    if (!start || start.type === 'mouse') return;
    if (Math.abs(e.clientX - start.x) > 10) return;
    if (Math.abs(e.clientY - start.y) > 10) return;
    if (Date.now() - start.t > 800) return;

    var cb = e.target.closest('.cb');
    if (start.cb && cb === start.cb) {
      suppressClick = true;
      setTimeout(function () { suppressClick = false; }, 500);
      toggleCb(cb);
      return;
    }
    if (!start.row || e.target.closest('.row') !== start.row) return;
    suppressClick = true;
    setTimeout(function () { suppressClick = false; }, 500);
    activateRow(start.row);
  });

  listEl.addEventListener('pointercancel', function () { touchStart = null; });

  listEl.addEventListener('click', function (e) {
    var cb = e.target.closest('.cb');
    if (cb) { e.preventDefault(); toggleCb(cb); return; }
    var row = e.target.closest('.row');
    if (!row) return;
    if (suppressClick) { e.preventDefault(); return; }
    activateRow(row);
  });

  listEl.addEventListener('keydown', function (e) {
    var cb = e.target.closest('.cb');
    if (!cb) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggleCb(cb); }
  });

  function updateHash() {
    try {
      if (S.sel.length) {
        var k = S.sel.map(function (i) {
          return encodeURIComponent(ARTEN[i].kurz);
        }).join(',');
        history.replaceState(null, '', '#a=' + k);
      } else {
        history.replaceState(null, '', location.pathname + location.search);
      }
    } catch (err) { /* file:// */ }
  }

  sortEl.addEventListener('change', function () {
    S.sort = sortEl.value;
    buildLegend();
  });

  resetBtn.addEventListener('click', function () {
    S.hidden.clear();
    S.sel = [];
    S.hover = null;
    S.showBerlin = true;
    S.sort = 'wert';
    sortEl.value = 'wert';
    buildLegend();
    applyStyles();
    updateHash();
  });

  // ---------- y-Skala ----------

  function skalaLabel() {
    if (!skalaBtn) return;
    var robust = S.skala === 'robust';
    skalaBtn.textContent = robust ? 'Skala 0–' + yCap + ' %' : 'Skala auto';
    skalaBtn.title = robust
      ? YM.ueber + ' Werte liegen über ' + yCap + ' % und sind in dieser Skala abgeschnitten.'
      : 'Volle Achse inklusive Ausreißer.';
  }

  if (skalaBtn && yCap) {
    skalaBtn.hidden = false;
    skalaBtn.addEventListener('click', function () {
      S.skala = S.skala === 'robust' ? 'auto' : 'robust';
      if (S.skala === 'robust') {
        Plotly.relayout(gd, { 'yaxis.range': [0, yCap], 'yaxis.autorange': false });
      } else {
        Plotly.relayout(gd, { 'yaxis.autorange': true });
      }
      skalaLabel();
    });
    skalaLabel();
  }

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
        .catch(function () { exportFallback(); });
    }
  };

  var EXPORT_TITLE = D.meta.titel;
  var EXPORT_SUB = D.meta.metrik + ' · ' + YEARS[0] + ' bis ' + YEARS[N - 1] +
    ' · ' + NA + ' Schularten · Quelle: Berliner Schulverzeichnis';

  function exportNote() {
    return 'Datenstand ' + D.meta.stand + ' · durchgezogen = amtlich, ' +
      'gestrichelt = Median der Schulen' +
      (S.sel.length > PICK_MAX
        ? ' · ' + S.sel.length + ' Schularten hervorgehoben (alle in einer Farbe)' : '') +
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

  // Legende im Bild: je hervorgehobener Schulart ein Paar in ihrer Farbe. Ab
  // PICK_MAX+1 sind alle Paare blau – dann bleibt es beim Musterpaar, sonst
  // waere die Zuordnung im Bild nicht lesbar.
  function legendPaare() {
    if (S.sel.length === 0 || S.sel.length > PICK_MAX) {
      return [{
        idx: 0,
        ref: 'Referenz Schulart (amtlich)',
        med: 'Median der Schulart (gestrichelt)'
      }];
    }
    return S.sel.map(function (i) {
      return {
        idx: i,
        ref: 'Referenz ' + ARTEN[i].kurz,
        med: 'Median ' + ARTEN[i].kurz
      };
    });
  }

  function mitTitel(fn) {
    var L = THEME.light;
    var upd = themeRelayout(L);
    // Das komplette annotations-Array wird unten gesetzt; ein zusätzlicher
    // Zugriff auf annotations[0].font.color im selben Aufruf lehnt Plotly ab.
    delete upd['annotations[0].font.color'];
    applyStyles(THEME.light);
    // Die Bild-Farben sollen nicht in die sichtbare Legende lecken
    syncLegend(pal());

    var h = wrap.getBoundingClientRect().height || 340;
    var plotH = Math.max(80, h - EXPORT_TOP - EXPORT_BOTTOM);

    var kopf = [
      noteAnno(exportNote(), -46 / plotH, L.ann),
      noteAnno('', -0.105, L.ann),
      {
        xref: 'paper', yref: 'paper', x: 0, y: 1 + (EXPORT_TOP - 8) / plotH,
        xanchor: 'left', yanchor: 'top', showarrow: false,
        text: '<b>' + EXPORT_TITLE + '</b>', font: { size: 15, color: L.ink }
      },
      {
        xref: 'paper', yref: 'paper', x: 0, y: 1 + (EXPORT_TOP - 34) / plotH,
        xanchor: 'left', yanchor: 'top', showarrow: false,
        text: EXPORT_SUB, font: { size: 11, color: L.ann }
      }
    ];

    var paare = legendPaare();
    var show = [], namen = [];
    for (var i = 0; i < 2 * NA; i++) { show.push(false); namen.push(''); }
    paare.forEach(function (p) {
      show[I_REF(p.idx)] = true; namen[I_REF(p.idx)] = p.ref;
      show[I_MED(p.idx)] = true; namen[I_MED(p.idx)] = p.med;
    });

    Plotly.restyle(gd, { showlegend: show, name: namen }, ALL_TRACES.slice(0, 2 * NA));
    Plotly.restyle(gd, { showlegend: [S.showBerlin] }, [I_BERLIN]);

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
      .then(function () { zuruecksetzen(show); })
      .catch(function (err) {
        zuruecksetzen(show);
        window.alert('Bild-Export fehlgeschlagen: ' + (err && err.message ? err.message : err));
      });
  }

  // Live-Layout wiederherstellen (auch margin.b, das der Export vergroessert)
  function zuruecksetzen(show) {
    Plotly.restyle(gd, { showlegend: show.map(function () { return false; }) },
      ALL_TRACES.slice(0, 2 * NA));
    Plotly.relayout(gd, {
      'margin.t': 8,
      'margin.b': 64,
      'annotations': [noteAnno(quelleText(), -0.105, pal().ann)],
      'showlegend': false
    });
    applyTheme();
  }

  function exportFallback() {
    window.alert('Der Bild-Export hat in diesem Browser nicht geklappt. ' +
      'Bitte einen Screenshot verwenden.');
  }

  function exportPng() {
    var r = wrap.getBoundingClientRect();
    mitTitel(function () {
      return Poll.exportImage('png', Math.round(r.width), Math.round(r.height), function (blob) {
        download(blob, fileBase() + '.png');
      });
    });
  }

  function exportSvg() {
    var r = wrap.getBoundingClientRect();
    mitTitel(function () {
      return Poll.exportImage('svg', Math.round(r.width), Math.round(r.height), function (blob) {
        download(blob, fileBase() + '.svg');
      });
    });
  }

  function q(s) {
    s = String(s);
    return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function exportCsv() {
    var de = function (v) { return v == null ? '' : v.toFixed(1).replace('.', ','); };
    var zeilen = [['kennzahl', 'schulart', 'gruppe', 'schulzahl'].concat(YEARS).join(';')];
    ARTEN.forEach(function (a) {
      if (S.hidden.has(a.art)) return;
      var kopf = [q(a.art), a.gruppe, String(a.schulzahl)];
      zeilen.push(['MEDIAN'].concat(kopf).concat(a.median.map(de)).join(';'));
      zeilen.push(['REFERENZ'].concat(kopf).concat(a.referenz.map(de)).join(';'));
      zeilen.push(['n'].concat(kopf).concat(a.n.map(String)).join(';'));
    });
    if (S.showBerlin) {
      zeilen.push(['REFERENZ', 'Berlin (amtlich)', '', ''].concat(BERLIN.map(de)).join(';'));
    }
    download(new Blob(['\ufeff' + zeilen.join('\r\n')], { type: 'text/csv;charset=utf-8' }),
      fileBase() + '.csv');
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

  // ---------- Start ----------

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
    var kurzText = w < 620;
    if (kurzText !== quelleKurz) upd['annotations[0].text'] = quelleText();
    if (Object.keys(upd).length) Plotly.relayout(gd, upd);
    Plotly.Plots.resize(gd);
  }

  function render() {
    var tc = tickConfig();
    layout.xaxis.tickmode = tc.tickmode;
    layout.xaxis.tickvals = tc.tickvals;
    layout.xaxis.ticktext = tc.ticktext;
    Plotly.newPlot(gd, traces, layout, config).then(function () {
      applyStyles();
      var m = /(?:^|[#&])a=([^&]+)/.exec(location.hash || '');
      if (m) {
        // Mehrfachauswahl als Kommaliste; ein Einzelwert bleibt gueltig.
        m[1].split(',').forEach(function (teil) {
          var gesucht = decodeURIComponent(teil).trim();
          if (!gesucht) return;
          for (var i = 0; i < NA; i++) {
            if (ARTEN[i].kurz === gesucht || ARTEN[i].art === gesucht) {
              if (S.sel.indexOf(i) < 0) S.sel.push(i);
              break;
            }
          }
        });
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
