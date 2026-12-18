// Colours and type shared by every screen: paper, ink and one ballpoint blue.

export const colors = {
  paper: '#FDFBF0',
  ink: '#151413',
  muted: '#8A867E',
  faint: '#C9C5BA',
  /** Unpicked words on a toggle: darker than muted, so they still read on the track. */
  dim: '#6F6B62',
  /** A toggle's track, a shade under the paper. */
  track: '#E9E5D8',
  line: '#24221F',
  blue: '#2A3BD4',
  blueSoft: 'rgba(42, 59, 212, 0.45)',
  night: '#121211',
  nightLine: '#3A3936',
  nightText: '#F4F2EA',
  nightMuted: '#9C998F',
  card: 'rgba(250, 248, 238, 0.92)',
} as const;

export const type = {
  label: { fontSize: 17, fontWeight: '600', color: colors.ink },
  body: { fontSize: 17, color: colors.ink },
  hint: { fontSize: 15, lineHeight: 20, color: colors.muted },
} as const;

/** How fast the walk is assumed to go, in metres per second (about 4.9 km/h). */
export const WALKING_SPEED = 1.35;
