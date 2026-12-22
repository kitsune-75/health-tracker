import { STORAGE_KEY } from "./constants.js";
import { loadState, saveState, exportJson, exportRecordsCsv, exportGoalsCsv } from "./storage.js";
import { updateDateHeader, renderThemeControls, renderBanner, renderHabits, renderWeekTable, renderPresets } from "./ui.js";
import { renderWeightChart } from "./chart.js";

function todayLocalKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

let state = loadState();
let selectedDate = todayLocalKey();

const datePicker = document.getElementById("datePicker");
const drawer = document.getElementById("settingsDrawer");
const overlay = document.getElementById("drawerOverlay");
const drawerNav = document.getElementById("drawerNav");
const menuBackBtn = document.getElementById("menuBackBtn");
const drawerTitle = document.getElementById("drawerTitle");
const viewPanels = document.querySelectorAll("[data-view-panel]");

const VIEW_TITLES = {
  menu: "Menu",
  theme: "Theme",
  habit: "Add Habit",
  target: "Target Settings",
  data: "Data"
};

datePicker.value = selectedDate;

function applyTheme() {
  document.documentElement.setAttribute("data-style", state.settings.style || "fitness");
  document.documentElement.setAttribute("data-color", state.settings.color || "lime");
}

function showDrawerView(viewName) {
  const isMenu = viewName === "menu";
  drawerNav.style.display = isMenu ? "flex" : "none";
  menuBackBtn.style.display = isMenu ? "none" : "inline-flex";
  drawerTitle.textContent = VIEW_TITLES[viewName] || "Menu";

  viewPanels.forEach((panel) => {
    panel.style.display = panel.dataset.viewPanel === viewName ? "block" : "none";
  });
}

function renderAll() {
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

const openDrawer = () => {
  showDrawerView("menu");
  drawer.classList.add("open");
  overlay.classList.add("open");
};

const closeDrawer = () => {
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

datePicker.addEventListener("change", () => {
  selectedDate = datePicker.value || todayLocalKey();
  renderAll();
});

document.getElementById("newHabitType").addEventListener("change", (e) => {
  document.getElementById("newHabitTarget").style.display = e.target.value === "weekly" ? "inline-block" : "none";
});

document.getElementById("addHabitBtn").addEventListener("click", () => {
  const input = document.getElementById("newHabitInput");
  const name = input.value.trim();
  if (!name) return;
  const type = document.getElementById("newHabitType").value;
  const target = type === "weekly" ? Math.max(1, parseInt(document.getElementById("newHabitTarget").value, 10) || 1) : 1;

  state.habits.push({ id: `h_${Date.now()}`, name, type, target });
  input.value = "";
  saveState(state);
  renderAll();
});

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
  closeDrawer();
});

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
      closeDrawer();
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
  closeDrawer();
});

renderPresets(state, renderAll);
renderAll();
