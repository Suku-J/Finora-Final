// One structured document per profile. No global active profile or shared settings.
(() => {
  "use strict";
  const File = FinoraFile;
  const storeName = "profiles";
  let connection;
  function connect() {
    if (!connection)
      connection = new Promise((resolve, reject) => {
        const request = indexedDB.open("Finora.V9.GitHub", 1);
        request.onupgradeneeded = () =>
          request.result.createObjectStore(storeName, {
            keyPath: "profile.id",
          });
        request.onerror = () => reject(request.error);
        let blocked = false;
        request.onblocked = () => {
          blocked = true;
          reject(Error("Close other Finora tabs and try again."));
        };
        request.onsuccess = () => {
          const db = request.result;
          if (blocked) return db.close();
          db.onversionchange = () => {
            db.close();
            connection = null;
          };
          db.onclose = () => {
            connection = null;
          };
          resolve(db);
        };
      }).catch((e) => {
        connection = null;
        throw e;
      });
    return connection;
  }
  // Keep the read, revision check and write inside one serialized transaction.
  // A successful request alone does not guarantee a durable commit.
  async function transaction(write, run) {
    const db = await connect();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, write ? "readwrite" : "readonly");
      let result, problem;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () =>
        reject(problem || tx.error || Error("The browser cancelled the save."));
      function abort(e) {
        problem = e;
        tx.abort();
      }
      try {
        run(
          tx.objectStore(storeName),
          (x) => {
            result = x;
          },
          abort,
        );
      } catch (e) {
        abort(e);
      }
    });
  }
  function list() {
    return transaction(false, (store, finish) => {
      const items = [],
        q = store.openCursor();
      q.onsuccess = () => {
        const cursor = q.result;
        if (!cursor)
          return finish(
            items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
          );
        const { profile, updatedAt, revision } = cursor.value;
        items.push({ profile, updatedAt, revision });
        cursor.continue();
      };
    });
  }
  function open(id) {
    return transaction(false, (store, finish, abort) => {
      const q = store.get(id);
      q.onsuccess = () => {
        try {
          const rec = q.result;
          F.check(
            rec,
            "Profile removed in another tab. Refresh and try again.",
          );
          F.check(
            rec.version === File.version && typeof rec.revision === "string",
            "This local profile needs a different Finora version.",
          );
          File.validate(rec.profile, rec.state);
          finish(rec);
        } catch (e) {
          abort(e);
        }
      };
    });
  }
  function put(profile, state, expected = null) {
    // The state is never mutated by a transaction in flight.
    const next = {
      version: File.version,
      profile,
      state,
      revision: File.newId(),
      updatedAt: new Date().toISOString(),
    };
    File.serialize(profile, state); // A saved profile must also be exportable.
    return change(profile.id, expected, next);
  }
  function change(id, expected, next) {
    return transaction(true, (store, finish, abort) => {
      const q = store.get(id);
      q.onsuccess = () => {
        const previous = q.result;
        if (
          expected === null
            ? !!previous
            : !previous || previous.revision !== expected
        )
          return abort(
            Error(
              "Profile changed in another tab. Download a backup of any unsaved changes, then reload.",
            ),
          );
        try {
          if (!next) store.delete(id);
          else if (expected === null) store.add(next);
          else store.put(next);
          finish(next);
        } catch (e) {
          abort(e);
        }
      };
    });
  }
  function explain(e) {
    if (e?.name === "QuotaExceededError")
      return "Browser storage is full. Download a backup before clearing anything, then free space and retry.";
    if (e instanceof DOMException || e?.name === "ReferenceError")
      return "Browser storage is unavailable. Check site storage permissions and try again.";
    return e?.message || "Unable to save to this browser.";
  }
  let current = null,
    dirty = false,
    pending = null,
    problem = "",
    delay;
  function status() {
    if (problem) return "Not saved";
    if (dirty || pending) return "Saving…";
    return "Saved locally";
  }
  function refresh() {
    if (!current) return;
    for (const el of document.querySelectorAll("[data-account-status]")) {
      el.textContent = status();
      el.dataset.state = problem
        ? "error"
        : dirty || pending
          ? "pending"
          : "ok";
    }
    for (const el of document.querySelectorAll("[data-account-error]")) {
      el.textContent = problem
        ? "Changes are only in this tab. " +
          problem +
          " You can download a snapshot from Settings."
        : "";
      el.hidden = !problem;
    }
    for (const el of document.querySelectorAll("[data-account-retry]"))
      el.hidden = !problem;
  }
  async function flush() {
    clearTimeout(delay);
    if (pending) return pending;
    if (!current || !dirty) return !problem;
    if (problem) return false;
    pending = Promise.resolve().then(async () => {
      try {
        while (dirty) {
          dirty = false;
          const saved = await put(
            current.profile,
            structuredClone(current.state),
            current.revision,
          );
          current.revision = saved.revision;
          current.updatedAt = saved.updatedAt;
        }
        return true;
      } catch (e) {
        problem = explain(e);
        dirty = true;
        return false;
      } finally {
        pending = null;
        refresh();
      }
    });
    refresh();
    return pending;
  }
  function save(debounce = false) {
    dirty = true;
    clearTimeout(delay);
    if (debounce) {
      delay = setTimeout(flush, 240);
      refresh();
    } else flush();
  }
  function retry() {
    problem = "";
    return flush();
  }
  function select(rec) {
    F.check(!pending && !dirty, "Finish saving before switching.");
    current = rec;
    problem = "";
  }
  function read(key) {
    const s = current.state,
      t = s.tutorial;
    switch (key) {
      case "personal":
      case "demo":
        return s[key] ? DB.backup(key, s[key]) : null;
      case "intro-v5":
        return t.offered ? "seen" : null;
      case "quick-start-v1":
        return t.quickSeen ? "seen" : null;
      case "lesson-pause":
        return t.paused ? JSON.stringify(t.paused) : "";
      case "mode":
      case "theme":
        return s[key];
    }
  }
  function write(key, value) {
    const s = current.state,
      t = s.tutorial;
    if (key === "personal" || key === "demo") {
      const candidate = DB.decode(key, value);
      File.checkSpace({ ...s, [key]: candidate });
      s[key] = candidate;
    } else {
      if (read(key) === value) return;
      switch (key) {
        case "mode":
        case "theme":
          s[key] = value;
          break;
        case "intro-v5":
          t.offered = value === "seen";
          break;
        case "quick-start-v1":
          t.quickSeen = value === "seen";
          break;
        case "lesson-pause":
          t.paused = value ? JSON.parse(value) : null;
          break;
        default:
          throw Error("Unknown profile preference.");
      }
    }
    save();
  }
  function complete(track) {
    if (!current) return;
    current.state.tutorial.completed[track] = true;
    save();
  }
  function view(mode) {
    return current?.state[mode + "View"];
  }
  function updateView(mode, patch, debounce = false) {
    const v = view(mode);
    if (!v) return;
    Object.assign(v, patch);
    save(debounce);
  }
  function downloadProfile(record = current) {
    const { profile, state } = record;
    download(File.filename(profile.name), File.serialize(profile, state));
  }
  addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) flush();
  });
  addEventListener("beforeunload", (e) => {
    if (!dirty && !pending) return;
    flush();
    e.preventDefault();
    e.returnValue = true;
  });
  globalThis.FinoraProfiles = {
    list,
    open,
    put,
    remove: (rec) => change(rec.profile.id, rec.revision, null),
    explain,
    select,
    flush,
    read,
    write,
    retry,
    refresh,
    view,
    updateView,
    complete,
    downloadProfile,
    get status() {
      return status();
    },
    get current() {
      return current;
    },
  };
})();
