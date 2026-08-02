/* recipe pool per meal slot — rotates daily so recommendations stay fresh without manual upkeep */
export const RECIPES = {
  breakfast: [
    { name: 'Protein-Porridge', kcal: 520, prot: 42, ing: ['80g Haferflocken', '300ml Milch', '1 Scoop Whey', '1 Banane', '10g Erdnussbutter'], prep: 'Hafer mit Milch 3 Min köcheln, vom Herd nehmen, Whey einrühren, mit Banane & Erdnussbutter toppen.' },
    { name: 'Rührei-Bowl', kcal: 610, prot: 48, ing: ['5 Eier', '50g Hüttenkäse', '1 Scheibe Vollkornbrot', '1/2 Avocado'], prep: 'Eier in der Pfanne cremig rühren, mit Hüttenkäse & Avocado auf dem Brot anrichten.' },
    { name: 'Skyr-Beeren-Bowl', kcal: 480, prot: 44, ing: ['400g Skyr', '40g Granola', '100g Beeren', '10g Honig'], prep: 'Skyr in eine Schüssel, Beeren & Granola drauf, mit Honig beträufeln.' },
    { name: 'Omelett Bauern-Art', kcal: 590, prot: 46, ing: ['4 Eier', '50g Schinken', '50g Paprika', '30g Käse'], prep: 'Gemüse & Schinken anbraten, Eier dazugeben, stocken lassen, mit Käse überbacken.' },
  ],
  lunch: [
    { name: 'Hähnchen-Reis-Bowl', kcal: 640, prot: 52, ing: ['200g Hähnchenbrust', '150g Reis', 'Brokkoli', 'Sojasauce'], prep: 'Hähnchen würfeln & anbraten, Reis kochen, Brokkoli dünsten, alles mischen.' },
    { name: 'Pute-Süßkartoffel-Pfanne', kcal: 600, prot: 50, ing: ['200g Putenbrust', '200g Süßkartoffel', 'Zucchini', 'Knoblauch'], prep: 'Süßkartoffel würfeln & anbraten, Pute & Zucchini dazugeben, 10 Min braten.' },
    { name: 'Lachs-Quinoa-Salat', kcal: 620, prot: 44, ing: ['180g Lachs', '120g Quinoa', 'Rucola', 'Zitrone'], prep: 'Lachs in der Pfanne braten, Quinoa kochen, mit Rucola & Zitrone anrichten.' },
    { name: 'Rindergeschnetzeltes & Kartoffeln', kcal: 650, prot: 54, ing: ['200g Rinderhüfte', '250g Kartoffeln', 'Champignons', 'Zwiebel'], prep: 'Rind scharf anbraten, Champignons & Zwiebel dazugeben, mit Kartoffeln servieren.' },
  ],
  preworkout: [
    { name: 'Quark-Hafer-Shake', kcal: 380, prot: 38, ing: ['250g Magerquark', '1 Banane', '30g Haferflocken', '200ml Milch'], prep: 'Alles im Mixer 30 Sek pürieren.' },
    { name: 'Reiswaffel-Erdnuss-Snack', kcal: 340, prot: 20, ing: ['4 Reiswaffeln', '20g Erdnussbutter', '1 Scoop Whey in Wasser'], prep: 'Reiswaffeln mit Erdnussbutter bestreichen, Shake dazu trinken.' },
    { name: 'Hüttenkäse-Ananas', kcal: 320, prot: 32, ing: ['300g Hüttenkäse', '100g Ananas', 'Zimt'], prep: 'Hüttenkäse mit Ananas mischen, mit Zimt bestreuen.' },
    { name: 'Protein-Toast', kcal: 360, prot: 34, ing: ['2 Scheiben Vollkornbrot', '2 Eier', '30g Käse'], prep: 'Eier als Spiegelei braten, auf dem Brot mit Käse anrichten.' },
  ],
  dinner: [
    { name: 'Lachs & Ofengemüse', kcal: 520, prot: 42, ing: ['200g Lachs', '200g Ofengemüse', 'Olivenöl', 'Kräuter'], prep: 'Gemüse 20 Min im Ofen rösten, Lachs die letzten 12 Min dazugeben.' },
    { name: 'Thunfisch-Pfanne', kcal: 480, prot: 46, ing: ['200g Thunfisch', '150g Kartoffeln', 'Paprika', 'Zwiebel'], prep: 'Kartoffeln kochen & anbraten, Gemüse & Thunfisch dazu, 5 Min durchschwenken.' },
    { name: 'Hähnchen-Curry (leicht)', kcal: 550, prot: 48, ing: ['200g Hähnchenbrust', '150g Reis', 'Kokosmilch light', 'Currypaste'], prep: 'Hähnchen anbraten, mit Currypaste & Kokosmilch ablöschen, 10 Min köcheln.' },
    { name: 'Rührei mit Gemüse', kcal: 460, prot: 38, ing: ['4 Eier', '100g Champignons', '50g Spinat', '30g Käse'], prep: 'Gemüse anbraten, Eier dazugeben, cremig stocken lassen.' },
  ],
  eveningProtein: [
    { name: 'Casein-Quark-Mix', kcal: 300, prot: 52, ing: ['300g Magerquark', '30g Proteinpulver', 'Zimt'], prep: 'Alles glattrühren, kalt genießen.' },
    { name: 'Hüttenkäse pur', kcal: 260, prot: 44, ing: ['350g Hüttenkäse', 'Prise Salz', 'Pfeffer'], prep: 'Direkt servieren — langsam verdauliches Protein für die Nacht.' },
    { name: 'Skyr-Nacht-Bowl', kcal: 280, prot: 46, ing: ['350g Skyr', '10g Kakao', 'Süßstoff'], prep: 'Kakao & Süßstoff unterrühren.' },
    { name: 'Protein-Pudding', kcal: 290, prot: 48, ing: ['1.5 Scoop Casein', '200ml Mandelmilch', 'Chiasamen'], prep: 'Verrühren, 20 Min quellen lassen.' },
  ],
};

