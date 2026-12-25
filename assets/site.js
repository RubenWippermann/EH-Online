(function() {
    "use strict";
    // Fund WEB-EHO-6 #4: "js"-Klasse hier statt inline im <head> setzen — bleibt site.js aus
    // irgendeinem Grund aus (Fehler, Blocker), verstecken sich die .rv-Blöcke dann nie (Fallback
    // gilt nur für vorhandene JS-Läufe). Ohne diese Klasse zeigt die CSS-Regel .js .rv{opacity:0}
    // gar nicht erst, der Inhalt ist von Anfang an sichtbar.
    document.documentElement.className += " js";
    try {
        var saved = localStorage.getItem("ehd-theme");
        if (saved === "dark" || saved === "light") document.documentElement.setAttribute("data-theme", saved);
        else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) document.documentElement.setAttribute("data-theme", "dark");
    } catch (e) {}
    function toggleTheme() {
        var cur = document.documentElement.getAttribute("data-theme") || "light";
        var next = cur === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        try {
            localStorage.setItem("ehd-theme", next);
        } catch (e) {}
    }
    function initNav() {
        var btn = document.querySelector(".menu-toggle");
        if (btn) {
            btn.addEventListener("click", function() {
                var open = document.body.classList.toggle("menu-open");
                btn.setAttribute("aria-expanded", open ? "true" : "false");
                btn.setAttribute("aria-label", open ? "Menü schließen" : "Menü öffnen");
            });
            Array.prototype.forEach.call(document.querySelectorAll(".nav-links a"), function(a) {
                a.addEventListener("click", function() {
                    document.body.classList.remove("menu-open");
                    btn.setAttribute("aria-expanded", "false");
                });
            });
            document.addEventListener("keydown", function(e) {
                if (e.key === "Escape") {
                    document.body.classList.remove("menu-open");
                    btn.setAttribute("aria-expanded", "false");
                }
            });
        }
        var hdr = document.querySelector(".site-header");
        if (hdr) {
            var onScroll = function() {
                hdr.classList.toggle("is-stuck", window.scrollY > 6);
            };
            onScroll();
            window.addEventListener("scroll", onScroll, {
                passive: true
            });
        }
        Array.prototype.forEach.call(document.querySelectorAll("[data-theme-toggle]"), function(b) {
            b.addEventListener("click", toggleTheme);
        });
    }
    function zaehleStatistik(block) {
        var zahlen = block.querySelectorAll ? block.querySelectorAll(".stat b") : [];
        Array.prototype.forEach.call(zahlen, function(z) {
            var ziel = (z.textContent || "").trim();
            if (!/^\d{1,5}$/.test(ziel) || z.dataset.gezaehlt) return;
            z.dataset.gezaehlt = "1";
            var n = parseInt(ziel, 10), t0 = null;
            z.style.fontVariantNumeric = "tabular-nums";
            z.textContent = "0";
            function schritt(t) {
                if (t0 === null) t0 = t;
                var f = Math.min((t - t0) / 600, 1);
                z.textContent = String(Math.round(n * f));
                if (f < 1) requestAnimationFrame(schritt);
            }
            requestAnimationFrame(schritt);
        });
    }
    function initReveal() {
        var els = document.querySelectorAll(".rv");
        if (!els.length) return;
        if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            Array.prototype.forEach.call(els, function(el) {
                el.classList.add("in");
            });
            return;
        }
        var io = new IntersectionObserver(function(entries) {
            entries.forEach(function(en) {
                if (!en.isIntersecting) return;
                en.target.classList.add("in");
                zaehleStatistik(en.target);
                io.unobserve(en.target);
            });
        }, {
            rootMargin: "0px 0px -8% 0px",
            threshold: .06
        });
        Array.prototype.forEach.call(els, function(el, i) {
            el.style.transitionDelay = Math.min(i % 4, 3) * 70 + "ms";
            io.observe(el);
        });
        setTimeout(function() {
            Array.prototype.forEach.call(els, function(el) {
                if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add("in");
            });
        }, 800);
    }
    function initBilder() {
        // Bilder unterhalb des ersten Bildschirms blenden nach dem Laden kurz ein (nur opacity). Ohne diese Funktion
        // (JS aus, reduced motion, Fehler) bleibt jedes Bild sichtbar: versteckt wird erst mit html.a3-ready.
        if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        var imgs = document.querySelectorAll("img.illu[loading=lazy]");
        if (!imgs.length) return;
        var h = window.innerHeight || 800, list = [];
        Array.prototype.forEach.call(imgs, function(im) {
            if (im.complete && im.naturalWidth) return;
            if (im.getBoundingClientRect().top < h) return;
            im.classList.add("a3-img");
            var ok = function() { im.classList.add("a3-loaded"); };
            im.addEventListener("load", ok);
            im.addEventListener("error", ok);
            list.push(im);
        });
        if (!list.length) return;
        if (!("IntersectionObserver" in window)) {
            list.forEach(function(im) { im.classList.add("a3-loaded"); });
            return;
        }
        document.documentElement.classList.add("a3-ready");
        // Sicherheitsnetz: feuert load 3 s nach dem Sichtbarwerden nicht, wird das Bild trotzdem gezeigt.
        var io = new IntersectionObserver(function(es) {
            es.forEach(function(e) {
                if (!e.isIntersecting) return;
                io.unobserve(e.target);
                setTimeout(function() { e.target.classList.add("a3-loaded"); }, 3000);
            });
        });
        list.forEach(function(im) { io.observe(im); });
    }
    function initKoop() {
        var box = document.getElementById("koopHinweis");
        if (!box) return;
        var boxes = document.querySelectorAll('input[name="kurse"][data-traeger]');
        if (!boxes.length) return;
        function sync() {
            var bww = false;
            Array.prototype.forEach.call(boxes, function(b) {
                if (b.checked && b.getAttribute("data-traeger") === "bww") bww = true;
            });
            box.hidden = !bww;
        }
        Array.prototype.forEach.call(boxes, function(b) {
            b.addEventListener("change", sync);
        });
        sync();
    }
    function initYear() {
        var y = String((new Date).getFullYear());
        Array.prototype.forEach.call(document.querySelectorAll("[data-year]"), function(el) {
            el.textContent = y;
        });
    }
    function initAnchorFocus() {
        if (!location.hash) return;
        var t = document.getElementById(location.hash.slice(1));
        if (t) setTimeout(function() {
            t.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        }, 120);
    }
    function boot() {
        initNav();
        initReveal();
        initBilder();
        initKoop();
        initYear();
        initAnchorFocus();
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();

/* WA-054 (Web-Totalprüfung): Links, die in einem neuen Tab öffnen, für Screenreader ankündigen (auch dynamisch erzeugte Terminzeilen). */
(function () {
  var T = " (öffnet in neuem Tab)";
  function f() {
    var l = document.querySelectorAll('a[target="_blank"]:not([data-ext])');
    for (var i = 0; i < l.length; i++) {
      var a = l[i]; a.setAttribute("data-ext", "1");
      var tx = (a.textContent || "").toLowerCase(), al = (a.getAttribute("aria-label") || "").toLowerCase();
      if (tx.indexOf("neuem tab") > -1 || tx.indexOf("neuen tab") > -1 || tx.indexOf("neues fenster") > -1 || al.indexOf("neu") > -1) continue;
      var s = document.createElement("span"); s.className = "sr-only"; s.textContent = T; a.appendChild(s);
    }
  }
  f();
  if (window.MutationObserver && document.body) {
    var t; new MutationObserver(function () { clearTimeout(t); t = setTimeout(f, 150); }).observe(document.body, { childList: true, subtree: true });
  }
})();

;(function(){/* Keine Textwände (Ruben 11.12.): lange Absatzfolgen klappen unter „Mehr Infos“ ein; Text bleibt im HTML. */
function los(){var m=document.querySelector("main")||document.body;
if(/(agb|datenschutz|impressum|widerruf|barriere)/i.test(location.pathname)||m.__mehr)return;m.__mehr=1;
var st=document.createElement("style");st.textContent="details.mehr{margin:.25em 0 1em;text-align:inherit}details.mehr>summary{cursor:pointer;font-weight:600;min-height:44px;display:flex;align-items:center;gap:.4em;text-decoration:underline;text-underline-offset:3px}";document.head.appendChild(st);
function passt(e){return e&&/^(P|UL|OL|H3|H4|TABLE|BLOCKQUOTE)$/.test(e.tagName)&&!e.querySelector("input,button,select,textarea,img,[data-termine]")&&!/(^| )(btn|knopf|stand|status|btn-row)/.test(e.className)}
function w(e){return e.textContent.trim().split(/\s+/).length}
m.querySelectorAll("h2").forEach(function(h){if(h.closest("details,form,nav,footer,aside,[role=dialog]"))return;
var r=[],e=h.nextElementSibling;while(passt(e)){r.push(e);e=e.nextElementSibling}
/* T-1934: unter der Überschrift bleibt immer der erste Inhalt sichtbar (Zwischenüberschriften und kurze Einleitungen zählen nicht allein); nur Listen über 120 Wörter klappen ganz ein und sagen, was dahinter steckt. */
var start=0,sicht=0;while(start<r.length&&(sicht<15||/^H/.test(r[start-1].tagName))){if(!/^H/.test(r[start].tagName))sicht+=w(r[start]);start++}
var lang=r.length&&/^(UL|OL)$/.test(r[0].tagName)&&w(r[0])>120;if(lang)start=0;
var rest=r.slice(start),n=rest.reduce(function(s,x){return s+w(x)},0);if(n<60)return;
var d=document.createElement("details"),s=document.createElement("summary");d.className="mehr";s.textContent=lang?"Alle "+r[0].children.length+" Punkte anzeigen":"Mehr Infos";d.appendChild(s);h.parentNode.insertBefore(d,rest[0]);rest.forEach(function(x){d.appendChild(x)})});
function auf(){var t=location.hash&&document.getElementById(location.hash.slice(1));var d=t&&t.closest("details.mehr");if(d){d.open=true;t.scrollIntoView()}}
auf();addEventListener("hashchange",auf);addEventListener("beforeprint",function(){document.querySelectorAll("details.mehr").forEach(function(d){d.open=true})})}
document.readyState==="loading"?document.addEventListener("DOMContentLoaded",los):los()})();
