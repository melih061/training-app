/* Maps an exercise to its primary and secondary (synergist) muscle groups.
 *
 * Exercises may carry an explicit `muscle` field (set in the plan editor).
 * Specific multi-word patterns are checked in OVERRIDES before generic RULES
 * so compounds like "Leg Curl", "Trizeps Kickbacks", "Brust Dips", or
 * "Romanian Deadlift" never get shadowed by single-word rules.
 */

export const MUSCLE_GROUPS = [
  'Brust', 'Rücken', 'Schultern', 'Bizeps', 'Trizeps',
  'Quadrizeps', 'Beinbeuger', 'Gesäß', 'Waden', 'Bauch', 'Sonstige',
];

/* Core groups shown in volume analysis even when 0 sets were logged,
   so neglected body parts are visible instead of silently disappearing. */
export const MAJOR_MUSCLES = [
  'Brust', 'Rücken', 'Schultern', 'Quadrizeps', 'Beinbeuger',
  'Gesäß', 'Bizeps', 'Trizeps', 'Waden', 'Bauch',
];

/* Muscle-specific effective weekly set bands (primary 1.0x + synergist 0.5x). */
export const MUSCLE_TARGETS = {
  Brust: { min: 10, max: 20 },
  Rücken: { min: 10, max: 20 },
  Quadrizeps: { min: 10, max: 18 },
  Beinbeuger: { min: 8, max: 14 },
  Gesäß: { min: 8, max: 16 },
  Schultern: { min: 8, max: 16 },
  Bizeps: { min: 6, max: 14 },
  Trizeps: { min: 6, max: 14 },
  Waden: { min: 6, max: 14 },
  Bauch: { min: 6, max: 14 },
  Sonstige: { min: 4, max: 16 },
};

/* Legacy alias kept for external callers */
export const WEEKLY_SET_TARGET = { min: 10, max: 20 };

export const targetForMuscle = muscle => MUSCLE_TARGETS[muscle] ?? WEEKLY_SET_TARGET;

/* Specific multi-word overrides evaluated BEFORE generic RULES. */
const OVERRIDES = [
  ['Beinbeuger', ['romanian deadlift', 'rdl', 'romanian', 'stiff leg', 'gestrecktes kreuzheben', 'leg curl', 'beinbeuger', 'hamstring curl', 'nordic curl', 'kreuzheben', 'deadlift']],
  ['Trizeps', ['trizeps kickback', 'triceps kickback', 'trizeps überzug', 'trizeps überzüge', 'trizepsstrecken', 'french press']],
  ['Brust', ['brust dips', 'chest dips']],
];

const RULES = [
  ['Bauch', ['crunch', 'plank', 'beinheb', 'russian twist', 'bicycle', 'ab wheel', 'mountain climber', 'sit-up', 'situp', 'bauch', 'core', 'hanging leg']],
  ['Waden', ['waden', 'calf']],
  ['Gesäß', ['hip thrust', 'glute', 'kickback', 'kick back', 'abduktor', 'abduction', 'donkey', 'bridge', 'step-up', 'step up']],
  ['Trizeps', ['trizeps', 'triceps', 'pushdown', 'push down', 'skull', 'close grip', 'enges bankdrücken', 'dips']],
  ['Bizeps', ['curl', 'preacher', 'bizeps', 'biceps']],
  ['Schultern', ['schulterdrück', 'schulterpress', 'seitheben', 'arnold', 'frontheben', 'überkopf', 'military', 'face pull', 'shoulder', 'delt', 'nackendrück', 'reverse fly']],
  // "rücken" uses lookbehind so "Schrägbank Drücken" / "Beindrücken" don't match
  ['Rücken', ['klimmzug', 'klimmzüge', 'latzug', 'lat pulldown', 'pulldown', 'ruder', 'row', 't-bar', 'straight arm', 'überzug', 'überzüge', 'pullover', /(?<!d)rücken/]],
  ['Brust', ['schrägbank', 'flachbank', 'bankdrück', 'bench', 'butterfly', 'pec deck', 'pec', 'crossover', 'fliegende', 'liegestütz', 'push-up', 'pushup', 'brust', 'chest']],
  ['Quadrizeps', ['kniebeug', 'squat', 'beinpresse', 'beinstrecker', 'ausfallschritt', 'lunge', 'leg press', 'leg extension', 'beindrücken', 'hack squat', 'split squat', 'quad', 'bein']],
];

/* Compound synergist rules (credited 0.5x effective sets). */
const SECONDARY_RULES = [
  { match: ['bankdrück', 'schrägbank', 'flachbank', 'bench', 'liegestütz', 'push-up', 'pushup', 'brust dips', 'chest dips'], secondary: ['Trizeps', 'Schultern'] },
  { match: ['schulterdrück', 'arnold', 'military', 'überkopfdrück', 'shoulder press'], secondary: ['Trizeps'] },
  { match: ['klimmzug', 'klimmzüge', 'latzug', 'pulldown', 'ruder', 'row', 't-bar'], secondary: ['Bizeps'] },
  { match: ['kniebeug', 'squat', 'beinpresse', 'leg press', 'ausfallschritt', 'lunge', 'split squat'], secondary: ['Gesäß'] },
  { match: ['romanian deadlift', 'rdl', 'kreuzheben', 'deadlift', 'gestrecktes kreuzheben'], secondary: ['Gesäß', 'Rücken'] },
  { match: ['hip thrust', 'glute bridge'], secondary: ['Beinbeuger'] },
  { match: ['close grip', 'enges bankdrücken', 'dips'], secondary: ['Brust'] },
];

const matches = (haystack, key) => (key instanceof RegExp ? key.test(haystack) : haystack.includes(key));

export function inferMuscle(name) {
  const n = String(name || '').toLowerCase();
  if (!n) return 'Sonstige';
  for (const [muscle, keys] of OVERRIDES) {
    if (keys.some(k => matches(n, k))) return muscle;
  }
  for (const [muscle, keys] of RULES) {
    if (keys.some(k => matches(n, k))) return muscle;
  }
  return 'Sonstige';
}

export function muscleOf(exercise) {
  const explicit = String(exercise?.muscle || '').trim();
  if (explicit === 'Beine') {
    const inferred = inferMuscle(exercise?.name);
    return (inferred === 'Quadrizeps' || inferred === 'Beinbeuger') ? inferred : 'Quadrizeps';
  }
  if (explicit && MUSCLE_GROUPS.includes(explicit)) return explicit;
  return inferMuscle(exercise?.name);
}

export function secondaryMusclesOf(exercise) {
  const primary = muscleOf(exercise);
  const n = String(exercise?.name || '').toLowerCase();
  if (!n) return [];
  const out = new Set();
  for (const rule of SECONDARY_RULES) {
    if (rule.match.some(k => matches(n, k))) {
      for (const m of rule.secondary) if (m !== primary) out.add(m);
    }
  }
  return [...out];
}
