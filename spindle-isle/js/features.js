// v1.1 and v1.2 switches. Missing keys default to on, so the live game is the new isle.
// Turning every v1.2 switch off restores the v1.1 picture and the v1.1 feel.
// Turning every switch off restores the v1.0 picture and the v1.0 feel.

export const FEATURES = [
  { id: 'sky', label: 'Golden-hour sky', hint: 'Painted sky, soft clouds, distant islets and sun glow' },
  { id: 'water', label: 'Sparkling water', hint: 'Highlights, foam at the sluice, and ripples when Pip touches the water' },
  { id: 'foliage', label: 'Lush meadow', hint: 'Swaying grass, flowers, mushrooms and small plants' },
  { id: 'light', label: 'Warmer light', hint: 'Soft shadows, rim light and a gentle shaded feel. No red tint' },
  { id: 'pip', label: 'Pip polish', hint: 'Glossy rounded Pip, squash and stretch, little eyes and a sparkle trail' },
  { id: 'life', label: 'Ambient life', hint: 'Butterflies, fireflies by the flower, falling petals and birds' },
  { id: 'juice', label: 'Juicy feedback', hint: 'Seed bursts, gear and windmill sparkles, landing shake and a bigger bloom' },
  { id: 'feel', label: 'Smoother feel', hint: 'Silkier tilt and spin, a hint toward the next seed, and a checkpoint if Pip falls' },
  { id: 'results', label: 'Star rating', hint: 'Results with time, seeds, stars and a saved best time' },
];

export const FEATURES_12 = [
  { id: 'touch', label: 'Clearer touch', hint: 'Gentler tilt, a small dead zone, and a swipe that does not steal a drag' },
  { id: 'spin', label: 'Safer turns', hint: 'Pip stays put during a quarter-turn, and pause holds the spin' },
  { id: 'roll', label: 'Steadier roll', hint: 'Calmer speed, petal rails, a solid sluice gate, and fewer slips through seams' },
  { id: 'tells', label: 'Mechanism tells', hint: 'Small arrows and glows that show what each mechanism will do' },
  { id: 'prompts', label: 'First-time prompts', hint: 'A short line the first time each mechanism appears' },
  { id: 'frame', label: 'Closer framing', hint: 'The camera keeps Pip in view and eases toward the next landmark' },
  { id: 'craft', label: 'Crafted isle', hint: 'Mossy stone, wood grain, rounded decks, and roots under the cliffs' },
  { id: 'garden', label: 'Meadow garden', hint: 'Denser grass, colour variation, and several kinds of flowers' },
  { id: 'sky12', label: 'Layered sky', hint: 'Deeper clouds, soft god rays, and a gentle sun bloom' },
  { id: 'water12', label: 'Clear stream', hint: 'Shimmer on the water and caustic light on the stream bed' },
  { id: 'mill', label: 'Mill and gears', hint: 'A timber windmill, cloth sails, and a toothed gear bridge' },
  { id: 'bloom12', label: 'Garden bloom', hint: 'A fuller flower opening, pollen light, and drifting petals' },
];

export const ALL_FEATURES = FEATURES.concat(FEATURES_12);

export const OLDER = [
  { v: 'v1.1', href: '../spindle-isle-v1.1/', note: 'the golden-hour isle' },
  { v: 'v1.0', href: '../spindle-isle-v1.0/', note: 'the first isle' },
];

export function defaultFeats() {
  const out = {};
  for (const f of ALL_FEATURES) out[f.id] = true;
  return out;
}
