// Pure finance functions. Dates stay local calendar strings, money stays in paise.
const F = (() => {
  const cats = [
    "Food",
    "Transport",
    "Housing",
    "Academics",
    "Health",
    "Utilities",
    "Shopping",
    "Entertainment",
    "Subscriptions",
    "Other",
    "Allowance",
    "Salary",
    "Freelance",
  ];
  const essential = cats.slice(0, 6);
  const uid = () =>
    Date.now().toString(36) + Math.random().toString(36).slice(2);
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) =>
    [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
  const today = () => iso(new Date()),
    local = (d) => new Date(d + "T12:00:00");
  function valid(d) {
    return (
      typeof d === "string" &&
      /^(19|20|21)\d\d-\d\d-\d\d$/.test(d) &&
      iso(local(d)) === d
    );
  }
  function days(d, n) {
    let x = local(d);
    x.setDate(x.getDate() + n);
    return iso(x);
  }
  // Move to day 1 first so a short month never spills into the following month.
  function shift(d, n, anchor = +d.slice(-2)) {
    let t = local(d);
    t.setDate(1);
    t.setMonth(t.getMonth() + n);
    t.setDate(
      Math.min(
        anchor,
        new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(),
      ),
    );
    return iso(t);
  }
  function check(ok, msg = "Check the record fields and try again.") {
    if (!ok) throw Error(msg);
  }
  function money(value, zero = false) {
    let v = String(value).trim().replace(/^₹\s*/, "");
    check(
      /^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(
        v,
      ),
      "Enter a valid rupee amount with at most two decimal places.",
    );
    let [a, b = ""] = v.replaceAll(",", "").split("."),
      n = Number(a) * 100 + Number(b.padEnd(2, "0"));
    check(
      n <= 1e11 && (zero || n > 0),
      "Enter " +
        (zero ? "a nonnegative" : "a positive") +
        " amount up to ₹1,00,00,00,000.",
    );
    return n;
  }
  const fmt = (n) =>
    n == null
      ? "Not recorded"
      : (n < 0 ? "−" : "") +
        "₹" +
        (Math.abs(n) / 100).toLocaleString("en-IN", {
          minimumFractionDigits: n % 100 ? 2 : 0,
          maximumFractionDigits: 2,
        });
  const sum = (a, fn = (x) => x.amount) => a.reduce((s, x) => s + fn(x), 0);
  const blank = () => ({
    accounts: [{ id: "wallet", name: "Cash wallet", amount: null }],
    tx: [],
    events: [],
    goals: [],
    plans: {},
  });
  function balances(s) {
    return s.accounts.map((a) => ({
      ...a,
      total:
        (a.amount || 0) +
        sum(s.tx, (x) =>
          x.account === a.id
            ? x.type === "Income"
              ? x.amount
              : -x.amount
            : x.type === "Transfer" && x.to === a.id
              ? x.amount
              : 0,
        ),
    }));
  }
  function actual(s, m) {
    let tx = s.tx.filter((x) => x.date.startsWith(m)),
      by = (t) => sum(tx.filter((x) => x.type === t)),
      income = by("Income"),
      expense = by("Expense");
    return {
      tx,
      income,
      expense,
      net: income - expense,
      balance: sum(balances(s), (a) => a.total),
    };
  }
  function advance(e, now) {
    let next = shift(e.date, 1, e.anchor);
    while (next <= now) next = shift(next, 1, e.anchor);
    return { ...e, date: next };
  }
  function close(s, id, now = today()) {
    let i = s.events.findIndex((e) => e.id === id),
      e = s.events[i];
    check(e && !e.closed, "Reminder already handled.");
    s.events[i] = e.repeat ? advance(e, now) : { ...e, closed: true };
  }
  // Treat overdue items as a single assumption for today. Preserve future anchor days.
  function schedule(s, now, end) {
    let out = [];
    for (let e of s.events) {
      if (e.closed) continue;
      let x = e;
      while (x.date <= end) {
        out.push({ ...x, when: x.date < now ? now : x.date, hyp: x !== e });
        if (!x.repeat) break;
        x = advance(x, now);
      }
    }
    return out.sort((a, b) => a.when.localeCompare(b.when));
  }
  function forecast(s, now = today(), n = 30) {
    let opening = actual(s, "").balance,
      bal = opening,
      rows = [],
      first,
      min = Infinity,
      events = schedule(s, now, days(now, n - 1));
    for (let i = 0; i < n; i++) {
      let date = days(now, i),
        items = events.filter((e) => e.when === date);
      bal += sum(items, (e) => (e.type === "Income" ? e.amount : -e.amount));
      min = Math.min(min, bal);
      if (bal < 0 && !first) first = { date, bal };
      rows.push({ date, items, bal });
    }
    return { opening, rows, first, min, end: bal };
  }
  // Weighted rounds cap each grant at need, then share unused capacity again.
  function allocate(goals, capacity, now) {
    let result = goals
      .map((g) => {
        let d = local(g.date),
          n = local(now),
          months = Math.max(
            1,
            (d.getFullYear() - n.getFullYear()) * 12 +
              d.getMonth() -
              n.getMonth() +
              Number(d.getDate() > n.getDate()),
          );
        let left = Math.max(0, g.amount - g.saved);
        return {
          ...g,
          left,
          months,
          need: Math.ceil(left / months),
          grant: 0,
          weight:
            { High: 4, Medium: 2, Low: 1 }[g.priority] * (months <= 2 ? 2 : 1),
        };
      })
      .sort((a, b) => b.weight - a.weight);
    let remaining = Math.max(0, capacity);
    while (remaining > 0) {
      let open = result.filter((x) => x.grant < x.need);
      if (!open.length) break;
      let weights = sum(open, (x) => x.weight),
        pool = remaining;
      for (let g of open) {
        let n = Math.min(
          g.need - g.grant,
          Math.floor((pool * g.weight) / weights),
        );
        g.grant += n;
        remaining -= n;
      }
      if (pool === remaining) {
        for (let g of open) {
          if (!remaining) break;
          g.grant++;
          remaining--;
        }
      }
    }
    return result;
  }
  function plan(s, m, now = today()) {
    let a = actual(s, m),
      b = s.plans[m] || {},
      events = schedule(s, now, m + "-31").filter((e) => e.when.startsWith(m));
    let expected = sum(events.filter((e) => e.type === "Income")),
      income = Math.max(b.income || 0, a.income + expected),
      buffer = b.buffer || 0;
    let rows = cats.map((cat) => {
      let spent = sum(
          a.tx.filter((x) => x.type === "Expense" && x.cat === cat),
        ),
        open = sum(events.filter((e) => e.type === "Expense" && e.cat === cat)),
        limit = b.limits?.[cat] ?? null;
      let floor = spent + open,
        projected = Math.max(limit || 0, floor);
      return {
        cat,
        spent,
        open,
        limit,
        floor,
        projected,
        locked: essential.includes(cat) || !!b.locked?.includes(cat),
      };
    });
    let expense = sum(rows, (x) => x.projected),
      capacity = income - expense - buffer;
    let goals = allocate(
        s.goals,
        capacity,
        m > now.slice(0, 7) ? m + "-01" : now,
      ),
      need = sum(goals, (x) => x.need),
      gap = need - sum(goals, (x) => x.grant);
    return {
      ...a,
      b,
      rows,
      expected,
      estimate: income,
      buffer,
      projected: expense,
      capacity,
      goals,
      need,
      gap,
      short: Math.max(0, need - capacity),
      earmarks: sum(goals, (x) => x.saved),
    };
  }
  function rebalance(p) {
    let deficit = p.short,
      changes = {};
    for (let r of p.rows
      .filter((r) => !r.locked && r.limit > r.floor)
      .sort((a, b) => b.limit - b.floor - (a.limit - a.floor))) {
      let cut = Math.min(deficit, r.limit - r.floor);
      if (cut > 0) {
        changes[r.cat] = r.limit - cut;
        deficit -= cut;
      }
    }
    return { changes, deficit };
  }
  function scenario(s, m, kind, delta, now = today()) {
    let base = plan(s, m, now);
    if (kind === "Income") {
      // Only the unreceived component can change. Override the projected total, leaving receipts intact.
      let estimate = Math.max(base.income, base.estimate + delta);
      return revise(base, estimate, base.projected, now, m);
    }
    return revise(
      base,
      base.estimate,
      Math.max(
        sum(base.rows, (x) => x.floor),
        base.projected + delta,
      ),
      now,
      m,
    );
  }
  function revise(b, estimate, projected, now, m) {
    let capacity = estimate - projected - b.buffer,
      goals = allocate(
        b.goals,
        capacity,
        m > now.slice(0, 7) ? m + "-01" : now,
      );
    return {
      ...b,
      estimate,
      projected,
      capacity,
      goals,
      gap: b.need - sum(goals, (g) => g.grant),
      short: Math.max(0, b.need - capacity),
    };
  }
  function history(s, m, cat) {
    let amounts = [1, 2, 3]
      .map((i) => actual(s, shift(m + "-01", -i).slice(0, 7)))
      .filter((a) => a.expense)
      .map((a) =>
        sum(a.tx.filter((t) => t.type === "Expense" && t.cat === cat)),
      );
    return amounts.length
      ? Math.round(sum(amounts, (x) => x) / amounts.length)
      : null;
  }
  // A timing stress test moves only the first upcoming receipt in a copy of the forecast.
  function delayTest(s, now = today(), n = 30) {
    let base = forecast(s, now, n),
      events = schedule(s, now, days(now, n - 1)).map((e) => ({
        ...e,
        date: e.when,
        repeat: false,
      }));
    let receipt = events.find((e) => e.type === "Income");
    if (!receipt) return null;
    receipt.date = days(receipt.when, 7);
    return { receipt, base, stress: forecast({ ...s, events }, now, n) };
  }
  return {
    cats,
    essential,
    uid,
    today,
    iso,
    valid,
    days,
    shift,
    check,
    money,
    fmt,
    sum,
    blank,
    balances,
    actual,
    advance,
    close,
    schedule,
    forecast,
    plan,
    rebalance,
    scenario,
    history,
    delayTest,
  };
})();
if (typeof module !== "undefined") module.exports = F;
