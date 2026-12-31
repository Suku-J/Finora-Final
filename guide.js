// Short guides point to real controls. A step is [selector, title, instruction].
// Selectors after a comma are fallbacks for empty accounts and compact layouts.
const guides = {
  Overview: [
    "Log a purchase and see its impact",
    [
      [
        '.tools [data-action="capture"]',
        "One line is enough",
        "Type “₹120 lunch” in Quick capture. Review the category and amount before saving. You can leave budgets and goals for later.",
      ],
      [
        "#view .stat:nth-child(3)",
        "See what you spent",
        "This month’s expenses update when you save. The balance includes all recorded activity through today. Tap a label to learn what it means.",
      ],
      [
        '.top [data-action="month"]',
        "Look back at a month",
        "Choose the month to see that period’s spending and income. Use the menu to open Transactions if a record needs fixing.",
      ],
    ],
  ],
  Transactions: [
    "Find, edit or import transactions",
    [
      [
        '.tools [data-action="capture"]',
        "Catch up in one go",
        "Choose Batch for one purchase per line or Receipt text for a receipt with one clear total. Check duplicates before confirming.",
      ],
      [
        '.tools [data-action="tx"]',
        "Move money between accounts",
        "Choose Transfer, then select two different accounts. This updates both balances without counting any spending or income.",
      ],
      [
        '.tools [data-action="capture:CSV"]',
        "Bring in a spreadsheet",
        "Choose Import and download the example CSV for column names. Review the selected entries before confirming. Export downloads the recorded ledger.",
      ],
      [
        '#filters input[name="search"]',
        "Correct an entry",
        "Search within the selected month. Use the pencil beside a result to edit it or confirm deletion. Charts and budgets update automatically.",
      ],
    ],
  ],
  Accounts: [
    "Set an opening balance or check a difference",
    [
      [
        '#view [data-action^="accounts:"]',
        "Start with your wallet",
        "Use the pencil to enter what you had before your first entry. Leave the opening amount blank if unknown.",
      ],
      [
        '.tools [data-action="accounts"]',
        "Separate cash and savings",
        "Add a nickname for each place you track money. Use Transactions for transfers between them. No bank login is needed.",
      ],
      [
        '#view [data-action^="reconcile:"]',
        "Check your balance",
        "Compare a statement amount with your recorded total. A difference can point to a missing entry. This check never changes your balance.",
      ],
    ],
  ],
  Budget: [
    "Set a spending limit for one category",
    [
      [
        '.tools [data-action="budget"]',
        "Start with one limit",
        "Enter just a Food limit for this month. You can add income estimates, a buffer or other limits later. Review before saving.",
      ],
      [
        "#view .stat:nth-child(2)",
        "Check upcoming costs",
        "Each category counts the higher of its limit and spending plus open bills. A bill inside your limit is counted once.",
      ],
      [
        "#view .stat:nth-child(4)",
        "See what remains",
        "This is estimated income less planned expenses and buffer. If a shortfall allows a flexible cut, review the alternative before applying it.",
      ],
    ],
  ],
  Goals: [
    "Plan savings for a deadline",
    [
      [
        '.tools [data-action="goals"]',
        "Pick one goal",
        "Give it a name, target and deadline. Enter the amount already set aside, even if it is zero. Choose priority when goals compete.",
      ],
      [
        "#view .stat:nth-child(2)",
        "Check the monthly amount",
        "Finora divides what remains by the number of monthly contributions left. Earmarking savings never moves money.",
      ],
      [
        "#view .stat:nth-child(3)",
        "Spot a gap",
        "Unfunded shows what the plan cannot cover this month. Review your Budget, or edit the goal’s deadline or priority.",
      ],
    ],
  ],
  Upcoming: [
    "Track bills and expected income",
    [
      [
        '.tools [data-action="events"]',
        "Add a date and amount",
        "Choose Expense for a bill or Income for money you expect. Tick Repeat monthly for regular items. Forecast uses these dates immediately.",
      ],
      [
        '#view [data-action^="record:"] | #view > p',
        "When money changes hands",
        "Choose Record on an open reminder. Check the date and account, then save once. The reminder advances or closes automatically.",
      ],
      [
        '#view [data-action^="handle:"] | #view > p',
        "Already in your ledger?",
        "Use Mark handled if you already logged it or the bill was cancelled. This closes that occurrence without creating a transaction.",
      ],
    ],
  ],
  Forecast: [
    "Check if money runs short before a bill",
    [
      [
        '.tools [data-action="events"]',
        "Give the forecast dates",
        "Add expected income and bills. The chart starts from your recorded balance and leaves out undated estimates and unknown spending.",
      ],
      [
        '#view [data-action="days:60"]',
        "Look further ahead",
        "Select 30, 60 or 90 days. The chart and daily table update using your open reminders.",
      ],
      [
        "#view .stat:nth-child(4)",
        "Check the first negative day",
        "Find that date in the daily schedule. The delay test also shows what changes if the next expected receipt arrives a week late.",
      ],
    ],
  ],
  Analytics: [
    "See where money goes and what changed",
    [
      [
        '.top [data-action="month"]',
        "Choose your reporting month",
        "Use a month with recorded activity. Charts are built from the ledger, so you never need to re-enter a purchase.",
      ],
      [
        "#view .grid > div:nth-child(3) h2",
        "Compare six months",
        "Compare received income with expenses. Open Monthly figures for exact totals. A month without entries may have incomplete data.",
      ],
      [
        "#view .grid > div:first-child h2",
        "Find your largest expenses",
        "The category amounts and percentages show which expenses made up the most of this month’s spending.",
      ],
    ],
  ],
  "What-if lab": [
    "Test a change without saving it",
    [
      [
        '#lab [name="kind"]',
        "Choose one change",
        "Select Expense or Income, then Increase or Decrease. Only projected amounts can change. Received money is protected.",
      ],
      [
        '#lab [name="delta"]',
        "Try a different amount",
        "Enter a change in rupees. For example, test an extra ₹500 expense. The comparison updates as you type.",
      ],
      [
        "#comparison .grid > div:last-child h2",
        "Compare the results",
        "Look at the shortfall and goal amounts against Baseline. Leaving this screen discards your experiment.",
      ],
    ],
  ],
  Assistant: [
    "Ask about your month, bills or goals",
    [
      [
        '#view [data-action="ask:0"]',
        "Start with a question",
        "Tap a suggested question for an immediate answer from local rules. The monthly summary uses your selected month.",
      ],
      [
        "#ask input",
        "Try a what-if question",
        "Ask “What if income drops by ₹500?” The assistant uses your plan and explains its assumptions. It never changes records.",
      ],
    ],
  ],
  Learn: [
    "Understand the money terms",
    [
      [
        "#view details:first-of-type summary",
        "Open a term",
        "Tap a definition for a plain-language example. Start with Income and Expenses, then compare Net cash flow and Recorded balance.",
      ],
      [
        '#view [data-action="tour"]',
        "Watch again",
        "Replay the student walkthrough here. Use Guides whenever you want a pointer to the actual controls.",
      ],
    ],
  ],
  Settings: [
    "Back up data or switch workspaces",
    [
      [
        '#view [data-action="backup"]',
        "Keep a private copy",
        "Your entries live in this browser. Export a JSON backup before clearing data or changing devices. CSV only includes transactions.",
      ],
      [
        '#view [data-action="restore"]',
        "Restore carefully",
        "Choose a backup from this mode. Check its record counts before replacing the current workspace.",
      ],
      [
        '#view [data-action="switch"]',
        "Switch without losing records",
        "Use the fictional demo to explore freely. Switching back restores your personal workspace. Reset is a separate action.",
      ],
    ],
  ],
};

