# Protocol research and clean-room observations

**Research date:** 2026-12-25  
**Scope:** ELM327 command interface, generic OBD-II read operations, and repository engineering practices. This is a public-source architecture review, **not** a decompilation or reverse engineering of closed-source apps.

## Studied public references

| Reference | Publicly documented behavior | CarScan design decision |
|---|---|---|
| Elm Electronics [ELM327 datasheet](https://www.elmelectronics.com/wp-content/uploads/2017/01/ELM327DS.pdf) | Command/response model, AT configuration, ISO 15765/CAN transport | Restrict adapter commands, parse framed hexadecimal responses |
| [edu-amr/elm327](https://github.com/edu-amr/elm327) | Separate transport, adapter queue, protocol decoding, simulator, web view and automated testing | Independent protocol decoder, optional transport, reproducible fixture tests |
| [Ircama/ELM327-emulator](https://github.com/Ircama/ELM327-emulator) | ECU simulation, forwarding and repeatable responses | Future simulator-driven integration tests and controlled comparisons |
| [CarlosMartin1995/elm327-esp32-ble-emu](https://github.com/CarlosMartin1995/elm327-esp32-ble-emu) | BLE GATT 0xFFF0 and classic SPP bridge experiments | Investigate iPhone-compatible BLE transports separately from TCP and classic Bluetooth |
| [Gamma-Software/python-OBD](https://github.com/Gamma-Software/python-OBD) | ELM-based live PIDs and command availability differences | Query only supported standard PIDs and expect NO DATA; no copied source (GPLv2) |
| [igmarinelli](https://github.com/igmarinelli) | Public portfolio including Mealy, Mealy-web, Expo examples | Reference for public developer portfolio, not a source of borrowed code |
| [tractian/talos](https://github.com/tractian/talos) | Explicit policy gate, audit ledger, simulations, threat model, reproducible tests | Safety-first gating around commands and traceable evaluations, without importing Talos code |

The implementation is independently written from public protocol descriptions and its own tests. Closed-source application binaries, DRM, authentication systems, hidden manufacturer security tokens and proprietary algorithms have **not been inspected or replicated**. Brand names are for interoperability context only.

## Generic response tests in the current code

```
query 010C -> response 41 0C 1A F8        -> RPM 1726
query 0105 -> response 41 05 80           -> coolant 88 C
query 0142 -> response 41 42 36 B0        -> module voltage 14.000 V
query 03   -> response 43 01 71 03 01     -> DTCs P0171, P0301
```

The decoder supports response lines with and without simple 11-bit CAN headers, including one-frame length prefixes. It intentionally rejects multi-frame ambiguity and does not implement UDS, manufacturer-specific diagnostics, Mode 04 (erase), Mode 08 (control), ISO-TP reassembly or CAN raw monitoring.

Some apps use custom GATT BLE services and adapter-specific framing. A BLE characteristic name or a package label claiming iPhone support is not enough to determine real compatibility. This must be measured with actual hardware and permission.

## Software practices adapted to CarScan

- Discrete, testable protocol and rule modules; small dependency graph.
- Bounded data contracts and explicit provenance.
- Deny by default any request that would change a physical system.
- CI running unit/integration tests on changes.
- Hash-linked local audit entries, **not** a security-grade immutable log.
- Explicit `docs/SECURITY.md` and reproducible validation instructions.

No metrics or safety claims from other projects transfer to CarScan. The [2026-12-29 field check](validacoes/2026-12-29-polo/) documents one successful BLE connection and data capture on one Polo. Predictive accuracy, false-positive rates and broader vehicle or adapter compatibility remain unmeasured.
