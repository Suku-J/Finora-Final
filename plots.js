// Site-wide, delegated plot controls. Each graph owns its points and labels.
// Nothing here edits the ledger or the forecast assumptions.
(() => {
  function show(plot, index) {
    const points = plot.querySelectorAll(".readout");
    const n = Math.max(0, Math.min(index, points.length - 1));
    const item = points[n];
    if (!item) return;
    plot.querySelector(".readout:not([hidden])")?.setAttribute("hidden", "");
    item.hidden = false;
    const axis = plot.querySelector(".scrub");
    axis.setAttribute("aria-valuenow", n + 1);
    axis.setAttribute("aria-valuetext", item.textContent.trim());
    plot.style.setProperty("--cursor", (100 * n) / (points.length - 1) + "%");
    plot.style.setProperty("--bal", item.dataset.y + "%");
    plot.style.setProperty("--late", item.dataset.late + "%");
  }
  function atPointer(event) {
    const axis = event.target.closest(".scrub");
    if (!axis) return;
    const rect = axis.getBoundingClientRect();
    const count = Number(axis.getAttribute("aria-valuemax"));
    show(
      axis.closest(".timeline"),
      Math.round(
        ((event.clientX - rect.left) / Math.max(1, rect.width)) * (count - 1),
      ),
    );
  }
  document.addEventListener("pointerdown", atPointer);
  document.addEventListener("pointermove", atPointer, { passive: true });
  document.addEventListener("keydown", (e) => {
    const axis = e.target.closest?.(".scrub");
    if (!axis) return;
    const i = Number(axis.getAttribute("aria-valuenow")) - 1;
    const key = {
      ArrowLeft: i - 1,
      ArrowDown: i - 1,
      ArrowUp: i + 1,
      ArrowRight: i + 1,
      Home: 0,
      End: Infinity,
    }[e.key];
    if (key != null) {
      e.preventDefault();
      show(axis.closest(".timeline"), key);
    }
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-compare],[data-day]");
    if (!b) return;
    const plot = b.closest(".timeline");
    if (b.hasAttribute("data-day")) {
      const i =
        Number(plot.querySelector(".scrub").getAttribute("aria-valuenow")) - 1;
      show(plot, i + Number(b.dataset.day));
      return;
    }
    const active = plot.classList.toggle("comparing");
    b.setAttribute("aria-pressed", active);
    b.textContent = active ? "Hide comparison" : "Compare 7-day delay";
    show(plot, active ? Number(b.dataset.compare) : 0);
  });
})();
