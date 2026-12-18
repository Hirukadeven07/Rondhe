// Hand-drawn outlines: shapes whose edges wander a little, the same way on
// every render.

function rand(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * A pill (stadium) outline `width` by `height`, drawn as one smooth closed
 * stroke that overshoots its start a little, like a pen loop. Coordinates
 * are inset by `inset` so a thick stroke stays inside the box.
 */
export function scribblePill(width: number, height: number, { seed = 1, wobble = 1.6, inset = 3 } = {}): string {
  const w = Math.max(width - inset * 2, 1);
  const h = Math.max(height - inset * 2, 1);
  const r = h / 2;
  const straight = Math.max(w - h, 0);
  const perimeter = 2 * straight + 2 * Math.PI * r;
  const count = Math.max(12, Math.round(perimeter / 42));

  // Walk the stadium outline clockwise from the top-left of the straight edge.
  const pointAt = (u: number): [number, number] => {
    let s = (((u % 1) + 1) % 1) * perimeter;
    if (s < straight) return [inset + r + s, inset];
    s -= straight;
    const arc = Math.PI * r;
    if (s < arc) {
      const a = -Math.PI / 2 + s / r;
      return [inset + r + straight + r * Math.cos(a), inset + r + r * Math.sin(a)];
    }
    s -= arc;
    if (s < straight) return [inset + r + straight - s, inset + h];
    s -= straight;
    const a = Math.PI / 2 + s / r;
    return [inset + r + r * Math.cos(a), inset + r + r * Math.sin(a)];
  };

  const points: [number, number][] = [];
  // 1.06 turns: the end runs past the start like a hand-closed loop.
  for (let i = 0; i <= count * 1.06; i++) {
    const [x, y] = pointAt(i / count);
    const n = (rand(seed * 101 + i) - 0.5) * 2 * wobble;
    const m = (rand(seed * 211 + i) - 0.5) * 2 * wobble;
    points.push([x + n, y + m]);
  }

  // Catmull-Rom through the points, as cubic Béziers.
  let d = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(i + 2, points.length - 1)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}
