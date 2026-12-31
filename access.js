// The original player calls begin only after finishing or skipping the intro.
(() => {
  "use strict";
  const gateway = document.querySelector("#account-gateway");
  const S = FinoraProfiles,
    File = FinoraFile;
  const AUTH = "finora.auth.v1";
  const accounts = () => {
    const map = JSON.parse(localStorage.getItem(AUTH) || "{}");
    F.check(map && Object.getPrototypeOf(map) === Object.prototype, "Local sign-in data is unavailable.");
    return map;
  };
  const keep = (map) => localStorage.setItem(AUTH, JSON.stringify(map));
  const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
  async function hash(password, salt) {
    F.check(globalThis.crypto?.subtle, "Passwords need HTTPS or localhost.");
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    return hex(await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256));
  }
  async function setPassword(id, password) {
    F.check(password.length >= 4, "Use a password of at least 4 characters.");
    const salt = File.newId(), h = await hash(password, salt);
    const map = accounts();
    F.check(!map[id], "This profile already has a password. Log in first.");
    keep({ ...map, [id]: { salt, hash: h } });
    return h;
  }
  const sameName = (name) =>
    rows.filter((r) => r.profile.name.toLowerCase() === name.toLowerCase());
  const owned = (id) => !!accounts()[id];
  const free = (name, except) =>
    F.check(!sameName(name).some((r) => r.profile.id !== except && owned(r.profile.id)),
      "That username is taken on this browser.");
  let done,
    splashed = false,
    rows = [],
    busy = false,
    back = false,
    selected,
    incoming,
    screen,
    cycle = 0,
    storageError = "";
  const button = (key, label, kind = "secondary") =>
    `<button type="button" class="${kind}" data-profile="${key}">${label}</button>`;
  const nameField = (name = "") =>
    `<label>Username<input name="nickname" autocapitalize="words" autocomplete="username" placeholder="e.g. Aarav" value="${esc(name)}" required maxlength="48"></label>`;
  const passField = (kind = "new-password") =>
    `<label>Password<input type="password" name="password" autocomplete="${kind}" required maxlength="128"></label>`;
  const note = `<small>Use fictional records and a unique test password. Local passwords work only in this browser. They provide no secure online authentication or encryption. Clearing site data can erase your records. Keep a backup.</small>`;
  const filePicker = `<label class="backup-picker">Choose a Finora backup<input type="file" id="profile-file" accept=".json,application/json"></label>`;
  const title = (h, p) => `<h2 tabindex="-1">${h}</h2><p>${p}</p>`;
  const short = (p) => esc(p.name) + " · " + esc(p.id.slice(-6));
  const cancel = () => button("cancel", "Cancel", "plain");
  const guest = () =>
    `<div class="access-divider">or</div><button type="button" class="secondary" id="continue-guest" data-profile="guest">Continue as Guest</button>
     <small>Guest records stay separate in this browser when storage is available.</small>`;
  function show(key, focus = true) {
    if (key === "list") key = S.current && back ? "account" : "login";
    screen = key;
    const toWorkspace = back ? button("back", "Back to workspace", "plain") : "";
    let content;
    if (key === "splash") {
      content =
        title("Your money, your space", "Click below to get started.") +
        button("login", "Get started", "primary") +
        button("demo", "Try demo");
    } else if (key === "login") {
      content =
        title("Welcome back", "Log in to open your workspace.") +
        `<form id="login">${nameField()}${passField("current-password")}<button class="primary">Log in</button></form>` +
        button("forgot", "Forgot password?", "plain") +
        button("create", "New here? Create account", "plain") +
        button("restore", "Restore From Backup") + guest() + toWorkspace;
    } else if (key === "create") {
      content =
        title("Create account", "Use a nickname and at least 4 password characters.") +
        `<form id="new-profile">${nameField()}${passField()}<label class="snapshot"><input name="starter" type="checkbox">Download a starter backup</label>
        <button class="primary">Sign up</button></form>` +
        button("login", "Already have an account? Log in", "plain") + guest() + toWorkspace;
    } else if (key === "forgot") {
      content =
        title("Forgot password?", "Passwords cannot be recovered because there is no server. If you downloaded a backup, restore it and set a new password.") +
        button("restore", "Restore From Backup", "primary") + cancel();
    } else if (key === "account") {
      selected = S.current;
      content =
        title("Your account", short(selected.profile)) +
        button("logout", "Log out", "primary") +
        button("rename", "Rename profile") +
        button("download", "Download Backup") +
        button("restore", "Restore From Backup") +
        button("delete", "Delete profile", "plain warn") + toWorkspace;
    } else if (key === "claim") {
      content =
        title("Set a password", "Choose a local password to finish restoring. Your backup contains no password.") +
        `<form id="claim">${nameField(selected.profile.name)}${passField()}<button class="primary">Save and open</button></form>` +
        cancel();
    } else if (key === "restore") {
      content =
        title(
          "Restore From Backup",
          "Select a profile snapshot or an original V9 workspace export. Files are read on this device only.",
        ) +
        filePicker +
        "<small>JSON · up to 12 MiB</small>" +
        cancel();
    } else if (key === "legacy") {
      content =
        title(
          "Import V9 workspace",
          `Create a new profile with ${incoming.data.tx.length} ${incoming.mode} transactions. Other profiles stay unchanged.`,
        ) +
        `<form id="legacy">${nameField()}${passField()}<button class="primary">Import workspace</button></form>` +
        cancel();
    } else if (key === "review") {
      const s = incoming.state;
      content =
        title(
          selected ? "Profile already exists" : "Restore profile?",
          `<b>${short(incoming.profile)}</b><br>${esc(new Date(incoming.exportedAt).toLocaleString())}<br>${s.personal.tx.length} personal transactions · ${s.personal.goals.length} goals · ${s.demo?.tx.length || 0} demo transactions`,
        ) +
        (selected
          ? `<p>This ID matches ${short(selected.profile)} in this browser. You can keep both.</p>` +
            button("copy", "Import as a separate copy", "primary") +
            (!owned(selected.profile.id) || selected.profile.id === S.current?.profile.id
              ? button("replace", "Replace existing data") : "")
          : button("import", "Restore profile", "primary")) +
        cancel();
    } else if (key === "rename") {
      content =
        title("Rename profile", "Choose a new nickname.") +
        `<form id="rename">${nameField(selected.profile.name)}<button class="primary">Rename profile</button></form>` +
        cancel();
    } else {
      const del = key === "delete";
      content =
        title(
          del ? "Delete this profile?" : "Replace existing data?",
          `${del ? "Delete" : "Overwrite"} all local records and progress for <b>${short(selected.profile)}</b>? This cannot be undone.${del ? "" : " The selected backup replaces both workspaces and preferences. Your local login stays the same."}`,
        ) +
        button("download", "Download current backup") +
        button(
          del ? "confirm-delete" : "confirm-replace",
          del ? "Confirm deletion" : "Confirm replacement",
          "secondary warn",
        ) +
        cancel();
    }
    gateway.innerHTML = `<main class="access-layout">
        <section class="access-visual"><div class="brand"><img src="mark.svg" alt="">Finora</div>
          <div><span class="access-kicker">Personal Finance Studio</span><h1>Money, <em>in focus.</em></h1>
          <p>Turn everyday records into a clearer picture of your finances.</p></div>
          <img class="access-art" src="wallet.png" alt="">
        </section>
        <section class="access-card">${content}<div id="access-error" role="alert">${esc(storageError)}</div>${note}</section></main>`;
    if (focus) {
      gateway.querySelector("h2")?.focus({ preventScroll: true });
      if (window.scrollY) scrollTo(0, 0);
    }
  }
  function warn(message) {
    const error = gateway.querySelector("#access-error");
    if (error) {
      error.textContent = message;
      error.scrollIntoView?.({ block: "nearest" });
    }
  }
  async function manager(key) {
    const token = ++cycle;
    incoming = null;
    selected = null;
    storageError = "";
    gateway.hidden = false;
    root.hidden = true;
    show(key || (splashed ? "login" : "splash"));
    splashed = true;
    try {
      const stored = await S.list();
      if (token === cycle) rows = stored;
    } catch (e) {
      if (token !== cycle) return;
      rows = [];
      storageError = S.explain(e) + " Guest mode is still available.";
      warn(storageError);
    }
  }
  function leave() {
    cycle++;
    gateway.hidden = true;
    gateway.replaceChildren();
    root.hidden = false;
    incoming = selected = null;
    rows = [];
    back = false;
  }
  function enter(record, resume = false) {
    const same = back && record?.profile.id === S.current?.profile.id;
    if (same && resume) resume = "workspace";
    S.select(record);
    leave();
    if (same || !globalThis.FinoraFX) return done(resume);
    FinoraFX.enter(record?.profile.name || "Guest").then(() => done(resume));
  }
  // A restore stays in memory until the user confirms a valid local password.
  // Write the verifier first. A blocked storage write must never create a
  // passwordless profile, and a failed IndexedDB commit must undo that verifier.
  async function create(name, state, password, starter = false, restore = null) {
    const profile = restore ? { ...restore.profile, name } : File.profile(name);
    File.validate(profile, state);
    rows = await S.list();
    free(name, profile.id);
    const verifier = await setPassword(profile.id, password);
    let saved;
    try {
      saved = await S.put(profile, state, restore?.revision ?? null);
    } catch (e) {
      const map = accounts();
      if (map[profile.id]?.hash === verifier) {
        delete map[profile.id];
        keep(map);
      }
      throw e;
    }
    enter(saved, !!restore);
    if (starter) S.downloadProfile(saved);
  }
  function claim(profile, revision = null) {
    selected = { profile, revision };
    show("claim");
  }
  function signOut() {
    S.select(null);
    back = false;
    rows = [];
    selected = incoming = null;
    clearWorkspace();
    root.replaceChildren();
    show("login");
  }
  function run(fn) {
    if (busy) return;
    busy = true;
    gateway.setAttribute("aria-busy", "true");
    const unlock = () => {
      busy = false;
      gateway.removeAttribute("aria-busy");
    };
    try {
      const task = fn();
      if (task?.then)
        return task.catch((e) => warn(S.explain(e))).finally(unlock);
    } catch (e) {
      warn(S.explain(e));
    }
    unlock();
  }
  gateway.addEventListener("submit", (e) => {
    e.preventDefault();
    run(async () => {
      const fields = new FormData(e.target),
        name = File.nickname(fields.get("nickname").trim()),
        password = fields.get("password") || "",
        form = e.target.id;
      if (form === "login") {
        rows = await S.list();
        for (const { profile } of sameName(name)) {
          const a = accounts()[profile.id];
          if (a && (await hash(password, a.salt)) === a.hash)
            return enter(await S.open(profile.id), true);
        }
        F.check(false, "Wrong username or password.");
      }
      if (form === "new-profile") {
        rows = await S.list();
        free(name);
        // A profile made before passwords existed is claimed, so its data is kept.
        const earlier = sameName(name).find((r) => !owned(r.profile.id));
        if (earlier) {
          await setPassword(earlier.profile.id, password);
          return enter(await S.open(earlier.profile.id), true);
        }
        return create(name, File.blank(), password, fields.has("starter"));
      }
      if (form === "legacy") {
        const s = File.blank();
        s.mode = incoming.mode;
        s[s.mode] = incoming.data;
        return create(name, s, password);
      }
      if (form === "claim")
        return create(name, incoming.state, password, false, selected);
      rows = await S.list();
      free(name, selected.profile.id);
      const old = await S.open(selected.profile.id);
      const renamed = await S.put(
        { ...old.profile, name },
        old.state,
        selected.revision,
      );
      return enter(renamed, true);
    });
  });
  gateway.addEventListener("change", (e) => {
    if (e.target.id !== "profile-file" || !e.target.files.length) return;
    const file = e.target.files[0];
    e.target.value = "";
    run(async () => {
      incoming = await File.read(file);
      if (incoming.legacy) return show("legacy");
      rows = await S.list();
      selected = rows.find((r) => r.profile.id === incoming.profile.id);
      show("review");
    });
  });
  gateway.addEventListener("click", (e) => {
    const b = e.target.closest("[data-profile]");
    if (!b) return;
    const action = b.dataset.profile;
    run(() => {
      switch (action) {
        case "demo":
          globalThis.tryDemo = true;
          return enter(null);
        case "guest":
          return enter(null);
        case "back":
          return leave();
        case "cancel":
          incoming = null;
          if (back) return leave();
          return show("login");
        case "logout":
          return S.flush().then((ok) => {
            F.check(ok, "Save your changes before logging out.");
            signOut();
          });
        case "download":
          return S.open(selected.profile.id).then(S.downloadProfile);
        case "confirm-delete":
          return S.remove(selected).then(() => {
            const id = selected.profile.id;
            signOut();
            const map = accounts();
            delete map[id];
            keep(map);
          });
        case "copy": {
          const p = File.profile(
            incoming.profile.name.slice(0, 40).trimEnd() + " (copy)",
          );
          return claim(p);
        }
        case "import":
          return claim(incoming.profile);
        case "confirm-replace": {
          const id = selected.profile.id;
          if (!owned(id)) return claim(incoming.profile, selected.revision);
          F.check(id === S.current?.profile.id, "Log in to that profile before replacing its data.");
          // Restoring older data must not rename a local login or collide with another user.
          return S.put(S.current.profile, incoming.state, selected.revision)
            .then(record => enter(record, true));
        }
        default:
          return show(action);
      }
    });
  });
  async function openAccount(key) {
    if (!(await S.flush())) return;
    if (dlg.open) dlg.close();
    back = true;
    if (key === "rename" || key === "delete") {
      selected = S.current;
      root.hidden = true;
      gateway.hidden = false;
      show(key);
      return;
    }
    manager(key || "list");
  }
  globalThis.FinoraAccess = {
    available: true,
    begin(fn) {
      done = fn;
      manager();
    },
    get isAccount() {
      return !!S.current;
    },
    get account() {
      return S.current?.profile;
    },
    get status() {
      return S.status;
    },
    refresh: S.refresh,
    read: S.read,
    write: S.write,
    complete: S.complete,
    retry: S.retry,
    view: S.view,
    updateView: S.updateView,
    download: S.downloadProfile,
    openAccount,
  };
})();
