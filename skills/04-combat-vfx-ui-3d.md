# Skill 04 — Faithful Combat Port, Distinct 3D VFX & Modern 3D HUD

## Objective
Port the exact 4-skill kits, combo rhythm, Tag-Team switch, and boss encounters from `src/data/verticalSlice.json` with high-impact 3D VFX and a sleek modern 3D Action RPG interface.

## Non-Negotiable Technical Rules
1. **Combat Loop & Game Feel**:
   - 3-hit basic combo, 4 distinct hero skills (Q/E/R/T or 1-4), Dash (`Shift`) with 2–3 glowing afterimages + Perfect Dodge slow-mo window, and Tag-Team Hero Switch (`Tab`) mid-combo.
   - 45ms hitstop on heavy impacts, controlled camera shake, enemy knockback/stagger, and crisp Floating Damage Numbers (normal / skill / crit).
2. **Distinct Custom-Shader 3D VFX Per Skill**:
   - NEVER reuse a single generic ribbon for all attacks.
   - Each basic combo hit gets its own angled Slash Arc Shader (UV distortion + gradient bloom + impact sparks).
   - Each of the 4 skills has unique 3D VFX (shockwaves, wind/shadow vortexes, crescent waves, ground fractures, dynamic point-light flashes).
3. **Readable Enemies & Bosses**:
   - Clean state machine: `Idle -> Chase -> Telegraph -> Attack -> Stagger -> Recovery`.
   - Every heavy enemy/boss attack MUST project an expanding **Ground Telegraph Shader** on the floor before impact so the player can read and dodge cleanly.
4. **Modern 3D Action RPG HUD**:
   - Custom stylized typography (e.g., Cinzel / Cormorant + Be Vietnam Pro / Inter — NEVER plain `Georgia`/`system-ui`).
   - Sleek framed HP bars (player + boss) with smooth white delayed-damage trail.
   - Skill cluster with custom **SVG icons** and **radial cooldown sweeps**, plus Tag-Team hero portrait indicator. NEVER use bare `<kbd>` circles.
