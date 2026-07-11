// popup.js

const btnCapture  = document.getElementById("btn-capture");
const fileInput   = document.getElementById("file-input");
const popupResult = document.getElementById("popup-result");
const popupLoading = document.getElementById("popup-loading");
const popupOutput  = document.getElementById("popup-output");
const resVerdict  = document.getElementById("res-verdict");
const resBar      = document.getElementById("res-bar");
const resScore    = document.getElementById("res-score");
const resSummary  = document.getElementById("res-summary");

// ── Bouton capture zone ──────────────────────────────────────────────────────

btnCapture.addEventListener("click", async () => {
  // Fermer le popup (Chrome le ferme automatiquement lors de la capture)
  // Envoyer le signal au background pour activer le sélecteur dans l'onglet actif
  await chrome.runtime.sendMessage({ type: "START_CAPTURE" });
  window.close();
});

// ── Upload manuel ────────────────────────────────────────────────────────────

fileInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  showLoading();

  try {
    const dataUrl = await fileToDataUrl(file);
    const result  = await chrome.runtime.sendMessage({
      type: "PROCESS_IMAGE",
      dataUrl,
    });

    if (!result.success) {
      showError(result.error);
      return;
    }

    showResult(result.result);
  } catch (err) {
    showError(err.message);
  }
});

// ── Helpers ──────────────────────────────────────────────────────────────────

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload  = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Lecture du fichier échouée."));
    reader.readAsDataURL(file);
  });
}

function showLoading() {
  popupResult.style.display  = "block";
  popupLoading.style.display = "flex";
  popupOutput.style.display  = "none";
}

function showResult(data) {
  popupLoading.style.display = "none";
  popupOutput.style.display  = "block";

  const { factcheck } = data;
  const score   = factcheck.trust_score || 0;
  const verdict = factcheck.verdict || "—";

  resVerdict.textContent = verdict;
  resVerdict.className   = "res-verdict";

  if (score >= 80) resVerdict.classList.add("v-true");
  else if (score >= 50) resVerdict.classList.add("v-mixed");
  else resVerdict.classList.add("v-false");

  resBar.style.width  = score + "%";
  resScore.textContent = score + "%";

  if (score >= 80)      resBar.style.background = "#2ecc71";
  else if (score >= 50) resBar.style.background = "#f39c12";
  else                  resBar.style.background = "#e74c3c";

  resSummary.textContent = factcheck.summary || "";
}

function showError(msg) {
  popupLoading.style.display = "none";
  popupOutput.style.display  = "block";
  resSummary.textContent = "⚠️ " + (msg || "Erreur inconnue.");
  resVerdict.textContent  = "Erreur";
}
