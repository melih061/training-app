// Seed plans extracted from the original HTML prototypes.
// Day objects keep the v18 shape (id, name, abbr, focus, color, colorBg, grad, sets, mins, exercises)
// so the client can render them without translation.

export const PLAN_A_DAYS = [
  {
    id: 'pullA', name: 'PULL A', abbr: 'PA', focus: 'Rücken Breite & V-Taper',
    color: '#3B9EFF', colorBg: 'rgba(59,158,255,0.12)',
    grad: 'linear-gradient(135deg,#0a2a4a 0%,#0A52A0 100%)',
    sets: 22, mins: 55,
    exercises: [
      { id: 'pa1', name: 'Klimmzüge / Latzug', sets: '4', reps: '6–10', tip: 'Schulterbreiter Griff. Schulterblätter ZUERST zusammen+runter, DANN hochziehen. "Ellenbogen zum Boden" — diese Übung formt deinen V-Taper mehr als alles andere. Slow Eccentric 3 Sek.' },
      { id: 'pa2', name: 'Lat Pulldown', sets: '3', reps: '10–12', tip: 'Lehne 10–15° zurück. Ziehe zum oberen Brustbein — niemals zum Hals. Kurz halten, Lats squeezen. Volle Dehnung auf dem Weg hoch ist die wichtigste Phase.' },
      { id: 'pa3', name: 'Straight Arm Kabelzug', sets: '3', reps: '12–15', tip: 'Arme fast gestreckt. Drücke mit dem Latissimus runter — nicht mit den Armen. Spüre den langen Lat-Kopf. Isoliert den Lats ohne Bizeps-Hilfe.' },
      { id: 'pa4', name: 'Sitzende Rudermaschine', sets: '3', reps: '10–12', tip: 'Aufrecht sitzen — kein Schwingen. Ziehe zum unteren Bauch. Schulterblätter zusammen + 1 Sek halten. 2–3 Sek zurück. Qualität schlägt Gewicht.' },
      { id: 'pa5', name: 'Langhantel Curl', sets: '3', reps: '8–12', tip: 'Ellenbogen FEST an den Seiten. Kein Schwung. Slow Eccentric 3 Sek — die negative Phase baut mehr Muskeln als das Hochziehen.' },
      { id: 'pa6', name: 'Hammer Curl', sets: '3', reps: '10–12', tip: 'Neutraler Griff. Trifft Brachialis maximal — gibt Armvolumen von der Seite. Wechselweise für bessere Konzentration.' },
      { id: 'pa7', name: 'Reverse Curl', sets: '3', reps: '12–15', tip: 'Obergriff, Handgelenke gerade. Trifft Brachialis + Brachioradialis — gibt Armdicke, die normaler Curl nie erreicht.' },
    ],
  },
  {
    id: 'pushA', name: 'PUSH A', abbr: 'PsA', focus: 'Brust & Trizeps Volumen',
    color: '#FF9F0A', colorBg: 'rgba(255,159,10,0.12)',
    grad: 'linear-gradient(135deg,#3a2000 0%,#8A4800 100%)',
    sets: 22, mins: 55,
    exercises: [
      { id: 'psa1', name: 'Schrägbank KH Drücken', sets: '4', reps: '8–12', tip: '30–45° Neigung. Schulterblätter ZUSAMMEN+RUNTER bevor du drückst. Ellenbogen 70–75°, nicht ausflaren. Volle Dehnung unten.' },
      { id: 'psa2', name: 'Butterfly / Pec Deck', sets: '3', reps: '12–15', tip: 'VOLLE DEHNUNG ist der Schlüssel. Schulterblätter zusammen. Langsam zurück 3 Sek. Perfekte Isolation.' },
      { id: 'psa3', name: 'Flachbank KH Drücken', sets: '3', reps: '10–12', tip: 'Breiter Griff. Ellenbogen 75°. Oben Hände zur Mitte drehen für maximale Kontraktion.' },
      { id: 'psa4', name: 'Kabelzug Crossover', sets: '3', reps: '12–15', tip: 'Hoher Abzug für untere Brust. Arme leicht gebeugt. Hände kreuzen für maximale Kontraktion.' },
      { id: 'psa5', name: 'Trizeps Seilzug Pushdown', sets: '3', reps: '12–15', tip: 'Rope-Aufsatz. Ellenbogen FIX. Am Ende Rope auseinander ziehen — maximale Kontraktion des langen Kopfs.' },
      { id: 'psa6', name: 'Trizeps Dips (Bank)', sets: '3', reps: '10–15', tip: 'Aufrecht für Trizepsfokus. Ellenbogen eng. Nicht unter 90°. Über 15 Reps = Gewichtsscheibe auf Schoß.' },
      { id: 'psa7', name: 'Skull Crushers EZ', sets: '3', reps: '10–12', tip: 'EZ-Stange zur Stirn. Ellenbogen fix und schmal. Langsam und kontrolliert.' },
    ],
  },
  {
    id: 'pullB', name: 'PULL B', abbr: 'PB', focus: 'Rücken Dichte & Stärke',
    color: '#39D353', colorBg: 'rgba(57,211,83,0.12)',
    grad: 'linear-gradient(135deg,#0a2a10 0%,#1a5a25 100%)',
    sets: 22, mins: 60,
    exercises: [
      { id: 'pb1', name: 'T-Bar Rudern', sets: '4', reps: '6–10', tip: 'Hüftbreit, 30–45° geneigt, Rücken gerade. Ellenbogen ENG am Körper. Ziehe zur Bauchwand. Rhomboideen am Ende squeezen.' },
      { id: 'pb2', name: 'Einarmiges KH Rudern', sets: '3', reps: '10–12', tip: 'Ellenbogen HOCH und ZURÜCK — nicht zur Seite. Leicht eindrehen für vollen Lat-Kontakt.' },
      { id: 'pb3', name: 'Kabelrudern V-Griff', sets: '3', reps: '10–12', tip: 'Kein Schwingen. Zum Nabel ziehen. Schulterblätter zusammen + 1 Sek halten.' },
      { id: 'pb4', name: 'Klimmzüge Untergriff', sets: '3', reps: '6–10', tip: 'Untergriff = mehr Bizepsanteil, anderer Rückenwinkel für Dicke. Ellenbogen eng.' },
      { id: 'pb5', name: 'Maschinen Rudern', sets: '3', reps: '12–15', tip: 'Brust ans Pad. Langsam und kontrolliert. Squeeze halten.' },
      { id: 'pb6', name: 'Face Pulls', sets: '3', reps: '15–20', tip: 'Seil auf Augenhöhe. Extern rotieren — Hände neben Ohren führen. Zwingend für Schultergesundheit.' },
      { id: 'pb7', name: 'Preacher Curl EZ', sets: '3', reps: '10–12', tip: 'Volle Streckung unten nutzen — das ist der Geldbereich. Langsam runter.' },
    ],
  },
  {
    id: 'pushB', name: 'PUSH B', abbr: 'PsB', focus: 'Schulter & Trizeps Masse',
    color: '#BF5AF2', colorBg: 'rgba(191,90,242,0.12)',
    grad: 'linear-gradient(135deg,#1a0a2e 0%,#5a1a8a 100%)',
    sets: 22, mins: 55,
    exercises: [
      { id: 'psb1', name: 'Schulterdrücken KH', sets: '4', reps: '8–12', tip: 'Neutral oder leicht vorn. Oben NICHT zusammenbringen. Rumpf angespannt.' },
      { id: 'psb2', name: 'Seitheben Maschine', sets: '3', reps: '12–15', tip: 'Bis Schulterniveau — NICHT höher. SLOW ECCENTRIC 3–4 Sek ist der absolute Schlüssel.' },
      { id: 'psb3', name: 'Seitheben KH', sets: '3', reps: '12–15', tip: '10° Vorneige. Daumen leicht UNTEN für mehr mittleren Deltoid. Langsam senken.' },
      { id: 'psb4', name: 'Arnold Press', sets: '3', reps: '10–12', tip: 'Rotation während des Drückens aktiviert alle 3 Deltaköpfe.' },
      { id: 'psb5', name: 'Trizeps Überzüge KH', sets: '3', reps: '10–12', tip: 'Flach auf Bank. Ellenbogen FIXIERT und schmal. Volle Dehnung nutzen.' },
      { id: 'psb6', name: 'Close Grip Bench Press', sets: '3', reps: '8–12', tip: 'Schulterbreiter Griff. Ellenbogen eng. Primär Trizeps, sekundär Brust.' },
      { id: 'psb7', name: 'Trizeps Finisher (Kabel)', sets: '3', reps: '15–20', tip: 'Hohe Reps, moderates Gewicht. Maximaler Pump am Ende.' },
    ],
  },
];

