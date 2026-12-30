// Level generation + solution. Depends on Kin (global or require in Node).
const LevelGen = (() => {
  const K = typeof Kin !== 'undefined' ? Kin : require('./kinematics.js');

  function reachableGroundPoses() {
    const poses = [];
    for (let s = 0; s <= 90; s += 15)
      for (let e = -90; e <= 90; e += 15) {
        const { tip } = K.forwardKinematics({ yaw: 0, shoulder: s, elbow: e });
        if (tip.z >= 0 && tip.z <= 55 && tip.r >= 45 && tip.r <= 210)
          poses.push({ shoulder: s, elbow: e, r: tip.r, z: tip.z });
      }
    return poses;
  }

  const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const yawAt = (yaw, r) => ({ x: r * Math.cos(yaw * Math.PI / 180), y: r * Math.sin(yaw * Math.PI / 180) });

  function makeLevel() {
    const poses = reachableGroundPoses();
    // Pick A and B with distinct (yaw, r) and XY distance >= 80.
    for (let tries = 0; tries < 200; tries++) {
      const pa = rand(poses), pb = rand(poses);
      if (pa === pb) continue;
      const yawA = rand([0, 45, 90, 135, 180, 225, 270, 315]);
      let yawB = rand([0, 45, 90, 135, 180, 225, 270, 315]);
      if (yawB === yawA && Math.abs(pa.r - pb.r) < 40) continue;
      const a = { ...pa, yaw: yawA, ...yawAt(yawA, pa.r) };
      const b = { ...pb, yaw: yawB, ...yawAt(yawB, pb.r) };
      if (Math.hypot(a.x - b.x, a.y - b.y) >= 80) return { A: a, B: b, number: 1 };
    }
    // Fallback: first two distinct poses, opposite yaws (should never happen).
    const [p1, p2] = poses;
    return { A: { ...p1, yaw: 0, ...yawAt(0, p1.r) }, B: { ...p2, yaw: 180, ...yawAt(180, p2.r) }, number: 1 };
  }

  function steps(from, to, idPlus, idMinus) {
    const out = []; const d = to - from;
    for (let i = 0; i < Math.abs(d) / 15; i++) out.push(d > 0 ? idPlus : idMinus);
    return out;
  }
  const byId = (id) => ({ id });

  // Shortest-path yaw steps (wrap-aware), e.g. 350 -> 10 is +2 steps.
  function yawSteps(from, to) {
    let d = K.normYaw(to - from); if (d > 180) d -= 360;
    return steps(from, from + d, 'base+', 'base-');
  }

  function buildSolution(level) {
    const seq = [];
    seq.push(...yawSteps(0, level.A.yaw).map(byId));
    seq.push(...steps(K.HOME.shoulder, level.A.shoulder, 'shoulder+', 'shoulder-').map(byId));
    seq.push(...steps(K.HOME.elbow, level.A.elbow, 'elbow+', 'elbow-').map(byId));
    seq.push({ id: 'close' });
    seq.push(...yawSteps(level.A.yaw, level.B.yaw).map(byId));
    seq.push(...steps(level.A.shoulder, level.B.shoulder, 'shoulder+', 'shoulder-').map(byId));
    seq.push(...steps(level.A.elbow, level.B.elbow, 'elbow+', 'elbow-').map(byId));
    seq.push({ id: 'open' });
    return seq;
  }

  return { reachableGroundPoses, makeLevel, buildSolution };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = LevelGen;
