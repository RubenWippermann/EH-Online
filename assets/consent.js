/* erstehilfekurse.online — Cookie-Consent (essenziell vs. Marketing).
   Marketing-/Werbeskripte werden erst NACH ausdrücklicher Einwilligung geladen.
   Speicherung: localStorage + 1st-party-Cookie (12 Monate). */
(function () {
  'use strict';

  var KEY = 'ehk-consent';          // 'accept' | 'reject'
  var MAXAGE = 60 * 60 * 24 * 365;  // 12 Monate

  function get() {
    try { return localStorage.getItem(KEY); } catch (e) {}
    var m = /(?:^|;\s*)ehk_consent=([^;]+)/.exec(document.cookie);
    return m ? decodeURIComponent(m[1]) : null;
  }

  function set(v) {
    try { localStorage.setItem(KEY, v); } catch (e) {}
    document.cookie = 'ehk_consent=' + encodeURIComponent(v) + ';max-age=' + MAXAGE +
      ';path=/;samesite=lax';
  }

  var banner = document.querySelector('[data-cc-banner]');

  /* Die Leiste liegt fixiert am unteren Rand; solange sie sichtbar ist, bekommt der body ein
     padding-bottom in Leistenhoehe, damit die letzten Footer-Links nicht verdeckt werden. */
  var ccRO = null;
  function ccPad() {
    if (!banner || banner.hidden) return;
    document.body.style.paddingBottom = Math.max(0, Math.ceil(window.innerHeight - banner.getBoundingClientRect().top)) + 'px';
  }
  function openBanner() {
    if (!banner) return;
    banner.hidden = false; document.body.classList.add('cc-open'); ccPad();
    window.addEventListener('resize', ccPad);
    if (window.ResizeObserver && !ccRO) { ccRO = new ResizeObserver(ccPad); ccRO.observe(banner); }
  }
  function closeBanner() {
    if (!banner) return;
    banner.hidden = true; document.body.classList.remove('cc-open');
    document.body.style.paddingBottom = '';
    window.removeEventListener('resize', ccPad);
    if (ccRO) { ccRO.disconnect(); ccRO = null; }
  }

  /* Anzeigenkasten bleibt auf 0 px zusammengeklappt, bis Google die Anzeige tatsaechlich
     ausliefert (data-ad-status="filled" am <ins>); sonst entstand nach der Einwilligung eine
     leere, auf dem Handy bis ~1000 px hohe Luecke. Die Breite bleibt erhalten, damit Google
     die Anzeigengroesse berechnen kann (display:none wuerde die Auslieferung verhindern). */
  function collapseUntilFilled(el) {
    var ins = el.querySelector('ins.adsbygoogle');
    if (!ins) return;
    /* Umgebende Section nur mitzuklappen, wenn der Kasten ihr einziger Inhalt ist
       (network_ad_slot: section > .wrap > .ad-net); die In-Article-Anzeige steht mitten
       im Artikeltext und darf dessen Section nicht beruehren. */
    var wrap = el.parentElement, section = wrap && wrap.parentElement;
    if (!(section && section.classList.contains('section') && wrap.classList.contains('wrap') &&
          wrap.children.length === 1 && section.children.length === 1)) section = null;
    function set(filled) {
      el.classList.toggle('ad-empty', !filled);
      if (section) section.classList.toggle('ad-empty', !filled);
    }
    set(ins.getAttribute('data-ad-status') === 'filled');
    if (window.MutationObserver) {
      new MutationObserver(function () {
        set(ins.getAttribute('data-ad-status') === 'filled');
      }).observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
    }
  }

  /* Zweiter Anzeigenplatz am Seitenende (Ruben 07.12.2026: mehr Werbung auf Unterseiten).
     Nur Unterseiten mit genau einem Platz und genug Text; gleicher Anzeigenblock wie oben. */
  function zweiterPlatz() {
    if (location.pathname === '/' || location.pathname === '/index.html') return;
    var main = document.querySelector('main');
    var alle = document.querySelectorAll('[data-ad-consent]');
    if (!main || alle.length !== 1 || main.textContent.length < 3000) return;
    var alt = alle[0].querySelector('ins.adsbygoogle');
    if (!alt) return;
    var section = document.createElement('section');
    section.className = 'section';
    var wrap = document.createElement('div');
    wrap.className = 'wrap';
    var box = document.createElement('div');
    box.className = 'ad-net';
    box.setAttribute('data-ad-consent', '');
    var label = document.createElement('span');
    label.className = 'ad-label';
    label.textContent = 'Anzeige';
    var ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.style.display = 'block';
    ['data-ad-client', 'data-ad-slot', 'data-ad-format', 'data-full-width-responsive'].forEach(function (a) {
      if (alt.hasAttribute(a)) ins.setAttribute(a, alt.getAttribute(a));
    });
    box.appendChild(label);
    box.appendChild(ins);
    wrap.appendChild(box);
    section.appendChild(wrap);
    main.appendChild(section);
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  }

  /* Marketing freischalten. AdSense ist seit 31.08. anwaltlich freigegeben (AD_NETWORK_AKTIV) —
     das SDK-Skript wird deshalb hier NACH Opt-in nachgeladen, nie vorher, nie fest im <head>.
     Client-ID kommt aus dem bereits vorhandenen data-ad-client der Anzeigenplätze (network_ad_slot
     in build.py), nicht doppelt hier hinterlegt — kein Widerspruch möglich, falls sich die
     Publisher-ID mal ändert. Fund 01.09.: das SDK-Skript fehlte komplett, <ins>-Boxen standen
     leer/inert im HTML, obwohl AD_NETWORK_AKTIV=True war. */
  function enableMarketing() {
    zweiterPlatz();
    document.documentElement.setAttribute('data-consent', 'marketing');
    var slots = document.querySelectorAll('[data-ad-consent]');
    Array.prototype.forEach.call(slots, function (el) {
      el.classList.add('consented');
      collapseUntilFilled(el);
    });
    if (slots.length && !document.querySelector('script[data-adsense-sdk]')) {
      var ins = document.querySelector('ins.adsbygoogle[data-ad-client]');
      var client = ins && ins.getAttribute('data-ad-client');
      if (client) {
        var s = document.createElement('script');
        s.async = true;
        s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(client);
        s.crossOrigin = 'anonymous';
        s.setAttribute('data-adsense-sdk', '1');
        document.head.appendChild(s);
      }
    }
  }

  function apply(v) {
    if (v === 'accept') enableMarketing();
    else document.documentElement.setAttribute('data-consent', 'essential');
  }

  function choose(v) { set(v); apply(v); closeBanner(); }

  /* Google-Einwilligungsmeldung (html[data-cmp="google"], nur wenn GOOGLE_CONSENT_TAG in data.py gesetzt).
     Google übernimmt Abfrage und Speicherung; Werbung wird erst freigeschaltet, wenn der TCF-String
     Zweck 1 und den Anbieter Google (ID 755) bestätigt. Der eigene Banner bleibt Rückfall: er öffnet nur,
     wenn window.__tcfapi nach 4 s fehlt (z. B. Werbeblocker). */
  var GOOGLE_VENDOR = 755;
  var cmpGoogle = document.documentElement.getAttribute('data-cmp') === 'google';

  function tcfGranted(d) {
    if (d && d.gdprApplies === false) return true;
    return !!(d && d.purpose && d.purpose.consents && d.purpose.consents[1] &&
      d.vendor && d.vendor.consents && d.vendor.consents[GOOGLE_VENDOR]);
  }

  function bootGoogle() {
    var t0 = Date.now(), done = false;
    function fallback() {
      if (done) return;
      done = true;
      var cur = get();
      if (cur === 'accept' || cur === 'reject') apply(cur); else openBanner();
    }
    (function wait() {
      if (typeof window.__tcfapi === 'function') {
        done = true;
        window.__tcfapi('addEventListener', 2, function (d, ok) {
          if (!ok || !d) return;
          if (d.eventStatus === 'tcloaded' || d.eventStatus === 'useractioncomplete') {
            if (tcfGranted(d)) enableMarketing();
            else document.documentElement.setAttribute('data-consent', 'essential');
          }
        });
      } else if (Date.now() - t0 > 4000) fallback();
      else setTimeout(wait, 200);
    })();
    Array.prototype.forEach.call(document.querySelectorAll('[data-cookie-settings]'), function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        if (window.googlefc && window.googlefc.callbackQueue) {
          window.googlefc.callbackQueue.push({ 'CONSENT_API_READY': function () {
            if (typeof window.googlefc.showRevocationMessage === 'function') window.googlefc.showRevocationMessage();
          } });
        } else openBanner();
      });
    });
    if (banner) {
      var a = banner.querySelector('[data-cc="accept"]');
      var r = banner.querySelector('[data-cc="reject"]');
      if (a) a.addEventListener('click', function () { choose('accept'); });
      if (r) r.addEventListener('click', function () { choose('reject'); });
    }
  }

  function boot() {
    if (cmpGoogle) { bootGoogle(); return; }
    if (banner) {
      var a = banner.querySelector('[data-cc="accept"]');
      var r = banner.querySelector('[data-cc="reject"]');
      if (a) a.addEventListener('click', function () { choose('accept'); });
      if (r) r.addEventListener('click', function () { choose('reject'); });
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-cookie-settings]'), function (b) {
      b.addEventListener('click', function (e) { e.preventDefault(); openBanner(); });
    });

    var cur = get();
    if (cur === 'accept' || cur === 'reject') { apply(cur); }
    else { openBanner(); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
