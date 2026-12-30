# Robot Arm Programming Game — Plan & High-Level Design

Minecraft-style robotic-arm game for kids. Only HTML, CSS, and vanilla JS. No build step, no web search, no external assets.

## 1. Goal

Drag-and-drop 15° joint actions into a program, run the arm, and move a ball from point **A** to point **B**. A solution button shows one working program; a submit button tests the program and starts a fresh level.

## 2. Robot model (fixed constants)

All arm lengths equal: `L1 = L2 = 100` world units.

| Joint | Motion | Range (total) | Step |
|---|---|---|---|
| Base (yaw) | rotates about vertical axis | 360° (wraps 0–360) | 15° |
| Shoulder (Joint 1) | first arm, angle above horizontal (flat → straight up) | 0° to 90° (90°) | 15° |
| Elbow (Joint 2) | second arm, relative to first | −90° to +90° (180°) | 15° |
| Gripper | open / close | binary | — |

Home pose: yaw `0°`, shoulder `90°` (straight up), elbow `0°`, gripper open.

Forward kinematics (angles above horizontal; radial-vertical plane, then yaw around base):

```
r1 = L1*cos(shoulder)          z1 = L1*sin(shoulder)
r  = r1 + L2*cos(shoulder+elbow)
z  = z1 + L2*sin(shoulder+elbow)
x  = r*cos(yaw)                y = r*sin(yaw)
```

Gripper fingers hang 30 units straight down from the wrist, so the pick point is `(tip.x, tip.y, tip.z − 30)`.

## 3. Reachability (ball/target placement)

A ball/target is only ever placed where a joint pose puts the gripper tip on the ground:

- Enumerate all 7 shoulder × 13 elbow poses.
- Keep poses with wrist height `z` in `[0, 55]` (pick point ≤ 25 above ground) and radial distance `r` in `[45, 210]`.
- A level picks two such poses (distinct radial distance or yaw), yaw from multiples of 45°, XY distance ≥ 80.
- The stored pose for A and B is the exact solution pose, so a solution always exists by construction.
- Pickup/drop detection: after a step, gripper tip within 30 world units horizontally of the ball/target and `z < 30` (plus the correct close/open action).

## 4. Modules (built one at a time)

| File | Responsibility | Depends on |
|---|---|---|
| `index.html` | Page skeleton: header, canvas stage, joint HUD, palette, program sequence, buttons, instructions. | — |
| `styles.css` | Minecraft look: blocky pixel font (system monospace, stepped borders), grass/dirt palette, chunky buttons, drag states. | — |
| `js/kinematics.js` | Constants, limits, forward kinematics, `applyAction` state transition (limits, pickup/drop), `simulate`. Pure, no DOM. Testable in Node. | — |
| `js/level.js` | Reachable-pose enumeration, random level generation (A/B), `buildSolution`. Pure. | kinematics |
| `js/renderer.js` | Canvas isometric (2:1) projection, voxel cubes, ground grid, base, arm, gripper, ball, target flag. | kinematics |
| `js/program.js` | Action palette definition, HTML5 drag-and-drop into sequence, reorder, delete, clear, click-to-add fallback. | — |
| `js/main.js` | App state, render loop glue, animated Run, Reset, Show Solution, Submit (test + regenerate), status/banner, level counter. | all above |
| `DESIGN.md` | This file. | — |

Classic `<script>` tags (no modules/build) so it works over plain HTTP on a LAN. `kinematics.js`/`level.js` also export via `module.exports` when loaded in Node for syntax/logic checks.

## 5. Game flow

1. Load → generate level, arm at home, empty program.
2. Kid drags (or clicks) action blocks from palette into the sequence; drag sequence blocks to reorder; `×` deletes.
3. **Run** — animates each action (interpolated ~300 ms/step). Joint-limit violations flash a warning and skip the step. Pickup/drop detected per §3.
4. **Show Solution** — replaces the sequence with the generated solution for the current level (arm reset to home first).
5. **Submit & New Level** — runs the program, judges success (ball delivered to B), shows a banner, then after a short pause regenerates A/B, resets arm and clears the sequence.
6. **Reset** — arm back to home only (keeps the program).

## 6. Rendering

Isometric projection: `screenX = originX + (x − y)·0.866·s`, `screenY = originY + (x + y)·0.5·s − z·s`. Arm segments are drawn as a chain of shaded cubes along the joint-to-joint line; gripper fingers spread when open. Ground is a checkerboard of grass tiles; A is a red ball, B a flag on a highlighted tile.

## 7. Hosting (local LAN)

```bash
cd /Users/xiyuwang/robot_arm_glimmer
python3 -m http.server 8000 --bind 0.0.0.0
# Open on this machine:  http://localhost:8000
# Open on other LAN devices: http://192.168.1.249:8000  (check with `ipconfig getifaddr en0`)
```

## 8. Verification

- `node --check` on every JS file.
- Node harness: enumerate reachable poses (> 2 distinct ground poses), simulate the generated solution for many random levels (must always succeed), simulate an empty program (must fail).
- `curl` the LAN server for HTTP 200 on all files.
