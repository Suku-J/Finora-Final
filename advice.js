const lessons = {
  Income:
    "Money you receive, like ₹800 of allowance. An expected payment stays separate until received.",
  Expenses:
    "Money spent on goods or services. A ₹120 lunch is an expense. Moving money between your own wallets is a transfer.",
  Savings:
    "Money kept for later. Earmarking ₹200 for books labels part of your balance without moving it.",
  "Net cash flow":
    "Received income minus expenses during a period. Receiving ₹800 and spending ₹120 gives ₹680 of positive cash flow.",
  "Recorded balance":
    "Opening amounts plus recorded inflows less outflows through today. A ₹500 opening and ₹680 net flow leave ₹1,180. Missing records can change the picture.",
  Budget:
    "A spending plan for a period. A ₹1,000 food limit with ₹800 spent leaves ₹200 before upcoming commitments.",
  Assets:
    "Things of value you own. A bicycle worth ₹3,000 is an asset. It is not monthly income.",
  Liabilities:
    "Amounts you owe. A ₹500 unpaid obligation counts until settled.",
  "Net worth":
    "Assets less liabilities at a point in time. ₹5,000 of assets and ₹500 owed give ₹4,500 of net worth.",
  Inflation:
    "A broad rise in prices over time. If the same basket costs ₹105 instead of ₹100, it costs 5% more.",
  Interest:
    "The cost or earnings associated with using money over time. At 5% simple annual interest, ₹100 produces ₹5 over one year.",
  "Fixed and variable costs":
    "Fixed costs stay predictable, such as ₹500 monthly Wi-Fi. Variable costs like groceries change with usage.",
  "Emergency fund":
    "A reserve for unexpected costs, like a sudden repair. A known course fee belongs in your planned expenses.",
  Buffer:
    "An amount left out of the monthly plan to absorb surprises. A ₹200 buffer reduces goal capacity by ₹200.",
  "Digital safety":
    "Never share PINs, passwords or one-time codes. Verify requests independently. Use sanitized descriptions and keep exported backups private.",
};
const questions = [
  "Summarize my month",
  "What category changed most?",
  "Which bills are coming?",
  "Why is my forecast negative?",
  "Can my plan cover all goals?",
  "What if expenses rise by ₹500?",
];
// Overview insight cards: [title, text]. A card is omitted when data is insufficient.
function insights(s, now = F.today()) {
  const { plan, actual, fmt, sum, shift, cats } = F, out = [], m = now.slice(0, 7);
  // A report as of a given day can use only posted activity through that day.
  if (s.tx.some(x => x.date > now)) s = { ...s, tx: s.tx.filter(x => x.date <= now) };
  const back = (i) => actual(s, shift(m + "-01", -i).slice(0, 7)).tx.filter((x) => x.type === "Expense");
  const cur = back(0), last = back(1), past = [...last, ...back(2), ...back(3)], p = plan(s, m, now);
  if (p.estimate) {
    const end = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
    const left = end - Number(now.slice(8)) + 1;
    // The plan includes expected income. Today's balance already includes posted
    // expenses, so only outstanding commitments are deducted from it.
    const bills = sum(p.rows, r => r.open);
    const reserve = bills + p.buffer + p.need;
    const monthly = p.estimate - p.expense - reserve;
    const spendable = p.balance - p.earmarks - reserve;
    const daily = p.short ? 0 : Math.floor(Math.max(0, Math.min(monthly, spendable)) / left);
    const today = Math.max(0, spendable);
    const days = left === 1 ? "1 day" : `${left} days`;
    out.push(["Safe to spend per day",
      `${fmt(daily)}. ${p.short ? "Shortfall " + fmt(p.short) + ". " : ""}Estimate for the remaining ${days}, including today.\n` +
      `Projected monthly income ${fmt(p.estimate)}. Received so far ${fmt(p.income)}.\n` +
      `Recorded cash today ${fmt(p.balance)}. Available after reserves ${fmt(today)}.\n` +
      `Reserves cover open bills ${fmt(bills)}, buffer ${fmt(p.buffer)}, goal need ${fmt(p.need)} and earmarked savings ${fmt(p.earmarks)}. Expected income is excluded from cash.` +
      (s.accounts.some(a => a.amount === null) ? " Unknown opening balances count as zero." : "")
    ]);
  }
  if (p.short) {
    const { changes, deficit } = F.rebalance(p), list = Object.entries(changes);
    out.splice(0, 0, ["What should I do?", list.length
      ? list.map(([c, n]) => `Cut ${c} by ${fmt(p.b.limits[c] - n)}.`).join("\n") + `\nTotal recovered ${fmt(p.short - deficit)}. Remaining shortfall ${fmt(deficit)}.`
      : `Nothing can be cut from flexible limits. Remaining shortfall ${fmt(p.short)}.`, list.length ? "rebalance" : ""]);
  }
  for (const w of warnings(s, now)) out.push(["Early warning", w]);
  for (const c of cats) {
    const of = (l) => l.filter((x) => x.cat === c), a = sum(of(cur)), b = sum(of(last));
    if (b && a >= b * 1.25 && a - b >= 50000) out.push(["Category jump", `${c}: ${fmt(a)}, was ${fmt(b)}. Why: up at least 25% and ₹500. This month may be incomplete.`]);
    const h = of(past).map((x) => x.amount).sort((x, y) => x - y), n = h.length;
    const med = (h[(n - 1) >> 1] + h[n >> 1]) / 2;
    if (n >= 3) for (const x of of(cur)) if (x.amount > 2 * med) out.push(["Unusual expense", `${x.name}: ${fmt(x.amount)}. Why: more than twice your 3-month ${c} median.`]);
  }
  const seen = new Set();
  for (const x of [...s.tx].reverse()) {
    const k = x.name.trim().toLowerCase();
    const recurring = [cats[5], cats[8]].includes(x.cat) || /\b(rent|hostel|subscription|netflix|spotify|wi-?fi|internet|recharge|electricity|water bill)\b/i.test(k)
      || s.events.some((e) => e.repeat && e.name.trim().toLowerCase() === k);
    if (x.type !== "Expense" || !recurring || seen.has(k)) continue;
    if (s.tx.some((y) => y.type === "Expense" && y.name.trim().toLowerCase() === k && y.date.slice(0, 7) !== x.date.slice(0, 7) && Math.abs(y.amount - x.amount) <= x.amount * 0.1))
      seen.add(k), out.push(["Repeat payment", `${x.name}: about ${fmt(x.amount)}. Why: same name, within 10%, in 2 or more months.`]);
  }
  const reps = out.filter((c) => c[0] === "Repeat payment");
  if (reps.length) out.splice(out.indexOf(reps[0]), reps.length, ["Repeat payments", reps.slice(0, 3).map((c) => c[1].split(" Why:")[0]).join(" ") + " Why: same name, within 10%, in 2 or more months."]);
  return out;
}
// Estimate from the daily rate so far; needs day 5+, a limit and 3 expenses.
function warnings(s, now = F.today()) {
  const { plan, fmt, days } = F, m = now.slice(0, 7), day = +now.slice(8), out = [];
  if (day < 5) return out;
  const p = plan(s, m, now), end = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
  for (const r of p.rows) {
    const n = p.tx.filter((x) => x.type === "Expense" && x.cat === r.cat && x.date <= now).length;
    if (!r.limit || n < 3 || r.spent > r.limit) continue;
    const hit = Math.floor((r.limit * day) / r.spent) + 1;
    if (hit <= end) out.push(`At this pace, ${r.cat} passes its limit around ${days(m + "-01", hit - 1)}. Estimate from ${fmt(r.spent)} spent by day ${day}.`);
  }
  return out;
}
function direct(q, s, m, now = F.today()) {
  const t = q.toLowerCase().replace(/\btravel(l?ing)?\b/g, "transport"), { plan, actual, forecast, fmt, sum, money, shift, cats } = F;
  if (/what if|what happens/.test(t)) return;
  const names = "january february march april may june july august september october november december".split(" ");
  const i = names.findIndex((n) => new RegExp(n === "may" ? "\\b(in|for|during) may\\b" : `\\b${n}\\b`).test(t));
  let mm = m;
  if (/last month/.test(t)) mm = shift(now.slice(0, 7) + "-01", -1).slice(0, 7);
  else if (/this month/.test(t)) mm = now.slice(0, 7);
  else if (i >= 0) mm = `${now.slice(0, 4) - (i + 1 > +now.slice(5, 7) ? 1 : 0)}-${String(i + 1).padStart(2, "0")}`;
  const label = new Date(mm + "-15T12:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const spent = actual(s, mm).tx.filter((x) => x.type === "Expense");
  const p0 = plan(s, now.slice(0, 7), now);
  const named = cats.filter((c) => t.includes(c.toLowerCase()));
  const week = /\blast week\b/.test(t);
  if ((week || named.length > 1) && !/afford|can i buy/.test(t)) {
    if (week && !/spen[dt]|how much/.test(t) && !named.length) return "I don’t know that one. For last week I can only total spending.";
    let list = spent, when = label;
    if (week) {
      // Previous Monday to Sunday.
      const from = F.days(now, -((new Date(now + "T12:00").getDay() + 6) % 7) - 7), to = F.days(from, 6);
      list = s.tx.filter((x) => x.type === "Expense" && x.date >= from && x.date <= to);
      when = `last week (${from} to ${to})`;
    } else if (/\b(today|yesterday)\b/.test(t)) {
      when = /yesterday/.test(t) ? F.days(now, -1) : now;
      list = s.tx.filter((x) => x.type === "Expense" && x.date === when);
    }
    const who = !named.length && t.match(/\b(?:on|at)\s+(.+?)\s+last week/);
    if (who) list = list.filter((x) => x.name.toLowerCase().includes(who[1]));
    if (named.length > 1) {
      const each = named.map((c) => [c, sum(list.filter((x) => x.cat === c))]);
      return `Spending in ${when}: ${each.map(([c, n]) => `${c} ${fmt(n)}`).join("; ")}. Combined ${fmt(sum(each.map(([, n]) => ({ amount: n }))))}.`;
    }
    if (named.length) list = list.filter((x) => x.cat === named[0]);
    return `${named[0] ? named[0] + " spending" : who ? `“${who[1]}” spending` : "Spending"} ${when}: ${fmt(sum(list))}.`;
  }
  const day = /\byesterday\b/.test(t) ? F.days(now, -1) : /\btoday\b/.test(t) ? now : "";
  if (day && /spen[dt]/.test(t)) {
    const c = cats.find((x) => t.includes(x.toLowerCase()));
    const list = actual(s, day.slice(0, 7)).tx.filter((x) => x.type === "Expense" && x.date === day && (!c || x.cat === c));
    return `${c ? c + " spending" : "Spending"} on ${day}: ${fmt(sum(list))}.`;
  }
  if (/give me (some )?advice|advise me/.test(t)) {
    const tips = [], { changes, deficit } = F.rebalance(p0);
    for (const [c, n] of Object.entries(changes).slice(0, 1)) tips.push(`Lower the ${c} limit by ${fmt(p0.b.limits[c] - n)}; ${fmt(deficit)} of the shortfall would remain after all suggested cuts.`);
    if (p0.short && !tips.length) tips.push(`Your plan is short by ${fmt(p0.short)} and no flexible limit can be cut.`);
    tips.push(...warnings(s, now));
    for (const e of F.schedule(s, now, F.days(now, 7)).filter((e) => e.type === "Expense")) tips.push(`Set aside ${fmt(e.amount)} for ${e.name}, due ${e.date}.`);
    const top = p0.rows.filter((r) => !r.locked && r.spent).sort((a, b) => b.spent - a.spent)[0];
    if (top) tips.push(`Review ${top.cat}: ${fmt(top.spent)} spent this month.`);
    return tips.slice(0, 3).join("\n") || "Not enough records to give advice yet.";
  }
  if (/afford|can i buy/.test(t)) {
    const n = t.match(/(\d[\d,]*(?:\.\d+)?)\s*(k\b)?/);
    if (!n) return "Tell me the price, for example “Can I afford ₹2000 headphones?”";
    const a = money(String(+(n[1].replaceAll(",", "") * (n[2] ? 1000 : 1)).toFixed(2))), p = p0, f = forecast(s, now);
    const bal = a > p.balance, fore = f.rows.some((r) => r.bal < a);
    if (bal || fore) return `Not right now. ${bal ? `Recorded balance is only ${fmt(p.balance)}.` : "The 30-day forecast can’t cover it."}`;
    if (!p.estimate) return "I can’t judge this: no income is recorded or expected this month.";
    return a <= p.capacity - p.need ? "Yes."
      : a <= p.capacity ? `Yes, but it cuts into goals by ${fmt(a - Math.max(0, p.capacity - p.need))}.`
      : `Not in this month’s plan. Shortfall ${fmt(a - p.capacity)}.`;
  }
  if (/how much (money )?do i have|my balance/.test(t)) return `Recorded balance today: ${fmt(p0.balance)}. Only entered records count.`;
  if (/overspend/.test(t)) {
    if (!p0.estimate) return "I can’t tell: no income is recorded or expected this month.";
    return p0.capacity < 0 ? `Yes. Projected costs and buffer exceed income by ${fmt(-p0.capacity)}.`
      : p0.capacity < p0.need ? `Not beyond income, but goals are short by ${fmt(p0.need - p0.capacity)}.`
      : `No. ${fmt(p0.capacity - p0.need)} is left after costs, buffer and goals.`;
  }
  const c2 = cats.find((c) => t.includes(c.toLowerCase()));
  if (/compare/.test(t) && c2) {
    const of = (k) => sum(actual(s, k).tx.filter((x) => x.type === "Expense" && x.cat === c2));
    const a = of(now.slice(0, 7)), b = of(shift(now.slice(0, 7) + "-01", -1).slice(0, 7));
    return `${c2}: this month ${fmt(a)}, last month ${fmt(b)}, difference ${fmt(a - b)}. This month may be incomplete.`;
  }
  if (/spen[dt].*\bmost\b|\bmost\b.*spen[dt]/.test(t)) {
    const top = cats.map((c) => [c, sum(spent.filter((x) => x.cat === c))]).sort((a, b) => b[1] - a[1])[0];
    return top[1] ? `${top[0]}: ${fmt(top[1])} in ${label}.` : `No expenses recorded for ${label}.`;
  }
  if (/biggest|largest/.test(t) && /expense|spend|purchase/.test(t)) {
    const x = [...spent].sort((a, b) => b.amount - a.amount)[0];
    return x ? `${x.name}: ${fmt(x.amount)} on ${x.date}, ${x.cat}.` : `No expenses recorded for ${label}.`;
  }
  if (/where.*(cut|save|reduce)/.test(t)) {
    const rows = plan(s, mm, now).rows.filter((r) => !r.locked && r.spent > 0).sort((a, b) => b.spent - a.spent).slice(0, 3);
    return rows.length ? `${label}: ` + rows.map((r) => `${r.cat} ${fmt(r.spent)}`).join(", ") + "." : `No flexible spending recorded for ${label}.`;
  }
  const cat = cats.find((c) => t.includes(c.toLowerCase()));
  if (cat && /spen[dt]|how much/.test(t))
    return `${cat} spending in ${label}: ${fmt(sum(spent.filter((x) => x.cat === cat)))}.`;
  const who = t.match(/(?:how much|spen[dt]).*?\b(?:on|at)\s+(.+?)(?:\s+(?:this month|last month|in [a-z]+))?[?.!]*$/);
  if (who && !/^(a |an |the )?month\b/.test(who[1])) {
    const hit = spent.filter((x) => x.name.toLowerCase().includes(who[1]));
    return hit.length ? `“${who[1]}” in ${label}: ${fmt(sum(hit))} across ${hit.length} record(s).` : `No expenses matching “${who[1]}” in ${label}.`;
  }
}
function answer(q, s, m, now = F.today()) {
  const found = direct(q, s, m, now);
  if (found) return found;
  const {
      plan,
      actual,
      shift,
      forecast,
      schedule,
      fmt,
      sum,
      money,
      days,
      scenario,
    } = F,
    p = plan(s, m, now),
    f = forecast(s, now),
    t = q.toLowerCase();
  if (/what if|what happens|increase|decrease|\b(rises?|falls?|drops?|reduce|cut)\b[^?]*₹/.test(t)) {
    let value = t.match(/\d+(?:[,.]\d+)*/g);
    if (value?.length !== 1)
      return "Give one change, for example “Expenses rise by ₹500”.";
    let kind = /income|receipt/.test(t) ? "Income" : "Expense",
      delta =
        money(value[0]) *
        (/less|drop|decreas|lower|fall|reduc|cut|minus/.test(t) ? -1 : 1),
      v = scenario(s, m, kind, delta, now);
    return `${kind} change of ${fmt(delta)} in ${m}. Estimated income ${fmt(v.estimate)}, expenses ${fmt(v.projected)}, buffer ${fmt(p.buffer)}. Before goals ${fmt(p.capacity)} becomes ${fmt(v.capacity)}. Unfunded goal need becomes ${fmt(v.gap)}. Received income and spending commitments stay protected.`;
  }
  if (/category|changed|most/.test(t)) {
    let prev = actual(s, shift(m + "-01", -1).slice(0, 7));
    if (!prev.expense || !p.expense)
      return "I need expenses in both the selected and previous month to compare categories.";
    let x = p.rows
      .map((r) => ({
        ...r,
        old: sum(
          prev.tx.filter((t) => t.type === "Expense" && t.cat === r.cat),
        ),
      }))
      .sort((a, b) => Math.abs(b.spent - b.old) - Math.abs(a.spent - a.old))[0];
    return `${x.cat} had the largest absolute change. Previous month ${fmt(x.old)}, selected month ${fmt(x.spent)}, difference ${fmt(x.spent - x.old)}. Partial months can distort the comparison.`;
  }
  if (/bill|coming|due|upcoming/.test(t))
    return (
      schedule(s, now, days(now, 29))
        .filter((e) => e.type === "Expense")
        .map(
          (e) =>
            `${e.date} · ${e.name} · ${fmt(e.amount)} ${e.hyp ? "(possible repeat)" : e.date < now ? "(overdue)" : ""}`,
        )
        .join("\n") || "No open bills recorded in the next 30 days."
    );
  if (/forecast|negative|run out/.test(t)) {
    let events = f.rows
      .filter((r) => !f.first || r.date <= f.first.date)
      .flatMap((r) => r.items);
    return (
      (f.first
        ? `First negative close on ${f.first.date} at ${fmt(f.first.bal)}.`
        : "No negative close in the 30-day schedule.") +
      ` Opening ${fmt(f.opening)}. Through that point, expected receipts ${fmt(sum(events.filter((e) => e.type === "Income")))} and bills ${fmt(sum(events.filter((e) => e.type === "Expense")))}. ${events.map((e) => e.name).join(", ")}. Unknown spending is excluded.`
    );
  }
  if (/goal|cover|plan|budget|save/.test(t))
    return `Estimated income ${fmt(p.estimate)} less ${fmt(p.projected)} projected costs and ${fmt(p.buffer)} buffer leaves ${fmt(p.capacity)} before goals. ${p.goals.length ? `Monthly need ${fmt(p.need)}, unfunded ${fmt(p.gap)}.\n` + p.goals.map((g) => g.name + " · " + fmt(g.grant) + " of " + fmt(g.need)).join("\n") : "No goals set."} Missing costs could lower capacity.`;
  if (/month|summary|summar|income|spent|balance|cash flow/.test(t))
    return `${m} · ${p.tx.length} records. Received ${fmt(p.income)} less expenses ${fmt(p.expense)} gives ${fmt(p.net)} net. Internal transfers cancel. Recorded balance today ${fmt(p.balance)} including opening amounts. Only entered records count.`;
  return "I don’t know that one. I can check recorded activity, plans and upcoming dates.";
}
