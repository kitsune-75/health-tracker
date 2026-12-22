import { PRESET_HABITS, THEME_STYLES } from "./constants.js";
import { saveState } from "./storage.js";

function formatDateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getWeekDates(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diff);
  const arr = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    arr.push(formatDateKey(cur));
  }
  return arr;
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

export function updateDateHeader(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  const wdays = ["日", "月", "火", "水", "木", "金", "土"];
  document.getElementById("headerDate").textContent = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 (${wdays[d.getDay()]})`;
}

export function renderThemeControls(state, onThemeChange) {
  const tabsEl = document.getElementById("styleTabs");
  const colorsEl = document.getElementById("colorGrid");
  tabsEl.innerHTML = "";
  colorsEl.innerHTML = "";

  const currentStyleObj = THEME_STYLES.find((s) => s.id === state.settings.style) || THEME_STYLES[0];

  THEME_STYLES.forEach((s) => {
    const btn = document.createElement("button");
    btn.className = `style-tab ${s.id === currentStyleObj.id ? "active" : ""}`;
    btn.textContent = s.label;
    btn.addEventListener("click", () => {
      state.settings.style = s.id;
      state.settings.color = s.colors[0].id;
      saveState(state);
      onThemeChange();
    });
    tabsEl.appendChild(btn);
  });

  currentStyleObj.colors.forEach((c) => {
    const btn = document.createElement("button");
    btn.className = `color-btn ${c.id === state.settings.color ? "active" : ""}`;
    btn.innerHTML = `<span class="swatch" style="background:${c.hex};"></span>${escapeHtml(c.label)}`;
    btn.addEventListener("click", () => {
      state.settings.color = c.id;
      saveState(state);
      onThemeChange();
    });
    colorsEl.appendChild(btn);
  });
}

export function renderBanner(state, selectedDate) {
  const dailies = state.habits.filter((h) => h.type !== "weekly");
  const weeklies = state.habits.filter((h) => h.type === "weekly");
  const dayChecks = state.checks[selectedDate] || {};

  const doneDaily = dailies.filter((h) => dayChecks[h.id]).length;
  const totalDaily = dailies.length;
  const pct = totalDaily ? Math.round((doneDaily / totalDaily) * 100) : 0;

  document.getElementById("missionText").textContent = `${doneDaily} / ${totalDaily} (${pct}%)`;
  document.getElementById("missionBar").style.width = `${pct}%`;

  let streak = 0;
  const base = new Date(selectedDate + "T00:00:00");
  for (let i = 0; i < 365; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const c = state.checks[formatDateKey(d)] || {};
    if (dailies.some((h) => c[h.id])) streak++;
    else break;
  }
  document.getElementById("streakBadge").textContent = `連続 ${streak}日`;

  const weekDates = getWeekDates(selectedDate);
  let doneWeekly = 0;
  weeklies.forEach((h) => {
    const count = weekDates.filter((wd) => state.checks[wd]?.[h.id]).length;
    if (count >= (h.target || 1)) doneWeekly++;
  });
  document.getElementById("weeklyBadge").textContent = `Weekly ${doneWeekly} / ${weeklies.length}`;

  const remainEl = document.getElementById("goalRemainBadge");
  const gw = Number(state.settings.goalWeight);
  const sortedW = Object.keys(state.weights).sort();
  const latestW = sortedW.length ? state.weights[sortedW[sortedW.length - 1]] : Number(state.settings.startWeight);
  if (gw > 0 && latestW > 0) {
    const diff = (latestW - gw).toFixed(1);
    remainEl.style.display = "inline-block";
    remainEl.textContent = diff > 0 ? `あと -${diff} kg` : "目標達成";
  } else {
    remainEl.style.display = "none";
  }
}

export function renderHabits(state, selectedDate, onUpdate) {
  const dailyEl = document.getElementById("dailyList");
  const weeklyEl = document.getElementById("weeklyList");
  dailyEl.innerHTML = "";
  weeklyEl.innerHTML = "";

  const weekDates = getWeekDates(selectedDate);
  const dayChecks = state.checks[selectedDate] || {};
  const dailies = state.habits.filter((h) => h.type !== "weekly");
  const weeklies = state.habits.filter((h) => h.type === "weekly");

  const buildRow = (h) => {
    const isDone = Boolean(dayChecks[h.id]);
    const row = document.createElement("div");
    row.className = "habit-item";

    const label = document.createElement("label");
    label.className = "habit-label";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = isDone;
    cb.addEventListener("change", () => {
      if (!state.checks[selectedDate]) state.checks[selectedDate] = {};
      state.checks[selectedDate][h.id] = cb.checked;
      saveState(state);
      onUpdate();
    });

    const span = document.createElement("span");
    span.textContent = h.name;
    if (isDone) span.className = "habit-done";

    label.appendChild(cb);
    label.appendChild(span);
    row.appendChild(label);

    if (h.type === "weekly") {
      const count = weekDates.filter((wd) => state.checks[wd]?.[h.id]).length;
      const tag = document.createElement("span");
      tag.className = "freq-tag";
      tag.textContent = `週 ${count} / ${h.target || 1}`;
      row.appendChild(tag);
    }

    return row;
  };

  if (!dailies.length) dailyEl.innerHTML = '<p class="note" style="padding:6px 0;">登録なし</p>';
  else dailies.forEach((h) => dailyEl.appendChild(buildRow(h)));

  if (!weeklies.length) weeklyEl.innerHTML = '<p class="note" style="padding:6px 0;">登録なし</p>';
  else weeklies.forEach((h) => weeklyEl.appendChild(buildRow(h)));
}

export function renderWeekTable(state, selectedDate) {
  const base = new Date(selectedDate + "T00:00:00");
  const dates = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    dates.push(d);
  }
  const wdays = ["日", "月", "火", "水", "木", "金", "土"];
  const dailies = state.habits.filter((h) => h.type !== "weekly");
  const weeklies = state.habits.filter((h) => h.type === "weekly");

  let html = "<thead><tr><th></th>";
  dates.forEach((d) => {
    html += `<th>${wdays[d.getDay()]}<br>${d.getDate()}</th>`;
  });
  html += "</tr></thead><tbody>";

  const renderGroupRows = (items) => {
    items.forEach((h) => {
      html += `<tr><td>${escapeHtml(h.name)}</td>`;
      dates.forEach((d) => {
        const checked = Boolean(state.checks[formatDateKey(d)]?.[h.id]);
        html += `<td><span class="dot ${checked ? "checked" : ""}"></span></td>`;
      });
      html += "</tr>";
    });
  };

  if (dailies.length) {
    html += `<tr class="week-group-row"><td colspan="8">Daily</td></tr>`;
    renderGroupRows(dailies);
  }

  if (weeklies.length) {
    html += `<tr class="week-group-row is-weekly"><td colspan="8">Weekly</td></tr>`;
    renderGroupRows(weeklies);
  }

  html += "</tbody>";
  document.getElementById("weekTable").innerHTML = html;
}

export function renderPresets(onAddDraft) {
  const wrap = document.getElementById("presetChips");
  wrap.innerHTML = "";
  PRESET_HABITS.forEach((p) => {
    const btn = document.createElement("button");
    btn.className = "preset-chip";
    btn.textContent = `+ ${p.name}`;
    btn.addEventListener("click", () => {
      onAddDraft({
        id: `h_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        ...p
      });
    });
    wrap.appendChild(btn);
  });
}

export function renderEditHabitList(draftHabits, onRemoveDraft) {
  const wrap = document.getElementById("editHabitList");
  wrap.innerHTML = "";

  if (!draftHabits.length) {
    wrap.innerHTML = '<p class="note" style="padding:10px 0;">習慣が登録されていません</p>';
    return;
  }

  draftHabits.forEach((h) => {
    const row = document.createElement("div");
    row.className = "edit-habit-item";

    const info = document.createElement("div");
    info.className = "edit-habit-info";

    const nameEl = document.createElement("span");
    nameEl.className = "edit-habit-name";
    nameEl.textContent = h.name;

    const metaEl = document.createElement("span");
    metaEl.className = "edit-habit-meta";
    metaEl.textContent = h.type === "weekly" ? `Weekly・週${h.target || 1}回` : "Daily・毎日";

    info.appendChild(nameEl);
    info.appendChild(metaEl);

    const delBtn = document.createElement("button");
    delBtn.className = "btn danger btn-del";
    delBtn.textContent = "削除";
    delBtn.addEventListener("click", () => onRemoveDraft(h.id));

    row.appendChild(info);
    row.appendChild(delBtn);
    wrap.appendChild(row);
  });
}
