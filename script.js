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
  svg.append("path").datum(d3.geoGraticule10()).attr("class", "globe__grat");
  const land = svg.append("g");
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
    land.selectAll("path").attr("d", path);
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
    // cours en ligne : pas de lieu, le globe reprend sa rotation lente
    if (!place.coords) { if (tween) tween.stop(); auto = !reduceMotion; return; }
    const from = projection.rotate();
    const to = [-place.coords[0], -place.coords[1] * 0.8];
    const interp = d3.interpolate(from, to);
    if (tween) tween.stop();
    if (reduceMotion) { projection.rotate(to); render(); return; }
    tween = d3.timer((t) => {
      const k = Math.min(1, t / 1200);
      projection.rotate(interp(d3.easeCubicInOut(k)));
      render();
      if (k === 1) tween.stop();
    });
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
    if (!auto || !visible) return;
    const r = projection.rotate();
    projection.rotate([r[0] + 0.08, r[1]]);
    render();
  });

  // carte du monde servie par le site (plus de dépendance au CDN) ; repli sur le CDN si le fichier local manque
  d3.json("assets/data/countries-110m.json")
    .catch(() => d3.json("https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json"))
    .then((world) => {
    const features = topojson.feature(world, world.objects.countries).features;
    land.selectAll("path")
      .data(features)
      .join("path")
      .attr("class", "globe__land");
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

// Écran d'accueil : < 30s → version courte ; « I have time » → site complet
(function intro() {
  const root = document.documentElement;
  const remember = () => { try { localStorage.setItem("intro-seen", "1"); } catch (e) {} };

  function leave(cls, sel, then) {
    const el = document.querySelector(sel);
    el.classList.add("is-leaving");
    setTimeout(() => { root.classList.remove(cls); el.classList.remove("is-leaving"); if (then) then(); }, 450);
  }

  document.querySelectorAll("[data-intro]").forEach((btn) => btn.addEventListener("click", () => {
    remember();
    if (btn.dataset.intro === "quick") {
      root.classList.add("show-quick");
      root.classList.remove("show-intro");
      history.replaceState(null, "", "#30s");
    } else {
      const from = root.classList.contains("show-quick") ? ["show-quick", ".quick"] : ["show-intro", ".intro"];
      leave(from[0], from[1], () => { history.replaceState(null, "", location.pathname); scrollTo(0, 0); });
    }
  }));
})();

