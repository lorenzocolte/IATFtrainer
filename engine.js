const LETTERS = ["A", "B", "C", "D"];

let appManifest = null;
let allCases = [];
let activeQuestions = [];
let userSelections = {};
let isSubmitted = false;

async function bootstrapApp() {
  try {
    const manifestResp = await fetch("manifest.json");
    if (!manifestResp.ok) throw new Error("Impossibile caricare manifest.json");
    appManifest = await manifestResp.json();

    document.getElementById("app-title").textContent = appManifest.appName;
    document.getElementById("badge-standard").textContent = appManifest.standardRef;

    const moduleSelect = document.getElementById("select-module");
    appManifest.modules.forEach(mod => {
      const opt = document.createElement("option");
      opt.value = mod.id;
      opt.textContent = `${mod.title} (${mod.clauseBadge})`;
      moduleSelect.appendChild(opt);
    });

    const modulePromises = appManifest.modules.map(async mod => {
      const resp = await fetch(mod.file);
      if (!resp.ok) throw new Error(`Errore caricamento ${mod.file}`);
      const items = await resp.json();
      return items.map(item => ({ ...item, moduleTitle: mod.title }));
    });

    const results = await Promise.all(modulePromises);
    allCases = results.flat();

    updateModuleDescription();
    updateStorageBadge();
    startNewSession();
  } catch (err) {
    showBanner(
      `Errore di caricamento dati: ${err.message}. Se hai aperto index.html direttamente da disco (file://), pubblica la cartella su GitHub Pages oppure avvia un server HTTP locale (es. python -m http.server).`
    );
  }
}

function getStorageKey() {
  return (appManifest && appManifest.storageKey) || "iatf_vda_audit_trainer_v1";
}

function loadProgressStats() {
  try {
    const raw = localStorage.getItem(getStorageKey());
    if (!raw) return { completedIds: {}, totalAttempts: 0, totalCorrect: 0 };
    return JSON.parse(raw);
  } catch (e) {
    return { completedIds: {}, totalAttempts: 0, totalCorrect: 0 };
  }
}

function saveProgressStats(stats) {
  try {
    localStorage.setItem(getStorageKey(), JSON.stringify(stats));
  } catch (e) {
    // Ignore storage quota errors
  }
  updateStorageBadge();
}

function updateStorageBadge() {
  const stats = loadProgressStats();
  const uniqueDone = Object.keys(stats.completedIds || {}).length;
  const accuracy = stats.totalAttempts > 0
    ? Math.round((stats.totalCorrect / stats.totalAttempts) * 100)
    : 0;
  document.getElementById("badge-storage-stats").textContent =
    `Storico: ${uniqueDone}/${allCases.length} casi | Accuratezza: ${accuracy}%`;
}

function updateModuleDescription() {
  const modId = document.getElementById("select-module").value;
  const descEl = document.getElementById("module-description");
  if (!appManifest) return;

  if (modId === "all") {
    descEl.textContent =
      "Simulazione trasversale su tutti e 5 i moduli (Sistema IATF 16949, VDA 6.3, AIAG-VDA FMEA, MSA/Metrologia, 8D/CSR) con estrazione casuale dei quesiti.";
    return;
  }

  const found = appManifest.modules.find(m => m.id === modId);
  descEl.textContent = found ? found.description : "";
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function startNewSession() {
  hideBanner();
  userSelections = {};
  isSubmitted = false;
  document.getElementById("scorecard").classList.remove("visible");
  document.getElementById("submit-bar").style.display = "flex";

  const modId = document.getElementById("select-module").value;
  const diff = document.getElementById("select-difficulty").value;
  const limit = Number(document.getElementById("select-limit").value);

  let pool = allCases.filter(item => {
    const matchMod = modId === "all" || item.moduleId === modId;
    const matchDiff = diff === "all" || item.difficulty === diff;
    return matchMod && matchDiff;
  });

  if (pool.length === 0) {
    activeQuestions = [];
    renderQuestions();
    updateProgress();
    showBanner("Nessun quesito corrisponde ai filtri selezionati. Prova a selezionare 'Tutti i livelli' o 'Tutti i Moduli'.");
    return;
  }

  activeQuestions = shuffleArray(pool).slice(0, limit);
  renderQuestions();
  updateProgress();
}

function renderQuestions() {
  const container = document.getElementById("questions-container");
  container.innerHTML = "";

  activeQuestions.forEach((q, idx) => {
    const card = document.createElement("article");
    card.className = "question-card";
    card.id = `card-${q.id}`;

    const diffClass = (q.difficulty || "Standard").toLowerCase();
    const optionsHtml = q.options.map((optText, oIdx) => `
      <div class="option-item" data-qid="${q.id}" data-oidx="${oIdx}" role="radio" aria-checked="false" tabindex="0">
        <div class="option-radio">${LETTERS[oIdx]}</div>
        <div class="option-label">${escapeHtml(optText)}</div>
      </div>
    `).join("");

    const distractorsHtml = (q.rationaleDistractors || [])
      .map(d => `<li>${escapeHtml(d)}</li>`)
      .join("");

    card.innerHTML = `
      <div class="q-header">
        <div class="q-meta-left">
          <span class="q-number">Quesito ${idx + 1} di ${activeQuestions.length}</span>
          <span class="q-diff ${diffClass}">${escapeHtml(q.difficulty)}</span>
        </div>
        <span class="q-tag">${escapeHtml(q.tag)}</span>
      </div>
      <div class="q-context"><strong>Contesto Operativo:</strong> ${escapeHtml(q.context)}</div>
      <div class="q-text">${escapeHtml(q.text)}</div>
      <div class="options-list">
        ${optionsHtml}
      </div>
      <div class="debriefing-box" id="debrief-${q.id}">
        <div class="debrief-status" id="debrief-status-${q.id}"></div>
        <div class="debrief-section">
          <strong>Analisi dell'Auditor (Risposta Corretta ${LETTERS[q.correctIndex]}):</strong>
          <span>${escapeHtml(q.rationaleCorrect)}</span>
        </div>
        ${distractorsHtml ? `
          <div class="debrief-section">
            <strong>Analisi Distrattori:</strong>
            <ul class="distractors-list">${distractorsHtml}</ul>
          </div>
        ` : ""}
      </div>
    `;

    container.appendChild(card);
  });

  document.querySelectorAll(".option-item").forEach(item => {
    item.addEventListener("click", () => handleSelect(item.dataset.qid, Number(item.dataset.oidx)));
    item.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleSelect(item.dataset.qid, Number(item.dataset.oidx));
      }
    });
  });
}

