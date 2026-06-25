# Developer Installation & Build Guide

This guide explains how to build, test, and load **BassForge X** locally for development or store submission.

## Prerequisites

Ensure you have the following installed on your machine:
- **Node.js** (v18.0.0 or higher recommended)
- **NPM** (v9.0.0 or higher)
- **Google Chrome** (or any Chromium-based browser supporting MV3 extensions)

## 1. Install Dependencies

Clone the repository and install packages:
```bash
npm install
```

## 2. Compilation and Build Pipeline

The project uses TypeScript and a custom script (`build.js`) to bundle React code, worker files, and extension scripts:
- **Development Build**: Compile and build assets:
  ```bash
  npm run build
  ```
- **Distribution Directory**: The build pipeline compiles everything cleanly into the `dist/` directory in the project root:
  - `dist/popup/index.html` (Main Pop-up Interface)
  - `dist/popup/verification.html` (Verification diagnostics bench)
  - `dist/content-isolated.js` (Isolated world extension bridge)
  - `dist/content-main.js` (Main world audio context interceptor and DSP engine)
  - `dist/background.js` (MV3 Service Worker for URL monitoring and tab updates)
  - `dist/worklets.js` (AudioWorklet processor module)
  - `dist/manifest.json` (Extension configurations)

## 3. Run Automated Tests

The validation suite uses Vitest to confirm presets, default configurations, and profiles map correctly:
```bash
npm run test
```

## 4. Loading the Extension in Google Chrome

To load the extension into your browser:
1. Open Google Chrome and type `chrome://extensions/` in the URL bar.
2. Toggle the **Developer mode** switch in the top-right corner to **ON**.
3. Click the **Load unpacked** button in the top-left corner.
4. Select the **`dist`** directory located in the root of this project folder.
5. The **BassForge X** card will appear, displaying version details and active statuses.

## 5. Development workflow & Reloads
- When modifying pop-up TSX/CSS components or background worker files, re-run `npm run build` to compile changes.
- Click the **Refresh/Reload icon** on the extension card inside `chrome://extensions/` to load the updated scripts.
- Open the extension icon, pin the popup, and inspect the debug console by right-clicking inside the popup and choosing **Inspect**.
