const EYE_STYLES = new Set(['standard', 'focused', 'surprised']);

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const point = (headX, headY, forwardX, forwardY, sideX, sideY, cell, forward, side) => ({
  x: headX + forwardX * cell * forward + sideX * cell * side,
  y: headY + forwardY * cell * forward + sideY * cell * side,
});

export const normalizeEyeStyle = (style) => EYE_STYLES.has(style) ? style : 'standard';

export const drawSnakeEyes = (ctx, {
  headX,
  headY,
  forwardX = 1,
  forwardY = 0,
  cell,
  visual = {},
}) => {
  if (!ctx || !Number.isFinite(cell) || cell <= 0) return;

  const length = Math.hypot(forwardX, forwardY) || 1;
  const fx = forwardX / length;
  const fy = forwardY / length;
  const sx = -fy;
  const sy = fx;
  const style = normalizeEyeStyle(visual.eyeStyle || (visual.hungryEyes ? 'surprised' : 'standard'));
  const angle = Math.atan2(fy, fx);
  const surprised = style === 'surprised';
  const focused = style === 'focused';

  const eyeForwardRadius = surprised ? 0.148 : focused ? 0.122 : 0.12;
  const eyeSideRadius = surprised ? 0.137 : focused ? 0.108 : 0.112;
  const eyeForward = surprised ? 0.19 : 0.205;
  const eyeSide = surprised ? 0.18 : 0.175;
  const irisBaseRadius = surprised ? 0.078 : focused ? 0.057 : 0.064;
  const pupilBaseRadius = surprised ? 0.046 : focused ? 0.027 : 0.036;
  const pupilForward = focused ? 0.057 : surprised ? 0.022 : 0.039;
  const irisColor = visual.eyeIrisColor || '#5b6ee1';
  const pupilColor = visual.eyePupilColor || '#111827';
  const irisScale = clamp(Number(visual.eyeIrisScale) || 1, 0.7, 1.35);
  const pupilScale = clamp(Number(visual.eyePupilScale) || 1, 0.6, 1.4);
  const asymmetry = clamp(Number(visual.eyeAsymmetry) || 0, -0.24, 0.24);
  const requestedShines = Number(visual.eyeShineCount);
  const shineCount = Number.isFinite(requestedShines)
    ? clamp(Math.round(requestedShines), 0, 3)
    : surprised ? 2 : 1;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const sign of [-1, 1]) {
    const sideScale = 1 + asymmetry * (sign < 0 ? 1 : -1);
    const eye = point(headX, headY, fx, fy, sx, sy, cell, eyeForward, sign * eyeSide);

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(22,32,51,.22)';
    ctx.lineWidth = Math.max(0.75, cell * 0.022);
    ctx.beginPath();
    ctx.ellipse(
      eye.x,
      eye.y,
      cell * eyeForwardRadius * sideScale,
      cell * eyeSideRadius * sideScale,
      angle,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.stroke();

    const lookSide = focused ? sign * -0.004 : 0;
    const iris = point(eye.x, eye.y, fx, fy, sx, sy, cell, pupilForward, lookSide);
    const irisRadius = cell * irisBaseRadius * irisScale * sideScale;
    const pupilRadius = cell * pupilBaseRadius * pupilScale * sideScale;

    ctx.fillStyle = irisColor;
    ctx.beginPath();
    ctx.arc(iris.x, iris.y, irisRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(17,24,39,.25)';
    ctx.lineWidth = Math.max(0.55, cell * 0.018);
    ctx.beginPath();
    ctx.arc(iris.x, iris.y, irisRadius, 0, Math.PI * 2);
    ctx.stroke();

    const pupil = point(iris.x, iris.y, fx, fy, sx, sy, cell, focused ? 0.008 : 0.004, 0);
    ctx.fillStyle = pupilColor;
    ctx.beginPath();
    ctx.arc(pupil.x, pupil.y, pupilRadius, 0, Math.PI * 2);
    ctx.fill();

    if (shineCount >= 1) {
      const shine = point(pupil.x, pupil.y, fx, fy, sx, sy, cell, -0.018, -sign * 0.018);
      ctx.fillStyle = 'rgba(255,255,255,.96)';
      ctx.beginPath();
      ctx.arc(shine.x, shine.y, cell * (surprised ? 0.021 : focused ? 0.012 : 0.016) * sideScale, 0, Math.PI * 2);
      ctx.fill();
    }
    if (shineCount >= 2) {
      const shine = point(pupil.x, pupil.y, fx, fy, sx, sy, cell, 0.021, sign * 0.019);
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.beginPath();
      ctx.arc(shine.x, shine.y, cell * 0.009 * sideScale, 0, Math.PI * 2);
      ctx.fill();
    }
    if (shineCount >= 3) {
      const shine = point(iris.x, iris.y, fx, fy, sx, sy, cell, -0.006, sign * 0.033);
      ctx.fillStyle = 'rgba(255,255,255,.65)';
      ctx.beginPath();
      ctx.arc(shine.x, shine.y, cell * 0.006 * sideScale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
};
