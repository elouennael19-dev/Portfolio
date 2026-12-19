// Année dans le footer
document.getElementById("year").textContent = new Date().getFullYear();

// Âge calculé à partir de la date de naissance (version 30 secondes)
(function age() {
  const el = document.getElementById("age");
  if (!el) return;
  const b = new Date(el.dataset.birth), now = new Date();
  let a = now.getFullYear() - b.getFullYear();
  if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) a--;
  el.textContent = a;
})();

// Menu mobile
const toggle = document.querySelector(".nav__toggle");
const menu = document.getElementById("nav-menu");

toggle.addEventListener("click", () => {
  const open = menu.classList.toggle("is-open");
  toggle.setAttribute("aria-expanded", open);
  toggle.textContent = open ? "[ close ]" : "[ menu ]";
});

menu.querySelectorAll("a").forEach((link) =>
  link.addEventListener("click", () => {
    menu.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", false);
    toggle.textContent = "[ menu ]";
  })
);

// Apparition des sections au scroll
const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.15 }
);

document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));


// Globe des études (d3, projection orthographique)
(function initGlobe() {
  const svgEl = document.getElementById("globe");
  if (!svgEl || !window.d3 || !window.topojson) return;

  const size = 600;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const buttons = [...document.querySelectorAll(".study")];
  const places = buttons.map((b) => ({
    btn: b,
    name: b.querySelector(".study__name").textContent,
    coords: "online" in b.dataset ? null : [+b.dataset.lon, +b.dataset.lat],
    flag: b.dataset.flag,
  }));

  const projection = d3.geoOrthographic()
    .scale(size / 2 - 12)
    .translate([size / 2, size / 2])
    .clipAngle(90)
    .rotate([4.49, -30]);
  const path = d3.geoPath(projection);
  const svg = d3.select(svgEl);

  // dégradé radial pour un effet de volume
  const grad = svg.append("defs").append("radialGradient")
    .attr("id", "globe-shade").attr("cx", "38%").attr("cy", "32%").attr("r", "70%");
  grad.append("stop").attr("offset", "0%").attr("stop-color", "#ffffff");
  grad.append("stop").attr("offset", "70%").attr("stop-color", "#f1f3f6");
  grad.append("stop").attr("offset", "100%").attr("stop-color", "#e2e6eb");

  svg.append("path").datum({ type: "Sphere" }).attr("class", "globe__sphere");
  // version « en ligne » (DataCamp) : sphère noire, continents dessinés en points verts
  svg.append("path").datum(d3.geoGraticule10()).attr("class", "globe__grat");
  const land = svg.append("path").attr("class", "globe__land");   // tous les pays en un seul tracé : plus fluide
  // les points sont dessinés sur un canvas posé sur le SVG : bien plus léger à animer
  const dotCanvas = document.createElement("canvas");
  dotCanvas.className = "globe__dots";
  svgEl.after(dotCanvas);
  const dctx = dotCanvas.getContext("2d");
  let dotPts = null;        // [lon, lat] des points sur les terres
  let blend = 0;            // 0 = Terre claire, 1 = globe noir à points

  // les 6 cours DataCamp terminés, lus dans la liste (« Python » + « Introduction »…)
  const courses = [...document.querySelectorAll(".courses__row")].flatMap((row) => {
    const topic = row.querySelector(".courses__topic").textContent.trim();
    return row.lastElementChild.textContent.split("·").map((c) => `${topic} · ${c.trim()}`);
  });
  const sats = courses.map((name, i) => ({ name, a0: (i / courses.length) * 2 * Math.PI, x: 0, y: 0, front: true }));
  let hoverSat = -1;
  svg.append("path").datum({ type: "Sphere" }).attr("class", "globe__outline");

  const pins = svg.append("g").selectAll("g").data(places.filter((p) => p.coords)).join("g")
    .attr("class", "pin")
    .on("click", (_, d) => select(d));
  pins.append("circle").attr("class", "pin__pulse").attr("r", 6);
  pins.append("circle").attr("class", "pin__dot").attr("r", 2.5);
  // petit drapeau planté sur le lieu : mât + drapeau 16×11
  pins.append("line").attr("class", "pin__pole").attr("x1", 0).attr("y1", 0).attr("x2", 0).attr("y2", -19);
  const flag = pins.append("g").attr("class", "pin__flag").attr("transform", "translate(0.5,-19)");
  flag.each(function (d) { drawFlag(d3.select(this), d.flag); });
  flag.append("rect").attr("class", "pin__flag-edge").attr("width", 16).attr("height", 11);
  pins.append("text").attr("class", "pin__label").attr("x", 20).attr("y", -11).text((d) => d.name);

  function drawFlag(g, code) {
    const r = (x, y, w, h, fill) => g.append("rect").attr("x", x).attr("y", y).attr("width", w).attr("height", h).attr("fill", fill);
    if (code === "fr") {
      r(0, 0, 5.34, 11, "#0055a4"); r(5.33, 0, 5.34, 11, "#fff"); r(10.66, 0, 5.34, 11, "#ef4135");
    } else if (code === "sg") {
      r(0, 0, 16, 5.5, "#ef3340"); r(0, 5.5, 16, 5.5, "#fff");
      g.append("circle").attr("cx", 3.6).attr("cy", 2.75).attr("r", 1.9).attr("fill", "#fff");
      g.append("circle").attr("cx", 4.3).attr("cy", 2.75).attr("r", 1.7).attr("fill", "#ef3340");
    } else if (code === "us") {
      r(0, 0, 16, 11, "#fff");
      for (let i = 0; i < 7; i += 2) r(0, i * (11 / 7), 16, 11 / 7, "#b22234");
      r(0, 0, 7, 11 * 4 / 7, "#3c3b6e");
    }
  }

  function render() {
    svg.selectAll(".globe__sphere, .globe__grat, .globe__outline").attr("d", path);
    if (blend < 1) land.attr("d", path);
    if (blend > 0) drawDots();
    const r = projection.rotate();
    const center = [-r[0], -r[1]];
    pins
      .attr("transform", (d) => `translate(${projection(d.coords)})`)
      .style("display", (d) => (d3.geoDistance(d.coords, center) > Math.PI / 2 ? "none" : null));
    // étiquette à gauche du drapeau quand le lieu est près du bord droit (sinon elle est coupée)
    pins.select(".pin__label").each(function (d) {
      const left = projection(d.coords)[0] > size * 0.62;
      d3.select(this).attr("x", left ? -4 : 20).attr("text-anchor", left ? "end" : "start");
    });
  }

  let auto = !reduceMotion;
  let tween = null;

  function select(place) {
    auto = false;
    buttons.forEach((b) => {
      const on = b === place.btn;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on);
    });
    pins.classed("is-active", (d) => d === place);
    // cours en ligne : la Terre fait un tour rapide et devient un globe noir à points verts
    if (!place.coords) { goDigital(); return; }
    const startBlend = blend;
    const from = projection.rotate();
    // plus court chemin en longitude : jamais de tour à l'envers pour « dévisser » un tour déjà fait
    from[0] = ((from[0] % 360) + 540) % 360 - 180;
    let lon = -place.coords[0];
    lon = from[0] + ((((lon - from[0]) % 360) + 540) % 360 - 180);
    const to = [lon, -place.coords[1] * 0.8];
    const interp = d3.interpolate(from, to);
    if (tween) tween.stop();
    if (reduceMotion) { projection.rotate(to); render(); return; }
    if (reduceMotion) { setBlend(0); }
    tween = d3.timer((t) => {
      const k = Math.min(1, t / 1200);
      if (startBlend > 0) setBlend(startBlend * (1 - ramp(k, 0, 0.45)));
      projection.rotate(interp(d3.easeCubicInOut(k)));
      render();
      if (k === 1) tween.stop();
    });
  }

  const ramp = (k, a, b) => { const x = Math.min(1, Math.max(0, (k - a) / (b - a))); return x * x * (3 - 2 * x); };

  // fondu entre les deux globes, piloté image par image par la rotation (pas de transition CSS)
  function setBlend(b) {
    blend = b;
    dotCanvas.style.opacity = b;
    land.style("opacity", 1 - b);
    pins.style("opacity", 1 - b).style("pointer-events", b > 0.5 ? "none" : null);
    svgEl.classList.toggle("is-digital", b > 0.5);
  }

  function drawDots() {
    if (!dotPts) return;
    const dpr = window.devicePixelRatio || 1;
    const css = svgEl.clientWidth;
    if (dotCanvas.width !== Math.round(css * dpr)) {
      dotCanvas.width = dotCanvas.height = Math.round(css * dpr);
    }
    const k = (css * dpr) / size;
    dctx.setTransform(1, 0, 0, 1, 0, 0);
    dctx.clearRect(0, 0, dotCanvas.width, dotCanvas.height);
    dctx.setTransform(k, 0, 0, k, 0, 0);
    dctx.fillStyle = GREEN;
    const r = projection.rotate();
    const center = [-r[0], -r[1]];
    for (const p of dotPts) {
      const d = d3.geoDistance(p, center);
      if (d > Math.PI / 2) continue;
      const c = Math.cos(d);                 // 1 au centre, 0 au bord
      const [x, y] = projection(p);
      dctx.globalAlpha = 0.25 + 0.75 * c;    // les points s'estompent vers le bord : effet de volume
      dctx.beginPath();
      dctx.arc(x, y, 0.8 + 0.6 * c, 0, 2 * Math.PI);
      dctx.fill();
    }
    drawOrbit(k);
  }

  // orbite inclinée autour du globe : un satellite par cours terminé
  const TILT = 0.38, ROLL = -0.21;        // inclinaison vue d'au-dessus, légère bascule
  const GREEN = "#0a8a3c";                // vert foncé : lisible sur le globe clair
  function orbitPoint(a, R) {
    const x = R * Math.cos(a), z = R * Math.sin(a);
    const y1 = -z * Math.sin(TILT), z1 = z * Math.cos(TILT);
    return [
      size / 2 + x * Math.cos(ROLL) - y1 * Math.sin(ROLL),
      size / 2 + x * Math.sin(ROLL) + y1 * Math.cos(ROLL),
      z1,
    ];
  }
  function drawOrbit(k) {
    const R = projection.scale();
    const Ro = R * (1 + 0.035 * ramp(blend, 0.5, 1)); // anneau au ras du globe : le globe garde sa taille
    const hidden = (x, y, z) => z < 0 && Math.hypot(x - size / 2, y - size / 2) < R;
    // anneau : plus marqué devant, caché derrière la planète
    dctx.lineWidth = 0.8;
    dctx.strokeStyle = GREEN;
    for (let i = 0; i < 180; i++) {
      const p = orbitPoint((i / 180) * 2 * Math.PI, Ro), q = orbitPoint(((i + 1) / 180) * 2 * Math.PI, Ro);
      if (hidden(...p)) continue;
      dctx.globalAlpha = p[2] >= 0 ? 0.45 : 0.18;
      dctx.beginPath(); dctx.moveTo(p[0], p[1]); dctx.lineTo(q[0], q[1]); dctx.stroke();
    }
    const t = performance.now() / 1000;
    sats.forEach((s, i) => {
      const [x, y, z] = orbitPoint(s.a0 + t * 0.22, Ro);
      s.x = x * k / (window.devicePixelRatio || 1); s.y = y * k / (window.devicePixelRatio || 1);
      // fondu progressif quand le satellite passe derrière la planète (plus de coupure nette)
      s.vis = z >= 0 ? 1 : ramp(Math.hypot(x - size / 2, y - size / 2), R, R + 28);
      s.front = s.vis > 0.05; s.z = z;
      if (s.vis <= 0) return;
      const depth = 0.55 + 0.45 * (z / Ro + 1) / 2;    // plus gros et plus vif devant
      dctx.globalAlpha = 0.25 * depth * s.vis;
      dctx.fillStyle = GREEN;
      dctx.beginPath(); dctx.arc(x, y, (i === hoverSat ? 9 : 6) * depth, 0, 2 * Math.PI); dctx.fill();
      dctx.globalAlpha = depth * s.vis;
      dctx.beginPath(); dctx.arc(x, y, 3 * depth, 0, 2 * Math.PI); dctx.fill();
    });
    // nom de chaque cours au-dessus de son satellite, toujours visible (le plus proche dessiné en dernier)
    const dprK = (window.devicePixelRatio || 1) / k;
    dctx.font = "500 10px 'Roboto Mono', monospace";
    dctx.textBaseline = "middle";
    sats.filter((s) => s.vis > 0).sort((a, b) => a.z - b.z).forEach((s) => {
      const x = s.x * dprK, y = s.y * dprK;
      const depth = 0.55 + 0.45 * (s.z / Ro + 1) / 2;
      const label = s.name.toUpperCase();
      const w = dctx.measureText(label).width + 12;
      const lx = Math.min(Math.max(x - w / 2, 2), size - w - 2), ly = y - 28;
      dctx.globalAlpha = (sats.indexOf(s) === hoverSat ? 1 : 0.6 + 0.4 * depth) * s.vis * s.vis * ramp(blend, 0.6, 1);
      dctx.fillStyle = "#0b0b0b";
      dctx.beginPath(); dctx.roundRect(lx, ly, w, 18, 3); dctx.fill();
      dctx.strokeStyle = GREEN; dctx.lineWidth = 1; dctx.stroke();
      dctx.fillStyle = "#03ef62";
      dctx.fillText(label, lx + 6, ly + 9.5);
    });
  }

  // survol des satellites (et toucher sur mobile) : affiche le nom du cours
  function pickSat(e) {
    if (blend < 1) { hoverSat = -1; return; }
    const r = dotCanvas.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = -1, bestD = 18;
    sats.forEach((s, i) => {
      const d = Math.hypot(s.x - mx, s.y - my);
      if (s.front && d < bestD) { best = i; bestD = d; }
    });
    hoverSat = best;
    svgEl.parentElement.style.cursor = best >= 0 ? "pointer" : "";
  }
  svgEl.parentElement.addEventListener("pointermove", pickSat);
  svgEl.parentElement.addEventListener("pointerdown", pickSat);
  svgEl.parentElement.addEventListener("pointerleave", () => { hoverSat = -1; });

  function goDigital() {
    if (tween) tween.stop();
    buildDots();
    if (reduceMotion) { setBlend(1); render(); return; }
    const from = projection.rotate();
    const to = [from[0] + 360, -18];   // même sens que la rotation lente qui suit
    const interp = d3.interpolate(from, to);
    const startBlend = blend;
    tween = d3.timer((t) => {
      const k = Math.min(1, t / 1600);
      // la bascule se fait pendant le tour, quand la Terre va le plus vite
      setBlend(startBlend + (1 - startBlend) * ramp(k, 0.2, 0.6));
      projection.rotate(interp(d3.easeSinInOut(k)));
      render();
      if (k === 1) { tween.stop(); tween = null; auto = true; }
    });
  }

  // grille de points régulière (même espacement à toutes les latitudes), gardée sur les terres.
  // Les terres sont dessinées une fois sur un petit canvas (carte plate) : tester un pixel
  // est instantané, contrairement à d3.geoContains sur chaque point.
  let world = null;
  function buildDots() {
    if (dotPts || !world) return;
    const W = 1440, H = 720;
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    const flat = d3.geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]);
    ctx.beginPath();
    d3.geoPath(flat, ctx)(topojson.merge(world, world.objects.countries.geometries));
    ctx.fill();
    const px = ctx.getImageData(0, 0, W, H).data;
    const pts = [];
    const step = 2.4;
    for (let lat = -58; lat <= 84; lat += step) {
      const dLon = step / Math.cos(lat * Math.PI / 180);
      for (let lon = -180; lon < 180; lon += dLon) {
        const [x, y] = flat([lon, lat]);
        if (px[(Math.floor(y) * W + Math.floor(x)) * 4 + 3] > 127) pts.push([lon, lat]);
      }
    }
    dotPts = pts;
  }

  buttons.forEach((b, i) => b.addEventListener("click", () => select(places[i])));
  // survol (souris uniquement) : ouvre le détail sans avoir à cliquer
  if (window.matchMedia("(hover: hover)").matches) {
    buttons.forEach((b, i) => b.addEventListener("mouseenter", () => {
      if (!b.classList.contains("is-active")) select(places[i]);
    }));
  }

  // rotation à la souris / au doigt
  svg.call(d3.drag().on("start", () => { auto = false; if (tween) tween.stop(); })
    .on("drag", (e) => {
      const r = projection.rotate();
      const k = 75 / projection.scale();
      projection.rotate([r[0] + e.dx * k, Math.max(-80, Math.min(80, r[1] - e.dy * k))]);
      render();
    }));

  // rotation lente tant que personne n'a touché au globe (seulement quand visible)
  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(svgEl);
  d3.timer(() => {
    if (!visible) return;
    if (auto) {
      const r = projection.rotate();
      projection.rotate([r[0] + 0.08, r[1]]);
      render();
    } else if (blend > 0) drawDots();   // les satellites continuent d'orbiter
  });

  // carte du monde servie par le site (plus de dépendance au CDN) ; repli sur le CDN si le fichier local manque
  d3.json("assets/data/countries-110m.json")
    .catch(() => d3.json("https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json"))
    .then((w) => {
    world = w;
    (window.requestIdleCallback || setTimeout)(buildDots);   // prêt avant le premier clic
    const features = topojson.feature(world, world.objects.countries).features;
    land.datum({ type: "FeatureCollection", features });
    render();
  });

  pins.classed("is-active", (d) => d === places[0]);
  render();
})();

