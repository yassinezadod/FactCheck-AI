// content.js — Injection dans toutes les pages
// Gère la sélection de zone à la souris (comme Copyfish)

let isSelecting = false;
let overlay = null;
let selectionBox = null;
let startX = 0, startY = 0;

// ─── Écoute les messages du background ──────────────────────────────────────

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "ACTIVATE_SELECTOR") {
    activateSelector();
    sendResponse({ success: true });
  }
});

// ─── Activation du mode sélection ───────────────────────────────────────────

function activateSelector() {
  if (isSelecting) return;
  isSelecting = true;

  // Overlay transparent qui bloque les clics sur la page
  overlay = document.createElement("div");
  overlay.id = "factcheck-overlay";
  document.body.appendChild(overlay);

  // Curseur crosshair + message
  showToast("Sélectionnez une zone à analyser...");

  overlay.addEventListener("mousedown", onMouseDown);
  overlay.addEventListener("mousemove", onMouseMove);
  overlay.addEventListener("mouseup", onMouseUp);

  // Annuler avec Echap
  document.addEventListener("keydown", onKeyDown);
}

function deactivateSelector() {
  isSelecting = false;
  if (overlay) { overlay.remove(); overlay = null; }
  if (selectionBox) { selectionBox.remove(); selectionBox = null; }
  document.removeEventListener("keydown", onKeyDown);
}

// ─── Gestion de la sélection ─────────────────────────────────────────────────

let isDragging = false;

function onMouseDown(e) {
  isDragging = true;
  startX = e.clientX;
  startY = e.clientY;

  if (selectionBox) selectionBox.remove();
  selectionBox = document.createElement("div");
  selectionBox.id = "factcheck-selection";
  document.body.appendChild(selectionBox);

  updateBox(e.clientX, e.clientY);
}

function onMouseMove(e) {
  if (!isDragging) return;
  updateBox(e.clientX, e.clientY);
}

function onMouseUp(e) {
  if (!isDragging) return;
  isDragging = false;

  const rect = getSelectionRect(startX, startY, e.clientX, e.clientY);

  // Trop petite sélection → annuler
  if (rect.width < 10 || rect.height < 10) {
    deactivateSelector();
    return;
  }

  // Capturer et traiter
  captureAndProcess(rect);
}

function onKeyDown(e) {
  if (e.key === "Escape") {
    deactivateSelector();
    showToast("Capture annulée.", "info");
  }
}

// ─── Calcul du rectangle de sélection ───────────────────────────────────────

function updateBox(currentX, currentY) {
  const rect = getSelectionRect(startX, startY, currentX, currentY);
  selectionBox.style.left   = rect.x + "px";
  selectionBox.style.top    = rect.y + "px";
  selectionBox.style.width  = rect.width + "px";
  selectionBox.style.height = rect.height + "px";
}

function getSelectionRect(x1, y1, x2, y2) {
  return {
    x:      Math.min(x1, x2),
    y:      Math.min(y1, y2),
    width:  Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
  };
}

// ─── Capture + crop + envoi ──────────────────────────────────────────────────

async function captureAndProcess(rect) {
  // Cacher l'overlay et la sélection pour la capture propre
  if (overlay) overlay.style.display = "none";
  if (selectionBox) selectionBox.style.display = "none";

  // Demander la capture au background
  const response = await chrome.runtime.sendMessage({ type: "CAPTURE_SCREENSHOT" });

  // Réafficher (puis supprimer)
  deactivateSelector();

  if (!response.success) {
    showToast("Erreur lors de la capture.", "error");
    return;
  }

  // Crop de la zone sélectionnée
  const croppedDataUrl = await cropImage(response.dataUrl, rect);

  // Afficher le panneau de résultat en état "chargement"
  showResultPanel(null, croppedDataUrl);

  // Envoyer au background pour OCR + FactCheck
  const result = await chrome.runtime.sendMessage({
    type: "PROCESS_IMAGE",
    dataUrl: croppedDataUrl,
  });

  if (!result.success) {
    updateResultPanel({ error: result.error });
    return;
  }

  updateResultPanel(result.result);
}

// Crop via canvas
function cropImage(dataUrl, rect) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      // devicePixelRatio pour les écrans Retina
      const dpr = window.devicePixelRatio || 1;
      const canvas = document.createElement("canvas");
      canvas.width  = rect.width  * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(
        img,
        rect.x * dpr, rect.y * dpr, rect.width * dpr, rect.height * dpr,
        0, 0, canvas.width, canvas.height
      );
      resolve(canvas.toDataURL("image/png"));
    };
    img.src = dataUrl;
  });
}

