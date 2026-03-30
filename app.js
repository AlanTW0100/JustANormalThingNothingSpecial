const STORAGE_KEY = "studyDashboardState";

const state = loadState();

const els = {
  todayDate: document.querySelector("#todayDate"),
  todayWeekday: document.querySelector("#todayWeekday"),
  examForm: document.querySelector("#examForm"),
  examNameInput: document.querySelector("#examNameInput"),
  examDateInput: document.querySelector("#examDateInput"),
  examTitle: document.querySelector("#examTitle"),
  daysRemaining: document.querySelector("#daysRemaining"),
  countdownDescription: document.querySelector("#countdownDescription"),
  timerForm: document.querySelector("#timerForm"),
  focusMinutesInput: document.querySelector("#focusMinutesInput"),
  breakMinutesInput: document.querySelector("#breakMinutesInput"),
  timerMode: document.querySelector("#timerMode"),
  timerDisplay: document.querySelector("#timerDisplay"),
  timerHint: document.querySelector("#timerHint"),
  sessionCount: document.querySelector("#sessionCount"),
  startTimerButton: document.querySelector("#startTimerButton"),
  pauseTimerButton: document.querySelector("#pauseTimerButton"),
  resetTimerButton: document.querySelector("#resetTimerButton"),
  taskForm: document.querySelector("#taskForm"),
  taskTitleInput: document.querySelector("#taskTitleInput"),
  taskSubjectInput: document.querySelector("#taskSubjectInput"),
  taskDateInput: document.querySelector("#taskDateInput"),
  taskSummaryText: document.querySelector("#taskSummaryText"),
  taskList: document.querySelector("#taskList"),
  quizForm: document.querySelector("#quizForm"),
  quizSubjectInput: document.querySelector("#quizSubjectInput"),
  quizNameInput: document.querySelector("#quizNameInput"),
  quizDateInput: document.querySelector("#quizDateInput"),
  quizMaxScoreInput: document.querySelector("#quizMaxScoreInput"),
  quizScoreInput: document.querySelector("#quizScoreInput"),
  subjectStats: document.querySelector("#subjectStats"),
  quizList: document.querySelector("#quizList"),
  trendChart: document.querySelector("#trendChart")
};

let timerInterval = null;

bootstrap();

