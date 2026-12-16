# 02 · Evidence and APK data

Starter guide. Check for the exact local input `raw_apk/league-of-stickman-free-6-1-6.apk` before inspecting any data. Keep the APK local. Do not execute its code.

- When the specified package and a reviewed inspector are available, run `node scripts/inspect-apk.mjs`. Record the source hash, package identity, version and source entries for each finding.
- Keep evidence in `src/data/apkAudit.json`. Only promote verified hero, skill and boss relationships to `src/data/verticalSlice.json`. Retain source IDs for traceability.
- Mark missing or undecodable inputs as unavailable in the report. Never fill gaps using another title, release, or invented records.
