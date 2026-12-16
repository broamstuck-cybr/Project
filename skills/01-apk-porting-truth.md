# Skill 01 — APK Porting & Single Source of Truth

## Objective
Extract and faithfully preserve the real hero roster, 4-skill kits, cooldowns, stage themes, enemy types, and boss structures from `raw_apk/league-of-stickman-free-6-1-6.apk`.

## Mandatory Steps
1. Run `node scripts/inspect-apk.mjs` whenever a new APK is placed in `raw_apk/`.
2. Parse discovered config/asset lists into `src/data/apkAudit.json` (complete catalog) and `src/data/verticalSlice.json` (2 iconic tag-team heroes, their 4 skills each, 1 signature arena theme, mob wave, and 1 boss).
3. Never commit raw binary APK files or extracted copyrighted binaries into git (`raw_apk/` is gitignored).
4. All gameplay numbers, hero names, skill roles, and stage progression in `src/combat/` and `src/ui/` MUST read from `src/data/verticalSlice.json` — zero hardcoded placeholder names or invented bosses.
