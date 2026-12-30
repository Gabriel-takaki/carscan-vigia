# Changelog

## Unreleased

- Added a real-data trip mode for iPhone with a conventional Corolla Cross profile, separate vehicle histories, native BLE and optional GPS collection, CSV export and local k-nearest-neighbor analysis.

- Added on-device audio screening for sustained and repeated high tones. The accessory belt model separates inspection suggestions from the segment marked by the driver.
- Added real module voltage history, selectable baseline and an optional read-only Polo BCM fault count. No fault clearing or actuator commands.
- Added a stationary tachometer with local history, bank 1 fuel trims, coolant temperature and optional iPhone motion measurements. Missing readings remain empty.
- Added a macOS Bluetooth helper for the debug iOS simulator. A real Polo test captured 136 samples with the vehicle stationary.
- Fixed interrupted readings when two CAN modules returned slightly different RPM values. The tachometer now tracks one source and checks every speed response.

## 0.5.0 — 2026-12-29

- Added an offline Polo reference library with 126 original illustrations across 17 systems, searchable by function, system and powertrain.
- Linked the three P0171 demo regions to individual models and added a standalone viewer with GLB downloads, a CSV index and a printable parts list.
- Added mobile navigation and geometry tests, GLB round-trip checks and an offline browser test with a static fallback.

## 0.4.0 — 2026-12-29

- [First field check on a Volkswagen Polo](docs/validacoes/2026-12-29-polo/). The iPhone received all six signals in 16 BLE rounds and saved 19.74 seconds of audio with the check-up. The app marked it partial because the engine regime was unspecified.
- Added optional iPhone microphone capture from the first OBD2 request through the code check, local playback from history, and a five-second microphone test.
- Kept partial recordings with interrupted readings only when saved. Added tests for cancellation, unavailable audio, permission refusal, and reopening a check-up through a simulated native bridge.
- Added an interactive generic engine to the P0171 demonstration with selectable intake, manifold, and fuel assemblies.

## 0.3.0 — 2026-12-29

- Added the Capacitor iPhone POC, local garage, on-device plate recognition, guided onboarding and a five-chapter 3D tutorial.
- Added read-only ELM327 BLE acquisition, separate demonstrations, service records, warnings and trend charts per vehicle.
- Added WebKit and Chromium flows and an ARM64 bundle check. Verified local storage across launches, generated plate recognition, the 3D tutorial and demo comparisons on an iPhone 17 Pro using a separate test database. Camera and physical adapter validation are pending.

## 0.2.0 — 2026-12-25

- New minimal, neutral responsive visual system.
- Introduced FastAPI and SQLAlchemy local-first backend with session provenance, samples, DTCs, metadata artifacts, interventions, reports and comparisons.
- Independent read-only OBD2 response decoder, bounded ingestion and explicit deny policy.
- Added synthetic fixtures, CI and tests, reference research and safety documentation.
- Added an opt-in Wi-Fi ELM327 collector and normalized CSV importer (not validated on hardware).

## 0.1.0 — 2026-12-25

- Initial browser-only condition monitoring experiment (superseded by 0.2.0).