// Projets : vue Board (Kanban) ou vues galerie filtrées par thème
(function projectViews() {
  const tabs = document.querySelectorAll(".notion__views [data-view]");
  const board = document.getElementById("view-board");
  const gallery = document.getElementById("view-gallery");
  tabs.forEach((tab) => tab.addEventListener("click", () => {
    const v = tab.dataset.view;
    tabs.forEach((t) => {
      t.classList.toggle("is-active", t === tab);
      t.setAttribute("aria-selected", t === tab);
    });
    board.hidden = v !== "board";
    gallery.hidden = v === "board";
    gallery.querySelectorAll(".gcard").forEach((c) => c.classList.toggle("is-filtered", !c.dataset.themes.split(" ").includes(v)));
  }));
})();

// Projets : clic sur une carte (ou une ligne du tableau) → fenêtre de détail, fond flouté
(function projectModal() {
  const modal = document.querySelector(".pmodal");
  if (!modal) return;
  const slot = (n) => modal.querySelector(`[data-slot="${n}"]`);
  const cards = [...document.querySelectorAll(".ticket")];
  const side = modal.querySelector(".pmodal__side");
  const sideFrame = side.querySelector("iframe");
  const media = slot("media");
  const scroller = media.querySelector(".pmodal__scroll");
  const visBtn = media.querySelector(".pmodal__visbtn");
  const nav = media.querySelector(".pmodal__nav");
  function toggleVisuals(show, reveal = true) {
    scroller.hidden = !show;
    nav.hidden = !show;
    visBtn.setAttribute("aria-expanded", show);
    visBtn.querySelector("[data-label]").textContent = show ? "Hide the visuals" : "View the visuals";
    if (show) scroller.scrollLeft = 0;
    if (show && reveal) { scroller.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
  }
  visBtn.addEventListener("click", () => toggleVisuals(scroller.hidden));
  // flèches : défile d'environ deux écrans
  nav.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-dir]");
    if (b) scroller.scrollBy({ left: b.dataset.dir * scroller.clientWidth * 0.8, behavior: "smooth" });
  });

  function open(card, showVisuals = false) {
    const col = card.closest(".kanban__col");
    slot("id").textContent = card.dataset.id;
    slot("title").textContent = card.querySelector(".ticket__title").firstChild.textContent.trim();
    slot("status").innerHTML = col.querySelector(".status").outerHTML;
    // contexte (ex. « School project ») : une propriété à part, pas un tag technique
    const kicker = card.querySelector(".ticket__school");
    const flag = card.querySelector(".ticket__flag");
    slot("context-row").hidden = !kicker && !flag;
    slot("context").innerHTML = flag ? flag.outerHTML : "";
    if (kicker) slot("context").append(kicker.title);
    slot("tags").innerHTML = card.querySelector(".ticket__tags").outerHTML;
    // liens de la carte, sans le bouton « View the visuals » (la fiche a le sien, plus bas)
    const links = [...card.querySelectorAll(".ticket__links > :not([data-open-visuals])")];
    slot("links-row").hidden = !links.length;
    slot("links").innerHTML = links.map((l) => l.outerHTML).join("");
    const detail = card.querySelector(".ticket__detail").cloneNode(true);
    detail.hidden = false;
    slot("detail").replaceChildren(...detail.children);
    // visuels du projet (ex. écrans SeaBass) : rangés dans un <template>, donc invisibles sur le tableau ;
    // dans la fiche, repliés derrière un bouton « View the visuals »
    const visuals = card.querySelector(".ticket__visuals");
    media.hidden = !visuals;
    scroller.replaceChildren(...(visuals ? [visuals.content.cloneNode(true)] : []));
    // visuels dépliés d'office ; on ne défile jusqu'à eux que si on vient du bouton « View the visuals »
    toggleVisuals(!!visuals, false);
    // vidéo du projet (data-embed, ex. post LinkedIn) : affichée à droite de la fiche
    const embed = card.dataset.embed;
    modal.classList.toggle("pmodal--video", !!embed);
    side.hidden = !embed;
    sideFrame.src = embed || "about:blank";
    modal.showModal();
    if (showVisuals && visuals) scroller.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  cards.forEach((card) => {
    card.addEventListener("click", (e) => { if (!e.target.closest("a, [data-video]")) open(card, !!e.target.closest("[data-open-visuals]")); });
    card.addEventListener("keydown", (e) => { if (e.target === card && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(card); } });
  });
  // cartes de la galerie : ouvrent la fiche du même projet
  document.querySelectorAll(".gcard").forEach((g) => {
    const go = (showVisuals) => {
      const card = cards.find((c) => c.querySelector(".ticket__title").firstChild.textContent.trim() === g.dataset.project);
      if (card) open(card, showVisuals);
    };
    g.addEventListener("click", (e) => { if (!e.target.closest("a, [data-video]")) go(!!e.target.closest("[data-open-visuals]")); });
    g.addEventListener("keydown", (e) => { if (e.target === g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); go(); } });
  });

  modal.querySelector(".pmodal__close").addEventListener("click", () => modal.close());
  // lien interne (ex. #contact) : on ferme la fiche pour laisser défiler la page
  modal.addEventListener("click", (e) => { const a = e.target.closest('a[href^="#"]'); if (a) modal.close(); });
  // clic en dehors de la carte = fermeture
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.close(); });
  // on vide la vidéo à la fermeture pour couper le son
  modal.addEventListener("close", () => { sideFrame.src = "about:blank"; });
})();

