let chartInstance = null;

function formatDateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function renderWeightChart(state) {
  const ctx = document.getElementById("weightChart").getContext("2d");
  const sWeight = Number(state.settings.startWeight);
  const gWeight = Number(state.settings.goalWeight);
  const pace = Number(state.settings.pacePerMonth) || 0.8;

  const cs = getComputedStyle(document.documentElement);
  const accent = cs.getPropertyValue("--accent").trim() || "#a3e635";
  const muted = cs.getPropertyValue("--muted").trim() || "#8b949e";
  const border = cs.getPropertyValue("--border").trim() || "#2e3640";

  const labelSet = new Set(Object.keys(state.weights));
  const hasTheory = sWeight > 0 && gWeight > 0 && sWeight > gWeight;
  const theoryMap = {};

  if (hasTheory) {
    const start = new Date((state.settings.startDate || formatDateKey(new Date())) + "T00:00:00");
    const months = Math.ceil((sWeight - gWeight) / pace);
    for (let m = 0; m <= months; m++) {
      const d = new Date(start);
      d.setMonth(start.getMonth() + m);
      const key = formatDateKey(d);
      theoryMap[key] = Math.max(gWeight, Number((sWeight - pace * m).toFixed(1)));
      labelSet.add(key);
    }
  }

  const labels = Array.from(labelSet).sort();
  const actualData = labels.map((k) => state.weights[k] ?? null);
  const theoryData = labels.map((k) => theoryMap[k] ?? null);

  if (chartInstance) chartInstance.destroy();
  chartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "実測 (kg)",
          data: actualData,
          borderColor: accent,
          backgroundColor: accent,
          spanGaps: true,
          tension: 0.25,
          borderWidth: 2.5,
          pointRadius: 3.5
        },
        ...(hasTheory ? [{
          label: "理論値 (kg)",
          data: theoryData,
          borderColor: muted,
          borderDash: [5, 5],
          spanGaps: true,
          tension: 0,
          borderWidth: 1.8,
          pointRadius: 2
        }] : [])
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: muted, boxWidth: 12 } }
      },
      scales: {
        y: { beginAtZero: false, ticks: { color: muted }, grid: { color: border } },
        x: { ticks: { color: muted, maxRotation: 0, autoSkip: true }, grid: { display: false } }
      }
    }
  });
}
