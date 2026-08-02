/* Maps an exercise to its primary muscle group.
 *
 * Exercises may carry an explicit `muscle` field (set in the plan editor). When
 * they don't — which is true for every plan created before this existed — the
 * group is inferred from the German exercise name.
 *
 * Rules are ordered and the first match wins, so the specific ones must come
 * before the general ones: "Schulterdrücken" has to be caught by Schultern
 * before Brust sees "drücken", and "Trizeps Überzüge" before Rücken sees
 * "überzug". Only the PRIMARY mover is recorded; compound lifts obviously train
 * more than one group, but attributing fractions would be invented precision.
 */

export const MUSCLE_GROUPS = [
  'Brust', 'Rücken', 'Schultern', 'Bizeps', 'Trizeps', 'Beine', 'Gesäß', 'Bauch', 'Waden', 'Sonstige',
];

/* Weekly set targets per muscle group. The 10–20 range is the band most often
   cited from Schoenfeld's dose-response work for hypertrophy. */
export const WEEKLY_SET_TARGET = { min: 10, max: 20 };

const RULES = [
  ['Bauch', ['crunch', 'plank', 'beinheb', 'russian twist', 'bicycle', 'ab wheel', 'mountain climber', 'sit-up', 'situp', 'bauch', 'core']],
  ['Waden', ['waden', 'calf']],
  ['Gesäß', ['hip thrust', 'glute', 'kickback', 'kick back', 'abduktor', 'abduction', 'donkey', 'bridge', 'step-up', 'step up']],
  ['Trizeps', ['trizeps', 'triceps', 'pushdown', 'push down', 'skull', 'close grip', 'enges bankdrücken', 'dips']],
  ['Bizeps', ['curl', 'preacher', 'bizeps', 'biceps']],
  ['Schultern', ['schulterdrück', 'schulterpress', 'seitheben', 'arnold', 'frontheben', 'überkopf', 'military', 'face pull', 'shoulder', 'delt', 'nackendrück']],
  // "rücken" needs the lookbehind: every pressing movement ("Schrägbank
  // Drücken", "Beindrücken") literally contains it and would land here
  // "ruder" not "rudern" — otherwise "Sitzende Rudermaschine" matches nothing
  ['Rücken', ['klimmzug', 'klimmzüge', 'latzug', 'lat pulldown', 'pulldown', 'ruder', 'row', 't-bar', 'straight arm', 'überzug', 'überzüge', 'pullover', /(?<!d)rücken/, 'kreuzheben', 'deadlift']],
  ['Brust', ['schrägbank', 'flachbank', 'bankdrück', 'bench', 'butterfly', 'pec deck', 'pec', 'crossover', 'fliegende', 'brust', 'chest']],
  ['Beine', ['kniebeug', 'squat', 'beinpresse', 'beinstrecker', 'beinbeuger', 'ausfallschritt', 'lunge', 'leg press', 'leg extension', 'leg curl', 'bein']],
];

/* "Romanian Deadlift" is hamstrings, not back — checked before the Rücken rule
   would claim it via "deadlift". */
const OVERRIDES = [
  ['Beine', ['romanian deadlift', 'rdl', 'romanian']],
];

/* Keywords are plain substrings (German compounds mean word boundaries are too
   strict — "Schrägbankdrücken" is one word) or a RegExp where that is unsafe. */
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
  if (explicit && MUSCLE_GROUPS.includes(explicit)) return explicit;
  return inferMuscle(exercise?.name);
}