// Vidéos NAEL CREATION : clic sur une vignette → vidéo en grand, fond flouté
(function videoModal() {
  const modal = document.querySelector(".vmodal");
  if (!modal) return;
  const frame = modal.querySelector("iframe");
  const video = modal.querySelector("video");
  const img = modal.querySelector(".vmodal__img");
  const info = modal.querySelector(".vmodal__info");
  // vignettes vidéo/photo, et tout bouton portant data-video (ex. lien « Video » d'une carte projet)
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button.vthumb, button[data-video]");
    if (!btn) return;
    // photo (data-image) → image en grand ; vidéo hébergée sur le site → lecteur natif, sinon → iframe (LinkedIn)
    const photo = !!btn.dataset.image;
    const local = photo || /\.mp4$/.test(btn.dataset.video);
    frame.hidden = local;
    video.hidden = !local || photo;
    img.hidden = !photo;
    modal.classList.toggle("vmodal--photo", photo);
    if (photo) img.src = btn.dataset.image;
    else if (local) { video.src = btn.dataset.video; video.play(); }
    else frame.src = btn.dataset.video;
    // petit texte sous la vidéo, si la vignette en fournit un
    info.hidden = !btn.dataset.text;
    modal.classList.toggle("vmodal--local", local);
    modal.classList.toggle("vmodal--yt", !photo && /youtube/.test(btn.dataset.video));
    modal.classList.toggle("vmodal--info", !!btn.dataset.text);
    // data-caption : « titre\nlieu / date »
    const [title, ...meta] = (btn.dataset.caption || "").split("\n");
    info.querySelector(".vmodal__title").textContent = title;
    info.querySelector(".vmodal__meta").textContent = meta.join(" ");
    // un chiffre clé par ligne de data-text : « chiffre|légende » (façon pages produit Apple)
    info.querySelector(".vmodal__text").replaceChildren(...(btn.dataset.text || "").split("\n").filter(Boolean).map((line) => {
      const [value, label] = line.split("|");
      const li = document.createElement("li");
      const strong = document.createElement("strong");
      strong.textContent = value;
      li.append(strong);
      if (label) {
        const span = document.createElement("span");
        span.textContent = label;
        li.append(span);
      }
      return li;
    }));
    modal.showModal();
  });
  const close = () => modal.close();
  modal.querySelector(".vmodal__close").addEventListener("click", close);
  modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
  // on vide l'iframe à la fermeture pour couper le son
  modal.addEventListener("close", () => { frame.src = "about:blank"; video.pause(); video.removeAttribute("src"); video.load(); });
})();

