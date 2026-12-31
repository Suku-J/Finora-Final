// Practice is a separate dialog. Its controls never dispatch a workspace action.
// Only the track, step number and completion state persist across visits.
window.Academy = (() => {
  const screen = document.createElement("dialog");
  screen.className = "school";
  screen.setAttribute("aria-labelledby", "school-heading");
  document.body.append(screen);
  const inside = (q) => screen.querySelector(q);
  const key = "lesson-pause";
  const chapters = [
    "First records",
    "Overview",
    "Budget",
    "Savings goals",
    "Upcoming & Forecast",
    "Extra tools",
  ];
  const glyphs = [
    "ScanText",
    "LayoutDashboard",
    "SlidersHorizontal",
    "Target",
    "CalendarDays",
    "Sparkles",
  ];
  let track, index, steps, done, student, result, feedback;
  const schoolBtn = (title, id, style = "") =>
    `<button type="button" data-school="${id}" class="${style}">${title}</button>`;
  function getProgress() {
    try {
      const p = JSON.parse(DB.read(key) || "null");
      if (
        ["first", "fast"].includes(p?.track) &&
        Number.isInteger(p.index) &&
        p.index >= 0
      )
        return p;
    } catch {}
  }
  function remember() {
    DB.write("intro-v5", "seen");
    DB.write("quick-start-v1", "seen");
  }
  function open() {
    Guide.clear();
    if (dlg.open) dlg.close();
    if (!screen.open) screen.showModal();
    screen.scrollTop = 0;
    const tab = inside(".syllabus .active");
    if (tab)
      tab.parentElement.scrollLeft = Math.max(
        0,
        tab.offsetLeft - tab.parentElement.offsetLeft - 15,
      );
    inside("#school-heading")?.focus({ preventScroll: true });
  }
  function choose() {
    track = null;
    const p = getProgress();
    screen.innerHTML = `<div class="choose">
     <div class="choose-wallet" aria-hidden="true"></div>
     <div class="chapter-tag">${icon("GraduationCap")} Practice with Asha</div>
     <h2 id="school-heading" tabindex="-1">How would you like to start?</h2>
     <p>Try a student’s day in a separate practice wallet. Your own records stay untouched.</p>
     ${p ? schoolBtn("Resume " + (p.track === "first" ? "beginner tutorial" : "quick tour") + " · Step " + (p.index + 1), "resume", "primary resume") : ""}
     ${schoolBtn(icon("BookOpen") + "<span><b>I’m new to personal finance</b><small>Learn by doing · 8–15 min · Pause any time</small></span>", "first", "path")}
     ${schoolBtn(icon("ScanText") + "<span><b>I know finance, show me Finora</b><small>Quick tour · 1–3 min</small></span>", "fast", "path")}
     ${schoolBtn("Skip tutorial", "skip", "plain")}
     <small>Replay the intro or either tutorial from Settings.</small></div>`;
    open();
  }
  function exit(pause) {
    if (pause && track) checkpoint();
    if (!pause && track) DB.write(key, "");
    remember();
    screen.close();
    screen.innerHTML = "";
    if (!state) welcome();
    else if (page === "Settings" || page === "Overview") render();
    if (pause) toast("Paused · Resume from Tutorials or Guides");
    track = null;
  }
  function checkpoint() {
    DB.write(key, JSON.stringify({ track, index, done }));
  }
  function start(which, at = 0, completed = false) {
    remember();
    track = which;
    student = Student.story();
    steps = course(student, which === "fast");
    index = Math.min(at, steps.length - 1);
    done = completed;
    result = null;
    feedback = "";
    show();
  }
  function meter(s) {
    const a = actual(s, student.month);
    return `<div class="practice-meter">${[
      ["Recorded balance", a.balance],
      ["Income", a.income],
      ["Expenses", a.expense],
    ]
      .map(([k, n]) => `<div><small>${k}</small><b>${fmt(n)}</b></div>`)
      .join("")}</div>`;
  }
  function show() {
    const step = steps[index],
      n = step.ch,
      part = done ? step.after : step.before;
    const last = index === steps.length - 1;
    const count = done ? index + 1 : index;
    checkpoint();
    const choices = chapters
      .map((name, i) => {
        const pos = steps.findIndex((s) => s.ch === i);
        return pos < 0
          ? ""
          : schoolBtn(
              icon(glyphs[i]) + "<span>" + name + "</span>",
              "jump-" + pos,
              n === i ? "active" : "",
            );
      })
      .join("");
    screen.innerHTML = `<div class="school-top">${icon("GraduationCap")}<b>Practice only</b>${schoolBtn("Pause", "pause")}${schoolBtn("Skip tutorial", "skip", "plain")}</div>
   <div class="school-progress" role="progressbar" aria-label="Tutorial progress" aria-valuenow="${count}" aria-valuemin="0" aria-valuemax="${steps.length}"><i style="width:${(100 * count) / steps.length}%"></i></div>
   <div class="school-layout"><div class="syllabus"><div class="chapter-tag">${track === "fast" ? "Quick tour" : "Beginner"}</div>${choices}<small>Jump to any chapter. Each starts with the sample records it needs.</small></div>
   <main><div class="chapter-tag">${chapters[n]} · ${index + 1} / ${steps.length}</div>
   <h2 id="school-heading" tabindex="-1">${step.title}</h2>
   ${meter(student[part])}
   ${
     done
       ? `<div class="achieved" role="status">${icon("Check")}<div><h3>${last ? "Practice complete" : "That’s right"}</h3><p>${feedback || step.explain}</p>${result || ""}</div></div>
   ${last ? "<p>Start with one purchase in Overview. Use your own amounts when you open your workspace.</p>" : ""}
   ${schoolBtn(last ? "Finish" : steps[index + 1].ch === 5 && n !== 5 ? "Try optional tools" : "Next", "next", "primary wide-step")}`
       : `<p>${step.text}</p><form id="exercise">${step.html()}<div class="error" role="alert"></div><button type="submit" class="primary wide-step">${step.cta}</button></form>`
   }
   <div class="lesson-foot">${index || done ? schoolBtn("Previous", "back", "plain") : ""}${!last ? schoolBtn(n === 5 ? "Finish early" : "Skip chapter", "jump", "plain") : ""}</div>
   </main></div>`;
    open();
    if (!done) {
      const form = inside("form");
      const highlight = (el) => {
        form.querySelector(".indicated")?.classList.remove("indicated");
        el?.classList.add("indicated");
      };
      highlight(
        form.querySelector(
          "[data-target],textarea,input:not([type=hidden]),select,button[type=submit]",
        ),
      );
      form.addEventListener("focusin", (e) => highlight(e.target));
      form.onsubmit = (e) => {
        e.preventDefault();
        try {
          result = step.verify(Object.fromEntries(new FormData(form))) || "";
          done = true;
          show();
        } catch (err) {
          const el = inside(".error");
          el.textContent = err.message;
          el.scrollIntoView({ block: "nearest" });
        }
      };
    }
  }
  function move(pos) {
    if (pos >= steps.length || pos < 0) return exit(false);
    index = pos;
    done = false;
    feedback = "";
    result = null;
    show();
  }
  screen.addEventListener("cancel", (e) => {
    e.preventDefault();
    exit(!!track);
  });
  screen.addEventListener("click", (e) => {
    const action = e.target.closest("[data-school]")?.dataset.school;
    if (!action) return;
    if (action === "sampleFile")
      return download(
        "fictional-practice.json",
        DB.backup("practice", student.scheduled),
      );
    if (action === "pause" || action === "skip")
      return exit(action === "pause");
    if (action === "resume") {
      const p = getProgress();
      return p ? start(p.track, p.index, p.done) : choose();
    }
    if (action === "first" || action === "fast") return start(action);
    if (action === "back") return move(done ? index : index - 1);
    if (action === "jump")
      return move(
        steps.findIndex((s, i) => i > index && s.ch !== steps[index].ch),
      );
    if (action.startsWith("jump-")) return move(+action.slice(5));
    if (action === "next" && done) {
      if (index === steps.length - 1) window.FinoraAccess?.complete?.(track);
      return move(index + 1);
    }
    if (action === "example") {
      const data = steps[index].sample;
      const form = inside("form");
      for (const [k, v] of Object.entries(data))
        form.elements.namedItem(k).value = v;
      form.querySelector("button[type=submit]").focus();
    }
  });
  function course(s, fast) {
    const out = [],
      m = s.month,
      now = s.day;
    const add = (
      ch,
      title,
      before,
      after,
      text,
      html,
      cta,
      verify,
      explain,
      sample,
    ) =>
      out.push({
        ch,
        title,
        before,
        after,
        text,
        html,
        cta,
        verify,
        explain,
        sample,
      });
    const task = (
      ch,
      title,
      at,
      text,
      cta,
      explain,
      html = () => "",
      verify = () => {},
    ) => add(ch, title, at, at, text, html, cta, verify, explain);
    const pick = (q, opts) => select(q, "pick", ["Choose an answer", ...opts]);
    const match = (x, y, h) => check(x === y, h);
    const moneyIs = (x, y, h) => match(money(x, true), y, h);
    const example = schoolBtn("Use example", "example", "link");
    const tips = (name, value) => row("<b>" + name + "</b>", value);
    const p = plan(s.gap, m, now),
      after = plan(s.approved, m, now),
      budget = plan(s.budget, m, now);
    const simulated = F.delayTest(s.scheduled, now, 30);
    const receipt = "Campus stationery\nNotebook 100\nTax 20\nTotal ₹120";
    const writing = (name, content = "") =>
      `<label>${name}<textarea name="text" required>${esc(content)}</textarea></label>`;
    const budgetResult = () =>
      tips("Projected costs", fmt(budget.projected)) +
      tips("Before goals", fmt(budget.capacity));
    const approvedResult = () =>
      tips("Projected costs", fmt(after.projected)) +
      tips("Before goals", fmt(after.capacity)) +
      tips("Unfunded", fmt(after.gap)) +
      tips("Earmarked", fmt(after.earmarks));
    const delayResult = () =>
      tips(
        "Normal close on " + readableDate(simulated.stress.first.date),
        fmt(simulated.base.rows[7].bal),
      ) +
      tips("Delayed close", fmt(simulated.stress.first.bal)) +
      tips("After allowance", fmt(simulated.stress.rows[11].bal));
    const limits = Object.entries(Student.planInput);
    const summary = () =>
      s.daily.tx
        .slice(1)
        .map((x) => row(esc(x.name) + " · " + x.cat, fmt(x.amount)))
        .join("");
    if (!fast)
      task(
        0,
        "Open Asha’s wallet",
        "start",
        "Asha starts with ₹0. A transaction is one money entry. In Overview, use the highlighted shortcut to record her allowance.",
        "Quick capture",
        "Quick capture turns a sentence into a draft. You always review it before it counts.",
      );
    add(
      0,
      "Record an allowance",
      "start",
      fast ? "paid" : "start",
      "Enter “Received ₹3000 allowance” in One line. Income is money Asha received.",
      () =>
        writing("One line", fast ? Student.allowance : "") +
        (fast ? "" : example),
      fast ? "Review and save" : "Review",
      (v) => {
        const x = Capture.parse(v.text, "wallet", []);
        check(
          x.type === "Income" &&
            x.amount === 300000 &&
            x.cat === "Allowance" &&
            x.date === now,
          "Use Received, 3000 and allowance for today.",
        );
        return (
          tips("Type", x.type) +
          tips("Category", x.cat) +
          tips("Amount", fmt(x.amount))
        );
      },
      fast
        ? "Overview now shows ₹3,000. Quick capture always lets you review the draft before saving."
        : "The review found income of ₹3,000. A draft has no effect on the balance.",
      { text: Student.allowance },
    );
    if (!fast)
      add(
        0,
        "Check what came in",
        "start",
        "paid",
        "Check the type, amount and category. Save only if they match the allowance.",
        () =>
          tips("Description", "Allowance") +
          tips("Amount", "₹3,000") +
          select("Type", "type", ["Income", "Expense"], "Income") +
          select("Category", "cat", cats, "Allowance"),
        "Save transaction",
        (v) => {
          check(
            v.type === "Income" && v.cat === "Allowance",
            "This is income in the Allowance category.",
          );
        },
        "Saving income adds it to the wallet. ₹0 + ₹3,000 gives Asha a recorded balance of ₹3,000.",
      );
    if (!fast)
      task(
        0,
        "Catch up after class",
        "paid",
        "Asha buys lunch, takes the bus and gets a notebook at Campus Store. An expense is money spent. Choose Batch inside Quick capture to enter all three together.",
        "Batch",
        "Batch takes one transaction per line. You can check every result before importing.",
      );
    add(
      0,
      "Three purchases in one go",
      "paid",
      "paid",
      "Enter the three purchases below. Use a fresh line for each expense.",
      () =>
        `<pre>${esc(Student.purchases)}</pre>` +
        writing("Batch", fast ? Student.purchases : "") +
        (fast ? "" : example),
      "Review",
      (v) => {
        const rows = Capture.batch(v.text, s.paid, "wallet");
        check(rows.length === 3, "Enter three separate lines.");
        const expected = Capture.batch(Student.purchases, s.paid, "wallet");
        rows.forEach(({ x, error }, i) =>
          check(
            x &&
              x.amount === expected[i].x.amount &&
              x.type === "Expense" &&
              x.name.toLowerCase() === expected[i].x.name.toLowerCase() &&
              x.date === now,
            error ||
              "Check line " +
                (i + 1) +
                ". Match the example amount and description.",
          ),
        );
        return rows
          .map(({ x }) => row(esc(x.name) + " · " + x.cat, fmt(x.amount)))
          .join("");
      },
      "A category groups similar purchases. A shop name alone doesn’t tell Finora what Asha bought.",
      { text: Student.purchases },
    );
    add(
      0,
      "Put the notebook in Academics",
      "paid",
      "daily",
      "Campus Store sold Asha a notebook. Change its category to Academics and confirm the import.",
      () =>
        tips("Canteen lunch", "Food · ₹120") +
        tips("Bus fare", "Transport · ₹40") +
        select("Campus Store · ₹250", "cat", cats, "Other"),
      "Confirm import",
      (v) => {
        match(v.cat, "Academics", "Choose Academics for the notebook.");
      },
      "₹120 + ₹40 + ₹250 = ₹410 of expenses. ₹3,000 − ₹410 leaves ₹2,590. Future entries with this description reuse the corrected category.",
    );
    if (!fast) {
      task(
        1,
        "Read the daily totals",
        "daily",
        "Overview is your daily workspace. The balance includes opening money. Net cash flow only counts income less expenses for the month. Which figure is this month’s net?",
        "Check cash flow",
        "₹3,000 in less ₹410 out gives ₹2,590 net. The balance matches because Asha started with zero. The six-month chart compares the same income and expenses over time.",
        () =>
          `<div class="practice-bars"><div>Income ${bar(3000, 3000)}</div><div>Expenses ${bar(410, 3000)}</div></div>` +
          pick("Net cash flow", ["₹3,000", "₹410", "₹2,590"]),
        (v) => {
          match(v.pick, "₹2,590", "Subtract expenses from income.");
        },
      );
      task(
        1,
        "Read the spending mix",
        "daily",
        "The ring divides expenses into categories. Which category took the biggest share?",
        "Check category",
        "Academics accounts for ₹250 of ₹410, about 61%. The same purchases appear under Recent transactions.",
        () =>
          breakdown(actual(s.daily, m)) +
          pick("Largest share", ["Food", "Academics", "Transport"]),
        (v) => {
          match(
            v.pick,
            "Academics",
            "Compare the rupee values below the ring.",
          );
        },
      );
    }
    add(
      1,
      "Fix a recent transaction",
      "mistake",
      "daily",
      "Suppose the bus fare was entered as ₹60. Use the edit field to correct it to ₹40.",
      () =>
        tips("Before the edit", "₹430 spent · ₹2,570 left") +
        amt("Bus fare", "fare", 6000),
      "Save transaction",
      (v) => {
        moneyIs(v.fare, 4000, "The receipt says ₹40.");
        const corrected = structuredClone(s.mistake);
        corrected.tx[2].amount = money(v.fare);
        const report = plan(corrected, m, now);
        return (
          tips("Transport", fmt(report.rows[1].spent)) +
          tips("Expenses", fmt(report.expense)) +
          tips("Recorded balance", fmt(report.balance))
        );
      },
      "One edit fixes the transaction, its category total, cash flow and the balance together.",
    );
    if (fast) {
      add(
        2,
        "Review a monthly budget",
        "daily",
        "budget",
        "Check the proposed limits, including ₹0 Housing because accommodation is covered separately. Set the buffer to ₹200.",
        () =>
          summary() +
          limits
            .slice(2)
            .map(([k, n]) => row(k, fmt(n)))
            .join("") +
          amt("Buffer", "buffer", 20000),
        "Save budget",
        (v) => {
          moneyIs(v.buffer, 20000, "Keep the buffer at ₹200.");
          return budgetResult();
        },
        "Budget uses the greater of each limit and actual plus committed costs. ₹300 remains after the buffer.",
      );
    } else {
      const values = Object.fromEntries(limits.map(([k, v]) => [k, v / 100]));
      add(
        2,
        "Create a monthly budget",
        "daily",
        "daily",
        "A limit is what you plan to spend. A buffer keeps money free for surprises. Housing is covered separately. Enter the example amounts below or load them together.",
        () =>
          example +
          '<div class="budget-fields">' +
          limits
            .map(([k, v]) =>
              amt(
                ({ income: "Expected income", buffer: "Buffer" }[k] || k) +
                  " · " +
                  fmt(v),
                k,
                null,
              ),
            )
            .join("") +
          "</div>",
        "Review budget",
        (v) => {
          for (const [k, n] of limits)
            moneyIs(v[k], n, "Check " + k + ". Use " + fmt(n) + ".");
          return budgetResult();
        },
        "The limits total ₹2,500. After the ₹200 buffer, ₹3,000 − ₹2,500 − ₹200 leaves ₹300.",
        values,
      );
      add(
        2,
        "Count spending once",
        "daily",
        "budget",
        "Food has a ₹1,000 limit. Asha already spent ₹120 on lunch. How much should the plan count for Food?",
        () =>
          budgetResult() +
          pick("Projected Food cost", ["₹120", "₹1,000", "₹1,120"]),
        "Save budget",
        (v) => {
          match(
            v.pick,
            "₹1,000",
            "Lunch is already inside the limit. Use the larger of the limit and known costs.",
          );
        },
        "Known costs include spending plus committed expenses such as open bills. A ₹1,000 limit already covers the ₹120 lunch. Costs above the limit count in full.",
      );
      task(
        2,
        "Keep essentials protected",
        "budget",
        "Protected limits like Food stay untouched. Flexible limits can be reduced down to the amount already spent or committed. Which limit can Finora suggest reducing?",
        "Check limit",
        "Entertainment is flexible. Finora can suggest a lower limit, but you decide whether to accept it.",
        () =>
          pick("Flexible limit", ["Academics", "Entertainment", "Utilities"]),
        (v) => {
          match(
            v.pick,
            "Entertainment",
            "Choose a flexible category outside essentials.",
          );
        },
      );
    }
    add(
      3,
      "Save for programming books",
      "budget",
      "gap",
      "Use Create goal for ₹1,200 with three monthly contributions left. Keep saved money at zero and choose High priority.",
      () =>
        tips("Programming books", readableDate(s.gap.goals[0].date, true)) +
        amt("Target", "amount", fast ? 120000 : null) +
        amt("Already saved", "saved", 0) +
        select(
          "Priority",
          "priority",
          ["Medium", "High", "Low"],
          fast ? "High" : "Medium",
        ),
      "Create goal",
      (v) => {
        moneyIs(v.amount, 120000, "Use a ₹1,200 target.");
        moneyIs(v.saved, 0, "Asha hasn’t earmarked any money yet.");
        match(v.priority, "High", "Choose High priority.");
        return (
          tips("Monthly need", fmt(p.need)) +
          tips("Before goals", fmt(p.capacity)) +
          tips("Unfunded", fmt(p.gap))
        );
      },
      "₹1,200 divided by three gives ₹400 a month. With only ₹300 available, the plan is ₹100 short.",
    );
    task(
      3,
      "Find room for the gap",
      "gap",
      "Finora checks flexible limits for a change that covers the ₹100 gap. Review the proposal before applying it.",
      "Review alternative",
      "Reducing Entertainment frees ₹100. The proposed change is still waiting for approval.",
      () => tips("Unfunded", fmt(p.gap)),
      () =>
        tips(
          "Entertainment",
          "₹300 to " + fmt(F.rebalance(p).changes.Entertainment),
        ),
    );
    add(
      3,
      "Approve the change",
      "gap",
      "approved",
      "Choose whether to apply Asha’s reviewed alternative. Skipping leaves your own budget untouched.",
      () => tips("Entertainment", "₹300 to ₹200"),
      "Apply proposal",
      () => approvedResult(),
      "Costs fall to ₹2,400. ₹400 now fits, so the gap is zero. Savings progress is still zero. Earmarking records what you actually set aside. Finora never transfers money.",
    );
    add(
      4,
      "Schedule a phone recharge",
      "approved",
      "phone",
      "In Upcoming, add tomorrow’s ₹299 recharge as an expense reminder. It has not been paid.",
      () =>
        tips("Due", readableDate(s.phone.events[0].date, true)) +
        amt("Phone recharge", "amount", fast ? 29900 : null) +
        select("Type", "type", ["Expense", "Income"]),
      "Add reminder",
      (v) => {
        moneyIs(v.amount, 29900, "Use ₹299.");
        match(v.type, "Expense", "The recharge is an expense.");
        return (
          tips("Recorded today", fmt(actual(s.phone, m).balance)) +
          tips(
            "Tomorrow’s projected close",
            fmt(forecast(s.phone, now).rows[1].bal),
          )
        );
      },
      "₹2,590 − ₹299 gives a projected ₹2,291. Recorded funds stay at ₹2,590 until Asha records the payment.",
    );
    add(
      4,
      "Plan the allowance and fee",
      "phone",
      "scheduled",
      "Schedule the expected ₹3,000 allowance as Income and a ₹3,000 academic fee three days later as Expense.",
      () =>
        s.scheduled.events
          .slice(1)
          .map((e, i) =>
            select(
              e.name + " · " + readableDate(e.date) + " · ₹3,000",
              "e" + i,
              ["Choose type", "Income", "Expense"],
              fast ? e.type : "Choose type",
            ),
          )
          .join(""),
      "Add reminders",
      (v) => {
        match(v.e0, "Income", "An allowance brings money in.");
        match(v.e1, "Expense", "A fee is money out.");
        return (
          tips("After allowance", fmt(simulated.base.rows[4].bal)) +
          tips("After fee", fmt(simulated.base.rows[7].bal))
        );
      },
      "The scheduled allowance lifts the balance to ₹5,291 before the fee takes it back to ₹2,291.",
    );
    task(
      4,
      "Try the seven-day delay",
      "scheduled",
      "Forecast shows daily closing balances. Try delaying the first income payment by seven days. The original reminders stay intact.",
      "Compare 7-day delay",
      "The fee now arrives before the allowance. The close briefly drops to −₹709 and recovers to ₹2,291 when the allowance arrives.",
      () =>
        tips("Normal lowest close", fmt(simulated.base.min)) +
        tips("Delayed allowance", readableDate(simulated.receipt.date, true)),
      delayResult,
    );
    if (!fast)
      task(
        4,
        "Inspect a day on the chart",
        "scheduled",
        "Choose Compare 7-day delay on the chart. Touch or hover over the academic fee marker, then choose the lowest delayed close.",
        "Check the risk",
        "The red area is below zero. Asha can now plan for the days between the fee and the late allowance.",
        () =>
          timeline(simulated.base, simulated) +
          pick("Lowest delayed close", ["₹2,291", "−₹709", "₹5,291"]),
        (v) => {
          check(inside(".comparing"), "Turn on Compare 7-day delay first.");
          match(
            v.pick,
            "−₹709",
            "Check the delayed close on the day the fee is due.",
          );
        },
      );

    if (!fast) {
      add(
        5,
        "Add a second account",
        "scheduled",
        "accounts",
        "One wallet is enough for most people. Try adding a manual account named Savings with a ₹0 opening balance. No bank details are needed.",
        () =>
          field("Nickname", "name", "Savings") +
          amt("Opening balance", "opening", 0),
        "Add account",
        (v) => {
          match(
            v.name.trim().toLowerCase(),
            "savings",
            "Call the practice account Savings.",
          );
          moneyIs(v.opening, 0, "Start with ₹0.");
          return balances(s.accounts)
            .map((a) => tips(a.name, fmt(a.total)))
            .join("");
        },
        "Separate accounts help you track where money is kept. These are manual records.",
      );
      add(
        5,
        "Move money between accounts",
        "accounts",
        "transfer",
        "Record a ₹500 internal transfer from Cash wallet to Savings. Choose Transfer so it doesn’t count as spending.",
        () =>
          select("Type", "type", ["Expense", "Transfer", "Income"]) +
          select("From", "from", s.accounts.accounts) +
          select("To", "to", s.accounts.accounts, "savings") +
          amt("Amount", "amount", null),
        "Save transaction",
        (v) => {
          check(
            v.type === "Transfer" && v.from === "wallet" && v.to === "savings",
            "Choose Transfer from Cash wallet to Savings.",
          );
          moneyIs(v.amount, 50000, "Use ₹500.");
          return balances(s.transfer)
            .map((a) => tips(a.name, fmt(a.total)))
            .join("");
        },
        "The two balances changed. Total funds are still ₹2,590. The transfer counts as neither income nor spending.",
      );
      task(
        5,
        "Reconcile without guessing",
        "transfer",
        "Asha counts ₹1,990 in cash. Compare that with the ₹2,090 recorded in her wallet.",
        "Compare",
        "Her cash is ₹100 lower than recorded. Check for a missing purchase, repeated deposit or an incorrect opening balance. Nothing was added.",
        () => amt("Cash counted", "amount", null),
        (v) => {
          moneyIs(v.amount, 199000, "Enter ₹1,990.");
          return tips(
            "Difference",
            fmt(money(v.amount) - balances(s.transfer)[0].total),
          );
        },
      );
      task(
        5,
        "Avoid a duplicate",
        "transfer",
        "Asha pasted the same lunch twice. Leave the duplicate unchecked. The name, type, amount, account and date all match.",
        "Check selection",
        "The duplicate stays out of the ledger. Tick a flagged row only when you know there were two separate purchases.",
        () => {
          const r = Capture.batch(
            "₹120 canteen lunch",
            s.transfer,
            "wallet",
          )[0];
          return tick(
            "Canteen lunch · ₹120 · Possible duplicate",
            "duplicate",
            !r.dup,
          );
        },
        (v) => {
          check(!v.duplicate, "Untick the repeated lunch.");
        },
      );
      task(
        5,
        "Read a receipt",
        "transfer",
        "Paste a store name and exactly one Total line. Try the sample below. Review the amount before saving any real purchase.",
        "Review",
        "The parser reads Total once. It does not add the item price and tax again. This practice receipt was not saved.",
        () => writing("Receipt text", receipt),
        (v) => {
          const item = Capture.parse(v.text, "wallet", [], true);
          moneyIs(item.amount / 100, 12000, "Use the example total of ₹120.");
          return (
            tips("Receipt total", fmt(item.amount)) +
            tips("Suggested category", item.cat)
          );
        },
      );
    }
    task(
      5,
      "Inspect Analytics",
      "daily",
      "Look back at purchase day. Choose the expense category that took more than half of spending.",
      "View breakdown",
      "The ₹250 notebook accounts for about 61% of that day’s expenses. Analytics reads the same records as Overview.",
      () =>
        summary() +
        pick("Largest expense category", ["Food", "Transport", "Academics"]),
      (v) => {
        match(v.pick, "Academics", "The notebook was the largest purchase.");
        return breakdown(actual(s.daily, m));
      },
    );
    task(
      5,
      "Explore a scenario",
      "approved",
      "Revisit the approved plan before reminders. In Budget, test a ₹100 increase in projected expenses. Your original plan stays saved.",
      "Compare plans",
      "The extra cost cuts capacity to ₹300 and opens a ₹100 gap. This simulation leaves Entertainment and the rest of the approved plan unchanged.",
      () =>
        select("Change", "kind", ["Expense", "Income"]) +
        select("Direction", "direction", ["Increase", "Decrease"]) +
        amt("Change", "delta", 10000),
      (v) => {
        check(
          v.direction === "Increase" && v.kind === "Expense",
          "Test a rise in expenses.",
        );
        moneyIs(v.delta, 10000, "Enter ₹100.");
        const trial = F.scenario(s.approved, m, v.kind, money(v.delta), now);
        return (
          tips("Original capacity", fmt(after.capacity)) +
          tips("Test capacity", fmt(trial.capacity)) +
          tips("Test gap", fmt(trial.gap))
        );
      },
    );
    task(
      5,
      "Ask about the month",
      "daily",
      "In Assistant, ask for a summary of Asha’s month. Answers use local rules and recorded amounts.",
      "Ask Finora",
      "The rules read the same figures as the dashboard. Any missing entries will also be missing from the answer.",
      () => select("Question", "pick", questions, questions[0]),
      (v) => {
        match(v.pick, questions[0], "Select Summarize my month.");
        const a = actual(s.daily, m);
        return (
          tips("Income", fmt(a.income)) +
          tips("Expenses", fmt(a.expense)) +
          tips("Net cash flow", fmt(a.net)) +
          tips("Recorded balance", fmt(a.balance))
        );
      },
    );
    task(
      5,
      "Keep a backup",
      "daily",
      "In Settings, CSV exports transactions. A JSON backup also keeps goals, reminders and limits. Choose a format to preview a complete practice backup.",
      "Preview export",
      "The sample backup passed the same checks as a restore. Use Export backup in Settings to keep a private copy. Restore replaces only the matching workspace.",
      () => pick("Complete backup", ["CSV", "JSON"]),
      (v) => {
        match(v.pick, "JSON", "Pick JSON for a full backup.");
        const copy = DB.decode("practice", DB.backup("practice", s.scheduled));
        return (
          tips("Transactions", String(copy.tx.length)) +
          tips("Reminders", String(copy.events.length)) +
          schoolBtn("Download sample JSON", "sampleFile", "link")
        );
      },
    );
    return out;
  }
  return {
    choose,
    dismiss() {
      if (screen.open) {
        screen.close();
        screen.innerHTML = "";
      }
    },
  };
})();
