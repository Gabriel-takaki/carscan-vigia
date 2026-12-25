# Architecture decisions (ADR-style)

## ADR-001 — Ingestion contract before hardware driver

Input is an ordered session of timestamped observations, per field and vehicle. Acquisition and analysis are separate, allowing CSV replay and future BLE adapters. Readings are stored in their original normalized numeric values, alongside source and operating regime. The browser does not connect to vehicle controllers.

## ADR-002 — Deny arbitrary ECU access

An externally supplied arbitrary command would be unsafe. The API decodes an allowlist of generic, read-only OBD commands. The optional Wi-Fi TCP collector uses a second allowlist; it will never dispatch ECU-control or coding commands. **AT commands configure the adapter**, not the ECU. The online server must not acquire network access to arbitrary vehicle hardware.

## ADR-003 — Condition inference is deterministic and explainable

`condition.evaluate` returns documented findings and a quality report. LTFT example thresholds are not calibrations for the VW Polo or any other model. Evaluation requires a warm-idle regime with sufficient comparable points, and checks no other modules beyond the supplied observations. No model creates a root-cause diagnosis.

## ADR-004 — Local-first, storage per research asset

The v0.2 reference deployment is local. SQLite WAL is sufficient for a single local writer. For production, the project needs migrations, PostgreSQL, ownership and access controls per vehicle, device identity, encryption policy, retention and hardened deployment before collecting real users' data. VIN is optional and should be anonymized when sharing reports.

## ADR-005 — Experiment evidence must be reproducible

The synthetic dataset generator is deterministic. Each session stores provenance; DTCs have explicit states, media is represented by metadata-only SHA256, and reports expose all samples used. Evaluation is re-run from raw samples, and no old findings are carried forward.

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

1. Make a real acquisition session from a verified adapter, manually cross-check sensors against an independent device.
2. A proper iOS CoreBluetooth BLE transport library with documented GATT profile and tests against iPhone and actual dongle.
3. ISO-TP response assembly, negative responses, supported-PID discovery and proper source ECU attribution.
4. Audio timestamp alignment and sample-rate metadata; controlled acoustic analysis, then vibration acquisition and testing.
5. Stateful baseline comparison by regime, confidence/coverage estimates, and an annotated evaluation set collected with workshop assistance.
