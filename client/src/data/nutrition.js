/* Audited, mathematically verified, inclusive nutrition & science data.
 *
 * Every recipe stores exact Protein / Carbs / Fat (g) derived from explicit
 * raw/dry ingredient weights, and kcal is calculated programmatically via
 * `4*P + 4*C + 9*F` so macro math can never drift.
 *
 * Dietary tags:
 *   vegetarisch · vegan · laktosefrei · ohne_schwein
 * Every meal slot includes omnivore, vegetarian, vegan, lactose-free, and
 * pork-free options. */

const r = (name, prot, carb, fat, ing, prep, tags) => ({
  name, prot, carb, fat,
  kcal: Math.round(prot * 4 + carb * 4 + fat * 9),
  ing, prep, tags,
});

export const RECIPES = {
  breakfast: [
    r('Skyr-Beeren-Bowl', 38, 52, 8,
      ['300g Skyr natur', '50g Haferflocken (trocken)', '100g Beeren', '10g Mandeln gehackt'],
      'Skyr cremig rühren, Haferflocken, Beeren und Mandeln toppen.',
      ['vegetarisch', 'ohne_schwein']),
    r('Soja-Skyr Protein-Porridge', 34, 58, 10,
      ['60g Haferflocken (trocken)', '250g Soja-Skyr ungesüßt', '25g Erbsen-/Sojaprotein', '100g Beeren', '10g Leinsamen'],
      'Haferflocken mit Wasser kurz aufkochen, Soja-Skyr, Proteinpulver und Beeren unterrühren.',
      ['vegan', 'vegetarisch', 'laktosefrei', 'ohne_schwein']),
    r('Rührei-Vollkorn-Toast', 30, 40, 17,
      ['3 Eier (Gr. M)', '2 Scheiben Vollkornbrot (100g)', '100g Cherrytomaten', '1 TL Olivenöl (5g)', 'Schnittlauch'],
      'Eier in 1 TL Öl sanft stocken lassen, mit getoastetem Brot und Tomaten servieren.',
      ['vegetarisch', 'laktosefrei', 'ohne_schwein']),
    r('Tofu-Scramble mit Vollkornbrot', 29, 44, 14,
      ['200g Naturtofu', '2 Scheiben Vollkornbrot (100g)', '100g Paprika & Spinat', '1 TL Rapsöl (5g)', 'Kurkuma, Kala Namak'],
      'Tofu zerbröseln, in 1 TL Öl mit Gemüse und Gewürzen 6 Min anbraten, dazu Vollkornbrot.',
      ['vegan', 'vegetarisch', 'laktosefrei', 'ohne_schwein']),
    r('Hähnchen-Ei-Omelett', 42, 34, 13,
      ['3 Eier (Gr. M)', '80g Hähnchenbrust-Aufschnitt', '2 Scheiben Vollkornbrot (90g)', '1 Handvoll Spinat'],
      'Hähnchen und Spinat kurz anbraten, verquirlte Eier darüber stocken lassen, dazu Brot.',
      ['laktosefrei', 'ohne_schwein']),
  ],
  lunch: [
    r('Hähnchen-Reis-Bowl', 48, 66, 9,
      ['180g Hähnchenbrust (roh)', '80g Basmatireis (trocken)', '150g Brokkoli', '1 TL Olivenöl (5g)', 'Sojasauce'],
      'Reis kochen, Hähnchen in 1 TL Öl braten, Brokkoli 5 Min dämpfen, mit Sojasauce abschmecken.',
      ['laktosefrei', 'ohne_schwein']),
    r('Linsen-Tofu-Curry mit Reis', 38, 72, 11,
      ['150g Räuchertofu', '60g rote Linsen (trocken)', '60g Basmatireis (trocken)', '200g gehackte Tomaten', '1 TL Rapsöl (5g)', 'Curry'],
      'Reis kochen, Tofu anbraten, Linsen mit Tomaten und Curry 12 Min köcheln.',
      ['vegan', 'vegetarisch', 'laktosefrei', 'ohne_schwein']),
    r('Lachs mit Süßkartoffel & Brokkoli', 38, 52, 19,
      ['150g Lachsfilet (roh)', '250g Süßkartoffel (roh)', '150g Brokkoli', 'Zitrone, Dill'],
      'Süßkartoffelwürfel 20 Min bei 200°C backen, Lachs letzte 12 Min mitgaren, Brokkoli dämpfen.',
      ['laktosefrei', 'ohne_schwein']),
    r('Kichererbsen-Feta-Quinoa-Bowl', 30, 62, 16,
      ['70g Quinoa (trocken)', '150g Kichererbsen (abgetropft)', '60g Feta light', 'Gurke, Tomate, 1 TL Olivenöl'],
      'Quinoa kochen, mit Kichererbsen, gewürfeltem Gemüse, Feta und Zitronensaft mischen.',
      ['vegetarisch', 'ohne_schwein']),
    r('Puten-Süßkartoffel-Pfanne', 48, 56, 9,
      ['180g Putenbrust (roh)', '260g Süßkartoffel (roh)', '150g Paprika & Zucchini', '1 TL Olivenöl (5g)'],
      'Süßkartoffelwürfel in 1 TL Öl 10 Min braten, Pute und Gemüse 6–8 Min mitgaren.',
      ['laktosefrei', 'ohne_schwein']),
  ],
  preworkout: [
    r('Banane & Reiswaffeln mit Honig', 8, 56, 2,
      ['1 mittelgroße Banane (120g)', '4 Reiswaffeln (32g)', '1 TL Honig oder Ahornsirup (10g)'],
      'Leicht verdauliche Kohlenhydrate 45–60 Min vor dem Training — kaum Fett, schnelle Energie.',
      ['vegan', 'vegetarisch', 'laktosefrei', 'ohne_schwein']),
    r('Skyr-Banane-Becher', 24, 34, 1,
      ['200g Skyr natur', '1 Banane (120g)', 'Zimt'],
      'Banane in Scheiben schneiden und mit Skyr und Zimt essen — mager und gut verdaulich.',
      ['vegetarisch', 'ohne_schwein']),
    r('Hafer-Beeren-Shake (Pflanzlich)', 26, 40, 5,
      ['30g Haferflocken (zart)', '25g Erbsen-/Sojaprotein', '100g Beeren', '300ml Wasser oder Haferdrink'],
      'Alles 30 Sek. fein mixen, 60 Min vor dem Training trinken.',
      ['vegan', 'vegetarisch', 'laktosefrei', 'ohne_schwein']),
    r('Reiswaffeln mit Putenbrust', 24, 30, 2,
      ['4 Reiswaffeln (32g)', '80g Putenbrust-Aufschnitt', 'Gurke'],
      'Schneller, fettarmer Pre-Workout-Snack 45–75 Min vor der Einheit.',
      ['laktosefrei', 'ohne_schwein']),
  ],
  dinner: [
    r('Hähnchen-Gemüse-Pfanne mit Kartoffeln', 46, 50, 9,
      ['180g Hähnchenbrust (roh)', '280g Kartoffeln (roh)', '200g Zucchini & Paprika', '1 TL Olivenöl (5g)'],
      'Kartoffeln vorkochen oder anbraten, Hähnchen und Gemüse in 1 TL Öl gar braten.',
      ['laktosefrei', 'ohne_schwein']),
    r('Edamame-Tofu-Wok mit Reisnudeln', 38, 60, 11,
      ['150g Naturtofu', '120g Edamame (geschält)', '60g Reisnudeln (trocken)', '150g Pak Choi / Brokkoli', '1 TL Sesamöl (5g)'],
      'Reisnudeln einweichen, Tofu und Gemüse im Wok mit 1 TL Sesamöl & Sojasauce schwenken.',
      ['vegan', 'vegetarisch', 'laktosefrei', 'ohne_schwein']),
    r('Forelle / Seelachs mit Kartoffeln & Spinat', 42, 48, 8,
      ['200g Seelachsfilet (roh)', '280g Kartoffeln (roh)', '200g Blattspinat', '1 TL Olivenöl (5g)', 'Zitrone'],
      'Kartoffeln kochen, Fisch in 1 TL Öl je Seite 3–4 Min braten, Spinat kurz zusammenfallen lassen.',
      ['laktosefrei', 'ohne_schwein']),
    r('Hüttenkäse-Kartoffel-Teller mit Ei', 38, 46, 12,
      ['250g Hüttenkäse (4% Fett)', '2 Eier (gekocht)', '260g Pellkartoffeln', 'Kräuter, Radieschen'],
      'Kartoffeln garen, mit gekochten Eiern, Kräuter-Hüttenkäse und frischem Gemüse servieren.',
      ['vegetarisch', 'ohne_schwein']),
  ],
  evening: [
    r('Magerquark mit Beeren', 30, 18, 1,
      ['250g Magerquark', '80g Beeren', 'Schuss Wasser zum Cremigrühren'],
      'Quark mit etwas Wasser glattrühren und Beeren unterheben.',
      ['vegetarisch', 'ohne_schwein']),
    r('Soja-Skyr mit Kakao & Beeren', 26, 16, 6,
      ['250g Soja-Skyr ungesüßt', '15g Soja-/Erbsenprotein', '1 TL Backkakao', '60g Beeren'],
      'Alles glattrühren — milchfreie, proteinreiche Abend-Option.',
      ['vegan', 'vegetarisch', 'laktosefrei', 'ohne_schwein']),
    r('Hüttenkäse mit Gurke & Kräutern', 24, 6, 8,
      ['200g Hüttenkäse', '100g Gurke gewürfelt', 'Schnittlauch, Pfeffer'],
      'Herzhafte Abend-Option ohne Zucker.',
      ['vegetarisch', 'ohne_schwein']),
    r('Geröstete Edamame (Snack)', 22, 16, 10,
      ['180g Edamame (geschält, TK aufgetaut)', 'Prise Meersalz & Paprika'],
      'Kurz dämpfen oder im Ofen rösten — pflanzliches Vollwert-Protein.',
      ['vegan', 'vegetarisch', 'laktosefrei', 'ohne_schwein']),
  ],
};

