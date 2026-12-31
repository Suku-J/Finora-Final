// Shared UI helpers. Escape user text before placing it in HTML.
const {
  today,
  shift,
  days,
  uid,
  check,
  money,
  fmt,
  actual,
  plan,
  forecast,
  balances,
  sum,
  cats,
  essential,
} = F;
const $ = (q) => document.querySelector(q),
  root = $("#root"),
  dlg = $("#dialog");
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon = (n) =>
  n
    ? `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${paths[n]}</svg>`
    : "";
const btn = (label, key, i = "", style = "", title = "") =>
  `<button type="button" data-action="${esc(key)}" class="${style}" ${title ? `title="${esc(title)}" aria-label="${esc(title)}"` : ""}>${icon(i)}${label}</button>`;
const ib = (i, key, title) => btn("", key, i, "plain icon", title);
const field = (label, name, value = "", type = "text", attrs = "required") =>
  `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
const amt = (label, name, n, required = true) =>
  field(
    label + " (₹)",
    name,
    n == null ? "" : n / 100,
    "text",
    `inputmode="decimal" ${required ? "required" : ""}`,
  );
const select = (label, name, options, value) =>
  `<label>${label}<select name="${name}">${options
    .map((o) => {
      let v = o.id ?? o;
      return `<option value="${esc(v)}" ${v === value ? "selected" : ""}>${esc(o.name ?? o)}</option>`;
    })
    .join("")}</select></label>`;
const tick = (text, k, v) =>
  `<label><input type="checkbox" name="${k}" ${v ? "checked" : ""}>${text}</label>`;
const pair = (a, b) =>
  `<div class="line">${a && typeof a === "string" && !a.startsWith("<") ? "<span>" + a + "</span>" : a} ${b && typeof b === "string" && !b.startsWith("<") ? "<span>" + b + "</span>" : b}</div>`;
const grid = (...a) =>
  `<div class="grid">${a.map((x) => "<div>" + x + "</div>").join("")}</div>`;
const actions = (...a) => `<div class="actions">${a.join("")}</div>`;
const row = (a, b) => `<div class="row"><div>${a}</div>${b}</div>`;
const card = (title, body, side = "") =>
  `<section class="card">${pair("<h2>" + title + "</h2>", side)}${body}</section>`;
const notice = (t) => `<div class="notice">${t}</div>`;
const empty = (text, button = "") =>
  `<div class="empty"><p>${text}</p>${button}</div>`;
const stat = (k, n, h = "", i = "") =>
  `<div class="stat">${pair(lessons[k] ? btn(k, "term:" + k, "", "link") : k, icon(i))}<strong>${fmt(n)}</strong><small>${h}</small></div>`;
const stats = (...a) => `<div class="stats">${a.join("")}</div>`;
const pct = (x, y) => (y ? Math.round((100 * x) / y) : 0);
const bar = (x, y) =>
  `<div class="track"><i style="width:${Math.min(100, pct(x, y))}%;background:var(--${x > y ? "warn" : "acc"})"></i></div>`;
const brand = `<div class="brand"><img src="mark.svg" alt="">Finora</div>`;

const signedIn = () => !!window.FinoraAccess?.isAccount;
const accountName = () => esc(window.FinoraAccess?.account?.name || "");
const accountAction = () =>
  window.FinoraAccess?.available
    ? btn(signedIn() ? "Account / Log out" : "Local profiles", "account-access", "CircleUserRound", "plain")
    : "";
const saveStatus = () => signedIn()
  ? `<small data-account-status class="account-badge">${esc(window.FinoraAccess.status)}</small>`
  : `<small class="desktop">${DB.temporary ? "Session only" : "Saved locally"}</small>`;
function accountInfo() {
  if (!signedIn())
    return "<p>Guest workspace. Guest records stay separate in this browser. Use fictional data only.</p>" + accountAction();
  return `<p>Local profile · <b class="account-name">${accountName()}</b></p>${saveStatus()}<p>Local passwords do not provide secure online authentication or encryption. Use fictional data only. Clearing site data can erase it.</p>` +
    actions(accountAction(),btn("Rename profile","profile-rename"),btn("Delete profile","profile-delete","","plain warn"));
}
const viewPrefs = () => window.FinoraAccess?.view?.(mode);
const rememberView = (patch, debounce) => window.FinoraAccess?.updateView?.(mode, patch, debounce);

// The original intro runs before the visitor chooses a profile or guest.
let entering = false;
function clearWorkspace() {
  state = mode = null;
  review = [];
  clearTimeout(timer);
  $("#toast").textContent = "";
  horizon = 30;
  entering = false;
  page = "Overview";
  month = homeMonth();
  if (dlg.open) dlg.close();
  dlg.replaceChildren?.();
}
function beginTutorial(resume = false) {
  clearWorkspace();
  light = DB.read("theme") === "light";
  if (resume === "workspace" && DB.read("intro-v5") && DB.read("mode"))
    return start(DB.read("mode"));
  welcome();
  if (resume && DB.read("intro-v5")) return;
  window.Academy.choose();
}
let mode = null,
  state,
  page = "Overview",
  month = today().slice(0, 7),
  horizon = 30,
  light = false,
  timer,
  review = [];
const homeMonth = () => today().slice(0, 7);
const acct = (id) => state.accounts.find((a) => a.id === id)?.name || "";
const monthLabel = (m) =>
  new Date(m + "-01T12:03").toLocaleString("en-IN", {
    month: "short",
    year: "numeric",
  });
const link = (t, k) => btn(t, k, "", "link");
function toast(msg) {
  $("#toast").textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 3800);
}
function error(e) {
  if (dlg.open) {
    $(".error").textContent = e.message;
    $(".error").scrollIntoView({ block: "nearest" });
  } else toast(e.message);
}
function modal(title, content, wide = false) {
  Guide.clear();
  dlg.className = wide ? "wide" : "";
  dlg.innerHTML =
    (mode === "demo" ? demoTag() : "") +
    pair(`<h2 id="dialogTitle">${esc(title)}</h2>`, ib("X", "close", "Close")) +
    content +
    '<div class="error" role="alert"></div>';
  if (!dlg.open) dlg.showModal();
  else dlg.querySelector("button")?.focus();
  dlg.scrollTop = 0;
}
dlg.onclose = () => {
  if (!dlg.open) dlg.innerHTML = "";
};
function form(title, html, onSubmit, save = "Save", wide = false) {
  modal(
    title,
    `<form>${html}<button class="primary">${save}</button></form>`,
    wide,
  );
  dlg.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    try {
      onSubmit(Object.fromEntries(new FormData(e.target)));
    } catch (e) {
      error(e);
    }
  };
}
// Work on a copy so a failed validation leaves the current workspace intact.
function commit(change, msg = "Saved") {
  let copy = structuredClone(state);
  change(copy);
  let encoded = DB.backup(mode, copy);
  DB.write(mode, encoded);
  state = copy;
  dlg.close();
  render();
  toast(signedIn() ? "Saving locally…" : DB.temporary ? "Session only. Export a backup before leaving." : msg);
  $("#toast").animate?.(
    [
      {
        opacity: 0,
        transform: "translate(-50%,20px) perspective(320px) rotateX(-55deg)",
      },
      {
        opacity: 1,
        transform: "translate(-50%,0) perspective(320px) rotateX(0)",
      },
    ],
    {
      duration: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : 370,
    },
  );
}
function start(chosen, reset = false) {
  if (globalThis.tryDemo) (globalThis.tryDemo = false), (chosen = "demo"), (reset = false);
  clearTimeout(timer);
  $("#toast").textContent = "";
  try {
    let saved = DB.read(chosen);
    let next =
      saved && !reset
        ? DB.decode(chosen, saved)
        : chosen === "demo"
          ? fictional()
          : F.blank();
    if (!saved || reset) DB.write(chosen, DB.backup(chosen, next));
    state = next;
    mode = chosen;
    DB.write("mode", mode);
    if (reset) rememberView({ month: null, horizon: 30, scenario: null });
    month = viewPrefs()?.month || homeMonth();
    horizon = viewPrefs()?.horizon || 30;
    page = "Overview";
    dlg.close();
    render();
    scrollTo(0, 0);
  } catch (e) {
    mode = null;
    welcome();
    modal(
      "Could not load workspace",
      `<p>${esc(e.message)} Stored data has been left in place.</p>` +
        btn("Download original", "raw:" + chosen, "Download"),
    );
    return;
  }
  if (!reset) Guide.onStart();
}
function themeButton() {
  return btn(
    "",
    "theme",
    light ? "Moon" : "Sun",
    "round icon",
    light ? "Use dark theme" : "Use light theme",
  );
}
function welcome() {
  if (globalThis.tryDemo) return (entering = false), start("demo");
  // V9 Academy.exit() calls welcome() when no workspace is mounted.
  if (entering) {
    entering = false;
    return start(DB.read("mode") === "demo" ? "demo" : "personal");
  }
  Guide.clear();
  document.documentElement.classList.toggle("light", light);
  root.innerHTML = `<div class="welcome"><header class="line">${brand}${actions(btn('Watch intro <span class="duration">2:03</span>', "tour", "CirclePlay"), themeButton())}</header>
