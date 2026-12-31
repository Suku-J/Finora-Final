// Capture tools return suggestions only. Saving is a separate UI action.
const Capture = (() => {
  const { money, valid, today, days, uid, cats, check } = F;
  function suggest(name, tx) {
    let found = tx.findLast(
      (t) =>
        t.type !== "Transfer" &&
        t.name.trim().toLowerCase().replace(/\s+/g, " ") ===
          name.trim().toLowerCase().replace(/\s+/g, " "),
    );
    if (found) return found.cat;
    return (
      cats[
        [
          "lunch|food|café|cafe|canteen|meal|coffee|dinner|grocer|pizza|swiggy|breakfast|snack|cafeteria|zomato|mess fee",
          "train|metro|cab|bus|fuel|uber|auto|rickshaw|shuttle|fare",
          "rent|hostel",
          "course|book|tuition|college|stationery|pencil|\\bpens?\\b|exam|printing|photocop|lab fee|academic|highlighter|calculator|binder|semester|school|library|lecture|class notes|study material",
          "medic|doctor|pharmacy",
          "electric|wifi|wi-fi|water|internet|recharge|mobile data|phone bill",
          "clothes|shopping|shoes",
          "movie|cinema|concert",
          "subscription|netflix|spotify",
          "^$",
          "allowance",
          "salary|stipend",
          "freelance",
        ].findIndex((r) => new RegExp(r, "i").test(name))
      ] || "Other"
    );
  }
  function dateFrom(text) {
    let dates =
      text.match(
        /\b(?:today|yesterday|tomorrow|\d{4}-\d\d-\d\d|\d{1,2}[\/.-]\d{1,2}(?:[\/.-]\d{2,4})?)\b/gi,
      ) || [];
    check(
      dates.length <= 1 &&
        !/\b(?:last|next|ago|monday|tuesday|wednesday|thursday|friday|saturday|sunday|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i.test(
          text,
        ),
      "Clarify the date using YYYY-MM-DD.",
    );
    let raw = dates[0] || "",
      date =
        raw.toLowerCase() === "yesterday"
          ? days(today(), -1)
          : !raw || raw.toLowerCase() === "today"
            ? today()
            : raw;
    check(
      valid(date) && date <= today(),
      "Use a real date up to today in YYYY-MM-DD format.",
    );
    return { date, rest: text.replace(raw, "") };
  }
  function split(text) {
    const parts = text.split(/\s+and\s+|\s*;\s*/i);
    return parts.length > 1 && parts.every((x) => /\d/.test(x)) ? parts : [text];
  }
  function parse(text, account, tx, receipt = false) {
    const sms = !receipt && text.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d\d?)?)\s+debited\b.*?\bon\s+(\d\d)-(\d\d)-(\d\d)\b.*?\bto\s+([a-z0-9 &_-]+)/i);
    if (sms) {
      const [, a, d, mo, y, to] = sms, date = `20${y}-${mo}-${d}`, name = to.trim();
      check(valid(date) && date <= today(), "Use a real date up to today.");
      return { id: uid(), type: "Expense", name, date, amount: money(a.replaceAll(",", "")), account, cat: suggest(name, tx) };
    }
    text = text.replace(/\blast\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i, (_, w) => {
      const want = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"].indexOf(w.toLowerCase());
      return days(today(), -((new Date(today() + "T12:00").getDay() - want + 7) % 7 || 7));
    });
    check(
      !/\b(transfer\w*|moved|sent between)\b/i.test(text),
      "Use the transfer form to choose both accounts.",
    );
    check(
      !/\d{1,2}\.\d{1,2}\.\d{2,4}\b/.test(text),
      "Clarify dates using YYYY-MM-DD.",
    );
    let { date, rest } = dateFrom(
      text
        .replace(/\b(?:₹\s*|rs\.?\s+|inr\s+)(\d+\.\d\d?)\b/gi, "₹$1")
        .replace(/(\d)\.(\d{1,2})\b/g, "$1~$2"),
    );
    rest = rest.replaceAll("~", ".");
    let amount, name;
    if (receipt) {
      let lines = rest
        .split(/\r?\n/)
        .map((x) => x.trim())
        .filter(Boolean);
      let totals = lines.filter((l) =>
        /^(?:(?:grand|net|final)\s+total|total(?:\s+(?:amount|due|payable))?|amount\s+(?:due|payable))\b/i.test(
          l,
        ),
      );
      check(
        totals.length === 1,
        "Keep exactly one explicit Total line. Remove competing totals.",
      );
      amount = money(
        totals[0].replace(
          /^(?:(?:grand|net|final)\s+total|total(?:\s+(?:amount|due|payable))?|amount\s+(?:due|payable))\s*[:=]?\s*(?:rs\.?|inr)?\s*/i,
          "",
        ),
      );
      name = lines[0] === totals[0] ? "Receipt" : lines[0];
    } else {
      check(
        !/(?:^|\s)[+-]\s*₹|₹\s*[-+]|[0-9]\s*(?:or|to)\s*[0-9]/i.test(rest),
        "Clarify the amount and direction.",
      );
      let numbers = rest.match(/[+-]?\d[\d,.]*/g) || [];
      check(
        numbers.length === 1 &&
          !/\d\s*(?:k|lakh|crore|hundred|thousand)\b/i.test(rest),
        "Give one clear amount in rupees.",
      );
      amount = money(numbers[0]);
      name = rest
        .replace(numbers[0], "")
        .replace(
          /₹|\b(?:spent|paid|received|earned|got|on|for|income|expense|rs|inr)\b/gi,
          " ",
        )
        .replace(/\s+/g, " ")
        .trim();
      check(name, "Add a description.");
    }
    let type =
      !receipt && /\b(received|earned|income|got|credited)\b/i.test(text)
        ? "Income"
        : "Expense";
    return {
      id: uid(),
      type,
      name,
      date,
      amount,
      account,
      cat: suggest(name, tx),
    };
  }
  function duplicate(x, tx) {
    return tx.some(
      (y) =>
        x.id !== y.id &&
        ["date", "amount", "type", "account"].every((k) => x[k] === y[k]) &&
        x.name.trim().toLowerCase() === y.name.trim().toLowerCase(),
    );
  }
  // A quoted field can contain commas, newlines or escaped double quotes.
  function splitCSV(text) {
    let rows = [],
      row = [],
      field = "",
      quoted = false,
      end = false;
    for (let i = 0; i < text.length; i++) {
      let c = text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            field += c;
            i++;
          } else {
            quoted = false;
            end = true;
          }
        } else field += c;
      } else if (c === "," || c === "\n" || c === "\r") {
        row.push(field.trim());
        field = "";
        end = false;
        if (c !== ",") {
          if (row.some(Boolean)) rows.push(row);
          row = [];
          if (c === "\r" && text[i + 1] === "\n") i++;
        }
      } else if (c === '"' && !field && !end) quoted = true;
      else {
        check(!end && c !== '"', "Malformed CSV quotation.");
        field += c;
      }
    }
    check(!quoted, "Unclosed CSV quote.");
    row.push(field.trim());
    if (row.some(Boolean)) rows.push(row);
    return rows;
  }
  function batch(text, s, account, csv = false) {
    let rows = csv
      ? splitCSV(text.replace(/^\uFEFF/, ""))
      : text.trim().split(/\r?\n/);
    let headers = csv ? rows.shift()?.map((x) => x.toLowerCase()) : [];
    check(
      !csv ||
        ["date", "description", "amount"].every((k) => headers?.includes(k)),
      "CSV needs date, description and amount headers.",
    );
    let seen = s.tx.slice();
    return rows.map((row) => {
      try {
        let x;
        if (csv) {
          check(row.length === headers.length, "Column count mismatch.");
          let v = (k) => row[headers.indexOf(k)] || "",
            date = v("date"),
            name = v("description"),
            raw = v("amount");
          check(valid(date) && date <= today(), "Invalid or future date.");
          check(name && name.length <= 120, "Check description.");
          let type = v("type")
            ? v("type")[0].toUpperCase() + v("type").slice(1).toLowerCase()
            : raw.startsWith("-")
              ? "Expense"
              : "Income";
          check(
            ["Transfer", "Income", "Expense"].includes(type) &&
              !(type === "Income" && raw.startsWith("-")),
            "Check type or sign.",
          );
          let acct = (n) => s.accounts.find((a) => a.name === n)?.id;
          x = {
            date,
            name,
            type,
            amount: money(raw.replace(/^[+-]/, "")),
            id: uid(),
            account: acct(v("account")) || account,
            cat: v("category") || suggest(name, s.tx),
          };
          if (type === "Transfer") {
            x.to = acct(v("to"));
            check(x.to && x.to !== x.account, "Match both transfer accounts.");
          }
          check(cats.includes(x.cat), "Unknown category.");
        } else x = parse(row, account, s.tx);
        let dup = duplicate(x, seen);
        seen.push(x);
        return { x, dup };
      } catch (e) {
        return { error: e.message, raw: String(row).slice(0, 80) };
      }
    });
  }
  function exportCSV(s) {
    let acct = (id) => s.accounts.find((a) => a.id === id)?.name || "";
    let quote = (v) => '"' + String(v).replaceAll('"', '""') + '"';
    let safe = (v) => (/^[=+@\-\t\r]/.test(v) ? "'" + v : v);
    return [
      "date,description,amount,type,category,account,to",
      ...s.tx.map((x) =>
        [
          x.date,
          safe(x.name),
          ((x.amount * (x.type === "Expense" ? -1 : 1)) / 100).toFixed(2),
          x.type,
          x.cat,
          safe(acct(x.account)),
          safe(acct(x.to)),
        ]
          .map(quote)
          .join(","),
      ),
    ].join("\r\n");
  }
  function patterns(s) {
    let groups = new Map();
    for (let x of s.tx.filter((x) => x.type !== "Transfer")) {
      let k = x.name.toLowerCase() + x.type + x.amount;
      if (!groups.has(k)) groups.set(k, new Map());
      groups.get(k).set(x.date.slice(0, 7), x);
    }
    return [...groups.values()]
      .filter((g) => g.size >= 3)
      .map((g) => g.get([...g.keys()].sort().at(-1)))
      .filter(
        (t) =>
          !s.events.some((e) => e.name.toLowerCase() === t.name.toLowerCase()),
      );
  }
  return { split, parse, suggest, batch, duplicate, exportCSV, patterns };
})();
if (typeof module !== "undefined") module.exports = Capture;