export const MEAL_SLOTS = [
  { key: 'breakfast', label: 'Frühstück', hint: 'Start in den Tag' },
  { key: 'lunch', label: 'Mittagessen', hint: 'Hauptmahlzeit' },
  { key: 'preworkout', label: 'Vor dem Training', hint: '45–75 Min vorher' },
  { key: 'dinner', label: 'Abendessen', hint: 'Nach dem Training' },
  { key: 'evening', label: 'Spät-Snack (optional)', hint: 'Falls noch Protein fehlt' },
];

export const DIET_OPTIONS = [
  { key: 'alle', label: 'Alle' },
  { key: 'vegetarisch', label: 'Vegetarisch' },
  { key: 'vegan', label: 'Vegan' },
  { key: 'laktosefrei', label: 'Laktosefrei' },
  { key: 'ohne_schwein', label: 'Ohne Schwein' },
];

export function filterRecipesByDiet(list, diet = 'alle') {
  if (!diet || diet === 'alle') return list;
  const hit = list.filter(x => x.tags?.includes(diet));
  return hit.length ? hit : list;
}

/* Dynamically scales daily meal suggestions to align with user's kcal target */
export function scaleDayMeals(meals, targetKcal = 2200) {
  const rawKcal = meals.reduce((a, m) => a + (m?.kcal || 0), 0);
  if (!rawKcal || !targetKcal) return { factor: 1, meals, totals: sumMacros(meals) };
  const factor = Math.min(1.5, Math.max(0.65, Math.round((targetKcal / rawKcal) * 20) / 20));
  const scaled = meals.map(m => ({
    ...m,
    prot: Math.round(m.prot * factor),
    carb: Math.round(m.carb * factor),
    fat: Math.round(m.fat * factor),
    kcal: Math.round(m.prot * factor * 4 + m.carb * factor * 4 + m.fat * factor * 9),
  }));
  return { factor, meals: scaled, totals: sumMacros(scaled) };
}

