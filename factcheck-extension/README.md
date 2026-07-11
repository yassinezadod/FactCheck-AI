# 🔍 AI Fact Check — Extension Chrome

Extension Chrome qui capture une zone de l'écran, extrait le texte par OCR, puis vérifie les informations via une API de fact-checking.

---

## 📦 Installation (mode développeur)

1. Téléchargez et décompressez le dossier `factcheck-extension/`
2. Ouvrez Chrome → `chrome://extensions/`
3. Activez le **Mode développeur** (interrupteur en haut à droite)
4. Cliquez sur **"Charger l'extension non empaquetée"**
5. Sélectionnez le dossier `factcheck-extension/`
6. L'icône 🔍 apparaît dans la barre d'outils Chrome ✅

---

## 🚀 Utilisation

### Capture de zone (comme Copyfish)
1. Cliquez sur l'icône 🔍 dans la barre Chrome
2. Cliquez sur **"Capturer une zone"**
3. L'écran s'assombrit — tracez un rectangle sur la zone à analyser
4. Relâchez : le texte est extrait et analysé automatiquement
5. Le panneau de résultat s'affiche directement sur la page
6. Appuyez sur **Échap** pour annuler

### Import d'image
1. Cliquez sur l'icône 🔍
2. Cliquez sur **"Importer une image"**
3. Choisissez votre fichier image
4. Le résultat s'affiche dans le popup

---

## 📊 Résultat affiché

| Champ | Description |
|-------|-------------|
| **Texte extrait** | Texte détecté par OCR.space |
| **Verdict** | صحيح / خاطئ / مضلل (vrai / faux / trompeur) |
| **Score de fiabilité** | Pourcentage de 0 à 100% |
| **Résumé** | Explication de la vérification |
| **Sources** | Liens vers les sources utilisées |

---

## 🔧 Architecture

```
factcheck-extension/
├── manifest.json      ← Configuration de l'extension (MV3)
├── background.js      ← Service Worker : capture + appels API
├── content.js         ← Sélecteur de zone + panneau flottant
├── content.css        ← Styles injectés dans les pages
├── popup.html         ← Interface du popup
├── popup.css          ← Styles du popup
├── popup.js           ← Logique du popup
└── icons/             ← Icônes 16/32/48/128px
```

---

## 🔑 APIs utilisées

- **OCR.space** — Extraction de texte depuis les images
- **FactCheck API** — `https://factcheck-backend.fastapicloud.dev/api/v1/check`

---

## ⚠️ Notes

- Fonctionne sur tous les sites (réseaux sociaux, actualités, etc.)
- Le panneau de résultat est **déplaçable** par glisser-déposer
- Compatible avec les écrans Retina (devicePixelRatio)
