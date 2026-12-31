// A reproducible practice ledger. No references to a user's records or storage.
// Every checkpoint is rebuilt from relative dates, even when resuming next month.
const Student = (() => {
  const allowance = "Received ₹3000 allowance";
  const purchases = "₹120 canteen lunch\n₹40 bus fare\n₹250 Campus Store";
  const limits = {
    Food: 100000,
    Transport: 30000,
    Housing: 0,
    Academics: 30000,
    Utilities: 40000,
    Shopping: 20000,
    Entertainment: 30000,
  };
  const planInput = { income: 300000, buffer: 20000, ...limits };
  function story(day = F.today()) {
    const month = day.slice(0, 7);
    const clone = (x) => JSON.parse(JSON.stringify(x));
    const s = F.blank();
    s.accounts[0].amount = 0;
    const snapshot = () => clone(s);
    const start = snapshot();
    s.tx.push({ ...Capture.parse(allowance, "wallet", []), date: day });
    const paid = snapshot();
    const batch = Capture.batch(purchases, s, "wallet");
    batch.forEach(({ x }, i) =>
      s.tx.push({ ...x, date: day, cat: i === 2 ? "Academics" : x.cat }),
    );
    const daily = snapshot(),
      mistake = snapshot();
    mistake.tx[2].amount = 6000;
    s.plans[month] = {
      income: 300000,
      buffer: 20000,
      limits: { ...limits },
      locked: [],
    };
    const budget = snapshot();
    s.goals.push({
      id: "books",
      name: "Programming books",
      amount: 120000,
      priority: "High",
      date: F.shift(day, 3),
      saved: 0,
    });
    const gap = snapshot();
    Object.assign(
      s.plans[month].limits,
      F.rebalance(F.plan(s, month, day)).changes,
    );
    const approved = snapshot();
    const reminder = (name, amount, cat, offset, type = "Expense") => {
      const date = F.days(day, offset);
      s.events.push({
        id: "e" + offset,
        name,
        amount,
        cat,
        type,
        date,
        anchor: Number(date.slice(-2)),
        repeat: false,
        closed: false,
      });
    };
    reminder("Phone recharge", 29900, "Utilities", 1);
    const phone = snapshot();
    reminder("Allowance", 300000, "Allowance", 4, "Income");
    reminder("Academic fee", 300000, "Academics", 7);
    const scheduled = snapshot();
    s.accounts.push({ id: "savings", name: "Savings", amount: 0 });
    const accounts = snapshot();
    s.tx.push({
      id: "move",
      name: "Set aside",
      amount: 50000,
      type: "Transfer",
      cat: "Other",
      account: "wallet",
      to: "savings",
      date: day,
    });
    const transfer = snapshot();
    return {
      day,
      month,
      start,
      paid,
      daily,
      mistake,
      budget,
      gap,
      approved,
      phone,
      scheduled,
      accounts,
      transfer,
    };
  }
  return { story, limits, planInput, allowance, purchases };
})();
if (typeof module !== "undefined") module.exports = Student;
