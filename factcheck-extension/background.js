// background.js — Service Worker

// Écoute les messages du content script et du popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {

  // Le content script demande à capturer l'écran
  if (message.type === "CAPTURE_SCREENSHOT") {
    chrome.tabs.captureVisibleTab(sender.tab.windowId, { format: "png" }, (dataUrl) => {
      if (chrome.runtime.lastError) {
        sendResponse({ success: false, error: chrome.runtime.lastError.message });
      } else {
        sendResponse({ success: true, dataUrl });
      }
    });
    return true; // Réponse async
  }

  // Envoyer l'image croppée vers le backend OCR + FactCheck
  if (message.type === "PROCESS_IMAGE") {
    processImage(message.dataUrl)
      .then((result) => sendResponse({ success: true, result }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }

  // Le popup demande à activer le mode capture dans l'onglet actif
  if (message.type === "START_CAPTURE") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { type: "ACTIVATE_SELECTOR" }, (response) => {
          sendResponse(response || { success: true });
        });
      }
    });
    return true;
  }

});

// ─── Traitement de l'image : OCR → Fact Check ───────────────────────────────

async function processImage(dataUrl) {
  // 1) Convertir le dataUrl base64 en Blob
  const blob = dataUrlToBlob(dataUrl);

  // 2) Appel OCR.space
  const formData = new FormData();
  formData.append("apikey", "K82378068188957");
  formData.append("language", "fre");
  formData.append("OCREngine", "3");
  formData.append("base64Image", dataUrl); // OCR.space accepte base64 directement

  const ocrResponse = await fetch("https://api.ocr.space/parse/image", {
    method: "POST",
    body: formData,
  });

  const ocrData = await ocrResponse.json();

  if (!ocrData.ParsedResults || ocrData.ParsedResults.length === 0) {
    throw new Error("Impossible d'extraire le texte de l'image.");
  }

  const extractedText = ocrData.ParsedResults[0].ParsedText.trim();

  if (!extractedText) {
    throw new Error("Aucun texte détecté dans cette zone.");
  }

  // 3) Appel Fact Check API
  const factResponse = await fetch(
    "https://factcheck-backend.fastapicloud.dev/api/v1/check",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ post_content: extractedText }),
    }
  );

  if (!factResponse.ok) {
    throw new Error("Erreur de l'API Fact Check.");
  }

  const factData = await factResponse.json();

  return {
    ocr: extractedText,
    factcheck: factData,
  };
}

function dataUrlToBlob(dataUrl) {
  const [header, data] = dataUrl.split(",");
  const mime = header.match(/:(.*?);/)[1];
  const binary = atob(data);
  const array = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) array[i] = binary.charCodeAt(i);
  return new Blob([array], { type: mime });
}