function bootstrap() {
  syncFormDefaults();
  renderToday();
  renderExam();
  renderTimer();
  renderTasks();
  renderQuizzes();
  bindEvents();
  setInterval(renderToday, 60 * 1000);
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  const today = getTodayString();
  const fallback = {
    exam: { name: "", date: "" },
    tasks: [],
    quizzes: [],
    timer: {
      focusMinutes: 25,
      breakMinutes: 5,
      activeMode: "focus",
      remainingSeconds: 25 * 60,
      isRunning: false,
      sessionDate: today,
      sessionCount: 0
    }
  };

  if (!raw) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(raw);
    const merged = {
      ...fallback,
      ...parsed,
      exam: { ...fallback.exam, ...parsed.exam },
      timer: { ...fallback.timer, ...parsed.timer },
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      quizzes: Array.isArray(parsed.quizzes) ? parsed.quizzes : []
    };

    if (merged.timer.sessionDate !== today) {
      merged.timer.sessionDate = today;
      merged.timer.sessionCount = 0;
    }

    merged.timer.isRunning = false;
    return merged;
  } catch {
    return fallback;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function syncFormDefaults() {
  const today = getTodayString();
  els.examNameInput.value = state.exam.name;
  els.examDateInput.value = state.exam.date;
  els.focusMinutesInput.value = state.timer.focusMinutes;
  els.breakMinutesInput.value = state.timer.breakMinutes;
  els.taskDateInput.value = today;
  els.quizDateInput.value = today;
}

function bindEvents() {
  els.examForm.addEventListener("submit", handleExamSubmit);
  els.timerForm.addEventListener("input", handleTimerSettingsInput);
  els.startTimerButton.addEventListener("click", startTimer);
  els.pauseTimerButton.addEventListener("click", pauseTimer);
  els.resetTimerButton.addEventListener("click", resetTimer);
  els.taskForm.addEventListener("submit", handleTaskSubmit);
  els.quizForm.addEventListener("submit", handleQuizSubmit);
  document.addEventListener("click", handleGlobalClick);
  document.addEventListener("change", handleGlobalChange);
  window.addEventListener("beforeunload", () => {
    state.timer.isRunning = false;
    saveState();
  });
}

function renderToday() {
  const now = new Date();
  const dateFormatter = new Intl.DateTimeFormat("zh-TW", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
  const weekdayFormatter = new Intl.DateTimeFormat("zh-TW", {
    weekday: "long"
  });
  els.todayDate.textContent = dateFormatter.format(now);
  els.todayWeekday.textContent = weekdayFormatter.format(now);
}

function handleExamSubmit(event) {
  event.preventDefault();
  state.exam.name = els.examNameInput.value.trim();
  state.exam.date = els.examDateInput.value;
  saveState();
  renderExam();
}

function renderExam() {
  if (!state.exam.name || !state.exam.date) {
    els.examTitle.textContent = "尚未設定大考";
    els.daysRemaining.textContent = "-- 天";
    els.countdownDescription.textContent = "請先輸入考試日期。";
    return;
  }

  const examDate = new Date(`${state.exam.date}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil((examDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  els.examTitle.textContent = `${state.exam.name} 倒數`;
  if (diffDays > 0) {
    els.daysRemaining.textContent = `${diffDays} 天`;
    els.countdownDescription.textContent = `距離 ${state.exam.date} 還有 ${diffDays} 天，持續完成每日目標。`;
  } else if (diffDays === 0) {
    els.daysRemaining.textContent = "今天";
    els.countdownDescription.textContent = `${state.exam.name} 就在今天，穩定發揮。`;
  } else {
    els.daysRemaining.textContent = `+${Math.abs(diffDays)} 天`;
    els.countdownDescription.textContent = `${state.exam.name} 已經過去 ${Math.abs(diffDays)} 天，可重新設定新的目標考試。`;
  }
}

function handleTimerSettingsInput() {
  const focusMinutes = clampNumber(els.focusMinutesInput.value, 1, 180, 25);
  const breakMinutes = clampNumber(els.breakMinutesInput.value, 1, 60, 5);
  state.timer.focusMinutes = focusMinutes;
  state.timer.breakMinutes = breakMinutes;

  if (!timerInterval) {
    const nextSeconds = state.timer.activeMode === "focus" ? focusMinutes * 60 : breakMinutes * 60;
    state.timer.remainingSeconds = nextSeconds;
  }

  saveState();
  renderTimer();
}

function startTimer() {
  if (timerInterval) {
    return;
  }

  if (state.timer.remainingSeconds <= 0) {
    resetTimer();
  }

  state.timer.isRunning = true;
  saveState();

  timerInterval = window.setInterval(() => {
    state.timer.remainingSeconds -= 1;
    if (state.timer.remainingSeconds <= 0) {
      completeTimerCycle();
    }
    renderTimer();
  }, 1000);
}

function pauseTimer() {
  state.timer.isRunning = false;
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  saveState();
  renderTimer();
}

function resetTimer() {
  pauseTimer();
  state.timer.activeMode = "focus";
  state.timer.remainingSeconds = state.timer.focusMinutes * 60;
  saveState();
  renderTimer();
}

function completeTimerCycle() {
  clearInterval(timerInterval);
  timerInterval = null;
  const wasFocus = state.timer.activeMode === "focus";
  if (wasFocus) {
    const today = getTodayString();
    if (state.timer.sessionDate !== today) {
      state.timer.sessionDate = today;
      state.timer.sessionCount = 0;
    }
    state.timer.sessionCount += 1;
    state.timer.activeMode = "break";
    state.timer.remainingSeconds = state.timer.breakMinutes * 60;
  } else {
    state.timer.activeMode = "focus";
    state.timer.remainingSeconds = state.timer.focusMinutes * 60;
  }
  state.timer.isRunning = false;
  saveState();
}

function renderTimer() {
  const today = getTodayString();
  if (state.timer.sessionDate !== today) {
    state.timer.sessionDate = today;
    state.timer.sessionCount = 0;
    saveState();
  }

  els.timerMode.textContent = state.timer.activeMode === "focus" ? "專注時間" : "休息時間";
  els.timerDisplay.textContent = formatTime(state.timer.remainingSeconds);
  els.timerHint.textContent = state.timer.activeMode === "focus"
    ? "完成一次專注後會自動切換到休息。"
    : "休息結束後會切回下一輪專注。";
  els.sessionCount.textContent = String(state.timer.sessionCount);
}

function handleTaskSubmit(event) {
  event.preventDefault();
  const title = els.taskTitleInput.value.trim();
  const subject = els.taskSubjectInput.value.trim();
  const date = els.taskDateInput.value;

  if (!title || !subject || !date) {
    return;
  }

  state.tasks.unshift({
    id: createId(),
    title,
    subject,
    date,
    done: false
  });
  saveState();
  els.taskForm.reset();
  els.taskDateInput.value = getTodayString();
  renderTasks();
}

function renderTasks() {
  const today = getTodayString();
  const todayTasks = state.tasks
    .slice()
    .sort((a, b) => Number(a.done) - Number(b.done) || a.date.localeCompare(b.date));
  const todayCount = state.tasks.filter((task) => task.date === today).length;
  const doneCount = state.tasks.filter((task) => task.date === today && task.done).length;

  if (todayCount === 0) {
    els.taskSummaryText.textContent = "今天尚未安排任務。";
  } else {
    els.taskSummaryText.textContent = `今天共 ${todayCount} 項任務，已完成 ${doneCount} 項。`;
  }

  if (todayTasks.length === 0) {
    els.taskList.innerHTML = '<li class="empty-state">目前沒有任務，先新增今天要完成的學習目標。</li>';
    return;
  }

  els.taskList.innerHTML = todayTasks.map((task) => `
    <li class="list-item ${task.done ? "done" : ""}">
      <input class="checkbox" data-task-toggle="${task.id}" type="checkbox" ${task.done ? "checked" : ""} aria-label="完成任務">
      <div>
        <p class="item-title">${escapeHtml(task.title)}</p>
        <p class="list-meta">${escapeHtml(task.subject)} ・ ${escapeHtml(task.date)}</p>
      </div>
      <div class="item-actions">
        <button class="delete-button" data-task-delete="${task.id}" type="button">刪除</button>
      </div>
    </li>
  `).join("");
}

function handleQuizSubmit(event) {
  event.preventDefault();
  const subject = els.quizSubjectInput.value.trim();
  const name = els.quizNameInput.value.trim();
  const date = els.quizDateInput.value;
  const maxScore = Number(els.quizMaxScoreInput.value);
  const score = Number(els.quizScoreInput.value);

  if (!subject || !name || !date || !Number.isFinite(maxScore) || !Number.isFinite(score) || maxScore <= 0 || score < 0) {
    return;
  }

  state.quizzes.push({
    id: createId(),
    subject,
    name,
    date,
    maxScore,
    score
  });
  state.quizzes.sort((a, b) => a.date.localeCompare(b.date));
  saveState();
  els.quizForm.reset();
  els.quizDateInput.value = getTodayString();
  els.quizMaxScoreInput.value = "100";
  renderQuizzes();
}

function renderQuizzes() {
  const quizzes = state.quizzes.slice().sort((a, b) => a.date.localeCompare(b.date));

  if (quizzes.length === 0) {
    els.subjectStats.innerHTML = '<div class="empty-state">尚未輸入任何成績，新增後會自動統計各科平均與趨勢。</div>';
    els.quizList.innerHTML = '<li class="empty-state">目前沒有小考紀錄。</li>';
    drawChart([]);
    return;
  }

  const grouped = quizzes.reduce((acc, quiz) => {
    const percentage = (quiz.score / quiz.maxScore) * 100;
    if (!acc[quiz.subject]) {
      acc[quiz.subject] = [];
    }
    acc[quiz.subject].push({ ...quiz, percentage });
    return acc;
  }, {});

  const cards = Object.entries(grouped).map(([subject, entries]) => {
    const average = entries.reduce((sum, entry) => sum + entry.percentage, 0) / entries.length;
    const latest = entries[entries.length - 1];
    return `
      <article class="subject-card">
        <strong>${escapeHtml(subject)}</strong>
        <div class="subject-meta">平均 ${average.toFixed(1)}%</div>
        <div class="subject-meta">最近一次 ${latest.score}/${latest.maxScore}</div>
        <div class="subject-meta">共 ${entries.length} 次測驗</div>
      </article>
    `;
  }).join("");

  els.subjectStats.innerHTML = cards;

  const listMarkup = quizzes.slice().reverse().map((quiz) => `
    <li class="list-item">
      <div>
        <p class="item-title">${escapeHtml(quiz.name)}</p>
        <p class="list-meta">${escapeHtml(quiz.subject)} ・ ${escapeHtml(quiz.date)} ・ ${quiz.score}/${quiz.maxScore}</p>
      </div>
      <div></div>
      <div class="item-actions">
        <button class="delete-button" data-quiz-delete="${quiz.id}" type="button">刪除</button>
      </div>
    </li>
  `).join("");

  els.quizList.innerHTML = listMarkup;
  drawChart(quizzes);
}

function drawChart(quizzes) {
  const canvas = els.trendChart;
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = "#fffdf8";
  ctx.fillRect(0, 0, width, height);

  if (quizzes.length === 0) {
    ctx.fillStyle = "#72614c";
    ctx.font = "18px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("新增成績後會顯示各科趨勢圖", width / 2, height / 2);
    return;
  }

  const padding = { top: 28, right: 24, bottom: 40, left: 56 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const grouped = quizzes.reduce((acc, quiz) => {
    const entry = { ...quiz, percentage: (quiz.score / quiz.maxScore) * 100 };
    if (!acc[quiz.subject]) {
      acc[quiz.subject] = [];
    }
    acc[quiz.subject].push(entry);
    return acc;
  }, {});
  const subjects = Object.keys(grouped);
  const colors = ["#b85c38", "#426b1f", "#205781", "#a64d79", "#5b4b8a", "#cf7b2f"];

  ctx.strokeStyle = "#d5c7af";
  ctx.lineWidth = 1;
  ctx.font = "14px Segoe UI";
  ctx.fillStyle = "#72614c";

  for (let i = 0; i <= 5; i += 1) {
    const y = padding.top + (plotHeight / 5) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();
    const label = `${100 - i * 20}%`;
    ctx.fillText(label, 10, y + 4);
  }

  const maxPoints = Math.max(...subjects.map((subject) => grouped[subject].length));

  subjects.forEach((subject, subjectIndex) => {
    const entries = grouped[subject];
    const color = colors[subjectIndex % colors.length];
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();

    entries.forEach((entry, index) => {
      const x = padding.left + (index / Math.max(maxPoints - 1, 1)) * plotWidth;
      const y = padding.top + ((100 - entry.percentage) / 100) * plotHeight;
      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();

    entries.forEach((entry, index) => {
      const x = padding.left + (index / Math.max(maxPoints - 1, 1)) * plotWidth;
      const y = padding.top + ((100 - entry.percentage) / 100) * plotHeight;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    const legendY = padding.top + subjectIndex * 24;
    ctx.fillRect(width - 180, legendY - 10, 12, 12);
    ctx.fillStyle = "#2e2419";
    ctx.fillText(subject, width - 160, legendY);
    ctx.fillStyle = color;
  });

  ctx.fillStyle = "#72614c";
  ctx.textAlign = "center";
  for (let i = 0; i < maxPoints; i += 1) {
    const x = padding.left + (i / Math.max(maxPoints - 1, 1)) * plotWidth;
    ctx.fillText(`第 ${i + 1} 次`, x, height - 14);
  }
  ctx.textAlign = "left";
}

function handleGlobalClick(event) {
  const subjectButton = event.target.closest("[data-subject-value]");
  if (subjectButton) {
    applyQuickSubject(subjectButton);
    return;
  }

  const taskDeleteId = event.target.getAttribute("data-task-delete");
  if (taskDeleteId) {
    state.tasks = state.tasks.filter((task) => task.id !== taskDeleteId);
    saveState();
    renderTasks();
    return;
  }

  const quizDeleteId = event.target.getAttribute("data-quiz-delete");
  if (quizDeleteId) {
    state.quizzes = state.quizzes.filter((quiz) => quiz.id !== quizDeleteId);
    saveState();
    renderQuizzes();
  }
}

function handleGlobalChange(event) {
  const taskToggleId = event.target.getAttribute("data-task-toggle");
  if (!taskToggleId) {
    return;
  }
  const task = state.tasks.find((item) => item.id === taskToggleId);
  if (!task) {
    return;
  }
  task.done = event.target.checked;
  saveState();
  renderTasks();
}

function applyQuickSubject(button) {
  const picker = button.closest("[data-subject-target]");
  if (!picker) {
    return;
  }

  const targetId = picker.getAttribute("data-subject-target");
  const targetInput = document.getElementById(targetId);
  if (!targetInput) {
    return;
  }

  targetInput.value = button.getAttribute("data-subject-value") || "";
  targetInput.dispatchEvent(new Event("input", { bubbles: true }));
  targetInput.focus();
}

function getTodayString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");
  const day = `${now.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTime(totalSeconds) {
  const safeSeconds = Math.max(0, totalSeconds);
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(Math.max(number, min), max);
}

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