// Curseur de terminal : bloc clignotant + commande au survol des éléments cliquables
(function terminalCursor() {
  const ok = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  const cur = document.querySelector(".tcursor");
  if (!cur || !ok.matches) return;
  const cmd = cur.querySelector(".tcursor__cmd");
  document.documentElement.classList.add("has-tcursor");

  // commande affichée selon l'élément survolé (le premier qui correspond gagne)
  const rules = [
    ["button.vthumb[data-image]", () => "> open"],
    ["button.vthumb", () => "> play"],
    ["a.ticket__link--live", () => "> run"],
    ["[data-open-visuals]", () => "> view"],
    ["button.ticket__link[data-video]", () => "> play"],
    [".ticket, .gcard", () => "> open"],
    [".notion__views button", () => "> view"],
    ["#globe", () => "> drag"],
    [".study[data-online]", () => "> open"],
    [".study", () => "> locate"],
    ['a[href^="mailto:"]', () => "> mail"],
    ['a[href^="#"]', (el) => "> cd " + el.getAttribute("href")],
    ['a[target="_blank"]', () => "> open ↗"],
    ["a, button", () => "> run"],
  ];

  let x = -100, y = -100, raf = 0, idle;
  const draw = () => { cur.style.transform = `translate3d(${x}px, ${y}px, 0)`; raf = 0; };

  addEventListener("mousemove", (e) => {
    x = e.clientX; y = e.clientY;
    if (!raf) raf = requestAnimationFrame(draw);
    cur.classList.remove("is-hidden");
    cur.classList.add("is-moving");
    clearTimeout(idle);
    idle = setTimeout(() => cur.classList.remove("is-moving"), 400);
  }, { passive: true });

  addEventListener("mouseover", (e) => {
    let label = "";
    for (const [sel, fn] of rules) {
      const el = e.target.closest(sel);
      if (el) { label = fn(el); break; }
    }
    cmd.textContent = label;
    cur.classList.toggle("has-cmd", !!label);
  });

  document.addEventListener("mouseleave", () => cur.classList.add("is-hidden"));
  // les vidéos et cartes externes (iframes) captent la souris : on masque le curseur dessus
  document.querySelectorAll("iframe").forEach((f) => {
    f.addEventListener("mouseenter", () => cur.classList.add("is-hidden"));
  });

  // fenêtres (projet, vidéo) : on rend le curseur normal tant qu'elles sont ouvertes
  const sync = () => document.documentElement.classList.toggle("modal-open", !!document.querySelector("dialog[open]"));
  new MutationObserver(sync).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });
})();

