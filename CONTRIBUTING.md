# Contributing

Use focused pull requests. Add deterministic tests for any decoder or condition rule. Reproduce with synthetic or consented/anonymized vehicle data; never commit VINs, identifiable recordings, ECU secrets or unlicensed proprietary code.

Run `make test` before proposing changes. Every new OBD command must be reviewed against the immutable allowlist and the read-only architecture. Never enable write, coding, erasure, security access or actuator operation via an unreviewed PR.

Commit messages: `feat: ...`, `fix: ...`, `test: ...`, `docs: ...`, `refactor: ...`.