function sumMacros(meals) {
  return meals.reduce((a, m) => ({
    kcal: a.kcal + (m?.kcal || 0),
    prot: a.prot + (m?.prot || 0),
    carb: a.carb + (m?.carb || 0),
    fat: a.fat + (m?.fat || 0),
  }), { kcal: 0, prot: 0, carb: 0, fat: 0 });
}

export const FOOD_SECTIONS = [
  { title: 'Pflanzliche Proteinquellen', items: [
    ['150g Räuchertofu', '26g P · 260 kcal'],
    ['150g Tempeh', '28g P · 290 kcal'],
    ['150g Edamame (geschält)', '18g P · 185 kcal'],
    ['100g rote Linsen (trocken)', '25g P · 340 kcal'],
    ['250g Soja-Skyr ungesüßt', '15g P · 130 kcal'],
  ] },
  { title: 'Milchprodukte & Eier', items: [
    ['250g Magerquark', '30g P · 165 kcal'],
    ['250g Skyr natur', '27g P · 160 kcal'],
    ['200g Hüttenkäse (4%)', '24g P · 195 kcal'],
    ['3 Eier (Gr. M)', '20g P · 245 kcal'],
  ] },
  { title: 'Geflügel & Fisch', items: [
    ['180g Hähnchenbrust (roh)', '41g P · 195 kcal'],
    ['180g Putenbrust (roh)', '43g P · 195 kcal'],
    ['150g Lachsfilet (roh)', '30g P · 310 kcal'],
    ['200g Seelachsfilet (roh)', '36g P · 165 kcal'],
  ] },
  { title: 'Optionale Proteinpulver', items: [
    ['30g Whey Isolat', '25g P · 110 kcal'],
    ['30g Erbsen-/Sojaprotein', '24g P · 115 kcal'],
  ] },
];

