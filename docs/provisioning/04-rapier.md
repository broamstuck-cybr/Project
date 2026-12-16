# 04 · Rapier simulation

Starter guide. Await Rapier initialization before creating a world. Use meters, seconds and a consistent Y-up axis. Use a fixed simulation step of 1/60 s as a starting point.

- Accumulate elapsed time, cap the catch-up steps following a paused tab, and interpolate between simulation states for rendering.
- Give each body one authoritative transform. Move dynamic bodies through simulation and update kinematic targets before stepping.
- Exercise one deterministic drop and verify finite transforms and contact behavior when adding colliders. Free the world on teardown.
