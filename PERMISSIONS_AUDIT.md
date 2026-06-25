# Manifest V3 Permissions & Security Audit

This document justifies the permissions declared in `manifest.json` for security audits and submission to the Chrome Web Store.

## Manifest Configuration Review

The active `manifest.json` configurations are declared as:
```json
{
  "manifest_version": 3,
  "name": "BassForge X",
  "version": "1.0.0",
  "permissions": [
    "activeTab",
    "storage",
    "scripting font"
  ],
  "host_permissions": [
    "http://*/*",
    "https://*/*"
  ]
}
```

---

## 1. Declared Permissions Audit

### `activeTab`
- **Purpose**: Used to query the current active browser tab details (specifically URL) inside the popup UI to resolve matching website profiles.
- **Security Impact**: Safe. It grants temporary host access to the active tab upon user interaction with the extension icon, avoiding broad read access across all tabs.

### `storage`
- **Purpose**: Used to persist the state of the equalizer, limiter, spatializer, custom presets created by the user, and website profiles database.
- **Security Impact**: Local execution only. Data is stored entirely locally on the user's browser client and is not shared with any external servers. Optionally uses standard secure Google Chrome Sync API for cross-device syncing.

### `scripting`
- **Purpose**: Used to inject `content-isolated.js` (bridging script) and `content-main.js` (audio intercepting DSP script) dynamically upon extension installation, reload, or tab updates.
- **Security Impact**: Crucial for real-time injection. This permission allows the extension worker to programmatically execute script files in target frames, matching MV3 sandboxing specifications.

---

## 2. Host Permissions (`host_permissions`)

- **Configuration**: `"http://*/*"`, `"https://*/*"`
- **Purpose**: The extension requires host access to inject audio intercepting scripts into media playing websites. This is required because websites like Spotify, YouTube, and SoundCloud play audio within different top-level domain origins, and the audio capturing script must execute within the `MAIN` world context of those pages.
- **MV3 Compliance**: All script executions target local resources loaded from the extension bundle. No remote scripts are fetched or executed, complying with MV3 strict CSP policies.

---

## 3. Sandboxing & Content Security Policy (CSP)

- **Main World CSP**: Page scripts are prohibited from accessing extension-private parameters because the script is executed within the page context itself but does not reference any external network interfaces.
- **Local Analytics**: Audio classification and telemetry logging occur locally in the script heap. No tracking pixels or external network payloads are generated, matching strict privacy specifications.
