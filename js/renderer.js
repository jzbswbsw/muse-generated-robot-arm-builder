// Canvas isometric (2:1) renderer. Minecraft voxel style. No logic, only drawing.
const Renderer = (() => {
  const SCALE = 1.35, ORIGIN_X = 360, ORIGIN_Y = 430, TILE = 50;
  const C = {
    grassTop: '#6abe30', grassTop2: '#5aa826', dirt: '#8a5a2b', dirtDark: '#6e4520',
    metal: '#9aa3ad', metalTop: '#d7dee6', metalSide: '#6d7780',
    armTop: '#e8e8e8', armLeft: '#c8c8c8', armRight: '#9a9a9a', orange: '#f07f13',
    red: '#e33429', redDark: '#a81f17', green: '#2ecc40', flagRed: '#ff3b30',
  };

  function proj(p) {
    return {
      x: ORIGIN_X + (p.x - p.y) * 0.866 * SCALE,
      y: ORIGIN_Y + (p.x + p.y) * 0.5 * SCALE - p.z * SCALE,
    };
  }
  function lerp(a, b, t) { return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }; }

  // Draw a cube centred at p (world), half-size h (world units).
  function cube(ctx, p, h, colors) {
    const c = proj(p);
    const dx = TILE * 0.866 * SCALE * (h / TILE) * 0.9, dy = TILE * 0.5 * SCALE * (h / TILE) * 0.9;
    const top = [ [c.x, c.y - dy], [c.x + dx, c.y], [c.x, c.y + dy], [c.x - dx, c.y] ];
    ctx.fillStyle = colors.top; poly(ctx, top);
    ctx.fillStyle = colors.right; poly(ctx, [top[1], top[2], [c.x, c.y + dy + h * SCALE], [c.x + dx, c.y + h * SCALE]]);
    ctx.fillStyle = colors.left; poly(ctx, [top[2], top[3], [c.x - dx, c.y + h * SCALE], [c.x, c.y + dy + h * SCALE]]);
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke();
  }
  function poly(ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); ctx.stroke(); }

  function drawGround(ctx, t) {
    for (let gx = -4; gx <= 4; gx++) for (let gy = -4; gy <= 4; gy++) {
      const c = proj({ x: (gx + 0.5) * TILE, y: (gy + 0.5) * TILE, z: 0 });
      const w = TILE * 0.866 * SCALE, h = TILE * 0.5 * SCALE;
      ctx.fillStyle = (gx + gy) % 2 ? C.grassTop2 : C.grassTop;
      poly(ctx, [[c.x, c.y - h], [c.x + w, c.y], [c.x, c.y + h], [c.x - w, c.y]]);
    }
    // Decorative trees (static, away from play area corners).
    [[-3.4, -3.4], [3.4, -3.2], [-3.4, 3.2]].forEach(([gx, gy]) => {
      const base = { x: gx * TILE, y: gy * TILE, z: 0 };
      cube(ctx, { ...base, z: 15 }, 12, { top: C.dirt, right: C.dirtDark, left: C.dirt });
      cube(ctx, { ...base, z: 42 }, 18, { top: '#2f8f1f', right: '#256d17', left: '#1e5c12' });
    });
  }

  function drawChain(ctx, a, b, h, colors) {
    const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1;
    const n = Math.max(1, Math.round(len / 14));
    for (let i = 0; i <= n; i++) cube(ctx, lerp(a, b, i / n), h, colors);
  }

  function drawBall(ctx, p, z, label) {
    const c = proj({ x: p.x, y: p.y, z: z + 10 });
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.ellipse(c.x, c.y + 12, 16, 7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(c.x, c.y, 14, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff7a6e'; ctx.beginPath(); ctx.arc(c.x - 4, c.y - 5, 5, 0, 7); ctx.fill();
    ctx.strokeStyle = C.redDark; ctx.lineWidth = 2; ctx.stroke();
    if (label) { ctx.fillStyle = '#fff'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
      ctx.fillText(label, c.x, c.y - 22); }
  }

  function drawTarget(ctx, p, t) {
    const c = proj({ x: p.x, y: p.y, z: 0 });
    const pulse = 1 + 0.08 * Math.sin(t / 300);
    ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, 22 * pulse, 11 * pulse, 0, 0, 7); ctx.stroke();
    cube(ctx, { x: p.x, y: p.y, z: 30 }, 5, { top: '#e8e8e8', right: '#999', left: '#bbb' });
    const top = proj({ x: p.x, y: p.y, z: 58 });
    ctx.fillStyle = C.flagRed;
    ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(top.x + 28, top.y + 8); ctx.lineTo(top.x, top.y + 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
    ctx.fillText('B', top.x, top.y - 8);
  }

  function draw(ctx, state, level, t) {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    const g = ctx.createLinearGradient(0, 0, 0, ctx.canvas.height);
    g.addColorStop(0, '#87ceeb'); g.addColorStop(1, '#bfe9ff');
    ctx.fillStyle = g; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    drawGround(ctx, t);
    drawTarget(ctx, { x: level.B.x, y: level.B.y }, t);
    // Ball position: start A, carried at grip, delivered at B, dropped where left.
    if (state.ballAt === 'A') drawBall(ctx, level.A, 0, 'A');
    else if (state.ballAt === 'delivered') drawBall(ctx, level.B, 0, 'B');
    else if (state.ballAt === 'dropped' && state.droppedPos) drawBall(ctx, state.droppedPos, 0, '');
    // Base: 3 stacked cubes.
    cube(ctx, { x: 0, y: 0, z: 15 }, 22, { top: C.metalTop, right: C.metalSide, left: C.metal });
    cube(ctx, { x: 0, y: 0, z: 45 }, 18, { top: C.orange, right: '#c86a0e', left: '#e08a1f' });
    cube(ctx, { x: 0, y: 0, z: 70 }, 13, { top: C.metalTop, right: C.metalSide, left: C.metal });
    const { shoulderJoint, tip, grip } = Kin.forwardKinematics(state);
    const baseTop = { x: 0, y: 0, z: 82 };
    drawChain(ctx, baseTop, shoulderJoint, 12, { top: C.armTop, right: C.armRight, left: C.armLeft });
    drawChain(ctx, shoulderJoint, tip, 12, { top: C.armTop, right: C.armRight, left: C.armLeft });
    cube(ctx, shoulderJoint, 16, { top: C.orange, right: '#c86a0e', left: '#e08a1f' });
    cube(ctx, tip, 13, { top: C.metalTop, right: C.metalSide, left: C.metal });
    // Gripper: two fingers hanging 30 down, spread by open/closed.
    const spread = state.gripper === 'open' ? 15 : 5;
    const side = { x: -Math.sin(Kin.normYaw(state.yaw) * Math.PI / 180), y: Math.cos(Kin.normYaw(state.yaw) * Math.PI / 180), z: 0 };
    [-1, 1].forEach(sgn => {
      const fp = { x: grip.x + side.x * sgn * spread, y: grip.y + side.y * sgn * spread, z: grip.z + 15 };
      drawChain(ctx, { x: tip.x, y: tip.y, z: tip.z - 6 }, fp, 5, { top: C.metalTop, right: C.metalSide, left: C.metal });
    });
    if (state.carrying) drawBall(ctx, grip, 0, '');
  }
  return { draw, SCALE };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Renderer;
