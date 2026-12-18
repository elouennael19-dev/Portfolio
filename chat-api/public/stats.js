// Tableau de bord des visites : lit /api/stats avec le mot de passe gardé dans ce navigateur.
// ?mock dans l'URL affiche des données inventées (pour tester la page sans base de données).
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var MOCK = new URLSearchParams(location.search).has("mock");
  var KEY = "stats-token";
  var days = 30;
  var last = null;
  var countries = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["fr"], { type: "region" }) : null;
  var EVENT_NAMES = { ask: "Question à Ask AI", resume: "Clic sur le CV", call: "Clic sur Book a call", email: "Clic sur l'email", linkedin: "Clic LinkedIn", github: "Clic GitHub" };
  var nf = new Intl.NumberFormat("fr-FR");

  function show(logged) {
    $("login").hidden = logged;
    $("dash").hidden = !logged;
    $("periods").hidden = !logged;
  }

  function mock(n) {
    var series = [];
    for (var i = n - 1; i >= 0; i--) {
      var d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
      var v = Math.round(4 + Math.random() * 14 + (i % 7 < 2 ? 8 : 0));
      series.push({ day: d, views: v, visitors: Math.max(1, Math.round(v * 0.6)) });
    }
    return {
      days: n, series: series, visitors: Math.round(n * 6),
      pages: { "/": n * 9, "/resume": n * 2 },
      referrers: { direct: n * 4, "www.linkedin.com": n * 3, "www.google.com": n * 2, "github.com": 3 },
      countries: { FR: n * 7, BE: 6, CH: 4, US: 3 },
      devices: { desktop: n * 5, mobile: n * 4 },
      events: { ask: n, resume: Math.round(n / 2), linkedin: 7, email: 3, call: 2 },
    };
  }

  function load() {
    var token = localStorage.getItem(KEY);
    if (!token && !MOCK) return show(false);
    show(true);
    if (MOCK) return render(mock(days));
    fetch("/api/stats?days=" + days, { headers: { Authorization: "Bearer " + token } })
      .then(function (r) {
        if (r.status === 401) { localStorage.removeItem(KEY); show(false); $("err").textContent = "Mot de passe incorrect."; return null; }
        if (r.status === 503) throw new Error("La base de données n'est pas encore reliée au projet Vercel.");
        if (!r.ok) throw new Error("Erreur " + r.status + ", réessaie dans un instant.");
        return r.json();
      })
      .then(function (data) { if (data) render(data); })
      .catch(function (e) { $("k-visitors").textContent = "!"; $("chart").textContent = e.message; });
  }

  function sum(obj) { return Object.keys(obj || {}).reduce(function (s, k) { return s + obj[k]; }, 0); }

  function render(data) {
    last = data;
    var views = data.series.reduce(function (s, d) { return s + d.views; }, 0);
    $("k-visitors").textContent = nf.format(data.visitors);
    $("k-views").textContent = nf.format(views);
    $("k-ask").textContent = nf.format((data.events || {}).ask || 0);
    $("k-call").textContent = nf.format((data.events || {}).call || 0);
    $("k-resume").textContent = nf.format(((data.pages || {})["/resume"] || 0));
    chart(data.series);
    list("t-referrers", data.referrers, function (k) { return k === "direct" ? "Direct / inconnu" : k.replace(/^www\./, ""); });
    list("t-countries", data.countries, function (k) { try { return countries && k !== "??" ? countries.of(k) : "Inconnu"; } catch (e) { return k; } });
    list("t-pages", data.pages, function (k) { return k === "/" ? "Accueil" : k === "/resume" ? "CV" : k; });
    list("t-devices", data.devices, function (k) { return k === "mobile" ? "Mobile" : "Ordinateur"; });
    list("t-events", data.events, function (k) { return EVENT_NAMES[k] || k; });
  }

  function list(id, obj, label) {
    var ol = $(id);
    ol.textContent = "";
    var keys = Object.keys(obj || {}).sort(function (a, b) { return obj[b] - obj[a]; }).slice(0, 8);
    if (!keys.length) {
      var li = document.createElement("li"); li.className = "empty"; li.textContent = "Rien pour l'instant";
      return ol.appendChild(li);
    }
    var total = sum(obj), max = obj[keys[0]];
    keys.forEach(function (k) {
      var li = document.createElement("li");
      li.style.setProperty("--w", (obj[k] / max * 100) + "%");
      var name = document.createElement("span"); name.textContent = label(k);
      var n = document.createElement("b"); n.textContent = nf.format(obj[k]) + " · " + Math.round(obj[k] / total * 100) + " %";
      li.append(name, n);
      ol.appendChild(li);
    });
  }

  var NS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function chart(series) {
    var box = $("chart");
    box.textContent = "";
    var W = Math.max(box.clientWidth, 300), H = 220, L = 32, B = 22;
    var svg = el("svg", { viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Pages vues et visiteurs par jour" }, box);
    var max = Math.max(4, Math.max.apply(null, series.map(function (d) { return d.views; })));
    var step = Math.ceil(max / 4);
    max = step * 4;
    var y = function (v) { return (H - B) - v / max * (H - B - 8); };
    for (var t = 0; t <= max; t += step) {
      el("line", { x1: L, x2: W, y1: y(t), y2: y(t), class: "grid-line" }, svg);
      el("text", { x: L - 6, y: y(t) + 4, "text-anchor": "end" }, svg).textContent = t;
    }
    var slot = (W - L) / series.length, bw = Math.max(1, slot * 0.7);
    var every = Math.ceil(series.length / 8);
    series.forEach(function (d, i) {
      var x = L + i * slot + (slot - bw) / 2;
      el("rect", { x: x, y: y(d.views), width: bw, height: (H - B) - y(d.views), class: "views" }, svg);
      el("rect", { x: x + bw * 0.25, y: y(d.visitors), width: bw * 0.5, height: (H - B) - y(d.visitors), class: "visitors" }, svg);
      var hit = el("rect", { x: L + i * slot, y: 0, width: slot, height: H - B, class: "hit" }, svg);
      el("title", {}, hit).textContent = new Date(d.day + "T12:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })
        + " : " + d.views + " pages vues, " + d.visitors + " visiteurs";
      if (i % every === 0) {
        el("text", { x: L + i * slot + slot / 2, y: H - 6, "text-anchor": "middle" }, svg).textContent =
          new Date(d.day + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
      }
    });
  }

  $("login").addEventListener("submit", function (e) {
    e.preventDefault();
    localStorage.setItem(KEY, $("pw").value.trim());
    $("err").textContent = "";
    load();
  });
  $("logout").addEventListener("click", function () { localStorage.removeItem(KEY); show(false); });
  $("periods").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-days]");
    if (!b) return;
    days = Number(b.dataset.days);
    document.querySelectorAll("#periods button").forEach(function (x) { x.classList.toggle("on", x === b); });
    load();
  });
  var resizeTimer;
  window.addEventListener("resize", function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(function () { if (last) chart(last.series); }, 200); });
  load();
})();
