// Colours and type shared by every screen: paper, ink and one ballpoint blue.
// The paper is an icy blue, almost white: two sky blues mixed half and half, at 30% on white.

export const colors = {
  paper: '#E7F6FF',
  ink: '#151413',
  muted: '#8A867E',
  faint: '#C9C5BA',
  /** Unpicked words on a toggle: darker than muted, so they still read on the track. */
  dim: '#6F6B62',
  /** A toggle's track, a shade under the paper. */
  track: '#D2E4F1',
  line: '#24221F',
  blue: '#2A3BD4',
  blueSoft: 'rgba(42, 59, 212, 0.45)',
  night: '#121211',
  nightLine: '#3A3936',
  nightText: '#F4F2EA',
  nightMuted: '#9C998F',
  card: 'rgba(231, 246, 255, 0.92)',
} as const;

/** The paper colour at some opacity, for washes and fades over the map. */
export function paperAt(alpha: number): string {
  const hex = colors.paper.slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const type = {
  label: { fontSize: 17, fontWeight: '600', color: colors.ink },
  body: { fontSize: 17, color: colors.ink },
  hint: { fontSize: 15, lineHeight: 20, color: colors.muted },
} as const;

/** How fast the walk is assumed to go, in metres per second (about 4.9 km/h). */
export const WALKING_SPEED = 1.35;
