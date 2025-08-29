# Harmonic Pendulum Simulator (Vue 3 + TS + Vite)

![Preview](./preview.png)

An interactive simulator for harmonic pendulums with real‑time 2D Canvas and 3D WebGL (Three.js) rendering. Control layout, appearance, timing, and physics; save simulation presets and camera views; explore isometric vs perspective projection and various lighting styles.

## Features

- 2D Canvas and 3D Three.js rendering
- Multiple pendulums with harmonic motion and optional damping
- Layouts: Row, Single Apex (aka wave)
- Spacing controls (row/apex) and apex spacing axis (X or Z)
- Timing modes: Physics (√(g/L)), Period, Frequency (Hz) with steps
- Decoupled string length (equal or tapered) from timing
- Appearance:
  - Rainbow or gradient pendulum coloring
  - String visibility, color, opacity, width
  - 2D bob outlines; 3D material roughness/metalness; neon emissive with bloom
  - Scene background, hemisphere/directional lights, optional camera light
- Camera tools:
  - OrbitControls
  - Perspective / Orthographic (isometric)
  - View cube for snapping to front/back/left/right/top/bottom
  - Discrete yaw/pitch steps and camera view save/load
- Presets: save/load/delete simulation configurations (localStorage)

## Quick Start

```
npm install
npm run dev
```

Open the local URL printed by Vite.

## How it works (high level)

- Small‑angle harmonic motion with optional exponential damping drives each pendulum.
- 2D: Canvas draws strings and bobs each frame at 60 FPS.
- 3D: Three.js scene with OrbitControls, optional bloom for neon bobs. Orthographic mode preserves object scale regardless of camera distance.
- Anchor placement (spacing) is physical: we compute each pendulum’s anchor position from the spacing settings and use that function consistently for both bounds and mesh placement (no fake spacing with the camera).

## Controls Overview

- Layout: 2D/3D, arrangement (Row/Apex), swing plane (3D), projection (persp/ortho), spacing (row/apex), apex spacing axis.
- Appearance: pendulum colors (rainbow/gradient), 2D outlines, string visibility/color/opacity/width, 3D material (roughness/metalness), neon emissive, scene lights and camera light.
- Run: number of pendulums, speed.
- Timing: physics/period/frequency; define base + step.
- Pendulum: string lengths (equal/linear), bob size, amplitude, gravity, damping.
- Scene: background color.
- Camera: step angle, yaw/pitch buttons, save/load camera views.
- Presets: save/load/delete full simulation presets.

## Notes

- 3D line thickness is limited by WebGL; color and opacity are fully supported. If you need thick strings in 3D, consider switching to fat lines (`Line2`).
- Neon emissive intensity is clamped to avoid blowout; adjust roughness/metalness and lighting for best results.

## License

MIT