// Écran d'accueil : < 30s → vidéo de 36 s ; « I have time » → site complet.
// La vidéo finit sur une image blanche [ SCROLL ] : le premier scroll fait remonter la page et dévoile le site.
(function intro() {
  const root = document.documentElement;
  const quick = document.querySelector(".quick");
  const video = document.getElementById("quick-video");
  const remember = () => { try { localStorage.setItem("intro-seen", "1"); } catch (e) {} };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let exiting = false;

  function leave(cls, sel, then) {
    const el = document.querySelector(sel);
    el.classList.add("is-leaving");
    setTimeout(() => { root.classList.remove(cls); el.classList.remove("is-leaving"); if (then) then(); }, 450);
  }

  // --- lecteur ---
  const fill = quick.querySelector(".quick__fill");
  const time = quick.querySelector(".quick__time");
  const toggleBtn = quick.querySelector(".quick__toggle");
  const soundBtn = quick.querySelector(".quick__sound");
  const fmt = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  const sync = () => {
    const d = video.duration || 36;
    fill.style.width = (video.currentTime / d) * 100 + "%";
    time.textContent = fmt(video.currentTime) + " / " + fmt(d);
    toggleBtn.textContent = video.paused ? "[ PLAY ]" : "[ PAUSE ]";
    soundBtn.textContent = video.muted ? "[ SOUND ON ]" : "[ SOUND OFF ]";
  };
  ["timeupdate", "loadedmetadata", "volumechange"].forEach((e) => video.addEventListener(e, sync));
  video.addEventListener("play", () => { quick.classList.add("is-playing"); quick.classList.remove("is-ended"); sync(); });
  video.addEventListener("pause", () => { quick.classList.remove("is-playing"); sync(); });
  video.addEventListener("ended", () => {
    quick.classList.add("is-ended");
    quick.querySelector(".quick__end").tabIndex = 0;
  });

  function play(withSound) {
    if (video.ended) video.currentTime = 0;
    video.muted = !withSound;
    return video.play().catch(() => {
      if (!withSound) return;
      video.muted = true; // son bloqué sans clic : on lance en muet, [ SOUND ON ] reste proposé
      return video.play().catch(() => {});
    });
  }
  let started = false;
  video.addEventListener("play", () => (started = true), { once: true });
  const toggle = () => {
    if (!video.paused) return video.pause();
    if (!started) return play(true);
    if (video.ended) video.currentTime = 0;
    video.play().catch(() => {});
  };
  video.addEventListener("click", toggle);
  toggleBtn.addEventListener("click", toggle);
  quick.querySelector(".quick__play").addEventListener("click", () => play(true));
  soundBtn.addEventListener("click", () => { video.muted = !video.muted; if (video.paused) play(!video.muted); });

  function openQuick() {
    // débloque le son tant qu'on est dans le clic, puis remet la vidéo au début
    video.muted = false;
    video.play().then(() => { video.pause(); video.currentTime = 0; }).catch(() => {});
    const intro = document.querySelector(".intro");
    const show = () => {
      root.classList.add("show-quick");
      root.classList.remove("show-intro");
      intro.classList.remove("is-out");
      history.replaceState(null, "", "#30s");
      setTimeout(() => play(true), reduce ? 0 : 950); // une fois le volet de la vidéo ouvert
    };
    // depuis le site (bouton du hero) : pas d'écran d'accueil à faire sortir
    if (reduce || !root.classList.contains("show-intro")) return show();
    intro.classList.add("is-out");
    setTimeout(show, 480);
  }

  // --- sortie : la page blanche remonte comme un scroll ---
  function exitQuick() {
    if (exiting || !root.classList.contains("show-quick")) return;
    exiting = true;
    remember();
    video.pause();
    const done = () => {
      root.classList.remove("show-quick");
      quick.classList.remove("is-scrolling", "is-ended");
      history.replaceState(null, "", location.pathname);
      scrollTo(0, 0);
      exiting = false;
    };
    if (reduce) return leave("show-quick", ".quick", done);
    quick.classList.add("is-scrolling");
    setTimeout(done, 950);
  }
  // sur mobile la page peut défiler (vidéo + liens empilés) : on ne sort qu'une fois en bas
  const atBottom = () => quick.scrollTop + quick.clientHeight >= quick.scrollHeight - 2;
  // le scroll ne mène au site qu'une fois la vidéo finie (image [ SCROLL ]) : avant, on ne quitte que par le bouton
  const ready = () => root.classList.contains("show-quick") && quick.classList.contains("is-ended");
  let wheelSum = 0, wheelTimer;
  addEventListener("wheel", (e) => {
    if (!ready() || !atBottom() || e.deltaY <= 0) return;
    wheelSum += e.deltaY;
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => (wheelSum = 0), 200);
    if (wheelSum > 40) exitQuick();
  }, { passive: true });
  let touchY = null;
  addEventListener("touchstart", (e) => { touchY = e.touches[0].clientY; }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (touchY === null || !ready() || !atBottom()) return;
    if (touchY - e.touches[0].clientY > 50) { touchY = null; exitQuick(); }
  }, { passive: true });
  addEventListener("keydown", (e) => {
    if (!ready()) return;
    const onButton = e.target.closest && e.target.closest("button, a");
    if (["ArrowDown", "PageDown", "End"].includes(e.key) || (e.key === " " && !onButton)) { e.preventDefault(); exitQuick(); }
  });

  // arrivée directe sur #30s (classe posée dans le <head>) : lecture auto, en muet si le navigateur l'exige
  if (root.classList.contains("show-quick")) play(true);

  document.querySelectorAll("[data-intro]").forEach((btn) => btn.addEventListener("click", () => {
    remember();
    if (btn.dataset.intro === "quick") return openQuick();
    if (root.classList.contains("show-quick")) return exitQuick();
    leave("show-intro", ".intro", () => { history.replaceState(null, "", location.pathname); scrollTo(0, 0); });
  }));
})();


