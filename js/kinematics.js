// Pure kinematics + state transitions. No DOM. Testable in Node.
const Kin = (() => {
  const L1 = 100, L2 = 100, STEP = 15;
  const LIMITS = {
    shoulder: { min: 0, max: 90 },    // 90 deg total, above horizontal
    elbow: { min: -90, max: 90 },     // 180 deg total, relative to first arm
  };
  const GRIP_DROP = 30; // gripper fingers hang this far below the wrist
  const HOME = { yaw: 0, shoulder: 90, elbow: 0, gripper: 'open' };
  const deg = d => d * Math.PI / 180;
  const normYaw = y => ((y % 360) + 360) % 360;

  function forwardKinematics(state) {
    const s = deg(state.shoulder), a = deg(state.shoulder + state.elbow);
    const r1 = L1 * Math.cos(s), z1 = L1 * Math.sin(s);
    const r = r1 + L2 * Math.cos(a), z = z1 + L2 * Math.sin(a);
    const yaw = deg(state.yaw);
    const tip = { x: r * Math.cos(yaw), y: r * Math.sin(yaw), z, r };
    return {
      shoulderJoint: { x: r1 * Math.cos(yaw), y: r1 * Math.sin(yaw), z: z1 },
      tip,
      grip: { x: tip.x, y: tip.y, z: tip.z - GRIP_DROP },
    };
  }

  function homeState() { return { ...HOME, carrying: false, ballAt: 'A' }; }

  // Apply one action. Returns { ok, event } ; event: 'limit' | 'pickup' | 'drop' | 'deliver' | 'move' | 'gripper'
  function applyAction(state, action, level) {
    if (!level) return { ok: true, event: 'move' };
    switch (action.id) {
      case 'base+': state.yaw = normYaw(state.yaw + STEP); break;
      case 'base-': state.yaw = normYaw(state.yaw - STEP); break;
      case 'shoulder+': {
        if (state.shoulder + STEP > LIMITS.shoulder.max) return { ok: false, event: 'limit' };
        state.shoulder += STEP; break;
      }
      case 'shoulder-': {
        if (state.shoulder - STEP < LIMITS.shoulder.min) return { ok: false, event: 'limit' };
        state.shoulder -= STEP; break;
      }
      case 'elbow+': {
        if (state.elbow + STEP > LIMITS.elbow.max) return { ok: false, event: 'limit' };
        state.elbow += STEP; break;
      }
      case 'elbow-': {
        if (state.elbow - STEP < LIMITS.elbow.min) return { ok: false, event: 'limit' };
        state.elbow -= STEP; break;
      }
      case 'close': {
        if (state.gripper === 'close') return { ok: true, event: 'gripper' };
        state.gripper = 'close';
        const { grip } = forwardKinematics(state);
        if (!state.carrying && state.ballAt === 'A' &&
            Math.hypot(grip.x - level.A.x, grip.y - level.A.y) < 30 && grip.z < 30) {
          state.carrying = true; state.ballAt = 'carried';
          return { ok: true, event: 'pickup' };
        }
        return { ok: true, event: 'gripper' };
      }
      case 'open': {
        if (state.gripper === 'open') return { ok: true, event: 'gripper' };
        state.gripper = 'open';
        if (state.carrying) {
          const { grip } = forwardKinematics(state);
          if (Math.hypot(grip.x - level.B.x, grip.y - level.B.y) < 30 && grip.z < 30) {
            state.carrying = false; state.ballAt = 'delivered';
            return { ok: true, event: 'deliver' };
          }
          // Dropped on the floor: not at B, so the level is lost (ball stays put).
          state.carrying = false; state.ballAt = 'dropped';
          state.droppedPos = { x: grip.x, y: grip.y };
          return { ok: true, event: 'drop' };
        }
        return { ok: true, event: 'gripper' };
      }
      default: return { ok: false, event: 'unknown' };
    }
    return { ok: true, event: 'move' };
  }

  function simulate(actions, level) {
    const state = homeState();
    for (const a of actions) applyAction(state, a, level);
    return { state, success: state.ballAt === 'delivered' };
  }

  return { L1, L2, STEP, LIMITS, HOME, normYaw, forwardKinematics, homeState, applyAction, simulate };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Kin;