// ─── Panneau de résultat flottant ────────────────────────────────────────────

let resultPanel = null;

function showResultPanel(data, previewUrl) {
  if (resultPanel) resultPanel.remove();

  resultPanel = document.createElement("div");
  resultPanel.id = "factcheck-panel";
  resultPanel.innerHTML = `
    <div class="fcp-header">
      <span class="fcp-logo">🔍 AI Fact Check</span>
      <button class="fcp-close" id="fcp-close-btn">✕</button>
    </div>
    <div class="fcp-preview">
      <img src="${previewUrl}" alt="Zone capturée" />
    </div>
    <div class="fcp-body" id="fcp-body">
      <div class="fcp-loading">
        <div class="fcp-spinner"></div>
        <span>Analyse en cours…</span>
      </div>
    </div>
  `;

  document.body.appendChild(resultPanel);

  document.getElementById("fcp-close-btn").addEventListener("click", () => {
    resultPanel.remove();
    resultPanel = null;
  });

  // Drag du panneau
  makeDraggable(resultPanel, resultPanel.querySelector(".fcp-header"));
}

function updateResultPanel(data) {
  const body = document.getElementById("fcp-body");
  if (!body) return;

  if (data.error) {
    body.innerHTML = `<div class="fcp-error">⚠️ ${data.error}</div>`;
    return;
  }

  const { ocr, factcheck } = data;
  const score = factcheck.trust_score || 0;
  const verdict = factcheck.verdict || "—";

  let verdictClass = "neutral";
  if (score >= 80) verdictClass = "true";
  else if (score >= 50) verdictClass = "mixed";
  else verdictClass = "false";

  const sourcesHtml = (factcheck.sources && factcheck.sources.length > 0)
    ? factcheck.sources.map(s =>
        `<li><a href="${s.url}" target="_blank" rel="noopener">${s.title}</a></li>`
      ).join("")
    : "<li class='fcp-no-source'>Aucune source trouvée.</li>";

  body.innerHTML = `
    <section class="fcp-section">
      <label>Texte extrait</label>
      <div class="fcp-ocr-text">${escapeHtml(ocr)}</div>
    </section>

    <section class="fcp-section fcp-verdict-section">
      <label>Verdict</label>
      <div class="fcp-verdict fcp-verdict--${verdictClass}">${verdict}</div>
    </section>

    <section class="fcp-section">
      <label>Score de fiabilité — <strong>${score}%</strong></label>
      <div class="fcp-bar-track">
        <div class="fcp-bar-fill fcp-bar--${verdictClass}" style="width:${score}%"></div>
      </div>
    </section>

    <section class="fcp-section">
      <label>Résumé</label>
      <p class="fcp-summary">${escapeHtml(factcheck.summary || "")}</p>
    </section>

    <section class="fcp-section">
      <label>Sources</label>
      <ul class="fcp-sources">${sourcesHtml}</ul>
    </section>
  `;
}

// ─── Drag du panneau ─────────────────────────────────────────────────────────

function makeDraggable(el, handle) {
  let ox = 0, oy = 0, mx = 0, my = 0;

  handle.addEventListener("mousedown", (e) => {
    e.preventDefault();
    mx = e.clientX; my = e.clientY;
    document.addEventListener("mousemove", drag);
    document.addEventListener("mouseup", stopDrag);
  });

  function drag(e) {
    ox = mx - e.clientX; oy = my - e.clientY;
    mx = e.clientX;      my = e.clientY;
    el.style.top  = (el.offsetTop  - oy) + "px";
    el.style.left = (el.offsetLeft - ox) + "px";
    el.style.right = "auto";
  }

  function stopDrag() {
    document.removeEventListener("mousemove", drag);
    document.removeEventListener("mouseup", stopDrag);
  }
}

// ─── Toast notification ───────────────────────────────────────────────────────

function showToast(msg, type = "info") {
  const existing = document.getElementById("factcheck-toast");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.id = "factcheck-toast";
  toast.className = `fct-toast fct-${type}`;
  toast.textContent = msg;
  document.body.appendChild(toast);

  setTimeout(() => toast.remove(), 3000);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
