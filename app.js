// Interactive hologram scene.
// Monitors are live canvases (not images): uneven sizes at three depths, each with its own float path,
// power-on, flicker and screen content driven by real GitHub contribution data.
(async function () {
  const $ = (id) => document.getElementById(id);
  const stage = $("stage"), holo = $("holo"), inner = $("holoInner"), panel = $("panel"), tip = $("tip");
  const pMain = $("pMain"), pR = $("pR"), pB = $("pB");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scene = await fetch("assets/scene.json").then((r) => r.json());
  const SW = 960, SH = 480;
  const pct = (v, t) => (100 * v) / t + "%";
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ------------------------------------------------ hologram
  // one animated voxel sequence: 3 photos + 4 video clips with pixel-rebuild transitions
  pMain.src = pR.src = pB.src = "assets/holo.webp";
  let hovering = false;
  function glitch(ms) {
    holo.classList.add("glitch");
    clearTimeout(glitch.t);
    glitch.t = setTimeout(() => { if (!hovering) holo.classList.remove("glitch"); }, ms);
  }
  holo.classList.add("materialize");
  setTimeout(() => holo.classList.remove("materialize"), 1200);
  if (!reduce) (function soft() { glitch(140); setTimeout(soft, 3500 + Math.random() * 3000); })();   // gentle, occasional

  // ------------------------------------------------ data
  const CAL = scene.calendar, WEEKLY = scene.weekly;
  const maxDay = Math.max(1, ...CAL.flat()), maxWeek = Math.max(1, ...WEEKLY);
  const cum = WEEKLY.reduce((a, v) => (a.push((a.length ? a[a.length - 1] : 0) + v), a), []);
  const CODE = [
    ["def fill_form(doc):", 0], ["  fields = ocr(doc)", 1], ["  data = Schema.validate(fields)", 1], ["  return render(data)", 0],
    ["@mcp.tool()", 2], ["async def search(q):", 0], ["  return brain.query(q)", 1],
    [">>> agent.run()", 2], ["[ok] 12 fields", 1], ["[ok] schema valid", 1],
  ];

  // ------------------------------------------------ monitor layout (design space 960x480)
  // far = tiny, blurred, no text · mid = medium · near = big and partly off-screen
  const L = [
    { x: 150, y: 16, w: 46, h: 28, z: .35, r: -8, k: "glow" },
    { x: 300, y: 58, w: 36, h: 22, z: .33, r: 10, k: "pulse" },
    { x: 36, y: 186, w: 58, h: 36, z: .4, r: 6, k: "mini" },
    { x: 300, y: 424, w: 50, h: 30, z: .4, r: -5, k: "glow" },
    { x: 905, y: 238, w: 46, h: 30, z: .4, r: 12, k: "mini" },
    { x: 520, y: 14, w: 62, h: 36, z: .45, r: 4, k: "pulse" },
    { x: 350, y: 70, w: 40, h: 24, z: .38, r: -10, k: "glow" },
    { x: 22, y: 416, w: 64, h: 38, z: .45, r: -12, k: "mini" },
    { x: 120, y: 120, w: 158, h: 90, z: .72, r: 5, k: "code", label: "ocr(doc) → Schema.validate() → render()" },
    { x: 872, y: 196, w: 104, h: 68, z: .7, r: -9, k: "wave", label: "speech emotion · audio + text fusion" },
    { x: 150, y: 240, w: 150, h: 94, z: .8, r: 4, k: "doc", label: "document → schema-validated JSON" },
    { x: 660, y: 192, w: 150, h: 72, z: .76, r: -4, k: "weekly", label: `commit frequency · last ${WEEKLY.length} weeks` },
    { x: -18, y: 28, w: 112, h: 82, z: .68, r: 12, k: "radar", label: "agents online" },
    { x: 630, y: 30, w: 300, h: 138, z: 1.0, r: -3, k: "heatmap", label: `${scene.total} contributions in the last year` },
    { x: -30, y: 378, w: 236, h: 112, z: 1.12, r: 6, k: "spark", label: `${scene.commits} commits · last 12 months` },
    { x: -60, y: 150, w: 150, h: 106, z: 1.15, r: -10, k: "status", label: "system status" },
  ];

  // Irregular outlines (never plain rectangles), mirrored on the right half so every screen leans toward the hologram.
  const SHAPES = {
    trap: [[0, 0], [100, 14], [100, 90], [0, 100]],
    pent: [[20, 0], [100, 0], [100, 75], [75, 100], [0, 100], [0, 30]],
    wedge: [[0, 0], [100, 0], [100, 60], [65, 100], [0, 100]],
    slant: [[8, 0], [100, 0], [92, 100], [0, 100]],
    tri: [[0, 0], [100, 25], [80, 100], [0, 100]],
  };
  const ORDER = ["trap", "pent", "slant", "wedge", "tri", "trap", "wedge", "pent"];
  const shapeOf = (i, cx) => SHAPES[ORDER[i % ORDER.length]].map(([x, y]) => (cx > SW / 2 ? [100 - x, y] : [x, y]));
  // largest axis-aligned box inside a convex outline (fractions): content is laid out in it, never under a cut corner
  const winding = (pts) => Math.sign(pts.reduce((a, [x, y], k) => { const [x2, y2] = pts[(k + 1) % pts.length]; return a + x * y2 - x2 * y; }, 0)) || 1;
  const inside = (pts, x, y) => { const sg = winding(pts); return pts.every(([ax, ay], k) => {   // works for mirrored outlines too
    const [bx, by] = pts[(k + 1) % pts.length];
    return sg * ((bx - ax) * (y * 100 - ay) - (by - ay) * (x * 100 - ax)) >= -1e-6;
  }); };
  function safeRect(pts) {                                    // centred on the screen, so content sits in the middle
    let best = [0, 0, 1, 1], area = -1;
    for (let i = 1; i <= 25; i++) for (let j = 1; j <= 25; j++) {
      const a = i / 50, b = j / 50, ar = a * b * Math.min(1, (2 * a) / .6);
      if (ar <= area) continue;
      if ([-1, 1].every((sx) => [-1, 1].every((sy) => inside(pts, .5 + sx * a, .5 + sy * b)))) { area = ar; best = [.5 - a, .5 - b, .5 + a, .5 + b]; }
    }
    return best;
  }
  const PALS = {   // lit yellow panels with dark orange line work (reference palette), tones vary slightly
    amber: { lo: "#e87a04", hi: "#ffbc0e", ink: [140, 56, 0], hot: "#c8102e" },
    ember: { lo: "#e06a04", hi: "#fcaa0a", ink: [128, 44, 0], hot: "#c8102e" },
    rose: { lo: "#ee8c08", hi: "#ffc41e", ink: [150, 60, 0], hot: "#c8102e" },
    ice: { lo: "#f0960e", hi: "#ffca28", ink: [150, 66, 4], hot: "#c8102e" },
  };
  const PAL_ORDER = ["amber", "ember", "amber", "ice", "amber", "rose", "amber", "ember"];
  const wrap = $("monitors");
  const mons = L.map((m, i) => {
    const far = m.z < .5;
    const el = document.createElement("div");
    el.className = "mon" + (far ? " far" : "");
    Object.assign(el.style, { left: pct(m.x, SW), top: pct(m.y, SH), width: pct(m.w, SW), height: pct(m.h, SH),
      zIndex: far ? 5 : m.z < 1 ? 30 : 50 });
    el.style.setProperty("--bz", `${Math.max(2, 7 * m.z).toFixed(1)}px`);
    el.style.setProperty("--ch", `${Math.max(4, 14 * m.z).toFixed(1)}px`);
    el.style.setProperty("--dx", `${(6 * m.z).toFixed(1)}px`);
    el.style.setProperty("--dy", `${(8 * m.z).toFixed(1)}px`);
    el.style.setProperty("--glow", `${Math.round(8 + 14 * m.z)}px`);
    const cx = m.x + m.w / 2, cy = m.y + m.h / 2;
    const pts = shapeOf(i, cx);
    el.style.setProperty("--shape", `polygon(${pts.map(([x, y]) => `${x}% ${y}%`).join(", ")})`);
    m.pts = pts; m.safe = safeRect(pts);
    m.pal = PALS[m.k === "heatmap" || m.k === "spark" ? "amber" : PAL_ORDER[i % PAL_ORDER.length]];
    m.yaw = Math.max(-38, Math.min(38, (SW / 2 - cx) / (SW / 2) * 38));      // turned toward the centre of the room
    m.pitch = (cy - SH / 2) / (SH / 2) * -14;                                  // tilted toward the viewer's eye line
    el.style.setProperty("--lit", (0.78 + 0.22 * Math.cos(m.yaw * Math.PI / 180)).toFixed(2));
    el.innerHTML = `<div class="bezel"><canvas></canvas></div>${far ? "" : '<i class="led"></i>'}`;
    if (!far) { el.tabIndex = 0; el.setAttribute("aria-label", m.label); }
    wrap.appendChild(el);
    const st = {
      ...m, el, far, cv: el.querySelector("canvas"), led: el.querySelector(".led"),
      ax: rnd(2, 6) * m.z, ay: rnd(3, 8) * m.z, fx: rnd(.12, .3), fy: rnd(.15, .35), fr: rnd(.1, .25), ra: rnd(.6, 1.6),
      ph: rnd(0, 6.28), on: 350 + i * 110 + rnd(0, 200), flickerAt: rnd(2000, 9500), hover: 0, tex: null, seed: i + 1,
    };
    if (!far) {
      const enter = () => { st.hover = 1; tip.textContent = m.label; tip.classList.add("on"); };
      const leave = () => { st.hover = 0; tip.classList.remove("on"); };
      el.addEventListener("pointerenter", enter); el.addEventListener("pointerleave", leave);
      el.addEventListener("focus", enter); el.addEventListener("blur", leave);
    }
    return st;
  });

  // emissive screen: dark glass in the monitor's palette, faint diagonal brushwork, darker toward the edges
  function texture(w, h, st) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d"), P = st.pal, [r0, g0, b0] = P.ink;
    const grad = g.createRadialGradient(w * .45, h * .42, 0, w * .5, h * .5, Math.max(w, h) * .62);
    grad.addColorStop(0, P.hi); grad.addColorStop(1, P.lo);
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    let s = st.seed * 7919;
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    g.lineCap = "round";
    for (let i = 0; i < (w * h) / 160; i++) {                 // light brush strokes
      const x = r() * w * 1.1 - 10, y = r() * h, len = 8 + r() * 24;
      g.strokeStyle = `rgba(255,${(205 + r() * 30) | 0},${(70 + r() * 60) | 0},${.18 + r() * .25})`;
      g.lineWidth = 1 + r() * 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y - len * .5); g.stroke();
    }
    const pts = Array.from({ length: Math.max(6, (w * h / 2600) | 0) }, () => [r() * w, r() * h]);
    g.strokeStyle = `rgba(${r0},${g0},${b0},.22)`; g.lineWidth = Math.max(1, w / 320);
    pts.forEach(([x, y], i) => {                              // faint cell network, like the reference screens
      pts.map(([a, b], j) => [Math.hypot(a - x, b - y), j]).filter(([, j]) => j !== i).sort((p, q) => p[0] - q[0]).slice(0, 3)
        .forEach(([, j]) => { g.beginPath(); g.moveTo(x, y); g.lineTo(...pts[j]); g.stroke(); });
    });
    return c;
  }
  function fit(st) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(8, Math.round(st.cv.clientWidth * dpr)), h = Math.max(8, Math.round(st.cv.clientHeight * dpr));
    if (st.cv.width !== w || st.cv.height !== h || !st.tex) {
      st.cv.width = w; st.cv.height = h; st.tex = texture(w, h, st);
      const [x0, y0, x1, y1] = st.safe, m = Math.min(w, h) * .04;
      st.box = [x0 * w + m, y0 * h + m, (x1 - x0) * w - 2 * m, (y1 - y0) * h - 2 * m];
      st.ic = st.ic || document.createElement("canvas");
      st.ic.width = Math.max(4, Math.round(st.box[2])); st.ic.height = Math.max(4, Math.round(st.box[3]));
    }
  }

  const mono = (wt, px) => `${wt} ${Math.round(px)}px "JetBrains Mono", ui-monospace, monospace`;

  function draw(st, t) {
    fit(st);
    const main = st.cv.getContext("2d"), W0 = st.cv.width, H0 = st.cv.height;
    const g = st.ic.getContext("2d"), w = st.ic.width, h = st.ic.height;      // content lives in the safe box
    g.clearRect(0, 0, w, h);
    const P = st.pal, [ir, ig, ib] = P.ink;
    const INK = `rgb(${ir},${ig},${ib})`, INK2 = `rgba(${ir},${ig},${ib},.62)`, HOT = P.hot;
    const inkA = (a) => `rgba(${ir},${ig},${ib},${a})`;
    const T = (t / 1000) * (1 + st.hover * 1.2) + st.ph;
    g.textAlign = "left"; g.textBaseline = "alphabetic";
    const pad = Math.max(2, Math.min(w, h) * .05), fs = Math.max(9, Math.min(h * .14, w * .075));
    const title = (s) => { g.fillStyle = INK; g.font = mono(700, fs); g.fillText(s, pad, pad + fs * .8); };

    switch (st.k) {
      case "heatmap": {
        title(`${scene.total} CONTRIBUTIONS`);
        g.font = mono(600, fs * .7); g.fillStyle = INK2; g.textAlign = "right";
        g.fillText("last 12 months", w - pad, pad + fs * .8); g.textAlign = "left";
        const top = pad + fs * 1.5, cols = CAL.length;
        const cell = Math.min((w - pad * 2) / cols, (h - top - pad) / 7), gap = Math.max(1, cell * .18);
        const sweep = (T * 9) % (cols + 14);
        for (let x = 0; x < cols; x++) for (let y = 0; y < CAL[x].length; y++) {
          const v = CAL[x][y], k = v / maxDay, near = Math.max(0, 1 - Math.abs(x - sweep) / 3);
          g.fillStyle = v ? inkA(.45 + .55 * k) : inkA(.07 + near * .25);
          g.fillRect(pad + x * cell, top + y * cell, cell - gap, cell - gap);
        }
        if (sweep < cols) {
          g.strokeStyle = HOT; g.lineWidth = Math.max(1.5, cell * .2);
          g.strokeRect(pad + Math.floor(sweep) * cell - 1, top - 2, cell + 1, cell * 7 + 2);
        }
        break;
      }
      case "weekly": {
        title("COMMITS / WEEK");
        const base = h - pad, top = pad + fs * 1.4, bw = (w - pad * 2) / WEEKLY.length;
        const hi = WEEKLY.length - 1 - (Math.floor(T * 5) % WEEKLY.length);
        WEEKLY.forEach((v, i) => {
          const bounce = v ? 1 + .14 * Math.sin(T * 6 + i * .8) : 0;
          const bh = Math.max(1.5, (base - top) * Math.min(1, (v / maxWeek) * bounce));
          g.fillStyle = i === hi ? HOT : INK;
          g.fillRect(pad + i * bw, base - bh, Math.max(1, bw - 1.2), bh);
        });
        break;
      }
      case "spark": {
        title(`${scene.commits} COMMITS · 1Y`);
        const top = pad + fs * 1.6, base = h - pad, n = cum.length, mx = cum[n - 1] || 1;
        const prog = Math.min(1, (T * .3) % 1.4);
        const upto = Math.max(2, Math.floor(n * prog));
        const Pt = (i) => [pad + (i / (n - 1)) * (w - pad * 2), base - (base - top) * (cum[i] / mx)];
        g.fillStyle = inkA(.14); g.beginPath(); g.moveTo(pad, base);
        for (let i = 0; i < upto; i++) g.lineTo(...Pt(i));
        g.lineTo(Pt(upto - 1)[0], base); g.fill();
        g.strokeStyle = INK; g.lineWidth = Math.max(2, h * .03); g.lineJoin = "round"; g.beginPath();
        for (let i = 0; i < upto; i++) i ? g.lineTo(...Pt(i)) : g.moveTo(...Pt(i));
        g.stroke();
        const [ex, ey] = Pt(upto - 1);
        g.fillStyle = HOT; g.beginPath(); g.arc(ex, ey, Math.max(3, h * .045) * (1 + .25 * Math.sin(T * 8)), 0, 7); g.fill();
        break;
      }
      case "code": {
        const f = Math.min(fs * .85, (w - pad * 2) / (Math.max(...CODE.map(([s]) => s.length)) * .62)), lh = f * 1.25, rows = Math.floor((h - pad * 1.2) / lh);
        const total = CODE.reduce((a, [s]) => a + s.length + 6, 0);
        let budget = Math.floor(T * 16) % (total + 30), row = 0;
        g.font = mono(600, f);
        for (const [s, c] of CODE) {
          if (row >= rows) break;
          const part = s.slice(0, Math.max(0, budget));
          g.fillStyle = [INK, INK2, HOT][c];
          g.fillText(part, pad, pad + lh * (row + .8));
          if (budget < s.length) {
            if (Math.floor(T * 3) % 2) { g.fillStyle = INK; g.fillRect(pad + g.measureText(part).width + 1, pad + lh * row + lh * .05, f * .5, lh * .85); }
            break;
          }
          budget -= s.length + 6; row++;
        }
        break;
      }
      case "wave": {
        title("AUDIO");
        const emo = ["happy", "neutral", "sad", "angry"][Math.floor(T / 1.6) % 4];
        g.font = mono(700, fs * .85); g.fillStyle = HOT; g.textAlign = "right";
        g.fillText(emo, w - pad, pad + fs * .8); g.textAlign = "left";
        g.strokeStyle = INK; g.lineWidth = Math.max(1.5, h * .03); g.beginPath();
        for (let x = pad; x <= w - pad; x += 2) {
          const y = h * .63 + Math.sin(x / (w * .035) - T * 5) * Math.sin(x / (w * .16) + T * 1.3) * h * .22;
          x === pad ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.stroke();
        break;
      }
      case "doc": {
        const dw = w * .44, dh = h - pad * 2;
        g.fillStyle = inkA(.12); g.fillRect(pad, pad, dw, dh);
        g.strokeStyle = inkA(.6); g.lineWidth = 1; g.strokeRect(pad + .5, pad + .5, dw - 1, dh - 1);
        g.fillStyle = INK;
        for (let i = 0; i < 7; i++) g.fillRect(pad + dw * .1, pad + dh * (.1 + i * .12), dw * (.5 + .3 * ((i * 37) % 10) / 10), Math.max(2, h * .025));
        const p = (T * .4) % 1, sy = pad + p * dh;
        g.fillStyle = HOT; g.fillRect(pad - 2, sy, dw + 4, Math.max(2, h * .022));
        g.font = mono(700, fs * .85);
        const done = Math.floor(p * 5);
        ["total", "date", "tax", "vendor"].forEach((f, i) => {
          g.fillStyle = i < done ? INK : inkA(.3);
          g.fillText(`${f} ${i < done ? "✓" : "·"}`, pad + dw + pad * 1.5, pad + fs * (1 + i * 1.3));
        });
        break;
      }
      case "radar": {
        const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - pad * .6;
        g.strokeStyle = INK; g.lineWidth = Math.max(1.2, R * .03);
        [1, .66, .33].forEach((k) => { g.beginPath(); g.arc(cx, cy, R * k, 0, 7); g.stroke(); });
        g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
        const a = T * 2.2;
        g.fillStyle = inkA(.25); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, a - .7, a); g.fill();
        [[.4, 1.1], [.75, 2.6], [.55, 4.4], [.85, 5.5]].forEach(([rr, aa]) => {
          const lit = (((a - aa) % 6.283) + 6.283) % 6.283 < 1.3;
          g.fillStyle = lit ? HOT : INK;
          g.beginPath(); g.arc(cx + Math.cos(aa) * R * rr, cy + Math.sin(aa) * R * rr, R * (lit ? .09 : .055), 0, 7); g.fill();
        });
        break;
      }
      case "status": {
        title("SYSTEM");
        g.font = mono(700, fs * .85);
        [["ocr", .82], ["llm", .64], ["mcp", .9], ["brain", .45]].forEach(([n, v], i) => {
          const y = pad + fs * (2.1 + i * 1.3), bw = (w - pad * 2) * .58;
          const val = Math.min(1, v + .1 * Math.sin(T * 1.8 + i * 1.7));
          g.fillStyle = INK; g.fillText(n, pad, y + fs * .3);
          g.fillStyle = inkA(.18); g.fillRect(w - pad - bw, y - fs * .32, bw, fs * .58);
          g.fillStyle = i === 3 ? HOT : INK; g.fillRect(w - pad - bw, y - fs * .32, bw * val, fs * .58);
        });
        break;
      }
      case "mini": {
        for (let i = 0; i < 5; i++) {
          const v = .3 + .6 * Math.abs(Math.sin(T * 2 + i));
          g.fillStyle = INK; g.fillRect(w * (.12 + i * .16), h * (.85 - .65 * v), w * .1, h * .65 * v);
        }
        break;
      }
      default: break; // "glow" / "pulse": a bare lit screen
    }

    // compose: glass, glowing content in the safe box, then a trim line that follows this screen's own outline
    main.drawImage(st.tex, 0, 0);
    if (st.k === "pulse") { main.fillStyle = `rgba(255,240,170,${.12 + .12 * Math.sin(T * 3)})`; main.fillRect(0, 0, W0, H0); }
    main.save();
    main.drawImage(st.ic, st.box[0], st.box[1]); main.restore();
    const inset = Math.max(2, Math.min(W0, H0) * .035), cxp = W0 / 2, cyp = H0 / 2;
    const P2 = st.pts.map(([x, y]) => { const X = x / 100 * W0, Y = y / 100 * H0; return [X + (cxp - X) / Math.max(cxp, 1) * inset * 1.2, Y + (cyp - Y) / Math.max(cyp, 1) * inset * 1.2]; });
    main.strokeStyle = inkA(.5); main.lineWidth = Math.max(1, W0 / 260); main.beginPath();
    P2.forEach(([x, y], k) => (k ? main.lineTo(x, y) : main.moveTo(x, y))); main.closePath(); main.stroke();
    // corner ticks where the outline bends, like UI brackets hugging the shape
    main.fillStyle = HOT;
    P2.forEach(([x, y]) => main.fillRect(x - 1.5, y - 1.5, 3, 3));
    main.fillStyle = "rgba(110,40,0,.06)";
    for (let y = 0; y < H0; y += 3) main.fillRect(0, y, W0, 1);
    const since = t - st.on;
    if (since < 300) { main.fillStyle = `rgba(255,255,255,${Math.max(0, 1 - since / 300)})`; main.fillRect(0, 0, W0, H0); }
  }

  // ------------------------------------------------ console LEDs
  for (let i = 0; i < 16; i++) {
    const l = document.createElement("i");
    l.style.background = ["#2ee6ff", "#ff4f9a", "#ffc828"][i % 3];
    l.style.animationDelay = `${(i * 0.13).toFixed(2)}s`;
    $("leds").appendChild(l);
  }

  // ------------------------------------------------ stars
  const sc = $("stars"), sg = sc.getContext("2d");
  const stars = Array.from({ length: 160 }, () => ({ x: Math.random(), y: Math.random() * .92, r: .5 + Math.random() * 1.4, p: Math.random() * 6.28 }));
  const sizeStars = () => { sc.width = sc.clientWidth * devicePixelRatio; sc.height = sc.clientHeight * devicePixelRatio; };
  sizeStars(); addEventListener("resize", sizeStars);

  // ------------------------------------------------ interaction
  let mx = 0, my = 0, tx = 0, ty = 0, auto = true;
  stage.addEventListener("pointermove", (e) => {
    const r = stage.getBoundingClientRect();
    mx = ((e.clientX - r.left) / r.width) * 2 - 1;
    my = ((e.clientY - r.top) / r.height) * 2 - 1;
    auto = false;
    tip.style.left = `${Math.max(8, Math.min(e.clientX - r.left + 16, r.width - tip.offsetWidth - 8))}px`;
    tip.style.top = `${Math.min(e.clientY - r.top + 16, r.height - tip.offsetHeight - 8)}px`;
  });
  stage.addEventListener("pointerleave", () => { auto = true; });
  holo.addEventListener("pointerenter", () => { hovering = true; glitch(1e9); });
  holo.addEventListener("pointerleave", () => { hovering = false; holo.classList.remove("glitch"); });
  holo.addEventListener("click", () => glitch(450));
  holo.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); holo.click(); } });

  const layers = document.querySelectorAll(".layer[data-depth]");
  let last = -1e9;
  function frame(t) {
    if (auto) { mx = Math.sin(t / 2600) * .35; my = Math.cos(t / 3100) * .25; }
    tx += (mx - tx) * .08; ty += (my - ty) * .08;
    stage.style.transform = `rotateY(${tx * 3.5}deg) rotateX(${-ty * 2.5}deg)`;
    layers.forEach((l) => { const d = +l.dataset.depth; l.style.transform = `translate(${-tx * d * 30}px, ${-ty * d * 20}px)`; });
    const s = t / 1000;
    for (const m of mons) {
      const on = reduce ? 1 : Math.min(1, Math.max(0, (t - m.on) / 300));
      const cyc = t % 11000, fl = cyc > m.flickerAt && cyc < m.flickerAt + 140 && !m.hover ? (Math.floor(t / 35) % 2 ? .3 : .9) : 1;
      const fx = Math.sin(s * m.fx * 6.28 + m.ph) * m.ax, fy = Math.sin(s * m.fy * 6.28 + m.ph * 1.3) * m.ay;
      const rot = m.hover ? m.r * .3 : m.r + Math.sin(s * m.fr * 6.28 + m.ph) * m.ra;
      const px = -tx * m.z * 34, py = -ty * m.z * 22;
      m.el.style.transform = `translate(${(px + fx).toFixed(2)}px, ${(py + fy).toFixed(2)}px) rotate(${rot.toFixed(2)}deg) ` +
        `perspective(${Math.round(500 + 400 * m.z)}px) rotateY(${(m.yaw + tx * 12 * m.z).toFixed(2)}deg) rotateX(${(m.pitch - ty * 9 * m.z).toFixed(2)}deg) scale(${m.hover ? 1.14 : 1}, ${(m.hover ? 1.14 : 1) * on})`;
      m.el.style.opacity = on ? fl : 0;
      if (m.led) m.led.style.background = Math.floor(t / 420 + m.ph) % 5 ? "#2ee6ff" : "#ff4f9a";
    }
    inner.style.transform = `rotateY(${tx * 18}deg) rotateX(${-ty * 10}deg) translate(${tx * 10}px, ${ty * 6}px)`;
    panel.style.transform = `translate(${-tx * 8}px, ${-ty * 6}px)`;
    if (t - last > 33) {
      last = t;
      for (const m of mons) draw(m, t);
      sg.clearRect(0, 0, sc.width, sc.height);
      for (const st of stars) {
        const a = .45 + .55 * (.5 + .5 * Math.sin(t / 500 + st.p));
        const x = (((st.x - (t / 400000) * st.r) % 1) + 1) % 1;
        sg.fillStyle = `rgba(255,255,255,${a})`;
        sg.beginPath(); sg.arc(x * sc.width, st.y * sc.height, st.r * devicePixelRatio, 0, 6.29); sg.fill();
      }
    }
    if (!reduce) requestAnimationFrame(frame);
  }
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  requestAnimationFrame(frame);
  addEventListener("resize", () => { if (reduce) requestAnimationFrame(frame); });

  // ------------------------------------------------ 3D tilt on cards
  document.querySelectorAll(".tilt").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      card.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-3px)`;
    });
    card.addEventListener("pointerleave", () => { card.style.transform = ""; });
  });
})();

// ------------------------------------------------ project diagrams: illustrated model flows
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const CYCLE = 4.8, STEP = CYCLE / 5;
  const cap = (x, y, t) => `<text class="cap" x="${x}" y="${y}">${t}</text>`;
  const d = (i) => `style="animation-delay:${i}s"`;
  const face = (x, y, mood, i) => {
    const m = { happy: `M${x - 5} ${y + 3}q5 5 10 0`, sad: `M${x - 5} ${y + 6}q5 -5 10 0`, angry: `M${x - 5} ${y + 5}h10`, calm: `M${x - 4} ${y + 4}q4 2 8 0` }[mood];
    const brow = mood === "angry" ? `<path class="lnw thin" d="M${x - 7} ${y - 7}l5 2M${x + 7} ${y - 7}l-5 2"/>` : "";
    return `<g class="mood" ${d(i * 1.2)}><circle class="fd lnw" cx="${x}" cy="${y}" r="12"/><circle class="fw" cx="${x - 4}" cy="${y - 2}" r="1.6"/><circle class="fw" cx="${x + 4}" cy="${y - 2}" r="1.6"/>${brow}<path class="lnw" d="${m}"/></g>`;
  };
  const gauge = (x, y, i, L) => `<path class="lnw dimln" d="M${x - 14} ${y}a14 14 0 0 1 28 0"/><path class="ln" d="M${x - 14} ${y}a14 14 0 0 1 7 -12.1"/>` +
    `<line class="ln needle" style="transform-origin:${x}px ${y}px;animation-delay:${i * .5}s" x1="${x}" y1="${y}" x2="${x}" y2="${y - 11}"/><circle class="fa" cx="${x}" cy="${y}" r="2.4"/>` +
    `<text class="cap" x="${x}" y="${y + 14}">${L}</text>`;
  const doc = (x, y, w, h, rows = 4) => `<rect class="fd lnw" x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/>` +
    Array.from({ length: rows }, (_, i) => `<rect class="fw soft" x="${x + 7}" y="${y + 9 + i * (h - 14) / rows}" width="${(w - 14) * [1, .7, .85, .55, .9][i % 5]}" height="3" rx="1.5"/>`).join("");
  const vec = (x, y, n, cls, i) => Array.from({ length: n }, (_, k) => `<rect class="${cls} cell" ${d(i + k * .12)} x="${x + k * 11}" y="${y}" width="9" height="9" rx="2"/>`).join("");

  const ART = {
    ser: {
      art: [
        // speaker and sound rings
        `<circle class="fd lnw" cx="50" cy="118" r="16"/><path class="fd lnw" d="M22 178q28 -44 56 0z"/>` +
        [0, 1, 2].map((i) => `<path class="ln ring" ${d(i * .35)} d="M${78 + i * 9} ${104 - i * 5}a${20 + i * 8} ${20 + i * 8} 0 0 1 0 ${28 + i * 10}"/>`).join("") + cap(56, 206, "voice"),
        // spectrogram
        `<rect class="fd lnw" x="148" y="52" width="86" height="54" rx="6"/>` +
        Array.from({ length: 12 }, (_, i) => `<rect class="fa eq" ${d((i * .17) % 1)} x="${156 + i * 6.2}" y="${62}" width="4" height="36" rx="1.5"/>`).join("") + cap(191, 124, "sound"),
        // transcript bubble
        `<path class="fs ln" d="M154 178h76a6 6 0 0 1 6 6v26a6 6 0 0 1 -6 6h-52l-10 9v-9h-14a6 6 0 0 1 -6 -6v-26a6 6 0 0 1 6 -6z"/>` +
        [0, 1, 2].map((i) => `<rect class="fw soft type" ${d(i * .4)} x="158" y="${186 + i * 8}" width="${[64, 48, 56][i]}" height="3" rx="1.5"/>`).join("") + cap(191, 240, "words"),
        // attention fusion
        `<circle class="fs ln" cx="304" cy="140" r="26"/><circle class="fs ln" cx="332" cy="140" r="26"/>` +
        [-14, -5, 5, 14].map((o, i) => `<line class="lnw beam" ${d(i * .25)} x1="290" y1="${140 + o}" x2="346" y2="${140 - o}"/>`).join("") +
        `<circle class="fa core" cx="318" cy="140" r="8"/>` + cap(318, 190, "attention fusion"),
        // emotions + dimensions
        face(422, 78, "happy", 0) + face(452, 78, "calm", 1) + face(482, 78, "sad", 2) + face(512, 78, "angry", 3) + cap(467, 108, "emotion"),
        gauge(428, 204, 0, "V") + gauge(467, 204, 1, "A") + gauge(506, 204, 2, "D"),
      ],
      wires: [["M86 140C118 140 118 80 146 80", 0], ["M86 140C118 140 118 197 150 197", 0], ["M236 80C266 80 262 132 278 136", 1],
        ["M240 197C266 197 262 148 278 144", 1], ["M358 136C384 132 384 80 408 80", 2], ["M358 144C384 148 384 196 412 198", 2]],
    },
    phq: {
      art: [
        `<path class="fs ln pop" ${d(0)} d="M20 92h64a6 6 0 0 1 6 6v14a6 6 0 0 1 -6 6h-56l-8 7z"/>` +
        `<path class="fd lnw pop" ${d(.5)} d="M38 130h64a6 6 0 0 1 6 6v14a6 6 0 0 1 -6 6h-64a6 6 0 0 1 -6 -6v-14a6 6 0 0 1 6 -6zM96 156l8 8v-8"/>` +
        `<path class="fs ln pop" ${d(1)} d="M20 168h50a6 6 0 0 1 6 6v12a6 6 0 0 1 -6 6h-42l-8 6z"/>` +
        `<rect class="fw soft" x="28" y="102" width="40" height="3" rx="1.5"/><rect class="fw soft" x="44" y="141" width="50" height="3" rx="1.5"/><rect class="fw soft" x="28" y="178" width="30" height="3" rx="1.5"/>` + cap(62, 216, "interview"),
        doc(150, 100, 58, 78, 6) + `<rect class="fa hl" ${d(.3)} x="156" y="119" width="30" height="5" rx="2"/><rect class="fa hl" ${d(1.1)} x="156" y="155" width="38" height="5" rx="2"/>` +
        `<g class="scan"><circle class="fd ln" cx="194" cy="124" r="11"/><path class="ln" d="M202 132l9 9"/></g>` + cap(180, 198, "find cues"),
        [2, 1, 0].map((i) => `<g transform="rotate(${(i - 1) * 7} 292 76)">${doc(270 + i * 3, 48 + i * 2, 44, 54, 3)}</g>`).join("") +
        `<rect class="fa" x="276" y="56" width="18" height="3" rx="1.5"/>` + cap(294, 126, "evidence"),
        `<rect class="fs ln" x="272" y="182" width="42" height="42" rx="6"/>` +
        [0, 1, 2].map((i) => `<path class="ln thin" d="M${280 + i * 13} 182v-7M${280 + i * 13} 224v7M272 ${190 + i * 13}h-7M314 ${190 + i * 13}h7"/>`).join("") +
        `<rect class="fa core" x="284" y="194" width="18" height="18" rx="3"/>` + cap(293, 250, "LLM adapters"),
        `<path class="fs ln" d="M402 104l26 10v22c0 18 -12 28 -26 34c-14 -6 -26 -16 -26 -34v-22z"/><path class="ln tick" d="M390 138l8 8 16 -18"/>` + cap(402, 196, "rule checks"),
        `<rect class="fd lnw" x="472" y="100" width="62" height="84" rx="5"/><rect class="fs ln" x="490" y="94" width="26" height="10" rx="3"/>` +
        [0, 1, 2, 3].map((i) => `<rect class="fw soft" x="480" y="${116 + i * 16}" width="14" height="3" rx="1.5"/><rect class="fa fill" ${d(.3 + i * .35)} x="498" y="${114 + i * 16}" width="${[28, 20, 26, 16][i]}" height="7" rx="2"/>`).join("") +
        cap(503, 204, "record"),
      ],
      wires: [["M96 140C120 140 124 140 146 140", 0], ["M210 128C238 118 244 82 264 80", 1], ["M210 152C238 162 244 200 262 202", 1],
        ["M320 80C350 84 356 124 374 130", 2], ["M322 202C350 198 356 156 374 150", 2], ["M432 140C448 140 454 140 468 140", 3]],
    },
    bm3: {
      art: [
        `<rect class="fd lnw" x="28" y="36" width="50" height="40" rx="5"/><path class="fa" d="M48 46h10v6l4 4v14h-18v-14l4 -4z"/>` + cap(53, 90, "image") +
        doc(28, 112, 50, 36, 3) + cap(53, 162, "text") +
        [0, 1, 2].map((i) => `<circle class="fw" cx="32" cy="${190 + i * 14}" r="4"/><rect class="fa" x="70" y="${186 + i * 14}" width="8" height="8" rx="2"/>`).join("") +
        `<path class="lnw thin" d="M36 190L70 204M36 190L70 218M36 204L70 190M36 218L70 204M36 218L70 190"/>` + cap(53, 240, "clicks"),
        vec(134, 52, 6, "fa", 0) + vec(134, 136, 6, "fw", .3) + vec(134, 210, 6, "fc", .6) + cap(166, 246, "encode"),
        // fused item as a cube
        `<g class="spin"><path class="fa" d="M290 112l26 14v30l-26 14z" opacity=".95"/><path class="fw" d="M290 112l-26 14v30l26 14z" opacity=".85"/><path class="fc" d="M290 112l26 14l-26 14l-26 -14z"/></g>` +
        `<path class="lnw thin" d="M290 140v30M264 126l26 14 26 -14"/>` + cap(290, 196, "fused item"),
        `<path class="lnw" d="M396 176v-50M380 178h32"/><g class="tilt" style="transform-origin:396px 124px"><path class="ln" d="M366 124h60"/>` +
        `<path class="lnw thin" d="M370 124l-6 18M370 124l6 18M422 124l-6 18M422 124l6 18"/><path class="fs ln" d="M360 142h20a10 6 0 0 1 -20 0z"/><path class="fd lnw" d="M412 142h20a10 6 0 0 1 -20 0z"/>` +
        `<rect class="fa" x="365" y="131" width="10" height="9" rx="2"/><rect class="fw soft" x="417" y="132" width="10" height="8" rx="2"/></g>` + cap(396, 198, "pairwise rank"),
        [0, 1, 2, 3].map((i) => `<g class="row" ${d(i * .25)}><rect class="${i ? "fd lnw" : "fs ln"}" x="466" y="${92 + i * 24}" width="72" height="20" rx="4"/>` +
          `<rect class="${i ? "fw soft" : "fa"}" x="471" y="${96 + i * 24}" width="12" height="12" rx="2"/><rect class="fw soft" x="488" y="${100 + i * 24}" width="${[40, 32, 36, 26][i]}" height="3" rx="1.5"/></g>`).join("") +
        cap(502, 204, "top picks"),
      ],
      wires: [["M82 56C104 56 110 56 130 56", 0], ["M82 130C104 130 110 140 130 140", 0], ["M82 204C104 204 110 214 130 214", 0],
        ["M202 56C236 56 244 112 262 122", 1], ["M202 140C230 140 240 140 260 140", 1], ["M202 214C236 214 244 168 262 158", 1],
        ["M320 140C340 140 344 136 360 134", 2], ["M434 134C448 136 452 140 462 140", 3]],
    },
    phys: {
      art: [
        `<rect class="fd lnw" x="22" y="92" width="90" height="90" rx="8"/><path class="fs ln" d="M32 168h70l-70 -40z"/>` +
        `<g transform="rotate(-29.7 56 146)"><rect class="fa" x="48" y="134" width="16" height="12" rx="2"/></g><path class="ln thin" d="M62 150l12 7"/>` +
        `<circle class="fa core" cx="106" cy="98" r="10"/><text class="q" x="106" y="102">?</text>` + cap(67, 204, "question"),
        `<path class="fs ln" d="M180 116l24 24 -24 24 -24 -24z"/><path class="lnw route1" d="M204 140l12 -12"/><path class="lnw route2" d="M204 140l12 12"/>` +
        `<circle class="fa core" cx="180" cy="140" r="5"/>` + cap(180, 188, "router"),
        [[0, 3], [1, 4], [2, 2]].map(([c, n]) => Array.from({ length: n }, (_, k) => [276 + c * 22, 74 - (n - 1) * 8 + k * 16])).reduce((acc, col, c, all) => {
          let s = acc; if (c < all.length - 1) for (const [x1, y1] of col) for (const [x2, y2] of all[c + 1]) s += `<line class="lnw thin net" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; return s;
        }, "") + [[0, 3], [1, 4], [2, 2]].map(([c, n]) => Array.from({ length: n }, (_, k) => `<circle class="${c === 1 ? "fa core" : "fw"}" ${d(k * .2)} cx="${276 + c * 22}" cy="${74 - (n - 1) * 8 + k * 16}" r="4.5"/>`).join("")).join("") +
        cap(298, 124, "fine-tuned LLM"),
        `<rect class="fd lnw" x="278" y="176" width="42" height="56" rx="6"/><rect class="fs ln" x="284" y="182" width="30" height="12" rx="2"/>` +
        Array.from({ length: 9 }, (_, i) => `<rect class="fw soft key" ${d(i * .19)} x="${285 + (i % 3) * 10}" y="${199 + Math.floor(i / 3) * 10}" width="7" height="7" rx="1.5"/>`).join("") + cap(299, 250, "solver"),
        `<path class="ln" d="M394 110c-10 0 -10 6 -10 14s-6 16 -12 16c6 0 12 8 12 16s0 14 10 14M422 110c10 0 10 6 10 14s6 16 12 16c-6 0 -12 8 -12 16s0 14 -10 14"/>` +
        [0, 1, 2].map((i) => `<path class="ln thin tick" ${d(.4 + i * .4)} d="M398 ${126 + i * 14}l4 4 8 -8"/>`).join("") + cap(408, 196, "schema check"),
        `<rect class="fd lnw" x="470" y="104" width="68" height="72" rx="8"/><circle class="fs ln" cx="504" cy="130" r="14"/><path class="ln tick" d="M497 130l5 5 9 -10"/>` +
        `<rect class="fa" x="484" y="152" width="40" height="14" rx="7"/><text class="unit" x="504" y="162">m/s</text>` + cap(504, 196, "answer + unit"),
      ],
      wires: [["M114 140C134 140 140 140 154 140", 0], ["M216 128C240 112 246 76 262 74", 1], ["M216 152C240 168 246 204 274 204", 1],
        ["M328 74C356 78 362 122 374 128", 2], ["M322 204C352 200 360 158 374 152", 2], ["M448 140C456 140 460 140 466 140", 3]],
    },
  };

  for (const el of document.querySelectorAll(".screen[data-diagram]")) {
    const spec = ART[el.dataset.diagram]; if (!spec) continue;
    let wires = "", packets = "";
    for (const [p, stage] of spec.wires) {
      wires += `<path class="wire" d="${p}"/>`;
      if (reduce) continue;
      for (const off of [0, .14]) {                              // a short train of two packets per hop
        const t0 = Math.min(.96, (stage * STEP) / CYCLE + off * .35), t1 = Math.min(.99, t0 + STEP / CYCLE);
        const kt = `0;${t0.toFixed(3)};${t1.toFixed(3)};1`;
        packets += `<circle class="pk" r="${off ? 2.2 : 3.4}"><animateMotion dur="${CYCLE}s" repeatCount="indefinite" path="${p}" keyPoints="0;0;1;1" keyTimes="${kt}" calcMode="linear"/>` +
          `<animate attributeName="opacity" dur="${CYCLE}s" repeatCount="indefinite" values="0;1;0;0" keyTimes="${kt}" calcMode="discrete"/></circle>`;
      }
    }
    el.innerHTML = `<svg class="dg" viewBox="0 0 560 280" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${wires}${spec.art.join("")}${packets}</svg>`;
  }
})();
