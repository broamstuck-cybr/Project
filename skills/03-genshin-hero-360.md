# Skill 03 — 360° Shadow Warrior Hero & Free Orbit Camera

## Objective
Deliver Genshin Impact / Honkai: Star Rail 360° character presentation and camera feel while preserving the iconic dark Shadow Warrior silhouette of League of Stickman.

## Non-Negotiable Technical Rules
1. **360° Close-Up Inspection Quality**:
   - Accurate heroic humanoid proportions (never deformed limbs, never stick-figure tubes, never unlit flat-black blobs).
   - Multi-layered dark armor plates, carved emissive runes/eyes/weapons (tuned for Selective Bloom), and flowing scarf/cloak geometry.
2. **Custom Stylized Anime PBR/Toon Shader**:
   - 3-band stylized lighting ramp receiving key light + local brazier bounce.
   - Strong **360° Rim Light** separating the hero's silhouette cleanly from dark backgrounds at every camera angle.
   - Distance-adaptive Outline (subtle, never thick muddy ink at distance).
   - Separate material tuning for metallic armor, emissive energy blades/eyes, and cloth.
3. **Cloth & Hair Physics**:
   - Verlet or SpringBone physics for scarves, cloaks, and hair with torso/shoulder sphere colliders so fabric reacts smoothly to velocity/wind without clipping through the body.
4. **Free 360° Third-Person Orbit Camera & Locomotion**:
   - Smooth mouse orbit (360° yaw, clamped pitch), scroll zoom (close inspection to combat distance), smooth camera damping, and raycast wall collision. NEVER lock to a 2.5D side-scroller.
   - Full 3D WASD movement relative to camera yaw with cross-faded Idle, Run, Sprint, Jump/Fall, and Dash animations.
   - Hero MUST cast real shadows (`castShadow = true`) onto the ground and stairs.
