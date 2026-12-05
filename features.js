/* Shared browser-safe rules for the HTML edition's study tools. */
(function (g) {
  "use strict";
  const M = g.BoardwiseModel;
  const plus = (date, n) => {
    const d = M.dateAt(date, "12:00");
    d.setDate(d.getDate() + n);
    return M.day(d);
  };
  const intervals = [1, 3, 7, 14, 30];
  function normalize(d) {
    d.revisionIntervals = d.revisionIntervals ?? [...intervals];
    d.revisions = d.revisions ?? [];
    d.focusHistory = d.focusHistory ?? [];
    d.mockScores = d.mockScores ?? [];
    d.formulas = d.formulas ?? [];
    d.focusTimer = d.focusTimer ?? null;
    d.chapters = d.chapters.map((c) => ({
      ...c,
      confidence: c.confidence ?? null,
    }));
    if (
      !Array.isArray(d.revisionIntervals) ||
      !d.revisionIntervals.length ||
      d.revisionIntervals.length > 12 ||
      !d.revisionIntervals.every(
        (n, i, a) =>
          Number.isInteger(n) &&
          n >= 1 &&
          n <= 365 &&
          (i === 0 || n > a[i - 1]),
      )
    )
      throw Error("Use increasing revision intervals from 1 to 365 days.");
    for (const k of ["revisions", "focusHistory", "mockScores", "formulas"])
      if (
        !Array.isArray(d[k]) ||
        d[k].length > 10000 ||
        new Set(d[k].map((r) => r?.id)).size !== d[k].length
      )
        throw Error("Invalid " + k);
    if (
      !d.chapters.every(
        (c) =>
          c.confidence === null ||
          (Number.isInteger(c.confidence) &&
            c.confidence >= 1 &&
            c.confidence <= 5),
      )
    )
      throw Error("Invalid chapter confidence");
    const chapter = (id) => d.chapters.some((c) => c.id === id);
    if (
      !d.revisions.every(
        (r) =>
          r &&
          typeof r.id === "string" &&
          chapter(r.chapterId) &&
          M.validDate(r.date) &&
          ["Pending", "Completed"].includes(r.status) &&
          typeof r.manual === "boolean" &&
          Number.isInteger(r.step) &&
          r.step >= 0 &&
          typeof r.completedAt === "string" &&
          (!r.completedAt || M.validDate(r.completedAt)) &&
          ["", "Easy", "Moderate", "Difficult"].includes(r.outcome),
      )
    )
      throw Error("Invalid revision");
    if (
      !d.focusHistory.every(
        (r) =>
          r &&
          typeof r.id === "string" &&
          M.validDate(r.date) &&
          typeof r.goal === "string" &&
          r.goal.length <= 500 &&
          chapter(r.chapterId) &&
          Number.isInteger(r.minutes) &&
          r.minutes >= 1 &&
          r.minutes <= 180,
      )
    )
      throw Error("Invalid focus history");
    if (
      !d.mockScores.every(
        (r) =>
          r &&
          typeof r.id === "string" &&
          chapter(r.chapterId) &&
          M.validDate(r.date) &&
          Number.isFinite(r.score) &&
          Number.isFinite(r.total) &&
          r.total > 0 &&
          r.score >= 0 &&
          r.score <= r.total,
      )
    )
      throw Error("Invalid actual test score");
    if (
      !d.formulas.every(
        (r) =>
          r &&
          typeof r.id === "string" &&
          typeof r.title === "string" &&
          r.title.trim() &&
          r.title.length <= 150 &&
          typeof r.content === "string" &&
          r.content.length <= 5000 &&
          ["Equation", "Definition", "Note"].includes(r.type) &&
          typeof r.favorite === "boolean" &&
          typeof r.demo === "boolean" &&
          d.subjects.some((s) => s.id === r.subject) &&
          (!r.chapterId ||
            d.chapters.some(
              (c) => c.id === r.chapterId && c.subject === r.subject,
            )),
      )
    )
      throw Error("Invalid vault entry");
    if (d.focusTimer) {
      const t = d.focusTimer;
      if (
        !chapter(t.chapterId) ||
        typeof t.goal !== "string" ||
        t.goal.length > 500 ||
        !["Focus", "Break"].includes(t.phase) ||
        !["Running", "Paused"].includes(t.status) ||
        !Number.isFinite(t.deadline) ||
        !Number.isFinite(t.remaining) ||
        t.remaining < 0 ||
        t.remaining > 10800000 ||
        !Number.isInteger(t.work) ||
        t.work < 1 ||
        t.work > 180 ||
        !Number.isInteger(t.rest) ||
        t.rest < 1 ||
        t.rest > 60 ||
        typeof t.id !== "string"
      )
        throw Error("Invalid focus timer");
    }
    return d;
  }
  function scheduleCompleted(d, today = M.day()) {
    for (const c of d.chapters.filter((c) => c.status === "Completed")) {
      if (d.revisions.some((r) => r.chapterId === c.id)) continue;
      const base = M.validDate(c.completedAt) ? c.completedAt : today;
      d.revisionIntervals.forEach((n, step) =>
        d.revisions.push({
          id: "revision-" + c.id + "-" + step,
          chapterId: c.id,
          date: plus(base, n),
          step,
          status: "Pending",
          manual: false,
          outcome: "",
          completedAt: "",
        }),
      );
    }
    return d;
  }
  function revisionOutcome(d, id, outcome, today = M.day()) {
    if (!["Easy", "Moderate", "Difficult"].includes(outcome))
      throw Error("Select a revision outcome.");
    const r = d.revisions.find((r) => r.id === id);
    if (!r || r.status === "Completed") return false;
    r.status = "Completed";
    r.outcome = outcome;
    r.completedAt = today;
    const c = d.chapters.find((c) => c.id === r.chapterId);
    if (c) {
      c.revised = true;
      c.confidence = Math.max(
        1,
        Math.min(
          5,
          (c.confidence ?? 3) +
            { Easy: 1, Moderate: 0, Difficult: -1 }[outcome],
        ),
      );
    }
    const future = d.revisions
      .filter(
        (x) =>
          x.chapterId === r.chapterId &&
          x.status === "Pending" &&
          !x.manual &&
          !d.sessions.some(
            (s) => s.revisionId === x.id && (s.locked || s.edited),
          ),
      )
      .sort((a, b) => a.step - b.step);
    if (outcome === "Difficult") {
      if (future[0]) future[0].date = plus(today, 1);
      else
        d.revisions.push({
          id: M.uid(),
          chapterId: r.chapterId,
          date: plus(today, 1),
          step: r.step + 1,
          status: "Pending",
          manual: false,
          outcome: "",
          completedAt: "",
        });
    } else if (future[0])
      future[0].date = plus(
        today,
        outcome === "Easy"
          ? (d.revisionIntervals[
              Math.min(r.step + 1, d.revisionIntervals.length - 1)
            ] ?? 30)
          : (d.revisionIntervals[
              Math.min(r.step, d.revisionIntervals.length - 1)
            ] ?? 14),
      );
    for (const s of d.sessions.filter(
      (s) => s.revisionId === id && s.status === "Pending",
    )) {
      s.status = "Completed";
      s.completedAt = today;
    }
    return true;
  }
  function minutesByDay(d) {
    const result = {};
    const add = (date, n) => (result[date] = (result[date] || 0) + n);
    for (const s of d.sessions ?? [])
      if (s.status === "Completed") add(s.completedAt || s.date, s.minutes);
    for (const s of d.focusHistory) add(s.date, s.minutes);
    return result;
  }
  function consistency(d, today = M.day()) {
    const minutes = minutesByDay(d),
      activity = { ...d.activity };
    for (const [date, n] of Object.entries(minutes))
      if (n > 0) activity[date] = 1;
    const dates = Object.keys(activity)
      .filter((date) => activity[date] > 0 && date <= today)
      .sort();
    let longest = 0,
      run = 0,
      previous = "";
    for (const date of dates) {
      run = previous && plus(previous, 1) === date ? run + 1 : 1;
      longest = Math.max(longest, run);
      previous = date;
    }
    const week = Array.from({ length: 7 }, (_, i) => plus(today, i - 6));
    return {
      minutes,
      current: M.streak(activity, M.dateAt(today, "12:00")),
      longest,
      weekly: week.filter((date) => activity[date] > 0).length,
      total: Object.values(minutes).reduce((a, b) => a + b, 0),
    };
  }
  function heatmap(d, today = M.day()) {
    const start = M.dateAt(today, "12:00");
    start.setFullYear(start.getFullYear() - 1);
    start.setDate(start.getDate() + 1);
    const stats = consistency(d, today),
      rows = [];
    let date = M.day(start);
    while (date <= today) {
      const minutes = stats.minutes[date] || 0;
      rows.push({
        date,
        minutes,
        chapters: d.activity[date] || 0,
        level:
          minutes === 0
            ? 0
            : minutes < 30
              ? 1
              : minutes < 60
                ? 2
                : minutes < 120
                  ? 3
                  : 4,
      });
      date = plus(date, 1);
    }
    return rows;
  }
  function weakness(d, today = M.day()) {
    return d.chapters
      .map((c) => {
        const history = d.revisions.filter(
          (r) => r.chapterId === c.id && r.status === "Completed",
        );
        const scores = d.mockScores.filter((r) => r.chapterId === c.id);
        const score = scores.length
          ? Math.round(
              scores.reduce((n, s) => n + (s.score / s.total) * 100, 0) /
                scores.length,
            )
          : null;
        const difficult = history.filter(
          (r) => r.outcome === "Difficult",
        ).length;
        const studyDates = [
          c.completedAt,
          ...history.map((r) => r.completedAt),
          ...d.focusHistory
            .filter((r) => r.chapterId === c.id)
            .map((r) => r.date),
          ...(d.sessions || [])
            .filter((r) => r.chapterId === c.id && r.status === "Completed")
            .map((r) => r.completedAt || r.date),
        ]
          .filter(Boolean)
          .sort();
        const last = studyDates.at(-1) || "";
        const neglected = last
          ? M.daysUntil(last, M.dateAt(today, "12:00")) <= -14
          : !c.target || c.target < today;
        const reasons = [];
        if (c.confidence !== null && c.confidence <= 2)
          reasons.push("Self-rated confidence " + c.confidence + "/5");
        if (score !== null && score < 60)
          reasons.push("Recorded mock-test average " + score + "%");
        if (difficult >= 2) reasons.push(difficult + " difficult revisions");
        if (neglected)
          reasons.push(
            last ? "No recorded study in 14 days" : "No recent study recorded",
          );
        return {
          chapterId: c.id,
          subject: c.subject,
          confidence: c.confidence,
          score,
          scoreCount: scores.length,
          difficult,
          neglected,
          last,
          reasons,
          priority: reasons.length * 100 + (score === null ? 0 : 100 - score),
        };
      })
      .sort((a, b) => b.priority - a.priority);
  }
  function completeFocus(d, today = M.day()) {
    const t = d.focusTimer;
    if (!t || t.phase !== "Focus") return false;
    if (!d.focusHistory.some((s) => s.id === t.id))
      d.focusHistory.push({
        id: t.id,
        chapterId: t.chapterId,
        date: today,
        minutes: t.work,
        goal: t.goal,
      });
    d.focusTimer = {
      ...t,
      id: M.uid(),
      phase: "Break",
      remaining: t.rest * 60000,
      deadline: 0,
      status: "Paused",
    };
    return true;
  }
  function seedFormulas(d) {
    const samples = [
      ["Physics", "Coulomb's law", "F = k \\frac{q_1 q_2}{r^2}"],
      ["Chemistry", "Molarity", "M = \\frac{n}{V}"],
      ["Mathematics", "Derivative of a power", "\\frac{d}{dx}x^n = nx^{n-1}"],
    ];
    for (const [name, title, content] of samples) {
      const s = d.subjects.find(
        (s) => s.name.toLowerCase() === name.toLowerCase(),
      );
      if (s && !d.formulas.some((r) => r.demo && r.title === title))
        d.formulas.push({
          id: M.uid(),
          subject: s.id,
          chapterId: "",
          title,
          content,
          type: "Equation",
          favorite: false,
          demo: true,
        });
    }
  }
  g.BoardwiseFeatures = {
    normalize,
    scheduleCompleted,
    revisionOutcome,
    minutesByDay,
    consistency,
    heatmap,
    weakness,
    completeFocus,
    seedFormulas,
    plus,
    intervals,
  };
})(globalThis);
