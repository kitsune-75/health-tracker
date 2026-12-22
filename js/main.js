import { STORAGE_KEY } from "./constants.js";
import { loadState, saveState, exportJson, exportRecordsCsv, exportGoalsCsv } from "./storage.js";
import { updateDateHeader, renderThemeControls, renderBanner, renderHabits, renderWeekTable, renderPresets, renderEditHabitList } from "./ui.js";
import { renderWeightChart } from "./chart.js";

function formatDateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function todayLocalKey() {
  return formatDateKey(new Date());
}

function shiftDateKey(dateStr, diffDays) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + diffDays);
  return formatDateKey(d);
}

let state = loadState();
let selectedDate = todayLocalKey();

// Edit Habits 用の下書き（保存ボタンで確定するまで元データへ反映しない）
let draftHabits = [];
let hasUnsavedHabitChanges = false;
let currentView = "menu";

const datePicker = document.getElementById("datePicker");
const prevDateBtn = document.getElementById("prevDateBtn");
const nextDateBtn = document.getElementById("nextDateBtn");
const drawer = document.getElementById("settingsDrawer");
const overlay = document.getElementById("drawerOverlay");
const drawerNav = document.getElementById("drawerNav");
const menuBackBtn = document.getElementById("menuBackBtn");
const drawerTitle = document.getElementById("drawerTitle");
const viewPanels = document.querySelectorAll("[data-view-panel]");

const VIEW_TITLES = {
  menu: "Menu",
  theme: "Theme",
  habit: "Edit Habits",
  target: "Target Settings",
  data: "Data Export / Import"
};

function syncDateControls() {
  const today = todayLocalKey();
  if (selectedDate > today) selectedDate = today;
  datePicker.max = today;
  datePicker.value = selectedDate;

  const isToday = selectedDate >= today;
  nextDateBtn.classList.toggle("is-hidden", isToday);
  nextDateBtn.disabled = isToday;
}

function applyTheme() {
  document.documentElement.setAttribute("data-style", state.settings.style || "fitness");
  document.documentElement.setAttribute("data-color", state.settings.color || "lime");
}

function renderAll() {
  syncDateControls();
  applyTheme();
  updateDateHeader(selectedDate);
  renderThemeControls(state, renderAll);
  renderBanner(state, selectedDate);
  renderHabits(state, selectedDate, renderAll);
  renderWeekTable(state, selectedDate);
  renderWeightChart(state);

  const w = state.weights[selectedDate];
  document.getElementById("weightInput").value = w !== undefined ? w : "";
  document.getElementById("weightStatus").textContent = w !== undefined ? `${w} kg 記録済` : "未記録";

  document.getElementById("startWeightInput").value = state.settings.startWeight ?? "";
  document.getElementById("goalWeightInput").value = state.settings.goalWeight ?? "";
  document.getElementById("paceInput").value = state.settings.pacePerMonth ?? 0.8;
  document.getElementById("startDateInput").value = state.settings.startDate || selectedDate;
}

function resetHabitDraft() {
  draftHabits = structuredClone(state.habits);
  hasUnsavedHabitChanges = false;
  renderEditHabitList(draftHabits, removeDraftHabit);
}

function addDraftHabit(habitObj) {
  draftHabits.push(habitObj);
  hasUnsavedHabitChanges = true;
  renderEditHabitList(draftHabits, removeDraftHabit);
}

function removeDraftHabit(id) {
  draftHabits = draftHabits.filter((h) => h.id !== id);
  hasUnsavedHabitChanges = true;
  renderEditHabitList(draftHabits, removeDraftHabit);
}

function confirmDiscardIfNeeded() {
  if (currentView === "habit" && hasUnsavedHabitChanges) {
    const ok = confirm("保存されていない変更があります。破棄してよろしいですか？");
    if (!ok) return false;
    resetHabitDraft();
  }
  return true;
}

function showDrawerView(viewName) {
  if (viewName !== currentView && !confirmDiscardIfNeeded()) return;

  currentView = viewName;
  const isMenu = viewName === "menu";
  drawerNav.style.display = isMenu ? "flex" : "none";
  menuBackBtn.style.display = isMenu ? "none" : "inline-flex";
  drawerTitle.textContent = VIEW_TITLES[viewName] || "Menu";

  viewPanels.forEach((panel) => {
    panel.style.display = panel.dataset.viewPanel === viewName ? "block" : "none";
  });

  if (viewName === "habit") {
    resetHabitDraft();
  }
}

const openDrawer = () => {
  currentView = "menu";
  showDrawerView("menu");
  drawer.classList.add("open");
  overlay.classList.add("open");
};

