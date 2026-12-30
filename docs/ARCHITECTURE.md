# Architecture decisions (ADR-style)

## ADR-001 — Ingestion contract before hardware driver

Input is an ordered session of timestamped observations, per field and vehicle. Separating acquisition and analysis supports CSV replay on the Mac and native BLE on the iPhone. Readings retain their normalized values, source and operating regime. The browser does not connect to vehicle controllers.

## ADR-002 — Deny arbitrary ECU access

An externally supplied arbitrary command would be unsafe. The API decodes an allowlist of generic, read-only OBD commands. The optional Wi-Fi TCP collector uses a second allowlist; it will never dispatch ECU-control or coding commands. **AT commands configure the adapter**, not the ECU. The online server must not acquire network access to arbitrary vehicle hardware.

## ADR-003 — Condition inference is deterministic and explainable

`condition.evaluate` returns documented findings and a quality report. LTFT example thresholds are not calibrations for the VW Polo or any other model. Evaluation requires a warm-idle regime with sufficient comparable points, and checks no other modules beyond the supplied observations. No model creates a root-cause diagnosis.

## ADR-004 — Local-first, storage per research asset

The v0.2 reference deployment is local. SQLite WAL is sufficient for a single local writer. For production, the project needs migrations, PostgreSQL, ownership and access controls per vehicle, device identity, encryption policy, retention and hardened deployment before collecting real users' data. VIN is optional and should be anonymized when sharing reports.

## ADR-005 — Experiment evidence must be reproducible

The synthetic dataset generator is deterministic. Each session stores provenance; DTCs have explicit states, media is represented by metadata-only SHA256, and reports expose all samples used. Evaluation is re-run from raw samples, and no old findings are carried forward.

## ADR-006 — Local iPhone application

The existing browser dashboard and FastAPI workflow remain independent. The [mobile client](../apps/mobile/README.md) shares the six signal names, session conditions, demonstration scenarios and interpretation rules. Capacitor bundles React, assets and Three.js on the phone while providing native CoreBluetooth, SQLite and Apple Vision. The web preview exercises the same React screens with IndexedDB. A PWA alone cannot supply the native modules in this implementation. Expo and a full Swift rewrite would require a separate UI implementation.

The `Acquisition` contract in `apps/mobile/src/diagnostics` accepts a vehicle identifier, cancellation signal, progress and connection callbacks. It returns a typed session. The app filters by vehicle and acquisition mode before rendering, comparing or generating warnings. A retry never silently changes mode. An empty DTC array represents a successful query with no codes. A null result means the query was unavailable. A previous code remains labelled as unverified until the next successful response.

BLE uses service discovery and checks notification and transmission properties. Candidate 16-bit service/receive/send combinations are `FFF0/FFF1/FFF2`, `FFE0/FFE1/FFE1`, `18F0/2AF0/2AF1` and Nordic UART service 1 with receive 3 and send 2. A matching profile still requires an accepted adapter identity and a valid ECU reading. The encoder allows adapter commands `ATI`, `ATE0`, `ATL0`, `ATH0`, `ATSP0`, `ATDPN` and OBD queries `010C`, `010D`, `0105`, `0142`, `0106`, `0107`, `03`. No arbitrary command input is exposed.

The live meter also requests `ATH1` to distinguish CAN responders. An iOS simulator debug build can use the macOS helper and local cache files to query an ELM over BLE. Its sample rows (`rpm:`) never enter check-up comparisons. Voltage and each interleaved fuel reading have separate timestamps. Missing answers remain absent.