export const MEAL_SLOTS = [
  { key: 'breakfast', time: '07:00', label: 'Frühstück' },
  { key: 'lunch', time: '12:30', label: 'Mittagessen' },
  { key: 'preworkout', time: '15:30', label: 'Pre-Workout' },
  { key: 'dinner', time: '19:00', label: 'Abendessen' },
  { key: 'eveningProtein', time: '21:30', label: 'Abend-Protein' },
];

export const FOOD_SECTIONS = [
  { icon: '🐔', name: 'Hühnerbrust & Pute', items: [{ n: '200g Hühnerbrust', i: '46g P · 220 kcal' }, { n: '200g Putenbrust', i: '48g P · 200 kcal' }] },
  { icon: '🥚', name: 'Eier & Milch', items: [{ n: '300g Magerquark', i: '30g P · 150 kcal' }, { n: '5 Eier', i: '31g P · 350 kcal' }] },
  { icon: '🐟', name: 'Fisch', items: [{ n: '200g Lachs', i: '40g P · 420 kcal' }, { n: '200g Thunfisch', i: '46g P · 200 kcal' }] },
  { icon: '🥤', name: 'Supplements', items: [{ n: '1 Scoop Whey', i: '25g P · 120 kcal' }, { n: '100g Hüttenkäse', i: '12g P · 90 kcal' }] },
];

export const QUOTES = [
  { text: 'Der Körper erreicht, was der Geist glaubt.', author: '— Unbekannt' },
  { text: 'Stärke entsteht nicht aus körperlichen Kapazitäten. Sie kommt aus einem unbezwingbaren Willen.', author: '— Mahatma Gandhi' },
  { text: 'Es gibt keine Abkürzungen zu einem Ort, den es wert ist zu gehen.', author: '— Beverly Sills' },
  { text: 'Der einzige Weg, etwas Großartiges zu tun, ist zu lieben, was man tut.', author: '— Steve Jobs' },
  { text: 'Disziplin ist die Brücke zwischen Zielen und Ergebnissen.', author: '— Jim Rohn' },
];

export const SCIENCE_VOLUMES = [
  { name: 'Latissimus', weekly: 21, min: 12, max: 20, color: 'var(--blue)' },
  { name: 'Bizeps', weekly: 18, min: 10, max: 16, color: 'var(--blue)' },
  { name: 'Rhomboideus', weekly: 12, min: 10, max: 16, color: 'var(--blue)' },
  { name: 'Brust', weekly: 13, min: 10, max: 18, color: 'var(--pink)' },
  { name: 'Trizeps', weekly: 18, min: 12, max: 18, color: 'var(--pink)' },
  { name: 'Schulter (mittel)', weekly: 12, min: 12, max: 20, color: 'var(--purple)' },
];

export const SCIENCE_RULES = [
  ['Progressive Overload ist König', 'Jede Woche mehr Gewicht, mehr Reps oder mehr Sätze. Ohne Progressive Overload kein Wachstum.'],
  ['Slow Eccentric = mehr Wachstum', 'Die negative Phase (3–4 Sek) erzeugt bis zu 40% mehr Muskelreiz als die konzentrische Phase.'],
  ['Body Recomp braucht Geduld', '−300 kcal/Tag + hohe Proteinzufuhr + Krafttraining = Fettverlust bei Muskelerhalt.'],
  ['Frequenz über Volumen', '2× pro Muskelgruppe/Woche schlägt 1× mit doppeltem Volumen. Push-Pull ist hier optimal.'],
  ['NEAT ist unterschätzt', '8.000 Schritte täglich = ~400 kcal extra. Über Wochen dein stärkster Fettverbrennungs-Hebel.'],
];
