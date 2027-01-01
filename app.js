// Interactive hologram scene: parallax on mouse, hologram tilt + glitch on hover, monitor pop-outs.
(async function () {
  const stage = document.getElementById("stage");
  const holo = document.getElementById("holo");
  const inner = document.getElementById("holoInner");
  const pMain = document.getElementById("pMain");
  const pR = document.getElementById("pR");
  const pB = document.getElementById("pB");
  const panel = document.getElementById("panel");
  const tip = document.getElementById("tip");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const scene = await fetch("assets/scene.json").then((r) => r.json());
  const SW = scene.W, SH = scene.H;
  const pct = (v, total) => (100 * v) / total + "%";

  // ---------- portraits
  const portraits = Array.from({ length: scene.holo.n }, (_, i) => `assets/holo/p${i}.png`);
  portraits.forEach((src) => { const im = new Image(); im.src = src; });
  let current = 0;
  const show = (i) => { current = i; pMain.src = pR.src = pB.src = portraits[i]; };
  show(0);

  function glitch(ms = 320) {
    holo.classList.add("glitch");
    clearTimeout(glitch.t);
    glitch.t = setTimeout(() => { if (!hovering) holo.classList.remove("glitch"); }, ms);
  }

  // materialize on load
  holo.classList.add("materialize");
  setTimeout(() => holo.classList.remove("materialize"), 1200);

  // jittery swap between the five portraits
  const order = [0, 1, 0, 2, 3, 0, 4, 1, 0, 2, 4, 3];
  let step = 0, hovering = false;
  if (!reduce) {
    setInterval(() => {
      step = (step + 1) % order.length;
      show(order[step]);
      glitch(hovering ? 9999 : 180);
    }, 620);
  }

  // ---------- monitors
  const wrap = document.getElementById("monitors");
  const LABELS = {
    heatmap: `${scene.total} contributions in the last year`,
    weekly: "commit frequency · per week",
    spark: `${scene.commits} commits · last 12 months`,
    code: "ocr(doc) → Schema.validate() → render()",
    doc: "document → schema-validated JSON",
    wave: "speech emotion · audio + text fusion",
    blank: "signal from another universe…",
  };
  const mons = scene.monitors.map((m, i) => {
    const el = document.createElement("div");
    el.className = "mon";
    el.tabIndex = 0;
    el.style.left = pct(m.x, SW);
    el.style.top = pct(m.y, SH);
    el.style.width = pct(m.w, SW);
    el.style.height = pct(m.h, SH);
    el.style.zIndex = Math.round(m.z * 10);
    el.style.animationDelay = `${(-i * 0.7).toFixed(1)}s`;
    el.style.animationDuration = `${(3.2 + (i % 4) * 0.5).toFixed(1)}s`;
    el.innerHTML = `<img src="${m.src}" alt="">`;
    el.dataset.z = m.z;
    el.dataset.label = LABELS[m.kind] || "";
    wrap.appendChild(el);
    el.addEventListener("mouseenter", () => { tip.textContent = el.dataset.label; tip.classList.add("on"); });
    el.addEventListener("mouseleave", () => tip.classList.remove("on"));
    return el;
  });

  // ---------- console LEDs
  const leds = document.getElementById("leds");
  for (let i = 0; i < 16; i++) {
    const l = document.createElement("i");
    l.style.background = ["#00e5ff", "#ff2e88", "#ffc828"][i % 3];
    l.style.animationDelay = `${(i * 0.13).toFixed(2)}s`;
    leds.appendChild(l);
  }

  // ---------- stars
  const cv = document.getElementById("stars");
  const ctx = cv.getContext("2d");
  const stars = Array.from({ length: 160 }, () => ({ x: Math.random(), y: Math.random() * 0.9, r: 0.5 + Math.random() * 1.4, p: Math.random() * 6.28 }));
  function sizeStars() { cv.width = cv.clientWidth * devicePixelRatio; cv.height = cv.clientHeight * devicePixelRatio; }
  sizeStars(); addEventListener("resize", sizeStars);
  function drawStars(t) {
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (const s of stars) {
      const a = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t / 500 + s.p));
      const x = ((s.x - t / 400000 * s.r) % 1 + 1) % 1;
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.beginPath(); ctx.arc(x * cv.width, s.y * cv.height, s.r * devicePixelRatio, 0, 6.29); ctx.fill();
    }
  }

  // ---------- parallax + tilt
  let mx = 0, my = 0, tx = 0, ty = 0, auto = true;
  stage.addEventListener("pointermove", (e) => {
    const r = stage.getBoundingClientRect();
    mx = ((e.clientX - r.left) / r.width) * 2 - 1;
    my = ((e.clientY - r.top) / r.height) * 2 - 1;
    auto = false;
    tip.style.left = `${Math.min(e.clientX - r.left + 14, r.width - tip.offsetWidth - 8)}px`;
    tip.style.top = `${e.clientY - r.top + 14}px`;
  });
  stage.addEventListener("pointerleave", () => { auto = true; });

  holo.addEventListener("pointerenter", () => { hovering = true; stage.classList.add("hot"); glitch(9999); });
  holo.addEventListener("pointerleave", () => { hovering = false; stage.classList.remove("hot"); holo.classList.remove("glitch"); });
  holo.addEventListener("click", () => { show((current + 1) % portraits.length); glitch(400); });
  holo.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); holo.click(); } });

  function frame(t) {
    if (auto) { mx = Math.sin(t / 2600) * 0.35; my = Math.cos(t / 3100) * 0.25; }
    tx += (mx - tx) * 0.08; ty += (my - ty) * 0.08;
    stage.style.transform = `rotateY(${tx * 4}deg) rotateX(${-ty * 3}deg)`;
    document.querySelectorAll(".layer[data-depth]").forEach((l) => {
      const d = +l.dataset.depth;
      l.style.transform = `translate(${-tx * d * 30}px, ${-ty * d * 20}px)`;
    });
    for (const el of mons) {
      const z = +el.dataset.z;
      const hover = el.matches(":hover");
      el.style.transform = `translate(${-tx * z * 26}px, ${-ty * z * 18}px) rotateY(${tx * 10 * z}deg) rotateX(${-ty * 8 * z}deg)` +
        (hover ? " scale(1.12) translateZ(40px)" : "");
    }
    inner.style.transform = `rotateY(${tx * 18}deg) rotateX(${-ty * 10}deg) translate(${tx * 10}px, ${ty * 6}px)`;
    panel.style.transform = `translate(${-tx * 8}px, ${-ty * 6}px)`;
    drawStars(t);
    if (!reduce) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- 3D tilt on cards
  document.querySelectorAll(".tilt").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateZ(10px)`;
    });
    card.addEventListener("pointerleave", () => { card.style.transform = ""; });
  });
})();
