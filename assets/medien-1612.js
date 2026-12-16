/* medien-16-12: Videos starten automatisch, sobald sichtbar; bei reduzierter Bewegung bleibt das Poster. */
(function(){function mvStart(){var vs=document.querySelectorAll("video.mv:not([data-mv])");if(!vs.length)return;
var ruhig=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
function lade(v){if(v.dataset.geladen)return;v.dataset.geladen="1";v.querySelectorAll("source[data-src]").forEach(function(s){s.src=s.dataset.src});v.load();}
vs.forEach(function(v){v.setAttribute("data-mv","1");if(ruhig){v.removeAttribute("autoplay");return;}
if(!("IntersectionObserver" in window)){lade(v);v.play().catch(function(){});return;}
new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){lade(v);var p=v.play();if(p)p.catch(function(){})}else if(!v.paused)v.pause();})},{rootMargin:"200px 0px"}).observe(v);});}
mvStart();})();
