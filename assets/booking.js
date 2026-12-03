/* =============================================================================
   erstehilfekurse.online (Personal Paramedic) — Anbindung an die Firmensoftware
   -----------------------------------------------------------------------------
   Lesend : GET  /api/kurse?org=&ab_datum=&stadt=&art=   -> {kurse:[…]}
            GET  /api/bewertungen?org=                   -> {bewertungen:[…]}
   Schreib: POST /api/inhouse-anfrage · /api/kurs-buchung · /api/dozent-bewerbung
            POST /api/kontakt · /api/warteliste · /api/newsletter

   WICHTIG — Mandanten-Logik:
   • Offene Kurse (Worbis) werden von BWW veranstaltet. Deren `buchungs_url`
     enthält bereits `org=bww` und wird NIE umgeschrieben — sonst landet die
     Zahlung beim falschen Mandanten.
   • Leads dieser Website gehören Personal Paramedic (`org=personal-paramedic`)
     und tragen `quelle=erstehilfekurse` zur Attribution im Arbeitsbereich.
   ========================================================================== */
(function () {
  'use strict';

  // BG/UK übernimmt nur die Ersthelfer-Aus-/Fortbildung (§ 23 Abs. 2 SGB VII):
  // Erste-Hilfe-Ausbildung (EHA), -Fortbildung (EHF), Schulung in Bildungseinrichtungen (EHB).
  // Der Kursfeed flaggt andere Kursarten (Brandschutz, Betriebssani, Notfalltraining,
  // Lehrkräfte, Sanitätshelfer) teils fälschlich als abrechenbar → hier clientseitig korrigiert.
  // ⚠️ EXAKTE Prüfung per Objekt-Key (k.kursart als Key), NIEMALS startsWith/indexOf:
  //    "EHBK".startsWith("EHB") === true → ein Präfix-Vergleich würde EHBK (Erste Hilfe am
  //    Kind, NICHT DGUV-anerkannt) fälschlich als abrechenbar mitfangen. Objekt-Lookup ist exakt.
  // ⚠️ POSITIVE Allowlist, keine "alles außer X"-Negativlogik: neue Kursarten (z. B. LKF) sind
  //    automatisch NICHT abrechenbar, bis sie hier bewusst ergänzt werden.
  var BG_UK_KURSARTEN = { EHA: 1, EHF: 1, EHB: 1 };
  function istBgUk(k) { return !!(k && k.bg_uk_abrechenbar && BG_UK_KURSARTEN[k.kursart]); }

  var CFG = window.EHD_CONFIG || {};
  var API        = CFG.api        || 'https://software-wippermann.de';
  function mitZeit(o) { if (window.AbortController) { var c = new AbortController(); setTimeout(function () { c.abort(); }, 20000); o.signal = c.signal; } return o; }   // Zeitgrenze 20 s, danach greift die Fehlermeldung (Verbindung fehlgeschlagen + Telefon)
  var ORG_LEAD   = CFG.orgLead    || 'personal-paramedic';
  var ORG_FEEDS  = CFG.orgFeeds   || ['bww', 'personal-paramedic'];
  var QUELLE     = CFG.quelle     || 'erstehilfekurse';
  // Anzeigename des Veranstalters je Mandanten-Kürzel — für den Buchungs-Zwischenhinweis.
  // Die offenen Termine veranstaltet BWW (grüne Buchungsseite im selben Fenster); der Hinweis
  // benennt den Veranstalter offen, statt den Marken-Wechsel zu verschleiern.
  var VERANSTALTER = CFG.veranstalter || { 'bww': 'BWW', 'personal-paramedic': 'Personal Paramedic' };
  // M1-Buchungs-Zwischenhinweis: von Ruben freigegeben (11.08.) → default AN. Kill-Switch:
  // EHD_CONFIG.buchungHinweis=false. (Kostet einen Tap in der Buchungsstrecke, dafür kein
  // überraschender Marken-Wechsel zur BWW-Seite; Wirkung erst messbar, wenn funnel_ankunft steht.)
  var BUCHUNG_HINWEIS = CFG.buchungHinweis !== false;
  var TEL        = CFG.tel        || '+49 5527 7488495';
  var TEL_HREF   = CFG.telHref    || '+4955277488495';

  var MONTHS = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];

  /* ---------- Helfer ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fmtDate(d) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || '');
    if (!m) return esc(d);
    return parseInt(m[3], 10) + '. ' + MONTHS[parseInt(m[2], 10) - 1] + ' ' + m[1];
  }
  /* Mehrtägige Kurse als Datumsbereich („12.–14. Okt. 2026") */
  function fmtRange(k) {
    var a = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k.datum || '');
    var b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k.datum_ende || '');
    if (!a) return esc(k.datum);
    if (!b || k.datum_ende === k.datum) return fmtDate(k.datum);
    var d1 = +a[3], m1 = +a[2], y1 = a[1], d2 = +b[3], m2 = +b[2], y2 = b[1];
    if (y1 === y2 && m1 === m2) return d1 + '.–' + d2 + '. ' + MONTHS[m1 - 1] + ' ' + y1;
    if (y1 === y2) return d1 + '. ' + MONTHS[m1 - 1] + ' – ' + d2 + '. ' + MONTHS[m2 - 1] + ' ' + y1;
    return fmtDate(k.datum) + ' – ' + fmtDate(k.datum_ende);
  }
  function label(t) { return String(t == null ? '' : t).replace(/\s*\([^)]*\)/g, '').trim(); }
  // Herkunfts-Attribution: quelle=erstehilfekurse additiv anhängen, ohne bestehende
  // Parameter (v. a. org des Veranstalters) zu verändern. Doppelung wird vermieden.
  function withQuelle(url) {
    if (!url) return url;
    if (url.indexOf('quelle=') === -1) url += (url.indexOf('?') !== -1 ? '&' : '?') + 'quelle=' + encodeURIComponent(QUELLE);
    return withUtm(url);
  }
  // UTM-Durchreichen: kommt der Besucher mit utm_* auf die Seite, werden genau diese Parameter an Links der
  // Software (/buchen, /inhouse) gehängt. Nie eigene utm_* setzen (die Software speichert utm sticky).
  // Erlaubt: nur a-z, 0-9 und -, höchstens 80 Zeichen; bereits vorhandene Parameter bleiben unberührt.
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  var UTM = (function () {
    var out = [];
    try {
      var q = new URLSearchParams(location.search);
      UTM_KEYS.forEach(function (k) {
        var v = q.get(k);
        if (v && /^[a-z0-9-]{1,80}$/.test(v)) out.push([k, v]);
      });
    } catch (e) {}
    return out;
  })();
  function withUtm(url) {
    if (!url || !UTM.length) return url;
    UTM.forEach(function (kv) {
      if (url.indexOf(kv[0] + '=') === -1) url += (url.indexOf('?') !== -1 ? '&' : '?') + kv[0] + '=' + encodeURIComponent(kv[1]);
    });
    return url;
  }
  // Bereits im HTML stehende Links zur Software (/buchen, /inhouse): quelle + vorhandene utm_* ergänzen.
  function decorateLinks() {
    var apiHost = API.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    Array.prototype.forEach.call(document.querySelectorAll('a[href]'), function (a) {
      var h = a.getAttribute('href') || '';
      var m = /^https?:\/\/([^\/?#]+)(\/[^?#]*)?/.exec(h);
      if (!m || m[1] !== apiHost || !/^\/(buchen|inhouse)/.test(m[2] || '')) return;
      var hash = ''; var i = h.indexOf('#');
      if (i !== -1) { hash = h.slice(i); h = h.slice(0, i); }
      a.setAttribute('href', withQuelle(h) + hash);
    });
  }
  // Mandanten-Kürzel des Kurses: bevorzugt aus dem Feed (_org), sonst aus der buchungs_url
  // (org=…). Wird nur zur Anzeige des Veranstalter-Namens genutzt, nie zum Umschreiben der URL.
  function orgOf(k) {
    if (k && k._org) return k._org;
    var m = /[?&]org=([^&]+)/.exec((k && k.buchungs_url) || '');
    return m ? decodeURIComponent(m[1]) : '';
  }
  function veranstalter(k) { return VERANSTALTER[orgOf(k)] || ''; }
  // Baustein 4.1 (Jurist, ENTWURF bis zur anwaltlichen Prüfung): wo BWW-Termine stehen, einmal je Terminliste der Veranstalterhinweis.
  // Muss mit der vorgerenderten Fassung (Generator, termine_prerender) übereinstimmen.
  function veranstHinweis(list) {
    if (!list.some(function (k) { return orgOf(k) === 'bww'; })) return '';
    return '<p class="termine-veranst muted" style="font-size:var(--fs-text);margin:0 0 14px"><b>Veranstalter dieses Kurses:</b> BWW UG (haftungsbeschränkt), Ausbildungsstelle Erste Hilfe (Kennziffer 8.2122), Worbiser Straße 2, 37115 Duderstadt. ' +
      'Impressum des Veranstalters (<a href="https://www.multiplikatorenstelle.de/impressum/" rel="noopener" target="_blank">https://www.multiplikatorenstelle.de/impressum/</a>). ' +
      'Es gelten die AGB (<a href="https://www.multiplikatorenstelle.de/agb/" rel="noopener" target="_blank">https://www.multiplikatorenstelle.de/agb/</a>) ' +
      'und die Widerrufsbelehrung (<a href="https://www.multiplikatorenstelle.de/widerruf/" rel="noopener" target="_blank">https://www.multiplikatorenstelle.de/widerruf/</a>) des Veranstalters. ' +
      'Preis je Termin laut Zeile. Diese Website vermittelt den Kurs im Namen des Veranstalters.</p>';
  }
  function jget(url) {
    return fetch(url, { credentials: 'omit' }).then(function (r) {
      if (!r.ok) throw new Error('http_' + r.status);
      return r.json();
    });
  }

  /* ---------- Termin-Feed (mehrere Mandanten, zusammengeführt) ---------- */
  // Abgesagt/verschoben NICHT als buchbaren Termin zeigen (schlimmer als eine Platzzahl: der
  // Kunde stünde vor verschlossener Tür). scheduled/rescheduled bleiben (rescheduled trägt sein
  // neues Datum). Gleiche Logik wie build-seitig `_abgesagt`.
  function abgesagt(k) {
    var s = String((k && k.eventStatus) || '').toLowerCase().replace('event', '').trim();
    return s === 'cancelled' || s === 'canceled' || s === 'abgesagt' ||
           s === 'postponed' || s === 'verschoben' || s === 'moved';
  }
  var _feed = null;
  function loadFeed() {
    if (_feed) return _feed;
    var ab = today();
    _feed = Promise.all(ORG_FEEDS.map(function (org) {
      return jget(API + '/api/kurse?org=' + encodeURIComponent(org) + '&ab_datum=' + ab)
        .then(function (d) {
          return ((d && d.kurse) || []).map(function (k) { k._org = org; return k; });
        })
        .catch(function () { return null; }); // ein Mandant offline -> andere trotzdem zeigen
    })).then(function (lists) {
      var live = lists.filter(function (l) { return l !== null; });
      var all = [];
      live.forEach(function (l) { all = all.concat(l); });
      // Kein einziger Feed erreichbar -> eingebackener Snapshot als Notfall-Fallback
      if (!live.length) {
        all = (window.__EHD_TERMINE__ || []).filter(function (k) { return (k.datum || '') >= ab; });
      }
      // Dubletten (gleicher Termin über zwei Mandanten) entfernen, nach Datum sortieren
      var seen = {}, out = [];
      all.forEach(function (k) {
        if (abgesagt(k)) return;   // abgesagt/verschoben raus (deckt auch den Zähler ab)
        var id = String(k.id || (k.kursart + k.datum));
        if (seen[id]) return;
        seen[id] = 1; out.push(k);
      });
      out.sort(function (a, b) {
        return String(a.datum).localeCompare(String(b.datum)) ||
               String(a.uhrzeit || '').localeCompare(String(b.uhrzeit || ''));
      });
      return out;
    });
    return _feed;
  }

  /* ---------- Rendering einer Termin-Zeile ---------- */
  function rowHTML(k) {
    var tags = [k.stadt];
    var vn = orgOf(k) === 'bww' ? 'BWW UG (haftungsbeschränkt)' : (orgOf(k) === 'personal-paramedic' ? 'Personal Paramedic e.K.' : '');
    if (vn) tags.push('Veranstalter: ' + vn);
    if (k.fuehrerschein_geeignet) tags.push('Führerschein');
    if (istBgUk(k)) tags.push('BG/UK abrechenbar');
    if (k.mehrtaegig) tags.push('mehrtägig');

    var zeit  = k.uhrzeit ? esc(k.uhrzeit) + (k.uhrzeit_ende ? '–' + esc(k.uhrzeit_ende) : '') + ' Uhr' : '';
    if (k.kursart === 'BH') zeit = '4 UE';   // Brandschutzhelfer: Terminzeiten im Kurssystem werden korrigiert, bis dahin Dauer in UE
    var preis = (k.preis != null && k.preis !== '') ? esc(k.preis) + '\u00a0€ p.\u00a0P.' : 'auf Anfrage';
    var voll  = !!k.ausgebucht;
    // KEINE konkrete Restplatz-Zahl: die Kapazität ist laut Kurssystem derzeit nicht belastbar
    // (plaetze_frei=0 heißt „gesperrt“ ODER „nie gepflegt“, Bedeutung kippt) → keine unbelegte
    // Zusage. Zusätzlich hieß das Feld nie „freie_plaetze“ (Doku-Fehler), sondern „plaetze_frei“
    // — NICHT resurrektieren, solange es keinen eigenen „Anmeldung gesperrt“-Zustand gibt.
    var frei  = 'Buchung beim Veranstalter';

    var inner =
      '<span class="termin-date"><b>' + fmtRange(k) + '</b>' + (zeit ? '<small>' + zeit + '</small>' : '') + '</span>' +
      '<span class="termin-info"><b>' + esc(k.titel) + '</b><small>' + tags.filter(Boolean).map(esc).join(' · ') + '</small></span>' +
      '<span class="termin-meta"><b>' + preis + '</b><small>' + (voll ? 'Ausgebucht' : frei) + '</small></span>';

    if (voll) {
      return '<div class="termin-row is-full">' + inner +
        '<button type="button" class="termin-cta wl-open" data-termin="' + esc(k.id) + '"' +
        ' data-titel="' + esc(k.titel) + '"' +
        ' data-datum="' + esc(fmtRange(k)) + (k.stadt ? ' · ' + esc(k.stadt) : '') + '">Warteliste →</button></div>';
    }
    // buchungs_url unverändert übernehmen (enthält den org des Veranstalters!) —
    // NUR additiv quelle=erstehilfekurse anhängen (Herkunfts-Attribution im Arbeitsbereich).
    // org wird NIE angefasst; quelle nur ergänzt, falls noch nicht vorhanden.
    var url = withQuelle(k.buchungs_url || (API + '/buchen?termin=' + encodeURIComponent(k.id || '')));
    return '<a class="termin-row" href="' + esc(url) + '" rel="noopener"' +
      ' data-termin-id="' + esc(k.id || '') + '" data-titel="' + esc(label(k.titel)) + '"' +
      ' data-datum="' + esc(fmtRange(k)) + (k.stadt ? ' · ' + esc(k.stadt) : '') + '"' +
      ' data-veranstalter="' + esc(veranstalter(k)) + '">' +
      inner + '<span class="termin-cta">Termin ansehen / buchen →</span></a>';
  }

  var EMPTY =
    '<p class="termine-empty">Für diesen Zeitraum sind gerade keine offenen Termine freigeschaltet. ' +
    'Neue Termine kommen laufend dazu — oder fragt direkt einen <a href="/inhouse/#anfrage">Kurs bei euch vor Ort</a> an.</p>';

  /* ---------- Liste mit Filter ---------- */
  function renderFiltered(el, all) {
    var arten = {}, staedte = {};
    all.forEach(function (k) {
      if (k.kursart && !arten[k.kursart]) arten[k.kursart] = label(k.titel);
      if (k.stadt) staedte[k.stadt] = 1;
    });
    var artKeys = Object.keys(arten).sort(function (a, b) { return arten[a].localeCompare(arten[b]); });
    var stadtKeys = Object.keys(staedte).sort();
    var showArt = artKeys.length > 1, showStadt = stadtKeys.length > 1;
    var hasBg = all.some(function (k) { return istBgUk(k); });

    var bar = '';
    if (showArt || showStadt || hasBg) {
      bar = '<div class="termine-filter">' +
        (showArt ? '<select class="tf-art" aria-label="Nach Kursart filtern"><option value="">Alle Kursarten</option>' +
          artKeys.map(function (c) { return '<option value="' + esc(c) + '">' + esc(arten[c]) + '</option>'; }).join('') + '</select>' : '') +
        (showStadt ? '<select class="tf-stadt" aria-label="Nach Ort filtern"><option value="">Alle Orte</option>' +
          stadtKeys.map(function (s) { return '<option value="' + esc(s) + '">' + esc(s) + '</option>'; }).join('') + '</select>' : '') +
        (hasBg ? '<label class="tf-bg"><input type="checkbox" class="tf-bgchk"> Nur BG/UK-abrechenbar</label>' : '') +
        '<span class="tf-count" aria-live="polite"></span></div>';
    }
    el.innerHTML = veranstHinweis(all) + bar + '<div class="termine-rows"></div>';

    var artSel = el.querySelector('.tf-art'), stadtSel = el.querySelector('.tf-stadt'),
        bgChk = el.querySelector('.tf-bgchk'), rows = el.querySelector('.termine-rows'),
        count = el.querySelector('.tf-count');

    function apply() {
      var a = artSel ? artSel.value : '', s = stadtSel ? stadtSel.value : '', bg = bgChk && bgChk.checked;
      var f = all.filter(function (k) {
        return (!a || k.kursart === a) && (!s || k.stadt === s) && (!bg || istBgUk(k));
      });
      rows.innerHTML = f.length ? f.map(rowHTML).join('')
        : '<p class="termine-empty">Für diese Auswahl ist gerade nichts frei. <a href="/inhouse/#anfrage">Wunschtermin anfragen →</a></p>';
      if (count) count.textContent = f.length + (f.length === 1 ? ' Termin' : ' Termine');
    }
    [artSel, stadtSel, bgChk].forEach(function (n) { if (n) n.addEventListener('change', apply); });
    apply();
  }

  /* ---------- Alle [data-termine]-Container befüllen ---------- */
  function initTermine() {
    var els = document.querySelectorAll('[data-termine]');
    if (!els.length) return;
    Array.prototype.forEach.call(els, function (el) {
      // Vorgerenderte (build-time) Termine sichtbar lassen — kein Skeleton-Flash, dienen als Fallback.
      if (el.getAttribute('data-prerendered')) return;
      el.innerHTML = '<div class="termine-skeleton"><div class="sk-row"></div><div class="sk-row"></div><div class="sk-row"></div></div>';
    });
    loadFeed().then(function (all) {
      Array.prototype.forEach.call(els, function (el) {
        var limitA = el.getAttribute('data-limit');
        var limit  = (!limitA || limitA === 'all') ? 0 : parseInt(limitA, 10);
        var stadt  = el.getAttribute('data-stadt') || '';
        var arten  = (el.getAttribute('data-art') || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);

        var list = all.slice();
        if (stadt) list = list.filter(function (k) { return String(k.stadt || '') === stadt; });
        if (arten.length) list = list.filter(function (k) { return arten.indexOf(String(k.kursart || '')) !== -1; });

        if (!list.length) {
          el.innerHTML = arten.length
            ? '<p class="termine-empty">Für dieses Format ist gerade kein offener Termin ausgeschrieben. ' +
              'Als Kurs bei euch vor Ort jederzeit möglich — <a href="/inhouse/#anfrage">Wunschtermin anfragen →</a></p>'
            : EMPTY;
          return;
        }
        if (limit > 0 || arten.length) {
          var gezeigt = list;
          if (limit > 0) {
            // Vorschau mit fester Platzzahl: zuerst buchbare Termine füllen, ausgebuchte
            // überspringen (nicht ausblenden — in der vollständigen Liste ohne Limit
            // bleiben sie sichtbar). Gibt es gar keinen buchbaren, lieber die nächsten
            // ausgebuchten mit Hinweis zeigen als eine leere Vorschau (Digital-Koordinator-
            // Entscheidung 06.09.).
            var frei = list.filter(function (k) { return !k.ausgebucht; });
            gezeigt = frei.length ? frei.slice(0, limit) : list.slice(0, limit);
          }
          var hinweis = (limit > 0 && gezeigt.length && gezeigt.every(function (k) { return k.ausgebucht; }))
            ? '<p class="termine-empty">Diese Termine sind belegt — <a href="/inhouse/#anfrage">schreib uns, wir finden einen Platz</a>.</p>'
            : '';
          el.innerHTML = veranstHinweis(gezeigt) + hinweis + '<div class="termine-rows">' + gezeigt.map(rowHTML).join('') + '</div>';
          return;
        }
        renderFiltered(el, list);
      });
    }).catch(function () {
      Array.prototype.forEach.call(els, function (el) {
        // Feed zur Laufzeit weg: vorgerenderte Termine als Fallback stehen lassen, nicht überschreiben —
        // aber die "live geprüft"-Zeile aus dem Vorrender bleibt sonst unkommentiert stehen, obwohl der
        // GERADE erfolgte Live-Check fehlgeschlagen ist (Fund 01.09.). Dezenter Hinweis statt Stille.
        if (el.getAttribute('data-prerendered')) {
          var stand = el.querySelector('.termine-stand');
          if (stand && !stand.querySelector('.termine-stand-warn')) {
            var warn = document.createElement('span');
            warn.className = 'termine-stand-warn';
            warn.textContent = ' Live-Abruf gerade nicht möglich, zeigt letzten bekannten Stand.';
            stand.appendChild(warn);
          }
          return;
        }
        el.innerHTML = '<p class="termine-empty">Die Termine lassen sich gerade nicht laden. ' +
          'Bitte kurz später erneut versuchen oder anrufen: <a href="tel:' + TEL_HREF + '">' + TEL + '</a>.</p>';
      });
    });
  }

  /* ---------- Zähler „x offene Termine" ---------- */
  function initCounters() {
    var els = document.querySelectorAll('[data-termine-count]');
    if (!els.length) return;
    loadFeed().then(function (all) {
      var frei = all.filter(function (k) { return !k.ausgebucht; }).length;
      Array.prototype.forEach.call(els, function (el) { el.textContent = frei > 0 ? String(frei) : '—'; });
    }).catch(function () {});
  }

  /* ---------- Formulare (data-api="…") ---------- */
  function wireForms(root) {
    Array.prototype.forEach.call((root || document).querySelectorAll('form[data-api]'), function (form) {
      if (form.__ehdWired) return; // Doppel-Bindung (und damit Doppel-Absendung) verhindern
      form.__ehdWired = true;
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var endpoint = form.getAttribute('data-api');
        var status = form.querySelector('.form-status');

        // Honeypot: Bot hat das versteckte Feld ausgefüllt -> stiller Abbruch
        var hp = form.querySelector('input[name="website"]');
        if (hp && hp.value) { if (status) status.textContent = 'Danke!'; return; }

        // Client-seitige Vorprüfung (Fund 17.09.: novalidate + kein JS-Check schickte jeden
        // leeren/falschen Versuch als echten Request an den Server, bevor Feedback kam).
        // Verhindert nur offensichtlich unvollständige/falsche Eingaben — der valide
        // Absende-Pfad ist unverändert, Pflichtfeld-Logik bleibt serverseitig die Wahrheit.
        var firstInvalid = null;
        Array.prototype.forEach.call(form.querySelectorAll('[required]'), function (f) {
          f.removeAttribute('aria-invalid');
        });
        Array.prototype.forEach.call(form.querySelectorAll('[required]'), function (f) {
          var empty = f.type === 'checkbox' ? !f.checked : String(f.value).trim() === '';
          var badMail = f.type === 'email' && !empty && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value.trim());
          if (empty || badMail) {
            f.setAttribute('aria-invalid', 'true');
            if (!firstInvalid) firstInvalid = f;
          }
        });
        if (firstInvalid) {
          if (status) {
            status.className = 'form-status is-error';
            status.textContent = 'Bitte prüft die rot markierten Felder.';
          }
          firstInvalid.focus();
          return;
        }

        var payload = { org: ORG_LEAD, website: '', quelle: QUELLE, quelle_pfad: location.pathname };
        Array.prototype.forEach.call(form.querySelectorAll('[name]'), function (f) {
          var n = f.getAttribute('name');
          if (n === 'website' || n === 'consent' || n === 'newsletter') return;
          if (f.type === 'checkbox') { if (f.checked) (payload[n] = payload[n] || []).push(f.value); }
          else if (f.type === 'radio') { if (f.checked) payload[n] = f.value; }
          else if (String(f.value).trim() !== '') payload[n] = f.value;
        });
        if (payload.teilnehmerzahl) payload.teilnehmerzahl = parseInt(payload.teilnehmerzahl, 10) || undefined;
        if (payload.teilnehmer)     payload.teilnehmer     = parseInt(payload.teilnehmer, 10) || undefined;

        var btn = form.querySelector('button[type="submit"]');
        var orig = btn ? btn.textContent : '';
        if (btn) { btn.disabled = true; btn.textContent = 'Wird gesendet …'; }
        if (status) { status.className = 'form-status'; status.textContent = ''; }

        // Newsletter separat (Opt-in), fire-and-forget
        var nl = form.querySelector('input[name="newsletter"]');
        if (nl && nl.checked) {
          var mail = (form.querySelector('[name="email"]') || {}).value || '';
          if (mail) {
            try {
              fetch(API + '/api/newsletter', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ org: ORG_LEAD, email: mail, quelle: QUELLE, website: '' })
              });
            } catch (err) {}
          }
        }

        var http = 0;
        fetch(API + '/api/' + endpoint, mitZeit({
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
        })).then(function (r) {
          http = r.status;
          return r.json().catch(function () { return {}; });
        }).then(function (res) {
          if (res && res.ok) {
            form.innerHTML =
              '<div class="form-success"><span class="form-success-ic">✓</span>' +
              '<h3>Danke — eure Anfrage ist da!</h3>' +
              '<p>Wir melden uns persönlich, in der Regel noch am selben Werktag.' +
              (res.ticket_id ? ' Eure Vorgangsnummer: <b>' + esc(res.ticket_id) + '</b>.' : '') + '</p>' +
              '<p class="muted">Dringend? Ruft uns an: <a href="tel:' + TEL_HREF + '">' + TEL + '</a></p></div>';
            form.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
          }
          var msg;
          if (http === 429 || (res && res.error === 'too_many_requests')) {
            msg = 'Es sind gerade sehr viele Anfragen eingegangen. Bitte in etwa einer Stunde erneut versuchen — oder direkt anrufen: ' + TEL + '.';
          } else if (res && res.error === 'invalid_input') {
            msg = 'Bitte prüft die Pflichtfelder und die E-Mail-Adresse.';
          } else {
            msg = 'Das hat leider nicht geklappt. Bitte erneut versuchen oder anrufen: ' + TEL + '.';
          }
          if (status) { status.className = 'form-status is-error'; status.textContent = msg; }
          if (btn) { btn.disabled = false; btn.textContent = orig; }
        }).catch(function () {
          if (status) {
            status.className = 'form-status is-error';
            status.textContent = 'Wir haben keine Antwort erhalten. Ihre Anfrage ist möglicherweise angekommen. Bitte prüfen Sie Ihr Postfach oder rufen Sie uns an, bevor Sie erneut senden. Telefon: ' + TEL + '.';
          }
          if (btn) { btn.disabled = false; btn.textContent = orig; }
        });
      });
    });
  }

  /* ---------- Buchungs-Zwischenhinweis (Marken-Wechsel abfedern) ----------
     Der Kurs wird vom Veranstalter (i. d. R. BWW) gebucht; dessen Buchungsseite
     hat ein anderes Erscheinungsbild. Statt wortlos auf eine andere Seite zu springen,
     benennt ein kurzer Hinweis den Veranstalter offen und führt dann weiter.
     Kleinster Eingriff, keine zweite Wahrheit: die buchungs_url (org des Veranstalters)
     bleibt unverändert; der Hinweis verschleiert NICHT, wer bucht. */
  function ensureBookModal() {
    if (document.getElementById('bkModal')) return;
    var d = document.createElement('div');
    d.className = 'modal-bd'; d.id = 'bkModal'; d.hidden = true;
    d.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="bkTitle">' +
        '<button type="button" class="modal-x" aria-label="Schließen">&times;</button>' +
        '<h3 id="bkTitle">Weiter zur Buchung</h3>' +
        '<p class="m-sub" id="bkSub"></p>' +
        '<p id="bkNote" style="margin:0 0 20px;font-size:var(--fs-base);color:var(--ink-2)"></p>' +
        '<a id="bkGo" class="btn primary block" rel="noopener" href="#">Weiter zur Buchung →</a>' +
        '<button type="button" class="btn ghost block bk-cancel" style="margin-top:10px">Abbrechen</button>' +
      '</div>';
    document.body.appendChild(d);
    function close() { d.hidden = true; }
    d.querySelector('.modal-x').addEventListener('click', close);
    d.querySelector('.bk-cancel').addEventListener('click', close);
    // Nach dem Weiterklick (öffnet die Buchungsseite per echtem Link) den Hinweis schließen.
    d.querySelector('#bkGo').addEventListener('click', function () { setTimeout(close, 0); });
    d.addEventListener('click', function (e) { if (e.target === d) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !d.hidden) close(); });
  }

  function wireBooking() {
    if (!BUCHUNG_HINWEIS) return;   // Flag AUS → direkter Sprung zur Buchung (altes Verhalten)
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a.termin-row') : null;
      if (!a || !a.getAttribute('href')) return;
      // Modifizierte Klicks (neuer Tab/Fenster gewollt) und Nicht-Linksklick: direkt durchlassen.
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      ensureBookModal();
      var m = document.getElementById('bkModal');
      var titel = a.getAttribute('data-titel') || 'Kurs';
      var datum = a.getAttribute('data-datum') || '';
      var vera  = a.getAttribute('data-veranstalter') || '';
      var go = m.querySelector('#bkGo');
      go.setAttribute('href', a.getAttribute('href'));
      go.textContent = (vera ? 'Weiter zur Buchung bei ' + vera : 'Weiter zur Buchung') + ' →';
      m.querySelector('#bkSub').textContent = titel + (datum ? ' — ' + datum : '');
      m.querySelector('#bkNote').textContent = vera
        ? 'Diesen Kurs veranstaltet ' + vera + '. Die Buchung läuft direkt beim Veranstalter — '
          + 'die Seite öffnet sich im selben Fenster und sieht daher anders aus als dieses Portal.'
        : 'Die Buchung läuft direkt beim Veranstalter des Kurses und öffnet sich im selben Fenster.';
      m.hidden = false;
      setTimeout(function () { go.focus(); }, 60);
    });
  }

  /* ---------- Warteliste für ausgebuchte Termine ---------- */
  function ensureModal() {
    if (document.getElementById('wlModal')) return;
    var d = document.createElement('div');
    d.className = 'modal-bd'; d.id = 'wlModal'; d.hidden = true;
    d.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="wlTitle">' +
        '<button type="button" class="modal-x" aria-label="Schließen">&times;</button>' +
        '<h3 id="wlTitle">Auf die Warteliste</h3>' +
        '<p class="m-sub" id="wlSub"></p>' +
        '<form data-api="warteliste">' +
          '<input type="hidden" name="termin" value="">' +
          '<div class="field"><label for="wlName">Name <span class="req">*</span></label>' +
            '<input id="wlName" name="name" required autocomplete="name"></div>' +
          '<div class="field"><label for="wlMail">E-Mail <span class="req">*</span></label>' +
            '<input id="wlMail" name="email" type="email" required autocomplete="email"></div>' +
          '<div class="field"><label for="wlTel">Telefon</label>' +
            '<input id="wlTel" name="telefon" type="tel" autocomplete="tel"></div>' +
          '<input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">' +
          '<button class="btn primary block" type="submit">Auf die Warteliste setzen</button>' +
          '<p class="form-status" aria-live="polite"></p>' +
          '<p class="form-note">Wir verwenden deine Angaben nur, um dich zu benachrichtigen, wenn ein Platz frei wird ' +
            '(Art. 6 Abs. 1 lit. b DSGVO). Mehr dazu in der <a href="/datenschutz/">Datenschutzerklärung</a>.</p>' +
        '</form>' +
      '</div>';
    document.body.appendChild(d);
    function close() { d.hidden = true; }
    d.querySelector('.modal-x').addEventListener('click', close);
    d.addEventListener('click', function (e) { if (e.target === d) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !d.hidden) close(); });
    wireForms(d); // nur das Formular im Modal anbinden
  }

  function wireWaitlist() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.wl-open') : null;
      if (!b) return;
      ensureModal();
      var m = document.getElementById('wlModal');
      m.querySelector('[name="termin"]').value = b.getAttribute('data-termin') || '';
      m.querySelector('#wlSub').textContent =
        (b.getAttribute('data-titel') || '') + ' — ' + (b.getAttribute('data-datum') || '') +
        '. Wir melden uns, sobald ein Platz frei wird oder ein Zusatztermin steht.';
      m.hidden = false;
      setTimeout(function () { var i = m.querySelector('#wlName'); if (i) i.focus(); }, 60);
    });
  }

  /* ---------- Kundenstimmen (optional; Bereich bleibt leer, wenn nichts da ist) ---------- */
  function initReviews() {
    var el = document.getElementById('bewertungen');
    if (!el) return;
    jget(API + '/api/bewertungen?org=' + encodeURIComponent(ORG_LEAD)).then(function (d) {
      var list = (d && d.bewertungen) || [];
      if (!list.length) { var s = el.closest('section'); if (s) s.remove(); return; }
      el.innerHTML = list.slice(0, 6).map(function (b) {
        var stars = '★★★★★'.slice(0, Math.max(1, Math.min(5, +b.sterne || 5)));
        return '<figure class="card"><div style="color:var(--accent);font-size:var(--fs-lead);letter-spacing:.08em">' + stars + '</div>' +
          '<blockquote style="margin:12px 0 14px;font-size:var(--fs-base);color:var(--ink-2)">' + esc(b.text || '') + '</blockquote>' +
          '<figcaption class="muted" style="font-size:var(--fs-text)">' + esc(b.name || 'Teilnehmer:in') +
          (b.ort ? ' · ' + esc(b.ort) : '') + '</figcaption></figure>';
      }).join('');
    }).catch(function () { var s = el.closest('section'); if (s) s.remove(); });
  }

  /* ---------- Start ---------- */
  function boot() { decorateLinks(); initTermine(); initCounters(); wireForms(); wireWaitlist(); wireBooking(); initReviews(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