function handleSelect(qid, oIdx) {
  if (isSubmitted) return;
  userSelections[qid] = oIdx;

  const card = document.getElementById(`card-${qid}`);
  card.classList.remove("unanswered-highlight");

  card.querySelectorAll(".option-item").forEach((el, idx) => {
    const isSel = idx === oIdx;
    el.classList.toggle("selected", isSel);
    el.setAttribute("aria-checked", isSel ? "true" : "false");
  });

  updateProgress();
}

function updateProgress() {
  const total = activeQuestions.length;
  const answered = Object.keys(userSelections).length;
  const pct = total > 0 ? Math.round((answered / total) * 100) : 0;

  document.getElementById("progress-text").textContent = `${answered} / ${total} risposte selezionate`;
  document.getElementById("progress-fill").style.width = `${pct}%`;

  if (answered === total && total > 0) {
    hideBanner();
  }
}

function submitAudit() {
  const total = activeQuestions.length;
  if (total === 0) return;

  const unanswered = activeQuestions.filter(q => userSelections[q.id] === undefined);
  if (unanswered.length > 0) {
    showBanner(`Mancano ${unanswered.length} ${unanswered.length === 1 ? "risposta" : "risposte"}: completa tutti i quesiti evidenziati prima di consegnare.`);
    unanswered.forEach(q => {
      document.getElementById(`card-${q.id}`).classList.add("unanswered-highlight");
    });
    document.getElementById(`card-${unanswered[0].id}`).scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  isSubmitted = true;
  hideBanner();
  document.getElementById("submit-bar").style.display = "none";

  const stats = loadProgressStats();
  let correctCount = 0;

  activeQuestions.forEach(q => {
    const chosen = userSelections[q.id];
    const isRight = chosen === q.correctIndex;
    if (isRight) correctCount++;

    stats.totalAttempts = (stats.totalAttempts || 0) + 1;
    if (isRight) {
      stats.totalCorrect = (stats.totalCorrect || 0) + 1;
      stats.completedIds[q.id] = true;
    }

    const card = document.getElementById(`card-${q.id}`);
    card.classList.add(isRight ? "graded-correct" : "graded-wrong");

    card.querySelectorAll(".option-item").forEach((el, idx) => {
      el.classList.add("locked");
      if (idx === q.correctIndex) {
        el.classList.add("correct-answer");
      } else if (idx === chosen && !isRight) {
        el.classList.add("wrong-selected");
      }
    });

    const debriefBox = document.getElementById(`debrief-${q.id}`);
    const debriefStatus = document.getElementById(`debrief-status-${q.id}`);
    debriefBox.classList.add("visible", isRight ? "pass" : "fail");
    debriefStatus.className = "debrief-status " + (isRight ? "pass" : "fail");
    debriefStatus.innerHTML = `
      <span>${isRight ? "&#10004; Conforme — Risposta Corretta" : `&#10008; Deviazione — Hai selezionato ${LETTERS[chosen]}`}</span>
      <span class="debrief-clause">${escapeHtml(q.clause)}</span>
    `;
  });

  saveProgressStats(stats);

  const pct = Math.round((correctCount / total) * 100);
  const scorecard = document.getElementById("scorecard");
  scorecard.classList.remove("level-high", "level-mid", "level-low");

  let verdict = "";
  let msg = "";

  if (pct >= 90) {
    scorecard.classList.add("level-high");
    verdict = "Pronto per Audit 3ª Parte";
    msg = "Padronanza eccellente dei requisiti IATF 16949, VDA 6.3 e Core Tools applicati al reparto.";
  } else if (pct >= 75) {
    scorecard.classList.add("level-high");
    verdict = "Conformità Solida";
    msg = "Buona tenuta tecnica. Rivedi il debriefing dei quesiti mancati per perfezionare le evidenze documentali.";
  } else if (pct >= 50) {
    scorecard.classList.add("level-mid");
    verdict = "Rischio NC Minore";
    msg = "Impostazione presente, ma alcune sfumature normative potrebbero generare osservazioni o NC Minori in audit.";
  } else {
    scorecard.classList.add("level-low");
    verdict = "Rischio NC Maggiore / Downgrading";
    msg = "Necessario consolidare i requisiti chiave prima dell'audit. Analizza i riferimenti normativi nel debriefing sottostante.";
  }

  document.getElementById("score-fraction").textContent = `${correctCount} / ${total}`;
  document.getElementById("score-percent").textContent = `(${pct}%)`;
  document.getElementById("verdict-badge").textContent = verdict;
  document.getElementById("scorecard-msg").textContent = msg;
  scorecard.classList.add("visible");
  scorecard.scrollIntoView({ behavior: "smooth", block: "start" });
}

function retryCurrentBattery() {
  userSelections = {};
  isSubmitted = false;
  document.getElementById("scorecard").classList.remove("visible");
  document.getElementById("submit-bar").style.display = "flex";
  renderQuestions();
  updateProgress();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function exportIATF72Report() {
  const total = activeQuestions.length;
  let correctCount = 0;
  activeQuestions.forEach(q => {
    if (userSelections[q.id] === q.correctIndex) correctCount++;
  });
  const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;

  const roleVal = document.getElementById("input-role").value.trim() || "Non specificato";
  const plantVal = document.getElementById("input-plant").value.trim() || "Non specificato";
  const modSelect = document.getElementById("select-module");
  const modLabel = modSelect.options[modSelect.selectedIndex].text;
  const nowStr = new Date().toLocaleString("it-IT");

  const lines = [
    "========================================================================",
    "VERBALE DI ADDESTRAMENTO E VERIFICA COMPETENZA — IATF 16949:2016 § 7.2",
    "========================================================================",
    `Data e Ora Sessione : ${nowStr}`,
    `Ruolo / Qualifica   : ${roleVal}`,
    `Stabilimento/Reparto: ${plantVal}`,
    `Modulo Verificato   : ${modLabel}`,
    `Esito Valutazione   : ${correctCount} / ${total} (${pct}%)`,
    `Giudizio Audit      : ${document.getElementById("verdict-badge").textContent}`,
    "========================================================================",
    ""
  ];

  activeQuestions.forEach((q, idx) => {
    const chosen = userSelections[q.id];
    const ok = chosen === q.correctIndex;
    lines.push(`[${idx + 1}] ${q.id} | ${ok ? "CONFORME" : "NON CONFORME"} | ${q.clause}`);
    lines.push(`Quesito: ${q.text}`);
    lines.push(`Risposta fornita : ${LETTERS[chosen]} — ${q.options[chosen]}`);
    if (!ok) {
      lines.push(`Risposta attesa  : ${LETTERS[q.correctIndex]} — ${q.options[q.correctIndex]}`);
    }
    lines.push("------------------------------------------------------------------------");
  });

  const blob = new Blob([lines.join("
")], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Verbale_Addestramento_IATF_7_2_${new Date().toISOString().slice(0, 10)}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function showBanner(msg) {
  const el = document.getElementById("banner-alert");
  el.textContent = msg;
  el.classList.add("visible");
}

function hideBanner() {
  document.getElementById("banner-alert").classList.remove("visible");
}

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

document.getElementById("select-module").addEventListener("change", () => {
  updateModuleDescription();
  startNewSession();
});
document.getElementById("select-difficulty").addEventListener("change", startNewSession);
document.getElementById("select-limit").addEventListener("change", startNewSession);
document.getElementById("btn-new-session").addEventListener("click", startNewSession);
document.getElementById("btn-reset-storage").addEventListener("click", () => {
  localStorage.removeItem(getStorageKey());
  updateStorageBadge();
});
document.getElementById("btn-submit").addEventListener("click", submitAudit);
document.getElementById("btn-retry").addEventListener("click", retryCurrentBattery);
document.getElementById("btn-export-72").addEventListener("click", exportIATF72Report);

bootstrapApp();