The optional Polo 2026 BCM operation runs only after verifying protocol 6, zero speed and the expected standard OBD response. It uses a fixed receive filter and header for one read-only UDS count (`19 01 09`). Both transports restore the functional OBD header and default filter after that query. The result is distinct from engine trouble codes. No arbitrary payload, security access, actuator or coding operation is available. The [VAG address list](https://github.com/ConnorHowell/vag-uds-ids) suggests the 70E/778 pair for central electrics. A matching response from the actual vehicle is required. See the [ELM327 reference](https://www.elmelectronics.com/wp-content/uploads/2017/01/ELM327DS.pdf#page=48) for receive filters.

The garage stores one serialized record per entity and an active vehicle key. A service and an updated odometer are saved in a single transaction. Photos are stored separately on iOS. No external lookup provider, account service or data synchronization is configured.

The native EngineAudio plugin uses AVAudioRecorder with the built-in microphone, mono AAC in M4A, and a 180-second upper bound. The app requests permission before connecting. Recording starts after adapter identification and setup, immediately before the first PID query. A finally block closes the file even on errors. The session stores the capture start time in Unix milliseconds, actual audio duration, sample rate and interruption flag. Sensor timestamps reflect message receipt. The two clocks give approximate alignment without sample-level synchronization.

The private file path is derived from the check-up ID under `Library/NoCloud/VigiaAudio`. SQLite stores metadata separately. A failed database write can be retried. The app removes discarded recordings and reconciles unreferenced files on startup after reading the garage. The five-second preview uses its own temporary ID and never creates a session. Demo readings never open the microphone. The P0171 demo includes a generic three-cylinder model with three selectable assemblies and a text fallback.

Standalone belt recordings (`sound:`) use the same private file store and are included in startup reconciliation. Imported audio stays in memory. The client decodes the audio offline at 22.05 kHz, applies a 1024-sample Hann window with a 512-sample hop and groups prominent spectral peaks between 1.2 and 7 kHz by time and frequency. This experimental screen has no validated sensitivity or specificity for a material defect. The belt illustration can highlight the entire component as a possible inspection target. A specific red segment comes only from a user observation (`belt:`), scoped to that recording.

## ADR-007 — Trip recording on iOS

The travel profile is separate from the selected garage vehicle. A BLE scan may run only on the setup screen. The Swift process owns the active recording independently of the WebView. The bridge only accepts a selected BLE identifier, vehicle metadata and recording options. The trip protocol uses fixed adapter setup and generic Mode 01 PIDs listed in `TripPID`. Each signal stays pinned to its first accepted responder. Initial speed responses must agree on zero. Once recording, the sampler continues across changes of speed. Speed and RPM have priority. A reconnect starts another segment and only targets the originally selected reader.

The native journal stores an append-only CSV and atomic JSON metadata per trip under `Library/NoCloud/VigiaTrips`. The app excludes this directory from backups. The timestamp is elapsed time at receipt. GPS coordinates are discarded, and phone motion is the magnitude of user acceleration in m/s². The recorder flushes the file roughly every three seconds during reception. On startup, a previously active log is marked interrupted and recovery stops at the last complete line. Reopening a report reads pages up to 256 KiB and recomputes the analysis. No observations are interpolated across BLE reconnects or speed gaps over four seconds.

The local k-NN model uses 20-second medians and compares up to eleven other windows of similar speed, RPM and load, excluding the target feature. It ranks deviations by robust residual, with a noise floor per signal. These are within-trip screening results. They have no vehicle-specific diagnostic validation. Tests in `scripts/trip-tests` and `src/trip/analysis.test.ts` exercise file recovery and 90 minutes of test workload. Validate the actual BLE and lock-screen duty cycle separately on the vehicle.

## Current endpoints

- `GET /healthz` and `GET /v1/capabilities`
- `POST /v1/vehicles`, `GET /v1/vehicles`
- `POST /v1/vehicles/{id}/sessions`, `GET /v1/vehicles/{id}/sessions`
- `POST /v1/sessions/{id}/samples`, `GET /v1/sessions/{id}/samples`
- `POST /v1/sessions/{id}/dtcs`, `POST /v1/sessions/{id}/artifacts`
- `POST /v1/sessions/{id}/evaluate`, `GET /v1/sessions/{id}/report`
- `GET /v1/vehicles/{id}/compare?left=...&right=...`
- `POST /v1/interventions`, `PATCH /v1/interventions/{id}`, `GET /v1/vehicles/{id}/interventions`
- `POST /v1/obd/decode`, `GET /v1/audit`, `POST /v1/demo/seed` (dev only)

## Next engineering milestones

1. Repeat the [first BLE acquisition](validacoes/2026-12-29-polo/) under documented conditions and cross-check sensor readings against an independent device.
2. Record the physical adapter's GATT profile, supported responses and interruptions.
3. ISO-TP response assembly, negative responses, supported-PID discovery and proper source ECU attribution.
4. Measure recording onset and OBD2 response latency on hardware. Evaluate controlled acoustic comparisons and vibration acquisition.
5. Stateful baseline comparison by regime, confidence/coverage estimates, and an annotated evaluation set collected with workshop assistance.
