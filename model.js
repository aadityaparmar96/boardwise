/* BOARDWISE browser-safe data and planning rules. */
(function (global) {
  "use strict";
  const KEY = "boardwise-v1";
  const day = (date = new Date()) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const dateAt = (date, time = "23:59") => new Date(`${date}T${time}`);
  const daysUntil = (date, now = new Date()) => {
    const target = dateAt(date);
    return Math.round(
      (Date.UTC(target.getFullYear(), target.getMonth(), target.getDate()) -
        Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) /
        86400000,
    );
  };
  const uid = () => crypto.randomUUID();
  const emptyData = () => ({
    version: 1,
    demo: false,
    profile: {
      name: "",
      class: "12",
      board: "CBSE",
      stream: "Science",
      year: String(new Date().getFullYear() + 1),
    },
    subjects: [],
    exams: [],
    events: [],
    chapters: [],
    activity: {},
    settings: { dailyHours: 4, revision: false, reminders: false },
    plan: [],
    planDate: "",
  });
  function demoData(now = new Date()) {
    const d = emptyData();
    const offset = (n) => {
      const t = new Date(now);
      t.setDate(t.getDate() + n);
      return day(t);
    };
    d.demo = true;
    d.profile.name = "Aaditya";
    d.subjects = [
      "Physics",
      "Chemistry",
      "Mathematics",
      "English",
      "Biology",
    ].map((name, color) => ({
      id: `s${color}`,
      name,
      color,
    }));
    d.exams = d.subjects.map((s, i) => ({
      id: `e${i}`,
      subject: s.id,
      date: offset([12, 18, 24, 30, 36][i] ?? 36),
      time: "10:30",
      end: "13:30",
      location: "Examination centre",
      notes: "DEMO — sample dates, not an official CBSE timetable.",
    }));
    const names = [
      [
        "Electric Charges & Fields",
        "Electrostatic Potential",
        "Current Electricity",
        "Moving Charges & Magnetism",
        "Magnetism & Matter",
        "Electromagnetic Induction",
        "Alternating Current",
        "Ray Optics",
        "Wave Optics",
        "Dual Nature of Radiation",
      ],
      [
        "Solutions",
        "Electrochemistry",
        "Chemical Kinetics",
        "The d- and f-Block Elements",
        "Coordination Compounds",
        "Haloalkanes & Haloarenes",
        "Alcohols, Phenols & Ethers",
        "Aldehydes & Ketones",
        "Amines",
        "Biomolecules",
      ],
      [
        "Relations & Functions",
        "Inverse Trigonometry",
        "Matrices",
        "Determinants",
        "Continuity & Differentiability",
        "Applications of Derivatives",
        "Integrals",
        "Differential Equations",
        "Vectors",
        "Probability",
      ],
      [
        "The Last Lesson",
        "Lost Spring",
        "Deep Water",
        "The Rattrap",
        "Indigo",
        "Poets and Pancakes",
        "The Interview",
        "Going Places",
        "My Mother at Sixty-six",
        "Keeping Quiet",
      ],
      [
        "Sexual Reproduction in Plants",
        "Human Reproduction",
        "Reproductive Health",
        "Principles of Inheritance",
        "Molecular Basis of Inheritance",
        "Evolution",
        "Human Health & Disease",
        "Microbes in Human Welfare",
        "Biotechnology",
        "Biodiversity",
      ],
    ];
    d.chapters = d.subjects.flatMap((s, i) =>
      (names[i] ?? []).map((name, j) => {
        const completed = j < ([6, 4, 7, 8, 5][i] ?? 0);
        return {
          id: `c${i}-${j}`,
          subject: s.id,
          name,
          target: offset(completed ? -5 + j : j === 4 ? -2 : j - 4),
          duration: [45, 60, 90][j % 3] ?? 60,
          priority: j % 3 === 0 ? "High" : "Medium",
          status: completed ? "Completed" : "Not Started",
          completedAt: completed ? offset(-6 + (j % 6)) : "",
          revised: completed && j < 3,
        };
      }),
    );
    for (let i = 1; i <= 6; i++)
      d.activity[offset(-i)] = [3, 2, 4, 2, 3, 1][i - 1] ?? 1;
    d.events = [
      {
        id: "v1",
        name: "Physics practical",
        type: "Practical examination",
        date: offset(5),
        time: "09:00",
        notes: "DEMO",
      },
      {
        id: "v2",
        name: "Chemistry project submission",
        type: "Project submission",
        date: offset(8),
        time: "09:00",
        notes: "DEMO",
      },
      {
        id: "v3",
        name: "Admit card release",
        type: "Admit card release",
        date: offset(9),
        time: "09:00",
        notes: "DEMO",
      },
    ];
    return d;
  }
  function progress(chapters) {
    return chapters.length
      ? Math.round(
          (chapters.filter((c) => c.status === "Completed").length /
            chapters.length) *
            100,
        )
      : 0;
  }
  function readiness(chapters, revision) {
    if (!chapters.length) return 0;
    const completion =
      chapters.filter((c) => c.status === "Completed").length / chapters.length;
    const dated = chapters.filter((c) => c.target);
    const timely = dated.length
      ? dated.filter(
          (c) =>
            c.status === "Completed" &&
            c.completedAt &&
            c.completedAt <= c.target,
        ).length / dated.length
      : completion;
    const revised = chapters.filter((c) => c.revised).length / chapters.length;
    return Math.round(
      revision
        ? completion * 60 + timely * 25 + revised * 15
        : ((completion * 60 + timely * 25) / 85) * 100,
    );
  }
  function generatePlan(data, now = new Date()) {
    const candidates = data.chapters.filter(
      (c) =>
        c.status !== "Completed" &&
        (!data.exams.some((e) => e.subject === c.subject) ||
          data.exams.some(
            (e) => e.subject === c.subject && dateAt(e.date, e.time) >= now,
          )),
    );
    const score = (c) => {
      const exam = data.exams
        .filter((e) => e.subject === c.subject && dateAt(e.date, e.time) >= now)
        .sort((a, b) => a.date.localeCompare(b.date))[0];
      const remaining = exam ? Math.max(1, daysUntil(exam.date, now)) : 365;
      return (
        (c.target && daysUntil(c.target, now) < 0 ? 1e4 : 0) +
        1000 / remaining +
        (100 - progress(data.chapters.filter((x) => x.subject === c.subject))) +
        (c.target ? 100 / Math.max(1, daysUntil(c.target, now)) : 0) +
        { High: 30, Medium: 15, Low: 0 }[c.priority]
      );
    };
    let budget = data.settings.dailyHours * 60;
    return candidates
      .sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id))
      .filter((c) => {
        if (c.duration > budget) return false;
        budget -= c.duration;
        return true;
      });
  }
  function streak(activity, now = new Date()) {
    let n = 0;
    const t = new Date(now);
    if (!activity[day(t)]) t.setDate(t.getDate() - 1);
    while (activity[day(t)]) {
      n++;
      t.setDate(t.getDate() - 1);
    }
    return n;
  }
  function warnings(data, now = new Date()) {
    const list = [];
    const exams = data.exams
      .filter((e) => dateAt(e.date, e.time) >= now)
      .sort(
        (a, b) =>
          dateAt(a.date, a.time).getTime() - dateAt(b.date, b.time).getTime(),
      );
    exams.forEach((e, i) => {
      const subject =
        data.subjects.find((s) => s.id === e.subject)?.name ?? "Subject";
      if (daysUntil(e.date, now) <= 7)
        list.push(`${subject} is within 7 days. Make time for revision.`);
      if (
        daysUntil(e.date, now) <= 14 &&
        progress(data.chapters.filter((c) => c.subject === e.subject)) < 50
      )
        list.push(
          `${subject} needs attention. Prioritise its pending chapters.`,
        );
      const next = exams[i + 1];
      if (
        next &&
        dateAt(next.date, next.time).getTime() -
          dateAt(e.date, e.time).getTime() <
          48 * 3600000
      )
        list.push(
          `${subject} and ${data.subjects.find((s) => s.id === next.subject)?.name ?? "your next exam"} are less than 48 hours apart.`,
        );
    });
    const overdue = data.chapters.filter(
      (c) =>
        c.status !== "Completed" && c.target && daysUntil(c.target, now) < 0,
    ).length;
    if (overdue)
      list.push(
        `${overdue} chapter${overdue === 1 ? " is" : "s are"} overdue. Start with these in today's plan.`,
      );
    const high = data.chapters.filter(
      (c) => c.status !== "Completed" && c.priority === "High",
    ).length;
    if (high)
      list.push(
        `${high} high-priority chapters remain. Keep them in your next study sessions.`,
      );
    return list;
  }
  function parseData(raw) {
    const d = JSON.parse(raw);
    if (!d || typeof d !== "object") throw new Error("Invalid data");
    const x = d;
    if (
      x.version !== 1 ||
      !x.profile ||
      typeof x.profile.name !== "string" ||
      !["class", "board", "stream", "year"].every(
        (k) => typeof x.profile[k] === "string",
      ) ||
      !x.settings ||
      !Number.isFinite(x.settings.dailyHours) ||
      x.settings.dailyHours < 1 ||
      x.settings.dailyHours > 12 ||
      typeof x.settings.revision !== "boolean" ||
      typeof x.settings.reminders !== "boolean" ||
      !x.activity ||
      typeof x.activity !== "object" ||
      !Object.values(x.activity).every((v) => Number.isFinite(v) && v >= 0) ||
      !Array.isArray(x.plan) ||
      typeof x.planDate !== "string"
    )
      throw new Error("Invalid BOARDWISE data");
    for (const key of ["subjects", "chapters", "exams", "events"])
      if (
        !Array.isArray(x[key]) ||
        !x[key].every((v) => v && typeof v.id === "string")
      )
        throw new Error("Invalid records");
    if (
      !x.subjects.every(
        (s) => typeof s.name === "string" && Number.isInteger(s.color),
      ) ||
      !x.chapters.every(
        (c) =>
          typeof c.name === "string" &&
          typeof c.subject === "string" &&
          typeof c.target === "string" &&
          (!c.target || validDate(c.target)) &&
          typeof c.completedAt === "string" &&
          typeof c.revised === "boolean" &&
          Number.isFinite(c.duration) &&
          c.duration > 0 &&
          ["High", "Medium", "Low"].includes(c.priority) &&
          ["Not Started", "In Progress", "Completed"].includes(c.status),
      ) ||
      !x.exams.every(
        (e) =>
          typeof e.subject === "string" &&
          validDate(e.date) &&
          validTime(e.time) &&
          typeof e.end === "string" &&
          (!e.end || (validTime(e.end) && e.end > e.time)) &&
          typeof e.location === "string" &&
          typeof e.notes === "string",
      ) ||
      !x.events.every(
        (e) =>
          typeof e.name === "string" &&
          typeof e.type === "string" &&
          validDate(e.date) &&
          validTime(e.time) &&
          typeof e.notes === "string",
      )
    )
      throw new Error("Invalid record details");
    const subjectIds = new Set(x.subjects.map((s) => s.id));
    if (
      x.chapters.some((c) => !subjectIds.has(c.subject)) ||
      x.exams.some((e) => !subjectIds.has(e.subject))
    )
      throw new Error("Unknown subject");
    for (const key of ["subjects", "chapters", "exams", "events"])
      if (new Set(x[key].map((r) => r.id)).size !== x[key].length)
        throw new Error("Duplicate records");
    return x;
  }
  const validTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  const validDate = (s) =>
    typeof s === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    !Number.isNaN(dateAt(s).getTime()) &&
    day(dateAt(s)) === s;
  const escapeICS = (s) =>
    s
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  const stamp = (d) => d.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  function calendarExport(data) {
    const rows = [
      ...data.exams.map((e) => ({
        id: e.id,
        name: `${data.demo ? "DEMO: " : ""}${data.subjects.find((s) => s.id === e.subject)?.name ?? "Subject"} examination`,
        date: e.date,
        time: e.time,
        end: e.end,
        notes: e.notes,
        location: e.location,
      })),
      ...data.events.map((e) => ({
        ...e,
        name: `${data.demo ? "DEMO: " : ""}${e.name}`,
        end: "",
        location: "",
      })),
    ];
    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//BOARDWISE//Study Calendar//EN",
      ...rows.flatMap((e) => [
        "BEGIN:VEVENT",
        `UID:${e.id}@boardwise`,
        `DTSTAMP:${stamp(new Date())}`,
        `DTSTART:${stamp(dateAt(e.date, e.time))}`,
        `DTEND:${stamp(e.end ? dateAt(e.date, e.end) : new Date(dateAt(e.date, e.time).getTime() + 3600000))}`,
        `SUMMARY:${escapeICS(e.name)}`,
        `DESCRIPTION:${escapeICS(e.notes)}`,
        `LOCATION:${escapeICS(e.location)}`,
        "END:VEVENT",
      ]),
      "END:VCALENDAR",
    ].join(`\r
`);
  }

  global.BoardwiseModel = {
    KEY,
    day,
    dateAt,
    daysUntil,
    uid,
    emptyData,
    demoData,
    progress,
    readiness,
    generatePlan,
    streak,
    warnings,
    parseData,
    validTime,
    validDate,
    calendarExport,
  };
})(globalThis);
