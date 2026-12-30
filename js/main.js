// App glue: state, animation, buttons. Depends on Kin, LevelGen, Renderer, Program.
(() => {
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d');
  const seqEl = document.getElementById('sequence');
  const bannerEl = document.getElementById('banner');
  const buttons = ['runBtn', 'resetBtn', 'solutionBtn', 'submitBtn', 'clearBtn']
    .map(id => document.getElementById(id));
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  let state, level, running = false;

  function banner(msg, kind = 'info') {
    bannerEl.hidden = !msg;
    bannerEl.textContent = msg || '';
    bannerEl.className = 'banner ' + kind;
  }
  function updateHud() {
    document.getElementById('hudBase').textContent = state.yaw + '°';
    document.getElementById('hudShoulder').textContent = state.shoulder + '°';
    document.getElementById('hudElbow').textContent = state.elbow + '°';
    document.getElementById('hudGrip').textContent = state.gripper.toUpperCase();
    document.getElementById('hudLevel').textContent = level.number;
    document.getElementById('stepCount').textContent =
      Program.get().length ? `(${Program.get().length} steps)` : '';
  }
  function draw() {
    Renderer.draw(ctx, state, level, performance.now());
    requestAnimationFrame(draw);
  }
  let levelCounter = 0;
  function newLevel() {
    level = LevelGen.makeLevel();
    level.number = ++levelCounter;
    state = Kin.homeState();
    Program.clear(seqEl, updateHud);
    banner('New level! Move the ball from A to B. 🎯', 'info');
    updateHud();
  }
  function setBusy(b) { running = b; buttons.forEach(x => x.disabled = b); }

  // Animate one action: interpolate joint angles, then commit via applyAction.
  async function animateStep(action) {
    const before = { ...state };
    const preview = { ...state };
    if (action.id === 'base+') preview.yaw = Kin.normYaw(state.yaw + 15);
    if (action.id === 'base-') preview.yaw = Kin.normYaw(state.yaw - 15);
    if (action.id === 'shoulder+') preview.shoulder = state.shoulder + 15;
    if (action.id === 'shoulder-') preview.shoulder = state.shoulder - 15;
    if (action.id === 'elbow+') preview.elbow = state.elbow + 15;
    if (action.id === 'elbow-') preview.elbow = state.elbow - 15;
    const isGrip = action.id === 'open' || action.id === 'close';
    if (isGrip) preview.gripper = action.id === 'close' ? 'close' : 'open';
    // Check limits against current state before animating.
    const probe = { ...state };
    if (!Kin.applyAction(probe, action, level).ok) {
      banner(`⚠️ ${Program.byId(action.id).label} — joint limit reached! Step skipped.`, 'bad');
      await sleep(450); return;
    }
    const t0 = performance.now(), DURATION = isGrip ? 180 : 320;
    while (performance.now() - t0 < DURATION) {
      const t = (performance.now() - t0) / DURATION;
      for (const k of ['yaw', 'shoulder', 'elbow']) {
        let d = preview[k] - before[k];
        if (k === 'yaw' && d > 180) d -= 360; if (k === 'yaw' && d < -180) d += 360;
        state[k] = Kin.normYaw(before[k] + d * t);
        if (k !== 'yaw') state[k] = before[k] + d * t;
      }
      if (t > 0.6) state.gripper = preview.gripper;
      updateHud(); await sleep(16);
    }
    const result = Kin.applyAction(state, action, level);
    if (result.event === 'pickup') banner('🤏 Grabbed the ball!', 'good');
    if (result.event === 'deliver') banner('🎉 Delivered to B!', 'good');
    if (result.event === 'drop') banner('💥 Dropped the ball — not at B!', 'bad');
    updateHud();
  }

  async function runProgram() {
    if (running) return;
    const steps = Program.get();
    if (!steps.length) { banner('Your program is empty — drag in some blocks first!', 'bad'); return; }
    setBusy(true); banner('▶ Running…', 'info');
    state = Kin.homeState(); updateHud(); await sleep(200);
    for (const step of steps) { await animateStep(step); if (state.ballAt === 'delivered') break; }
    setBusy(false);
    return state.ballAt === 'delivered';
  }

  // --- Wiring ---
  Program.render(document.getElementById('palette'), seqEl, updateHud);
  Program.wireDrop(seqEl, updateHud);

  document.getElementById('runBtn').addEventListener('click', async () => {
    const ok = await runProgram();
    if (ok !== undefined) banner(ok ? '🎉 Success! Ball delivered to B!' : '❌ Not delivered yet. Check your pickup and drop spots!', ok ? 'good' : 'bad');
  });
  document.getElementById('resetBtn').addEventListener('click', () => {
    if (running) return;
    state = Kin.homeState(); banner('Arm reset to home. Program kept.', 'info'); updateHud();
  });
  document.getElementById('clearBtn').addEventListener('click', () => {
    if (running) return;
    Program.clear(seqEl, updateHud);
  });
  document.getElementById('solutionBtn').addEventListener('click', () => {
    if (running) return;
    state = Kin.homeState();
    Program.set(LevelGen.buildSolution(level), seqEl, updateHud);
    banner('💡 Solution loaded! Press ▶ Run to watch it work.', 'info');
  });
  document.getElementById('submitBtn').addEventListener('click', async () => {
    if (running) return;
    const ok = await runProgram();
    if (ok === undefined) return; // empty program: don't regenerate
    banner(ok ? '✅ PASS! Great job — new level coming up…' : '❌ FAIL — ball did not reach B. New level coming up…', ok ? 'good' : 'bad');
    await sleep(1400);
    newLevel();
  });

  newLevel();
  draw();
})();
