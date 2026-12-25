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
        var fehlt = knopf.getBoundingClientRect().bottom + 16 - window.innerHeight;
        if (fehlt > 0) window.scrollBy({ top: fehlt, behavior: window.matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" });
      }, 30);
    });
  });
  if (leiste && window.IntersectionObserver) new IntersectionObserver(function (e) {
    leiste.classList.toggle("zeigen", !e[0].isIntersecting);
  }).observe(lage);
})();
