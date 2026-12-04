(function () {
  'use strict';

  var D = window.__DATA__;
  var YEARS = D.years;
  var N = YEARS.length;
  var ARTEN = D.arten;
  var NA = ARTEN.length;
  var BERLIN = D.refs.berlin;

  // Farbschema – folgt der System-/Browser-Einstellung (prefers-color-scheme).
  // 15 Schularten waeren als gleichzeitige Farben nicht lesbar; deshalb ist nur
  // das jeweils hervorgehobene Paar farbig, alles andere bleibt gedaempft grau.
  var THEME = {
    light: {
      paper: '#ffffff', ink: '#1f2328', grid: '#eef0f2', zero: '#d8dcdf',
      tick: '#8b949e', ann: '#a2a9b0', spike: 'rgba(37,99,235,.55)',
      mute: '#9aa4ae', berlin: '#4b5563',
      tipBg: 'rgba(23,25,29,.96)', tipBorder: 'rgba(255,255,255,.14)',
      tipFg: '#f6f8fa',
      colors: ['#1d4ed8', '#b45309', '#7c3aed', '#0f766e', '#be123c',
               '#4d7c0f', '#0369a1', '#a21caf', '#b91c1c', '#15803d',
               '#c2410c', '#4338ca', '#0e7490', '#9d174d', '#57534e']
    },
    dark: {
      paper: '#171a1e', ink: '#e6e9ec', grid: 'rgba(255,255,255,.08)',
      zero: 'rgba(255,255,255,.18)', tick: '#8b96a1', ann: '#7d8792',
      spike: 'rgba(96,165,250,.6)',
      mute: '#79838e', berlin: '#aeb8c2',
      tipBg: 'rgba(46,51,57,.98)', tipBorder: 'rgba(255,255,255,.16)',
      tipFg: '#eef1f4',
      colors: ['#60a5fa', '#fbbf24', '#a78bfa', '#2dd4bf', '#fb7185',
               '#a3e635', '#38bdf8', '#e879f9', '#f87171', '#4ade80',
               '#fb923c', '#818cf8', '#22d3ee', '#f472b6', '#a8a29e']
    }
  };

  var mqDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function pal() { return (mqDark && mqDark.matches) ? THEME.dark : THEME.light; }
  function farbe(i) { return pal().colors[i % pal().colors.length]; }

  var FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

  var gd = document.getElementById('chart');
  var wrap = document.getElementById('chart-wrap');
  var listEl = document.getElementById('legend-list');
  var sortEl = document.getElementById('sort');
  var resetBtn = document.getElementById('reset');
  var skalaBtn = document.getElementById('skala');

  var YM = D.meta.y || {};
  var yCap = (YM.max && YM.ueber > 0) ? YM.max : null;

  // focus: dauerhaft hervorgehobene Schulart (Index) | hover: Vorschau aus der
  // Legende. Ein Restyle direkt im Chart-Hover ist hier nicht moeglich: der
  // Neuaufbau der Linien loest plotly_unhover aus und die Hervorhebung waere
  // sofort wieder weg. Das Faerben uebernimmt daher die Legende.
  var S = {
    hidden: new Set(),
    focus: null,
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

  function applyStyles(P) {
    P = P || pal();
    var aktiv = S.hover !== null ? S.hover : S.focus;
    var gedaempft = aktiv !== null;
    // Ohne Hervorhebung treten die Mediane (gestrichelt, bewegt) deutlicher
    // hervor als die amtlichen Werte (durchgezogen, fast waagerecht) – sonst
    // sehen 15 flache Linien wie Gitterlinien aus.
    var opMute = [0.22, 0.5];
    var vis = [], color = [], width = [], op = [];
    ARTEN.forEach(function (a, i) {
      var on = !S.hidden.has(a.art);
      var hi = (aktiv === i);
      var c = hi ? farbe(i) : P.mute;
      vis.push(on, on);
      color.push(c, c);
      width.push(hi ? 2.6 : 1.3, hi ? 2.2 : 1.1);
      op.push(on ? (hi ? 1 : (gedaempft ? 0.1 : opMute[0])) : 0,
              on ? (hi ? 1 : (gedaempft ? 0.1 : opMute[1])) : 0);
    });
    Plotly.restyle(gd, {
      visible: vis, 'line.color': color, 'line.width': width, opacity: op
    }, ALL_TRACES.slice(0, 2 * NA));
    Plotly.restyle(gd, {
      visible: S.showBerlin, 'line.color': [P.berlin]
    }, [I_BERLIN]);
    syncLegend();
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
      var c = farbe(o.i);
      teile.push(
        '<div class="row sch paar' + (off ? ' off' : '') + (S.focus === o.i ? ' hl' : '') +
        '" data-i="' + o.i + '" data-art="' + esc(a.art) + '" title="' + esc(a.art) + '">' +
        '<span class="cb" role="checkbox" tabindex="0" aria-checked="' + (off ? 'false' : 'true') +
        '" aria-label="Sichtbarkeit"></span>' +
        '<span class="sw2" style="color:' + c + '">' +
        '<i style="background:' + c + '"></i><i class="d"></i></span>' +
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

  function syncLegend() {
    var aktiv = S.hover !== null ? S.hover : S.focus;
    var rows = listEl.querySelectorAll('.row.sch');
    var sichtbar = 0;
    Array.prototype.forEach.call(rows, function (el) {
      var i = Number(el.dataset.i);
      var off = S.hidden.has(el.dataset.art);
      if (!off) sichtbar++;
      el.classList.toggle('hl', aktiv === i);
      el.classList.toggle('off', off);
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

  function setFocus(i) {
    S.focus = (S.focus === i) ? null : i;
    if (S.focus !== null && S.hidden.has(ARTEN[S.focus].art)) S.hidden.delete(ARTEN[S.focus].art);
    applyStyles();
    updateHash();
  }

  function toggleHidden(art) {
    if (S.hidden.has(art)) S.hidden.delete(art);
    else {
      S.hidden.add(art);
      if (S.focus !== null && ARTEN[S.focus].art === art) S.focus = null;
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
    if (einigeSichtbar) S.focus = null;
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
    toggleHidden(row.dataset.art);
  }

  function activateRow(row) {
    if (row.classList.contains('ref')) {
      S.showBerlin = !S.showBerlin;
      applyStyles();
      return;
    }
    setFocus(Number(row.dataset.i));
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
      if (S.focus !== null) {
        history.replaceState(null, '', '#a=' + encodeURIComponent(ARTEN[S.focus].kurz));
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
    S.focus = null;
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
      (S.skala === 'robust' ? ' · Skala 0–' + yCap + ' %' : '');
  }

  var EXPORT_TOP = 62, EXPORT_BOTTOM = 76;

  function noteAnno(text, y, color) {
    return {
      xref: 'paper', yref: 'paper', x: 1, y: y,
      xanchor: 'right', yanchor: 'top', showarrow: false,
      text: text, font: { size: 10, color: color }
    };
  }

  // Legende im Bild: das hervorgehobene Paar (mit Schulart-Namen) oder, ohne
  // Hervorhebung, ein Paar als Muster mit allgemeiner Beschriftung.
  function legendPaar() {
    var i = S.focus !== null ? S.focus : 0;
    return {
      idx: i,
      ref: S.focus !== null ? 'Referenz ' + ARTEN[i].kurz : 'Referenz Schulart (amtlich)',
      med: S.focus !== null ? 'Median ' + ARTEN[i].kurz : 'Median der Schulart (gestrichelt)'
    };
  }

  function mitTitel(fn) {
    var L = THEME.light;
    var upd = themeRelayout(L);
    // Das komplette annotations-Array wird unten gesetzt; ein zusätzlicher
    // Zugriff auf annotations[0].font.color im selben Aufruf lehnt Plotly ab.
    delete upd['annotations[0].font.color'];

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

    var paar = legendPaar();
    var show = [], namen = [];
    for (var i = 0; i < 2 * NA; i++) {
      show.push(i === I_REF(paar.idx) || i === I_MED(paar.idx));
      namen.push(i === I_REF(paar.idx) ? paar.ref : (i === I_MED(paar.idx) ? paar.med : ''));
    }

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
    })).then(fn).then(function () {
      Plotly.restyle(gd, { showlegend: show.map(function () { return false; }) },
        ALL_TRACES.slice(0, 2 * NA));
      Plotly.relayout(gd, {
        'margin.t': 8,
        'annotations': [noteAnno(quelleText(), -0.105, pal().ann)],
        'showlegend': false
      });
      applyTheme();
    }).catch(function (err) {
      Plotly.restyle(gd, { showlegend: show.map(function () { return false; }) },
        ALL_TRACES.slice(0, 2 * NA));
      Plotly.relayout(gd, {
        'margin.t': 8,
        'annotations': [noteAnno(quelleText(), -0.105, pal().ann)],
        'showlegend': false
      });
      applyTheme();
      window.alert('Bild-Export fehlgeschlagen: ' + (err && err.message ? err.message : err));
    });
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
        var gesucht = decodeURIComponent(m[1]);
        for (var i = 0; i < NA; i++) {
          if (ARTEN[i].kurz === gesucht || ARTEN[i].art === gesucht) { S.focus = i; break; }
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
