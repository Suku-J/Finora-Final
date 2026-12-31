// Scroll moves the camera. No wheel, keyboard or touch gestures are captured.
window.FinoraFlight = (() => {
  const clamp = (n) => Math.max(0, Math.min(1, n));
  const ease = (n) => n * n * (3 - 2 * n);
  const scenes = [
    ["Overview", "cards", "#a997ff"],
    ["Budget", "limit", "#5ff7db"],
    ["Goals", "target", "#f199ed"],
    ["Forecast", "trend", "#64cdff"],
  ];

  // The rings live at different depths. Each has two illuminated arcs and
  // a set of highlights that move through the camera plane during a handoff.
  function arcSet(layer) {
    const rig = document.createElement("div");
    rig.className = "light-rig";
    rig.innerHTML = [0, 1, 2]
      .map(
        (i) =>
          `<div class="arc-track"><div class="arc-wheel">${Array.from(
            { length: 8 },
            (_, j) => `<i style="--a:${j * 45 + i * 27}deg"></i>`,
          ).join("")}</div></div>`,
      )
      .join("");
    layer.prepend(rig);
    return rig;
  }

  // Welcome-page rings on one canvas; same geometry as the .light-rig CSS.
  function canvasRings(host, layer) {
    const cv = document.createElement("canvas"), g = cv.getContext?.("2d");
    if (!g) return null;
    cv.className = "rig-canvas";
    cv.setAttribute("aria-hidden", "true");
    layer.append(cv);
    const TAU = Math.PI * 2, rad = Math.PI / 180;
    // inset, z, rotateZ, rotateX, seconds per turn (negative is reverse), colour
    const rings = [[0, -95, 22, 58, 14], [-0.07, -20, -33, 62, -19, "#bea7ff"], [0.04, 20, 85, 39, 25, "#76f6e3"]];
    const sprites = new Map();
    let W = 0, H = 0, time = 0, last = 0, step = 0, burst = 0;
    function sprite(color, r) {
      const key = color + r;
      if (!sprites.has(key)) {
        const c = document.createElement("canvas"), x = c.getContext("2d"), R = r + 18;
        c.width = c.height = R * 4;
        x.scale(2, 2);
        const tone = x.createRadialGradient(R, R, 0, R, R, R);
        const hex = (a) => color + Math.round(a * 255).toString(16).padStart(2, "0");
        [[0, 1], [(r + 1) / R, 0.85], [(r + 5) / R, 0.4], [(r + 10) / R, 0.12], [1, 0]]
          .forEach(([at, a]) => tone.addColorStop(at, hex(a)));
        x.fillStyle = tone;
        x.fillRect(0, 0, R * 2, R * 2);
        x.fillStyle = "#f3ffff";
        x.beginPath();
        x.arc(R, R, r, 0, TAU);
        x.fill();
        sprites.set(key, c);
      }
      return sprites.get(key);
    }
    // Two comet arcs, matching the old conic gradient.
    const glow = (f) =>
      f > 0.09 && f < 0.26 ? Math.min((f - 0.09) / 0.16, (0.26 - f) / 0.01)
        : f > 0.7 && f < 0.8 ? Math.min((f - 0.7) / 0.09, (0.8 - f) / 0.01) : 0;
    function render() {
      const w = layer.offsetWidth, h = layer.offsetHeight;
      if (!w || !h) return;
      const d = Math.min(window.devicePixelRatio || 1, 1.5);
      if (w !== W || h !== H || cv.width !== Math.round(w * 1.4 * d)) {
        W = w;
        H = h;
        cv.width = Math.round(w * 1.4 * d);
        cv.height = Math.round(h * 1.4 * d);
      }
      g.setTransform(d, 0, 0, d, cv.width / 2, cv.height / 2);
      g.clearRect(-w, -h, w * 2, h * 2);
      const beam = host.style.getPropertyValue("--beam") || "#a997ff";
      const c = burst * 37 * rad, a2 = step * 107 * rad;
      const dot = Math.max(2, Math.min(5, innerWidth * 0.0035)) / 2;
      const shapes = rings.map(([inset, tz, rz, rx, secs, fixed]) => {
        const turn = (time / (secs * 1000)) * TAU;
        const at = (u) => {
          const x0 = w * (0.5 - inset) * Math.cos(u), y0 = h * (0.5 - inset) * Math.sin(u);
          const x1 = x0 * Math.cos(turn) - y0 * Math.sin(turn), y1 = x0 * Math.sin(turn) + y0 * Math.cos(turn);
          const y2 = y1 * Math.cos(rx * rad), z2 = y1 * Math.sin(rx * rad);
          const x3 = x1 * Math.cos(rz * rad) - y2 * Math.sin(rz * rad), y3 = x1 * Math.sin(rz * rad) + y2 * Math.cos(rz * rad);
          const x4 = x3 * Math.cos(c) + (z2 + tz) * Math.sin(c), z4 = -x3 * Math.sin(c) + (z2 + tz) * Math.cos(c);
          const z = z4 + burst * 235, k = (1050 - 15) / (1050 - z);
          return [(x4 * Math.cos(a2) - y3 * Math.sin(a2)) * k, (x4 * Math.sin(a2) + y3 * Math.cos(a2)) * k, z, k];
        };
        return { at, color: fixed || beam, points: Array.from({ length: 101 }, (_, i) => at((i / 100) * TAU - TAU / 4)) };
      });
      const draw = (near) => {
        for (const { at, color, points } of shapes) {
          g.strokeStyle = color;
          // One path for the faint ring; only the bright arcs stroke per segment.
          const seg = (i) => (points[i][2] + points[i + 1][2]) / 2 > 14 === near;
          const line = (i) => {
            g.moveTo(points[i][0], points[i][1]);
            g.lineTo(points[i + 1][0], points[i + 1][1]);
          };
          g.beginPath();
          for (let i = 0; i < 100; i++) if (seg(i)) line(i);
          g.globalAlpha = 0.21;
          g.lineWidth = 1;
          g.stroke();
          g.globalAlpha = 0.025;
          g.lineWidth = 16;
          g.stroke();
          g.lineWidth = 1.5;
          for (let i = 9; i < 80; i++) {
            const lit = glow((i + 0.5) / 100);
            if (!lit || !seg(i)) continue;
            g.globalAlpha = 0.79 * lit;
            g.beginPath();
            line(i);
            g.stroke();
          }
          for (let j = 0; j < 8; j++) {
            const i = rings.findIndex((r) => (r[5] || beam) === color);
            const [x, y, z, k] = at((j * 45 + i * 27 - 90) * rad);
            if (z > 14 !== near) continue;
            const small = j % 2, img = sprite(color, dot), size = (img.width / 2) * k * (small ? 0.6 : 1);
            g.globalAlpha = small ? 0.55 : 1;
            g.drawImage(img, x - size / 2, y - size / 2, size, size);
          }
        }
      };
      draw(false);
      // The film hid the far half of each ring; punch out the same circle.
      g.globalCompositeOperation = "destination-out";
      g.globalAlpha = 1 - burst;
      g.save();
      g.scale(w / 2, h / 2);
      const hole = g.createRadialGradient(0, 0, 0.77, 0, 0, 1);
      hole.addColorStop(0, "#000");
      hole.addColorStop(1, "#0000");
      g.fillStyle = hole;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
      g.globalCompositeOperation = "source-over";
      draw(true);
    }
    return {
      set(s2, b2) {
        step = s2;
        burst = b2;
      },
      // Advances by elapsed time; returns true while more frames are wanted.
      tick(now, running) {
        if (running && last) time += Math.min(now - last, 100);
        last = running ? now : 0;
        render();
        return running;
      },
    };
  }

  function welcome(field, host, layer, art, original) {
    const road = document.createElement("div");
    road.className = "flight-path";
    field.before(road);
    road.append(field);
    const rings = canvasRings(host, layer);
    const planes = scenes.map(([name, file, color], i) => {
      const plane = document.createElement("div");
      plane.className = "flight-plane";
      const film = i ? original.cloneNode(false) : original;
      if (i) {
        film.poster = file + ".webp?release=9";
        film.src = file + ".mp4?release=9";
        film.muted = true;
        film.loop = true;
        film.preload = "auto";
      }
      plane.append(film);
      art.append(plane);
      return { plane, film, name, color };
    });
    const dial = document.createElement("div");
    dial.className = "scene-index";
    dial.setAttribute("aria-hidden", "true");
    dial.innerHTML = "<span></span><i></i><b></b>";
    host.append(dial);
    const hint = dial.querySelector("span"),
      name = dial.querySelector("b");
    let current = -1,
      playing = false,
      active = false,
      shown = null,
      last = 0;
    function play(on) {
      if (on && playing) return;
      playing = on;
      const film = planes[current]?.film;
      if (on) film?.play().catch(() => {});
      else film?.pause();
    }
    function paint(progress) {
      const position = progress * (planes.length - 1);
      const page = Math.min(Math.floor(position), planes.length - 2);
      const t = ease(clamp((position - page - 0.09) / 0.82));
      const step = page + t;
      const nearest = page + (t >= 0.44 ? 1 : 0);
      if (current !== nearest) {
        const resume = playing;
        play(false);
        current = nearest;
        const scene = planes[current];
        host.style.setProperty("--beam", scene.color);
        hint.textContent =
          current === 0 ? "Scroll ↓" : "0" + (current + 1) + " / 04";
        name.textContent = scene.name;
        play(resume);
      }
      dial.style.setProperty("--read", (0.25 + step * 0.25).toString());
      // The old object banks and passes in front of us. The next is
      // approaching from the opposite side at the same time.
      for (const [i, item] of planes.entries()) {
        const d = step - i;
        const outgoing = d >= 0;
        const alpha = outgoing
          ? 1 - ease(clamp((d - 0.16) / 0.48))
          : ease(clamp((d + 0.92) / 0.65));
        item.plane.hidden = alpha === 0;
        if (!alpha) continue;
        const sign = i % 2 ? -1 : 1;
        const x = sign * (outgoing ? 67 : 36) * d;
        const z = outgoing ? d * 810 : d * 1200;
        item.plane.style.opacity = alpha.toFixed(3);
        item.plane.style.transform = `translate3d(${x}%,${-d * 26}%,${z}px) rotateY(${-sign * d * 53}deg) rotateX(${d * 18}deg) rotateZ(${sign * d * 24}deg)`;
      }
      const burst = Math.sin(t * Math.PI);
      rings?.set(step, burst);
      host.style.setProperty("--flare", (0.18 + burst * 0.43).toFixed(2));
      field.style.setProperty("--shift", (progress * 125).toFixed(2) + "px");
    }
    function measure(enabled) {
      const h = field.offsetHeight;
      // A tall page (large text, landscape phone) always scrolls normally.
      active = enabled && h > 0 && h <= innerHeight * 1.15;
      road.classList.toggle("flying", active);
      road.style.setProperty("--stage-height", h + "px");
      if (!active) {
        shown = null;
        paint(0);
      }
    }
    paint(0);
    return {
      rings,
      measure,
      play,
      // Glide toward the scroll position, so one wheel notch plays the
      // whole movement instead of jumping to its end. True asks for more frames.
      draw(now) {
        if (!active) return false;
        const box = road.getBoundingClientRect();
        const target = clamp(-box.top / Math.max(1, box.height - innerHeight));
        const dt = last ? Math.min(now - last, 34) : 16;
        if (shown === null) shown = target;
        else shown += (target - shown) * (1 - Math.exp(-dt / 140));
        const moving = Math.abs(target - shown) > 0.001;
        if (!moving) shown = target;
        last = moving ? now : 0;
        paint(shown);
        return moving;
      },
    };
  }

  function workspace(field, host, layer) {
    const container = field.closest(".workspace");
    if (!container) return;
    const line = document.createElement("div");
    line.className = "scroll-light";
    line.setAttribute("aria-hidden", "true");
    line.style.setProperty(
      "--tone",
      field.closest(".content").style.getPropertyValue("--tone"),
    );
    container.querySelector(".top").append(line);
    const rig = arcSet(layer);
    function position(t, progress) {
      line.style.transform = `scaleX(${progress})`;
      host.style.setProperty(
        "--travel",
        `translate3d(0,${t * 12}%,${t * 200}px) rotateY(${t * -40}deg) rotateZ(${t * 16}deg)`,
      );
      rig.style.transform = `rotateZ(${t * 104}deg) rotateX(${t * 44}deg)`;
    }
    return {
      measure(enabled) {
        container.classList.toggle("has-depth", enabled);
        if (!enabled) position(0, 0);
      },
      draw() {
        const h = field.offsetHeight;
        const progress = clamp(
          scrollY /
            Math.max(1, document.documentElement.scrollHeight - innerHeight),
        );
        position(ease(clamp(scrollY / Math.max(1, h + 48))), progress);
      },
    };
  }

  function mount({ hero, field, host, layer, art, video, signal }) {
    const stage = hero
      ? welcome(field, host, layer, art, video)
      : workspace(field, host, layer);
    if (!stage) return;
    let requested = 0,
      enabled,
      suspended = false,
      resting = true;
    const spinning = () =>
      enabled && !suspended && !resting && !document.hidden && !document.querySelector("dialog[open]");
    function draw(now) {
      requested = 0;
      const gliding = enabled && !suspended && stage.draw(now);
      const turning = stage.rings?.tick(now || performance.now(), spinning());
      if (gliding || turning) schedule();
    }
    function schedule() {
      if (!requested && enabled && !suspended)
        requested = requestAnimationFrame(draw);
    }
    function resize() {
      stage.measure(enabled);
      stage.rings?.tick(performance.now(), false);
      schedule();
    }
    const observer = window.ResizeObserver && new ResizeObserver(resize);
    observer?.observe(hero ? field : field.closest(".workspace"));
    window.addEventListener("resize", resize, { passive: true, signal });
    window.addEventListener("scroll", schedule, { passive: true, signal });
    if (stage.rings && window.MutationObserver) {
      const dialogs = new MutationObserver(schedule);
      for (const d of document.querySelectorAll("dialog"))
        dialogs.observe(d, { attributes: true, attributeFilter: ["open"] });
      signal.addEventListener("abort", () => dialogs.disconnect(), { once: true });
    }
    signal.addEventListener(
      "abort",
      () => {
        observer?.disconnect();
        cancelAnimationFrame(requested);
        stage.play?.(false);
      },
      { once: true },
    );
    return {
      update(allowed, idle, blocked) {
        suspended = blocked;
        if (enabled !== allowed) {
          enabled = allowed;
          resize();
        }
        stage.play?.(!idle);
        resting = idle;
        if (idle) stage.rings?.tick(performance.now(), false);
        schedule();
      },
    };
  }
  return { mount };
})();
