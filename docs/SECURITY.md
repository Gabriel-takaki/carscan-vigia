# Safety, security and scope

The signed iPhone client uses local SQLite and app files, with no separate database passphrase or cloud account. The mobile BLE reader requires a parked-vehicle confirmation and explicit reader selection. It accepts only [fixed queries](ARCHITECTURE.md#adr-006--local-iphone-application). The optional Safari preview serves compiled UI assets on a private network using a random path for 90 minutes. It provides no API, files from the garage or upload endpoint. Use fictional data on this HTTP preview.

CarScan is experimental software for observation, not for controlling or repairing vehicles.

**Unsupported operations:** no DTC erasure, module coding, immobilizer/key access, actuator activation, flashing, programming, ECU security access or manufacturer protection bypass. An input payload cannot supply arbitrary OBD/CAN commands. The optional hardware collector must be invoked by an operator with `--enable-hardware` and uses only a fixed safe command set.

**Physical safety:** collect in a safe, ventilated location, vehicle parked, parking brake applied, no people near moving engine components. Avoid driving while watching a phone or working with connectors. A fault lamp, active misfire or overheating requires manufacturer/qualified workshop guidance, not this UI.

**Application security:** only run the development server on loopback. In production, a minimum-length `CARSCAN_API_KEY` is required; API requests then include `X-API-Key`. The current UI has no secure login mechanism and is not suitable for exposing to untrusted users. For an internet pilot, add OAuth/OIDC, owner permissions, TLS reverse proxy, request quotas, device authentication, secret rotation, audit export and a data deletion policy.

**Data integrity:** API sample data is asserted by the uploader and is not hardware-attested. Audit hashes are chained for local debugging, not immutable ledger guarantees under concurrent writers or malicious DB access. Media records store only file hashes and labels; audio is not uploaded. VIN data can identify a vehicle; share only anonymized case studies.

**Dependency/licensing:** public repositories were used as documentation references. No closed-source app code was copied. Open-source code from GPL projects has not been vendored. New dependencies must be reviewed and pinned with hashes for production.

**Known limitations:** high-volume batches, distributed concurrency, migrations, full ISO-TP, proprietary modules, OEM security and sensor calibration are not present. Neither a normal status nor a missing DTC is proof of physical safety.