const Guide = (() => {
  const seenKey = "quick-start-v1";
  let current = null,
    frame = 0;

  // Keep the real control usable. The transparent outline never intercepts clicks.
  function clear(refocus = false) {
    if (!current) return;
    const old = current;
    current = null;
    cancelAnimationFrame(frame);
    old.observer?.disconnect();
    old.target.removeAttribute("aria-describedby");
    old.tip.remove();
    old.ring.remove();
    if (refocus && old.target.isConnected) {
      const button = old.target.matches("button,input,select,summary")
        ? old.target
        : $(".heading-help");
      button?.focus({ preventScroll: true });
    }
  }
  function position() {
    if (!current) return;
    const { target, tip, ring } = current;
    if (!target.isConnected || dlg.open) {
      clear();
      return;
    }
    const r = target.getBoundingClientRect(),
      bounds = tip.getBoundingClientRect();
    const w = document.documentElement.clientWidth,
      h = window.innerHeight;
    const top = target.closest(".top")
      ? 0
      : $(".top").getBoundingClientRect().bottom;
    if (r.bottom < top || r.top > h) {
      clear();
      return;
    }
    const center = r.left + r.width / 2,
      gap = 27;
    const left = Math.max(
      12,
      Math.min(center - bounds.width / 2, w - bounds.width - 12),
    );
    const above =
      r.top - gap - bounds.height >= top + 6 &&
      h - r.bottom < bounds.height + gap + 14;
    const y = above ? r.top - gap - bounds.height : r.bottom + gap;
    const pin = Math.max(22, Math.min(center - left, bounds.width - 22));
    tip.classList.toggle("above", above);
    tip.style.setProperty("--pin", pin + "px");
    tip.style.left = left + "px";
    tip.style.top = Math.max(8, Math.min(y, h - bounds.height - 10)) + "px";
    Object.assign(ring.style, {
      top: r.top - 5 + "px",
      left: r.left - 5 + "px",
      width: r.width + 10 + "px",
      height: r.height + 10 + "px",
    });
  }
  function schedulePosition() {
    if (!current) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(position);
  }
  function show(name, index = 0, first = false) {
    clear();
    const steps = guides[name][1];
    const [selector, title, body] = steps[index];
    const target = selector
      .split(" | ")
      .map((s) => $(s))
      .find(Boolean);
    if (!target) return;
    const tip = document.createElement("section"),
      ring = document.createElement("div");
    tip.id = "coach";
    tip.setAttribute("aria-label", "Finora guide");
    tip.setAttribute("aria-live", "polite");
    ring.className = "coach-ring";
    ring.setAttribute("aria-hidden", "true");
    const last = index === steps.length - 1;
    const controls = first
      ? actions(
          btn("Try a sample", "help:practice", "Play", "primary"),
          btn("All guides", "help:library", "", "plain"),
        )
      : actions(
          index ? btn("Back", "help:back", "", "plain") : "",
          btn(
            last ? "Done" : "Next",
            "help:next",
            last ? "Check" : "",
            "primary",
          ),
          btn("All guides", "help:library", "", "plain"),
        );
    tip.innerHTML = `<div class="coach-pointer" aria-hidden="true"></div>
    ${pair(`<strong>${icon(first ? "ScanText" : pages[name])} ${first ? "Quick start" : name + " · " + (index + 1) + " of " + steps.length}</strong>`, btn("Skip guide", "help:hide", "", "plain"))}
    <h2>${first ? "Start with one purchase" : title}</h2>
    <p id="coach-copy">${first ? "Tap Quick capture to log a purchase in one line. Or practise here without saving anything. No other setup is needed." : body}</p>${controls}`;
    target.setAttribute("aria-describedby", "coach-copy");
    document.body.append(ring, tip);
    current = { name, index, first, tip, ring, target };
    const box = target.getBoundingClientRect();
    const top = $(".top").getBoundingClientRect().bottom;
    if (
      !target.closest(".top") &&
      (box.top < top + 12 || box.bottom + tip.offsetHeight + 45 > innerHeight)
    ) {
      // Reserve space for the explanation by moving the target near the top.
      window.scrollBy({ top: box.top - top - 24, behavior: "instant" });
    }
    position();
    if (!current) return;
    if (!first)
      tip
        .querySelector('[data-action="help:next"]')
        .focus({ preventScroll: true });
    if (typeof ResizeObserver !== "undefined" && current) {
      current.observer = new ResizeObserver(schedulePosition);
      current.observer.observe(target);
      current.observer.observe(tip);
    }
  }
  function onStart() {
    if (DB.read(seenKey)) return;
    show("Overview", 0, true);
    if (current) DB.write(seenKey, "seen");
  }
  function library() {
    const links = Object.entries(guides)
      .map(([name, [intent, steps]]) =>
        btn(
          `<span><b>${intent}</b><small>${name} · ${steps.length} steps</small></span>`,
          "help:topic:" + name,
          pages[name],
          "topic",
        ),
      )
      .join("");
    modal(
      "What would you like to do?",
      `<div class="intro-lesson"><h3>Just tracking spending?</h3><p>Use Quick capture for each purchase, or paste several in Batch. Your totals and charts update automatically. The rest is optional.</p>${actions(btn("Try a sample", "help:practice", "Play", "primary"), btn("Quick capture", "capture", "ScanText"))}</div>
      <div class="actions">${btn(DB.read("lesson-pause") ? "Resume tutorial" : "Interactive tutorials", "academy", "GraduationCap")}${btn("Money basics", "go:Learn", "BookOpen")}</div><div class="guide-list">${links}</div>`,
      true,
    );
  }
  // This example has its own empty ledger. It cannot write to either workspace.
  function practice() {
    form(
      "Try Quick capture",
      `<div class="practice-label">Practice · Nothing will be saved</div>
      <p>We filled in a sample purchase. Change it if you like, then tap Review.</p>
      <label>One line<textarea name="text" required maxlength="120">₹120 lunch</textarea></label>
      <div class="coach-direction">${icon("ChevronDown")} Check what Finora picked up</div>`,
      (v) => practiceReview(Capture.parse(v.text, "wallet", [])),
      "Review",
    );
  }
  function practiceReview(item) {
    form(
      "Review the example",
      `<div class="practice-label">Practice · Nothing will be saved</div>
      ${row(esc(item.name), fmt(item.amount))}${row(item.type, item.date)}
      <p>Check the category. You can correct it before saving a real entry.</p>
      ${select("Category", "cat", cats, item.cat)}
      <div class="coach-direction">${icon("ChevronDown")} See the effect on a blank ledger</div>`,
      (v) => practiceResult({ ...item, cat: v.cat }),
      "Preview result",
    );
  }
  function practiceResult(item) {
    const sample = F.blank();
    sample.tx.push(item);
    const totals = actual(sample, item.date.slice(0, 7));
    modal(
      "That’s the whole routine",
      `<div class="practice-label">Practice complete · No records changed</div>
      ${row(esc(item.cat) + " · " + item.type, fmt(item.amount))}
      ${row("Sample monthly cash flow", fmt(totals.net))}
      <p>For a real entry, choose Save transaction after review. Your overview, spending and budgets will update together.</p>
      <p>Find more walkthroughs in Guides or tap Show me on any page.</p>
      ${actions(btn(mode === "demo" ? "Add demo entry" : "Log my own", "capture", "ScanText", "primary"), btn("All guides", "help:library"), btn("Done", "close", "", "plain"))}`,
    );
  }
  function act(action, topic) {
    const old = current;
    clear(
      action === "hide" ||
        (action === "next" &&
          old &&
          old.index === guides[old.name][1].length - 1),
    );
    if (action === "library") return library();
    if (action === "practice") return practice();
    if (action === "start") {
      navigate("Overview");
      return show("Overview", 0, true);
    }
    if (action === "topic") {
      if (topic === "What-if lab") {
        navigate("Budget");
        $("#scenarioPanel").open = true;
      } else if (topic !== page) navigate(topic);
      else dlg.close();
      return show(topic);
    }
    if (action === "back" || action === "next") {
      if (!old) return;
      const i = old.index + (action === "back" ? -1 : 1);
      if (guides[old.name][1][i]) show(old.name, i);
    }
  }
  document.addEventListener("keydown", (e) => {
    if (current && e.key === "Escape") {
      e.preventDefault();
      clear(true);
    }
  });
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (current && !current.tip.contains(e.target)) clear();
    },
    true,
  );
  document.addEventListener("scroll", schedulePosition, true);
  document.addEventListener("animationend", schedulePosition);
  document.addEventListener("focusin", (e) => {
    if (
      current &&
      !current.tip.contains(e.target) &&
      !current.target.contains(e.target)
    )
      clear();
  });
  if (typeof window !== "undefined")
    window.addEventListener("resize", schedulePosition);
  return { act, onStart, clear };
})();
