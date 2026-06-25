# Privacy Policy for BassForge X

**Effective Date:** June 24, 2026

At BassForge X, we are committed to maintaining the trust and confidence of our users. This Privacy Policy outlines how we handle data within the BassForge X Chrome Extension (the "Extension").

## 1. Personal and Sensitive Information

BassForge X **does not collect, store, or transmit** any personal or sensitive user data. 
- **No Analytics**: We do not use third-party analytics trackers or logging libraries.
- **No Account Needed**: You do not need to register an account or provide email addresses to use the Extension.
- **No Location Tracking**: We do not access or record your location or IP address.

## 2. Audio Processing Data (Local Processing Only)

To provide audio enhancements, visualizers, and AI audio classifications, the Extension accesses and processes browser audio streams using the Web Audio API.
- **100% Local**: All digital signal processing (DSP), Fast Fourier Transform (FFT) analysis, spectral evaluations, and genre classification computations run **entirely locally** on your device.
- **No Transmission**: No audio signals, spectral waveforms, website URLs, or metadata are ever transmitted to external servers, cloud services, or third parties.
- **No Recording**: The Extension does not record, capture, or write audio data to disk. The processing is real-time and volatile.

## 3. Extension Storage & Settings Synchronization

- **Local Storage**: The Extension stores settings (equalizer bands, custom presets, and website profile configurations) on your local device via the `chrome.storage.local` API.
- **Optional Chrome Sync**: If you choose to enable the optional "Cloud Sync Ready" feature, your settings are synchronized across your devices using Chrome's native `chrome.storage.sync` API. This data is handled securely by Google's Chrome Sync service, and no settings are exposed to us or other servers.

## 4. Permissions Disclosures

The Extension requests the following permissions for functional purposes only:
- `activeTab`: Used to capture and intercept the audio element of the currently focused tab.
- `storage`: Used to persist user settings and custom presets.
- `scripting`: Used to inject content scripts into the active page for audio capturing.

## 5. Changes to This Privacy Policy

We may update this Privacy Policy from time to time. Any changes will be posted within this file and updated in the Chrome Web Store listing. Your continued use of the Extension constitutes acceptance of any updates.

## 6. Contact

If you have any questions or feedback regarding this policy, feel free to open a ticket on the GitHub repository or contact the project developer.
