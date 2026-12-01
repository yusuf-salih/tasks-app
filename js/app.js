/* ============================================================
   مهامي — منطق التطبيق
   JavaScript خالص، بدون أي مكتبات خارجية.
   البيانات تُحفظ محليًا في localStorage.
   ============================================================ */

(() => {
  "use strict";

  const STORAGE_KEY = "mahami.tasks.v1";
  const THEME_KEY = "mahami.theme";

  /** @type {{id:string,title:string,priority:'low'|'medium'|'high',due:string,done:boolean,createdAt:number}[]} */
  let tasks = loadTasks();
  let filter = "all";
  let query = "";

  const PRIORITY_LABEL = { high: "عالية", medium: "متوسطة", low: "منخفضة" };
  const PRIORITY_WEIGHT = { high: 0, medium: 1, low: 2 };

  // ---------- عناصر الصفحة ----------
  const $ = (sel) => document.querySelector(sel);

  const els = {
    form: $("#task-form"),
    input: $("#task-input"),
    priority: $("#task-priority"),
    due: $("#task-due"),
    list: $("#task-list"),
    empty: $("#empty-state"),
    emptyEmoji: $("#empty-emoji"),
    emptyTitle: $("#empty-title"),
    emptyText: $("#empty-text"),
    statTotal: $("#stat-total"),
    statActive: $("#stat-active"),
    statDone: $("#stat-done"),
    progress: $("#progress"),
    progressFill: $("#progress-fill"),
    progressLabel: $("#progress-label"),
    filters: document.querySelectorAll(".filter"),
    search: $("#search-input"),
    themeToggle: $("#theme-toggle"),
    toast: $("#toast"),
    toastText: $("#toast-text"),
    toastAction: $("#toast-action"),
  };

  // ---------- التخزين ----------
  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const data = JSON.parse(raw);
      if (!Array.isArray(data)) return [];
      return data.filter(isValidTask).map((t) => ({
        id: String(t.id),
        title: String(t.title).slice(0, 140),
        priority: ["low", "medium", "high"].includes(t.priority) ? t.priority : "medium",
        due: typeof t.due === "string" ? t.due : "",
        done: Boolean(t.done),
        createdAt: Number(t.createdAt) || Date.now(),
      }));
    } catch {
      return [];
    }
  }

  function isValidTask(t) {
    return t && typeof t === "object" && typeof t.title === "string" && t.title.trim() !== "";
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      showToast("تعذّر حفظ البيانات في هذا المتصفح");
    }
  }

  // ---------- أدوات مساعدة ----------
  const uid = () =>
    Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  function todayStamp() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  function dueInfo(due) {
    if (!due) return null;
    const d = new Date(due + "T00:00:00");
    if (Number.isNaN(d.getTime())) return null;
    const diff = Math.round((d.getTime() - todayStamp()) / 86400000);
    let state = "";
    if (diff < 0) state = "is-overdue";
    else if (diff === 0) state = "is-today";
    const label = d.toLocaleDateString("ar", { day: "numeric", month: "short" });
    return { state, label, diff };
  }

  function visibleTasks() {
    const q = query.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (filter === "active" && t.done) return false;
        if (filter === "done" && !t.done) return false;
        if (q && !t.title.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        if (PRIORITY_WEIGHT[a.priority] !== PRIORITY_WEIGHT[b.priority]) {
          return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        }
        if (a.due !== b.due) {
          if (!a.due) return 1;
          if (!b.due) return -1;
          return a.due < b.due ? -1 : 1;
        }
        return a.createdAt - b.createdAt;
      });
  }

  // ---------- أيقونات ----------
  const ICONS = {
    check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
    edit: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/></svg>',
  };

  // ---------- الرسم ----------
  function render() {
    renderList();
    renderStats();
  }

  function renderList() {
    const items = visibleTasks();
    els.list.innerHTML = "";

    const fragment = document.createDocumentFragment();
    for (const task of items) {
      fragment.appendChild(taskElement(task));
    }
    els.list.appendChild(fragment);

    const isEmpty = items.length === 0;
    els.empty.hidden = !isEmpty;

    if (isEmpty) {
      if (tasks.length === 0) {
        els.emptyEmoji.textContent = "📝";
        els.emptyTitle.textContent = "لا توجد مهام بعد";
        els.emptyText.textContent = "أضف أول مهمة من الأعلى وابدأ يومك بخطوة واضحة.";
      } else if (query.trim()) {
        els.emptyEmoji.textContent = "🔍";
        els.emptyTitle.textContent = "لا نتائج للبحث";
        els.emptyText.textContent = `لم نجد مهمة تطابق «${query.trim()}».`;
      } else if (filter === "done") {
        els.emptyEmoji.textContent = "🏁";
        els.emptyTitle.textContent = "لا مهام مكتملة";
        els.emptyText.textContent = "أنجز مهمة واحدة وستظهر هنا.";
      } else {
        els.emptyEmoji.textContent = "🎉";
        els.emptyTitle.textContent = "كل شيء منجز!";
        els.emptyText.textContent = "أضف مهمة جديدة لتكمل يومك.";
      }
    }
  }

  function taskElement(task) {
    const li = document.createElement("li");
    li.className = "task" + (task.done ? " is-done" : "");
    li.dataset.id = task.id;

    // زر الإنجاز
    const check = document.createElement("button");
    check.type = "button";
    check.className = "check";
    check.dataset.action = "toggle";
    check.setAttribute("aria-label", task.done ? "إعادة المهمة كغير منجزة" : "تمييز المهمة كمنجزة");
    check.setAttribute("aria-pressed", String(task.done));
    check.innerHTML = ICONS.check;

    // جسم المهمة
    const body = document.createElement("div");
    body.className = "task-body";

    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title;

    const meta = document.createElement("div");
    meta.className = "task-meta";

    const badge = document.createElement("span");
    badge.className = "badge " + task.priority;
    badge.textContent = PRIORITY_LABEL[task.priority];
    meta.appendChild(badge);

    const info = dueInfo(task.due);
    if (info) {
      const due = document.createElement("span");
      due.className = "due " + info.state;
      due.innerHTML = ICONS.calendar;
      const text = document.createElement("span");
      text.textContent =
        info.diff < 0 ? `متأخرة · ${info.label}` :
        info.diff === 0 ? "اليوم" : info.label;
      due.appendChild(text);
      meta.appendChild(due);
    }

    body.append(title, meta);

    // أزرار التحكم
    const actions = document.createElement("div");
    actions.className = "task-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "mini-btn";
    editBtn.dataset.action = "edit";
    editBtn.setAttribute("aria-label", "تعديل المهمة");
    editBtn.innerHTML = ICONS.edit;

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "mini-btn danger";
    delBtn.dataset.action = "delete";
    delBtn.setAttribute("aria-label", "حذف المهمة");
    delBtn.innerHTML = ICONS.trash;

    actions.append(editBtn, delBtn);
    li.append(check, body, actions);
    return li;
  }

  function renderStats() {
    const total = tasks.length;
    const done = tasks.filter((t) => t.done).length;
    const active = total - done;
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);

    els.statTotal.textContent = total;
    els.statActive.textContent = active;
    els.statDone.textContent = done;
    els.progressFill.style.width = percent + "%";
    els.progressLabel.textContent = percent + "%";
    els.progress.setAttribute("aria-valuenow", String(percent));
  }

  // ---------- العمليات ----------
  function addTask(title, priority, due) {
    const clean = title.trim();
    if (!clean) return;

    tasks.push({
      id: uid(),
      title: clean.slice(0, 140),
      priority,
      due: due || "",
      done: false,
      createdAt: Date.now(),
    });

    saveTasks();
    render();

    if (filter === "done") setFilter("all");
  }

  function toggleTask(id) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    task.done = !task.done;
    saveTasks();
    render();
  }

  function deleteTask(id) {
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) return;

    const [removed] = tasks.splice(index, 1);
    saveTasks();

    const el = els.list.querySelector(`[data-id="${CSS.escape(id)}"]`);
    if (el) {
      el.classList.add("is-removing");
      el.addEventListener("transitionend", () => render(), { once: true });
      setTimeout(render, 300);
    } else {
      render();
    }
    renderStats();

    showToast("حُذفت المهمة", {
      actionLabel: "تراجع",
      onAction: () => {
        tasks.splice(Math.min(index, tasks.length), 0, removed);
        saveTasks();
        render();
        showToast("تمت استعادة المهمة");
      },
    });
  }

  function updateTask(id, newTitle) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    const clean = newTitle.trim();
    if (!clean) {
      deleteTask(id);
      return;
    }
    task.title = clean.slice(0, 140);
    saveTasks();
    render();
  }

  function startEdit(li) {
    const id = li.dataset.id;
    const task = tasks.find((t) => t.id === id);
    if (!task) return;

    const titleEl = li.querySelector(".task-title");
    const input = document.createElement("input");
    input.type = "text";
    input.className = "edit-input";
    input.value = task.title;
    input.maxLength = 140;
    input.setAttribute("aria-label", "تعديل نص المهمة");

    titleEl.replaceWith(input);
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);

    let finished = false;
    const finish = (save) => {
      if (finished) return;
      finished = true;
      if (save) updateTask(id, input.value);
      else render();
    };

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); finish(true); }
      if (e.key === "Escape") { e.preventDefault(); finish(false); }
    });
    input.addEventListener("blur", () => finish(true));
  }

  function setFilter(next) {
    filter = next;
    els.filters.forEach((btn) => {
      const activeBtn = btn.dataset.filter === next;
      btn.classList.toggle("is-active", activeBtn);
      btn.setAttribute("aria-selected", String(activeBtn));
    });
    renderList();
  }

  // ---------- التنبيه ----------
  let toastTimer = null;

  function showToast(message, options = {}) {
    clearTimeout(toastTimer);
    els.toastText.textContent = message;
    els.toast.hidden = false;

    if (options.actionLabel && typeof options.onAction === "function") {
      els.toastAction.hidden = false;
      els.toastAction.textContent = options.actionLabel;
      els.toastAction.onclick = () => {
        hideToast();
        options.onAction();
      };
    } else {
      els.toastAction.hidden = true;
      els.toastAction.onclick = null;
    }

    toastTimer = setTimeout(hideToast, options.actionLabel ? 6000 : 2600);
  }

  function hideToast() {
    clearTimeout(toastTimer);
    els.toast.hidden = true;
  }

  // ---------- المظهر ----------
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* تجاهل */ }
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch { /* تجاهل */ }
    if (saved === "dark" || saved === "light") {
      applyTheme(saved);
    } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      applyTheme("dark");
    }
  }

  // ---------- الأحداث ----------
  els.form.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = els.input.value;
    if (!title.trim()) {
      els.input.focus();
      showToast("اكتب نص المهمة أولًا");
      return;
    }
    addTask(title, els.priority.value, els.due.value);
    els.input.value = "";
    els.due.value = "";
    els.input.focus();
  });

  els.list.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const li = btn.closest(".task");
    if (!li) return;
    const id = li.dataset.id;

    if (btn.dataset.action === "toggle") toggleTask(id);
    else if (btn.dataset.action === "delete") deleteTask(id);
    else if (btn.dataset.action === "edit") startEdit(li);
  });

  els.list.addEventListener("dblclick", (e) => {
    const title = e.target.closest(".task-title");
    if (title) startEdit(title.closest(".task"));
  });

  els.filters.forEach((btn) => {
    btn.addEventListener("click", () => setFilter(btn.dataset.filter));
  });

  els.search.addEventListener("input", () => {
    query = els.search.value;
    renderList();
  });

  els.themeToggle.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== els.input && document.activeElement !== els.search) {
      e.preventDefault();
      els.search.focus();
    }
    if (e.key === "Escape" && document.activeElement === els.search && els.search.value) {
      els.search.value = "";
      query = "";
      renderList();
    }
  });

  // ---------- البدء ----------
  initTheme();
  render();
  els.input.focus();
})();
