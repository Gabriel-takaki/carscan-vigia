# CarScan

**Vehicle condition research, beyond fault-code lookup.**

CarScan is a local-first proof of concept for comparative vehicle-condition monitoring. It stores timestamped OBD-II observations, relates measurements to operating context, evaluates explicit rules, and creates traceable maintenance actions. The research direction combines OBD-II with acoustic and vibration sessions, but audio/vibration analysis and iPhone BLE acquisition are **not implemented**.

![CarScan dashboard, synthetic scenario](docs/assets/overview-desktop.png)

[Abrir painel demonstrativo](https://gabriel-takaki.github.io/carscan-vigia/) · dados inteiramente fictícios, sem conexão com OBD2.

> **Current status: v0.2, experimental.** The bundled scenario data is entirely synthetic. This is not a professional scanner, a safety-certified diagnosis, a prediction of remaining useful life, or a validated replacement for mechanics.

## What is implemented

- Restrained, responsive UI that shows the status of a single vehicle and session, an LTFT time series, evidence and latest observations.
- FastAPI application with SQLAlchemy persistence (SQLite locally, configurable PostgreSQL URL).
- Vehicle registry, capture sessions, bounded and idempotent sample ingestion, recorded DTCs, metadata for audio/vibration captures (file digest only), interventions and reports.
- Read-only ELM327 response decoder for a restricted set of standard Mode 01 PIDs and basic complete Mode 03 DTC responses.
- Explicit, inspectable condition rules; per-sample provenance, limited session comparison and basic audit event hash linking.
- Three synthetic scenarios (reference, drift, and DTC), explicit provenance indicators, fixture generator and 15 automated tests.
- Optional **Wi-Fi TCP** ELM327 collector for a parked vehicle. The user must explicitly opt in; hardware, adapter compatibility and measurements remain untested in this repository.

## Architecture

```text
                         Local CarScan UI
                                |
                           REST / JSON
                                |
              [auth, schemas, bounded ingestion]
                                |
          +---------------------+---------------------+
          |                     |                     |
    asset/session DB       OBD2 decoders       condition engine
          |                     |                     |
    samples / DTCs         only read PIDs      findings + caveats
          |                     |                     |
          +---------------------+---------------------+
                                |
                 reports / maintenance / audit

    External hardware acquisition is a separate optional tool.
    No cloud service issues any control commands to a vehicle.
```

Source code is grouped by responsibility: `carscan/obd.py` (protocol parsing), `condition.py` (rules), `schemas.py` (contracts), `models.py` (storage), `main.py` (API), `tools/` (opt-in acquisition/import), and `apps/web/` (presentation).

## Quick start (Python 3.11+)

```bash
cd apps/api
python -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
PYTHONPATH=. uvicorn carscan.main:app --reload --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000` and click **Carregar demonstração**. This writes three **synthetic** sessions to your local database. The API contract is available at `/docs` in development mode. The page also supports an offline synthetic preview if the API is not running.

To run tests:

```bash
cd apps/api
PYTHONPATH=. pytest -q
```

Or `make dev` and `make test` from the repo root after installing dependencies. Docker `docker compose up --build` listens on `127.0.0.1:8000` with persistent volume (development only).

## Sample API flow

```bash
# The sample data endpoint is disabled in production.
curl -X POST http://127.0.0.1:8000/v1/demo/seed

# Read a standard PID response (no hardware activity):
curl -s http://127.0.0.1:8000/v1/obd/decode \
  -H 'Content-Type: application/json' \
  -d '{"command":"010C","response":"41 0C 1A F8"}'
# {"command":"010C","field":"rpm","unit":"rpm","value":1726.0}
```

For a real capture, see [First vehicle test](docs/VALIDATION.md) and the **explicitly opt-in Wi-Fi-only** tool `tools/collect_wifi.py`. With your generic blue ELM327 Bluetooth and iPhone, first verify that the adapter really speaks BLE; the Python TCP tool is not compatible with an ordinary Bluetooth Classic device or directly with an iPhone.

For the Polo 2026 and the purchased adapter, see the [Portuguese first-test checklist](docs/PRIMEIRO_TESTE_PT.md).

## Working boundaries

- Read-only command allowlist; the API has **no arbitrary ELM/CAN command endpoint** and no ECU write, erase, actuator, programming, security-access or SFD bypass paths.
- Condition logic is transparent. Thresholds are *educational heuristics*; an LLM is not part of the decision chain.
- Comparisons are refused if operating regimes differ or there are too few valid observations.
- API key required for `CARSCAN_ENV=production`. Local developer environment is intentionally unauthenticated: **never expose the development server to the internet**.
- Schema is bootstrapped with `create_all` for a local proof of concept. Alembic migrations, multi-tenant controls, device attestation, full access logs, signed artifacts, retention policies, and rate limiting are still outstanding.

## Repository map

```text
apps/
  api/
    carscan/        # FastAPI, SQLAlchemy, OBD decoding, rules, demo fixtures
    tests/          # unit and API integration tests
  web/              # standalone CSS + JS UI; no remote assets
examples/           # synthetic example CSV from the earlier concept
.github/workflows/ # CI
tools/             # opt-in ELM Wi-Fi collector, normalized CSV import, visual QA
docs/              # architecture, protocol research, security, validation, case brief
```

## Research background

- [Elm Electronics ELM327 reference](https://www.elmelectronics.com/wp-content/uploads/2017/01/ELM327DS.pdf)
- [edu-amr/elm327](https://github.com/edu-amr/elm327) — transport separation, simulated ECU and tests
- [Ircama/ELM327-emulator](https://github.com/Ircama/ELM327-emulator) — proxy/emulator for repeatable protocol tests
- [Tractian Talos](https://github.com/tractian/talos) — policy boundaries, audits and explicit OT safety model, **inspiration only**

See [protocol research](docs/RESEARCH.md) for scope, licensing and limitations. No proprietary app code has been reused. This project is independent and unaffiliated with Tractian, VW or scanner vendors.

## License

MIT for original CarScan code. Referenced open-source packages retain their own licenses. No third-party source files are vendored in this project.