// [ASK ME] : questions à l'assistant (fonction Vercel), réponse affichée au fil de l'eau
(() => {
  const sec = document.getElementById("ask");
  if (!sec) return;
  const api = sec.dataset.api;
  const log = sec.querySelector(".ask__log");
  const form = sec.querySelector(".ask__bar");
  const input = sec.querySelector(".ask__input");
  const send = sec.querySelector(".ask__send");
  const history = [];
  const MOCK = new URLSearchParams(location.search).has("mock");
  const MOCK_ANSWERS = [
    [/start|when|available/i, "April 2027, for 4 to 6 months.\n– anywhere in the world\n– then an apprenticeship in France, 2027–28"],
    [/flagship|project/i, "Portfolio Analysis, a Python app measuring portfolio diversification.\n– still in progress\n– details in the Projects section above"],
    [/founder|business/i, "NAEL CREATION, a B2B video production business, since 2023.\n– 24 projects for 12 clients\n– revenue ×3.5 from 2024 to 2025\n– a Notion CRM that cut reporting time by 85%"],
    [/hire|why/i, "He ships real things and measures them.\n– 24 client projects, 12 clients\n– ranked 12th/85 in Year 3\n– R² from 0.63 to 0.93 on a forecasting model"],
  ];
  const mockAnswer = (q) =>
    (MOCK_ANSWERS.find(([re]) => re.test(q)) || [, "Simulated answer: nothing is sent in mock mode.\n– this is a longer line to check wrapping inside the bubble on small screens"])[1];

  // un échange façon iMessage : question à droite, réponse à gauche, déroulé en petit dessous
  const turn = (q) => {
    const t = document.createElement("div");
    t.className = "ask__turn";
    const qp = document.createElement("p");
    qp.className = "ask__q";
    qp.textContent = q;
    const trace = document.createElement("ol");
    trace.className = "ask__trace";
    const a = document.createElement("p");
    a.className = "ask__a";
    t.append(qp, a, trace);
    log.append(t);
    return { trace, a };
  };

  async function ask(q) {
    q = q.trim();
    if (!q || send.disabled) return;
    input.value = "";
    const { trace, a: out } = turn(q);
    history.push({ role: "user", content: q });
    // Petit déroulé du workflow pendant l'attente de la première réponse
    const steps = ["Got your question", "Looking through Elouen's Notion", "Writing the answer"];
    const t0 = performance.now();
    let i = 0;
    const next = () => {
      if (trace.lastChild) trace.lastChild.classList.add("is-done");
      if (i >= steps.length) return;
      const li = document.createElement("li");
      li.textContent = steps[i++];
      trace.appendChild(li);
    };
    next();
    const timer = setInterval(() => { if (i < steps.length) next(); }, 420);
    let first = true;
    const settle = () => {
      if (!first) return;
      first = false;
      clearInterval(timer);
      while (i < steps.length) next();
      trace.lastChild.classList.add("is-done");
      trace.classList.add("is-folded");
      trace.dataset.time = ((performance.now() - t0) / 1000).toFixed(1) + "s";
    };
    out.classList.add("is-typing");
    send.disabled = true;
    try {
      if (MOCK) {
        // mode simulation (?mock dans l'URL) : aucune requête, aucun crédit dépensé
        await new Promise((res) => setTimeout(res, 1400));
        const text = mockAnswer(q);
        for (const word of text.split(/(?<=\s)/)) {
          settle();
          out.textContent += word;
          await new Promise((res) => setTimeout(res, 35));
        }
        history.push({ role: "assistant", content: out.textContent });
        return;
      }
      if (!api) throw new Error("no api");
      const r = await fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      if (!r.ok || !r.body) throw new Error(r.status);
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        settle();
        out.textContent += dec.decode(value, { stream: true });
      }
      history.push({ role: "assistant", content: out.textContent });
    } catch (e) {
      out.textContent = "I'm offline right now. Email Elouen: elouen.nael19@gmail.com";
      history.pop();
    } finally {
      settle();
      out.classList.remove("is-typing");
      send.disabled = false;
    }
  }

  form.addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); });
  sec.querySelectorAll(".ask__chip").forEach((b) => b.addEventListener("click", () => ask(b.textContent)));

  // Placeholder animé : les questions suggérées s'écrivent puis s'effacent dans la barre,
  // seulement quand la barre est visible (et jamais si l'utilisateur réduit les animations)
  (() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // questions propres à la barre (les boutons dessous gardent les trois classiques)
    const qs = [
      "How did you take a model from R² 0.63 to 0.93?",
      "How did you grow your video business ×3.5?",
      "What does Portfolio Analysis actually measure?",
      "Which data tools do you use day to day?",
      "Would you move abroad for an internship?",
      "How did you cut your reporting time by 85%?",
    ];
    let q = 0, n = 0, dir = 1, timer = null;
    const tick = () => {
      const s = qs[q];
      n += dir;
      input.placeholder = s.slice(0, n);
      let wait = dir > 0 ? 55 + Math.random() * 45 : 25;
      if (dir > 0 && n >= s.length) { dir = -1; wait = 1800; }
      else if (dir < 0 && n <= 0) { dir = 1; q = (q + 1) % qs.length; wait = 450; }
      timer = setTimeout(tick, wait);
    };
    const stop = () => { clearTimeout(timer); timer = null; };
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !timer) timer = setTimeout(tick, 600);
      else if (!e.isIntersecting) stop();
    }).observe(form);
  })();
})();

