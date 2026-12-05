/* Vanilla JavaScript study tools, using the existing workspace renderer and writer. */
(function (g) {
  "use strict";
  g.createBoardwiseFeatureUI = function (ctx) {
    const {
      get,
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
    } = ctx;
    const M = g.BoardwiseModel,
      F = g.BoardwiseFeatures;
    let revisionFilter = "Upcoming",
      vaultSubject = "",
      vaultChapter = "",
      query = "",
      favorites = false,
      quick = false,
      quickIndex = 0,
      heatDate = M.day();
    const chapter = (id) => get().chapters.find((c) => c.id === id),
      subject = (id) => get().subjects.find((s) => s.id === id);
    const chapterOptions = (subjectId) =>
      get()
        .chapters.filter((c) => !subjectId || c.subject === subjectId)
        .map((c) => ({
          value: c.id,
          label: `${subject(c.subject)?.name} · ${c.name}`,
        }));
    const err = '<p id="feature-error" class="form-error" role="alert"></p>';
    const buttons = () =>
      `<div class="dialog-actions">${btn("Cancel", "close-dialog")}<button class="btn" type="submit">${ico("save")}Save</button></div>`;
    function dashboard() {
      const d = get(),
        s = F.consistency(d),
        due = d.revisions.filter(
          (r) => r.status === "Pending" && r.date <= M.day(),
        ).length;
      return `<section class="study-tools-band"><div class="section-title"><h2>Your study toolkit</h2><span class="muted">${s.total} focused minutes recorded</span></div><div class="tool-links">${link("Focus mode", "focus", "timer", "outline")}${link(`${due} revisions due`, "revision", "repeat-2", "outline")}${link("Chapter intelligence", "weakness", "scan-line", "outline")}${link("Formula vault", "vault", "library", "outline")}${link("Study consistency", "consistency", "grid-3x3", "outline")}</div></section>`;
    }
    function consistency() {
      const d = get(),
        s = F.consistency(d),
        days = F.heatmap(d),
        chosen = days.find((r) => r.date === heatDate);
      return (
        heading(
          "EVERY FOCUSED DAY COUNTS",
          "Study consistency",
          "A year of effort, one day at a time.",
          link("Start focusing", "focus", "timer", "primary"),
        ) +
        `<div class="stats-grid">${stat("Current streak", s.current + " days", "Completed chapters or focused study", "flame", 5)}${stat("Longest streak", s.longest + " days", "Your strongest consecutive run", "trophy", 2)}${stat("Weekly consistency", s.weekly + " / 7", "Active days in the last week", "calendar-check", 4)}${stat("Focused time", s.total + " min", "Completed planner and focus sessions", "timer", 0)}</div><section class="feature-band"><div class="section-title"><h2>Last 12 months</h2><span class="badge">${d.demo ? "DEMO WORKSPACE" : "YOUR ACTIVITY"}</span></div><div class="heatmap-scroll"><div class="heatmap-months">${[...new Set(days.map((r) => r.date.slice(0, 7)))].map((date) => `<span>${M.dateAt(date + "-01").toLocaleDateString("en-GB", { month: "short" })}</span>`).join("")}</div><div class="heatmap-grid">${'<span class="heatmap-pad"></span>'.repeat((M.dateAt(days[0].date).getDay() + 6) % 7)}${days.map((r) => `<button class="heat-cell level-${r.level} ${r.date === heatDate ? "selected" : ""}" data-action="ft-heat" data-date="${r.date}" title="${r.date}: ${r.minutes} focused minutes${r.chapters ? " · " + r.chapters + " chapters" : ""}" aria-label="${r.date}: ${r.minutes} focused minutes" aria-pressed="${r.date === heatDate}"></button>`).join("")}</div></div><div class="heatmap-footer"><p id="heat-detail" role="status">${chosen ? `${chosen.date} · ${chosen.minutes} focused minutes · ${chosen.chapters} chapters completed` : "Select a date"}</p><div class="heat-legend"><small>Less</small>${[0, 1, 2, 3, 4].map((i) => `<span class="heat-cell level-${i}"></span>`).join("")}<small>More</small></div></div><p class="fine-print">Chapter counts from older backups remain intact; study minutes are counted only from recorded sessions. ${d.demo ? "Historical sample chapter activity is demo content." : ""}</p></section>`
      );
    }
    function revisions() {
      const d = get(),
        rows = d.revisions
          .filter((r) =>
            revisionFilter === "Completed"
              ? r.status === "Completed"
              : r.status === "Pending" &&
                (revisionFilter === "Overdue"
                  ? r.date < M.day()
                  : r.date >= M.day()),
          )
          .sort((a, b) => a.date.localeCompare(b.date));
      return (
        heading(
          "RECALL, REINFORCE, REMEMBER",
          "Smart revision",
          "Keep your completed chapters fresh.",
          btn("Revision intervals", "ft-intervals", "settings") +
            btn(
              "Schedule revision",
              "ft-add-revision",
              "plus",
              "primary",
              d.chapters.length ? "" : "disabled",
            ),
        ) +
        `<div class="page-toolbar"><div class="segmented">${["Upcoming", "Overdue", "Completed"].map((v) => btn(`${v} (${d.revisions.filter((r) => (v === "Completed" ? r.status === "Completed" : r.status === "Pending" && (v === "Overdue" ? r.date < M.day() : r.date >= M.day()))).length})`, "ft-revision-filter", "", v === revisionFilter ? "secondary" : "ghost", `data-value="${v}"`)).join("")}</div><span class="muted">Intervals: ${d.revisionIntervals.join(", ")} days</span></div><div class="feature-list">${rows.map((r) => `<article class="feature-row"><div class="feature-row-main"><span class="subject-label">${esc(subject(chapter(r.chapterId)?.subject)?.name)}</span><h3>${esc(chapter(r.chapterId)?.name)}</h3><p>${r.date} · ${r.manual ? "Manually scheduled" : "Spaced repetition"}${r.date < M.day() && r.status === "Pending" ? " · Overdue" : ""}</p>${r.status === "Completed" ? `<small>${r.outcome} · Completed ${r.completedAt}</small>` : ""}</div><div class="inline-actions">${r.status === "Completed" ? '<span class="badge">COMPLETED</span>' : btn("Review", "ft-review", "circle-check", "primary", `data-id="${r.id}"`) + iconBtn("calendar-clock", "ft-reschedule", "Reschedule revision", `data-id="${r.id}"`)}</div></article>`).join("") || empty("No " + revisionFilter.toLowerCase() + " revisions", revisionFilter === "Completed" ? "" : btn("Schedule a revision", "ft-add-revision", "plus"))}</div>`
      );
    }
    function weaknesses() {
      const d = get(),
        rows = F.weakness(d),
        weak = rows.filter((r) => r.reasons.length);
      return (
        heading(
          "KNOW WHERE TO FOCUS",
          "Chapter intelligence",
          "Confidence is an estimate. Test scores are evidence.",
          btn(
            "Ask Gemini",
            "ft-ask-weak",
            "sparkles",
            "outline",
            ctx.busy() ? "disabled" : "",
          ) +
            btn(
              "Record mock score",
              "ft-score",
              "plus",
              "primary",
              d.chapters.length ? "" : "disabled",
            ),
        ) +
        `<div class="intelligence-summary"><h2>Priority topics</h2>${
          weak
            .slice(0, 3)
            .map(
              (r) =>
                `<div class="recommendation"><strong>${esc(chapter(r.chapterId)?.name)}</strong><p>${esc(r.reasons.join(" · "))}. ${r.difficult ? "Revisit the explanation, then retry a few questions." : r.score !== null && r.score < 60 ? "Review incorrect answers before your next mock." : "Schedule a short review and reassess your confidence."}</p></div>`,
            )
            .join("") || empty("No weakness signals yet")
        }<p class="fine-print">No score is estimated from confidence. Recommendations use only your saved records.</p></div><section class="feature-band"><h2>Subject overview</h2><div class="subject-performance">${d.subjects
          .map((s) => {
            const chapters = d.chapters.filter((c) => c.subject === s.id),
              rated = chapters.filter((c) => c.confidence !== null),
              scores = d.mockScores.filter((r) =>
                chapters.some((c) => c.id === r.chapterId),
              ),
              confidence = rated.length
                ? Math.round(
                    (rated.reduce((n, c) => n + c.confidence, 0) /
                      rated.length) *
                      20,
                  )
                : null,
              actual = scores.length
                ? Math.round(
                    scores.reduce((n, r) => n + (r.score / r.total) * 100, 0) /
                      scores.length,
                  )
                : null;
            return `<div class="performance-row"><h3>${esc(s.name)}</h3><div><small>Syllabus ${M.progress(chapters)}%</small>${bar(M.progress(chapters))}</div><div><small>Estimated confidence ${confidence === null ? "Not rated" : confidence + "%"} (${rated.length} rated)</small>${bar(confidence || 0)}</div><div><small>Actual mock average ${actual === null ? "No recorded scores" : actual + "%"} (${scores.length} tests)</small>${bar(actual || 0)}</div></div>`;
          })
          .join("")}</div></section><div class="feature-list">${
          rows
            .map((r) => {
              const c = chapter(r.chapterId);
              return `<article class="feature-row"><div class="feature-row-main"><span class="subject-label">${esc(subject(r.subject)?.name)} · ${c.status}</span><h3>${esc(c.name)}</h3><p>${esc(r.reasons.join(" · ") || "No weakness signals")} · ${d.revisions.filter((x) => x.chapterId === c.id && x.status === "Completed").length} revisions</p><small>Actual mock average: ${r.score === null ? "No scores recorded" : r.score + "% from " + r.scoreCount + " tests"}</small></div>${field("Estimated confidence", select("confidence", [{ value: "", label: "Not rated" }, ...Array.from({ length: 5 }, (_, i) => ({ value: i + 1, label: i + 1 + "/5" }))], c.confidence ?? "", `data-change="ft-confidence" data-id="${c.id}" aria-label="Confidence in ${esc(c.name)}"`))}</article>`;
            })
            .join("") || empty("Add chapters to see your strengths")
        }</div>${d.mockScores.length ? `<section class="feature-band"><h2>Recorded mock tests</h2>${d.mockScores.map((r) => `<div class="feature-row"><div><strong>${esc(chapter(r.chapterId)?.name)}</strong><p>${r.date} · ${r.score} / ${r.total}</p></div>${iconBtn("trash-2", "ft-delete-score", "Delete recorded score", `data-id="${r.id}"`)}</div>`).join("")}</section>` : ""}`
      );
    }
    function focus() {
      const d = get(),
        t = d.focusTimer;
      return (
        heading(
          "ONE THING. YOUR FULL ATTENTION.",
          "Focus mode",
          t
            ? `${subject(chapter(t.chapterId)?.subject)?.name} · ${chapter(t.chapterId)?.name}`
            : "Make space for a focused study session.",
          btn("Distraction-free", "ft-immersive", "maximize"),
        ) +
        `<section class="focus-stage">${
          t
            ? `<span class="badge">${t.phase.toUpperCase()} · ${t.status.toUpperCase()}</span><h2>${esc(t.goal || "Focused study")}</h2><div id="focus-countdown" class="focus-countdown" aria-label="Time remaining">00:00</div><progress id="focus-progress" max="100" value="0" aria-label="Session progress"></progress><div class="focus-controls">${btn(t.status === "Running" ? "Pause" : t.phase === "Break" ? "Start break" : "Resume", t.status === "Running" ? "ft-pause" : "ft-resume", t.status === "Running" ? "pause" : "play", "primary")}${btn("Reset", "ft-reset", "rotate-ccw")}${t.phase === "Break" ? btn("Next focus", "ft-next", "skip-forward") : ""}</div>`
            : `<form data-form="ft-focus"><div class="segmented focus-presets">${btn("25 / 5", "ft-preset", "", "secondary", 'data-work="25" data-rest="5"')}${btn("50 / 10", "ft-preset", "", "ghost", 'data-work="50" data-rest="10"')}${btn("Custom", "ft-preset", "", "ghost", 'data-work=""')}</div><div class="form-grid">${field("Focus minutes", input("work", 25, "number", 'required min="1" max="180"'))}${field("Break minutes", input("rest", 5, "number", 'required min="1" max="60"'))}</div>${field(
                "Subject",
                select(
                  "focusSubject",
                  d.subjects.map((s) => ({ value: s.id, label: s.name })),
                  d.subjects[0]?.id,
                  'data-change="ft-focus-subject" aria-label="Focus subject"',
                ),
              )}${field("Chapter", select("chapterId", chapterOptions(d.subjects[0]?.id), null, 'required aria-label="Focus chapter"'))}${field("Study goal", input("goal", "", "text", 'required maxlength="500" placeholder="Solve ten practice questions"'))}${err}<button class="btn primary" type="submit" ${d.chapters.length ? "" : "disabled"}>${ico("play")}Start focus</button></form>`
        }</section><section class="feature-band"><div class="section-title"><h2>Focus history</h2><span class="badge">${d.focusHistory.reduce((n, r) => n + r.minutes, 0)} MINUTES</span></div>${
          d.focusHistory
            .slice()
            .reverse()
            .slice(0, 50)
            .map(
              (r) =>
                `<div class="feature-row"><div><strong>${esc(chapter(r.chapterId)?.name)}</strong><p>${esc(r.goal)}</p><small>${r.date} · ${esc(subject(chapter(r.chapterId)?.subject)?.name)}</small></div><strong>${r.minutes} min</strong></div>`,
            )
            .join("") || empty("Your first focused session starts here")
        }</section>`
      );
    }
    function filteredVault() {
      return get().formulas.filter(
        (r) =>
          (!vaultSubject || r.subject === vaultSubject) &&
          (!vaultChapter || r.chapterId === vaultChapter) &&
          (!favorites || r.favorite) &&
          (!query ||
            `${r.title} ${r.content} ${chapter(r.chapterId)?.name || ""}`
              .toLowerCase()
              .includes(query.toLowerCase())),
      );
    }
    function vault() {
      const rows = filteredVault(),
        r = rows[quickIndex % Math.max(1, rows.length)];
      return (
        heading(
          "YOUR KNOWLEDGE, ALWAYS WITHIN REACH",
          "Formula vault",
          "Equations, definitions and the notes worth keeping.",
          btn(
            quick ? "All entries" : "Quick revision",
            "ft-quick",
            "panels-top-left",
          ) +
            btn("Add demo formulas", "ft-vault-demo", "flask-conical") +
            btn(
              "Add entry",
              "ft-add-formula",
              "plus",
              "primary",
              get().subjects.length ? "" : "disabled",
            ),
        ) +
        `<div class="vault-filters">${field("Search", input("search", query, "search", 'data-input="ft-search" aria-label="Search formulas" placeholder="Search your vault"'))}${field("Subject", select("vaultSubject", [{ value: "", label: "All subjects" }, ...get().subjects.map((s) => ({ value: s.id, label: s.name }))], vaultSubject, 'data-change="ft-vault-subject" aria-label="Filter formula subject"'))}${field("Chapter", select("vaultChapter", [{ value: "", label: "All chapters" }, ...chapterOptions(vaultSubject)], vaultChapter, 'data-change="ft-vault-chapter" aria-label="Filter formula chapter"'))}${btn("Favorites", "ft-favorites", "star", favorites ? "secondary" : "outline", `aria-pressed="${favorites}"`)}</div>${quick && r ? `<section class="quick-revision"><span class="badge">${(quickIndex % rows.length) + 1} / ${rows.length}</span>${formulaCard(r, true)}<div class="focus-controls">${iconBtn("chevron-left", "ft-quick-prev", "Previous formula")}${iconBtn("chevron-right", "ft-quick-next", "Next formula")}</div></section>` : `<div class="vault-grid">${rows.map((r) => formulaCard(r)).join("") || empty("No matching entries", btn("Add an entry", "ft-add-formula", "plus"))}</div>`}`
      );
    }
    function formulaCard(r, unframed = false) {
      return `<article class="formula-entry ${unframed ? "unframed" : ""}"><div class="section-title"><span class="subject-label">${esc(subject(r.subject)?.name)}${r.chapterId ? " · " + esc(chapter(r.chapterId)?.name) : ""}</span>${iconBtn("star", "ft-favorite", r.favorite ? "Unfavorite entry" : "Favorite entry", `data-id="${r.id}" aria-pressed="${r.favorite}"`)}</div><h3>${esc(r.title)}</h3><div class="formula-content ${r.type === "Equation" ? "math-content" : ""}" ${r.type === "Equation" ? `data-formula="${esc(r.content)}"` : ""}>${esc(r.content)}</div><div class="section-title"><span class="badge">${r.demo ? "DEMO · " : ""}${r.type}</span><div class="inline-actions">${iconBtn("pencil", "ft-edit-formula", "Edit entry", `data-id="${r.id}"`)}${iconBtn("trash-2", "ft-delete-formula", "Delete entry", `data-id="${r.id}"`)}</div></div></article>`;
    }
    function formulaDialog(id = "") {
      const r = get().formulas.find((r) => r.id === id) || {
        subject: get().subjects[0]?.id,
        chapterId: "",
        title: "",
        type: "Equation",
        content: "",
        favorite: false,
      };
      openDialog(
        id ? "Edit vault entry" : "Add vault entry",
        `<form data-form="ft-formula" data-id="${id}">${field("Title", input("title", r.title, "text", 'required maxlength="150"'))}${field(
          "Subject",
          select(
            "subject",
            get().subjects.map((s) => ({ value: s.id, label: s.name })),
            r.subject,
            'data-change="ft-formula-subject" required',
          ),
        )}${field("Chapter", select("chapterId", [{ value: "", label: "General / no chapter" }, ...chapterOptions(r.subject)], r.chapterId, 'aria-label="Formula chapter"'))}${field("Entry type", select("type", ["Equation", "Definition", "Note"], r.type))}${field("Equation (LaTeX), definition or note", `<textarea name="content" required maxlength="5000" rows="4">${esc(r.content)}</textarea>`)}<label class="revision-check"><input type="checkbox" name="favorite" ${r.favorite ? "checked" : ""}>Favorite</label>${err}${buttons()}</form>`,
      );
    }
    function revisionDialog(id = "") {
      const r = get().revisions.find((r) => r.id === id);
      openDialog(
        r ? "Reschedule revision" : "Schedule revision",
        `<form data-form="ft-revision" data-id="${id}">${r ? `<h3>${esc(chapter(r.chapterId)?.name)}</h3>` : field("Chapter", select("chapterId", chapterOptions(), null, "required"))}${field("Revision date", input("date", r?.date || M.day(), "date", "required"))}${err}${buttons()}</form>`,
      );
    }
    function afterRender() {
      document.body.classList.toggle("focus-page", location.hash === "#focus");
      document.querySelectorAll("[data-formula]").forEach((el) => {
        if (g.katex)
          g.katex.render(el.dataset.formula, el, {
            throwOnError: false,
            trust: false,
            displayMode: true,
            strict: "ignore",
          });
      });
      tick();
    }
    function tick() {
      const t = get().focusTimer;
      if (!t) return;
      const remaining =
        t.status === "Running"
          ? Math.max(0, t.deadline - Date.now())
          : t.remaining;
      if (t.status === "Running" && remaining <= 0) {
        if (t.phase === "Focus") {
          const ok = update((d) => F.completeFocus(d), true);
          if (ok)
            notice("Focus complete. Your minutes and heatmap are updated.");
        } else
          update((d) => {
            if (d.focusTimer) {
              d.focusTimer.phase = "Focus";
              d.focusTimer.id = M.uid();
              d.focusTimer.status = "Paused";
              d.focusTimer.remaining = d.focusTimer.work * 60000;
              d.focusTimer.deadline = 0;
            }
          }, false);
        return;
      }
      const el = document.querySelector("#focus-countdown");
      if (el) {
        const seconds = Math.ceil(remaining / 1000);
        el.textContent = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
        document.querySelector("#focus-progress").value =
          100 -
          (remaining / ((t.phase === "Focus" ? t.work : t.rest) * 60000)) * 100;
      }
    }
    let ticking = false;
    setInterval(() => {
      if (ticking) return;
      ticking = true;
      try {
        tick();
      } finally {
        ticking = false;
      }
    }, 250);
    document.addEventListener("click", (e) => {
      const el = e.target.closest('[data-action^="ft-"]');
      if (!el) return;
      const a = el.dataset.action,
        id = el.dataset.id;
      try {
        if (a === "ft-heat") {
          heatDate = el.dataset.date;
          render();
        } else if (a === "ft-revision-filter") {
          revisionFilter = el.dataset.value;
          render();
        } else if (a === "ft-add-revision") revisionDialog();
        else if (a === "ft-reschedule") revisionDialog(id);
        else if (a === "ft-review") {
          const r = get().revisions.find((r) => r.id === id);
          if (r?.status === "Pending")
            openDialog(
              "How did your revision feel?",
              `<h3>${esc(chapter(r.chapterId)?.name)}</h3><div class="review-outcomes">${["Easy", "Moderate", "Difficult"].map((v) => btn(v, "ft-outcome", v === "Easy" ? "smile" : v === "Moderate" ? "meh" : "frown", "outline", `data-id="${id}" data-outcome="${v}"`)).join("")}</div>`,
            );
        } else if (a === "ft-outcome") {
          if (update((d) => F.revisionOutcome(d, id, el.dataset.outcome))) {
            closeDialog();
            notice(
              "Revision recorded. Confidence and the next review are updated.",
            );
          }
        } else if (a === "ft-intervals")
          openDialog(
            "Revision intervals",
            `<form data-form="ft-intervals">${field("Days after chapter completion", input("intervals", get().revisionIntervals.join(", "), "text", "required"))}<p class="fine-print">New completed chapters use these intervals. Existing reviews and manual dates stay unchanged.</p>${err}${buttons()}</form>`,
          );
        else if (a === "ft-score")
          openDialog(
            "Record an actual mock-test score",
            `<form data-form="ft-score">${field("Chapter", select("chapterId", chapterOptions(), null, "required"))}<div class="form-grid">${field("Marks earned", input("score", "", "number", 'required min="0" step="0.5"'))}${field("Total marks", input("total", 100, "number", 'required min="0.5" step="0.5"'))}</div>${field("Test date", input("date", M.day(), "date", `required max="${M.day()}"`))}${err}${buttons()}</form>`,
          );
        else if (a === "ft-delete-score")
          ctx.confirm("Delete this recorded score?", () =>
            update((d) => {
              d.mockScores = d.mockScores.filter((r) => r.id !== id);
            }),
          );
        else if (a === "ft-ask-weak") {
          location.hash = "planner";
          ctx.generate(
            1,
            "Which weak topics should I prioritise based on recorded data?",
            false,
            true,
          );
        } else if (a === "ft-immersive") {
          document.body.classList.toggle("immersive");
          el.innerHTML =
            ico(
              document.body.classList.contains("immersive")
                ? "minimize"
                : "maximize",
            ) +
            (document.body.classList.contains("immersive")
              ? "Exit focus view"
              : "Distraction-free");
          g.lucide?.createIcons();
        } else if (a === "ft-preset") {
          const form = el.closest("form");
          if (el.dataset.work) {
            form.elements.work.value = el.dataset.work;
            form.elements.rest.value = el.dataset.rest;
          }
          form.querySelectorAll('[data-action="ft-preset"]').forEach((b) => {
            b.classList.toggle("secondary", b === el);
            b.classList.toggle("ghost", b !== el);
          });
          form.elements.work.focus();
        } else if (a === "ft-pause")
          update((d) => {
            const t = d.focusTimer;
            if (t && t.status === "Running") {
              t.remaining = Math.max(0, t.deadline - Date.now());
              t.status = "Paused";
              t.deadline = 0;
            }
          }, false);
        else if (a === "ft-resume")
          update((d) => {
            const t = d.focusTimer;
            if (t) {
              t.deadline = Date.now() + t.remaining;
              t.status = "Running";
            }
          }, false);
        else if (a === "ft-reset")
          ctx.confirm(
            "Reset this timer? Unfinished minutes will not be recorded.",
            () =>
              update((d) => {
                d.focusTimer = null;
              }, false),
          );
        else if (a === "ft-next")
          update((d) => {
            const t = d.focusTimer;
            if (t) {
              t.id = M.uid();
              t.phase = "Focus";
              t.remaining = t.work * 60000;
              t.deadline = Date.now() + t.remaining;
              t.status = "Running";
            }
          }, false);
        else if (a === "ft-vault-demo") update((d) => F.seedFormulas(d), false);
        else if (a === "ft-add-formula") formulaDialog();
        else if (a === "ft-edit-formula") formulaDialog(id);
        else if (a === "ft-favorite")
          update((d) => {
            const r = d.formulas.find((r) => r.id === id);
            if (r) r.favorite = !r.favorite;
          }, false);
        else if (a === "ft-delete-formula")
          ctx.confirm("Delete this vault entry?", () =>
            update((d) => {
              d.formulas = d.formulas.filter((r) => r.id !== id);
            }, false),
          );
        else if (a === "ft-favorites") {
          favorites = !favorites;
          quickIndex = 0;
          render();
        } else if (a === "ft-quick") {
          quick = !quick;
          quickIndex = 0;
          render();
        } else if (a === "ft-quick-next") {
          quickIndex++;
          render();
        } else if (a === "ft-quick-prev") {
          quickIndex =
            (quickIndex + Math.max(1, filteredVault().length) - 1) %
            Math.max(1, filteredVault().length);
          render();
        }
      } catch (error) {
        notice(error.message || "Unable to save this change.");
      }
    });
    document.addEventListener("change", (e) => {
      const el = e.target,
        a = el.dataset.change;
      try {
        if (a === "ft-confidence")
          update((d) => {
            const c = d.chapters.find((c) => c.id === el.dataset.id);
            if (c) c.confidence = el.value ? Number(el.value) : null;
          });
        else if (a === "ft-vault-subject") {
          vaultSubject = el.value;
          vaultChapter = "";
          quickIndex = 0;
          render();
        } else if (a === "ft-vault-chapter") {
          vaultChapter = el.value;
          quickIndex = 0;
          render();
        } else if (a === "ft-focus-subject" || a === "ft-formula-subject") {
          const target = el.form.elements.chapterId;
          target.innerHTML =
            (a === "ft-formula-subject"
              ? '<option value="">General / no chapter</option>'
              : "") +
            chapterOptions(el.value)
              .map(
                (c) =>
                  `<option value="${esc(c.value)}">${esc(c.label)}</option>`,
              )
              .join("");
        }
      } catch (error) {
        notice(error.message);
      }
    });
    document.addEventListener("input", (e) => {
      if (e.target.dataset.input === "ft-search") {
        query = e.target.value;
        quickIndex = 0;
        const pos = e.target.selectionStart;
        render();
        const el = document.querySelector('[data-input="ft-search"]');
        el?.focus();
        try {
          el?.setSelectionRange(pos, pos);
        } catch {}
      }
    });
    document.addEventListener("submit", (e) => {
      const form = e.target,
        kind = form.dataset.form;
      if (!kind?.startsWith("ft-")) return;
      e.preventDefault();
      const v = Object.fromEntries(new FormData(form)),
        id = form.dataset.id;
      try {
        let ok = false;
        if (kind === "ft-intervals") {
          const n = v.intervals.split(",").map((x) => Number(x.trim()));
          ok = update((d) => {
            d.revisionIntervals = n;
          });
        } else if (kind === "ft-revision") {
          if (!M.validDate(v.date)) throw Error("Choose a valid date.");
          ok = update((d) => {
            if (id) {
              const r = d.revisions.find((r) => r.id === id);
              if (!r || r.status === "Completed")
                throw Error("Completed revisions cannot be changed.");
              r.date = v.date;
              r.manual = true;
              d.sessions = d.sessions.filter(
                (s) =>
                  s.revisionId !== id ||
                  s.locked ||
                  s.edited ||
                  s.status !== "Pending",
              );
            } else {
              if (!chapter(v.chapterId)) throw Error("Choose a chapter.");
              d.revisions.push({
                id: M.uid(),
                chapterId: v.chapterId,
                date: v.date,
                step: 0,
                status: "Pending",
                manual: true,
                outcome: "",
                completedAt: "",
              });
            }
          });
        } else if (kind === "ft-score") {
          const score = Number(v.score),
            total = Number(v.total);
          if (
            !Number.isFinite(score) ||
            !Number.isFinite(total) ||
            total <= 0 ||
            score < 0 ||
            score > total
          )
            throw Error("Marks must be between zero and the total.");
          if (!M.validDate(v.date) || v.date > M.day())
            throw Error("Choose today or a past test date.");
          ok = update((d) =>
            d.mockScores.push({
              id: M.uid(),
              chapterId: v.chapterId,
              date: v.date,
              score,
              total,
            }),
          );
        } else if (kind === "ft-focus") {
          const work = Number(v.work),
            rest = Number(v.rest);
          if (
            !Number.isInteger(work) ||
            work < 1 ||
            work > 180 ||
            !Number.isInteger(rest) ||
            rest < 1 ||
            rest > 60
          )
            throw Error("Focus must be 1–180 minutes; breaks 1–60 minutes.");
          if (!chapter(v.chapterId) || !v.goal.trim())
            throw Error("Select a chapter and enter a study goal.");
          ok = update((d) => {
            if (d.focusTimer) throw Error("A timer is already active.");
            d.focusTimer = {
              id: M.uid(),
              chapterId: v.chapterId,
              goal: v.goal.trim(),
              work,
              rest,
              phase: "Focus",
              status: "Running",
              remaining: work * 60000,
              deadline: Date.now() + work * 60000,
            };
          }, false);
        } else if (kind === "ft-formula") {
          if (!v.title.trim() || !v.content.trim())
            throw Error("Enter a title and content.");
          const old = get().formulas.find((r) => r.id === id);
          const row = {
            id: id || M.uid(),
            title: v.title.trim(),
            subject: v.subject,
            chapterId: v.chapterId,
            type: v.type,
            content: v.content.trim(),
            favorite: v.favorite === "on",
            demo: old?.demo || false,
          };
          ok = update((d) => {
            d.formulas = id
              ? d.formulas.map((r) => (r.id === id ? row : r))
              : [...d.formulas, row];
          }, false);
        }
        if (ok) {
          closeDialog();
          notice(
            kind === "ft-focus" ? "Focus started." : "Saved on this device.",
          );
        }
      } catch (error) {
        const el = form.querySelector("#feature-error");
        if (el) el.textContent = error.message;
        else notice(error.message);
      }
    });
    return {
      dashboard,
      consistency,
      revisions,
      weaknesses,
      focus,
      vault,
      afterRender,
      review: (id) => {
        const r = get().revisions.find((r) => r.id === id);
        if (r)
          openDialog(
            "How did your revision feel?",
            `<h3>${esc(chapter(r.chapterId)?.name)}</h3><div class="review-outcomes">${["Easy", "Moderate", "Difficult"].map((v) => btn(v, "ft-outcome", "", "outline", `data-id="${id}" data-outcome="${v}"`)).join("")}</div>`,
          );
      },
    };
  };
})(globalThis);
