/* Explicit schema shared by the profile store, file picker and the V9
   per-workspace importer. Imported objects are never merged into defaults. */
(() => {
  "use strict";
  const app = "finora.personal-finance",
    version = 2;
  const maxBytes = 12 * 1024 * 1024;
  const tracks = { first: 28, fast: 15 };
  const { check, valid, cats } = F;
  const own = (v, key) => Object.prototype.hasOwnProperty.call(v, key);
  const isObject = (v) =>
    !!v &&
    typeof v === "object" &&
    Object.getPrototypeOf(v) === Object.prototype;
  function fields(o, keys) {
    check(
      isObject(o) &&
        Object.keys(o).length === keys.length &&
        keys.every((k) => own(o, k)),
      "Missing or unexpected fields. Choose an unedited Finora backup.",
    );
  }
  function text(s, max = 120) {
    check(
      typeof s === "string" &&
        s.trim() &&
        s.length <= max &&
        !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]|<\s*[a-z!/]|javascript\s*:/iu.test(
          s,
        ),
      "Use plain text for names and descriptions.",
    );
    // Reject obvious payment-card and credential-like entries. This cannot detect all private data.
    check(
      !/(?:\d[ -]?){13,}|(?:password|passcode|otp|pin|cvv|secret|api[_ -]?key|access[_ -]?token)\s*[:=]\s*\S|[^\s@]+@[^\s@]+\.[^\s@]+/i.test(
        s,
      ),
      "Use fictional names only. Remove personal details, long numbers and credentials.",
    );
  }
  function nickname(s) {
    text(s, 48);
    check(s.trim() === s, "Remove spaces at the ends of the nickname.");
    return s;
  }
  const stamp = (s) =>
    typeof s === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString() === s;
  const isId = (s) =>
    typeof s === "string" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
      s,
    );
  function newId() {
    if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
    check(
      globalThis.crypto?.getRandomValues,
      "Use a modern browser with secure random IDs.",
    );
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    return Array.from(
      bytes,
      (b, i) =>
        ([4, 6, 8, 10].includes(i) ? "-" : "") +
        b.toString(16).padStart(2, "0"),
    ).join("");
  }
  // V9 performs the arithmetic, calendar, uniqueness and account-reference checks.
  // These additional allowlists apply even to legacy files.
  function checkLedger(d) {
    fields(d, ["accounts", "tx", "goals", "events", "plans"]);
    for (const k of ["accounts", "tx", "goals", "events"]) {
      check(
        Array.isArray(d[k]) && d[k].length <= 10000,
        "Invalid or oversized record list.",
      );
      for (const r of d[k]) {
        let extra = [];
        if (k === "tx")
          extra = [
            "date",
            "type",
            "cat",
            "account",
            ...(r?.type === "Transfer" ? ["to"] : []),
          ];
        if (k === "goals") extra = ["date", "saved", "priority"];
        if (k === "events")
          extra = ["date", "type", "cat", "anchor", "repeat", "closed"];
        fields(r, ["id", "name", "amount", ...extra]);
        text(r.name);
        check(
          !["__proto__", "constructor", "prototype"].includes(r.id),
          "Invalid record ID.",
        );
      }
    }
    check(
      isObject(d.plans) && Object.keys(d.plans).length <= 3600,
      "Invalid monthly plans.",
    );
    for (const [m, p] of Object.entries(d.plans)) {
      check(valid(m + "-01"), "Invalid budget month.");
      fields(p, ["limits", "locked", "income", "buffer"]);
      check(
        isObject(p.limits) &&
          Array.isArray(p.locked) &&
          p.locked.length <= cats.length &&
          new Set(p.locked).size === p.locked.length,
        "Invalid budget controls.",
      );
    }
  }
  function preferences() {
    return { month: null, horizon: 30, scenario: null };
  }
  function blank() {
    return {
      personal: F.blank(),
      demo: null,
      mode: "personal",
      theme: "dark",
      personalView: preferences(),
      demoView: preferences(),
      tutorial: {
        offered: false,
        quickSeen: false,
        paused: null,
        completed: { first: false, fast: false },
      },
    };
  }
  function profile(name) {
    return {
      id: newId(),
      name: nickname(name),
      createdAt: new Date().toISOString(),
    };
  }
  function validView(v) {
    fields(v, ["month", "horizon", "scenario"]);
    check(
      v.month === null ||
        (typeof v.month === "string" && valid(v.month + "-01")),
      "Invalid report month.",
    );
    check([30, 60, 90].includes(v.horizon), "Invalid forecast horizon.");
    if (v.scenario !== null) {
      const s = v.scenario;
      fields(s, ["kind", "direction", "amount"]);
      check(
        ["Income", "Expense"].includes(s.kind) &&
          ["Increase", "Decrease"].includes(s.direction) &&
          Number.isSafeInteger(s.amount) &&
          s.amount >= 0 &&
          s.amount <= 1e11,
        "Invalid comparison settings.",
      );
    }
  }
  // Reserve space for the envelope and every valid preference, so even a
  // nearly full ledger can still be exported after the next lesson.
  function checkSpace(s) {
    const records = JSON.stringify([s.personal, s.demo]);
    if (records.length * 3 < maxBytes - 4096) return;
    check(
      new TextEncoder().encode(records).length <= maxBytes - 4096,
      "This profile would exceed the portable backup limit. Keep a smaller ledger or start a separate profile.",
    );
  }
  function validate(p, s) {
    fields(p, ["id", "name", "createdAt"]);
    check(
      isId(p.id) && stamp(p.createdAt),
      "Invalid local profile ID or date.",
    );
    nickname(p.name);
    fields(s, [
      "personal",
      "demo",
      "mode",
      "theme",
      "personalView",
      "demoView",
      "tutorial",
    ]);
    check(
      ["personal", "demo", ""].includes(s.mode) &&
        ["dark", "light"].includes(s.theme),
      "Invalid profile preferences.",
    );
    DB.validate(s.personal);
    if (s.demo !== null) DB.validate(s.demo);
    checkSpace(s);
    check(s.mode !== "demo" || s.demo, "The demo workspace is missing.");
    validView(s.personalView);
    validView(s.demoView);
    const t = s.tutorial;
    fields(t, ["offered", "quickSeen", "paused", "completed"]);
    fields(t.completed, ["first", "fast"]);
    check(
      [t.offered, t.quickSeen, t.completed.first, t.completed.fast].every(
        (v) => typeof v === "boolean",
      ),
      "Invalid tutorial history.",
    );
    if (t.paused !== null) {
      const x = t.paused;
      fields(x, ["track", "index", "done"]);
      check(
        ["first", "fast"].includes(x.track) &&
          Number.isInteger(x.index) &&
          x.index >= 0 &&
          x.index < tracks[x.track] &&
          typeof x.done === "boolean",
        "Invalid tutorial checkpoint.",
      );
    }
  }
  function size(bytes) {
    check(
      bytes > 0 && bytes <= maxBytes,
      "Choose a nonempty Finora JSON file up to 12 MiB.",
    );
  }
  function serialize(p, s) {
    validate(p, s);
    const json = JSON.stringify({
      app,
      version,
      exportedAt: new Date().toISOString(),
      profile: p,
      state: s,
    });
    size(new TextEncoder().encode(json).length);
    return json;
  }
  function decode(raw) {
    check(typeof raw === "string", "Choose a Finora JSON backup.");
    size(new TextEncoder().encode(raw).length);
    let x;
    try {
      x = JSON.parse(raw.replace(/^\uFEFF/, ""));
    } catch {
      throw Error("The file is not valid JSON. Try a fresh backup.");
    }
    if (x?.version === 1 && !own(x, "app")) {
      fields(x, ["version", "mode", "data"]);
      check(
        ["personal", "demo"].includes(x.mode),
        "Choose a V9 personal or demo export. Practice files cannot be restored.",
      );
      DB.validate(x.data);
      return { legacy: true, mode: x.mode, data: x.data };
    }
    check(x?.app === app, "This is not a Finora profile backup.");
    check(
      x.version === version,
      "Unsupported backup version. Use a version 2 Finora profile or a version 1 workspace export.",
    );
    fields(x, ["app", "version", "exportedAt", "profile", "state"]);
    check(stamp(x.exportedAt), "Invalid export timestamp.");
    validate(x.profile, x.state);
    return x;
  }
  async function read(file) {
    check(file && /\.json$/i.test(file.name), "Choose a .json backup file.");
    size(file.size);
    let raw;
    try {
      raw = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
    } catch {
      throw Error(
        "Could not read this UTF-8 file. Choose the downloaded JSON again.",
      );
    }
    return decode(raw);
  }
  function filename(name) {
    const stem =
      name
        .normalize("NFC")
        .replace(/[^\p{L}\p{M}\p{N}_-]+/gu, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48) || "Profile";
    return `Finora-${stem}-${F.today()}.json`;
  }
  globalThis.FinoraFile = {
    app,
    version,
    validate,
    checkLedger,
    checkSpace,
    fields,
    serialize,
    decode,
    read,
    nickname,
    blank,
    newId,
    profile,
    filename,
    preferences,
  };
})();
