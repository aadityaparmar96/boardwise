/* Planning, validation and protected-session reconciliation; no provider keys. */
(function (global) {
  "use strict";
  const M = global.BoardwiseModel;
  const taskTypes = ["Learning", "Revision", "Practice"];
  const statuses = ["Pending", "Completed", "Missed"];
  function commandHours(command) {
    const words = {
      one: 1,
      two: 2,
      three: 3,
      four: 4,
      five: 5,
      six: 6,
      seven: 7,
      eight: 8,
      nine: 9,
      ten: 10,
      eleven: 11,
      twelve: 12,
    };
    const match = command
      .toLowerCase()
      .match(
        /(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*hours?/,
      );
    return match ? words[match[1]] || Number(match[1]) : null;
  }
  function datePlus(date, n) {
    const d = M.dateAt(date, "12:00");
    d.setDate(d.getDate() + n);
    return M.day(d);
  }
  function minute(t) {
    return Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  }
  function time(n) {
    return `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
  }
  function normalize(data) {
    const d = structuredClone(data);
    d.chapters = d.chapters.map((c) => ({
      ...c,
      difficulty: c.difficulty || "Medium",
    }));
    d.sessions = d.sessions || [];
    d.availability = d.availability || {};
    d.ai = {
      enabled: false,
      automatic: false,
      endpoint: "",
      horizon: 1,
      lastSource: "Rule-based",
      lastMessage: "",
      generatedAt: "",
      cooldownUntil: 0,
      ...d.ai,
    };
    d.conversation = d.conversation || [];
    if (
      !Array.isArray(d.sessions) ||
      d.sessions.length > 2000 ||
      !Array.isArray(d.conversation) ||
      d.conversation.length > 100
    )
      throw new Error("Invalid study history");
    if (
      !d.chapters.every((c) =>
        ["Easy", "Medium", "Hard"].includes(c.difficulty),
      )
    )
      throw new Error("Invalid difficulty");
    if (
      typeof d.ai.endpoint !== "string" ||
      typeof d.ai.enabled !== "boolean" ||
      typeof d.ai.automatic !== "boolean" ||
      ![1, 7].includes(d.ai.horizon)
    )
      throw new Error("Invalid AI settings");
    if (
      !d.availability ||
      typeof d.availability !== "object" ||
      Array.isArray(d.availability) ||
      !Object.entries(d.availability).every(
        ([k, v]) => M.validDate(k) && Number.isFinite(v) && v >= 1 && v <= 12,
      )
    )
      throw new Error("Invalid availability");
    const ids = new Set();
    for (const s of d.sessions) {
      if (
        !s ||
        typeof s.id !== "string" ||
        ids.has(s.id) ||
        typeof s.chapterId !== "string" ||
        typeof s.subject !== "string" ||
        !M.validDate(s.date) ||
        !M.validTime(s.start) ||
        !Number.isInteger(s.minutes) ||
        s.minutes < 5 ||
        s.minutes > 720 ||
        minute(s.start) + s.minutes > 1440 ||
        !taskTypes.includes(s.type) ||
        !["High", "Medium", "Low"].includes(s.priority) ||
        !statuses.includes(s.status) ||
        (s.revisionId !== undefined &&
          (typeof s.revisionId !== "string" ||
            s.type !== "Revision" ||
            !d.revisions?.some(
              (r) => r.id === s.revisionId && r.chapterId === s.chapterId,
            ))) ||
        (s.completedAt !== undefined && !M.validDate(s.completedAt)) ||
        typeof s.reason !== "string" ||
        typeof s.locked !== "boolean" ||
        typeof s.edited !== "boolean" ||
        !["Gemini AI", "Rule-based", "Manual"].includes(s.source)
      )
        throw new Error("Invalid saved session");
      ids.add(s.id);
    }
    if (
      !d.conversation.every(
        (m) =>
          m &&
          ["user", "assistant"].includes(m.role) &&
          typeof m.text === "string" &&
          m.text.length <= 6000 &&
          typeof m.source === "string",
      )
    )
      throw new Error("Invalid assistant history");
    return global.BoardwiseFeatures ? global.BoardwiseFeatures.normalize(d) : d;
  }
  function parse(raw) {
    return normalize(M.parseData(raw));
  }
  function budget(d, date) {
    return Math.round((d.availability[date] || d.settings.dailyHours) * 60);
  }
  function protectedSession(s) {
    return s.locked || s.edited || s.status !== "Pending";
  }
  function active(d, s) {
    const c = d.chapters.find((c) => c.id === s.chapterId);
    return (
      s.status === "Pending" &&
      c &&
      (c.status !== "Completed" ||
        (s.type === "Revision" &&
          d.revisions?.some(
            (r) => r.id === s.revisionId && r.status === "Pending",
          )))
    );
  }
  function examLimit(d, chapter, date) {
    const exams = d.exams
      .filter((e) => e.subject === chapter.subject && e.date >= M.day())
      .sort(
        (a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time),
      );
    if (!exams.length)
      return d.exams.some((e) => e.subject === chapter.subject) ? 0 : 1440;
    const first = exams[0];
    return date > first.date
      ? 0
      : date === first.date
        ? minute(first.time)
        : 1440;
  }
  function validateRecommendations(
    raw,
    d,
    horizon = 1,
    startDate = M.day(),
    source = "Gemini AI",
    reserved = null,
  ) {
    if (
      !raw ||
      typeof raw.message !== "string" ||
      raw.message.length > 6000 ||
      !Array.isArray(raw.sessions) ||
      raw.sessions.length > 100
    )
      throw new Error("The planner returned an invalid response.");
    const days = Array.from({ length: horizon }, (_, i) =>
      datePlus(startDate, i),
    );
    const keep = reserved || d.sessions.filter(protectedSession);
    const used = keep.filter((s) => active(d, s));
    const accepted = [];
    for (const row of raw.sessions) {
      const c = d.chapters.find((c) => c.id === row.chapterId);
      if (
        !c ||
        (c.status === "Completed" &&
          !(
            row.type === "Revision" &&
            d.revisions?.some(
              (r) =>
                r.id === row.revisionId &&
                r.chapterId === c.id &&
                r.status === "Pending" &&
                r.date <= row.date,
            )
          )) ||
        (row.revisionId &&
          !d.revisions?.some(
            (r) =>
              r.id === row.revisionId &&
              r.chapterId === c.id &&
              r.status === "Pending",
          )) ||
        row.subject !== c.subject ||
        !days.includes(row.date) ||
        !M.validTime(row.start) ||
        !Number.isInteger(row.minutes) ||
        row.minutes < 5 ||
        row.minutes > 720 ||
        !taskTypes.includes(row.type) ||
        !["High", "Medium", "Low"].includes(row.priority) ||
        typeof row.reason !== "string" ||
        !row.reason.trim() ||
        row.reason.length > 1000
      )
        throw new Error(
          "The planner returned an invalid or completed chapter.",
        );
      const begin = minute(row.start),
        end = begin + row.minutes;
      if (end > 1440 || end > examLimit(d, c, row.date))
        throw new Error("A session is scheduled after an examination.");
      const same = [...used, ...accepted].filter((s) => s.date === row.date);
      if (
        same.reduce((n, s) => n + s.minutes, 0) + row.minutes >
        budget(d, row.date)
      )
        throw new Error("The plan exceeds available study hours.");
      if (
        same.some(
          (s) => begin < minute(s.start) + s.minutes && end > minute(s.start),
        )
      )
        throw new Error("The plan overlaps another session.");
      if (
        same.some((s) => s.chapterId === row.chapterId && s.type === row.type)
      )
        throw new Error("The plan repeats a task.");
      accepted.push({
        id: M.uid(),
        chapterId: c.id,
        ...(row.revisionId ? { revisionId: row.revisionId } : {}),
        subject: c.subject,
        date: row.date,
        start: row.start,
        minutes: row.minutes,
        type: row.type,
        priority: row.priority,
        reason: row.reason.trim(),
        source,
        status: "Pending",
        locked: false,
        edited: false,
      });
    }
    return { message: raw.message, sessions: accepted };
  }
  function merge(d, result, horizon = 1, startDate = M.day()) {
    const end = datePlus(startDate, horizon - 1);
    const keep = d.sessions.filter(
      (s) => protectedSession(s) || s.date < startDate || s.date > end,
    );
    const sessions = [...keep, ...result.sessions].sort(
      (a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start),
    );
    return {
      ...d,
      sessions,
      plan: sessions
        .filter((s) => s.date === M.day() && active(d, s))
        .map((s) => s.chapterId),
      planDate: M.day(),
      ai: {
        ...d.ai,
        lastMessage: result.message,
        lastSource: result.sessions.some((s) => s.source === "Gemini AI")
          ? "Gemini AI"
          : "Rule-based",
        generatedAt: new Date().toISOString(),
      },
    };
  }
  function fallback(d, horizon = 1, startDate = M.day(), command = "") {
    const reserved = d.sessions.filter(protectedSession),
      sessions = [];
    const seen = new Set(
      reserved
        .filter((s) => active(d, s) && s.type === "Learning")
        .map((s) => s.chapterId),
    );
    const revision = /revision|revise/i.test(command);
    const subjectFocus = d.subjects.find((s) =>
      command.toLowerCase().includes(s.name.toLowerCase()),
    );
    const candidate = d.chapters.filter(
      (c) =>
        c.status !== "Completed" ||
        d.revisions?.some(
          (r) => r.chapterId === c.id && r.status === "Pending",
        ),
    );
    const intelligence = global.BoardwiseFeatures?.weakness(d, startDate) || [];
    for (let i = 0; i < horizon; i++) {
      const date = datePlus(startDate, i);
      const occupied = reserved.filter((s) => s.date === date && active(d, s));
      let left = budget(d, date) - occupied.reduce((n, s) => n + s.minutes, 0);
      const score = (c) => {
        const e = d.exams
          .filter((e) => e.subject === c.subject && e.date >= startDate)
          .sort((a, b) => a.date.localeCompare(b.date))[0];
        return (
          (c.target && c.target < date ? 10000 : 0) +
          (e
            ? 1000 / Math.max(1, M.daysUntil(e.date, M.dateAt(date, "12:00")))
            : 0) +
          (100 -
            M.progress(d.chapters.filter((x) => x.subject === c.subject))) +
          { High: 30, Medium: 15, Low: 0 }[c.priority] +
          { Hard: 20, Medium: 10, Easy: 0 }[c.difficulty] +
          (d.sessions.some((s) => s.chapterId === c.id && s.status === "Missed")
            ? 200
            : 0) +
          (subjectFocus?.id === c.subject ? 500 : 0) +
          (intelligence.find((x) => x.chapterId === c.id)?.priority || 0) +
          (d.revisions?.some(
            (r) =>
              r.chapterId === c.id && r.status === "Pending" && r.date <= date,
          )
            ? 20000
            : 0)
        );
      };
      const ranked = [...candidate].sort(
        (a, b) => score(b) - score(a) || a.id.localeCompare(b.id),
      );
      for (let pass = 0; pass < 3 && left >= 5; pass++)
        for (const c of ranked) {
          let type =
            pass === 0 ? "Learning" : pass === 1 ? "Revision" : "Practice";
          if (revision && pass === 0) type = "Revision";
          const due = d.revisions
            ?.filter(
              (r) =>
                r.chapterId === c.id &&
                r.status === "Pending" &&
                r.date <= date &&
                !sessions.some((s) => s.revisionId === r.id) &&
                !reserved.some(
                  (s) => s.revisionId === r.id && s.status === "Pending",
                ),
            )
            .sort((a, b) => a.date.localeCompare(b.date))[0];
          if (c.status === "Completed") {
            if (pass !== 0 || !due) continue;
            type = "Revision";
          } else if (due && pass === 0) type = "Revision";
          if (type === "Learning" && seen.has(c.id)) continue;
          if (
            [...occupied, ...sessions.filter((s) => s.date === date)].some(
              (s) => s.chapterId === c.id && s.type === type,
            )
          )
            continue;
          const limit = examLimit(d, c, date);
          if (!limit) continue;
          const minutes = Math.min(
            left,
            type === "Learning" ? c.duration : type === "Revision" ? 30 : 45,
          );
          if (minutes < 5) continue;
          const slots = [
            ...occupied,
            ...sessions.filter((s) => s.date === date),
          ].sort((a, b) => a.start.localeCompare(b.start));
          let cursor = 540;
          for (const s of slots) {
            if (cursor + minutes <= minute(s.start)) break;
            if (cursor < minute(s.start) + s.minutes)
              cursor = minute(s.start) + s.minutes + 10;
          }
          if (cursor + minutes > limit) continue;
          const evidence = intelligence.find((x) => x.chapterId === c.id);
          const reason = `${due && type === "Revision" ? "Spaced revision due " + due.date + ". " : ""}${evidence?.reasons.length ? evidence.reasons.join("; ") + ". " : ""}${c.target && c.target < date ? "Overdue target. " : ""}${d.sessions.some((s) => s.chapterId === c.id && s.status === "Missed") ? "Missed task carried forward. " : ""}${c.priority} priority; ${c.difficulty.toLowerCase()} difficulty. ${type === "Learning" ? "Advance the pending syllabus." : type === "Revision" ? "Reinforce a pending topic." : "Build exam confidence with questions."}`;
          sessions.push({
            chapterId: c.id,
            ...(due && type === "Revision" ? { revisionId: due.id } : {}),
            subject: c.subject,
            date,
            start: time(cursor),
            minutes,
            type,
            priority: c.priority,
            reason,
          });
          if (type === "Learning") seen.add(c.id);
          left -= minutes;
        }
    }
    const behind = [...d.subjects].sort(
      (a, b) =>
        M.progress(d.chapters.filter((c) => c.subject === a.id)) -
        M.progress(d.chapters.filter((c) => c.subject === b.id)),
    )[0];
    const weak = intelligence.find((x) => x.reasons.length);
    const message =
      /weak|topic|prioriti[sz]e/i.test(command) && weak
        ? `Prioritise ${d.chapters.find((c) => c.id === weak.chapterId)?.name}: ${weak.reasons.join("; ")}. Confidence is self-rated; test averages use recorded scores only.`
        : /behind|prioriti[sz]e|priorit/i.test(command) && behind
          ? `${behind.name} has ${M.progress(d.chapters.filter((c) => c.subject === behind.id))}% of chapters complete. Start with overdue and high-priority topics, giving nearer exams priority.`
          : `Your ${horizon === 7 ? "seven-day" : "daily"} rule-based plan is ready. Locked and manually edited sessions are unchanged.`;
    return validateRecommendations(
      { message, sessions },
      d,
      horizon,
      startDate,
      "Rule-based",
    );
  }
  function markMissed(d, today = M.day()) {
    let changed = false;
    for (const s of d.sessions)
      if (
        s.date < today &&
        s.status === "Pending" &&
        active(d, s) &&
        !s.locked &&
        !s.edited
      ) {
        s.status = "Missed";
        changed = true;
      }
    return changed;
  }
  function snapshot(d, horizon = 1, command = "") {
    return {
      today: M.day(),
      horizon,
      command,
      subjects: d.subjects,
      exams: d.exams.map(({ id, subject, date, time }) => ({
        id,
        subject,
        date,
        time,
      })),
      chapters: d.chapters,
      settings: {
        dailyHours: d.settings.dailyHours,
        revision: d.settings.revision,
      },
      availability: d.availability,
      sessions: d.sessions.slice(-300),
      completion: d.subjects.map((s) => ({
        subject: s.id,
        percent: M.progress(d.chapters.filter((c) => c.subject === s.id)),
      })),
      conversation: d.conversation.slice(-10),
      revisions: d.revisions || [],
      revisionIntervals: d.revisionIntervals,
      focusHistory: (d.focusHistory || []).slice(-300),
      mockScores: d.mockScores || [],
      formulas: (d.formulas || []).map(
        ({ id, subject, chapterId, title, type, demo }) => ({
          id,
          subject,
          chapterId,
          title,
          type,
          demo,
        }),
      ),
      weakness: global.BoardwiseFeatures?.weakness(d),
      studyConsistency: global.BoardwiseFeatures?.consistency(d),
    };
  }
  function fingerprint(d) {
    return JSON.stringify([
      d.subjects,
      d.exams,
      d.chapters,
      d.settings.dailyHours,
      d.settings.revision,
      d.availability,
      d.sessions,
      d.revisions,
      d.focusHistory,
      d.mockScores,
      d.formulas,
    ]);
  }
  async function request(d, horizon, command, token, fetcher = global.fetch) {
    if (!d.ai.enabled || !d.ai.endpoint || !token)
      throw new Error("Gemini is not connected.");
    const url = new URL(d.ai.endpoint);
    if (
      url.protocol !== "https:" &&
      !(
        url.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(url.hostname)
      )
    )
      throw new Error("Use a secure HTTPS planner endpoint.");
    if (Date.now() < d.ai.cooldownUntil) {
      const e = new Error("Gemini is cooling down after a rate limit.");
      e.retryAfter = Math.ceil((d.ai.cooldownUntil - Date.now()) / 1000);
      throw e;
    }
    const response = await fetcher(url.href, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(snapshot(d, horizon, command)),
      credentials: "omit",
    });
    if (!response.ok) {
      const err = new Error(
        response.status === 429
          ? "Gemini quota reached. The rule-based plan remains available."
          : response.status === 401
            ? "The endpoint access token was not accepted."
            : response.status === 503
              ? "Gemini is unavailable. The rule-based plan remains available."
              : "Gemini could not create a plan. The rule-based plan remains available.",
      );
      if (response.status === 429)
        err.retryAfter = Math.max(
          60,
          Math.min(86400, Number(response.headers.get("Retry-After")) || 60),
        );
      throw err;
    }
    return validateRecommendations(await response.json(), d, horizon);
  }
  global.BoardwiseAI = {
    commandHours,
    normalize,
    parse,
    budget,
    protectedSession,
    active,
    validateRecommendations,
    merge,
    fallback,
    markMissed,
    snapshot,
    fingerprint,
    request,
    datePlus,
    minute,
    time,
    taskTypes,
  };
})(globalThis);