<div class="wallet-art" aria-hidden="true"></div><main><div class="eyebrow">Personal Finance Studio</div>
<h1>Money, <br>in <em>focus.</em></h1>
<p>Track your spending, plan your budget, and see where your money is headed.</p>
<div class="actions choices">${btn(DB.read("personal") ? "Resume my workspace" : "Start my workspace", "start:personal", DB.read("personal") ? "Wallet" : "Plus", "primary")}${btn("Explore fictional demo", "start:demo", "Compass", "secondary")}</div>
<div class="workspace-prompt account-choices">${accountAction()}${btn(DB.read("lesson-pause") ? "Resume tutorial" : "Interactive tutorials", "academy", "BookOpen", "plain")}</div></main>
<footer>${icon("LockKeyhole")}${signedIn() ? "Local profile · " + accountName() : DB.temporary ? "Guest · Session only" : "Guest data · This browser"}${signedIn() ? saveStatus() : ""}</footer>
${signedIn() ? `<p data-account-error hidden role="alert"></p><button type="button" data-action="account-retry" data-account-retry hidden>Retry local save</button>` : ""}</div>`;
  window.FinoraMotion?.mount("Welcome");
  window.FinoraAccess?.refresh();
}
// Use the entire visible window. Native browser fullscreen requires a user gesture.
function tour(launch = false) {
  const intro = $("#intro");
  const orientation = matchMedia("(orientation: portrait)");
  const portrait = orientation.matches;
  const stem = portrait ? "tour-phone" : "tour";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  intro.innerHTML = `<video muted playsinline controls preload="auto" poster="${stem}.jpg?hd=1" aria-label="Finora introductory video" aria-describedby="guide" src="${stem}.mp4?hd=1"></video>
  <header class="line">${brand}<div class="actions"><button type="button" id="videoPause">Play</button><button type="button" id="videoReplay" title="Replay video" aria-label="Replay video">${icon("RotateCcw")}</button><button type="button" id="guideButton" aria-label="Read guide" title="Read guide">${icon("BookOpen")}</button><button type="button" id="skipIntro" autofocus>Skip intro ${icon("X")}</button></div></header>
  <section id="guide" hidden><h2>Using Finora</h2><p>Start blank or explore the fictional demo. Add actual activity in Transactions and review it before saving. In Budget, set a monthly limit for each category. In Goals, choose a target, date and priority. Enter bills and expected income in Upcoming to see future daily balances in Forecast.</p><button type="button" id="resumeTour">Play video</button></section>`;
  let video = intro.querySelector("video");
  video.muted = true;
  // A paused poster respects reduced motion. The native play control always works.
  intro.showModal();
  // Ignore queued play/pause events after a skip or replay.
  const playLabel = () => {
    if (intro.open && intro.querySelector("video") === video)
      $("#videoPause").textContent = video.paused ? "Play" : "Pause";
  };
  video.onplay = playLabel;
  video.onpause = () => {
    if (intro.open && !intro.classList.contains?.("switching-film"))
      playLabel();
  };
  $("#videoPause").onclick = () => {
    $("#guide").hidden = true;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
    playLabel();
  };
  $("#videoReplay").onclick = () => {
    $("#guide").hidden = true;
    video.currentTime = 0;
    video.play().catch(() => {});
  };

  const detachPlayer = window.attachFilmPlayer?.(intro, video, orientation);
  const finish = () => {
    if (!intro.open || intro.querySelector("video") !== video) return;
    detachPlayer?.();
    video.pause();
    intro.close();
    intro.replaceChildren();
    if (launch) window.FinoraAccess.begin(beginTutorial);
  };
  $("#skipIntro").onclick = finish;
  intro.oncancel = (e) => {
    e.preventDefault();
    finish();
  };
  video.onended = finish;
  const guide = $("#guide");
  $("#guideButton").onclick = () => {
    video.pause();
    guide.hidden = !guide.hidden;
    if (!guide.hidden) $("#resumeTour").focus();
  };
  $("#resumeTour").onclick = () => {
    guide.hidden = true;
    video.play().catch(() => {});
    video.focus();
  };
  video.onerror = () => {
    guide.hidden = false;
    $("#resumeTour").hidden = true;
  };
  if (!reduced)
    video
      .play()
      .then(playLabel)
      .catch(() => {});
}
const pages = {
  Overview: "LayoutDashboard",
  Transactions: "ArrowLeftRight",
  Accounts: "Wallet",
  Budget: "ChartPie",
  Goals: "Target",
  Upcoming: "CalendarDays",
  Forecast: "ChartSpline",
  Analytics: "TrendingUp",
  "What-if lab": "FlaskConical",
  Assistant: "Sparkles",
  Learn: "BookOpen",
  Settings: "Settings",
};
const nav = () =>
  `<nav class="nav">${Object.entries(pages)
    .filter(([n]) => !["Learn", "What-if lab"].includes(n))
    .map(([n, i]) =>
      btn(
        n,
        "go:" + n,
        i,
        n === page || (n === "Budget" && page === "What-if lab")
          ? "active"
          : "",
      ),
    )
    .join("")}</nav>`;
const addTx = () => btn("Add transaction", "tx", "Plus", "primary");
const capture = () => btn("Quick capture", "capture", "ScanText");
const addEvent = () => btn("Add reminder", "events", "Plus", "primary");
const addGoal = () => btn("Create goal", "goals", "Plus", "primary");
const editBudget = () =>
  btn(
    state.plans[month] ? "Edit budget" : "Create budget",
    "budget",
    "SlidersHorizontal",
    "primary",
  );
const demoTag = () =>
  mode === "demo"
    ? '<span class="tag warn">Fictional demo</span>'
    : '<span class="tag">Personal</span>';
// Each heading selects its own cell in the illustration sheet and palette.
const themes = {
  Overview: [0, "161 81% 70%", "All accounts at a glance"],
  Transactions: [1, "27 96% 73%", "Income, spending and transfers"],
  Accounts: [2, "244 95% 81%", "Balances and reconciliation"],
  Budget: [3, "174 77% 65%", "Spending limits and commitments"],
  Goals: [4, "319 92% 80%", "Savings and monthly contributions"],
  Upcoming: [5, "42 98% 69%", "Bills and expected income"],
  Forecast: [6, "195 93% 72%", "Daily closing balances"],
  Analytics: [7, "268 96% 81%", "Trends and category breakdowns"],
  "What-if lab": [
    8,
    "163 81% 67%",
    "Test a change without editing your records",
  ],
  Assistant: [9, "285 96% 81%", "Answers from your records"],
  Learn: [10, "36 92% 73%", "A guide to everyday finance"],
  Settings: [11, "178 78% 70%", "Your workspace, privacy and backups"],
};
function heading(controls) {
  const [cell, , description] = themes[page];
  const pos = `${((cell % 4) * 100) / 3}% ${Math.floor(cell / 4) * 50}%`;
  return `<div class="title"><div class="heading-text"><h1>${page}</h1><p>${description}</p>${btn("Show me", "help:topic:" + page, "CircleHelp", "heading-help")}</div><div class="section-art" style="background-position:${pos}" aria-hidden="true"></div>${controls ? `<div class="tools">${controls}</div>` : ""}</div>`;
}
function render() {
  Guide.clear();
  if (!state) return welcome();
  document.documentElement.classList.toggle("light", light);
  let p = plan(state, month),
    monthly = [
      "Overview",
      "Transactions",
      "Analytics",
      "Budget",
      "Goals",
      "Assistant",
      "What-if lab",
    ].includes(page);
  let controls =
    {
      Overview: actions(
        btn("Quick capture", "capture", "ScanText", "primary"),
        btn("Add transaction", "tx", "Plus"),
      ),
      Transactions: actions(
        btn("Export", "csv", "Download"),
        btn("Import", "capture:CSV", "Upload"),
        capture(),
        addTx(),
      ),
      Accounts: btn("Add account", "accounts", "Plus", "primary"),
      Goals: addGoal(),
      Upcoming: addEvent(),
      Budget: actions(
        btn("Explore a scenario", "scenario", "FlaskConical"),
        editBudget(),
      ),
      Forecast: addEvent(),
    }[page] || "";
  root.innerHTML = `<div class="shell"><aside>${brand}${nav()}<footer>${btn("Switch workspace", "switch", "Layers", "plain")}${accountAction()}</footer></aside>
