// Pager behaviour for every page: status bar, keys, search, command line, help
// dialog, sidebar sections, and (on index.html) the resume rendered from
// resume/resume.json. Plain JS, no build step. Loaded with a classic <script>.
(function () {
  "use strict";

  const ROOT = new URL("./", document.currentScript.src);
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const behavior = () => (reduced ? "auto" : "smooth");
  const page = document.body.dataset.page || "";
  const isHome = page === "resume(1)";
  const PDF_PATH =
    (typeof content !== "undefined" && content.resumePath) ||
    "resume/Danny_Yu_Resume.pdf";

  // ---------- storage (every access guarded) ----------
  function store(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch (_) {}
    return null;
  }

  // ---------- small DOM helper ----------
  function el(tag, cls, ...kids) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    kids.forEach((k) => {
      if (k == null) return;
      n.append(k);
    });
    return n;
  }
  function link(href, text, ext) {
    const a = el("a");
    a.href = href;
    if (ext) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.append(text + " ↗", el("span", "sr-only", " (opens in new tab)"));
    } else a.textContent = text;
    return a;
  }

  // ---------- live region ----------
  const srLog = document.getElementById("sr-log");
  let live = srLog;
  if (!live) {
    live = el("div", "sr-only");
    live.setAttribute("role", "status");
    live.setAttribute("aria-live", "polite");
    document.body.append(live);
  }
  function announce(msg) {
    live.textContent = "";
    requestAnimationFrame(() => {
      live.textContent = msg;
    });
  }

  // ---------- resume.json ----------
  let resumeP = null;
  function getResume() {
    if (!resumeP)
      resumeP = fetch(new URL("resume/resume.json", ROOT)).then((r) => {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      });
    return resumeP;
  }

  // Typst markup subset: *bold*, `code`, backslash escapes (the escaped char is
  // literal). Numbers go bold. "\n" becomes a line break.
  function markup(str) {
    const frag = document.createDocumentFragment();
    let buf = "";
    const flush = () => {
      buf.split(/(\d[\d,.]*\+?)/).forEach((part, i) => {
        if (i % 2 === 0) return part && frag.append(part);
        const m = part.match(/^(.*?)([.,]*)$/);
        frag.append(el("strong", "", m[1]));
        if (m[2]) frag.append(m[2]);
      });
      buf = "";
    };
    const re = /\\(.)|\*([^*]+)\*|`([^`]+)`|\n/g;
    let last = 0;
    let m;
    while ((m = re.exec(str))) {
      buf += str.slice(last, m.index);
      last = re.lastIndex;
      if (m[1] != null) buf += m[1];
      else if (m[0] === "\n") {
        flush();
        frag.append(document.createElement("br"));
      } else {
        flush();
        // *509*, a bare number in stars, is a 32px stat (styles.css .big)
        const big = m[2] != null && /^\d[\d,.]*\+?$/.test(m[2]);
        const prog = m[2] != null && !big;
        frag.append(el(m[2] != null ? "strong" : "code", big ? "big" : prog ? "prog" : "", m[2] != null ? m[2] : m[3]));
      }
    }
    buf += str.slice(last);
    flush();
    return frag;
  }

  function dateEl(s) {
    const p = el("p", "date");
    const str = String(s);
    let a = str;
    let b = "";
    const i = str.indexOf(" – ");
    if (i >= 0) {
      a = str.slice(0, i) + " –";
      b = str.slice(i + 3);
    } else if (str.lastIndexOf(" ") > 0) {
      a = str.slice(0, str.lastIndexOf(" "));
      b = str.slice(str.lastIndexOf(" ") + 1);
    }
    p.append(el("span", "", a));
    if (b) p.append(" ", el("span", "", b));
    return p;
  }

  function bulletList(bullets) {
    const ul = el("ul");
    ul.setAttribute("role", "list");
    bullets.forEach((b) => {
      const o = typeof b === "string" ? { text: b } : b;
      const li = el("li", "", markup(o.text));
      if (o.note) li.append(el("p", "sidenote", markup(o.note)));
      ul.append(li);
    });
    return ul;
  }

  function resumeEntry(e) {
    const head = el("div", "head", el("h3", "", e.role));
    const line = el("p", "where", el("span", "org", e.org));
    if (e.place) line.append(" ", el("span", "muted", "· " + e.place));
    head.append(line);
    const art = el("article", "entry", dateEl(e.dates), head);
    if (e.bullets && e.bullets.length) art.append(bulletList(e.bullets));
    return art;
  }

  // "47 camps · 471 campers · 497 projects published" -> ul.stats; a leading number is
  // strong.n, later numbers plain strong, "28-file" gets a .hy hyphen.
  function statList(str) {
    const ul = el("ul", "stats");
    ul.setAttribute("role", "list");
    str.split(" · ").forEach((part) => {
      const li = el("li");
      const hy = part.match(/^(\d+)-(.*)$/);
      if (hy) {
        li.append(el("strong", "n", hy[1]), el("span", "hy", "-"), hy[2]);
      } else {
        part.split(/(\d[\d,.]*\+?)/).forEach((t, i) => {
          if (i % 2 === 0) return t && li.append(t);
          const m = t.match(/^(.*?)([.,]*)$/);
          li.append(el("strong", i === 1 && !li.firstChild ? "n" : "", m[1]));
          if (m[2]) li.append(m[2]);
        });
      }
      ul.append(li);
    });
    return ul;
  }

  function projectEntry(p) {
    const status = el("p", "date", el("strong", p.status === "live" ? "ok" : "", p.status));
    const head = el("div", "head");
    const title = p.name.toLowerCase() + "(7)";
    const h3 = el("h3");
    if (p.page) h3.append(link(new URL(p.page, ROOT).href, title));
    else h3.textContent = title;
    const desc = el("p", "", p.description);
    if (p.link) desc.append(" ", link(p.link, p.link.replace(/^https?:\/\//, ""), true));
    head.append(h3, desc);
    if (p.page && p.title) head.append(el("p", "more", link(new URL(p.page, ROOT).href, "How " + p.title + " was built")));
    const art = el("article", "entry", status, head);
    if (p.facts) {
      const ul = statList(p.facts);
      const facts = el("div", "sidenote facts");
      if (p.asOf) {
        const id = "asof-" + p.name;
        const label = el("p", "asof", "Counts as of ", timeEl(p.asOf));
        label.id = id;
        ul.setAttribute("aria-labelledby", id);
        facts.append(label);
      }
      facts.append(ul);
      if (p.impact) {
        const rolling = el("p", "rolling");
        rolling.dataset.impact = p.impact;
        rolling.hidden = true;
        facts.append(rolling);
      }
      art.append(facts);
    }
    return art;
  }

  const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  function timeEl(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    const t = el("time", "", m ? `${MONTHS[m[2] - 1]} ${+m[3]}, ${m[1]}` : iso);
    t.dateTime = iso;
    return t;
  }

  // ---------- recent changes (home) ----------
  // The newest dev-log entries, read from the project pages' own markup
  // (article.log[id] > h3 time + dl) so the text lives in one place.
  function getRecent() {
    const projs = typeof content !== "undefined" && content.projects ? content.projects : [];
    const load = Promise.all(
      projs
        .filter((p) => p.page)
        .map((p) =>
          fetch(new URL(p.page, ROOT))
            .then((r) => (r.ok ? r.text() : ""))
            .then((html) => {
              const doc = new DOMParser().parseFromString(html, "text/html");
              return [...doc.querySelectorAll("article.log[id]")]
                .map((a) => {
                  const h3 = a.querySelector("h3");
                  const times = h3 ? h3.querySelectorAll("time[datetime]") : [];
                  if (!times.length) return null;
                  const text = h3.textContent.trim();
                  const cut = text.indexOf(": ");
                  const dt = a.querySelector("dl > dt");
                  const dd = dt && dt.nextElementSibling;
                  return {
                    app: p.name,
                    href: new URL(p.page + "#" + a.id, ROOT).href,
                    date: times[times.length - 1].getAttribute("datetime"),
                    when: cut > 0 ? text.slice(0, cut) : text,
                    title: cut > 0 ? text.slice(cut + 2) : p.name,
                    problem: dd && /^problem$/i.test(dt.textContent.trim()) ? dd.textContent.trim() : "",
                  };
                })
                .filter(Boolean);
            })
            .catch(() => [])
        )
    ).then((lists) =>
      lists
        .flat()
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
        .slice(0, 3)
    );
    // The resume must not wait on this: after 2.5 s it renders without the block.
    return Promise.race([load, new Promise((res) => setTimeout(() => res([]), 2500))]);
  }

  function recentEntry(e) {
    const t = el("time", "", e.when);
    t.dateTime = e.date;
    const what = el("p", "", el("strong", "", e.app));
    if (e.problem) what.append(" · Problem: " + e.problem);
    return el("article", "entry", el("p", "date", t), el("div", "head", el("h3", "", link(e.href, e.title)), what));
  }

  // ---------- "page updated" ----------
  // The newest <time> in the page's own content, so the date moves when a
  // dated entry or count is added and is never typed by hand.
  function stampUpdated() {
    let newest = "";
    document.querySelectorAll("main time[datetime]").forEach((t) => {
      const d = t.getAttribute("datetime");
      if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d > newest) newest = d;
    });
    if (!newest) return;
    if (isHome) {
      const loc = document.querySelector("#name .muted");
      if (loc) loc.append(" · updated ", timeEl(newest));
      return;
    }
    const up = document.getElementById("updated");
    if (!up) return;
    up.replaceChildren(el("br"), "page updated ", timeEl(newest));
    up.hidden = false;
  }

  // ---------- impact.json figures ----------
  // Any [data-impact="<key>"] list item is filled from impact.json, which
  // .github/workflows/impact.yml regenerates weekly. Counts are rounded at the
  // source, hence the "~". Same 4-week gate as the shell's impact command.
  const IMPACT_LABELS = {
    gallery_pages_viewed: "gallery page views",
    lessons_served: "lesson-site page views",
  };
  function fillImpact() {
    const slots = [...document.querySelectorAll("[data-impact]")];
    if (!slots.length) return;
    fetch(new URL("impact.json", ROOT))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status))))
      .then((d) => {
        if ((d.event_weeks_logged || 0) < 4) return;
        slots.forEach((li) => {
          const key = li.dataset.impact;
          if (!IMPACT_LABELS[key] || typeof d[key] !== "number") return;
          li.replaceChildren(
            el("strong", li.closest(".tally") ? "n" : "", "~" + d[key].toLocaleString("en-CA")),
            " " + IMPACT_LABELS[key] + (d.updated ? ", " : " since "),
            timeEl(d.since),
            ...(d.updated ? [" to ", timeEl(d.updated)] : [])
          );
          li.hidden = false;
        });
      })
      .catch(() => {});
  }

  function section(id, title, ...kids) {
    const s = el("section", "", el("h2", "", title), ...kids);
    s.id = id;
    return s;
  }

  function buildSections(r, recent) {
    const out = [];
    out.push(section("synopsis", "Synopsis", el("p", "", markup(r.summary))));
    out.push(section("experience", "Experience", ...r.experience.map(resumeEntry)));
    const projs = typeof content !== "undefined" && content.projects ? content.projects : [];
    if (projs.length) out.push(section("projects", "Projects", ...projs.map(projectEntry)));
    if (recent.length) out.push(section("recent", "Recent changes", ...recent.map(recentEntry)));
    const dl = el("dl");
    r.skills.forEach((s) => {
      dl.append(el("dt", "", s.label), el("dd", "", s.items));
    });
    out.push(section("skills", "Skills", dl));
    const comm = typeof content !== "undefined" && content.community ? content.community : [];
    if (comm.length)
      out.push(
        section(
          "community",
          "Community",
          ...comm.map((c) => {
            const d = c.description || "";
            return el(
              "article",
              "entry",
              dateEl(c.dates),
              el("div", "head", el("h3", "", c.role), el("p", "", d.charAt(0).toUpperCase() + d.slice(1)))
            );
          })
        )
      );
    out.push(section("education", "Education", ...r.education.map(resumeEntry)));
    return out;
  }

  function renderResume() {
    const box = document.getElementById("resume");
    const main = document.querySelector("main");
    return Promise.all([getResume(), getRecent()])
      .then(([r, recent]) => {
        const anchor = document.getElementById("see-also");
        buildSections(r, recent).forEach((sec) => main.insertBefore(sec, anchor));
        box.remove();
        const role = document.querySelector(".role");
        if (role && r.role) role.textContent = r.role;
        const list = document.querySelector(".side-contact");
        if (list) {
          const items = r.contacts
            .filter((c) => !/^https?:\/\/yannydu\.github\.io\/?$/.test(c.url))
            .map((c) => {
              const ext = /^https?:/.test(c.url);
              return el("li", "", link(c.url, c.label, ext));
            });
          list.prepend(...items);
        }
      })
      .catch(() => {
        if (!box.isConnected) main.insertBefore(box, document.getElementById("see-also"));
        const a = link(new URL(PDF_PATH, ROOT).href, "Download the PDF (resume.pdf)");
        a.setAttribute("download", "");
        box.replaceChildren(el("p", "", "The resume didn't load. ", a));
      });
  }

  // ---------- header / status-bar heights ----------
  const header = document.querySelector("body > header");
  function syncHeights() {
    [[header, "--header-h"], [statusbar, "--status-h"]].forEach(([n, v]) => {
      if (!n) return;
      const pos = getComputedStyle(n).position;
      const h = pos === "sticky" || pos === "fixed" ? n.offsetHeight : 0;
      root.style.setProperty(v, h + "px");
    });
  }
  const headerH = () => parseFloat(getComputedStyle(root).getPropertyValue("--header-h")) || 0;
  const lineH = () => 1.5 * parseFloat(getComputedStyle(root).fontSize);

  // ---------- keys, actions ----------
  let keysOn = store("keys") !== "off";
  const THEMES = ["auto", "latte", "mocha"];
  let themeNow = store("theme") || "auto";
  const curTheme = () => themeNow;

  function setThemeLabel() {
    if (themeName) themeName.textContent = curTheme();
  }
  document.addEventListener("themechange", (e) => { themeNow = e.detail; setThemeLabel(); });
  function setTheme(id) {
    if (typeof applyTheme !== "function") return false;
    const ok = applyTheme(id);
    if (ok) {
      announce("theme: " + id);
    }
    return ok;
  }
  function cycleTheme() {
    const i = THEMES.indexOf(curTheme());
    setTheme(i < 0 ? "auto" : THEMES[(i + 1) % THEMES.length]);
  }

  const scrollBy = (n) => window.scrollBy({ top: n * lineH(), behavior: behavior() });
  const toTop = () => window.scrollTo({ top: 0, behavior: behavior() });
  const toEnd = () =>
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: behavior() });
  const goHome = () => {
    location.href = new URL("./", ROOT).href;
  };

  function headings() {
    return [...document.querySelectorAll("main h2")].filter((h) => h.offsetParent !== null);
  }
  function stepHeading(dir) {
    const hs = headings();
    const top = headerH();
    let t = null;
    const at = hs.indexOf(document.activeElement);
    if (at >= 0) t = hs[at + dir];
    else if (dir > 0) t = hs.find((h) => h.getBoundingClientRect().top > top + 4);
    else t = [...hs].reverse().find((h) => h.getBoundingClientRect().top < top - 4);
    if (!t) return announce(dir > 0 ? "last section" : "first section");
    t.focus({ preventScroll: true });
    t.scrollIntoView({ behavior: behavior(), block: "start" });
  }

  // ---------- search ----------
  const search = { ranges: [], i: -1, active: false };
  const hasHL = typeof CSS !== "undefined" && CSS.highlights && typeof Highlight !== "undefined";
  function clearSearch() {
    const was = search.active;
    search.active = false;
    search.ranges = [];
    search.i = -1;
    if (hasHL) {
      CSS.highlights.delete("search");
      CSS.highlights.delete("search-current");
    } else if (was) getSelection().removeAllRanges();
  }
  function collect(q) {
    const main = document.querySelector("main");
    const out = [];
    if (!main || !q) return out;
    const needle = q.toLowerCase();
    const w = document.createTreeWalker(main, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const p = n.parentElement;
        if (!p || p.closest('[aria-hidden="true"],script,style,noscript,[hidden],.sr-only'))
          return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let n;
    while ((n = w.nextNode())) {
      const text = n.nodeValue.toLowerCase();
      let at = 0;
      while ((at = text.indexOf(needle, at)) >= 0) {
        const r = document.createRange();
        r.setStart(n, at);
        r.setEnd(n, at + needle.length);
        out.push(r);
        at += needle.length;
      }
    }
    return out;
  }
  function showMatch() {
    const r = search.ranges[search.i];
    if (hasHL) {
      CSS.highlights.set("search", new Highlight(...search.ranges));
      CSS.highlights.set("search-current", new Highlight(r));
    } else {
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
    }
    const box = r.getBoundingClientRect();
    window.scrollBy({ top: box.top + box.height / 2 - innerHeight / 2, behavior: behavior() });
    announce("match " + (search.i + 1) + " of " + search.ranges.length);
  }
  function runSearch(q) {
    clearSearch();
    search.ranges = collect(q);
    if (!search.ranges.length) return announce("not found");
    search.active = true;
    search.i = 0;
    showMatch();
  }
  function step(dir) {
    if (!search.active) return stepHeading(dir);
    search.i = (search.i + dir + search.ranges.length) % search.ranges.length;
    showMatch();
  }

  // ---------- commands ----------
  function runCommand(line) {
    const [cmd, ...args] = line.trim().split(/\s+/);
    const arg = args.join(" ").toLowerCase();
    switch (cmd.toLowerCase()) {
      case "":
        return;
      case "help":
        return openHelp();
      case "top":
        return toTop();
      case "end":
        return toEnd();
      case "q":
        return goHome();
      case "shell":
        location.href = new URL("shell.html", ROOT).href;
        return;
      case "theme": {
        if (!arg || arg === "list")
          return announce(
            "themes: auto, " + (typeof themes !== "undefined" ? Object.keys(themes).join(", ") : "")
          );
        if (arg === "auto" || (typeof themes !== "undefined" && themes[arg])) return void setTheme(arg);
        return announce("unknown theme " + arg);
      }
      case "open":
        return openTarget(arg);
      default:
        location.href = new URL("shell.html?run=" + encodeURIComponent(line.trim()), ROOT).href;
    }
  }
  function openTarget(arg) {
    if (arg === "resume") {
      location.href = new URL(PDF_PATH, ROOT).href;
      return;
    }
    if (arg === "github" || arg === "email") {
      getResume().then(
        (r) => {
          const c = r.contacts.find((x) =>
            arg === "github" ? /github\.com/.test(x.url) : /^mailto:/.test(x.url)
          );
          if (c) location.href = c.url;
          else announce("no " + arg + " contact");
        },
        () => announce("resume.json didn't load")
      );
      return;
    }
    const projs = typeof content !== "undefined" && content.projects ? content.projects : [];
    const p = projs.find((x) => x.name.toLowerCase() === arg);
    if (p && p.page) location.href = new URL(p.page, ROOT).href;
    else if (p && p.link) location.href = p.link;
    else announce("nothing to open for " + arg);
  }

  // ---------- key table: drives key handler, status-bar hints, help dialog ----------
  const KEYS = [
    { k: "/", label: "search", desc: "search this page", cls: "sb-search", hint: true, run: () => openLine("search") },
    { k: "n", label: "next", desc: "next match, or next section", hint: true, run: () => step(1) },
    { k: "N", label: "previous", desc: "previous match, or previous section", run: () => step(-1) },
    { k: "g", label: "top", desc: "go to top", cls: "sb-top", hint: true, run: toTop },
    { k: "G", label: "end", desc: "go to end", hint: true, run: toEnd },
    { k: "j", label: "down", desc: "scroll down 3 lines", run: () => scrollBy(3) },
    { k: "k", label: "up", desc: "scroll up 3 lines", run: () => scrollBy(-3) },
    { k: "?", label: "help", desc: "show this list", hint: true, run: () => openHelp(), noDo: true },
    { k: "q", label: "back", desc: "back to resume(1)", hint: true, run: goHome, skip: isHome },
    { k: ":", label: "command", desc: "command line", cls: "sb-cmd-btn", hint: true, run: () => openLine("command") },
    { k: "t", label: "theme", desc: "cycle theme: auto, latte, mocha", run: cycleTheme },
  ].filter((e) => !e.skip);
  const byKey = {};
  KEYS.forEach((e) => (byKey[e.k] = e));

  function kbd(t) {
    return el("kbd", "", t);
  }
  function hintBtn(e) {
    const b = el("button", "sb-key" + (e.cls ? " " + e.cls : ""), kbd(e.k), " " + e.label);
    b.type = "button";
    b.addEventListener("click", () => e.run());
    return b;
  }

  // ---------- status bar ----------
  const statusbar = el("footer", "statusbar");
  const pos = el("span", "sb-pos", "");
  const keysGroup = el("div", "sb-keys");
  keysGroup.setAttribute("role", "group");
  keysGroup.setAttribute("aria-label", "Pager keys");
  const sidebar = document.getElementById("sidebar");
  let secBtn = null;
  if (sidebar) {
    secBtn = el("button", "sb-key sb-sections", "menu");
    secBtn.type = "button";
    secBtn.setAttribute("aria-expanded", "false");
    secBtn.setAttribute("aria-controls", "sidebar");
    keysGroup.append(secBtn);
  }
  KEYS.filter((e) => e.hint).forEach((e, i) => {
    keysGroup.append(hintBtn(e));
    if (i === 0) {
      const sep = el("span", "sb-sep", "·");
      sep.setAttribute("aria-hidden", "true");
      keysGroup.append(sep);
    }
  });
  const toggle = el("button", "sb-toggle", "keys");
  toggle.type = "button";
  const toggleState = el("span", "", "");
  toggleState.setAttribute("aria-hidden", "true");
  toggle.append(toggleState);
  function showKeysState() {
    toggle.setAttribute("aria-pressed", String(keysOn));
    toggleState.textContent = keysOn ? ": on" : ": off";
  }
  showKeysState();
  toggle.addEventListener("click", () => {
    keysOn = !keysOn;
    store("keys", keysOn ? "on" : "off");
    showKeysState();
    announce("keys " + (keysOn ? "on" : "off"));
  });
  const themeName = el("span", "sb-theme-name", curTheme());
  const themeBtn = el("button", "sb-key sb-theme", kbd("t"), " theme: ", themeName);
  themeBtn.type = "button";
  themeBtn.addEventListener("click", cycleTheme);
  const pdf = el("a", "sb-pdf", "resume.pdf ↓");
  pdf.href = new URL(PDF_PATH, ROOT).href;
  pdf.setAttribute("download", "");
  statusbar.append(
    el("p", "sb-page", page + " ", pos),
    keysGroup,
    el("div", "sb-right", toggle, themeBtn, pdf)
  );
  document.body.append(statusbar);

  // ---------- sidebar fold (phones) ----------
  if (sidebar && secBtn) {
    const mq = matchMedia("(max-width: 800px)");
    const sync = () => {
      if (mq.matches && root.classList.contains("js") && !secBtn.dataset.opened) sidebar.hidden = true;
      if (!mq.matches) sidebar.hidden = false;
      secBtn.setAttribute("aria-expanded", String(!sidebar.hidden));
    };
    sync();
    mq.addEventListener("change", () => {
      delete secBtn.dataset.opened;
      sync();
    });
    // On phones the open sidebar is a fixed sheet (styles.css), so opening
    // or closing it never moves the page.
    // tabindex -1: a tap on plain text inside the sheet focuses the sheet
    // itself, so the focusout check below doesn't read it as leaving.
    sidebar.tabIndex = -1;
    const closeMenu = (focusBtn) => {
      sidebar.hidden = true;
      delete secBtn.dataset.opened;
      secBtn.setAttribute("aria-expanded", "false");
      if (focusBtn) secBtn.focus({ preventScroll: true });
    };
    secBtn.addEventListener("click", () => {
      if (mq.matches && !sidebar.hidden) return closeMenu(true);
      sidebar.hidden = !sidebar.hidden;
      if (!sidebar.hidden) {
        secBtn.dataset.opened = "1";
        const first = sidebar.querySelector("a");
        if (mq.matches && first) first.focus({ preventScroll: true });
      } else delete secBtn.dataset.opened;
      secBtn.setAttribute("aria-expanded", String(!sidebar.hidden));
    });
    sidebar.addEventListener("click", (e) => {
      if (mq.matches && e.target.closest("a")) closeMenu(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && mq.matches && !sidebar.hidden && !document.querySelector("dialog[open]"))
        closeMenu(true);
    });
    // focus leaving both the sheet and the button closes it
    const onFocusOut = (e) => {
      if (!mq.matches || sidebar.hidden) return;
      const to = e.relatedTarget;
      if (to && (sidebar.contains(to) || to === secBtn)) return;
      if (!to && !document.hasFocus()) return;
      closeMenu(false);
    };
    sidebar.addEventListener("focusout", onFocusOut);
    secBtn.addEventListener("focusout", onFocusOut);
  }

  // ---------- command / search line ----------
  let lineForm = null;
  function closeLine(focusBack) {
    if (!lineForm) return;
    const mode = lineForm.dataset.mode;
    lineForm.remove();
    lineForm = null;
    keysGroup.hidden = false;
    if (focusBack) {
      const b = keysGroup.querySelector(mode === "search" ? ".sb-search" : ".sb-cmd-btn");
      if (b) b.focus();
    }
  }
  function openLine(mode) {
    closeLine(false);
    clearSearch();
    const input = el("input");
    input.id = "sb-cmd";
    input.type = "text";
    input.autocomplete = "off";
    input.placeholder = mode === "search" ? "search" : "type a command, e.g. neofetch";
    const colon = el("span", "", mode === "search" ? "/" : ":");
    colon.setAttribute("aria-hidden", "true");
    const label = el("label", "", colon, el("span", "sr-only", mode === "search" ? "search" : "command"));
    label.htmlFor = "sb-cmd";
    lineForm = el("form", "sb-cmdform", label, input);
    lineForm.dataset.mode = mode;
    lineForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = input.value;
      closeLine(true);
      if (mode === "search") runSearch(v);
      else runCommand(v);
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeLine(true);
        if (mode === "search") clearSearch();
      }
    });
    keysGroup.hidden = true;
    keysGroup.after(lineForm);
    input.focus();
  }

  // ---------- help dialog ----------
  const dialog = el("dialog", "help");
  dialog.id = "help";
  dialog.setAttribute("aria-labelledby", "help-title");
  const helpTitle = el("h2", "", "Keys");
  helpTitle.id = "help-title";
  const dl = el("dl", "help-keys");
  KEYS.forEach((e) => {
    const dd = el("dd", "", e.desc + " ");
    if (!e.noDo) {
      const b = el("button", "help-do", e.label);
      b.type = "button";
      b.addEventListener("click", () => {
        dialog.close();
        e.run();
      });
      dd.append(b);
    }
    dl.append(el("div", "", el("dt", "", kbd(e.k)), dd));
  });
  dl.append(el("div", "", el("dt", "", kbd("Esc")), el("dd", "", "close the command line or clear the search")));
  const closeBtn = el("button", "help-close", "close");
  closeBtn.type = "button";
  closeBtn.addEventListener("click", () => dialog.close());
  dialog.append(helpTitle, dl, closeBtn);
  document.body.append(dialog);
  function openHelp() {
    if (!dialog.open) dialog.showModal();
  }

  // ---------- global key handler ----------
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && search.active && !document.querySelector("dialog[open]") && !lineForm) {
      clearSearch();
      announce("search cleared");
      return;
    }
    if (!keysOn || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    if (document.querySelector("dialog[open]")) return;
    const t = e.target;
    if (t && t.closest && t.closest("input,textarea,select,[contenteditable]")) return;
    const entry = byKey[e.key];
    if (!entry) {
      if (e.key === "'") e.preventDefault();
      return;
    }
    if (e.key === "/" || e.key === "'") e.preventDefault();
    e.preventDefault();
    entry.run();
  });

  // ---------- position, heights ----------
  let raf = 0;
  let updateCurrent = null;
  function updatePos() {
    raf = 0;
    const lh = lineH();
    const total = Math.max(1, Math.ceil(root.scrollHeight / lh));
    const y = window.scrollY;
    const n = Math.min(total, Math.floor(y / lh) + 1);
    const range = root.scrollHeight - innerHeight;
    const pct = range > 0 ? Math.round((y / range) * 100) : 100;
    if (updateCurrent) updateCurrent();
    pos.textContent = "line " + n + "/" + total + " " + Math.min(100, pct) + "%";
  }
  const queue = () => {
    if (!raf) raf = requestAnimationFrame(updatePos);
  };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", () => {
    syncHeights();
    queue();
  });
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => {
      syncHeights();
      queue();
    });
    if (header) ro.observe(header);
    ro.observe(statusbar);
  }
  syncHeights();
  updatePos();

  // ---------- sections nav ----------
  function setupSections() {
    const hs = headings();
    hs.forEach((h) => h.setAttribute("tabindex", "-1"));
    if (!sidebar || !hs.length) return;
    const used = new Set([...document.querySelectorAll("[id]")].map((n) => n.id));
    const targets = hs.map((h) => {
      const t = h.closest("section[id]") || h;
      if (!t.id) {
        const base = h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "section";
        let id = base;
        for (let n = 2; used.has(id); n++) id = base + "-" + n;
        used.add(id);
        t.id = id;
      }
      return t;
    });
    const pagesNav = sidebar.querySelector('nav[aria-labelledby="pages-label"]');
    const nav = el("nav");
    nav.setAttribute("aria-label", "Sections");
    const ul = el("ul", "side-list");
    ul.setAttribute("role", "list");
    const links = targets.map((t, i) => {
      const a = el("a", "", hs[i].textContent);
      a.href = "#" + t.id;
      ul.append(el("li", "", a));
      return a;
    });
    nav.append(el("p", "side-label", pagesNav ? "THIS PAGE" : "SECTIONS"), ul);
    if (pagesNav) pagesNav.after(nav);
    else sidebar.prepend(nav);

    let current = -1;
    const mark = (idx) => {
      if (idx === current) return;
      if (current >= 0) links[current].removeAttribute("aria-current");
      current = idx;
      links[idx].setAttribute("aria-current", "location");
    };
    // A jump to a section (sidebar click or #hash) keeps that section marked
    // until the jump's scroll settles and the reader scrolls again: short
    // sections near the end can't reach the top, so position alone would
    // mark a neighbour.
    let pin = -1;
    let settled = false;
    let settleTimer = 0;
    const settleSoon = () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => (settled = true), 150);
    };
    const pinTo = (idx) => {
      pin = idx;
      settled = false;
      settleSoon();
      mark(idx);
    };
    links.forEach((a, i) => a.addEventListener("click", () => pinTo(i)));
    updateCurrent = () => {
      if (pin >= 0) {
        if (!settled) return settleSoon();
        pin = -1;
      }
      const limit = headerH() + lineH();
      // Over the last screenful of scroll, slide the marking line down to the
      // viewport bottom so short closing sections each get marked in turn
      // instead of the mark jumping straight to the last one.
      const span = innerHeight - limit;
      const line = limit + Math.max(0, window.scrollY - (root.scrollHeight - innerHeight - span));
      let idx = 0;
      targets.forEach((t, i) => {
        if (t.getBoundingClientRect().top <= line) idx = i;
      });
      if (innerHeight + window.scrollY >= root.scrollHeight - 2) idx = targets.length - 1;
      mark(idx);
    };
    updateCurrent();
    if (location.hash) {
      let id = location.hash.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch (_) {}
      const t = document.getElementById(id);
      if (t) {
        t.scrollIntoView();
        const i = targets.indexOf(t);
        if (i >= 0) pinTo(i);
      }
    }
    queue();
  }

  const ready = document.getElementById("resume") ? renderResume() : Promise.resolve();
  ready.then(setupSections, setupSections);
  ready.then(() => {
    stampUpdated();
    fillImpact();
  });
  // Home: remember the scroll position so back/reload returns to it.
  if (isHome) {
    const KEY = "home-scroll";
    addEventListener("pagehide", () => {
      try {
        sessionStorage.setItem(KEY, String(window.scrollY));
      } catch (_) {}
    });
    const restore = () => {
      const nav = performance.getEntriesByType("navigation")[0];
      if (location.hash || !nav || (nav.type !== "back_forward" && nav.type !== "reload")) return;
      let y = 0;
      try {
        y = Number(sessionStorage.getItem(KEY)) || 0;
      } catch (_) {}
      if (y > 0) window.scrollTo({ top: y, behavior: "auto" });
    };
    ready.then(restore, restore);
  }
})();