const closeDrawer = () => {
  if (!confirmDiscardIfNeeded()) return;
  drawer.classList.remove("open");
  overlay.classList.remove("open");
};

document.getElementById("menuOpenBtn").addEventListener("click", openDrawer);
document.getElementById("menuCloseBtn").addEventListener("click", closeDrawer);
menuBackBtn.addEventListener("click", () => showDrawerView("menu"));
overlay.addEventListener("click", closeDrawer);

document.querySelectorAll("[data-view]").forEach((btn) => {
  btn.addEventListener("click", () => showDrawerView(btn.dataset.view));
});

// 日付操作（未来日ブロック・今日なら > 非表示）
prevDateBtn.addEventListener("click", () => {
  selectedDate = shiftDateKey(selectedDate, -1);
  renderAll();
});

nextDateBtn.addEventListener("click", () => {
  const next = shiftDateKey(selectedDate, 1);
  if (next > todayLocalKey()) return;
  selectedDate = next;
  renderAll();
});

datePicker.addEventListener("change", () => {
  const today = todayLocalKey();
  const picked = datePicker.value || today;
  selectedDate = picked > today ? today : picked;
  renderAll();
});

// Edit Habits（ドラフト編集・保存で確定）
document.getElementById("newHabitType").addEventListener("change", (e) => {
  document.getElementById("newHabitTargetWrap").style.display = e.target.value === "weekly" ? "inline-flex" : "none";
});

document.getElementById("addHabitBtn").addEventListener("click", () => {
  const input = document.getElementById("newHabitInput");
  const name = input.value.trim();
  if (!name) return;
  const type = document.getElementById("newHabitType").value;
  const target = type === "weekly" ? Math.max(1, Math.min(7, parseInt(document.getElementById("newHabitTarget").value, 10) || 1)) : 1;

  addDraftHabit({ id: `h_${Date.now()}`, name, type, target });
  input.value = "";
});

document.getElementById("saveHabitsBtn").addEventListener("click", () => {
  state.habits = structuredClone(draftHabits);
  hasUnsavedHabitChanges = false;
  saveState(state);
  renderAll();
  drawer.classList.remove("open");
  overlay.classList.remove("open");
});

// Weight & Target
document.getElementById("saveWeightBtn").addEventListener("click", () => {
  const val = parseFloat(document.getElementById("weightInput").value);
  if (Number.isNaN(val) || val <= 0) return;
  state.weights[selectedDate] = val;
  saveState(state);
  renderAll();
});

document.getElementById("saveSettingsBtn").addEventListener("click", () => {
  const sw = parseFloat(document.getElementById("startWeightInput").value);
  const gw = parseFloat(document.getElementById("goalWeightInput").value);
  const pm = parseFloat(document.getElementById("paceInput").value);

  state.settings.startWeight = Number.isNaN(sw) ? null : sw;
  state.settings.goalWeight = Number.isNaN(gw) ? null : gw;
  state.settings.pacePerMonth = Number.isNaN(pm) || pm <= 0 ? 0.8 : pm;
  state.settings.startDate = document.getElementById("startDateInput").value || selectedDate;

  saveState(state);
  renderAll();
  drawer.classList.remove("open");
  overlay.classList.remove("open");
});

// Data Export / Import
document.getElementById("exportJsonBtn").addEventListener("click", () => exportJson(state));
document.getElementById("importJsonBtn").addEventListener("click", () => document.getElementById("importFileInput").click());
document.getElementById("importFileInput").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const base = loadState();
      state = {
        ...base,
        ...parsed,
        habits: Array.isArray(parsed.habits) ? parsed.habits : base.habits,
        settings: { ...base.settings, ...(parsed.settings || {}) }
      };
      saveState(state);
      renderAll();
      alert("データを復元しました。");
      drawer.classList.remove("open");
      overlay.classList.remove("open");
    } catch {
      alert("JSONファイルの読み込みに失敗しました。");
    }
  };
  reader.readAsText(file);
});

document.getElementById("exportRecordsCsvBtn").addEventListener("click", () => exportRecordsCsv(state));
document.getElementById("exportGoalsCsvBtn").addEventListener("click", () => exportGoalsCsv(state));

document.getElementById("resetAllBtn").addEventListener("click", () => {
  if (!confirm("このブラウザ内の全データを初期化しますか？")) return;
  localStorage.removeItem(STORAGE_KEY);
  state = loadState();
  renderAll();
  drawer.classList.remove("open");
  overlay.classList.remove("open");
});

renderPresets(addDraftHabit);
renderAll();
