// The Rondhe wordmark, exactly as drawn in brand/rondhe-banner.svg: the
// signature from brand/rondhe-hand.html, in signal red. Each letter group
// carries its own tilt so the baseline bounces like handwriting.

export const WORDMARK_INK = '#E8193F';
export const WORDMARK_STROKE = 10;
export const WORDMARK_VIEWBOX = { x: -4, y: 4, width: 408, height: 176 } as const;
/** Leans the whole word forward, around the baseline. */
export const WORDMARK_SLANT = 'translate(0 140) skewX(-5) translate(0 -140)';

export const WORDMARK_GROUPS: readonly { transform: string; strokes: readonly string[] }[] = [
  {
    // R, with the lead-in tick
    transform: 'translate(0 0) rotate(-3 57.5 115)',
    strokes: [
      'M12 46 Q18 35 31 35',
      'M36 30 Q35 70 33 100 Q32 122 30 143',
      'M33 37 Q62 24 82 34 Q94 44 86 60 Q76 74 54 78 L38 80',
      'M41 79 Q58 92 70 114 Q78 132 92 136 Q98 137 103 132',
    ],
  },
  {
    // o
    transform: 'translate(3 0) rotate(0 116.5 115)',
    strokes: ['M118 93 Q100 92 98 114 Q97 137 115 140 Q133 141 135 117 Q136 96 117 94'],
  },
  {
    // n, d, h, e, joined
    transform: 'translate(6 0) rotate(-1 256.5 115)',
    strokes: [
      'M137 95 Q140 118 138 142',
      'M139 116 Q146 96 160 93 Q174 91 175 110 Q176 128 182 141 Q204 152 226 139 Q237 129 235 101 Q220 85 204 97 Q191 112 197 131 Q206 147 223 138 Q233 131 236 117',
      'M240 26 Q238 64 236 100 Q234 128 237 138 Q240 144 250 143 Q258 142 265 143',
      'M270 18 Q268 70 267 104 Q266 126 265 143',
      'M267 117 Q275 96 291 93 Q306 92 306 112 Q306 130 310 141 C314 132 316 122 320 118 Q342 120 354 108 Q362 96 350 89 Q334 84 324 102 Q314 122 326 137 Q340 148 360 134 Q370 126 376 112',
    ],
  },
];
