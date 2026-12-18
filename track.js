// Statistiques de visite (sans cookie) : envoie la page vue et quelques clics au compteur Vercel.
// Pour ne pas compter tes propres visites : ouvre une fois le site avec ?notrack (et ?track pour réactiver).
(function () {
  var HIT = "https://portfolio-chat-api-ashy.vercel.app/api/hit";
  var q = new URLSearchParams(location.search);
  try {
    if (q.has("notrack")) localStorage.setItem("notrack", "1");
    if (q.has("track")) localStorage.removeItem("notrack");
    if (localStorage.getItem("notrack")) return;
  } catch (e) { /* stockage bloqué : on compte quand même */ }
  if (!/\.github\.io$/.test(location.hostname) || !navigator.sendBeacon) return;

  function send(data) {
    navigator.sendBeacon(HIT, new Blob([JSON.stringify(data)], { type: "text/plain" }));
  }

  var path = location.pathname.replace(/^\/Portfolio/i, "").replace(/(index)?\.html$/, "") || "/";
  var ref = "";
  try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) {}
  if (ref === location.hostname) ref = "";
  send({ t: "view", p: path, r: ref });

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var href = a.getAttribute("href");
    var n = /^mailto:/.test(href) ? "email" : /calendar\.notion\.com\/meet\//.test(href) ? "call" : /linkedin\.com\/in\//.test(href) ? "linkedin" : /github\.com\//.test(href) ? "github" : "";
    if (n) send({ t: "event", n: n });
  });
})();