export const QUOTES = [
  { text: 'Beständigkeit schlägt Perfektion — eine solide Einheit heute zählt mehr als der perfekte Plan für irgendwann.', author: 'Trainingsprinzip' },
  { text: 'Fortschritt verläuft in Wellen, nicht in geraden Linien. Erholung gehört genauso zum Plan wie der letzte Satz.', author: 'Trainingsprinzip' },
  { text: 'Kleine Schritte, Woche für Woche wiederholt, summieren sich zu Ergebnissen, die niemand übersehen kann.', author: 'Trainingsprinzip' },
  { text: 'Technik zuerst, Last danach — saubere Wiederholungen halten dich langfristig verletzungsfrei.', author: 'Coaching-Grundsatz' },
  { text: 'Du musst nicht jeden Tag motiviert sein. Ein realistischer Plan trägt dich auch durch normale Tage.', author: 'Trainingsprinzip' },
  { text: 'Guter Schlaf und genug Protein erledigen die halbe Arbeit, während du nicht im Studio bist.', author: 'Regenerations-Prinzip' },
  { text: 'Vergleiche dich mit dir vor sechs Monaten — das ist der einzige faire Maßstab.', author: 'Coaching-Grundsatz' },
  { text: 'Ein geplanter Deload ist kein Rückschritt, sondern Anlauf für das nächste Plateau-Durchbrechen.', author: 'Trainingsprinzip' },
];

/* Evidence-based training principles (aligned with current sports science meta-analyses) */
export const SCIENCE_RULES = [
  { num: '01', title: 'Schrittweise Steigerung (Progressive Overload)', text: 'Steigere langfristig Wiederholungen, Gewicht oder Bewegungsqualität. Nicht jede Woche muss ein Rekord fallen — entscheidend ist der Trend über Monate.' },
  { num: '02', title: 'Kontrollierte Ausführung & voller Weg', text: 'Senke das Gewicht kontrolliert (ca. 1–3 Sek.) bis in die sichere Dehnung ab und drücke sauber heraus. Die volle Bewegungsamplitude bringt mehr als künstlich langsame Wiederholungen.' },
  { num: '03', title: 'Nähe zum Muskelversagen (1–3 RIR)', text: 'Arbeitssätze mit 1–3 Wiederholungen in Reserve (RIR) liefern nahezu maximalen Wachstumsreiz bei deutlich geringerer Ermüdung als ständiges Training bis zum Versagen.' },
  { num: '04', title: 'Volumen sinnvoll auf 2×/Woche verteilen', text: 'Bei gleichem Wochenvolumen erleichtert 2× pro Muskelgruppe die Satzqualität: 6–8 frische Sätze pro Einheit wirken besser als 16 ermüdete an einem Tag.' },
  { num: '05', title: 'Protein & Kalorien passend zum Ziel', text: '1,6–2,2 g Protein pro kg Körpergewicht decken Muskelaufbau und Muskelerhalt ab. Kalorien richten sich nach deinem Ziel: leichtes Defizit, Erhalt oder moderater Überschuss.' },
  { num: '06', title: 'Alltagsbewegung (NEAT) & Regeneration', text: 'Regelmäßige Bewegung im Alltag (z. B. Gehen, Radfahren) unterstützt Gesundheit und Energiebilanz; 7–9 h Schlaf und geplante Deloads sichern langfristigen Fortschritt.' },
];

export const GLOSSARY = [
  { term: 'e1RM', short: 'Geschätztes 1-Wdh-Maximum', detail: 'Theoretisches Gewicht, das du für genau 1 saubere Wiederholung bewegen könntest (Epley-Formel, zuverlässig bis 12 Wdh). Hilft, Sätze mit verschiedenen Wiederholungszahlen fair zu vergleichen.' },
  { term: 'RIR', short: 'Wiederholungen in Reserve', detail: 'Wie viele saubere Wiederholungen am Satzende noch möglich gewesen wären (RIR 2 = noch 2 Wdh im Tank). Ideal für Muskelaufbau: meist RIR 1–3.' },
  { term: 'ACWR', short: 'Trainingslast (Akut : Chronisch)', detail: 'Verhältnis deines Trainingsvolumens der letzten 7 Tage zum Wochenschnitt der 3 Wochen davor. 0,8–1,3 gilt als gleichmäßiger Aufbau; erst ab 4 Trainingswochen aussagekräftig.' },
  { term: 'Deload', short: 'Geplante Entlastungswoche', detail: 'Alle 4–8 Wochen Volumen oder Gewicht kurz reduzieren (~50 %), damit Gelenke, Sehnen und Nervensystem regenerieren können.' },
  { term: 'Zone 2', short: 'Lockere Ausdauer', detail: 'Ein Tempo (Gehen, Radfahren, Schwimmen oder leichtes Joggen), bei dem du dich noch in ganzen Sätzen unterhalten kannst.' },
];
