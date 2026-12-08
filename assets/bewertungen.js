/* Stimmen unserer Teilnehmenden: ein GET je Seitenaufruf (kein Browser-Speicher, BL/Jurist 05.11.), nur freigegebene Bewertungen der eigenen
   Firma (Personal Paramedic e.K. = org personal-paramedic). Ohne Daten/Fehler/Timeout bleibt der Block
   ausgeblendet (hidden). Kein JSON-LD: Eigenbewertungen der Betreiberfirma sind fuer Rich Results nicht zulaessig. */
(function () {
  'use strict';
  var root = document.querySelector('[data-bewertungen]');
  if (!root) return;
  var ORG = 'personal-paramedic', API = 'https://software-wippermann.de';
  var section = root.closest('section') || root;
  /* T-604 / Jurist 168: Durchschnitt (PePa-Wert) bleibt AUS, bis Hinweistext und Zahl geprueft sind. */
  var ZEIGE_DURCHSCHNITT = false, JE_KLICK = 6;

  function zeile(text, css) {
    var p = document.createElement('p'); p.className = 'muted'; p.textContent = text;
    p.style.cssText = 'text-align:center;margin:16px 0 0' + (css || '');
    return p;
  }

  function show(alle, gesamt) {
    /* Jurist 302 (07.12.): nur Eintraege mit belegter Zustimmung (Feld zustimmung der API); fehlt es, bleibt der Block ausgeblendet. */
    var list = (alle || []).filter(function (b) { return b && b.text && b.zustimmung === true; });
    if (!list.length) return;
    var gezeigt = 0, knopf = document.createElement('button'), zaehler = zeile('');
    function mehr() {
    var frag = document.createDocumentFragment();
    list.slice(gezeigt, gezeigt + JE_KLICK).forEach(function (b) {
      var fig = document.createElement('figure'); fig.className = 'card'; fig.style.margin = '0';
      var st = document.createElement('div');
      st.setAttribute('role', 'img');
      st.setAttribute('aria-label', Math.max(1, Math.min(5, +b.sterne || 5)) + ' von 5 Sternen');
      st.style.cssText = 'color:var(--brand);font-size:var(--fs-lead);letter-spacing:.08em';
      st.textContent = '★★★★★'.slice(0, Math.max(1, Math.min(5, +b.sterne || 5)));
      var q = document.createElement('blockquote');
      q.style.cssText = 'margin:12px 0 14px;font-size:var(--fs-base);color:var(--ink-2)';
      q.textContent = String(b.text).length > 400 ? String(b.text).slice(0, 397).replace(/\s+\S*$/, '') + ' …' : String(b.text);
      var cap = document.createElement('figcaption'); cap.className = 'muted'; cap.style.fontSize = '.87rem';
      cap.textContent = (b.name && String(b.name).trim()) || 'Teilnehmer:in';
      fig.appendChild(st); fig.appendChild(q); fig.appendChild(cap); frag.appendChild(fig);
    });
    root.appendChild(frag);
    root.classList.add('in');
    gezeigt = Math.min(gezeigt + JE_KLICK, list.length);
    zaehler.textContent = gezeigt + ' von ' + list.length + ' veröffentlichten Bewertungen (ab 4 Sternen)';
    knopf.style.display = gezeigt >= list.length ? 'none' : '';
    }
    knopf.type = 'button'; knopf.className = 'btn ghost'; knopf.textContent = 'Weitere Bewertungen anzeigen';
    knopf.addEventListener('click', mehr);
    var unten = document.createElement('div'); unten.style.textAlign = 'center';
    unten.appendChild(zaehler);
    knopf.style.marginTop = '12px'; unten.appendChild(knopf);
    if (ZEIGE_DURCHSCHNITT && gesamt && gesamt.anzahl >= 5 && gesamt.durchschnitt >= 1 && gesamt.durchschnitt <= 5) {
      var stand = String(gesamt.stand || '').split('-').reverse().join('.');
      unten.appendChild(zeile(String(gesamt.durchschnitt.toFixed(1)).replace('.', ',') + ' von 5 Sternen, Durchschnitt aus ' + gesamt.anzahl +
        ' Bewertungen (alle eingegangenen Bewertungen, Stand ' + stand + ')', ';font-weight:700'));
      unten.appendChild(zeile('Bewertungen von Teilnehmenden der Kurse der Personal Paramedic e.K.'));
      unten.appendChild(zeile('Einzelne Kommentare werden nur ab 4 Sternen und mit Zustimmung der Teilnehmenden veröffentlicht; der Durchschnitt umfasst alle Bewertungen.'));
    }
    mehr();
    root.parentNode.appendChild(unten);
    section.hidden = false;
  }

  var ctl = window.AbortController ? new AbortController() : null;
  var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 6000);
  fetch(API + '/api/bewertungen?org=' + encodeURIComponent(ORG), ctl ? { signal: ctl.signal } : {})
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      show(d && d.bewertungen, d && d.bewertung_gesamt);
    })
    .catch(function () {})
    .then(function () { clearTimeout(timer); });
})();
