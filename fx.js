// 3D login scene and entry fly-through. Visual only: no accounts or records are touched.
(() => {
  "use strict";
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const gate = document.querySelector("#account-gateway");
  if (calm) return;
  if (!document.createElement("canvas").getContext) return;
  const canvas = () => {
    const c = document.createElement("canvas");
    c.setAttribute("aria-hidden", "true");
    return c;
  };
  const size = (c) => {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    c.width = innerWidth * d;
    c.height = innerHeight * d;
    const g = c.getContext("2d");
    g.setTransform(d, 0, 0, d, 0, 0);
    return g;
  };
  // Pre-drawn glow sprites are far cheaper than canvas shadows on phones.
  const glow = (rgb) => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d"), f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    f.addColorStop(0, "#fff");
    f.addColorStop(0.18, `rgba(${rgb},.95)`);
    f.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = f;
    g.fillRect(0, 0, 64, 64);
    return c;
  };
  const dots = [glow("193,173,255"), glow("110,231,183")];
  const globe = Array.from({ length: 170 }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / 170, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    return [r * Math.cos(a), y, r * Math.sin(a), i % 4 ? 0 : 1];
  });

  // Background globe on the login screens.
  const bg = canvas();
  bg.className = "fx-bg";
  document.body.append(bg);
  let g, frame = 0, mx = 0, my = 0, tx = 0, ty = 0;
  function spin(t) {
    const w = innerWidth, h = innerHeight, R = Math.min(w, h) * 0.42,
      cx = w < 760 ? w / 2 : w * 0.28, cy = h * (w < 760 ? 0.22 : 0.55),
      a = t / 4200 + mx, b = 0.35 + my;
    mx += (tx - mx) * 0.06;
    my += (ty - my) * 0.06;
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = "lighter";
    for (const [x, y, z, k] of globe) {
      const X = x * Math.cos(a) - z * Math.sin(a), Z = x * Math.sin(a) + z * Math.cos(a),
        Y = y * Math.cos(b) - Z * Math.sin(b), D = y * Math.sin(b) + Z * Math.cos(b),
        s = 2.6 / (2.6 + D), r = 9 * s * s;
      g.globalAlpha = 0.25 + 0.45 * (1 - D) / 2;
      g.drawImage(dots[k], cx + X * R * s - r, cy + Y * R * s - r, r * 2, r * 2);
    }
    g.lineWidth = 1.2;
    g.globalAlpha = 0.5;
    [["#c1adff", -0.3], ["#6ee7b7", 0.5]].forEach(([color, tilt], i) => {
      g.strokeStyle = color;
      g.beginPath();
      g.ellipse(cx, cy, R * (1.25 + i * 0.12), R * (0.3 + 0.08 * Math.sin(t / 900 + i)), tilt, 0, 7);
      g.stroke();
    });
    frame = requestAnimationFrame(spin);
  }
  function sync() {
    cancelAnimationFrame(frame);
    bg.hidden = gate.hidden;
    if (gate.hidden) return;
    g = size(bg);
    frame = requestAnimationFrame(spin);
  }
  // Headings decode from random symbols whenever a login screen changes.
  function decode(el) {
    if (!el) return;
    const text = el.textContent, start = performance.now();
    el.setAttribute("aria-label", text);
    (function step(now) {
      const n = Math.floor(((now - start) / 600) * text.length);
      el.textContent = [...text].map((c, i) =>
        i < n || c === " " ? c : "#%&*+=<>/?"[Math.floor(Math.random() * 10)]).join("");
      if (n < text.length) requestAnimationFrame(step);
      else el.textContent = text;
    })(start);
  }
  new MutationObserver((list) => {
    if (list.some((m) => m.type === "attributes" && m.target === gate)) sync();
    if (list.some((m) => m.type === "childList" && m.target === gate)) decode(gate.querySelector("h2"));
  }).observe(gate, { attributes: true, attributeFilter: ["hidden"], childList: true });
  addEventListener("resize", sync);
  // The card leans toward the pointer.
  addEventListener("pointermove", (e) => {
    if (gate.hidden) return;
    const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
    tx = x * 0.7;
    ty = y * 0.4;
    if (e.pointerType === "mouse") {
      gate.style.setProperty("--ry", x * 9 + "deg");
      gate.style.setProperty("--rx", -y * 7 + "deg");
    }
  });

  // Warp through a star tunnel, then reveal the workspace. Tap to skip.
  function enter(name) {
    return new Promise((done) => {
      const box = document.createElement("div"), c = canvas(), text = document.createElement("h2");
      box.className = "fx-warp";
      text.textContent = "Welcome, " + name;
      box.append(c, text);
      document.body.append(box);
      const x = size(c), start = performance.now();
      const stars = Array.from({ length: 260 }, (_, i) => ({
        a: Math.random() * 6.283, r: 0.12 + Math.random() * 0.9, z: Math.random(), k: i % 3 ? 0 : 1,
      }));
      let id, last = start, over = false;
      const finish = () => {
        if (over) return;
        over = true;
        done();
        requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add("fx-out")));
        document.querySelector("#root").classList.add("fx-land");
        setTimeout(() => document.querySelector("#root").classList.remove("fx-land"), 950);
        setTimeout(() => { cancelAnimationFrame(id); box.remove(); }, 600);
      };
      (function fly(now) {
        const w = innerWidth, h = innerHeight, p = Math.min((now - start) / 2200, 1),
          v = (Math.min(now - last, 34) / 1000) * (0.15 + 1.9 * p * p), S = Math.max(w, h) * 0.22;
        last = now;
        x.globalCompositeOperation = "source-over";
        x.fillStyle = "rgba(8,10,24,.34)";
        x.fillRect(0, 0, w, h);
        x.globalCompositeOperation = "lighter";
        for (const s of stars) {
          s.z -= v;
          if (s.z <= 0.04) s.z += 0.96;
          const d = (s.r * S) / s.z, r = Math.min(2.5 / s.z, 22);
          x.drawImage(dots[s.k], w / 2 + Math.cos(s.a + p) * d - r, h / 2 + Math.sin(s.a + p) * d - r, r * 2, r * 2);
        }
        // Rotating hexagon gates rushing toward the viewer.
        x.strokeStyle = "rgba(193,173,255,.55)";
        for (let i = 0; i < 4; i++) {
          const z = (i / 4 + 1 - (((now - start) / 1000) * (0.35 + p)) % 1) % 1 + 0.08;
          x.beginPath();
          for (let k = 0; k <= 6; k++) {
            const a = (k * Math.PI) / 3 + p * 1.5;
            x.lineTo(w / 2 + (Math.cos(a) * S * 0.5) / z, h / 2 + (Math.sin(a) * S * 0.5) / z);
          }
          x.stroke();
        }
        id = requestAnimationFrame(fly);
      })(start);
      decode(text);
      box.onclick = finish;
      setTimeout(finish, 2400);
    });
  }
  // 3D page turn for tabs and workspace changes. The real button is clicked
  // again inside the transition, so the app's own handlers do all the work.
  const moves = '[data-action^="go:"], [data-action^="start:"], [data-action="switch"]';
  let replay = false;
  addEventListener("click", (e) => {
    const el = e.target.closest?.(moves);
    if (!el || replay || !e.isTrusted || !document.startViewTransition) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const order = [...document.querySelectorAll('aside [data-action^="go:"]')].map((b) => b.dataset.action),
      now = "go:" + document.querySelector("#root .content")?.dataset.view,
      to = el.dataset.action,
      html = document.documentElement;
    html.style.setProperty("--fx-dir", to === "switch" || order.indexOf(to) >= 0 && order.indexOf(to) < order.indexOf(now) ? -1 : 1);
    // Each destination has its own move; Transactions and others use the cube.
    const target = to.startsWith("go:") ? to.slice(3) : "Overview";
    html.dataset.fx = { "Overview": "tunnel", "Accounts": "flip", "Budget": "roll", "Goals": "door", "Upcoming": "calendar", "Forecast": "spiral", "Analytics": "deck", "Assistant": "swing", "Settings": "fold" }[target] || "cube";
    html.classList.add("fx-moving");
    const turn = document.startViewTransition(() => {
      replay = true;
      el.click();
      replay = false;
    });
    turn.finished.finally(() => html.classList.remove("fx-moving"));
  }, true);
  if (document.startViewTransition) document.documentElement.classList.add("fx-vt");
  // Click bursts and card tilt. Decoration only: nothing is cancelled or delayed,
  // and the pieces ignore the pointer.
  let turnNo = 0;
  const P = "perspective(600px) ";
  const bursts = [
    // particle sphere
    { n: 16, cls: "spark", to: (i) => { const a = i * 2.4; return `translate3d(${Math.cos(a) * 75}px,${Math.sin(a) * 75}px,${(i % 4) * 60 - 90}px) scale(.2)`; } },
    // hexagon gates
    { n: 3, cls: "hex", to: (i) => `rotateX(55deg) rotateZ(${60 + i * 30}deg) scale(${3 + i})` },
    // orbit rings
    { n: 3, cls: "ring", to: (i) => `rotateX(${70 - i * 55}deg) rotateY(${i * 60 + 180}deg) scale(${3.4 - i * 0.5})` },
    // tumbling cubes
    { n: 8, cls: "tile", to: (i) => { const a = (i * Math.PI) / 4; return `translate(${Math.cos(a) * 70}px,${Math.sin(a) * 70}px) rotateX(360deg) rotateY(280deg) scale(.3)`; } },
    // flipping rupee coins
    { n: 7, cls: "coin", text: "₹", to: (i) => `translate3d(${(i - 3) * 26}px,${-60 - ((i * 37) % 50)}px,80px) rotateY(720deg)` },
  ];
  addEventListener("pointerdown", (e) => {
    const el = e.target.closest?.('button, summary, a[href], [role="button"]');
    if (!el || el.disabled || e.button !== 0 || el.closest("#intro")) return;
    const kind = bursts[turnNo++ % bursts.length],
      host = el.closest("dialog[open]") || document.body,
      box = document.createElement("div");
    box.className = "fx-burst";
    box.setAttribute("aria-hidden", "true");
    box.style.cssText = `left:${e.clientX}px;top:${e.clientY}px`;
    for (let i = 0; i < kind.n; i++) {
      const piece = document.createElement("i");
      piece.className = kind.cls;
      piece.textContent = kind.text || "";
      box.append(piece);
      piece.animate(
        [{ transform: P + "scale(1)", opacity: 1 }, { transform: P + kind.to(i), opacity: 0 }],
        { duration: 750, delay: kind.n < 4 ? i * 70 : 0, easing: "cubic-bezier(.16,1,.3,1)", fill: "both" },
      );
    }
    host.append(box);
    setTimeout(() => box.remove(), 1000);
  }, true);
  const cards = ".card, .stat, .daily-strip, .choices button";
  let tilted = null;
  const flat = () => { if (tilted) tilted.style.transform = ""; tilted = null; };
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const el = e.target.closest?.(cards);
    if (el !== tilted) flat();
    if (!el) return;
    tilted = el;
    const r = el.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width - 0.5,
      y = (e.clientY - r.top) / r.height - 0.5,
      max = Math.min(7, 2400 / r.width);
    el.style.transform = `perspective(900px) rotateX(${-y * max}deg) rotateY(${x * max}deg)`;
  }, { passive: true });
  globalThis.FinoraFX = { enter };
  sync();
})();
