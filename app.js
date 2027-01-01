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
  function safeRect(pts) {
    const N = 20; let best = [0, 0, 1, 1], area = -1;
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) for (let c = a + 1; c <= N; c++) for (let d = b + 1; d <= N; d++) {
      const x0 = a / N, y0 = b / N, x1 = c / N, y1 = d / N, ar = (x1 - x0) * (y1 - y0) * Math.min(1, (x1 - x0) / .6);   // favour wide boxes
      if (ar <= area) continue;
      if (inside(pts, x0, y0) && inside(pts, x1, y0) && inside(pts, x1, y1) && inside(pts, x0, y1)) { area = ar; best = [x0, y0, x1, y1]; }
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

// ------------------------------------------------ project diagrams: small live model schematics
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const CYCLE = 4;                                             // seconds for one pass of data through a model
  const COL = [12, 124, 236, 348, 460], NW = 88;              // five columns in a 560 x 280 drawing
  // glyphs drawn inside a node's lower area (x, y = top-left of that area, w x h)
  const G = {
    wave: (x, y, w, h) => {
      let d = ""; for (let i = 0; i <= 80; i++) { const px = x + i * 1.5, py = y + h / 2 + Math.sin(i / 2.2) * Math.sin(i / 9) * h * .42; d += (i ? "L" : "M") + px.toFixed(1) + " " + py.toFixed(1); }
      return `<clipPath id="cw${x}${y}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#cw${x}${y})"><path class="inks wave" d="${d}"/></g>`;
    },
    lines: (x, y, w, h) => [.9, .65, .8].map((k, i) => `<rect class="dim" x="${x}" y="${y + 3 + i * 8}" width="${w * k}" height="3" rx="1.5"/>`).join(""),
    chat: (x, y, w) => `<rect class="dim" x="${x}" y="${y + 1}" width="${w * .62}" height="10" rx="4"/><rect class="ink" x="${x + w * .35}" y="${y + 15}" width="${w * .62}" height="10" rx="4"/>`,
    image: (x, y, w, h) => `<rect class="inks" x="${x}" y="${y}" width="${w}" height="${h}" rx="2"/><path class="ink" d="M${x + 4} ${y + h - 3}l${w * .3} ${-h * .55} ${w * .2} ${h * .3} ${w * .15} ${-h * .15} ${w * .25} ${h * .4}z"/><circle class="ink" cx="${x + w * .78}" cy="${y + h * .3}" r="3"/>`,
    graph: (x, y, w, h) => {
      const P = [[.1, .3], [.45, .1], [.8, .35], [.35, .8], [.75, .85]].map(([a, b]) => [x + a * w, y + b * h]);
      const E = [[0, 1], [1, 2], [0, 3], [3, 4], [2, 4], [1, 3]];
      return E.map(([a, b]) => `<line class="inks" stroke-width="1" x1="${P[a][0]}" y1="${P[a][1]}" x2="${P[b][0]}" y2="${P[b][1]}"/>`).join("") + P.map(([a, b]) => `<circle class="ink" cx="${a}" cy="${b}" r="3"/>`).join("");
    },
    chips: (x, y, w) => ["happy", "sad", "angry", "calm"].map((t, i) => `<text class="sub chip" style="animation-delay:${i * 1.6}s" x="${x + (i % 2) * w * .52}" y="${y + 9 + Math.floor(i / 2) * 13}">${t}</text>`).join(""),
    bars: (x, y, w, h) => ["V", "A", "D"].map((t, i) => `<rect class="ink bar" style="animation-delay:${i * .5}s" x="${x + 6 + i * 26}" y="${y}" width="12" height="${h - 11}"/><text class="sub" x="${x + 8 + i * 26}" y="${y + h}">${t}</text>`).join(""),
    list: (x, y, w) => [1, .8, .7, .55].map((k, i) => `<rect class="${i ? "dim" : "ink tick"}" x="${x}" y="${y + i * 7}" width="${w * k}" height="4" rx="2"/>`).join(""),
    json: (x, y) => `<text class="sub" x="${x}" y="${y + 9}">{item: 4,</text><text class="sub" x="${x}" y="${y + 21}"> cite:[3,7]}</text>`,
    check: (x, y) => `<path class="inks tick" stroke-width="2.4" d="M${x + 24} ${y + 10}l8 8 16-16"/>`,
    formula: (x, y) => `<text class="sub" x="${x}" y="${y + 9}">v = d / t</text><text class="sub tick" x="${x}" y="${y + 22}">= 12 m/s</text>`,
    fork: (x, y) => `<path class="inks" d="M${x + 6} ${y + 12}h18M${x + 24} ${y + 12}l18-9M${x + 24} ${y + 12}l18 9"/>`,
  };
  // node: [id, col, y, label, sub, glyph, kind]   edge: [from, to]
  const D = {
    ser: { nodes: [["audio", 0, 36, "Audio", "", "wave", "in"], ["text", 0, 180, "Transcript", "", "lines", "in"],
        ["ae", 1, 36, "Acoustic", "encoder", "", "op"], ["te", 1, 180, "Text", "encoder", "", "op"], ["fu", 2, 108, "Attention", "fusion", "", "op"],
        ["cls", 3, 36, "Classifier", "emotion head", "", "op"], ["reg", 3, 180, "Regressor", "VAD head", "", "op"],
        ["emo", 4, 36, "Emotion", "", "chips", "out"], ["vad", 4, 180, "Dimensions", "", "bars", "out"]],
      edges: [["audio", "ae"], ["text", "te"], ["ae", "fu"], ["te", "fu"], ["fu", "cls"], ["fu", "reg"], ["cls", "emo"], ["reg", "vad"]] },
    phq: { nodes: [["int", 0, 108, "Interview", "", "chat", "in"], ["cue", 1, 108, "Cue", "extraction", "", "op"],
        ["ret", 2, 36, "Evidence", "retrieval", "", "op"], ["llm", 2, 180, "LLM", "adapters", "", "op"], ["rule", 3, 108, "Rule", "checks", "check", "op"],
        ["rec", 4, 108, "Record", "", "json", "out"]],
      edges: [["int", "cue"], ["cue", "ret"], ["cue", "llm"], ["ret", "rule"], ["llm", "rule"], ["rule", "rec"]] },
    bm3: { nodes: [["img", 0, 14, "Image", "", "image", "in"], ["txt", 0, 108, "Text", "", "lines", "in"], ["ui", 0, 202, "Interactions", "", "graph", "in"],
        ["ie", 1, 14, "Vision", "encoder", "", "op"], ["tex", 1, 108, "Text", "encoder", "", "op"], ["ge", 1, 202, "Graph", "encoder", "", "op"],
        ["fu", 2, 108, "Fused", "item vector", "", "op"], ["bpr", 3, 108, "Pairwise", "ranking", "", "op"], ["top", 4, 108, "Top-k", "", "list", "out"]],
      edges: [["img", "ie"], ["txt", "tex"], ["ui", "ge"], ["ie", "fu"], ["tex", "fu"], ["ge", "fu"], ["fu", "bpr"], ["bpr", "top"]] },
    phys: { nodes: [["q", 0, 108, "Question", "", "lines", "in"], ["rt", 1, 108, "Router", "", "fork", "op"],
        ["llm", 2, 36, "Fine-tuned", "LLM", "", "op"], ["sol", 2, 180, "Solver", "deterministic", "", "op"], ["sch", 3, 108, "Schema", "parse", "check", "op"],
        ["ans", 4, 108, "Answer", "", "formula", "out"]],
      edges: [["q", "rt"], ["rt", "llm"], ["rt", "sol"], ["llm", "sch"], ["sol", "sch"], ["sch", "ans"]] },
  };
  const NH = 64;
  for (const el of document.querySelectorAll(".screen[data-diagram]")) {
    const spec = D[el.dataset.diagram]; if (!spec) continue;
    const N = Object.fromEntries(spec.nodes.map(([id, c, y, label, sub, glyph, kind]) => [id, { c, x: COL[c], y, label, sub, glyph, kind }]));
    const step = CYCLE / 5;                                   // a packet crosses one column gap per step
    let wires = "", packets = "", nodes = "";
    for (const [a, b] of spec.edges) {
      const A = N[a], B = N[b];
      const x1 = A.x + NW, y1 = A.y + NH / 2, x2 = B.x, y2 = B.y + NH / 2, mx = (x1 + x2) / 2;
      const d = `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
      wires += `<path class="wire" d="${d}"/>`;
      if (!reduce) {
        const t0 = (A.c * step) / CYCLE, t1 = ((A.c + 1) * step) / CYCLE;
        const kt = `0;${t0.toFixed(3)};${t1.toFixed(3)};1`;
        packets += `<circle class="pk" r="3.4"><animateMotion dur="${CYCLE}s" repeatCount="indefinite" path="${d}" keyPoints="0;0;1;1" keyTimes="${kt}" calcMode="linear"/>` +
          `<animate attributeName="opacity" dur="${CYCLE}s" repeatCount="indefinite" values="0;1;1;0" keyTimes="${kt}" calcMode="discrete"/></circle>`;
      }
    }
    for (const n of Object.values(N)) {
      const { x, y } = n, c = 7;
      const shape = `${x + c},${y} ${x + NW},${y} ${x + NW},${y + NH - c} ${x + NW - c},${y + NH} ${x},${y + NH} ${x},${y + c}`;
      nodes += `<polygon class="node ${n.kind}" points="${shape}"/>`;
      nodes += `<polygon class="flash" points="${shape}" style="animation-delay:${(n.c * step).toFixed(2)}s"/>`;
      nodes += `<text class="lbl" x="${x + 8}" y="${y + 17}">${n.label}</text>`;
      if (n.sub) nodes += `<text class="sub" x="${x + 8}" y="${y + 31}">${n.sub}</text>`;
      if (n.glyph) nodes += G[n.glyph](x + 8, y + (n.sub ? 38 : 26), NW - 16, NH - (n.sub ? 44 : 32));
      if (n.kind === "op" && !n.glyph) nodes += `<rect class="dim" x="${x + 8}" y="${y + NH - 14}" width="${NW - 16}" height="4" rx="2"/>` +
        `<rect class="ink prog" style="animation-duration:${1.2 + n.c * .3}s" x="${x + 8}" y="${y + NH - 14}" width="${NW - 16}" height="4" rx="2"/>`;
    }
    el.innerHTML = `<svg class="dg" viewBox="0 0 560 280" xmlns="${NS}" aria-hidden="true">${wires}${nodes}${packets}</svg>`;
  }
})();
