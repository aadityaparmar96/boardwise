/* BOARDWISE standalone app. Plain HTML rendering and vanilla JavaScript. */
(function () {
  "use strict";
  const M = globalThis.BoardwiseModel,
    A = globalThis.BoardwiseAI,
    F = globalThis.BoardwiseFeatures;
  const $ = (selector) => document.querySelector(selector);
  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const ico = (name) => `<i data-lucide="${name}" aria-hidden="true"></i>`;
  const btn = (text, action, icon = "", variant = "outline", extra = "") =>
    `<button type="button" class="btn ${variant}" data-action="${action}" ${extra}>${icon ? ico(icon) : ""}${text}</button>`;
  const iconBtn = (name, action, label, extra = "") =>
    btn(
      "",
      action,
      name,
      "ghost icon",
      `aria-label="${esc(label)}" title="${esc(label)}" ${extra}`,
    );
  const link = (
    text,
    route,
    icon = "arrow-right",
    variant = "ghost text-link",
  ) => `<a class="btn ${variant}" href="#${route}">${text}${ico(icon)}</a>`;
  const bar = (n) =>
    `<progress max="100" value="${n}" aria-label="${n}% complete"></progress>`;
  const subjectIcons = ["atom", "flask-conical", "sigma", "languages", "leaf"];
  const subjectIcon = (color) =>
    `<span class="subject-icon tone-${color % 5}">${ico(subjectIcons[color % 5] || "book-open")}</span>`;
  const subject = (id) => data.subjects.find((s) => s.id === id);
  const priority = (p) =>
    `<span class="priority ${p.toLowerCase()}"><span></span>${esc(p)}</span>`;
  const empty = (title, content = "") =>
    `<div class="empty">${ico("book-open")}<h3>${esc(title)}</h3>${content}</div>`;
  const field = (label, input) =>
    `<label class="field"><span>${esc(label)}</span>${input}</label>`;
  const input = (name, value = "", type = "text", attrs = "") =>
    `<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}>`;
  const options = (values, current) =>
    values
      .map((v) => {
        const a = typeof v === "object" ? v : { value: v, label: v };
        return `<option value="${esc(a.value)}" ${String(a.value) === String(current) ? "selected" : ""}>${esc(a.label)}</option>`;
      })
      .join("");
  const select = (name, values, current, attrs = "") =>
    `<select name="${name}" ${attrs}>${options(values, current)}</select>`;
  const subjectSelect = (id) =>
    select(
      "subject",
      data.subjects.map((s) => ({ value: s.id, label: s.name })),
      id,
      "required",
    );
  const heading = (eyebrow, title, description, actions = "") =>
    `<div class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${esc(title)}</h1><p>${esc(description)}</p></div><div class="heading-actions">${actions}</div></div>`;
  const dateText = (d, full = false) =>
    M.dateAt(d).toLocaleDateString(
      "en-GB",
      full
        ? { day: "numeric", month: "long", year: "numeric" }
        : { day: "numeric", month: "short" },
    );
  const tile = (d) =>
    `<div class="date-tile"><strong>${M.dateAt(d).getDate()}</strong><span>${M.dateAt(d).toLocaleDateString("en-GB", { month: "short" })}</span></div>`;
  const count = (date, time = "10:30", compact = false) =>
    `<${compact ? "span" : "div"} class="${compact ? "countdown-small" : "countdown"}" data-count-date="${date}" data-count-time="${time}" data-compact="${compact}"></${compact ? "span" : "div"}>`;
  const routes = [
    [
      "overview",
      "Overview",
      "layout-dashboard",
      "Your exam countdowns, chapter progress and adaptive daily study plan.",
    ],
    [
      "exams",
      "My Exams",
      "calendar-days",
      "Your board examination dates, live countdowns and exam calendar.",
    ],
    [
      "planner",
      "Study Planner",
      "book-open",
      "Daily and weekly adaptive study schedules, chapters, revision and the BOARDWISE assistant.",
    ],
    [
      "dates",
      "Important Dates",
      "flag",
      "Your practical examinations, projects, admit cards and academic milestones.",
    ],
    [
      "analytics",
      "Analytics",
      "chart-no-axes-combined",
      "Your syllabus completion, study activity and subject preparation indicators.",
    ],
    [
      "settings",
      "Settings",
      "settings",
      "Your student profile, study hours, reminders, Gemini connection and backups.",
    ],
  ];
  routes.splice(
    5,
    0,
    [
      "consistency",
      "Study Consistency",
      "grid-3x3",
      "Your twelve-month study heatmap and consistency streaks.",
    ],
    [
      "revision",
      "Smart Revision",
      "repeat-2",
      "Spaced revision for completed chapters, outcomes and upcoming reviews.",
    ],
    [
      "weakness",
      "Chapter Intelligence",
      "scan-line",
      "Recorded performance and self-rated chapter confidence.",
    ],
    [
      "focus",
      "Focus Mode",
      "timer",
      "Your distraction-free focus timer and completed study history.",
    ],
    [
      "vault",
      "Formula Vault",
      "library",
      "Your searchable equations, definitions and revision notes.",
    ],
  );
  const eventTypes = [
    "Theory examination",
    "Practical examination",
    "Admit card release",
    "Pre-board",
    "Internal assessment",
    "Project submission",
    "Result announcement",
    "Custom event",
  ];
  let data,
    ready = false,
    route = "overview",
    selected = "",
    filter = "All chapters",
    view = { exams: "list", dates: "list" },
    month = new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    horizon = 1,
    showWarnings = false,
    busy = false,
    queued = false,
    timer,
    toastTimer,
    storageOk = true,
    startupWarning = "",
    draft = "";
  let accessToken = "";
  try {
    accessToken = sessionStorage.getItem("boardwise-endpoint-token") || "";
  } catch {}
  let raw;
  try {
    raw = localStorage.getItem(M.KEY);
    data = raw ? A.parse(raw) : A.normalize(M.demoData());
  } catch {
    data = A.normalize(M.emptyData());
    startupWarning =
      "Saved data could not be read. It has not been overwritten. Import a backup or explicitly reset the workspace.";
  }
  function notice(text) {
    $("#toast").innerHTML = ico("circle-check") + esc(text);
    $("#toast").classList.remove("hidden");
    icons();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("#toast").classList.add("hidden"), 6500);
  }
  function icons() {
    if (globalThis.lucide) globalThis.lucide.createIcons();
  }
  function persist(next) {
    try {
      const normalized = A.parse(JSON.stringify(next));
      if (raw && !localStorage.getItem("boardwise-v1-pre-html"))
        localStorage.setItem("boardwise-v1-pre-html", raw);
      localStorage.setItem(M.KEY, JSON.stringify(normalized));
      data = normalized;
      raw = JSON.stringify(data);
      ready = true;
      storageOk = true;
      return true;
    } catch {
      storageOk = false;
      notice(
        "Storage is unavailable or full. Your change was not saved. Export a backup before leaving.",
      );
      return false;
    }
  }
  function update(fn, adapt = true) {
    let next = structuredClone(data);
    fn(next);
    F.normalize(next);
    F.scheduleCompleted(next);
    if (adapt) {
      A.markMissed(next);
      next = A.merge(next, A.fallback(next, next.ai.horizon), next.ai.horizon);
    }
    if (persist(next)) {
      render();
      if (adapt) scheduleAI();
      return true;
    }
    return false;
  }
  function replace(next) {
    next = F.scheduleCompleted(A.normalize(next));
    if (next.demo && !next.formulas.length) F.seedFormulas(next);
    if (!next.sessions.length)
      next = A.merge(next, A.fallback(next, next.ai.horizon), next.ai.horizon);
    if (persist(next)) {
      horizon = data.ai.horizon;
      closeDialog();
      render();
      return true;
    }
    return false;
  }
  function scheduleAI() {
    clearTimeout(timer);
    if (
      !data.ai.enabled ||
      !data.ai.automatic ||
      !accessToken ||
      Date.now() < data.ai.cooldownUntil
    )
      return;
    timer = setTimeout(() => generate(data.ai.horizon, "", true), 1000);
  }
  async function generate(
    days = 1,
    command = "",
    automatic = false,
    question = false,
  ) {
    if (busy) {
      if (automatic) queued = true;
      else notice("The planner is already creating your schedule.");
      return;
    }
    horizon = days;
    if (!data.ai.enabled || !data.ai.endpoint || !accessToken) {
      const result = A.fallback(data, days, M.day(), command);
      update((d) => {
        const next = question ? d : A.merge(d, result, days);
        Object.assign(d, next);
        d.ai.horizon = days;
        if (command)
          d.conversation.push({
            role: "assistant",
            text: result.message,
            source: "Rule-based",
          });
      }, false);
      notice("Rule-based plan ready. Gemini is not connected.");
      return;
    }
    busy = true;
    queued = false;
    const before = A.fingerprint(data),
      original = structuredClone(data);
    renderAI();
    let success = false;
    try {
      const result = await A.request(original, days, command, accessToken);
      success = true;
      if (before !== A.fingerprint(data)) {
        queued = automatic && data.ai.automatic;
        notice("Your data changed. The outdated AI result was not applied.");
      } else
        update((d) => {
          if (!question) Object.assign(d, A.merge(d, result, days));
          d.ai.horizon = days;
          d.ai.lastSource = "Gemini AI";
          d.ai.lastMessage = result.message;
          d.ai.generatedAt = new Date().toISOString();
          if (command)
            d.conversation.push({
              role: "assistant",
              text: result.message,
              source: "Gemini AI",
            });
          d.conversation = d.conversation.slice(-100);
        }, false);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Gemini is unavailable.";
      const result = A.fallback(data, days, M.day(), command);
      update((d) => {
        if (!question) Object.assign(d, A.merge(d, result, days));
        d.ai.horizon = days;
        d.ai.lastMessage = message;
        d.ai.lastSource = "Rule-based";
        if (e.retryAfter) d.ai.cooldownUntil = Date.now() + e.retryAfter * 1000;
        if (command)
          d.conversation.push({
            role: "assistant",
            text: `${message}\n${result.message}`,
            source: "Rule-based",
          });
        d.conversation = d.conversation.slice(-100);
      }, false);
      notice(message);
    } finally {
      busy = false;
      renderAI();
      if (queued && success) {
        queued = false;
        scheduleAI();
      }
    }
  }
  function tick() {
    const now = Date.now();
    document.querySelectorAll("[data-count-date]").forEach((el) => {
      const diff =
        M.dateAt(el.dataset.countDate, el.dataset.countTime).getTime() - now;
      if (diff < 0) {
        el.textContent = "Exam has passed";
        return;
      }
      const values = [
        Math.floor(diff / 86400000),
        Math.floor(diff / 3600000) % 24,
        Math.floor(diff / 60000) % 60,
      ];
      el.innerHTML =
        el.dataset.compact === "true"
          ? `${values[0]}d ${values[1]}h ${values[2]}m`
          : values
              .map(
                (v, i) =>
                  `<div><strong>${String(v).padStart(2, "0")}</strong><span>${["DAYS", "HOURS", "MINUTES"][i]}</span></div>`,
              )
              .join("");
    });
  }
  const tools = globalThis.createBoardwiseFeatureUI({
    get: () => data,
    update,
    render,
    esc,
    ico,
    btn,
    iconBtn,
    field,
    input,
    select,
    openDialog,
    closeDialog,
    notice,
    heading,
    stat,
    empty,
    bar,
    link,
    confirm: confirmAction,
    generate,
    busy: () => busy,
  });
  function render() {
    route = location.hash.slice(1);
    if (!routes.some((r) => r[0] === route)) route = "overview";
    const meta = routes.find((r) => r[0] === route);
    document.title = `${meta[1]} · BOARDWISE`;
    $('meta[name="description"]').content = meta[3];
    $('meta[property="og:title"]').content = document.title;
    $('meta[property="og:description"]').content = meta[3];
    $("#navigation").innerHTML = routes
      .map(
        (r) =>
          `<a class="btn ghost nav-link ${r[0] === route ? "active" : ""}" href="#${r[0]}" ${r[0] === route ? 'aria-current="page"' : ""}>${ico(r[2])}${r[1]}${r[0] === route ? '<span class="nav-active-dot"></span>' : ""}</a>`,
      )
      .join("");
    const avatar = esc((data.profile.name || "S").slice(0, 1));
    $("#profile-mini").innerHTML =
      `<span class="avatar">${avatar}</span><div><strong>${esc(data.profile.name || "Student")}</strong><small>Class ${esc(data.profile.class)} · ${esc(data.profile.board)}</small></div>${link("", "settings", "settings", "ghost icon")}`;
    $("#breadcrumb").textContent = meta[1];
    $("#topbar-right").innerHTML =
      `${data.demo ? '<span class="demo-badge"><span></span>DEMO WORKSPACE</span>' : ""}<span class="header-date">${new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>${link("", "settings", "bell", "ghost icon")}<span class="avatar small">${avatar}</span>`;
    $("#storage-state").innerHTML = storageOk
      ? '<span class="status-dot"></span> Saved on this device'
      : '<span class="storage-warning">Not saved — export a backup</span>';
    $("#main").innerHTML = {
      overview,
      exams: () => manage("exams"),
      dates: () => manage("dates"),
      planner,
      analytics,
      settings,
      consistency: tools.consistency,
      revision: tools.revisions,
      weakness: tools.weaknesses,
      focus: tools.focus,
      vault: tools.vault,
    }[route]();
    icons();
    tick();
    tools.afterRender();
  }
  function stat(label, value, detail, icon, tone) {
    return `<div class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon tone-${tone}">${ico(icon)}</span></div><strong class="stat-value">${value}</strong><small>${esc(detail)}</small></div>`;
  }
  function todaySessions() {
    return data.sessions.filter((s) => s.date === M.day() && A.active(data, s));
  }
  function overview() {
    const exams = data.exams
        .filter((e) => M.dateAt(e.date, e.time) >= new Date())
        .sort((a, b) => M.dateAt(a.date, a.time) - M.dateAt(b.date, b.time)),
      next = exams[0],
      s = subject(next?.subject),
      completed = data.chapters.filter((c) => c.status === "Completed").length,
      alerts = M.warnings(data),
      plan = todaySessions(),
      total = plan.reduce((n, s) => n + s.minutes, 0),
      events = data.events
        .filter((e) => M.daysUntil(e.date) >= 0)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 3);
    const greeting =
      new Date().getHours() < 12
        ? "morning"
        : new Date().getHours() < 17
          ? "afternoon"
          : "evening";
    return (
      tools.dashboard() +
      heading(
        "YOUR NEXT CHAPTER STARTS HERE",
        `Good ${greeting}, ${data.profile.name || "Student"}.`,
        "Let's get exam-ready. One focused day at a time.",
        link("Open study planner", "planner", "arrow-up-right", "outline"),
      ) +
      `<div class="stats-grid">${stat("Upcoming exams", String(exams.length).padStart(2, "0"), `${data.profile.board} · Class ${data.profile.class}`, "calendar-days", 0)}${stat("Syllabus completion", `${M.progress(data.chapters)}%`, `${completed} of ${data.chapters.length} chapters complete`, "circle-check", 4)}${stat("Days until first exam", next ? String(M.daysUntil(next.date)).padStart(2, "0") : "—", s ? `${s.name} is up next` : "Add your first exam", "clock-3", 2)}${stat("Current study streak", F.consistency(data).current, "days of showing up for yourself", "flame", 5)}</div>
  <div class="dashboard-grid">
  <section class="countdown-panel"><div class="panel-top"><span class="eyebrow">NEXT UP ON YOUR TIMELINE</span><span class="badge">${data.demo ? "SAMPLE EXAM" : "THEORY EXAM"}</span></div>${next ? `<div class="next-exam-title">${subjectIcon(s?.color || 0)}<div><h2>${esc(s?.name)}</h2><p>${esc(data.profile.board)} · Class ${esc(data.profile.class)} Board Examination</p></div><span class="countdown-art">${ico("calendar-days")}</span></div><div class="exam-date">${ico("calendar-days")}${dateText(next.date, true)}<span>·</span>${ico("clock-3")}${next.time}${next.end ? ` – ${next.end}` : ""}</div>${count(next.date, next.time)}<div class="countdown-footer"><span><span class="status-dot"></span> You've got time. Make it count.</span>${link("View exam", "exams")}</div>` : empty("Your next exam starts here", link("Add an exam", "exams"))}</section>
  <section class="timeline-panel"><div class="section-title"><h2>Coming up next</h2>${link("", "exams", "arrow-up-right", "ghost icon")}</div><div class="exam-timeline">${
    exams
      .slice(0, 3)
      .map(
        (e, i) =>
          `<div class="timeline-exam"><span class="timeline-pin tone-${subject(e.subject)?.color || 0}"></span>${tile(e.date)}<div><strong>${esc(subject(e.subject)?.name)}</strong><small>${e.time} · ${data.demo || e.notes.includes("DEMO") ? "Sample exam" : "Board exam"}</small></div><span class="days-pill ${i === 0 ? "soon" : ""}">${M.daysUntil(e.date)} days</span></div>`,
      )
      .join("") || empty("No upcoming exams")
  }</div>${link("See full exam schedule", "exams")}</section>
  <section class="today-panel"><div class="section-title"><div class="title-with-icon"><span class="section-icon">${ico("sparkles")}</span><h2>Today's study plan</h2><span class="adaptive-badge">${data.ai.lastSource === "Gemini AI" ? "GEMINI AI" : "RULE-BASED"}</span></div>${btn("Regenerate", "generate-day", "refresh-cw", "ghost small", busy ? "disabled" : "")}</div><div class="plan-summary"><span>${plan.length} focused sessions · ${Math.floor(total / 60)}h ${total % 60 ? `${total % 60}m` : ""} of study</span><span class="today-date">${dateText(M.day())}</span></div><div class="task-list">${plan.map(task).join("") || empty(data.chapters.length ? "All set for today" : "Your study plan is waiting", link("Manage chapters", "planner"))}</div><div class="plan-footer"><span>${ico("sparkles")}A little focus today. A lot more confidence tomorrow.</span>${link("", "planner", "arrow-right", "ghost icon")}</div></section>
  <section class="progress-panel"><div class="section-title"><h2>Subject progress</h2>${link("", "analytics", "arrow-up-right", "ghost icon")}</div><div class="subject-progress-list">${data.subjects
    .map((s) => {
      const c = data.chapters.filter((c) => c.subject === s.id);
      return `<a href="#planner" data-subject="${esc(s.id)}" class="subject-progress tone-${s.color % 5}"><div class="subject-progress-title">${subjectIcon(s.color)}<span>${esc(s.name)}</span><strong>${M.progress(c)}<small>%</small></strong></div>${bar(M.progress(c))}<small>${c.filter((c) => c.status === "Completed").length} / ${c.length} chapters completed</small></a>`;
    })
    .join(
      "",
    )}</div><div class="progress-footer">${ico("trending-up")}Consistency is your superpower.</div></section>
  <section class="dates-panel"><div class="section-title"><h2>Important dates</h2>${link("View all", "dates")}</div>${events.map((e) => `<a href="#dates" class="event-preview"><span class="event-symbol tone-${e.type.includes("Practical") ? 1 : e.type.includes("Project") ? 5 : 0}">${ico("flag")}</span><div><strong>${esc(e.name)}</strong><small>${dateText(e.date)} · ${esc(e.type)}${data.demo ? " · Sample" : ""}</small></div>${ico("chevron-right")}</a>`).join("") || empty("No upcoming dates")}</section>
  <section class="insights-panel"><div class="section-title"><div class="title-with-icon">${ico("triangle-alert")}<h2>A heads-up for you</h2></div><span class="badge">${alerts.length} insights</span></div>${alerts.length ? `${(showWarnings ? alerts : alerts.slice(0, 2)).map((a) => `<div class="warning-item"><span class="warning-dot"></span><p>${esc(a)}</p></div>`).join("")}${alerts.length > 2 ? btn(showWarnings ? "Show less" : "Show all insights", "warnings", "chevron-right", "ghost small") : ""}${link("Adjust your study plan", "planner")}` : `<div class="all-clear">${ico("check")}You're on track. Keep your momentum going.</div>`}</section></div>`
    );
  }
  function task(s) {
    const c = data.chapters.find((c) => c.id === s.chapterId);
    return `<div class="study-task"><input type="checkbox" data-change="session-complete" data-id="${esc(s.id)}" aria-label="Complete ${esc(c?.name)}"><div class="task-content"><span class="subject-label tone-${subject(s.subject)?.color || 0}">${esc(subject(s.subject)?.name)} · ${esc(s.type)}</span><strong>${esc(c?.name)}</strong><span class="task-meta">${ico("clock-3")}${s.minutes} min · ${s.start} · ${esc(s.source)}</span></div>${priority(s.priority)}<span class="task-time">${A.time(A.minute(s.start) + s.minutes)}</span></div>`;
  }
  function itemsFor(kind) {
    return (
      kind === "exams"
        ? data.exams.map((e) => ({
            ...e,
            name: subject(e.subject)?.name || "Subject",
            type: "Theory examination",
            color: subject(e.subject)?.color || 0,
          }))
        : [
            ...data.events.map((e) => ({
              ...e,
              color: Math.max(0, eventTypes.indexOf(e.type)) % 6,
            })),
            ...data.exams.map((e) => ({
              ...e,
              id: `exam:${e.id}`,
              name: `${subject(e.subject)?.name || "Subject"} examination`,
              type: "Theory examination",
              color: 0,
            })),
          ]
    ).sort((a, b) => M.dateAt(a.date, a.time) - M.dateAt(b.date, b.time));
  }
  function manage(kind) {
    const exam = kind === "exams",
      items = itemsFor(kind);
    return (
      heading(
        "YOUR ACADEMIC TIMELINE",
        exam ? "My exams" : "Important dates",
        exam
          ? "Every exam, one clear timeline. Stay a step ahead."
          : "The milestones that matter, all in one place.",
        btn("Export calendar", "export-ics", "download") +
          btn(
            exam ? "Add exam" : "Add event",
            exam ? "add-exam" : "add-event",
            "plus",
            "primary",
          ),
      ) +
      `<div class="page-toolbar"><div class="segmented">${["list", "calendar", ...(exam ? [] : ["timeline"])].map((v) => btn(v[0].toUpperCase() + v.slice(1), `view-${v}`, v === "calendar" ? "calendar-days" : "list", view[kind] === v ? "secondary" : "ghost", `aria-pressed="${view[kind] === v}"`)).join("")}</div>${exam ? btn("CBSE demo preset", "preset", "plus") : `<span class="muted">${items.length} academic milestones</span>`}</div>${data.demo ? '<div class="sample-note">DEMO WORKSPACE · All dates shown are sample dates, not an official board timetable.</div>' : ""}${
        view[kind] === "calendar"
          ? calendar(items)
          : items.length
            ? `<div class="${view[kind] === "timeline" ? "events-timeline" : "exam-list"}">${items
                .map((e) => {
                  const remaining = M.daysUntil(e.date);
                  return `<article class="exam-row ${view[kind] === "timeline" ? "timeline-row" : ""}">${tile(e.date)}${subjectIcon(e.color)}<div class="exam-row-info"><h3>${esc(e.name)}</h3><p>${esc(e.type)}${data.demo || e.notes.includes("DEMO") ? " · DEMO" : ""}</p><span>${ico("clock-3")}${e.time}${e.end ? ` – ${e.end}` : ""}${e.location ? ico("map-pin") + esc(e.location) : ""}</span>${e.notes ? `<small>${esc(e.notes)}</small>` : ""}</div><div class="exam-row-count">${count(e.date, e.time, true)}<span class="priority ${remaining <= 7 ? "high" : remaining <= 14 ? "medium" : "low"}">${remaining < 0 ? "Past event" : remaining <= 7 ? "Within 7 days" : remaining <= 14 ? "Within 14 days" : remaining <= 30 ? "Within 30 days" : "Upcoming"}</span></div>${e.id.startsWith("exam:") ? '<span class="badge">MY EXAMS</span>' : `<div class="inline-actions">${iconBtn("pencil", exam ? "edit-exam" : "edit-event", `Edit ${e.name}`, `data-id="${esc(e.id)}"`)}${iconBtn("trash-2", exam ? "delete-exam" : "delete-event", `Delete ${e.name}`, `data-id="${esc(e.id)}"`)}</div>`}</article>`;
                })
                .join("")}</div>`
            : empty(
                exam ? "No exams yet" : "No events yet",
                btn(
                  exam ? "Add your first exam" : "Add your first event",
                  exam ? "add-exam" : "add-event",
                  "plus",
                  "primary",
                ),
              )
      }`
    );
  }
  function calendar(items) {
    const start = new Date(month.getFullYear(), month.getMonth(), 1),
      lead = (start.getDay() + 6) % 7,
      n = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return `<section class="calendar-panel"><div class="section-title"><h2>${month.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</h2><div class="inline-actions">${btn("Today", "month-today", "", "outline small")}${iconBtn("chevron-left", "month-prev", "Previous month")}${iconBtn("chevron-right", "month-next", "Next month")}</div></div><div class="calendar-grid">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((w) => `<div class="calendar-weekday">${w}</div>`).join("")}${Array.from(
      { length: Math.ceil((n + lead) / 7) * 7 },
      (_, i) => {
        const v = i - lead + 1,
          date = M.day(new Date(month.getFullYear(), month.getMonth(), v));
        return `<div class="calendar-cell ${v < 1 || v > n ? "outside" : ""} ${date === M.day() ? "today" : ""}"><span class="calendar-number">${v > 0 && v <= n ? v : ""}</span>${
          v > 0 && v <= n
            ? items
                .filter((e) => e.date === date)
                .map((e) =>
                  btn(
                    esc(e.name),
                    route === "exams" ? "edit-exam" : "edit-event",
                    "",
                    "ghost calendar-event tone-" + e.color,
                    `data-id="${esc(e.id)}" title="${esc(e.name)} · ${e.time}"`,
                  ),
                )
                .join("")
            : ""
        }</div>`;
      },
    ).join("")}</div></section>`;
  }
  function planner() {
    const s = subject(selected) || data.subjects[0],
      chapters = data.chapters.filter((c) => c.subject === s?.id),
      exam = data.exams
        .filter((e) => e.subject === s?.id && M.daysUntil(e.date) >= 0)
        .sort((a, b) => a.date.localeCompare(b.date))[0];
    return (
      heading(
        "A CHAPTER AT A TIME",
        "Study planner",
        "Turn a big syllabus into small, achievable wins.",
        btn("Add subject", "add-subject", "plus") +
          btn(
            "Add chapter",
            "add-chapter",
            "plus",
            "primary",
            s ? "" : "disabled",
          ),
      ) +
      `<div class="subject-tabs">${data.subjects.map((x) => btn(`${subjectIcon(x.color)}${esc(x.name)}<span class="tab-count">${M.progress(data.chapters.filter((c) => c.subject === x.id))}%</span>`, "select-subject", "", x.id === s?.id ? "secondary" : "ghost", `data-id="${esc(x.id)}" aria-pressed="${x.id === s?.id}"`)).join("")}</div>${
        s
          ? `<div class="subject-workspace tone-${s.color % 5}"><div class="subject-workspace-title">${subjectIcon(s.color)}<div><h2>${esc(s.name)}</h2><p>${chapters.length} chapters · ${chapters.filter((c) => c.status !== "Completed").length} pending</p></div><div class="workspace-countdown">${exam ? `<small>UNTIL EXAM</small>${count(exam.date, exam.time, true)}` : "<small>No exam scheduled</small>"}</div></div>${bar(M.progress(chapters))}<div class="workspace-metrics"><span>${ico("circle-check")}${M.progress(chapters)}% complete</span><span>${ico("triangle-alert")}${chapters.filter((c) => c.status !== "Completed" && c.target && c.target < M.day()).length} overdue</span>${btn(`Readiness ${M.readiness(chapters, data.settings.revision)}/100`, "readiness", "circle-help", "ghost", `data-id="${esc(s.id)}"`)}</div></div><div class="page-toolbar"><h2>Chapters & topics</h2>${select("filter", ["All chapters", "Not Started", "In Progress", "Completed", "Overdue"], filter, 'data-change="filter" aria-label="Filter chapters"')}</div><div class="chapter-list">${
              chapters
                .filter(
                  (c) =>
                    filter === "All chapters" ||
                    c.status === filter ||
                    (filter === "Overdue" &&
                      c.status !== "Completed" &&
                      c.target &&
                      c.target < M.day()),
                )
                .map(
                  (c) =>
                    `<div class="chapter-row ${c.status === "Completed" ? "completed" : ""}"><input type="checkbox" data-change="chapter-complete" data-id="${esc(c.id)}" aria-label="Complete ${esc(c.name)}" ${c.status === "Completed" ? "checked" : ""}><div class="chapter-info"><strong>${esc(c.name)}</strong><small>${ico("clock-3")}${c.duration} min · ${esc(c.difficulty)} · ${c.target ? `Target: ${c.target}` : "No target date"}${c.status !== "Completed" && c.target && c.target < M.day() ? '<span class="overdue-label">Overdue</span>' : ""}</small></div>${priority(c.priority)}${select("status", ["Not Started", "In Progress", "Completed"], c.status, `data-change="chapter-status" data-id="${esc(c.id)}" aria-label="Status of ${esc(c.name)}"`)}${data.settings.revision ? `<label class="revision-check"><input type="checkbox" data-change="revised" data-id="${esc(c.id)}" ${c.revised ? "checked" : ""} ${c.status !== "Completed" ? "disabled" : ""}>Revised</label>` : ""}<div class="inline-actions">${iconBtn("pencil", "edit-chapter", `Edit ${c.name}`, `data-id="${esc(c.id)}"`)}${iconBtn("trash-2", "delete-chapter", `Delete ${c.name}`, `data-id="${esc(c.id)}"`)}</div></div>`,
                )
                .join("") ||
              empty(
                chapters.length
                  ? "No chapters match this filter"
                  : "A fresh start for this subject",
                btn("Add your first chapter", "add-chapter", "plus", "primary"),
              )
            }</div>`
          : empty("Add a subject to get started")
      }
 <section class="ai-planner" id="ai-area">${aiArea()}</section>`
    );
  }
  function sessionCard(s) {
    const c = data.chapters.find((c) => c.id === s.chapterId),
      inactive = !A.active(data, s);
    return `<div class="schedule-session ${inactive ? "inactive" : ""}"><div class="session-heading"><input type="checkbox" data-change="session-complete" data-id="${esc(s.id)}" aria-label="Complete session ${esc(c?.name || "Removed chapter")}" ${s.status === "Completed" ? "checked" : ""} ${!c || (inactive && s.status !== "Completed") ? "disabled" : ""}><div><strong>${esc(c?.name || "Removed chapter")}</strong><small>${esc(subject(s.subject)?.name || "Removed subject")} · ${s.type} · ${s.start}–${A.time(A.minute(s.start) + s.minutes)} · ${s.minutes} min</small></div></div><p class="session-reason">${esc(s.reason)}</p><div class="session-meta">${priority(s.priority)}<span class="badge">${esc(s.source)}</span>${s.status !== "Pending" ? `<span class="badge">${s.status}</span>` : c?.status === "Completed" ? '<span class="badge">CHAPTER COMPLETE · INACTIVE</span>' : ""}${s.edited ? '<span class="badge">MANUALLY EDITED</span>' : ""}<div class="inline-actions">${iconBtn(s.locked ? "lock-keyhole" : "lock-keyhole-open", "lock-session", s.locked ? "Unlock session" : "Lock session", `data-id="${esc(s.id)}"`)}${iconBtn("pencil", "edit-session", "Edit session", `data-id="${esc(s.id)}" ${inactive ? "disabled" : ""}`)}${iconBtn("skip-forward", "miss-session", "Mark task missed", `data-id="${esc(s.id)}" ${inactive ? "disabled" : ""}`)}${iconBtn("trash-2", "delete-session", "Delete session", `data-id="${esc(s.id)}"`)}</div></div></div>`;
  }
  function aiArea() {
    const days = Array.from({ length: horizon }, (_, i) =>
        A.datePlus(M.day(), i),
      ),
      history = data.sessions.filter(
        (s) => !days.includes(s.date) || s.status !== "Pending",
      );
    return `<div class="ai-toolbar"><div class="title-with-icon"><span class="section-icon">${ico("sparkles")}</span><h2>Your adaptive schedule</h2><span class="badge">${esc(data.ai.lastSource)}</span></div><div class="heading-actions"><div class="segmented">${btn("Daily", "daily-view", "", "" + (horizon === 1 ? "secondary" : "ghost"))}${btn("7 days", "weekly-view", "", "" + (horizon === 7 ? "secondary" : "ghost"))}</div>${btn("Generate daily", "generate-day", "refresh-cw", "outline", busy ? "disabled" : "")}${btn("Generate 7 days", "generate-week", "sparkles", "primary", busy ? "disabled" : "")}${iconBtn("plus", "add-session", "Add manual study session", data.chapters.some((c) => c.status !== "Completed") ? "" : "disabled")}</div></div><div class="ai-controls"><label><input type="checkbox" data-change="auto-ai" ${data.ai.automatic ? "checked" : ""} ${!data.ai.enabled ? "disabled" : ""}>Automatic Gemini updates</label>${link("AI connection", "settings", "settings", "ghost text-link")}</div><p class="ai-status ${data.ai.lastSource === "Gemini AI" ? "ai" : ""}" role="status">${busy ? "Gemini is preparing your schedule…" : esc(data.ai.lastMessage || "Rule-based recommendations · Gemini is not connected.")}</p><div class="ai-layout"><div><div class="schedule-grid">${days
      .map((date) => {
        const sessions = data.sessions.filter(
            (s) => s.date === date && s.status === "Pending",
          ),
          minutes = sessions
            .filter((s) => A.active(data, s))
            .reduce((n, s) => n + s.minutes, 0);
        return `<article class="schedule-day"><div class="day-heading"><div><h3>${date === M.day() ? "Today" : M.dateAt(date).toLocaleDateString("en-GB", { weekday: "long" })} · ${dateText(date)}</h3><small>${minutes} / ${A.budget(data, date)} min${minutes > A.budget(data, date) ? " · Protected sessions exceed budget" : ""}</small></div>${iconBtn("clock-3", "day-hours", `Set study hours for ${date}`, `data-date="${date}"`)}</div>${sessions.map(sessionCard).join("") || empty("No sessions scheduled")}</article>`;
      })
      .join(
        "",
      )}</div>${history.length ? `<details class="session-history"><summary>Previous, completed & future sessions (${history.length})</summary>${history.slice(-80).map(sessionCard).join("")}</details>` : ""}</div><section class="ai-assistant"><h3>${ico("sparkles")}Boardwise AI Assistant</h3><div class="conversation" id="conversation">${data.conversation.map((m) => `<div class="chat-message ${m.role}"><small>${m.role === "user" ? "You" : esc(m.source)}</small>${esc(m.text)}</div>`).join("") || '<p class="muted">Your preparation, one focused conversation.</p>'}</div><form class="assistant-form" data-form="assistant"><textarea name="message" aria-label="Message Boardwise AI Assistant" placeholder="Create a seven-day revision plan…" required maxlength="2000">${esc(draft)}</textarea><button class="btn icon" type="submit" aria-label="Send message" title="Send message" ${busy ? "disabled" : ""}>${ico("send")}</button></form></section></div>`;
  }
  function renderAI() {
    if (route === "planner" && $("#ai-area")) {
      $("#ai-area").innerHTML = aiArea();
      icons();
    } else if (route === "overview") render();
  }
  function analytics() {
    const focused = F.consistency(data);
    const completed = data.chapters.filter(
        (c) => c.status === "Completed",
      ).length,
      pending = data.chapters.length - completed,
      overdue = data.chapters.filter(
        (c) => c.status !== "Completed" && c.target && c.target < M.day(),
      ).length,
      week = Array.from({ length: 7 }, (_, i) => {
        const date = A.datePlus(M.day(), i - 6);
        return {
          label: M.dateAt(date).toLocaleDateString("en-GB", {
            weekday: "short",
          }),
          value: data.activity[date] || 0,
        };
      });
    return (
      heading(
        "PROGRESS YOU CAN SEE",
        "Your momentum, measured.",
        "A clear picture of where you are and what comes next.",
      ) +
      `<div class="study-tools-band"><div class="section-title"><h2>Focused study</h2><strong>${focused.total} min recorded</strong></div><p class="muted">${Object.entries(
        focused.minutes,
      )
        .filter(([date]) => date >= A.datePlus(M.day(), -6) && date <= M.day())
        .reduce(
          (n, [, minutes]) => n + minutes,
          0,
        )} minutes in the last 7 days · ${focused.weekly} active days</p>${link("View study heatmap", "consistency", "grid-3x3")}</div><div class="stats-grid">${stat("Overall completion", `${M.progress(data.chapters)}%`, `${completed} chapters completed`, "circle-check", 4)}${stat("Pending chapters", pending, "Small steps. Big progress.", "clock-3", 0)}${stat("Study streak", `${focused.current} days`, "Keep showing up.", "flame", 5)}${stat("Overdue chapters", overdue, "Prioritise these next.", "triangle-alert", 2)}</div><div class="analytics-grid"><section class="analytics-section"><div class="section-title"><h2>Weekly study activity</h2><span class="badge">LAST 7 DAYS</span></div><div class="activity-chart">${week.map((w) => `<div class="activity-column"><strong>${w.value}</strong><div class="activity-bar"><progress max="${Math.max(5, ...week.map((x) => x.value))}" value="${w.value}" aria-label="${w.label}: ${w.value} chapters completed"></progress></div><span>${w.label}</span></div>`).join("")}</div><p class="chart-caption">${ico("trending-up")}${week.reduce((n, w) => n + w.value, 0)} chapters completed this week</p></section><section class="analytics-section"><h2>Syllabus at a glance</h2><div class="completion-display"><strong>${M.progress(data.chapters)}<small>%</small></strong><span>of your syllabus, done.</span></div>${bar(M.progress(data.chapters))}<div class="completion-key"><span><span class="status-dot"></span>${completed} completed</span><span>${pending} pending</span></div></section><section class="analytics-section subject-analytics"><div class="section-title"><h2>Subject readiness</h2><span class="muted">Preparation, not predicted marks</span></div>${data.subjects
        .map((s) => {
          const c = data.chapters.filter((c) => c.subject === s.id);
          return `<div class="readiness-row tone-${s.color % 5}">${subjectIcon(s.color)}<div><strong>${esc(s.name)}</strong><small>${c.filter((c) => c.status === "Completed").length} of ${c.length} completed</small></div><div class="readiness-progress">${bar(M.progress(c))}<small>${M.progress(c)}% syllabus completion</small></div>${btn(`${M.readiness(c, data.settings.revision)} / 100`, "readiness", "circle-help", "ghost", `data-id="${esc(s.id)}"`)}</div>`;
        })
        .join(
          "",
        )}</section><section class="analytics-section"><h2>Upcoming exam distribution</h2><div class="exam-distribution">${[
        ["Within 7 days", 0, 7],
        ["8–14 days", 8, 14],
        ["15–30 days", 15, 30],
        ["Beyond 30 days", 31, 10000],
      ]
        .map(([name, min, max]) => {
          const n = data.exams.filter(
            (e) => M.daysUntil(e.date) >= min && M.daysUntil(e.date) <= max,
          ).length;
          return `<div><span>${name}</span>${bar(data.exams.length ? (n / data.exams.length) * 100 : 0)}<strong>${n}</strong></div>`;
        })
        .join("")}</div></section></div>`
    );
  }
  function profileFields(p) {
    return (
      field("Student name", input("name", p.name, "text", 'maxlength="60"')) +
      `<div class="form-grid">${field("Class", select("class", ["11", "12"], p.class))}${field("Board", select("board", ["CBSE", "ISC", "State Board", "Other"], p.board))}${field("Stream", select("stream", ["Science", "Commerce", "Humanities"], p.stream))}${field("Exam year", input("year", p.year, "number", 'required min="2020" max="2100"'))}</div>`
    );
  }
  function settings() {
    const permission =
      typeof Notification === "undefined"
        ? "unsupported"
        : Notification.permission;
    return (
      heading(
        "MAKE IT YOURS",
        "Settings",
        "Your workspace, your pace. You're in control.",
      ) +
      `<div class="settings-layout"><section class="settings-section"><div class="settings-section-heading"><h2>Student profile</h2><p>The details behind your personalised workspace.</p></div><form data-form="profile">${profileFields(data.profile)}<button class="btn" type="submit">${ico("save")}Save profile</button></form></section><section class="settings-section"><div class="settings-section-heading"><h2>Study preferences</h2><p>Keep your plan realistic and your progress honest.</p></div>${field(
        "Daily study budget",
        select(
          "dailyHours",
          Array.from({ length: 12 }, (_, i) => ({
            value: i + 1,
            label: `${i + 1} hour${i ? "s" : ""} per day`,
          })),
          data.settings.dailyHours,
          'data-change="daily-hours"',
        ),
      )}<div class="setting-row"><div><strong>Track revision</strong><p>Include revision progress in your readiness score.</p></div><input type="checkbox" role="switch" data-change="revision" aria-label="Track revision" ${data.settings.revision ? "checked" : ""}></div><div class="setting-row"><div><strong>Browser reminders</strong><p>${data.settings.reminders && permission === "granted" ? "Enabled while BOARDWISE is open." : "Reminders are not active."} Event alerts appear one hour before; study alerts after 5 pm.</p></div>${permission === "granted" ? `<input type="checkbox" role="switch" data-change="reminders" aria-label="Enable reminders" ${data.settings.reminders ? "checked" : ""}>` : btn("Allow", "notifications", "bell", "outline", permission === "unsupported" ? "disabled" : "")}</div><p class="fine-print">Browser permission: ${permission}. Notifications require this page to remain open; they are not background or email reminders.</p></section>
 <section class="settings-section"><div class="settings-section-heading"><h2>Your data</h2><p>${ico("shield-check")}Stored in this browser. Export a backup to keep it safe.</p></div><div class="data-actions">${btn("Export JSON backup", "export-json", "download")}${btn("Import JSON backup", "import-json", "upload")}${btn("Export .ics calendar", "export-ics", "calendar-days")}${raw ? btn("Export pre-migration backup", "export-original", "archive") : ""}</div><div class="setting-row"><div><strong>Reset to sample workspace</strong><p>Replace your data with the Class 12 CBSE demonstration.</p></div>${btn("Reset demo", "reset", "rotate-ccw")}</div><div class="setting-row danger-row"><div><strong>Clear all data</strong><p>Permanently remove this device's student data and progress.</p></div>${btn("Clear data", "clear", "trash-2", "danger")}</div></section>
 <section class="settings-section"><h2>Subjects</h2><p class="muted">Add subjects in Study Planner. Removing a subject also removes its exams and chapters.</p>${data.subjects.map((s) => `<div class="setting-row"><strong>${esc(s.name)}</strong>${iconBtn("trash-2", "delete-subject", `Remove ${s.name}`, `data-id="${esc(s.id)}"`)}</div>`).join("")}</section>
 <section class="settings-section"><div class="settings-section-heading"><h2>Gemini connection</h2><p>Google AI Studio · Your key stays on your private server. Rule-based planning is always available.</p></div><form data-form="ai-settings">${field("Secure planner endpoint", input("endpoint", data.ai.endpoint, "url", 'placeholder="https://your-planner.workers.dev/plan"'))}${field("Endpoint access token (this tab only)", input("token", accessToken, "password", 'autocomplete="off"'))}<div class="setting-row"><div><strong>Use Gemini</strong><p>Send subjects, chapters, confidence ratings, recorded mock scores, revisions, focus history, formula titles and exam dates to your endpoint and Google when generating a plan. Free-tier Google data may be used to improve its products. Your profile name and exam locations are not sent.</p></div><input name="enabled" type="checkbox" role="switch" aria-label="Use Gemini" ${data.ai.enabled ? "checked" : ""}></div><div class="setting-row"><div><strong>Automatic AI updates</strong><p>Recalculate after academic changes while the page is open.</p></div><input name="automatic" type="checkbox" role="switch" aria-label="Automatic AI updates" ${data.ai.automatic ? "checked" : ""}></div><div class="dialog-actions"><button class="btn" type="submit">${ico("save")}Save connection</button>${btn("Disconnect", "disconnect", "", "outline")}</div></form></section></div>`
    );
  }
  function openDialog(title, body, description = "") {
    const d = $("#dialog");
    $("#dialog-body").innerHTML =
      `<button class="btn ghost icon dialog-close" data-action="close-dialog" aria-label="Close dialog" title="Close dialog">${ico("x")}</button><h2 id="dialog-title">${esc(title)}</h2>${description ? `<p class="dialog-description">${esc(description)}</p>` : ""}${body}`;
    if (!d.open) d.showModal();
    icons();
  }
  function closeDialog() {
    $("#dialog").close();
  }
  function confirmAction(title, fn) {
    openDialog(
      title,
      `<div class="dialog-actions">${btn("Cancel", "close-dialog")}${btn("Confirm", "confirm-action", "", "danger")}</div>`,
      "This action cannot be undone. Export a backup first if needed.",
    );
    pendingConfirm = fn;
  }
  let pendingConfirm = null;
  function welcome(custom = false) {
    if (!custom)
      openDialog(
        "Welcome to BOARDWISE",
        `<div class="welcome-icon">${ico("graduation-cap")}</div><div class="welcome-preview"><span>${ico("book-open")}Your chapters</span><span>${ico("calendar-days")}Your countdowns</span><span>${ico("flame")}Your momentum</span></div><div class="welcome-actions">${btn("Explore sample workspace", "explore", "arrow-up-right", "primary")}${btn("Set up my workspace", "setup", "chevron-right")}</div><p class="fine-print">Sample dates are demonstrations, not an official board timetable. Your data stays in this browser.</p>`,
        "Your Board Exams. Your Timeline. Your Plan.",
      );
    else
      openDialog(
        "Set up your workspace",
        `<form data-form="onboarding">${profileFields(M.emptyData().profile)}${field("Subjects (comma-separated, optional)", input("subjects", "Physics, Chemistry, Mathematics, English, Biology"))}<button class="btn" type="submit">Create my workspace${ico("arrow-up-right")}</button></form>`,
      );
  }
  function chapterDialog(id = "") {
    const c = data.chapters.find((c) => c.id === id) || {
      name: "",
      subject: (subject(selected) || data.subjects[0])?.id || "",
      target: "",
      duration: 60,
      priority: "Medium",
      status: "Not Started",
      difficulty: "Medium",
    };
    openDialog(
      id ? "Edit chapter" : "Add chapter",
      `<form data-form="chapter" data-id="${esc(id)}">${field("Chapter or topic name", input("name", c.name, "text", 'required maxlength="150"'))}${field("Subject", subjectSelect(c.subject))}<div class="form-grid">${field("Target date (optional)", input("target", c.target, "date"))}${field("Estimated minutes", input("duration", c.duration, "number", 'required min="5" max="720" step="5"'))}${field("Priority", select("priority", ["High", "Medium", "Low"], c.priority))}${field("Status", select("status", ["Not Started", "In Progress", "Completed"], c.status))}${field("Difficulty", select("difficulty", ["Easy", "Medium", "Hard"], c.difficulty))}</div><div class="dialog-actions">${btn("Cancel", "close-dialog")}<button type="submit" class="btn">Save chapter</button></div></form>`,
      "Set a realistic target and BOARDWISE will take care of the priorities.",
    );
  }
  function examDialog(kind, id = "") {
    if (id.startsWith("exam:")) {
      notice("Manage theory examinations in My Exams.");
      return;
    }
    const exam = kind === "exams",
      c = (exam ? data.exams : data.events).find((e) => e.id === id) || {
        name: "",
        subject: data.subjects[0]?.id || "",
        date: M.day(),
        time: "10:30",
        end: "",
        location: "",
        notes: "",
        type: "Custom event",
      };
    openDialog(
      `${id ? "Edit" : "Add"} ${exam ? "examination" : "academic event"}`,
      `<form data-form="${exam ? "exam" : "event"}" data-id="${esc(id)}">${exam ? field("Subject", subjectSelect(c.subject)) : field("Event name", input("name", c.name, "text", 'required maxlength="120"')) + field("Category", select("type", eventTypes, c.type))}<div class="form-grid">${field("Date", input("date", c.date, "date", "required"))}${field("Start time", input("time", c.time, "time", "required"))}${exam ? field("End time (optional)", input("end", c.end, "time")) + field("Location (optional)", input("location", c.location, "text", 'maxlength="150"')) : ""}</div>${field("Notes (optional)", `<textarea name="notes" maxlength="1000">${esc(c.notes)}</textarea>`)}<p id="form-error" class="form-error" role="alert"></p><div class="dialog-actions">${btn("Cancel", "close-dialog")}<button type="submit" class="btn">Save ${exam ? "exam" : "event"}</button></div></form>`,
      exam
        ? "Set the date and your study plan will adapt."
        : "Save an important milestone to your timeline.",
    );
  }
  function sessionDialog(id = "") {
    const s = data.sessions.find((s) => s.id === id) || {
      chapterId: data.chapters.find((c) => c.status !== "Completed")?.id,
      date: M.day(),
      start: "09:00",
      minutes: 60,
      type: "Learning",
      priority: "Medium",
      reason: "My planned study session.",
      locked: false,
    };
    openDialog(
      id ? "Edit study session" : "Add manual study session",
      `<form data-form="session" data-id="${esc(id)}">${field(
        "Chapter",
        select(
          "chapterId",
          data.chapters
            .filter((c) => c.status !== "Completed" || c.id === s.chapterId)
            .map((c) => ({
              value: c.id,
              label: `${subject(c.subject)?.name} · ${c.name}`,
            })),
          s.chapterId,
          "required",
        ),
      )}<div class="form-grid">${field("Date", input("date", s.date, "date", `required min="${M.day()}"`))}${field("Start time", input("start", s.start, "time", "required"))}${field("Minutes", input("minutes", s.minutes, "number", 'required min="5" max="720"'))}${field("Task type", select("type", A.taskTypes, s.type))}${field("Priority", select("priority", ["High", "Medium", "Low"], s.priority))}</div>${field("Reason", `<textarea name="reason" required maxlength="1000">${esc(s.reason)}</textarea>`)}<label class="revision-check"><input type="checkbox" name="locked" ${s.locked ? "checked" : ""}>Lock this session</label><p id="form-error" class="form-error" role="alert"></p><div class="dialog-actions">${btn("Cancel", "close-dialog")}<button class="btn" type="submit">Save session</button></div></form>`,
      "Manually edited and locked sessions will not be overwritten by automatic planning.",
    );
  }
  function changeChapter(d, id, status) {
    const c = d.chapters.find((c) => c.id === id);
    if (!c) return;
    const was = c.status === "Completed",
      is = status === "Completed";
    if (is && !was) {
      c.completedAt = M.day();
      d.activity[M.day()] = (d.activity[M.day()] || 0) + 1;
    }
    if (was && !is) {
      const completedOn = c.completedAt || M.day();
      d.activity[completedOn] = Math.max(0, (d.activity[completedOn] || 0) - 1);
      c.completedAt = "";
      c.revised = false;
    }
    c.status = status;
    if (!is)
      d.revisions = d.revisions.filter(
        (r) => r.chapterId !== id || r.status === "Completed" || r.manual,
      );
  }
  function completeSession(id, checked) {
    const original = data.sessions.find((s) => s.id === id);
    if (original?.revisionId) {
      if (checked && original.status !== "Completed")
        tools.review(original.revisionId);
      else render();
      return;
    }
    if (original?.status === "Completed" && !checked) {
      notice("Completed sessions are saved history and cannot be overwritten.");
      render();
      return;
    }
    update((d) => {
      const s = d.sessions.find((s) => s.id === id);
      if (!s) return;
      s.status = checked ? "Completed" : "Pending";
      if (checked) s.completedAt = M.day();
      if (checked && s.type === "Learning")
        changeChapter(d, s.chapterId, "Completed");
      else if (!checked && s.type === "Learning")
        changeChapter(d, s.chapterId, "Not Started");
      if (checked && s.type === "Revision") {
        const c = d.chapters.find((c) => c.id === s.chapterId);
        if (c) c.revised = true;
      }
    });
  }
  function download(content, name, type) {
    const url = URL.createObjectURL(new Blob([content], { type })),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function preset() {
    update((d) => {
      const sample = M.demoData();
      for (const s of sample.subjects) {
        let match = d.subjects.find((x) => x.name === s.name);
        if (!match) {
          match = { ...s, id: M.uid(), color: d.subjects.length % 5 };
          d.subjects.push(match);
        }
        const e = sample.exams.find((e) => e.subject === s.id);
        if (
          e &&
          !d.exams.some((x) => x.subject === match.id && x.date === e.date)
        )
          d.exams.push({ ...e, id: M.uid(), subject: match.id });
      }
    });
    notice(
      "CBSE Class 12 DEMO schedule added. These are not official exam dates.",
    );
  }
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-action]");
    const subjectLink = e.target.closest("[data-subject]");
    if (subjectLink) selected = subjectLink.dataset.subject;
    if (!el) return;
    const action = el.dataset.action,
      id = el.dataset.id;
    if (action === "menu") {
      const open = $("#sidebar").classList.toggle("is-open");
      $("#scrim").classList.toggle("hidden", !open);
      el.setAttribute("aria-expanded", String(open));
    } else if (action === "close-dialog") closeDialog();
    else if (action === "confirm-action") {
      const fn = pendingConfirm;
      pendingConfirm = null;
      closeDialog();
      if (fn) fn();
    } else if (action === "explore") {
      replace(M.demoData());
    } else if (action === "setup") welcome(true);
    else if (action === "add-subject")
      openDialog(
        "Add a subject",
        `<form data-form="subject">${field("Subject name", input("name", "", "text", 'required maxlength="60"'))}<button class="btn" type="submit">Add subject</button></form>`,
        "Create another preparation workspace.",
      );
    else if (action === "add-chapter") chapterDialog();
    else if (action === "edit-chapter") chapterDialog(id);
    else if (action === "add-exam") examDialog("exams");
    else if (action === "edit-exam") examDialog("exams", id);
    else if (action === "add-event") examDialog("dates");
    else if (action === "edit-event") examDialog("dates", id);
    else if (action === "delete-chapter")
      confirmAction("Delete this chapter?", () =>
        update((d) => {
          d.chapters = d.chapters.filter((c) => c.id !== id);
          d.sessions = d.sessions.filter((s) => s.chapterId !== id);
          d.revisions = d.revisions.filter((r) => r.chapterId !== id);
          d.focusHistory = d.focusHistory.filter((r) => r.chapterId !== id);
          d.mockScores = d.mockScores.filter((r) => r.chapterId !== id);
          d.formulas.forEach((r) => {
            if (r.chapterId === id) r.chapterId = "";
          });
          if (d.focusTimer?.chapterId === id) d.focusTimer = null;
        }),
      );
    else if (action === "delete-exam" || action === "delete-event")
      confirmAction("Delete this date?", () =>
        update((d) => {
          const key = action === "delete-exam" ? "exams" : "events";
          d[key] = d[key].filter((x) => x.id !== id);
        }),
      );
    else if (action === "delete-subject")
      confirmAction("Remove this subject and its exams and chapters?", () =>
        update((d) => {
          const removed = new Set(
            d.chapters.filter((c) => c.subject === id).map((c) => c.id),
          );
          d.revisions = d.revisions.filter((r) => !removed.has(r.chapterId));
          d.focusHistory = d.focusHistory.filter(
            (r) => !removed.has(r.chapterId),
          );
          d.mockScores = d.mockScores.filter((r) => !removed.has(r.chapterId));
          d.formulas = d.formulas.filter((r) => r.subject !== id);
          if (d.focusTimer && removed.has(d.focusTimer.chapterId))
            d.focusTimer = null;
          d.subjects = d.subjects.filter((s) => s.id !== id);
          d.exams = d.exams.filter((e) => e.subject !== id);
          d.chapters = d.chapters.filter((c) => c.subject !== id);
          d.sessions = d.sessions.filter((s) => s.subject !== id);
        }),
      );
    else if (action === "select-subject") {
      selected = id;
      render();
    } else if (action === "readiness") {
      const c = data.chapters.filter((c) => c.subject === id);
      openDialog(
        `${subject(id)?.name || "Subject"} readiness: ${M.readiness(c, data.settings.revision)}/100`,
        `<div class="score-explanation"><p><strong>${data.settings.revision ? "60%" : "70.59%"}</strong> Syllabus completion</p><p><strong>${data.settings.revision ? "25%" : "29.41%"}</strong> Chapters completed on or before their target date</p>${data.settings.revision ? "<p><strong>15%</strong> Revised chapters</p>" : "<p>Revision tracking is off. Its weight is redistributed proportionally across the other two metrics.</p>"}<p>If no chapters have target dates, the timeliness metric uses syllabus completion.</p></div>`,
        "A preparation indicator, not a prediction of your board exam marks.",
      );
    } else if (action.startsWith("view-")) {
      view[route] = action.slice(5);
      render();
    } else if (action.startsWith("month-")) {
      month =
        action === "month-today"
          ? new Date(new Date().getFullYear(), new Date().getMonth(), 1)
          : new Date(
              month.getFullYear(),
              month.getMonth() + (action === "month-next" ? 1 : -1),
              1,
            );
      render();
    } else if (action === "preset")
      confirmAction("Add CBSE Class 12 sample schedule?", preset);
    else if (action === "warnings") {
      showWarnings = !showWarnings;
      render();
    } else if (action === "export-json")
      download(
        JSON.stringify(data, null, 2),
        "boardwise-backup.json",
        "application/json",
      );
    else if (action === "export-original") {
      let saved;
      try {
        saved = localStorage.getItem("boardwise-v1-pre-html");
      } catch {}
      if (saved)
        download(
          saved,
          "boardwise-pre-migration-backup.json",
          "application/json",
        );
      else notice("No previous-format backup is stored on this origin.");
    } else if (action === "export-ics")
      download(
        M.calendarExport(data),
        "boardwise-calendar.ics",
        "text/calendar",
      );
    else if (action === "import-json") $("#backup-file").click();
    else if (action === "reset")
      confirmAction("Replace your data with sample data?", () => {
        replace(M.demoData());
        notice("Sample workspace restored. All dates are DEMO dates.");
      });
    else if (action === "clear")
      confirmAction("Clear all BOARDWISE data?", () => {
        if (replace(M.emptyData())) {
          try {
            localStorage.removeItem("boardwise-v1-pre-html");
            sessionStorage.removeItem("boardwise-endpoint-token");
          } catch {}
          accessToken = "";
          raw = null;
          welcome();
        }
      });
    else if (action === "generate-day") generate(1);
    else if (action === "generate-week") generate(7);
    else if (action === "daily-view") {
      horizon = 1;
      renderAI();
    } else if (action === "weekly-view") {
      horizon = 7;
      renderAI();
    } else if (action === "add-session") sessionDialog();
    else if (action === "edit-session") sessionDialog(id);
    else if (action === "lock-session")
      update((d) => {
        const s = d.sessions.find((s) => s.id === id);
        if (s) s.locked = !s.locked;
      }, false);
    else if (action === "miss-session")
      update((d) => {
        const s = d.sessions.find((s) => s.id === id);
        if (s) s.status = "Missed";
      });
    else if (action === "delete-session")
      confirmAction("Delete this session?", () =>
        update((d) => {
          d.sessions = d.sessions.filter((s) => s.id !== id);
        }, false),
      );
    else if (action === "day-hours")
      openDialog(
        "Study hours for " + dateText(el.dataset.date),
        `<form data-form="availability" data-date="${el.dataset.date}">${field("Available hours", input("hours", data.availability[el.dataset.date] || data.settings.dailyHours, "number", 'required min="1" max="12" step="0.5"'))}<button class="btn" type="submit">Save available hours</button></form>`,
      );
    else if (action === "notifications") allowNotifications();
    else if (action === "disconnect") {
      accessToken = "";
      try {
        sessionStorage.removeItem("boardwise-endpoint-token");
      } catch {}
      update((d) => {
        d.ai.enabled = false;
        d.ai.automatic = false;
      }, false);
      notice("Gemini disconnected. Rule-based planning remains available.");
    }
  });
  document.addEventListener("change", (e) => {
    const el = e.target,
      id = el.dataset.id,
      action = el.dataset.change;
    if (action === "filter") {
      filter = el.value;
      render();
    } else if (action === "chapter-complete")
      update((d) =>
        changeChapter(d, id, el.checked ? "Completed" : "Not Started"),
      );
    else if (action === "chapter-status")
      update((d) => changeChapter(d, id, el.value));
    else if (action === "revised")
      update((d) => {
        const c = d.chapters.find((c) => c.id === id);
        if (c) c.revised = el.checked;
      });
    else if (action === "daily-hours")
      update((d) => {
        d.settings.dailyHours = Number(el.value);
      });
    else if (action === "revision")
      update((d) => {
        d.settings.revision = el.checked;
      });
    else if (action === "reminders")
      update((d) => {
        d.settings.reminders = el.checked;
      }, false);
    else if (action === "auto-ai") {
      update((d) => {
        d.ai.automatic = el.checked;
      }, false);
      if (el.checked) scheduleAI();
    } else if (action === "session-complete") completeSession(id, el.checked);
  });
  document.addEventListener("input", (e) => {
    if (e.target.closest(".assistant-form") && e.target.name === "message")
      draft = e.target.value;
  });
  document.addEventListener("submit", async (e) => {
    const form = e.target;
    if (!form.dataset.form) return;
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form)),
      id = form.dataset.id || "",
      kind = form.dataset.form;
    try {
      if (kind === "profile") {
        update((d) => {
          d.profile = {
            name: f.name.trim(),
            class: f.class,
            board: f.board,
            stream: f.stream,
            year: f.year,
          };
        }, false);
        notice("Profile saved.");
      } else if (kind === "onboarding") {
        const d = M.emptyData();
        d.profile = {
          name: f.name.trim(),
          class: f.class,
          board: f.board,
          stream: f.stream,
          year: f.year,
        };
        d.subjects = [
          ...new Set(
            f.subjects
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          ),
        ].map((name, color) => ({ id: M.uid(), name, color: color % 5 }));
        replace(d);
      } else if (kind === "subject") {
        if (
          data.subjects.some(
            (s) => s.name.toLowerCase() === f.name.trim().toLowerCase(),
          )
        ) {
          notice("This subject already exists.");
          return;
        }
        const newId = M.uid();
        if (
          update((d) =>
            d.subjects.push({
              id: newId,
              name: f.name.trim(),
              color: d.subjects.length % 5,
            }),
          )
        ) {
          selected = newId;
          closeDialog();
          render();
        }
      } else if (kind === "chapter") {
        if (!f.name.trim()) throw new Error("Enter a chapter name.");
        const old = data.chapters.find((c) => c.id === id);
        const row = {
          ...old,
          id: id || M.uid(),
          subject: f.subject,
          name: f.name.trim(),
          target: f.target,
          duration: Number(f.duration),
          priority: f.priority,
          status: old?.status || "Not Started",
          completedAt: old?.completedAt || "",
          revised: old?.revised || false,
          difficulty: f.difficulty,
        };
        if (
          update((d) => {
            d.chapters = id
              ? d.chapters.map((c) => (c.id === id ? row : c))
              : [...d.chapters, row];
            d.formulas.forEach((r) => {
              if (r.chapterId === row.id && r.subject !== row.subject)
                r.chapterId = "";
            });
            changeChapter(d, row.id, f.status);
          })
        ) {
          closeDialog();
          notice("Chapter saved. Your daily plan is up to date.");
        }
      } else if (kind === "exam" || kind === "event") {
        if (!M.validDate(f.date) || !M.validTime(f.time))
          throw new Error("Enter a valid date and time.");
        if (kind === "exam" && (!f.subject || (f.end && f.end <= f.time)))
          throw new Error(
            !f.subject
              ? "Add a subject in Study Planner first."
              : "End time must be later than start time.",
          );
        if (kind === "event" && !f.name.trim())
          throw new Error("Enter an event name.");
        const row =
          kind === "exam"
            ? {
                id: id || M.uid(),
                subject: f.subject,
                date: f.date,
                time: f.time,
                end: f.end,
                location: f.location,
                notes: f.notes,
              }
            : {
                id: id || M.uid(),
                name: f.name.trim(),
                type: f.type,
                date: f.date,
                time: f.time,
                notes: f.notes,
              };
        if (
          update((d) => {
            const k = kind === "exam" ? "exams" : "events";
            d[k] = id
              ? d[k].map((x) => (x.id === id ? row : x))
              : [...d[k], row];
          })
        ) {
          closeDialog();
          notice("Date saved. Your plan has been updated.");
        }
      } else if (kind === "session") {
        const c = data.chapters.find((c) => c.id === f.chapterId);
        if (!c) throw new Error("Select a pending chapter.");
        const d = structuredClone(data);
        d.sessions = d.sessions.filter((s) => s.id !== id);
        const date = f.date;
        if (date < M.day()) throw new Error("Choose today or a future date.");
        const reserved = d.sessions.filter(
          (s) => A.protectedSession(s) || s.date === date,
        );
        const row = {
          chapterId: c.id,
          ...(data.sessions.find((s) => s.id === id)?.revisionId
            ? { revisionId: data.sessions.find((s) => s.id === id).revisionId }
            : {}),
          subject: c.subject,
          date,
          start: f.start,
          minutes: Number(f.minutes),
          type: f.type,
          priority: f.priority,
          reason: f.reason,
        };
        const result = A.validateRecommendations(
          { message: "Manual session saved.", sessions: [row] },
          d,
          1,
          date,
          "Manual",
          reserved,
        );
        const next = result.sessions[0];
        next.id = id || next.id;
        next.edited = true;
        next.locked = f.locked === "on";
        if (
          update((d) => {
            d.sessions = d.sessions.filter((s) => s.id !== id);
            d.sessions.push(next);
          }, false)
        ) {
          closeDialog();
          notice("Manual session saved and protected.");
        }
      } else if (kind === "availability") {
        update((d) => {
          d.availability[form.dataset.date] = Number(f.hours);
        });
        closeDialog();
      } else if (kind === "ai-settings") {
        if (f.enabled === "on" && (!f.endpoint || !f.token))
          throw new Error(
            "Enter your secure endpoint and its access token. Do not enter a Gemini API key here.",
          );
        if (f.endpoint) {
          const url = new URL(f.endpoint);
          if (
            url.protocol !== "https:" &&
            !(
              url.protocol === "http:" &&
              ["localhost", "127.0.0.1"].includes(url.hostname)
            )
          )
            throw new Error("Use an HTTPS endpoint.");
          if (url.username || url.password || url.search || url.hash)
            throw new Error(
              "The endpoint URL must not contain credentials or query parameters.",
            );
        }
        if (/^AIza/.test(f.token))
          throw new Error(
            "Keep your Gemini API key on the server. Enter the separate endpoint access token here.",
          );
        if (
          update((d) => {
            d.ai.endpoint = f.endpoint;
            d.ai.enabled = f.enabled === "on";
            d.ai.automatic = f.automatic === "on";
            d.ai.cooldownUntil = 0;
          }, false)
        ) {
          accessToken = f.token;
          try {
            if (accessToken)
              sessionStorage.setItem("boardwise-endpoint-token", accessToken);
            else sessionStorage.removeItem("boardwise-endpoint-token");
          } catch {}
          render();
          notice("Connection saved. Your Gemini API key remains server-side.");
          if (data.ai.automatic) scheduleAI();
        }
      } else if (kind === "assistant") {
        const command = f.message.trim();
        if (!command) return;
        const focused = data.subjects.find((s) =>
            command.toLowerCase().includes(s.name.toLowerCase()),
          ),
          hours = A.commandHours(command),
          missed = /couldn.t|missed|didn.t complete|reschedule/i.test(command),
          days = /seven|7.day|week/i.test(command) ? 7 : horizon,
          question =
            /which subject|most behind|what should|what.*prioriti/i.test(
              command,
            );
        const ok = update((d) => {
          d.conversation.push({ role: "user", text: command, source: "You" });
          d.conversation = d.conversation.slice(-100);
          if (hours && /tomorrow/i.test(command)) {
            const n = hours;
            if (n < 1 || n > 12)
              throw new Error(
                "Available study hours must be between 1 and 12.",
              );
            d.availability[A.datePlus(M.day(), 1)] = n;
          }
          if (missed)
            for (const s of d.sessions)
              if (
                s.date === M.day() &&
                A.active(d, s) &&
                (!focused || s.subject === focused.id) &&
                !s.locked &&
                !s.edited
              )
                s.status = "Missed";
        }, false);
        if (ok) {
          draft = "";
          renderAI();
          await generate(
            /tomorrow/i.test(command) ? 7 : days,
            command,
            false,
            question,
          );
        }
      }
    } catch (error) {
      const text =
        error instanceof Error
          ? error.message
          : "Your change could not be saved.";
      if ($("#form-error")) $("#form-error").textContent = text;
      else notice(text);
    }
  });
  $("#backup-file").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 5000000) throw new Error("File too large");
      const imported = A.parse(await file.text());
      confirmAction("Replace your workspace with this backup?", () => {
        if (replace(imported)) {
          notice("Backup imported successfully.");
          scheduleAI();
        }
      });
    } catch {
      notice(
        "This backup is invalid. Your existing data has not been changed.",
      );
    }
    e.target.value = "";
  });
  async function allowNotifications() {
    if (typeof Notification === "undefined") {
      notice("This browser does not support notifications.");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      update((d) => {
        d.settings.reminders = permission === "granted";
      }, false);
      notice(
        permission === "granted"
          ? "Reminders enabled while BOARDWISE is open."
          : "Notifications were not granted. Reminders are not active.",
      );
    } catch {
      notice("Notifications are unavailable in this browser.");
    }
  }
  function reminders() {
    try {
      if (
        !data.settings.reminders ||
        typeof Notification === "undefined" ||
        Notification.permission !== "granted"
      )
        return;
      const now = new Date();
      for (const e of [...data.exams, ...data.events]) {
        const delta = M.dateAt(e.date, e.time) - now,
          key = `boardwise-reminded-${e.id}-${e.date}`;
        if (delta > 0 && delta <= 3600000 && !sessionStorage.getItem(key)) {
          new Notification("BOARDWISE reminder", {
            body:
              e.name ||
              `${subject(e.subject)?.name || "Your"} exam starts within an hour.`,
          });
          sessionStorage.setItem(key, "1");
        }
      }
      const key = `boardwise-study-${M.day()}`;
      if (
        now.getHours() >= 17 &&
        !sessionStorage.getItem(key) &&
        todaySessions().length
      ) {
        new Notification("Time for your study plan", {
          body: "Your next chapters are ready in BOARDWISE.",
        });
        sessionStorage.setItem(key, "1");
      }
    } catch {}
  }
  $("#scrim").addEventListener("click", () => {
    $("#sidebar").classList.remove("is-open");
    $("#scrim").classList.add("hidden");
  });
  $("#dialog").addEventListener("cancel", () => {
    if (!ready && !startupWarning) replace(data);
  });
  window.addEventListener("hashchange", () => {
    $("#sidebar").classList.remove("is-open");
    $("#scrim").classList.add("hidden");
    render();
    $("#main").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });
  window.addEventListener("storage", (e) => {
    if (e.key === M.KEY && e.newValue) {
      try {
        data = A.parse(e.newValue);
        raw = e.newValue;
        render();
        notice("Workspace updated in another tab.");
      } catch {
        notice(
          "Another tab saved invalid data; the current workspace was not changed.",
        );
      }
    }
  });
  F.scheduleCompleted(data);
  if (!raw) F.seedFormulas(data);
  horizon = data.ai.horizon;
  if (raw && !startupWarning) {
    const next = structuredClone(data);
    const missed = A.markMissed(next);
    if (!next.sessions.length || next.planDate !== M.day() || missed) {
      Object.assign(
        next,
        A.merge(next, A.fallback(next, next.ai.horizon), next.ai.horizon),
      );
      persist(next);
    } else persist(next);
  }
  if (!raw && !startupWarning) data = A.merge(data, A.fallback(data, 1), 1);
  render();
  if (startupWarning) notice(startupWarning);
  else if (!raw) welcome();
  setInterval(tick, 1000);
  setInterval(() => {
    if (
      ready &&
      (data.planDate !== M.day() ||
        (data.chapters.some(
          (c) =>
            c.target === A.datePlus(M.day(), -1) && c.status !== "Completed",
        ) &&
          data.ai.generatedAt.slice(0, 10) !== M.day()))
    )
      update(() => {});
    reminders();
  }, 30000);
})();
