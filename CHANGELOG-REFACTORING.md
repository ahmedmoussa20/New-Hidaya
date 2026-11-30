# Hidaya – Refactoring and Bug Fixes

## Changes
- Fixed the literal backslash-n between the game mascot and question-rendering functions in `kids-games.html`, which caused a JavaScript parse error.
- Added safe LocalStorage helpers and shared language state through `HidayaCore` in `hidaya-ui.js`.
- Updated `hidaya-dashboard.js` to use the shared language helper while retaining a safe fallback.
- Extracted prayer-time behavior into `hidaya-prayer.js`.
- Restored previously saved coordinates or manually entered city addresses, and persisted manually selected cities.
- Removed the obsolete prayer controller from `index.html`; the home page does not contain its required prayer-widget elements.
- Bumped the Service Worker cache generation to v8. Cache writes are awaited within the fetch response promise, avoiding late calls to `event.waitUntil()`.

## Verification scope
This is a first refactoring pass. JavaScript syntax and local-reference checks were run on the packaged working tree. Browser end-to-end, device-specific geolocation, external API availability, audio playback and visual regression testing remain to be performed.
