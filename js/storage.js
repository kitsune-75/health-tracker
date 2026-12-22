import { STORAGE_KEY, DEFAULT_STATE } from "./constants.js";

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    const habits = (parsed.habits || DEFAULT_STATE.habits).map((h) => ({
      type: "daily",
      target: 1,
      ...h
    }));
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      habits,
      settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) }
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function exportJson(state) {
  const d = new Date().toISOString().slice(0, 10);
  downloadFile(`better-me-log-backup-${d}.json`, JSON.stringify(state, null, 2), "application/json");
}

export function exportRecordsCsv(state) {
  const d = new Date().toISOString().slice(0, 10);
  const allDates = Array.from(new Set([...Object.keys(state.checks), ...Object.keys(state.weights)])).sort();
  let csv = "\uFEFF日付,体重(kg),達成した習慣数,達成した習慣名\n";
  allDates.forEach((date) => {
    const w = state.weights[date] ?? "";
    const doneNames = state.habits.filter((h) => state.checks[date]?.[h.id]).map((h) => h.name);
    csv += `${date},${w},${doneNames.length},"${doneNames.join(" / ")}"\n`;
  });
  downloadFile(`better-me-log-records-${d}.csv`, csv, "text/csv;charset=utf-8");
}

export function exportGoalsCsv(state) {
  const d = new Date().toISOString().slice(0, 10);
  let csv = "\uFEFF区分,習慣名,週の目標回数\n";
  state.habits.forEach((h) => {
    csv += `${h.type === "weekly" ? "Weekly" : "Daily"},"${h.name}",${h.type === "weekly" ? (h.target || 1) : 7}\n`;
  });
  downloadFile(`better-me-log-goals-${d}.csv`, csv, "text/csv;charset=utf-8");
}
