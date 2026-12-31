// The films are rendered offline. Perspective, light and the orbiting token
// are live layers, so navigating or moving the pointer has an immediate effect.
(() => {
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const assets = {
    Welcome: "cards",
    Budget: "limit",
    Forecast: "trend",
    Goals: "target",
  };
  let release = () => {},
    paused = false,
    previous = "";
  const root = document.querySelector("#root");
  const intro = document.querySelector("#intro");
  function mount(view) {
    release();
    const hero = view === "Welcome";
    const host = root.querySelector(hero ? ".wallet-art" : ".section-art");
    if (!host) return;
    const field = host.closest(hero ? ".welcome" : ".title");
    const film = assets[view];
    const changed = view !== previous;
    previous = view;
    const events = new AbortController();
    const { signal } = events;
    const layer = document.createElement("div");
    layer.className = "depth-scene";
    const art = document.createElement("div");
    art.className = "depth-object";
    if (film) {
      art.innerHTML = `<video muted playsinline disablepictureinpicture preload="none" poster="${film}.webp" src="${film}.mp4"></video>`;
    } else {
      art.classList.add("illustrated");
      art.style.backgroundPosition = host.style.backgroundPosition;
    }
    const token = document.createElement("div");
    if (!film) {
      token.className = "token";
      token.innerHTML =
        "<i><span>₹</span></i><i><span>₹</span></i>" +
        Array.from(
          { length: 24 },
          (_, j) => `<b style="--angle:${15 * j}deg"></b>`,
        ).join("");
    }
    layer.append(art);
    if (!film) layer.append(token);
    const orbit = document.createElement("div");
    orbit.className = "traces";
    orbit.innerHTML = "<i></i><i></i>";
    layer.prepend(orbit);
    host.replaceChildren(layer);
    host.classList.add("enhanced");
    const video = art.querySelector("video");
    if (video) {
      video.muted = true;
      video.loop = hero;
    }
    const flight = window.FinoraFlight?.mount({
      hero,
      field,
      host,
      layer,
      art,
      video,
      signal,
    });
    let control,
      timer,
      visible = true,
      settled = !hero && !changed;
    if (hero) {
      control = document.createElement("button");
      control.type = "button";
      control.className = "motion-button";
      host.removeAttribute("aria-hidden");
      layer.setAttribute("aria-hidden", "true");
      host.append(control);
      control.addEventListener(
        "click",
        () => {
          paused = !paused;
          update();
        },
        { signal },
      );
    }
    const reset = () => {
      layer.style.removeProperty("--yaw");
      layer.style.removeProperty("--pitch");
    };
    // Let the chooser settle over the animated welcome. Stop immediately on
    // entering an exercise, and after one cycle if the chooser remains open.
    let chooserTimer,
      chooserRest = false;
    function update() {
      const school = document.querySelector(".school[open]");
      const learning = school?.querySelector(".school-layout");
      if (!school || learning) {
        clearTimeout(chooserTimer);
        chooserTimer = null;
        chooserRest = false;
      } else if (!chooserTimer) {
        chooserTimer = setTimeout(() => {
          chooserRest = true;
          update();
        }, 5000);
      }
      const idle =
        preference.matches ||
        paused ||
        settled ||
        !visible ||
        document.hidden ||
        intro.open ||
        !!learning ||
        chooserRest;
      host.classList.toggle("still", idle);
      flight?.update(
        !preference.matches && !paused,
        idle,
        document.hidden || intro.open || !!school,
      );
      if (idle) reset();
      if (!hero || !flight) {
        if (idle) video?.pause();
        else video?.play().catch(() => {});
      }
      if (control) {
        control.hidden = preference.matches;
        control.title = paused ? "Play animation" : "Pause animation";
        control.setAttribute("aria-label", control.title);
        control.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="${paused ? "M6 3L21 12L6 21Z" : "M5 4H10V20H5ZM14 4H19V20H14Z"}"/></svg>`;
      }
    }
    field.addEventListener(
      "pointermove",
      (e) => {
        if (
          paused ||
          preference.matches ||
          !visible ||
          e.pointerType === "touch"
        )
          return;
        const r = field.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5,
          y = (e.clientY - r.top) / r.height - 0.5;
        layer.style.setProperty("--yaw", x * 24 + "deg");
        layer.style.setProperty("--pitch", -y * 21 + "deg");
      },
      { passive: true, signal },
    );
    for (const type of ["pointerleave", "pointercancel", "pointerup"])
      field.addEventListener(type, reset, { signal });
    document.addEventListener("visibilitychange", update, { signal });
    preference.addEventListener?.("change", update, { signal });
    const dialog = new MutationObserver(update);
    for (const modal of document.querySelectorAll("#intro, .school")) {
      dialog.observe(modal, {
        childList: true,
        attributes: true,
        attributeFilter: ["open"],
      });
    }
    const observer =
      window.IntersectionObserver &&
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        update();
      });
    observer?.observe(host);
    if (!hero) {
      if (changed && !paused && !preference.matches)
        host.classList.add("arrive");
      timer = setTimeout(() => {
        settled = true;
        update();
      }, 4650);
    }
    update();
    release = () => {
      clearTimeout(timer);
      clearTimeout(chooserTimer);
      events.abort();
      observer?.disconnect();
      dialog.disconnect();
      video?.pause();
    };
  }
  window.FinoraMotion = { mount };
})();