export const PLAN_A_WEEK = [
  { dow: 1, id: 'pullA' }, { dow: 2, id: 'pushA' }, { dow: 3, id: 'cardio' },
  { dow: 4, id: 'pullB' }, { dow: 5, id: 'pushB' }, { dow: 6, id: 'cardio' }, { dow: 0, id: 'rest' },
];

export const PLAN_B_DAYS = [
  {
    id: 'poA', name: 'PO POWER', abbr: 'Po A', focus: 'Glutes Dominant + Core',
    color: '#FF2D87', colorBg: 'rgba(255,45,135,0.12)',
    grad: 'linear-gradient(135deg,#3a0a1e 0%,#8a1048 100%)',
    sets: 23, mins: 55,
    exercises: [
      { id: 'poa1', name: 'Hip Thrust (Barbell)', sets: '4', reps: '10–12', tip: 'Schultern auf Bank, Hüfte nach oben drücken. Oben kurz halten und Gesäß fest anspannen!' },
      { id: 'poa2', name: 'Glute Bridge (Boden)', sets: '3', reps: '15–20', tip: 'Füße hüftbreit, Fersen eingraben. Langsam runter für maximale Dehnung.' },
      { id: 'poa3', name: 'Donkey Kicks (Kabelzug)', sets: '3', reps: '12 je Seite', tip: 'Rücken gerade halten, Bein nur so weit heben wie du die Spannung hältst.' },
      { id: 'poa4', name: 'Cable Kickback', sets: '3', reps: '12 je Seite', tip: 'Langsame, kontrollierte Bewegung. Oben 1 Sek. halten.' },
      { id: 'poa5', name: 'Romanian Deadlift', sets: '4', reps: '10–12', tip: 'Rücken gerade, Stange körpernah. Dehnung im hinteren Oberschenkel spüren.' },
      { id: 'poa6', name: 'Abduktor Maschine', sets: '3', reps: '15–20', tip: 'Langsam zurück für maximale Spannung. Kein Schwung!' },
      { id: 'poa7', name: 'Lat Pulldown (Nebenbei)', sets: '3', reps: '12', tip: 'Schulterblätter zuerst runterziehen, dann Ellbogen zum Boden.' },
    ],
  },
  {
    id: 'coreA', name: 'CORE & BAUCH', abbr: 'Core A', focus: 'Sixpack & Core Intensiv',
    color: '#BF5AF2', colorBg: 'rgba(191,90,242,0.12)',
    grad: 'linear-gradient(135deg,#1a0a2e 0%,#5a1a8a 100%)',
    sets: 21, mins: 45,
    exercises: [
      { id: 'coa1', name: 'Crunches (kontrolliert)', sets: '4', reps: '20–25', tip: 'Nur die Schultern heben, nicht den Nacken. Bauch die ganze Zeit angespannt.' },
      { id: 'coa2', name: 'Beinheberungen (hängend)', sets: '3', reps: '12–15', tip: 'Beine zusammen, langsam hoch und langsam runter. Kein Schwung!' },
      { id: 'coa3', name: 'Plank', sets: '3', reps: '45–60 Sek.', tip: 'Körper gerade wie ein Brett. Gesäß nicht zu hoch, Bauch aktiv anspannen.' },
      { id: 'coa4', name: 'Russian Twist', sets: '3', reps: '20 je Seite', tip: 'Füße leicht heben für mehr Intensität. Rotation kommt aus der Taille.' },
      { id: 'coa5', name: 'Bicycle Crunches', sets: '3', reps: '20 je Seite', tip: 'Langsam und kontrolliert — Qualität vor Geschwindigkeit!' },
      { id: 'coa6', name: 'Ab Wheel Rollout', sets: '3', reps: '10–12', tip: 'Aus dem Kniestand. Langsam rollen, Bauch fest. Rücken NICHT durchbiegen.' },
      { id: 'coa7', name: 'Schulterdrücken (Nebenbei)', sets: '3', reps: '12', tip: 'Kurzhanteln, Ellbogen 90°. Kontrollierte Bewegung, Kern aktiv.' },
    ],
  },
  {
    id: 'poB', name: 'PO & BEINE', abbr: 'Po B', focus: 'Glutes + Beine Komplett',
    color: '#FF9F0A', colorBg: 'rgba(255,159,10,0.12)',
    grad: 'linear-gradient(135deg,#3a2000 0%,#8A4800 100%)',
    sets: 21, mins: 60,
    exercises: [
      { id: 'pob1', name: 'Sumo Kniebeugen', sets: '4', reps: '10–12', tip: 'Breiter Stand, Zehen leicht nach außen. Knie über den Zehen — Gesäß geht zurück und runter.' },
      { id: 'pob2', name: 'Ausfallschritte', sets: '3', reps: '12 je Seite', tip: 'Großer Schritt nach vorne, Knie fast auf dem Boden. Absatz des vorderen Fußes drücken.' },
      { id: 'pob3', name: 'Bulgarian Split Squat', sets: '3', reps: '10 je Seite', tip: 'Hinterer Fuß auf der Bank. Hüfte gerade nach unten — stärkt den Po enorm!' },
      { id: 'pob4', name: 'Beinpresse', sets: '4', reps: '12–15', tip: 'Füße hoch und breit für mehr Po-Aktivierung. Knie nicht ganz durchstrecken.' },
      { id: 'pob5', name: 'Hip Abduction (Maschine)', sets: '3', reps: '15–20', tip: 'Langsam zusammen für maximale Spannung außen. Aufrecht sitzen!' },
      { id: 'pob6', name: 'Dumbbell Row (Nebenbei)', sets: '3', reps: '12', tip: 'Schulterblatt am Ende zusammenziehen, Ellbogen nah am Körper führen.' },
    ],
  },
  {
    id: 'coreB', name: 'CORE & PO MIX', abbr: 'Core B', focus: 'Mix + Oberkörper Leicht',
    color: '#32ADE6', colorBg: 'rgba(50,173,230,0.12)',
    grad: 'linear-gradient(135deg,#0a1e2e 0%,#0a3a5a 100%)',
    sets: 22, mins: 50,
    exercises: [
      { id: 'cob1', name: 'Side Plank', sets: '3', reps: '30 Sek. je Seite', tip: 'Körper gerade, Hüfte nicht absacken. Spannung seitlich durch den ganzen Rumpf.' },
      { id: 'cob2', name: 'Mountain Climbers', sets: '3', reps: '30 Sek.', tip: 'Schnelles Tempo, Hüfte unten. Bauch die ganze Zeit fest!' },
      { id: 'cob3', name: 'Glute Kickback (Maschine)', sets: '4', reps: '12 je Seite', tip: 'Kleiner kontrollierter Bewegungsraum — volle Anspannung oben halten.' },
      { id: 'cob4', name: 'Step-Ups', sets: '3', reps: '12 je Seite', tip: 'Kompletter Fuß auf die Stufe, mit dem Absatz drücken. Langsam runter.' },
      { id: 'cob5', name: 'Crunch mit Rotation', sets: '3', reps: '15 je Seite', tip: 'Schulter zum gegenüberliegenden Knie. Schräge Bauchmuskeln arbeiten lassen!' },
      { id: 'cob6', name: 'Butterfly (Brust, Nebenbei)', sets: '3', reps: '12', tip: 'Langsam öffnen für volle Brustdehnung, kontrolliert zusammen.' },
      { id: 'cob7', name: 'Trizeps Pushdown (Nebenbei)', sets: '3', reps: '12', tip: 'Ellbogen fest am Körper. Nur der Unterarm bewegt sich.' },
    ],
  },
];

export const PLAN_B_WEEK = [
  { dow: 1, id: 'poA' }, { dow: 2, id: 'coreA' }, { dow: 3, id: 'rest' },
  { dow: 4, id: 'poB' }, { dow: 5, id: 'coreB' }, { dow: 6, id: 'cardio' }, { dow: 0, id: 'rest' },
];

/* Starting profiles. Deliberately impersonal: this file is public, so it holds
   no real names, body weights or calorie targets. Rename the profile and set
   your own values in the app under Profil bearbeiten — those live only in your
   own browser (static build) or database (server build), never in the repo. */
export const SEED_USERS = [
  {
    name: 'Profil 1', color: '#C8FF00',
    startWeight: null, goalWeight: null,
    macros: { kcal: 2200, prot: 170, carb: 230, fat: 65 },
    subtitle: '4er Split · Push/Pull',
    days: PLAN_A_DAYS, week: PLAN_A_WEEK,
  },
  {
    name: 'Profil 2', color: '#FF2D87',
    startWeight: null, goalWeight: null,
    macros: { kcal: 1900, prot: 130, carb: 190, fat: 60 },
    subtitle: 'Glutes · Core · Toning',
    days: PLAN_B_DAYS, week: PLAN_B_WEEK,
  },
];
