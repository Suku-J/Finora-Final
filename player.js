// Playback controls stay outside the film so even the final balance remains
// visible. Fullscreen uses the device's own player controls.
window.attachFilmPlayer = function (dialog, video, orientation) {
  const events = new AbortController();
  const listen = (target, event, fn, capture = false) =>
    target.addEventListener?.(event, fn, { signal: events.signal, capture });
  const dock = document.createElement("div");
  dock.className = "film-dock";
  dock.innerHTML = `<span data-elapsed>0:00</span>
    <input type="range" min="0" max="123" step="0.1" value="0" aria-label="Seek in the walkthrough">
    <span data-duration>2:03</span>
    <button type="button" aria-label="Full screen" title="Full screen">
      <svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="2" fill="none"><path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/></svg>
    </button>`;
  dialog.append(dock);
  const seek = dock.querySelector("input");
  const elapsed = dock.querySelector("[data-elapsed]");
  const duration = dock.querySelector("[data-duration]");
  const fullscreen = dock.querySelector("button");
  const pause = dialog.querySelector("#videoPause");
  const replay = dialog.querySelector("#videoReplay");
  const clock = (sec) =>
    Math.floor(sec / 60) + ":" + String(Math.floor(sec % 60)).padStart(2, "0");
  const inFullscreen = () =>
    document.fullscreenElement === video || video.webkitDisplayingFullscreen;
  let pending = null,
    portrait = orientation.matches;
  function syncTime() {
    const time = pending?.time ?? video.currentTime;
    seek.value = time;
    elapsed.textContent = clock(time);
    seek.setAttribute(
      "aria-valuetext",
      clock(time) + " of " + duration.textContent,
    );
  }
  function jump(time) {
    if (pending) pending.time = time;
    else video.currentTime = time;
    syncTime();
  }
  function toggle() {
    if (!dialog.querySelector("#guide").hidden) return;
    if (pending) {
      pending.play = !pending.play;
      pause.textContent = pending.play ? "Pause" : "Play";
    } else pause.click();
  }
  // Both cuts share a frame clock. Keep one checkpoint until the latest
  // source is ready, including through a second rotation during buffering.
  function resizeFilm() {
    if (!dialog.open || portrait === orientation.matches || inFullscreen())
      return;
    pending ??= {
      time: video.currentTime,
      play: !video.paused,
      rate: video.playbackRate,
    };
    portrait = orientation.matches;
    const stem = portrait ? "tour-phone" : "tour";
    video.pause();
    video.removeAttribute("poster");
    video.src = stem + ".mp4?hd=1";
    dialog.classList.add("switching-film");
    pause.textContent = pending.play ? "Pause" : "Play";
  }
  function ready() {
    if (!dialog.open) return;
    if (Number.isFinite(video.duration)) {
      seek.max = video.duration;
      duration.textContent = clock(video.duration);
    }
    if (pending) {
      const checkpoint = pending;
      pending = null;
      video.playbackRate = checkpoint.rate;
      video.currentTime = Math.min(checkpoint.time, Number(seek.max));
      if (checkpoint.play && dialog.querySelector("#guide").hidden)
        video.play().catch(() => {
          pause.textContent = "Play";
        });
      else pause.textContent = "Play";
    }
    syncTime();
  }
  const clearLoading = () => dialog.classList.remove("switching-film");
  listen(video, "loadedmetadata", ready);
  listen(video, "canplay", clearLoading);
  listen(video, "error", clearLoading);
  listen(video, "timeupdate", syncTime);
  listen(seek, "input", () => jump(Number(seek.value)));
  listen(video, "click", () => {
    if (!inFullscreen()) toggle();
  });
  listen(dialog, "keydown", (e) => {
    if (
      inFullscreen() ||
      e.target === seek ||
      !dialog.querySelector("#guide").hidden
    )
      return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      jump(
        Math.min(
          Number(seek.max),
          Math.max(0, Number(seek.value) + (e.key === "ArrowLeft" ? -5 : 5)),
        ),
      );
    } else if (e.key === " " && e.target === video) {
      e.preventDefault();
      toggle();
    }
  });
  listen(
    dialog,
    "click",
    (e) => {
      if (!pending) return;
      const b = e.target.closest("button");
      if (b === pause && dialog.querySelector("#guide").hidden) {
        e.stopPropagation();
        toggle();
      } else if (b === replay) {
        pending.time = 0;
        pending.play = true;
      } else if (b?.id === "guideButton") pending.play = false;
      else if (b?.id === "resumeTour") pending.play = true;
    },
    true,
  );
  if (orientation.addEventListener) listen(orientation, "change", resizeFilm);
  else orientation.addListener?.(resizeFilm);
  const exitFullscreen = () => {
    video.controls = !!inFullscreen();
    if (!inFullscreen()) resizeFilm();
  };
  listen(document, "fullscreenchange", exitFullscreen);
  listen(video, "webkitendfullscreen", exitFullscreen);
  fullscreen.hidden = !video.requestFullscreen && !video.webkitEnterFullscreen;
  listen(fullscreen, "click", async () => {
    video.controls = true;
    try {
      if (video.requestFullscreen) await video.requestFullscreen();
      else video.webkitEnterFullscreen();
    } catch {
      video.controls = false;
      fullscreen.hidden = true;
    }
  });
  video.controls = false;
  video.tabIndex = 0;
  if (video.readyState >= 1) ready();
  return () => {
    events.abort();
    if (!orientation.addEventListener) orientation.removeListener?.(resizeFilm);
    clearLoading();
  };
};
