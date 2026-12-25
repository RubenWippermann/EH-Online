/* Startseite: Die Auswahl selbst läuft ohne JavaScript (Radiofelder + CSS). Hier nur Beiwerk:
   Antwort ins Bild holen, wenn sie nach der Wahl außerhalb liegt, und die Fußleiste erst nach der Auswahl zeigen. */
(function () {
  "use strict";
  var lage = document.getElementById("anlass"), ant = document.getElementById("antwort"), leiste = document.querySelector(".sticky-cta");
  if (!lage || !ant) return;
  Array.prototype.forEach.call(lage.querySelectorAll(".wahl label"), function (l) {
    l.addEventListener("click", function () {
      setTimeout(function () {
        var knopf = ant.querySelector(".a:not([hidden]) .btn");
        Array.prototype.some.call(ant.querySelectorAll(".a .btn"), function (b) { if (b.offsetParent) { knopf = b; return true; } });
        if (!knopf) return;
        /* Ist der Knopf nach der Wahl nicht zu sehen (kleine Bildschirme), rückt die Zeichnung unter die Kopfzeile;
           passt die Antwort dann noch nicht darunter, die Binde. So stehen Kurs, Preis und Knopf in einem Bild. */
        var oben = function (e) { return e ? e.getBoundingClientRect().top - kopf - 8 : 0; };
        var kopf = document.querySelector(".site-header").offsetHeight, cc = document.querySelector("[data-cc-banner]");
        var fehlt = knopf.getBoundingClientRect().bottom + 16 - window.innerHeight + (cc && !cc.hidden ? cc.offsetHeight : 0);
        if (fehlt <= 0) return;
        var weg = Math.max(fehlt, oben(lage.querySelector(".szene")));
        if (weg > oben(lage.querySelector(".bahn"))) weg = oben(lage.querySelector(".bahn"));
        window.scrollBy({ top: weg, behavior: window.matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
      }, 30);
    });
  });
  if (leiste && window.IntersectionObserver) new IntersectionObserver(function (e) {
    leiste.classList.toggle("zeigen", !e[0].isIntersecting);
  }).observe(lage);
})();