// Verre liquide (Chrome/Edge) : pour chaque bulle, une carte de déformation à sa taille exacte,
// qui courbe le fond uniquement sur le bord arrondi, comme sur iOS.
(() => {
  const defs = document.getElementById("glass-defs");
  if (!defs || !CSS.supports("backdrop-filter", "url(#x)") || CSS.supports("-webkit-backdrop-filter", "blur(1px)")) return;
  const NS = "http://www.w3.org/2000/svg";
  const els = [...document.querySelectorAll(".ask__bar, .ask__chip")];

  const map = (w, h) => {
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d");
    const img = ctx.createImageData(w, h);
    // bord arrondi de rayon R (lu dans le CSS) : la réfraction suit le contour du rectangle
    const R = Math.min(parseFloat(getComputedStyle(els[0]).borderTopLeftRadius) || 8, h / 2);
    const zone = Math.min(h / 2, 12);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2;
        const ax = Math.abs(px) - (w / 2 - R), ay = Math.abs(py) - (h / 2 - R);
        let dist, dx, dy;
        if (ax > 0 && ay > 0) { const l = Math.hypot(ax, ay) || 1; dist = R - l; dx = Math.sign(px) * ax / l; dy = Math.sign(py) * ay / l; }
        else if (ax > ay) { dist = R - ax; dx = Math.sign(px); dy = 0; }
        else { dist = R - ay; dx = 0; dy = Math.sign(py); }
        let ox = 0, oy = 0;
        if (dist < zone) {
          const t = 1 - Math.max(dist, 0) / zone;
          const m = t * t;
          ox = -dx * m; oy = -dy * m;
        }
        const i = (y * w + x) * 4;
        img.data[i] = 128 + Math.round(127 * ox);
        img.data[i + 1] = 128 + Math.round(127 * oy);
        img.data[i + 2] = 128;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL();
  };

  const build = () => {
    defs.innerHTML = "";
    els.forEach((el, n) => {
      const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
      if (!w || !h) return;
      const id = "glass-" + n;
      const f = document.createElementNS(NS, "filter");
      f.setAttribute("id", id);
      f.setAttribute("x", "0"); f.setAttribute("y", "0");
      f.setAttribute("width", w); f.setAttribute("height", h);
      f.setAttribute("filterUnits", "userSpaceOnUse");
      f.setAttribute("color-interpolation-filters", "sRGB");
      const im = document.createElementNS(NS, "feImage");
      im.setAttribute("href", map(w, h));
      im.setAttribute("x", "0"); im.setAttribute("y", "0");
      im.setAttribute("width", w); im.setAttribute("height", h);
      im.setAttribute("result", "map");
      const dm = document.createElementNS(NS, "feDisplacementMap");
      dm.setAttribute("in", "SourceGraphic"); dm.setAttribute("in2", "map");
      dm.setAttribute("scale", Math.round(Math.min(h / 2, 16) * 0.9));
      dm.setAttribute("xChannelSelector", "R"); dm.setAttribute("yChannelSelector", "G");
      f.append(im, dm);
      defs.appendChild(f);
      el.style.backdropFilter = `url(#${id}) saturate(140%)`;
    });
  };

  let t;
  const later = () => { clearTimeout(t); t = setTimeout(build, 150); };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(build);
  window.addEventListener("resize", later);
})();