<div class="workspace"><header class="top line"><div class="identity">${btn("", "menu", "Menu", "mobile icon", "Navigation")}${demoTag()}${saveStatus()}</div>
<div class="actions">${monthly ? actions(ib("ChevronLeft", "prev", "Previous month"), btn(monthLabel(month), "month", "", "plain"), ib("ChevronRight", "next", "Next month")) : ""}${btn("Guides", "help:library", "CircleHelp", "guide-top")}${themeButton()}${btn("", "go:Assistant", "Sparkles", "icon desktop", "Ask Finora")}</div></header>
<main class="content" data-view="${page}" style="--tone:${themes[page][1]}">${DB.temporary ? notice("Storage unavailable. Changes last for this session only. Export a backup in Settings.") : ""}
${signedIn() ? `<div class="account-sync" data-account-error hidden role="alert"></div><button type="button" data-action="account-retry" data-account-retry hidden>Retry local save</button>` : ""}
${heading(controls)}<div id="view"></div></main></div></div>`;
  $("#view").innerHTML = {
    Overview: overview,
    Transactions: transactions,
    Accounts: accounts,
    Budget: budget,
    Goals: goals,
    Upcoming: upcoming,
    Forecast: projection,
    Analytics: analytics,
    "What-if lab": lab,
    Assistant: assistant,
    Learn: learn,
    Settings: settings,
  }[page](p);
  if (page === "Transactions") filterTx();
  if (page === "What-if lab" || page === "Budget") compare();
  window.FinoraMotion?.mount(page);
  window.FinoraAccess?.refresh();
}
function tile(i, text) {
  return `<div class="identity"><span class="tile">${icon(i)}</span><div>${text}</div></div>`;
}
const catIcon = (c) =>
  [
    "Utensils",
    "Car",
    "House",
    "GraduationCap",
    "Activity",
    "Zap",
    "ShoppingBag",
    "Film",
    "Tv",
  ][cats.indexOf(c)] || "Banknote";
function txRows(list) {
  return (
    list
      .slice()
      .reverse()
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((x) =>
        row(
          tile(
            x.type === "Transfer" ? "ArrowLeftRight" : catIcon(x.cat),
            `<b>${esc(x.name)}</b><small>${x.date} · ${x.type === "Transfer" ? esc(acct(x.account)) + " to " + esc(acct(x.to)) : x.cat + " · " + esc(acct(x.account))}</small>`,
          ),
          actions(
            `<b class="${x.type === "Income" ? "good" : ""}">${x.type === "Expense" ? "−" : x.type === "Income" ? "+" : ""}${fmt(x.amount)}</b>`,
            ib("Pencil", "tx:" + x.id, "Edit " + x.name),
          ),
        ),
      )
      .join("") ||
    empty("No matching activity. Add a record or adjust your filters.", addTx())
  );
}
function totals(p) {
  return stats(
    stat("Recorded balance", p.balance, "All accounts · today", "Wallet"),
    stat("Income", p.income, "Received · " + monthLabel(month), "TrendingUp"),
    stat(
      "Expenses",
      p.expense,
      "Recorded · " + monthLabel(month),
      "TrendingDown",
    ),
    stat("Net cash flow", p.net, "Income less expenses", "Activity"),
  );
}
// The chart reads the forecast's daily rows verbatim, including event dates.
// SVG supplies the plot, HTML supplies responsive labels and a stable readout.
const readableDate = (d, full = false) =>
  new Date(d + "T12:03").toLocaleDateString("en-GB", {
    day: "numeric",
    month: full ? "long" : "short",
    ...(full ? { year: "numeric" } : {}),
  });
function tickMoney(paise) {
  let v = Math.abs(paise) / 100;
  if (v < 10000) return fmt(Math.round(paise));
  let scale = v >= 1e7 ? 1e7 : v >= 1e5 ? 1e5 : 1000;
  return (
    (paise < 0 ? "−" : "") +
    "₹" +
    Number((v / scale).toFixed(2)) +
    (scale === 1e7 ? "Cr" : scale === 1e5 ? "L" : "k")
  );
}
function moneyScale(values) {
  const low = Math.min(0, ...values),
    high = Math.max(0, ...values);
  const gap = Math.max(1, (high - low) / 4),
    base = 10 ** Math.floor(Math.log10(gap));
  const step = Math.ceil(
    base * [1, 2, 2.5, 5, 10].find((n) => n * base >= gap),
  );
  const lo = Math.floor(low / step) * step,
    hi = Math.ceil(high / step) * step || (lo ? 0 : step * 2);
  return {
    lo,
    hi,
    ticks: Array.from(
      { length: Math.round((hi - lo) / step) + 1 },
      (_, i) => lo + i * step,
    ),
    y: (v) => (100 * (hi - v)) / (hi - lo),
  };
}
function trend() {
  const data = Array.from({ length: 6 }, (_, i) =>
    shift(month + "-01", i - 5).slice(0, 7),
  ).map((m) => ({ ...actual(state, m), m }));
  const values = data.flatMap((d) => [d.income, d.expense]);
  if (!Math.max(...values))
    return empty("Record income or expenses to compare six months.");
  const scale = moneyScale(values);
  return `<div class="keys"><span class="good">● Income</span><span style="color:var(--acc)">● Expenses</span></div><div class="plot columns" aria-label="Monthly cash flow in rupees">${axes(scale)}${data.map((d, i) => `<div class="period" title="${monthLabel(d.m)} · In ${fmt(d.income)} · Out ${fmt(d.expense)}"><i style="height:${100 - scale.y(d.income)}%"></i><i style="height:${100 - scale.y(d.expense)}%"></i><small>${monthLabel(d.m).slice(0, 3)}</small></div>`).join("")}</div><details><summary>Monthly figures</summary>${row("Month", "Income / Expenses")}${data.map((d) => row(monthLabel(d.m), fmt(d.income) + " / " + fmt(d.expense))).join("")}</details>`;
}
function axes(scale) {
  return scale.ticks
    .map(
      (v) =>
        `<div class="gridline ${v === 0 ? "zero-line" : ""}" style="top:${scale.y(v)}%"><span>${tickMoney(v)}</span></div>`,
    )
    .join("");
}

function breakdown(p, type = "Expense") {
  let data = cats
    .map((c) => ({
      c,
      v: sum(p.tx.filter((t) => t.type === type && t.cat === c)),
    }))
    .filter((x) => x.v)
    .sort((a, b) => b.v - a.v);
  if (!data.length)
    return empty("No " + type.toLowerCase() + " records for this month.");
  let colors = [
      "#a18aff",
      "#55cebb",
      "#fbaf88",
      "#629af9",
      "#ed84bc",
      "#f2cd67",
      "#7287cd",
    ],
    total = type === "Income" ? p.income : p.expense,
    start = 0;
  let stops = data
    .map(({ v }, i) => {
      let a = start;
      start += (100 * v) / total;
      return colors[i % 7] + " " + a + "% " + start + "%";
    })
    .join(",");
  return (
    `<div class="donut" style="background:conic-gradient(${stops})"><b>${fmt(total)}</b></div>` +
    data
      .map(({ c, v }, i) =>
        row(
          `<i class="dot" style="background:${colors[i % 7]}"></i>${c} · ${pct(v, total)}%`,
          fmt(v),
        ),
      )
      .join("")
  );
}
function goalOverview(p) {
  return (
    p.goals
      .map(
        (g) =>
          `<div class="group">${pair(esc(g.name), pct(g.saved, g.amount) + "%")}${bar(g.saved, g.amount)}<small>${fmt(g.saved)} of ${fmt(g.amount)}</small></div>`,
      )
      .join("") || empty("Give savings a purpose and a deadline.", addGoal())
  );
}
function budgetOverview(p) {
  return (
    p.rows
      .filter((r) => r.limit != null)
      .map(
        (r) =>
          `<div class="group">${pair(r.cat, fmt(r.spent) + " / " + fmt(r.limit))}${bar(r.spent, r.limit)}<small>${fmt(r.limit - r.spent)} left · ${fmt(r.open)} committed</small></div>`,
      )
      .join("") || empty("Plan your spending by category.", editBudget())
  );
}
// An empty workspace needs just one main action. Keep extra setup out of the way.
function starterOverview(p) {
  const option = (i, title, description, button) =>
    `<div class="row starter-row"><div><span class="tile">${icon(i)}</span><div><b>${title}</b><small>${description}</small></div></div>${button}</div>`;
  return (
    totals(p) +
    (DB.read("lesson-pause")
      ? notice("Practice paused. " + link("Resume tutorial", "academy"))
      : "") +
    `<div class="card first-ledger">
 ${pair("<h2>Start small</h2>", link("All guides", "help:library"))}
 <p>Log income or spending when it happens. Totals reflect only your entries.</p>
 ${option("ScanText", "Log a purchase", "Quick capture fills in the details from one line.", btn("Try a sample", "help:practice", "Play", "primary"))}
 ${option("ClipboardList", "Catch up later", "Paste several purchases at once, one per line.", btn("Batch", "capture:Batch"))}
 <details class="starter-options"><summary>Optional setup and shortcuts</summary>${actions(
   btn("Opening balance", "accounts:" + state.accounts[0].id, "Wallet"),
   editBudget(),
   btn("Import records", "capture:CSV", "Upload"),
   btn("Add upcoming", "events", "CalendarDays"),
   btn("Explore help", "go:Learn", "BookOpen"),
 )}</details></div>`
  );
}
function overview(p) {
  if (
    !state.tx.length &&
    !state.events.length &&
    !state.goals.length &&
    !Object.keys(state.plans).length &&
    state.accounts.length === 1 &&
    state.accounts[0].amount == null
  )
    return starterOverview(p);

  let events = F.schedule(state, today(), days(today(), 29)),
    f = forecast(state);
  let feedback = [
    p.earmarks > p.balance && p.earmarks > 0
      ? "Earmarks exceed recorded funds by " + fmt(p.earmarks - p.balance) + "."
      : "",
    f.first
      ? "Projected negative close on " +
        f.first.date +
        " at " +
        fmt(f.first.bal) +
        "."
      : "",
    p.short
      ? "Monthly plan including goals is short by " + fmt(p.short) + "."
      : "",
    events.some((e) => e.date < today()) ? "There are overdue reminders." : "",
  ].filter(Boolean);
  return (
    totals(p) +
    (month === today().slice(0, 7) ? grid(...insights(state).map(([h, t, go]) => card(h, t.split("\n").map((x) => `<p>${esc(x)}</p>`).join(""), go ? link("Preview", go) : ""))) : "") +
    (DB.read("lesson-pause")
      ? notice("Practice paused. " + link("Resume tutorial", "academy"))
      : "") +
    `<div class="daily-strip"><div>${icon("CalendarDays")}<div><small>${events.some((e) => e.type === "Expense") ? "Next bill" : "Next 30 days"}</small>${(() => {
      let e = events.find((e) => e.type === "Expense");
      return e
        ? `<b>${esc(e.name)} · ${fmt(e.amount)}</b> ${e.date < today() ? "overdue" : readableDate(e.date)}`
        : "No bills scheduled";
    })()}</div></div>${actions(btn("Batch", "capture:Batch", "ClipboardList"), btn("Add reminder", "events", "CalendarDays"))}</div>` +
    `<details class="wallet-list"><summary>${state.accounts.length === 1 ? "Cash & accounts" : "All " + state.accounts.length + " accounts"} · ${fmt(p.balance)} recorded</summary>${balances(
      state,
    )
      .map((a) => row(esc(a.name), fmt(a.total)))
      .join("")}${link("Manage accounts", "go:Accounts")}</details>` +
    (!state.tx.length
      ? card(
          "Start with what you know",
          `<p>Totals only reflect your entries. Unrecorded funds and costs are unknown.</p>` +
            actions(
              btn(
                "Opening balance",
                "accounts:" + state.accounts[0].id,
                "Wallet",
              ),
              editBudget(),
              btn("Import records", "capture:CSV", "Upload"),
              btn("Add upcoming", "events", "CalendarDays"),
              btn("Explore help", "go:Learn", "BookOpen"),
            ),
        )
      : "") +
    (feedback.length
      ? notice(feedback.join(" ") + link("Explain my plan", "explain"))
      : "") +
    grid(
      card(
        "Recent transactions",
        txRows(
          p.tx
            .slice()
            .reverse()
            .sort((a, b) => b.date.localeCompare(a.date))
            .slice(0, 5)
            .reverse(),
        ),
        link("View all", "go:Transactions"),
      ) +
        card("Cash flow", trend(), link("Analytics", "go:Analytics")) +
        card("Savings goals", goalOverview(p), link("Goals", "go:Goals")),
      card("Spending mix", breakdown(p), link("Details", "go:Analytics")) +
        card(
          "Next 30 days",
          events
            .slice(0, 5)
            .map((e) =>
              row(
                esc(e.name) +
                  `<small>${e.date} · ${e.hyp ? "Possible repeat" : e.type}</small>`,
                fmt(e.amount),
              ),
            )
            .join("") || empty("No bills or income scheduled.", addEvent()),
          link("Upcoming", "go:Upcoming"),
        ) +
        card("Budget progress", budgetOverview(p), link("Budget", "go:Budget")),
    )
  );
}
function transactions(p) {
  return (
    totals(p) +
    card(
      "Monthly ledger",
      `<div class="filters" id="filters">${field("Search", "search", "", "search", 'placeholder="Description"')}${select("Type", "type", ["All", "Expense", "Income", "Transfer"])}${select("Category", "cat", ["All", ...cats])}${select("Account", "account", ["All", ...state.accounts])}${field("Exact date", "date", "", "date", "")}</div><div id="records"></div>`,
    )
  );
}
function filterTx() {
  let f = (n) => $("#filters [name=" + n + "]").value,
    rows = actual(state, month).tx.filter(
      (x) =>
        x.name.toLowerCase().includes(f("search").toLowerCase()) &&
        (!f("date") || x.date === f("date")) &&
        ["cat", "type", "account"].every(
          (k) =>
            f(k) === "All" ||
            f(k) === x[k] ||
            (k === "account" && x.type === "Transfer" && x.to === f(k)),
        ),
    );
  // Keep dates in descending order, with a true day total excluding transfers.
  const ledger = new Map();
  for (const item of rows
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))) {
    if (!ledger.has(item.date)) ledger.set(item.date, []);
    ledger.get(item.date).push(item);
  }
  $("#records").innerHTML = rows.length
    ? [...ledger.entries()]
        .map(([date, items]) => {
          const net = sum(items, (t) =>
            t.type === "Transfer"
              ? 0
              : t.type === "Income"
                ? t.amount
                : -t.amount,
          );
          return (
            `<div class="day-header">${pair(date, "Net " + fmt(net))}</div>` +
            txRows(items)
          );
        })
        .join("")
    : txRows(rows);
}
function accounts() {
  return (
    `<p>One wallet is enough. Add optional manual accounts with nicknames. A transfer changes two accounts but leaves total funds, income and expenses unchanged. No bank connection or payment action.</p>` +
    grid(
      ...balances(state).map((a) =>
        card(
          tile("Wallet", esc(a.name)),
          `<div class="account-figure">${fmt(a.total)}</div><p>Opening balance · ${fmt(a.amount)}</p>` +
            btn("Reconcile", "reconcile:" + a.id, "Scale"),
          ib("Pencil", "accounts:" + a.id, "Edit " + a.name),
        ),
      ),
    )
  );
}
function diagnostics(p) {
  return notice(
    `Estimated income uses the higher of your estimate (${fmt(p.b.income)}) and receipts (${fmt(p.income)}) plus scheduled income (${fmt(p.expected)}). Each category uses the higher of its limit and spending plus open bills. Missing costs remain unknown. ${month < homeMonth() ? "Past reports use current goal data and exclude open carryovers." : ""}`,
  );
}
function allocation(p) {
  const parts = p.rows
    .filter((r) => r.projected)
    .sort((a, b) => b.projected - a.projected);
  if (!parts.length) return "";
  const colors = [
    "#aa93ff",
    "#5bdfbc",
    "#ffb088",
    "#74c3ff",
    "#f387bd",
    "#ffd27d",
  ];
  return card(
    "Where your plan goes",
    `<div class="alloc">${parts.map((r, i) => `<span style="width:${(100 * r.projected) / p.projected}%;background:${colors[i % 6]}"></span>`).join("")}</div><div class="keys">${parts.map((r, i) => `<span><i class="dot" style="background:${colors[i % 6]}"></i>${r.cat} ${fmt(r.projected)}</span>`).join("")}</div><p>${fmt(p.estimate)} estimated income − ${fmt(p.projected)} costs − ${fmt(p.buffer)} buffer = <b>${fmt(p.capacity)} before goals.</b></p>`,
  );
}
function budget(p) {
  let proposal = F.rebalance(p);
  return (
    stats(
      stat("Estimated income", p.estimate, "Monthly projection"),
      stat("Projected costs", p.projected, "Includes commitments"),
      stat("Buffer", p.buffer, "Set aside"),
      stat("Before goals", p.capacity, "After costs and buffer"),
    ) +
    (p.short
      ? notice(
          "Shortfall including goals · " +
            fmt(p.short) +
            " · Unfunded goal need " +
            fmt(p.gap) +
            (Object.keys(proposal.changes).length
              ? link("Review alternative", "rebalance")
              : " No flexible limits to reduce."),
        )
      : "") +
    allocation(p) +
    `<details id="scenarioPanel"><summary>Explore a scenario</summary>${lab()}</details>` +
    card(
      "Monthly limits",
      p.rows
        .filter((r) => r.projected || r.limit != null)
        .map(
          (r) =>
            `<div class="group limit">${pair(tile(catIcon(r.cat), `<b>${r.cat}</b>${r.locked ? "<small>Protected</small>" : ""}`), `<div>${fmt(r.projected)}<small>Projected</small></div>`)}${r.limit != null ? bar(r.spent, r.limit) : ""}<small>Limit ${fmt(r.limit)} · Spent ${fmt(r.spent)} · Open ${fmt(r.open)} · ${r.limit == null ? "No limit" : fmt(r.limit - r.spent) + " remaining · " + fmt(Math.max(0, r.floor - r.limit)) + " over after bills"}</small></div>`,
        )
        .join("") ||
        empty(
          "No limits or known costs. Add estimates to begin.",
          editBudget(),
        ),
      link("Set limits", "budget"),
    ) +
    diagnostics(p)
  );
}
function goals(p) {
  return (
    stats(
      stat("Before goals", p.capacity, "After monthly costs and buffer"),
      stat("Monthly need", p.need),
      stat("Unfunded", p.gap),
      stat("Earmarked", p.earmarks, "Already saved"),
    ) +
    (p.earmarks > 0 && p.earmarks > p.balance
      ? notice(
          "Earmarks exceed the current recorded balance by " +
            fmt(p.earmarks - p.balance),
        )
      : "") +
    (p.short && Object.keys(F.rebalance(p).changes).length
      ? notice(
          "Your plan needs " +
            fmt(p.short) +
            " more this month. " +
            link("Review alternative", "rebalance"),
        )
      : "") +
    "<p>Plan can cover shows a suggested monthly amount. Progress stays at zero until you record savings with the pencil under Already saved. No money moves. Higher priority and nearer deadlines receive more weight.</p>" +
    (p.goals.length
      ? grid(
          ...p.goals.map((g) =>
            card(
              esc(g.name),
              `<small>${g.priority} priority · Due ${g.date} · ${g.left === 0 ? "Reached" : g.date < today() ? '<b class="warn">Overdue</b>' : g.months + " monthly instalment(s)"}</small><div class="goal-summary"><div class="goal-ring" style="--done:${pct(g.saved, g.amount)}%"><b>${pct(g.saved, g.amount)}%</b></div><div><strong>${fmt(g.saved)}</strong><small>of ${fmt(g.amount)}</small></div></div>${row("Remaining", fmt(g.left))}${row("Monthly need", fmt(g.need))}${row("Plan can cover", fmt(g.grant))}${row("Unfunded", fmt(g.need - g.grant))}`,
              ib("Pencil", "goals:" + g.id, "Edit " + g.name),
            ),
          ),
        )
      : empty("Create a goal to see how much your plan can cover.", addGoal()))
  );
}
function upcoming() {
  let patterns = Capture.patterns(state);
  return (
    "<p>Mark handled closes one occurrence without a ledger entry. Record opens a review form for a completed payment or receipt.</p>" +
    (state.events.length
      ? grid(
          ...state.events
            .slice()
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((e) =>
              card(
                `<span class="event-date"><small>${monthLabel(e.date.slice(0, 7)).split(" ")[0]}</small>${e.date.slice(-2)}</span> <span>${esc(e.name)}<small>${e.type === "Income" ? "Expected income" : "Bill"} · ${e.cat}</small></span>`,
                `<h2 class="${e.type === "Income" ? "good" : ""}">${fmt(e.amount)}</h2><p>${e.date} ${e.repeat ? "· Monthly on day " + e.anchor : ""}</p>` +
                  (e.closed
                    ? "Handled"
                    : (e.date < today() ? '<p class="warn">Overdue</p>' : "") +
                      actions(
                        btn("Record", "record:" + e.id, "Plus", "primary"),
                        btn("Mark handled", "handle:" + e.id, "Check"),
                      )),
                ib("Pencil", "events:" + e.id, "Edit " + e.name),
              ),
            ),
        )
      : empty("Schedule a bill or expected income.", addEvent())) +
    (patterns.length
      ? card(
          "Possible recurring activity",
          "<p>Same description, type and amount in at least three months. Check the next date.</p>" +
            patterns
              .map((x) =>
                row(
                  esc(x.name) + " · " + fmt(x.amount),
                  link("Review", "suggest:" + x.id),
                ),
              )
              .join(""),
        )
      : "")
  );
}
function eventList(items) {
  return (
    items
      .map(
        (x) =>
          esc(x.name) +
          (x.hyp
            ? " (possible repeat)"
            : x.date < today()
              ? " (overdue)"
              : "") +
          " " +
          (x.type === "Income" ? "+" : "−") +
          fmt(x.amount),
      )
      .join(" · ") || "No scheduled activity"
  );
}
function timeline(f, d) {
  const n = f.rows.length;
  const scale = moneyScale([
    f.opening,
    ...f.rows.map((r) => r.bal),
    ...(d ? d.stress.rows.map((r) => r.bal) : []),
  ]);
  const x = (i) => (i * 100) / (n - 1);
  const y = (v) => scale.y(v);
  const zero = y(0);
  function series(rows, late = false) {
    const shape = rows
      .map((r, i) => (i ? "H" + x(i) * 10 + "V" : "M0 ") + y(r.bal) * 3)
      .join(" ");
    return `<path class="balance-line" d="${shape}" fill="none" stroke="currentColor" stroke-width="${late ? 2.5 : 3}" vector-effect="non-scaling-stroke" ${late ? 'stroke-dasharray="7 4"' : ""}/>`;
  }
  function markers(rows, late) {
    return rows
      .map((r, i) =>
        r.items.length
          ? `<i class="point ${late ? "delayed" : ""}" style="left:${x(i)}%;top:${y(r.bal)}%"></i>`
          : "",
      )
      .join("");
  }
  const risk = d ? d.stress.rows.findIndex((r) => r.bal === d.stress.min) : 0;
  return `<div class="timeline" style="--cursor:0%;--bal:${y(f.rows[0].bal)}%;--late:${d ? y(d.stress.rows[0].bal) : 0}%">
 <div class="keys"> <span>● Normal</span>${d ? `<span class="delayed">◆ Delayed</span><button type="button" data-compare="${risk}" aria-pressed="false">Compare 7-day delay</button>` : ""}</div>
 <div class="plot">
 <div class="under" style="top:${zero}%"></div>${axes(scale)}
 <div class="scrub" role="slider" tabindex="0" aria-label="Daily closing balance. Use arrow keys to explore days" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="1" aria-valuetext="${f.rows[0].date} ${fmt(f.rows[0].bal)}">
 <svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">${series(f.rows)}${d ? '<g class="delayed">' + series(d.stress.rows, true) + "</g>" : ""}</svg>
 ${markers(f.rows, false)}${d ? markers(d.stress.rows, true) : ""}
 <div class="cursor"><i class="point" style="top:var(--bal)"></i>${d ? '<i class="point delayed" style="top:var(--late)"></i>' : ""}</div></div>
 <div class="date-ticks">${Array.from({ length: 7 }, (_, j) => {
   const i = Math.round((j * (n - 1)) / 6);
   return `<span style="left:${x(i)}%">${readableDate(f.rows[i].date)}</span>`;
 }).join("")}</div></div>
 <div class="tooltip-area"><button type="button" data-day="-1" aria-label="Previous day">${icon("ChevronLeft")}</button><div aria-live="polite">${f.rows.map((r, i) => `<div class="readout" data-y="${y(r.bal)}" data-late="${d ? y(d.stress.rows[i].bal) : 0}" ${i ? "hidden" : ""}><small>${readableDate(r.date, true)}</small><b>Close ${fmt(r.bal)}</b><span>${eventList(r.items)}</span>${d ? `<div class="delayed"><b>Delayed close ${fmt(d.stress.rows[i].bal)}</b><span>${eventList(d.stress.rows[i].items)}</span></div>` : ""}</div>`).join("")}</div><button type="button" data-day="1" aria-label="Next day">${icon("ChevronRight")}</button></div>
 <small>Touch or hover over the line to check a date. Dots mark events. The dashed ₹0 line separates any negative balances in red.</small></div>`;
}
function projection() {
  const f = forecast(state, today(), horizon),
    d = F.delayTest(state, today(), horizon);
  return (
    actions(
      ...[30, 60, 90].map((n) =>
        btn(n + " days", "days:" + n, "", horizon === n ? "active" : ""),
      ),
    ) +
    stats(
      stat("Opening", f.opening, "Recorded today"),
      stat("Lowest close", f.min),
      stat("Ending", f.end, readableDate(f.rows.at(-1).date)),
      f.first
        ? stat("First negative", f.first.bal, readableDate(f.first.date))
        : '<div class="stat"><div class="line">First negative</div><strong>None</strong><small>In this period</small></div>',
    ) +
    card(
      "Projected daily balance",
      timeline(f, d),
      link("Edit reminders", "go:Upcoming"),
    ) +
    card(
      "Seven-day delay test",
      d
        ? `<p>If <b>${esc(d.receipt.name)}</b> arrives on ${readableDate(d.receipt.date, true)} instead of ${readableDate(d.receipt.when)}, the lowest close changes from ${fmt(f.min)} to <b class="${d.stress.min < 0 ? "warn" : "good"}">${fmt(d.stress.min)}</b>. ${d.stress.first ? "The first negative day is " + readableDate(d.stress.first.date, true) + "." : "No negative close."} The test moves one receipt in a copy and keeps your reminders intact.</p>`
        : "<p>Schedule an expected income payment within this period to test a late arrival.</p>",
    ) +
    card(
      "Daily schedule",
      `<p>Only dated reminders affect these closes. Overdue items count once today. Unexpected spending and the order of payments within each day can change the result.</p><div class="scroll"><table><thead><tr><th>Date</th><th>Events</th><th>Close</th>${d ? "<th>Delayed close</th>" : ""}</tr></thead><tbody>${f.rows.map((r, i) => `<tr><td>${readableDate(r.date, true)}</td><td>${eventList(r.items)}</td><td class="${r.bal < 0 ? "warn" : ""}">${fmt(r.bal)}</td>${d ? "<td>" + fmt(d.stress.rows[i].bal) + "</td>" : ""}</tr>`).join("")}</tbody></table></div>`,
    )
  );
}

function analytics(p) {
  return (
    totals(p) +
    grid(
      card("Expenses by category", breakdown(p)),
      card("Income by category", breakdown(p, "Income")),
      card("Six-month comparison", trend()),
      card("Budget variance", budgetOverview(p)),
      card("Goal progress", goalOverview(p)),
      card("Biggest change", esc(answer(questions[1], state, month))),
    )
  );
}
function lab() {
  const scenario = viewPrefs()?.scenario;
  return card(
    "Change one assumption",
    `<p>${signedIn() ? "Your inputs are saved separately from your budget." : "This comparison is temporary."} Income cannot fall below receipts. Expenses cannot fall below spending and open bills.</p><div class="filters" id="lab">${select("Change", "kind", ["Expense", "Income"], scenario?.kind)}${select("Direction", "direction", ["Increase", "Decrease"], scenario?.direction)}${amt("Change", "delta", scenario?.amount ?? 50000)}</div><div id="comparison"></div>`,
  );
}
function compare(edited = false) {
  try {
    let delta =
      money($("#lab [name=delta]").value, true) *
      ($("#lab [name=direction]").value === "Increase" ? 1 : -1);
    let p = plan(state, month),
      v = F.scenario(state, month, $("#lab [name=kind]").value, delta);
    if (edited) rememberView({scenario: {
      kind: $("#lab [name=kind]").value,
      direction: $("#lab [name=direction]").value,
      amount: Math.abs(delta)
    }}, true);
    $("#comparison").innerHTML = grid(
      ...[p, v].map(
        (x, i) =>
          `<div class="answer"><h2>${i ? "Scenario" : "Baseline"}</h2>${[["Estimated income", x.estimate], ["Projected costs", x.projected], ["Buffer", x.buffer], ["Before goals", x.capacity], ["Shortfall incl. goals", x.short], ["Unfunded goals", x.gap], ...x.goals.map((g) => [esc(g.name), g.grant])].map(([k, n]) => row(k, fmt(n))).join("")}</div>`,
      ),
    );
  } catch (e) {
    $("#comparison").textContent = e.message;
  }
}
function assistant() {
  return (
    card(
      "Ask Finora",
      `<p>Local, rule-based answers from your records. No language model or bank connection. Monthly questions use ${monthLabel(month)}. Forecast questions start today.</p>${actions(...questions.map((q, i) => btn(q, "ask:" + i, ["NotebookText", "ChartPie", "CalendarDays", "ChartSpline", "Target", "FlaskConical"][i])).filter((_, i) => i !== 3 || F.forecast(state, today()).first))}<form id="ask"><br>${field("Your question", "q", "", "text", 'required placeholder="What if income drops by ₹500?"')}<button class="primary">Ask Finora</button></form><div id="response" class="answer" aria-live="polite" hidden></div>`,
    ) + diagnostics(plan(state, month))
  );
}
// A presentation layer over the same calculations as Overview and Budget.
function insight(q, s, m) {
  const title = new Date(m + "-01T12:03").toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
  const p = plan(s, m),
    t = q.toLowerCase(),
    explain = answer(q, s, m);
  const body = esc(explain)
    .replace(/\b\d{4}-\d\d-\d\d\b/g, (d) =>
      F.valid(d) ? readableDate(d, true) : d,
    )
    .replaceAll(m, title);
  const result = (h, summary, extra, target) =>
    `<h3>${h}</h3>${summary}${extra}<div class="actions">${link("Open " + target, "go:" + target)}</div>`;
  if (direct(q, s, m) || explain.startsWith("I don’t know")) return result("Answer", "<p>" + body + "</p>", "", "Analytics");
  const value = (label, n) => row(label, "<b>" + fmt(n) + "</b>");
  if (/what if|what happens|increase|decrease|\b(rises?|falls?|drops?|reduce|cut)\b[^?]*₹/.test(t)) {
    const parts = body.split(". ");
    return result(
      "Scenario · " + title,
      parts.map((x) => "<p>" + x.replace(/\.$/, "") + ".</p>").join(""),
      link("Explore a scenario", "scenario"),
      "Budget",
    );
  }
  if (/category|changed|most/.test(t))
    return result(
      "Category changes · " + title,
      "<p>" + body + "</p>",
      breakdown(p),
      "Analytics",
    );
  if (/bill|coming|due|upcoming/.test(t)) {
    const bills = F.schedule(s, today(), days(today(), 29)).filter(
      (e) => e.type === "Expense",
    );
    return result(
      "Bills over the next 30 days",
      value("Total scheduled", sum(bills)),
      bills.length
        ? bills
            .map((e) =>
              row(
                esc(e.name) +
                  "<small>" +
                  readableDate(e.when, true) +
                  (e.date < today()
                    ? " · Overdue"
                    : e.hyp
                      ? " · Possible repeat"
                      : "") +
                  "</small>",
                fmt(e.amount),
              ),
            )
            .join("")
        : "<p>No open bills in this period.</p>",
      "Upcoming",
    );
  }
  if (/forecast|negative|run out/.test(t)) {
    const f = forecast(s);
    const cutoff = f.first || f.rows.at(-1);
    const items = f.rows
      .filter((r) => r.date <= cutoff.date)
      .flatMap((r) => r.items);
    return result(
      f.first
        ? "Below zero on " + readableDate(cutoff.date, true)
        : "No negative closes in 30 days",
      value("Opening", f.opening) +
        value(
          "Expected income",
          sum(items.filter((e) => e.type === "Income")),
        ) +
        value("Bills", sum(items.filter((e) => e.type === "Expense"))) +
        value("Closing balance", cutoff.bal),
      `<p>${f.first ? "Recorded funds and expected income fall short of scheduled costs." : "Known bills are covered at each day’s close."} Only dated reminders count.</p>${items.length ? "<details><summary>Included events</summary>" + items.map((e) => row(esc(e.name) + " · " + readableDate(e.when), fmt(e.amount))).join("") + "</details>" : ""}`,
      "Forecast",
    );
  }
  if (/goal|cover|plan|budget|save/.test(t)) {
    return result(
      "Your plan · " + title,
      value("Estimated income", p.estimate) +
        value("Projected costs", p.projected) +
        value("Buffer", p.buffer) +
        value("Available for goals", p.capacity),
      `<p>After costs and your buffer, ${p.capacity < 0 ? "the plan is already short by " + fmt(-p.capacity) : fmt(p.capacity) + " is available"}. ${p.goals.length ? "Monthly goal need is " + fmt(p.need) + ". " + fmt(p.gap) + " is unfunded." : "No savings goals yet."}</p>${p.goals.map((g) => row(esc(g.name), fmt(g.grant) + " of " + fmt(g.need))).join("")}${p.short && Object.keys(F.rebalance(p).changes).length ? link("Review alternative", "rebalance") : ""}`,
      "Budget",
    );
  }
  if (/month|summary|summar|income|spent|balance|cash flow/.test(t)) {
    const top = p.rows.slice().sort((a, b) => b.spent - a.spent)[0];
    return result(
      title + " · " + p.tx.length + " entries",
      totals(p),
      `<p>${fmt(p.income)} received less ${fmt(p.expense)} spent gives ${fmt(p.net)} net cash flow. Your balance includes opening amounts and earlier activity. Transfers cancel out.</p>${p.expense ? `<h3>Where it went</h3><p>${top.cat} was largest at ${fmt(top.spent)} (${pct(top.spent, p.expense)}% of spending).</p>${breakdown(p)}` : "<p>No expenses recorded for this month.</p>"}`,
      "Analytics",
    );
  }
  return "<p>" + body + "</p>";
}

function ask(q) {
  $("#ask input").value = q;
  $("#response").hidden = false;
  $("#response").innerHTML = insight(q, state, month);
}
function lessonIcon(term) {
  return (
    {
      Income: "TrendingUp",
      Expenses: "Receipt",
      Savings: "PiggyBank",
      "Net cash flow": "Activity",
      "Recorded balance": "Wallet",
      Budget: "ChartPie",
      Assets: "House",
      Liabilities: "NotebookText",
      "Net worth": "Scale",
      Inflation: "ShoppingBag",
      Interest: "HandCoins",
      "Fixed and variable costs": "SlidersHorizontal",
      "Emergency fund": "ShieldCheck",
      "Digital safety": "LockKeyhole",
      Buffer: "Layers",
    }[term] || "BookOpen"
  );
}
function learn() {
  return card(
    "Money basics",
    Object.entries(lessons)
      .map(
        ([k, v]) =>
          `<details><summary>${icon(lessonIcon(k))}${k}${icon("ChevronDown")}</summary><p>${v}</p></details>`,
      )
      .join(""),
    actions(link("All guides", "help:library"), link("Watch intro", "tour")),
  );
}
const exportBtn = () => btn("Export backup", "backup", "Download");
function settings() {
  return grid(
    card(
      tile("SlidersHorizontal", "Workspace"),
      accountInfo() +
      `<p>${mode === "demo" ? "Fictional demo" : "Personal records"} · ${signedIn() ? "Stored in your local profile." : "Stored only in this browser, without encryption or cloud sync."}</p>` +
        actions(
          btn("Switch workspace", "switch", "Layers"),
          btn("Replay intro", "tour", "Play"),
          btn(
            DB.read("lesson-pause")
              ? "Resume tutorial"
              : "Interactive tutorials",
            "academy",
            "BookOpen",
          ),
          btn("Replay quick start", "help:start", "ScanText"),
          btn("All guides", "help:library", "CircleHelp"),
          btn("Change theme", "theme", "Sun"),
        ),
    ),
    card(
      tile("ShieldCheck", signedIn() ? "Profile backups" : "Local data"),
      (signedIn() ? "<p>Download both workspaces, preferences and tutorial progress. This unencrypted snapshot stays as it was when you downloaded it. Download again after changes.</p>" +
        actions(btn("Download Backup", "profile-download", "Download", "primary"), btn("Restore From Backup", "profile-restore", "Upload")) +
        "<h3>Current workspace only</h3>" : "") +
      "<p>Export or restore just this workspace using the original V9 JSON format. A restore replaces this mode only.</p>" +
        actions(
          exportBtn(),
          btn("Restore backup", "restore", "Upload"),
          btn("Export CSV", "csv", "Download"),
          btn("Reset " + mode, "reset", "RotateCcw"),
        ),
    ),
  );
}

// Each editor builds a candidate record. Only commit() can write it.
function upsert(s, k, r) {
  let i = s[k].findIndex((x) => x.id === r.id);
  if (i < 0) s[k].push(r);
  else s[k][i] = r;
}
const removeButton = (k, id) =>
  id ? btn("Delete", "delete:" + k + ":" + id, "Trash2", "plain warn") : "";
function edit(k, id, draft = {}, eventId) {
  let r = state[k].find((x) => x.id === id) || draft,
    isTx = k === "tx",
    account = k === "accounts",
    goal = k === "goals";
  let title = {
    accounts: "account",
    tx: "transaction",
    events: "reminder",
    goals: "goal",
  }[k];
  let html = field(
    isTx ? "Description" : "Name",
    "name",
    r.name,
    "text",
    'maxlength="120" required',
  );
  if (account)
    html +=
      amt("Opening balance · optional", "amount", r.amount, false) +
      "<p>Use a nickname only. Leave unknown balances blank.</p>";
  else {
    html += grid(
      amt(goal ? "Target" : "Amount", "amount", r.amount),
      field(
        goal ? "Deadline" : isTx ? "Date" : "Due date",
        "date",
        r.date || (isTx ? today() : ""),
        "date",
        isTx ? 'required max="' + today() + '"' : "required",
      ),
    );
    if (goal)
      html += grid(
        amt("Already saved", "saved", r.saved ?? 0),
        select(
          "Priority",
          "priority",
          ["High", "Medium", "Low"],
          r.priority || "Medium",
        ),
      );
    else {
      html += grid(
        select(
          "Type",
          "type",
          isTx && !eventId
            ? ["Expense", "Income", "Transfer"]
            : ["Expense", "Income"],
          r.type,
        ),
        select("Category", "cat", cats, r.cat || "Other"),
      );
      if (isTx)
        html +=
          select("Account", "account", state.accounts, r.account) +
          `<div id="destination">${select("To account", "to", state.accounts, r.to || state.accounts[1]?.id)}${state.accounts.length < 2 ? "<p>Add a second record under Accounts to transfer.</p>" : ""}</div>`;
      else
        html +=
          tick("Repeat monthly", "repeat", r.repeat) +
          tick("Handled", "closed", r.closed);
    }
  }
  if (!id && !draft.name) {
    const tips = {
      accounts:
        "A nickname is enough. Only enter an opening balance if you know what you had before your first transaction.",
      tx: "Use Expense for money spent, Income for money received, or Transfer to move funds between two of your own accounts.",
      events:
        "Choose Expense for a bill or Income for an expected receipt. This affects Forecast until you record it or mark it handled.",
      goals:
        "Enter zero if you haven’t started saving yet. Finora uses the deadline to work out your monthly target.",
    };
    html = `<div class="field-tip">${tips[k]}</div>` + html;
  }
  if (eventId)
    html += notice(
      "Only save after completion. This will also handle one occurrence.",
    );
  form(
    (id ? "Edit " : draft.name ? "Review " : "Add ") + title,
    html + removeButton(k, id),
    (v) => {
      let x = {
        id: id || uid(),
        name: v.name.trim(),
        amount: account && !v.amount.trim() ? null : money(v.amount, account),
      };
      if (!account) x.date = v.date;
      if (goal)
        Object.assign(x, { saved: money(v.saved, true), priority: v.priority });
      else if (!account) {
        Object.assign(x, { type: v.type, cat: v.cat });
        if (isTx) {
          x.account = v.account;
          if (v.type === "Transfer") x.to = v.to;
        } else
          Object.assign(x, {
            repeat: !!v.repeat,
            closed: !!v.closed,
            anchor:
              v.date === r.date && r.anchor ? r.anchor : +v.date.slice(-2),
          });
      }
      let save = () => {
        commit(
          (s) => {
            upsert(s, k, x);
            if (eventId) F.close(s, eventId);
          },
          isTx
            ? (id ? "Updated" : "Recorded") +
                " · " +
                x.type +
                " " +
                fmt(x.amount)
            : "Saved",
        );
        if (isTx && ["Overview", "Transactions"].includes(page)) {
          month = x.date.slice(0, 7);
          rememberView({ month });
          render();
        }
      };
      if (isTx && Capture.duplicate(x, state.tx))
        return form(
          "Possible duplicate",
          "<p>An entry has the same description, amount, date, type and account. Save only if this happened twice.</p>",
          save,
          "Confirm duplicate",
        );
      save();
    },
    isTx ? "Save transaction" : "Save",
  );
  if (isTx) {
    let type = $("dialog [name=type]"),
      cat = $("dialog [name=cat]"),
      name = $("dialog [name=name]");
    if (eventId)
      type
        .querySelectorAll("option")
        .forEach((o) => (o.disabled = o.value !== r.type));
    type.onchange = () => {
      $("#destination").hidden = type.value !== "Transfer";
      cat.parentNode.hidden = type.value === "Transfer";
    };
    type.onchange();
    let chosen = !!r.cat;
    cat.onchange = () => (chosen = true);
    name.oninput = () => {
      if (!chosen) cat.value = Capture.suggest(name.value, state.tx);
    };
  }
}
function budgetForm() {
  let b = state.plans[month] || {},
    common = ["Food", "Transport", "Housing", "Shopping", "Utilities"];
  const entry = (c) => {
    let mean = F.history(state, month, c);
    return `<div class="group">${amt(c, "limit" + c, b.limits?.[c], false)}${essential.includes(c) ? "<small>Essential · protected</small>" : tick("Protect limit", "lock" + c, b.locked?.includes(c))}${mean ? link("Use recent average " + fmt(mean), "average:" + c) : ""}</div>`;
  };
  form(
    "Budget · " + monthLabel(month),
    "<p>Start with known estimates. Leave unknowns blank. Recent suggestions average the last three months with spending in that window.</p>" +
      grid(
        amt("Expected monthly income", "income", b.income, false),
        amt("Buffer", "buffer", b.buffer, false),
      ) +
      "<h3>Monthly spending estimates</h3><br>" +
      grid(...common.map(entry)) +
      "<details><summary>More categories</summary>" +
      grid(...cats.filter((c) => !common.includes(c)).map(entry)) +
      "</details>",
    (v) => {
      let next = {
        income: v.income ? money(v.income, true) : null,
        buffer: money(v.buffer || 0, true),
        limits: {},
        locked: [],
      };
      for (let c of cats) {
        if (v["limit" + c]) next.limits[c] = money(v["limit" + c], true);
        if (v["lock" + c]) next.locked.push(c);
      }
      let copy = structuredClone(state);
      copy.plans[month] = next;
      let p = plan(copy, month);
      form(
        "Review budget",
        diagnostics(p) +
          p.rows
            .filter((r) => r.limit != null || r.projected)
            .map((r) =>
              row(
                r.cat + (r.locked ? " · Protected" : ""),
                fmt(r.limit) + " limit",
              ),
            )
            .join("") +
          row("Projected costs", fmt(p.projected)) +
          row("After costs and buffer", fmt(p.capacity)) +
          row("Shortfall incl. goals", fmt(p.short)) +
          btn("Back to edit", "backBudget"),
        () => commit((s) => (s.plans[month] = next)),
        "Save budget",
      );
      $('dialog [data-action="backBudget"]').onclick = (e) => {
        e.stopPropagation();
        budgetFormWith(next);
      };
    },
    "Review budget",
    true,
  );
}
function budgetFormWith(next) {
  let prev = state;
  state = { ...state, plans: { ...state.plans, [month]: next } };
  try {
    budgetForm();
  } finally {
    state = prev;
  }
}
function rebalance() {
  let p = plan(state, month),
    { changes, deficit } = F.rebalance(p);
  form(
    "Review alternative",
    "<p>Only flexible limits above paid and committed spending can change. Largest flexible amounts are reduced first.</p>" +
      Object.entries(changes)
        .map(([c, n]) => row(c, fmt(p.b.limits[c]) + " to " + fmt(n)))
        .join("") +
      row("Shortfall now", fmt(p.short)) +
      row("Remaining shortfall", fmt(deficit)),
    () => commit((s) => Object.assign(s.plans[month].limits, changes)),
    "Apply proposal",
  );
}
function captureForm(tab = "One line") {
  let csv = tab === "CSV",
    batch = tab === "Batch",
    receipt = tab === "Receipt text";
  form(
    "Quick capture",
    actions(
      ...["One line", "Batch", "Receipt text", "CSV"].map((t) =>
        btn(t, "capture:" + t, "", t === tab ? "active" : ""),
      ),
    ) +
      `<p>${csv ? "Use a signed amount (negative for expenses), YYYY-MM-DD and matching account names, or pick a fallback. " + link("Example CSV", "example") : receipt ? "Paste a sanitized receipt with a single explicit Total line. No photo scanning." : batch ? "One transaction per line." : "Try “₹120 lunch” or “received ₹800 allowance”. Review it before saving."} Dates default to today unless specified.</p>` +
      (receipt
        ? `<div class="receipt-example"><pre>Campus stationery\nNotebook 100\nTax 20\nTotal ₹120</pre>${btn("Use sample receipt", "receiptSample", "ClipboardList")}</div>`
        : "") +
      (csv
        ? field(
            "CSV file · optional",
            "file",
            "",
            "file",
            'accept=".csv,text/csv"',
          )
        : "") +
      `<label>${esc(tab)}<textarea name="text" required placeholder="${csv ? "date,description,amount" : receipt ? "Campus shop&#10;2026-01-01&#10;Subtotal 100&#10;Total ₹120" : batch ? "spent ₹120 on canteen lunch&#10;received ₹800 allowance" : "₹250 train yesterday"}"></textarea></label>` +
      select("Account", "account", state.accounts),
    (v) => {
      if (!csv && !batch && (receipt || Capture.split(v.text).length === 1))
        return edit(
          "tx",
          null,
          Capture.parse(v.text, v.account, state.tx, receipt),
        );
      review = Capture.batch(!csv && Capture.split(v.text).length > 1 ? Capture.split(v.text).join("\n") : v.text, state, v.account, csv);
      check(review.length, "No entries to review.");
      let bad = review.filter((r) => r.error).length;
      form(
        "Review import",
        `<p>${review.length - bad} valid · ${bad} skipped · ${review.filter((r) => r.dup).length} possible duplicates, unchecked by default</p>` +
          review
            .map(({ x, dup, raw, error }, i) =>
              error
                ? notice(esc(raw) + " · " + esc(error))
                : row(
                    tick(
                      esc(x.name) +
                        " · " +
                        fmt(x.amount) +
                        (dup
                          ? " · Possible duplicate. Same date, amount, type, account and description in your records or this batch."
                          : ""),
                      "row" + i,
                      !dup,
                    ) +
                      `<small>${x.date} · ${x.type} · ${esc(acct(x.account))}</small>`,
                    select("Category", "cat" + i, cats, x.cat),
                  ),
            )
            .join(""),
        (selected) => {
          let picked = review.flatMap(({ x }, i) =>
            x && selected["row" + i]
              ? [{ ...x, cat: selected["cat" + i] }]
              : [],
          );
          check(picked.length, "Select at least one valid entry.");
          commit((s) => s.tx.push(...picked), picked.length + " imported");
        },
        "Confirm import",
        true,
      );
    },
    "Review",
  );
  if (csv)
    $("dialog [name=file]").onchange = async (e) => {
      let file = e.target.files[0];
      if (file) $("dialog textarea").value = await file.text();
    };
}
function download(name, content) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([content], {
      type: name.endsWith("csv") ? "text/csv" : "application/json",
    }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function restore() {
  modal(
    "Restore backup",
    "<p>Select a JSON backup from the same workspace mode.</p>" +
      field("Backup", "backup", "", "file", 'accept=".json"'),
  );
  $("dialog input").onchange = async (e) => {
    try {
      let file = e.target.files[0];
      if (!file) return;
      check(file.size > 0 && file.size <= 12 * 1024 * 1024 && /\.json$/i.test(file.name), "Choose a JSON file up to 12 MiB.");
      const targetMode = mode, targetState = state;
      const raw = await file.text();
      if (!dlg.open || !e.target.isConnected || state !== targetState || mode !== targetMode) return;
      let copy = DB.decode(mode, raw);
      form(
        "Replace " + mode + " records?",
        notice(
          "Restore " +
            copy.tx.length +
            " transactions, " +
            copy.accounts.length +
            " accounts, " +
            copy.events.length +
            " reminders, " +
            copy.goals.length +
            " goals and " +
            Object.keys(copy.plans).length +
            " budgets. Current records will be replaced.",
        ) + exportBtn(),
        () =>
          commit((s) => {
            for (let k of Object.keys(F.blank())) s[k] = copy[k];
          }, "Restored"),
        "Confirm restore",
      );
    } catch (e) {
      error(e);
    }
  };
}
function navigate(name) {
  page = name;
  dlg.close();
  render();
  scrollTo(0, 0);
}
function act(key) {
  let [a, id, sub] = key.split(":");
  if (a === "help") return Guide.act(id, sub);
  Guide.clear();
  if (["tx", "accounts", "goals", "events"].includes(a)) return edit(a, id);
  switch (a) {
    case "profile-download":
      return window.FinoraAccess.download();
    case "profile-rename":
    case "profile-delete":
    case "profile-restore":
      return window.FinoraAccess.openAccount(a.slice(8));
    case "account-access":
      return window.FinoraAccess?.openAccount();
    case "account-retry":
      return window.FinoraAccess?.retry();
    case "start":
      window.Academy?.dismiss();
      if (dlg.open) dlg.close();
      return start(id);
    case "close":
      return dlg.close();
    case "menu":
      return modal(
        "Finora",
        btn("Guides", "help:library", "CircleHelp", "guide-top") +
          nav() +
          btn("Switch workspace", "switch", "Layers", "plain") + accountAction(),
      );
    case "theme":
      light = !light;
      DB.write("theme", light ? "light" : "dark");
      return render();
    case "tour":
      return tour();
    case "switch":
      clearTimeout(timer);
      $("#toast").textContent = "";
      mode = null;
      state = null;
      review = [];
      DB.write("mode", "");
      dlg.close();
      return welcome();
    case "go":
      return navigate(id);
    case "prev":
    case "next": {
      let m = shift(month + "-01", a === "prev" ? -1 : 1).slice(0, 7);
      check(F.valid(m + "-01"), "Month outside range.");
      month = m;
      rememberView({ month });
      return render();
    }
    case "month":
      return form(
        "Report month",
        field(
          "Month",
          "month",
          month,
          "month",
          'required min="1900-01" max="2199-12"',
        ),
        (v) => {
          check(F.valid(v.month + "-01"), "Use YYYY-MM.");
          month = v.month;
          rememberView({ month });
          dlg.close();
          render();
        },
        "Show report",
      );
    case "term":
      return modal(
        id,
        "<p>" + lessons[id] + "</p>" + link("All definitions", "go:Learn"),
      );
    case "days":
      horizon = +id;
      rememberView({ horizon });
      return render();
    case "receiptSample":
      $("#dialog textarea").value = $(".receipt-example pre").textContent;
      $("#dialog textarea").focus();
      return;
    case "capture":
      return captureForm(id);
    case "ask":
      return ask(questions[id]);
    case "explain":
      navigate("Assistant");
      return ask(questions[4]);
    case "academy":
      return window.Academy?.choose();
    case "scenario": {
      if (page !== "Budget") navigate("Budget");
      const panel = $("#scenarioPanel");
      panel.open = true;
      panel.scrollIntoView({ block: "start" });
      $("#lab [name=kind]").focus({ preventScroll: true });
      return;
    }
    case "budget":
      return budgetForm();
    case "average":
      return ($("dialog [name=limit" + id + "]").value =
        F.history(state, month, id) / 100);
    case "rebalance":
      return rebalance();
    case "suggest": {
      let x = state.tx.find((t) => t.id === id);
      let r = { ...x, repeat: true, anchor: +x.date.slice(-2) };
      return edit("events", null, F.advance(r, today()));
    }
    case "record": {
      let e = state.events.find((t) => t.id === id);
      return edit(
        "tx",
        null,
        { ...e, date: e.date > today() ? today() : e.date },
        id,
      );
    }
    case "handle":
      return form(
        "Mark handled?",
        "<p>No transaction will be added. Monthly reminders advance to the next future date.</p>",
        () => commit((s) => F.close(s, id), "Reminder handled"),
        "Mark handled",
      );
    case "delete":
      return form(
        "Delete this record?",
        "<p>This removes the record from this workspace. Related calculations will update.</p>",
        () =>
          commit((s) => {
            if (id === "accounts")
              check(
                s.accounts.length > 1 &&
                  !s.tx.some((t) => t.account === sub || t.to === sub),
                "Keep one account and remove or move linked transactions first.",
              );
            s[id] = s[id].filter((x) => x.id !== sub);
          }, "Deleted"),
        "Confirm delete",
      );
    case "reconcile": {
      let r = balances(state).find((x) => x.id === id);
      return form(
        "Reconcile " + r.name,
        row("Recorded balance", fmt(r.total)) +
          amt("Statement balance", "amount"),
        (v) => {
          let amount = money(v.amount, true);
          modal(
            "Statement comparison",
            row("Statement", fmt(amount)) +
              row("Ledger", fmt(r.total)) +
              row("Difference", fmt(amount - r.total)) +
              (amount === r.total
                ? "<p>The two balances match.</p>"
                : `<p>Your statement shows <b>${fmt(Math.abs(amount - r.total))} ${amount > r.total ? "more" : "less"}</b> than Finora. Check for ${amount > r.total ? "a missing deposit or a repeated expense" : "a missed payment or a duplicate deposit"}. Also check the opening balance, account and pending transactions.</p>`) +
              "<p>No records changed. Compare entries before editing.</p>" +
              btn("Review transactions", "go:Transactions", "ArrowLeftRight"),
          );
        },
        "Compare",
      );
    }
    case "csv":
      return download(mode + "-ledger.csv", Capture.exportCSV(state));
    case "example":
      return download(
        "example.csv",
        "date,description,amount\n" +
          today() +
          ',"Lunch, campus",-120.00\n' +
          today() +
          ",Allowance,800",
      );
    case "backup":
      return download("finora-" + mode + ".json", DB.backup(mode, state));
    case "raw":
      return download("original.json", DB.read(id));
    case "restore":
      return restore();
    case "reset":
      return form(
        "Reset " + mode + " workspace?",
        notice(
          mode === "demo"
            ? "Replace this demo with the original fictional scenario."
            : "All personal records in this workspace will be replaced. Export first to keep a copy.",
        ) +
          exportBtn() +
          tick(
            "I understand this replaces my " + mode + " records.",
            "confirm",
            false,
          ),
        (v) => {
          check(v.confirm, "Check the confirmation box first.");
          start(mode, true);
        },
        "Confirm reset",
      );
  }
}
// One delegated listener keeps controls working after a view is redrawn.
document.addEventListener("click", (e) => {
  let b = e.target.closest("[data-action]");
  if (b)
    try {
      act(b.dataset.action);
    } catch (e) {
      error(e);
    }
});
document.addEventListener("input", (e) => {
  if (e.target.closest("#filters")) filterTx();
  if (e.target.closest("#lab")) compare(true);
});
document.addEventListener("submit", (e) => {
  if (e.target.id === "ask") {
    e.preventDefault();
    try {
      ask($("#ask input").value);
    } catch (e) {
      error(e);
    }
  }
});
tour(true);
