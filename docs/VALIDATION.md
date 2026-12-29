# First vehicle validation — repeatable acquisition protocol

On 2026-12-29, the [first real check-up on the Polo](validacoes/2026-12-29-polo/) returned all six signals in 16 rounds over BLE. The iPhone saved the audio file and the session together. The engine regime was unspecified, so the app marked the check-up partial. A/C state was also unknown. The exact adapter model and GATT profile remain unverified.

Use the [native iPhone checklist](../apps/mobile/README.md) for repeat measurements. Record the actual engine regime and A/C state. Verify persistence on the phone by reopening the signed app offline. The native database is independent of the API.

For the native recording, run the five-second microphone preview before connecting, then leave recording enabled while the technician starts the read. Reopen the report from history and check that the engine is audible, the displayed duration covers the sensor readings, and the recording stays with the same vehicle. Check missing audio and partial recordings separately. The browser tests simulate the bridge and cannot establish physical sound quality.

For the separate 60-second CSV and audio experiment below, use a compatible iPhone app with CSV export, such as Car Scanner ELM OBD2. Disconnect the native reader before switching apps.

The test vehicle was a Volkswagen Polo 2026. The six observed PIDs are listed in the field report. A full supported-PID inventory, ECU identity, engine variant and fuel details remain outside the scope of that record.

## Baseline experiment

1. Park safely in ventilated area and record vehicle, mileage, date, fuel and ambient temperature. Do not erase faults.
2. For the Brazilian Polo 2026, have the Volkswagen dealership perform the diagnostic-port reading as specified in the owner's manual. Follow the [Polo connection and recording instructions](../README.md). Record which channels the ECU provides and which are unavailable.
3. Warm engine as specified by the vehicle manual. At idle, register engine coolant temperature, RPM, LTFT/STFT when supported and A/C state.
4. Record a 60-second OBD sequence and a 60-second audio file; keep the phone fixed and note microphone location. Record actual clock offset between systems if possible.
5. Repeat under comparable conditions on at least two separate days and keep original files. Use samples with timestamps and UTC timezone.
6. Import a normalized CSV with `tools/import_csv.py` into a new session and attach audio/vibration SHA256 metadata using `/v1/sessions/{id}/artifacts`.
7. Compare two sessions using `/v1/vehicles/{id}/compare`. The software currently checks regime/A/C equality and enough valid idle readings; that **does not validate** acoustic equivalence, sensor reliability or equal operating load.

## Result that would justify a technical demo

- An original CSV plus acquisition metadata from a real connected device, with available/unavailable PIDs recorded.
- A second acquisition on a different day; conditions documented, output reproducible.
- A plot of LTFT and RPM with timestamps and nonfabricated metadata.
- A documented false positive or signal artifact, not omitted from the case.
- A clear statement of what the data cannot infer about mechanical wear.

## No hardware in CI

The automated suite validates decoding and API behavior with **synthetic examples**. The Wi-Fi TCP collector is only a local tool for a manually authorized, compatible ELM interface. It is not exercised on a live vehicle here. For production, add a deterministic adapter simulator to the test pipeline and prove behavior under malformed/noisy responses and link loss.