// [ASK AI] du menu : ouvre le chat dans une fenêtre, page floutée derrière.
// Le même bloc #ask est déplacé dans la fenêtre puis remis à sa place à la fermeture.
(() => {
  const modal = document.getElementById("ask-modal");
  const ask = document.getElementById("ask");
  const navLink = document.querySelector('#nav-menu a[href="#askme"]');
  if (!modal || !ask || !navLink) return;
  const slot = modal.querySelector(".ask-modal__slot");
  const home = ask.parentNode, after = ask.nextSibling;
  let back = null;

  const close = () => {
    if (modal.hidden) return;
    modal.hidden = true;
    home.insertBefore(ask, after);
    document.documentElement.classList.remove("ask-modal-open");
    back && back.focus();
  };
  const open = (e) => {
    e.preventDefault();
    back = document.activeElement;
    slot.appendChild(ask);
    modal.hidden = false;
    document.documentElement.classList.add("ask-modal-open");
    ask.querySelector(".ask__input")?.focus({ preventScroll: true });
  };

  navLink.addEventListener("click", open);
  modal.querySelector(".ask-modal__close").addEventListener("click", close);
  modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
})();

// carré rouge du bouton [ask ai] : hors du menu pour échapper au mix-blend-mode
(() => {
  const cta = document.querySelector(".nav__cta");
  if (!cta) return;
  const dot = document.createElement("span");
  dot.className = "nav-cta-dot";
  dot.setAttribute("aria-hidden", "true");
  document.body.appendChild(dot);
  const place = () => {
    const r = cta.getBoundingClientRect();
    const cs = getComputedStyle(cta);
    const x = r.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
    dot.style.left = x + "px";
    dot.style.top = (r.top + r.height / 2 - 3) + "px";
  };
  place();
  addEventListener("resize", place);
  addEventListener("load", place);
  document.fonts && document.fonts.ready.then(place);
})();

// Chiffres clés : pop-in vertical de gauche à droite, une seule fois, à l'arrivée de la bande
(function initStatsPop() {
  const band = document.querySelector(".stats");
  if (!band || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  band.querySelectorAll(".stats__num").forEach((n, i) => {
    const inner = document.createElement("span");   // c'est lui qui monte ; le nombre masque le bas
    inner.className = "stats__in";
    inner.append(...n.childNodes);
    n.appendChild(inner);
    n.style.setProperty("--i", i);
  });
  band.classList.add("stats--pop");
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { io.disconnect(); band.classList.add("is-in"); }
  }, { threshold: 0.6 });
  io.observe(band);
})();

