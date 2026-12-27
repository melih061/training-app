/* Evidence-based, balanced, gender-neutral training templates.
 *
 * Compounds come before isolations; cues are biomechanically safe (e.g., scapular-
 * plane lateral raises, overhead triceps extensions instead of bench dips); every
 * template trains both upper and lower body with realistic working set volumes.
 */

export const UPPER_LOWER_DAYS = [
  {
    id: 'okA',
    name: 'Oberkörper A',
    abbr: 'OK A',
    focus: 'Druck & Zug · Kraft-Fokus',
    color: '#34D399',
    colorBg: 'rgba(52,211,153,0.12)',
    grad: 'linear-gradient(145deg,#13261F 0%,#13161D 100%)',
    sets: 16,
    mins: 54,
    exercises: [
      { id: 'oka1', name: 'Schrägbankdrücken KH', sets: '3', reps: '8–10', muscle: 'Brust', restSec: 150, stepKg: 2, tip: 'Bank 30° Neigung, Schulterblätter zusammen. Kontrolliert 2 Sek. absenken bis zur vollen Dehnung, kraftvoll drücken.' },
      { id: 'oka2', name: 'Klimmzüge / Latzug', sets: '3', reps: '6–10', muscle: 'Rücken', mode: 'bodyweight_plus', restSec: 150, stepKg: 2.5, tip: 'Schulterbreit greifen, Brust leicht zur Stange führen. Ellbogen Richtung Hüfte ziehen und oben kurz spüren.' },
      { id: 'oka3', name: 'Kabelrudern V-Griff', sets: '3', reps: '8–12', muscle: 'Rücken', restSec: 120, stepKg: 2.5, tip: 'Aufrecht bleiben, zum unteren Brustbein/Bauchnabel ziehen, Schulterblätter bewusst zusammenführen.' },
      { id: 'oka4', name: 'Seitheben KH', sets: '3', reps: '12–15', muscle: 'Schultern', restSec: 75, stepKg: 1, tip: 'In der Skapula-Ebene (~30° vor dem Körper) mit neutralen Daumen bis Schulterhöhe anheben. Kein Schwung aus dem Rücken.' },
      { id: 'oka5', name: 'Trizepsstrecken über Kopf (Kabel)', sets: '2', reps: '10–14', muscle: 'Trizeps', restSec: 75, stepKg: 1.25, tip: 'Arm über Kopf stabil halten für maximale Dehnung des langen Trizepskopfs. Kontrolliert strecken.' },
      { id: 'oka6', name: 'Hammer Curls KH', sets: '2', reps: '10–12', muscle: 'Bizeps', restSec: 75, stepKg: 1, tip: 'Neutraler Griff (Daumen oben), Ellbogen ruhig am Körper halten. Trainiert Bizeps und Brachialis gleichmäßig.' },
    ],
  },
  {
    id: 'ukA',
    name: 'Unterkörper A',
    abbr: 'UK A',
    focus: 'Kniebeuge, Hüftstreckung & Core',
    color: '#60A5FA',
    colorBg: 'rgba(96,165,250,0.12)',
    grad: 'linear-gradient(145deg,#131E2E 0%,#13161D 100%)',
    sets: 16,
    mins: 54,
    exercises: [
      { id: 'uka1', name: 'Beinpresse / Kniebeugen', sets: '3', reps: '6–10', muscle: 'Quadrizeps', restSec: 180, stepKg: 5, tip: 'Voller, schmerzfreier Bewegungsumfang mit stabilem Rumpf. Knie folgen sauber der Fußspitzen-Richtung.' },
      { id: 'uka2', name: 'Romanian Deadlift (RDL)', sets: '3', reps: '8–10', muscle: 'Beinbeuger', restSec: 150, stepKg: 2.5, tip: 'Hüfte nach hinten schieben, Knie leicht gebeugt, neutraler Rücken. Bis zur deutlichen Dehnung im Beinbeuger.' },
      { id: 'uka3', name: 'Beinbeuger Maschine (Leg Curl)', sets: '3', reps: '10–12', muscle: 'Beinbeuger', restSec: 90, stepKg: 2.5, tip: 'Becken fest auf dem Polster halten, sauber bis zur vollen Beugung ziehen und 2 Sek. kontrolliert lösen.' },
      { id: 'uka4', name: 'Bulgarian Split Squat', sets: '2', reps: '8–10 je Seite', muscle: 'Quadrizeps', mode: 'unilateral', restSec: 90, stepKg: 2, tip: 'Gewicht auf dem ganzen vorderen Fuß (Ferse am Boden), Oberkörper leicht vorgebeugt für Quadrizeps & Gesäß.' },
      { id: 'uka5', name: 'Wadenheben stehend', sets: '3', reps: '10–15', muscle: 'Waden', restSec: 60, stepKg: 2.5, tip: 'Unten 1–2 Sek. in der vollen Dehnung pausieren (kein Federn), oben kraftvoll auf die Zehenballen drücken.' },
      { id: 'uka6', name: 'Kabel-Crunches / Beinheben hängend', sets: '2', reps: '10–15', muscle: 'Bauch', restSec: 60, stepKg: 2.5, tip: 'Wirbelsäule bewusst einrollen (Rippen Richtung Becken), nicht nur aus der Hüfte schwingen.' },
    ],
  },
  {
    id: 'okB',
    name: 'Oberkörper B',
    abbr: 'OK B',
    focus: 'Schulter, Brust & oberer Rücken',
    color: '#A78BFA',
    colorBg: 'rgba(167,139,250,0.12)',
    grad: 'linear-gradient(145deg,#1D182E 0%,#13161D 100%)',
    sets: 16,
    mins: 54,
    exercises: [
      { id: 'okb1', name: 'Flachbankdrücken LH / KH', sets: '3', reps: '6–8', muscle: 'Brust', restSec: 180, stepKg: 2.5, tip: 'Füße fest am Boden, Schulterblätter stabil, Ellbogen ca. 45° zum Körper. Saubere Kontrolle bis zur Brust.' },
      { id: 'okb2', name: 'Brustgestütztes Rudern', sets: '3', reps: '8–10', muscle: 'Rücken', restSec: 150, stepKg: 2.5, tip: 'Brust bleibt am Polster, oberer Rücken arbeitet ohne Schwung. 1 Sek. am Umkehrpunkt halten.' },
      { id: 'okb3', name: 'Schulterdrücken KH', sets: '3', reps: '8–10', muscle: 'Schultern', restSec: 150, stepKg: 2, tip: 'Bank leicht unter 90° (ca. 75–80°), Ellbogen leicht vor dem Körper. Rumpf stabil halten, kein Hohlkreuz.' },
      { id: 'okb4', name: 'Latzug eng / neutral', sets: '3', reps: '8–12', muscle: 'Rücken', restSec: 120, stepKg: 2.5, tip: 'Enger Parallelgriff entlastet die Schulter und betont den unteren Latissimus. Volle Streckung oben zulassen.' },
      { id: 'okb5', name: 'Face Pulls (Seilzug)', sets: '2', reps: '12–15', muscle: 'Schultern', restSec: 60, stepKg: 1.25, tip: 'Auf Stirnhöhe ziehen, Hände am Ende nach außen drehen (Außenrotation). Schützt die Schultergesundheit.' },
      { id: 'okb6', name: 'Trizeps Seilzug Pushdown', sets: '2', reps: '10–12', muscle: 'Trizeps', restSec: 75, stepKg: 1.25, tip: 'Ellbogen fix am Körper, Seil unten kontrolliert nach außen öffnen.' },
    ],
  },
  {
    id: 'ukB',
    name: 'Unterkörper B',
    abbr: 'UK B',
    focus: 'Gesäß, Beine & Rumpfstabilität',
    color: '#FB7185',
    colorBg: 'rgba(251,113,133,0.12)',
    grad: 'linear-gradient(145deg,#2B161E 0%,#13161D 100%)',
    sets: 15,
    mins: 51,
    exercises: [
      { id: 'ukb1', name: 'Hip Thrust (Langhantel)', sets: '3', reps: '8–10', muscle: 'Gesäß', restSec: 150, stepKg: 5, tip: 'Schulterblätter auf der Bank, Schienbeine oben senkrecht. Becken aktiv aufrichten, oben 1 Sek. halten.' },
      { id: 'ukb2', name: 'Beinstrecker / Hack Squat', sets: '3', reps: '10–12', muscle: 'Quadrizeps', restSec: 120, stepKg: 2.5, tip: 'Kontrollierte Kniestreckung ohne Schwung, 2 Sek. kontrolliert zurückführen.' },
      { id: 'ukb3', name: 'Beinbeuger liegend / sitzend', sets: '3', reps: '10–12', muscle: 'Beinbeuger', restSec: 90, stepKg: 2.5, tip: 'Konstante Spannung halten, besonders in der gestreckten Position kontrolliert bleiben.' },
      { id: 'ukb4', name: 'Ausfallschritte / Step-Ups', sets: '2', reps: '10–12 je Seite', muscle: 'Gesäß', mode: 'unilateral', restSec: 90, stepKg: 2, tip: 'Über die Ferse des vorderen Fußes drücken, Knie stabil in Spur halten.' },
      { id: 'ukb5', name: 'Wadenheben sitzend', sets: '2', reps: '12–15', muscle: 'Waden', restSec: 60, stepKg: 2.5, tip: 'Trainiert gezielt den Soleus. Volle Dehnung unten, kurze Pause oben.' },
      { id: 'ukb6', name: 'Plank', sets: '2', reps: '45–60 Sek.', muscle: 'Bauch', mode: 'time_sec', restSec: 60, tip: 'Gesäß und Bauch aktiv anspannen, neutrale Linie von Kopf bis Ferse, ruhig weiteratmen.' },
    ],
  },
];

export const UPPER_LOWER_WEEK = [
  { dow: 1, id: 'okA' },
  { dow: 2, id: 'ukA' },
  { dow: 3, id: 'rest' },
  { dow: 4, id: 'okB' },
  { dow: 5, id: 'ukB' },
  { dow: 6, id: 'cardio' },
  { dow: 0, id: 'rest' },
];

export const FULL_BODY_DAYS = [
  {
    id: 'gkA',
    name: 'Ganzkörper A',
    abbr: 'GK A',
    focus: 'Grundübungen ausgewogen',
    color: '#34D399',
    colorBg: 'rgba(52,211,153,0.12)',
    grad: 'linear-gradient(145deg,#13261F 0%,#13161D 100%)',
    sets: 13,
    mins: 45,
    exercises: [
      { id: 'gka1', name: 'Beinpresse / Kniebeugen', sets: '3', reps: '8–10', muscle: 'Quadrizeps', restSec: 150, stepKg: 5, tip: 'Kontrollierte Tiefe, stabiler Rumpf.' },
      { id: 'gka2', name: 'Bankdrücken KH / LH', sets: '3', reps: '8–10', muscle: 'Brust', restSec: 150, stepKg: 2.5, tip: 'Schulterblätter stabil, volle Kontrolle.' },
      { id: 'gka3', name: 'Kabelrudern V-Griff', sets: '3', reps: '8–12', muscle: 'Rücken', restSec: 120, stepKg: 2.5, tip: 'Aufrecht ziehen, Schulterblätter zusammen.' },
      { id: 'gka4', name: 'Seitheben KH', sets: '2', reps: '12–15', muscle: 'Schultern', restSec: 75, stepKg: 1, tip: 'Skapula-Ebene, neutraler Daumen.' },
      { id: 'gka5', name: 'Plank', sets: '2', reps: '45–60 Sek.', muscle: 'Bauch', mode: 'time_sec', restSec: 60, tip: 'Rumpf stabil, gleichmäßig atmen.' },
    ],
  },
  {
    id: 'gkB',
    name: 'Ganzkörper B',
    abbr: 'GK B',
    focus: 'Hüfte, Zug & Schulter',
    color: '#60A5FA',
    colorBg: 'rgba(96,165,250,0.12)',
    grad: 'linear-gradient(145deg,#131E2E 0%,#13161D 100%)',
    sets: 13,
    mins: 45,
    exercises: [
      { id: 'gkb1', name: 'Romanian Deadlift (RDL)', sets: '3', reps: '8–10', muscle: 'Beinbeuger', restSec: 150, stepKg: 2.5, tip: 'Hüfte zurückschieben, neutraler Rücken.' },
      { id: 'gkb2', name: 'Klimmzüge / Latzug', sets: '3', reps: '8–12', muscle: 'Rücken', mode: 'bodyweight_plus', restSec: 120, stepKg: 2.5, tip: 'Brust zur Stange, volle Dehnung oben.' },
      { id: 'gkb3', name: 'Schulterdrücken KH', sets: '3', reps: '8–10', muscle: 'Schultern', restSec: 120, stepKg: 2, tip: 'Kontrolliert über Kopf drücken.' },
      { id: 'gkb4', name: 'Wadenheben stehend', sets: '2', reps: '12–15', muscle: 'Waden', restSec: 60, stepKg: 2.5, tip: 'Unten kurz pausieren.' },
      { id: 'gkb5', name: 'Face Pulls', sets: '2', reps: '12–15', muscle: 'Schultern', restSec: 60, stepKg: 1.25, tip: 'Saubere Außenrotation.' },
    ],
  },
  {
    id: 'gkC',
    name: 'Ganzkörper C',
    abbr: 'GK C',
    focus: 'Gesäß, Schrägbank & Arme',
    color: '#A78BFA',
    colorBg: 'rgba(167,139,250,0.12)',
    grad: 'linear-gradient(145deg,#1D182E 0%,#13161D 100%)',
    sets: 14,
    mins: 48,
    exercises: [
      { id: 'gkc1', name: 'Hip Thrust (Langhantel)', sets: '3', reps: '8–12', muscle: 'Gesäß', restSec: 150, stepKg: 5, tip: 'Oben 1 Sek. halten.' },
      { id: 'gkc2', name: 'Schrägbankdrücken KH', sets: '3', reps: '8–12', muscle: 'Brust', restSec: 120, stepKg: 2, tip: '30° Bank, volle Dehnung.' },
      { id: 'gkc3', name: 'Brustgestütztes Rudern', sets: '3', reps: '10–12', muscle: 'Rücken', restSec: 120, stepKg: 2.5, tip: 'Kein Schwung aus dem unteren Rücken.' },
      { id: 'gkc4', name: 'Beinbeuger Maschine', sets: '3', reps: '10–12', muscle: 'Beinbeuger', restSec: 90, stepKg: 2.5, tip: 'Kontrolliert absenken.' },
      { id: 'gkc5', name: 'Bizeps Curl KH', sets: '2', reps: '10–12', muscle: 'Bizeps', restSec: 60, stepKg: 1, tip: 'Ellbogen ruhig halten.' },
    ],
  },
];

export const FULL_BODY_WEEK = [
  { dow: 1, id: 'gkA' },
  { dow: 2, id: 'rest' },
  { dow: 3, id: 'gkB' },
  { dow: 4, id: 'rest' },
  { dow: 5, id: 'gkC' },
  { dow: 6, id: 'cardio' },
  { dow: 0, id: 'rest' },
];

export const HOME_BODYWEIGHT_DAYS = [
  {
    id: 'homeA',
    name: 'Home A · Druck & Beine',
    abbr: 'HM A',
    focus: 'Ohne Geräte · Kurzhantel optional',
    color: '#34D399',
    colorBg: 'rgba(52,211,153,0.12)',
    grad: 'linear-gradient(145deg,#13261F 0%,#13161D 100%)',
    sets: 13,
    mins: 40,
    exercises: [
      { id: 'hma1', name: 'Bulgarian Split Squat', sets: '3', reps: '8–12 je Seite', muscle: 'Quadrizeps', mode: 'unilateral', restSec: 90, stepKg: 2, tip: 'Hinteres Bein auf Sofa/Stuhl, Ferse vorn bleibt am Boden.' },
      { id: 'hma2', name: 'Liegestütze', sets: '3', reps: '8–15', muscle: 'Brust', restSec: 90, tip: 'Hände leicht breiter als schulterbreit, Körper als stabile Linie (auch erhöht an Bank/Tisch möglich).' },
      { id: 'hma3', name: 'Glute Bridge (einbeinig / Boden)', sets: '3', reps: '10–15', muscle: 'Gesäß', restSec: 75, tip: 'Über die Ferse drücken, Becken oben 1 Sek. anspannen.' },
      { id: 'hma4', name: 'Pike Push-Ups / KH Schulterdrücken', sets: '2', reps: '8–12', muscle: 'Schultern', restSec: 90, stepKg: 1, tip: 'Kontrolliert absenken, Rumpf stabil.' },
      { id: 'hma5', name: 'Plank', sets: '2', reps: '45–60 Sek.', muscle: 'Bauch', mode: 'time_sec', restSec: 60, tip: 'Ruhige Atmung, Gesäß aktiv anspannen.' },
    ],
  },
  {
    id: 'homeB',
    name: 'Home B · Zug & Rückseite',
    abbr: 'HM B',
    focus: 'Rücken, Beinbeuger & Core',
    color: '#60A5FA',
    colorBg: 'rgba(96,165,250,0.12)',
    grad: 'linear-gradient(145deg,#131E2E 0%,#13161D 100%)',
    sets: 13,
    mins: 40,
    exercises: [
      { id: 'hmb1', name: 'Einarmiges KH Rudern / Rucksack-Rudern', sets: '3', reps: '10–12 je Seite', muscle: 'Rücken', mode: 'unilateral', restSec: 90, stepKg: 2, tip: 'Rücken gerade, Ellbogen eng Richtung Hüfte ziehen.' },
      { id: 'hmb2', name: 'Romanian Deadlift KH', sets: '3', reps: '10–12', muscle: 'Beinbeuger', restSec: 120, stepKg: 2, tip: 'Hüfte nach hinten schieben, Beinbeuger dehnen.' },
      { id: 'hmb3', name: 'Reverse Snow Angels / Band Pull-Aparts', sets: '3', reps: '12–15', muscle: 'Schultern', restSec: 60, tip: 'Schulterblätter bewusst zusammenziehen für hintere Schulter und Haltung.' },
      { id: 'hmb4', name: 'Wadenheben einbeinig (Treppenstufe)', sets: '2', reps: '12–15 je Seite', muscle: 'Waden', mode: 'unilateral', restSec: 60, tip: 'Volle Dehnung unten nutzen.' },
      { id: 'hmb5', name: 'Dead Bug / Beinheben Boden', sets: '2', reps: '10–14', muscle: 'Bauch', restSec: 60, tip: 'Unterer Rücken bleibt fest am Boden.' },
    ],
  },
];

export const HOME_BODYWEIGHT_WEEK = [
  { dow: 1, id: 'homeA' },
  { dow: 2, id: 'rest' },
  { dow: 3, id: 'homeB' },
  { dow: 4, id: 'rest' },
  { dow: 5, id: 'homeA' },
  { dow: 6, id: 'cardio' },
  { dow: 0, id: 'rest' },
];

export const LOWER_EMPHASIS_DAYS = [
  {
    id: 'ukF1',
    name: 'Unterkörper Fokus A',
    abbr: 'UK A',
    focus: 'Gesäß & Beinbeuger',
    color: '#FB7185',
    colorBg: 'rgba(251,113,133,0.12)',
    grad: 'linear-gradient(145deg,#2B161E 0%,#13161D 100%)',
    sets: 15,
    mins: 51,
    exercises: [
      { id: 'ukf1', name: 'Hip Thrust (Langhantel)', sets: '4', reps: '8–10', muscle: 'Gesäß', restSec: 150, stepKg: 5, tip: 'Schienbeine oben senkrecht, Becken aktiv aufrichten.' },
      { id: 'ukf2', name: 'Romanian Deadlift (RDL)', sets: '3', reps: '8–10', muscle: 'Beinbeuger', restSec: 150, stepKg: 2.5, tip: 'Hüfte nach hinten schieben, neutraler Rücken.' },
      { id: 'ukf3', name: 'Bulgarian Split Squat', sets: '3', reps: '8–10 je Seite', muscle: 'Quadrizeps', mode: 'unilateral', restSec: 90, stepKg: 2, tip: 'Vorderer Fuß fest, sauber über die Ferse drücken.' },
      { id: 'ukf4', name: 'Beinbeuger Maschine (Leg Curl)', sets: '3', reps: '10–12', muscle: 'Beinbeuger', restSec: 90, stepKg: 2.5, tip: 'Kontrollierte Exzentrik.' },
      { id: 'ukf5', name: 'Wadenheben stehend', sets: '2', reps: '12–15', muscle: 'Waden', restSec: 60, stepKg: 2.5, tip: 'Unten kurz dehnen.' },
    ],
  },
  {
    id: 'okF1',
    name: 'Oberkörper & Core A',
    abbr: 'OK A',
    focus: 'Rücken, Brust, Schultern & Rumpf',
    color: '#34D399',
    colorBg: 'rgba(52,211,153,0.12)',
    grad: 'linear-gradient(145deg,#13261F 0%,#13161D 100%)',
    sets: 15,
    mins: 51,
    exercises: [
      { id: 'okf1', name: 'Latzug / Klimmzüge', sets: '3', reps: '8–12', muscle: 'Rücken', mode: 'bodyweight_plus', restSec: 120, stepKg: 2.5, tip: 'Brust zur Stange, Schultern tief.' },
      { id: 'okf2', name: 'Schrägbankdrücken KH', sets: '3', reps: '8–12', muscle: 'Brust', restSec: 120, stepKg: 2, tip: '30° Bank, kontrollierte Dehnung.' },
      { id: 'okf3', name: 'Kabelrudern V-Griff', sets: '3', reps: '10–12', muscle: 'Rücken', restSec: 120, stepKg: 2.5, tip: 'Schulterblätter bewusst zusammenführen.' },
      { id: 'okf4', name: 'Seitheben KH', sets: '3', reps: '12–15', muscle: 'Schultern', restSec: 75, stepKg: 1, tip: 'Skapula-Ebene, neutraler Daumen.' },
      { id: 'okf5', name: 'Ab Wheel Rollout / Kabel-Crunch', sets: '3', reps: '10–14', muscle: 'Bauch', restSec: 75, tip: 'Rumpf stabil, Becken leicht einrollen.' },
    ],
  },
  {
    id: 'ukF2',
    name: 'Unterkörper Fokus B',
    abbr: 'UK B',
    focus: 'Quadrizeps & Gesäß',
    color: '#60A5FA',
    colorBg: 'rgba(96,165,250,0.12)',
    grad: 'linear-gradient(145deg,#131E2E 0%,#13161D 100%)',
    sets: 15,
    mins: 51,
    exercises: [
      { id: 'ukf21', name: 'Kniebeugen / Beinpresse', sets: '4', reps: '8–10', muscle: 'Quadrizeps', restSec: 150, stepKg: 5, tip: 'Stabile Tiefe, sauberer Druck über den ganzen Fuß.' },
      { id: 'ukf22', name: 'Step-Ups (KH)', sets: '3', reps: '10 je Seite', muscle: 'Gesäß', mode: 'unilateral', restSec: 90, stepKg: 2, tip: 'Aktiv über die Ferse des oberen Fußes hochdrücken.' },
      { id: 'ukf23', name: 'Abduktor Maschine', sets: '3', reps: '12–15', muscle: 'Gesäß', restSec: 75, stepKg: 2.5, tip: 'Kraftvoll nach außen drücken, langsam kontrolliert zurückführen.' },
      { id: 'ukf24', name: 'Beinbeuger sitzend', sets: '3', reps: '10–12', muscle: 'Beinbeuger', restSec: 90, stepKg: 2.5, tip: 'Volle Dehnung vorn, kontrolliert schließen.' },
      { id: 'ukf25', name: 'Plank', sets: '2', reps: '45–60 Sek.', muscle: 'Bauch', mode: 'time_sec', restSec: 60, tip: 'Neutrale Linie, ruhig atmen.' },
    ],
  },
  {
    id: 'okF2',
    name: 'Oberkörper & Core B',
    abbr: 'OK B',
    focus: 'Schulter, Rücken & Arme',
    color: '#A78BFA',
    colorBg: 'rgba(167,139,250,0.12)',
    grad: 'linear-gradient(145deg,#1D182E 0%,#13161D 100%)',
    sets: 14,
    mins: 48,
    exercises: [
      { id: 'okf21', name: 'Schulterdrücken KH', sets: '3', reps: '8–10', muscle: 'Schultern', restSec: 120, stepKg: 2, tip: 'Rumpf stabil, kein Hohlkreuz.' },
      { id: 'okf22', name: 'Brustgestütztes Rudern', sets: '3', reps: '10–12', muscle: 'Rücken', restSec: 120, stepKg: 2.5, tip: 'Saubere Kontrolle am Umkehrpunkt.' },
      { id: 'okf23', name: 'Face Pulls (Seilzug)', sets: '3', reps: '12–15', muscle: 'Schultern', restSec: 60, stepKg: 1.25, tip: 'Außenrotation für gesunde Schultern.' },
      { id: 'okf24', name: 'Trizepsstrecken über Kopf', sets: '2', reps: '10–14', muscle: 'Trizeps', restSec: 75, stepKg: 1.25, tip: 'Volle Dehnung hinter dem Kopf.' },
      { id: 'okf25', name: 'Beinheben hängend', sets: '3', reps: '10–14', muscle: 'Bauch', restSec: 60, tip: 'Becken einrollen, kein Schwung.' },
    ],
  },
];

export const LOWER_EMPHASIS_WEEK = [
  { dow: 1, id: 'ukF1' },
  { dow: 2, id: 'okF1' },
  { dow: 3, id: 'rest' },
  { dow: 4, id: 'ukF2' },
  { dow: 5, id: 'okF2' },
  { dow: 6, id: 'cardio' },
  { dow: 0, id: 'rest' },
];

export const PPL_DAYS = [
  {
    id: 'pushA',
    name: 'Push A',
    abbr: 'PU A',
    focus: 'Brust, Schultern & Trizeps',
    color: '#FC4C02',
    colorBg: 'rgba(252,76,2,0.12)',
    grad: '',
    sets: 16,
    mins: 54,
    exercises: [
      { id: 'pua1', name: 'Flachbankdrücken LH / KH', sets: '3', reps: '6–8', muscle: 'Brust', restSec: 180, stepKg: 2.5, tip: 'Schulterblätter stabil, Ellbogen ca. 45° zum Körper.' },
      { id: 'pua2', name: 'Schrägbankdrücken KH', sets: '3', reps: '8–10', muscle: 'Brust', restSec: 150, stepKg: 2, tip: 'Bank 30° Neigung, volle Dehnung kontrolliert nutzen.' },
      { id: 'pua3', name: 'Schulterdrücken KH', sets: '3', reps: '8–10', muscle: 'Schultern', restSec: 120, stepKg: 2, tip: 'Rumpf stabil, kein Hohlkreuz.' },
      { id: 'pua4', name: 'Seitheben KH', sets: '3', reps: '12–15', muscle: 'Schultern', restSec: 75, stepKg: 1, tip: 'Skapula-Ebene (~30° vor dem Körper), kein Schwung.' },
      { id: 'pua5', name: 'Trizepsstrecken über Kopf (Kabel)', sets: '2', reps: '10–14', muscle: 'Trizeps', restSec: 75, stepKg: 1.25, tip: 'Volle Dehnung des langen Trizepskopfs.' },
      { id: 'pua6', name: 'Trizeps Seilzug Pushdown', sets: '2', reps: '10–12', muscle: 'Trizeps', restSec: 60, stepKg: 1.25, tip: 'Ellbogen fix am Körper halten.' },
    ],
  },
  {
    id: 'pullA',
    name: 'Pull A',
    abbr: 'PL A',
    focus: 'Rücken, hintere Schulter & Bizeps',
    color: '#C4C4C8',
    colorBg: 'rgba(196,196,200,0.10)',
    grad: '',
    sets: 16,
    mins: 54,
    exercises: [
      { id: 'pla1', name: 'Klimmzüge / Latzug', sets: '3', reps: '6–10', muscle: 'Rücken', mode: 'bodyweight_plus', restSec: 150, stepKg: 2.5, tip: 'Brust zur Stange, Ellbogen Richtung Hüfte ziehen.' },
      { id: 'pla2', name: 'Kabelrudern V-Griff', sets: '3', reps: '8–12', muscle: 'Rücken', restSec: 120, stepKg: 2.5, tip: 'Schulterblätter bewusst zusammenführen.' },
      { id: 'pla3', name: 'Brustgestütztes Rudern', sets: '3', reps: '8–10', muscle: 'Rücken', restSec: 120, stepKg: 2.5, tip: 'Kein Schwung aus dem unteren Rücken.' },
      { id: 'pla4', name: 'Face Pulls (Seilzug)', sets: '3', reps: '12–15', muscle: 'Schultern', restSec: 60, stepKg: 1.25, tip: 'Außenrotation auf Stirnhöhe.' },
      { id: 'pla5', name: 'Hammer Curls KH', sets: '2', reps: '10–12', muscle: 'Bizeps', restSec: 75, stepKg: 1, tip: 'Neutraler Griff, Ellbogen ruhig.' },
      { id: 'pla6', name: 'Schrägbank Curls KH', sets: '2', reps: '10–12', muscle: 'Bizeps', restSec: 60, stepKg: 1, tip: 'Volle Dehnung unten zulassen.' },
    ],
  },
  {
    id: 'legsA',
    name: 'Beine A',
    abbr: 'LG A',
    focus: 'Quadrizeps, Beinbeuger & Core',
    color: '#8A8A91',
    colorBg: 'rgba(138,138,145,0.12)',
    grad: '',
    sets: 16,
    mins: 54,
    exercises: [
      { id: 'lga1', name: 'Beinpresse / Kniebeugen', sets: '3', reps: '6–10', muscle: 'Quadrizeps', restSec: 180, stepKg: 5, tip: 'Voller Bewegungsumfang, stabiler Rumpf.' },
      { id: 'lga2', name: 'Romanian Deadlift (RDL)', sets: '3', reps: '8–10', muscle: 'Beinbeuger', restSec: 150, stepKg: 2.5, tip: 'Hüfte nach hinten schieben, neutraler Rücken.' },
      { id: 'lga3', name: 'Beinbeuger Maschine (Leg Curl)', sets: '3', reps: '10–12', muscle: 'Beinbeuger', restSec: 90, stepKg: 2.5, tip: 'Becken fest auf dem Polster.' },
      { id: 'lga4', name: 'Bulgarian Split Squat', sets: '2', reps: '8–10 je Seite', muscle: 'Quadrizeps', mode: 'unilateral', restSec: 90, stepKg: 2, tip: 'Ganze vordere Fußsohle belastet.' },
      { id: 'lga5', name: 'Wadenheben stehend', sets: '3', reps: '10–15', muscle: 'Waden', restSec: 60, stepKg: 2.5, tip: 'Unten kurz in der Dehnung pausieren.' },
      { id: 'lga6', name: 'Kabel-Crunches / Beinheben hängend', sets: '2', reps: '10–15', muscle: 'Bauch', restSec: 60, stepKg: 2.5, tip: 'Wirbelsäule bewusst einrollen.' },
    ],
  },
];

export const PPL_WEEK = [
  { dow: 1, id: 'pushA' },
  { dow: 2, id: 'pullA' },
  { dow: 3, id: 'rest' },
  { dow: 4, id: 'legsA' },
  { dow: 5, id: 'rest' },
  { dow: 6, id: 'cardio' },
  { dow: 0, id: 'rest' },
];

export const PPL_6_DAYS = [
  ...PPL_DAYS,
  {
    id: 'pushB',
    name: 'Push B',
    abbr: 'PU B',
    focus: 'Schrägbank, Schulter & Isolation',
    color: '#FC4C02',
    colorBg: 'rgba(252,76,2,0.12)',
    grad: '',
    sets: 15,
    mins: 51,
    exercises: [
      { id: 'pub1', name: 'Schrägbankdrücken KH', sets: '3', reps: '8–10', muscle: 'Brust', restSec: 150, stepKg: 2, tip: 'Bank 30° Neigung, kontrolliert absenken.' },
      { id: 'pub2', name: 'Butterfly / Pec Deck', sets: '3', reps: '10–14', muscle: 'Brust', restSec: 90, stepKg: 2.5, tip: 'Saubere Spannung über die Brust.' },
      { id: 'pub3', name: 'Arnold Press KH', sets: '3', reps: '8–12', muscle: 'Schultern', restSec: 120, stepKg: 2, tip: 'Flüssige Rotation ohne Schwung.' },
      { id: 'pub4', name: 'Seitheben Kabelzug', sets: '3', reps: '12–15', muscle: 'Schultern', restSec: 60, stepKg: 1, tip: 'Konstante Spannung unten bis oben.' },
      { id: 'pub5', name: 'Trizeps Seilzug Pushdown', sets: '3', reps: '10–12', muscle: 'Trizeps', restSec: 75, stepKg: 1.25, tip: 'Seil unten nach außen öffnen.' },
    ],
  },
  {
    id: 'pullB',
    name: 'Pull B',
    abbr: 'PL B',
    focus: 'Rudern, Latissimus & Arme',
    color: '#C4C4C8',
    colorBg: 'rgba(196,196,200,0.10)',
    grad: '',
    sets: 15,
    mins: 51,
    exercises: [
      { id: 'plb1', name: 'Latzug eng / neutral', sets: '3', reps: '8–12', muscle: 'Rücken', restSec: 120, stepKg: 2.5, tip: 'Volle Streckung oben zulassen.' },
      { id: 'plb2', name: 'T-Bar Rudern / Langhantelrudern', sets: '3', reps: '8–10', muscle: 'Rücken', restSec: 150, stepKg: 2.5, tip: 'Oberkörper stabil, sauber zur Hüfte ziehen.' },
      { id: 'plb3', name: 'Straight-Arm Pulldown', sets: '3', reps: '12–15', muscle: 'Rücken', restSec: 75, stepKg: 1.25, tip: 'Reiner Latissimus-Zug ohne Bizeps-Dominanz.' },
      { id: 'plb4', name: 'Reverse Flys Maschine / KH', sets: '3', reps: '12–15', muscle: 'Schultern', restSec: 60, stepKg: 1, tip: 'Hintere Schulter sauber ansteuern.' },
      { id: 'plb5', name: 'EZ-Bar Curls', sets: '3', reps: '8–12', muscle: 'Bizeps', restSec: 75, stepKg: 1.25, tip: 'Ellbogen nah am Körper fixieren.' },
    ],
  },
  {
    id: 'legsB',
    name: 'Beine B',
    abbr: 'LG B',
    focus: 'Gesäß, Beinbeuger & Waden',
    color: '#8A8A91',
    colorBg: 'rgba(138,138,145,0.12)',
    grad: '',
    sets: 15,
    mins: 51,
    exercises: [
      { id: 'lgb1', name: 'Hip Thrust (Langhantel)', sets: '3', reps: '8–10', muscle: 'Gesäß', restSec: 150, stepKg: 5, tip: 'Oben 1 Sek. bewusst halten.' },
      { id: 'lgb2', name: 'Beinstrecker / Hack Squat', sets: '3', reps: '10–12', muscle: 'Quadrizeps', restSec: 120, stepKg: 2.5, tip: 'Kontrolliert zurückführen.' },
      { id: 'lgb3', name: 'Beinbeuger liegend / sitzend', sets: '3', reps: '10–12', muscle: 'Beinbeuger', restSec: 90, stepKg: 2.5, tip: 'Konstante Spannung halten.' },
      { id: 'lgb4', name: 'Ausfallschritte / Step-Ups', sets: '2', reps: '10–12 je Seite', muscle: 'Gesäß', mode: 'unilateral', restSec: 90, stepKg: 2, tip: 'Über die vordere Ferse drücken.' },
      { id: 'lgb5', name: 'Wadenheben sitzend', sets: '2', reps: '12–15', muscle: 'Waden', restSec: 60, stepKg: 2.5, tip: 'Volle Dehnung unten nutzen.' },
      { id: 'lgb6', name: 'Plank', sets: '2', reps: '45–60 Sek.', muscle: 'Bauch', mode: 'time_sec', restSec: 60, tip: 'Neutrale Linie, ruhig atmen.' },
    ],
  },
];

export const PPL_6_WEEK = [
  { dow: 1, id: 'pushA' },
  { dow: 2, id: 'pullA' },
  { dow: 3, id: 'legsA' },
  { dow: 4, id: 'pushB' },
  { dow: 5, id: 'pullB' },
  { dow: 6, id: 'legsB' },
  { dow: 0, id: 'rest' },
];

export const ARNOLD_DAYS = [
  {
    id: 'arnCB1',
    name: 'Brust & Rücken',
    abbr: 'B&R',
    focus: 'Arnold-Split · Antagonisten',
    color: '#FC4C02',
    colorBg: 'rgba(252,76,2,0.12)',
    grad: '',
    sets: 16,
    mins: 54,
    exercises: [
      { id: 'acb1', name: 'Flachbankdrücken LH / KH', sets: '3', reps: '6–10', muscle: 'Brust', restSec: 150, stepKg: 2.5, tip: 'Klassischer Verbundsatz mit stabilen Schultern.' },
      { id: 'acb2', name: 'Klimmzüge / Latzug', sets: '3', reps: '6–10', muscle: 'Rücken', mode: 'bodyweight_plus', restSec: 150, stepKg: 2.5, tip: 'Brust zur Stange, volle Dehnung oben.' },
      { id: 'acb3', name: 'Schrägbankdrücken KH', sets: '3', reps: '8–12', muscle: 'Brust', restSec: 120, stepKg: 2, tip: '30° Neigung für obere Brust.' },
      { id: 'acb4', name: 'Kabelrudern V-Griff', sets: '3', reps: '8–12', muscle: 'Rücken', restSec: 120, stepKg: 2.5, tip: 'Aufrecht ziehen, Schulterblätter zusammen.' },
      { id: 'acb5', name: 'Butterfly / Crossover', sets: '2', reps: '12–15', muscle: 'Brust', restSec: 75, stepKg: 1.25, tip: 'Bewusstes Zusammenführen ohne Schwung.' },
      { id: 'acb6', name: 'Straight-Arm Pulldown', sets: '2', reps: '12–15', muscle: 'Rücken', restSec: 75, stepKg: 1.25, tip: 'Saubere Spannung im Latissimus.' },
    ],
  },
  {
    id: 'arnSA1',
    name: 'Schultern & Arme',
    abbr: 'S&A',
    focus: 'Arnold-Split · Schulter & Superset-Arme',
    color: '#C4C4C8',
    colorBg: 'rgba(196,196,200,0.10)',
    grad: '',
    sets: 16,
    mins: 54,
    exercises: [
      { id: 'asa1', name: 'Arnold Press KH', sets: '3', reps: '8–10', muscle: 'Schultern', restSec: 120, stepKg: 2, tip: 'Kontrollierte Rotation ohne Hohlkreuz.' },
      { id: 'asa2', name: 'Seitheben KH', sets: '3', reps: '12–15', muscle: 'Schultern', restSec: 75, stepKg: 1, tip: 'Skapula-Ebene, saubere Technik.' },
      { id: 'asa3', name: 'Face Pulls (Seilzug)', sets: '2', reps: '12–15', muscle: 'Schultern', restSec: 60, stepKg: 1.25, tip: 'Außenrotation für Schultergesundheit.' },
      { id: 'asa4', name: 'EZ-Bar Curls', sets: '3', reps: '8–12', muscle: 'Bizeps', superset: 'A', restSec: 75, stepKg: 1.25, tip: 'Ellbogen fixiert, volle Kontrolle.' },
      { id: 'asa5', name: 'Trizepsstrecken über Kopf (Kabel)', sets: '3', reps: '10–14', muscle: 'Trizeps', superset: 'A', restSec: 75, stepKg: 1.25, tip: 'Maximale Dehnung über Kopf.' },
      { id: 'asa6', name: 'Hammer Curls KH', sets: '2', reps: '10–12', muscle: 'Bizeps', restSec: 60, stepKg: 1, tip: 'Neutraler Griff für Bizeps & Brachialis.' },
    ],
  },
  {
    id: 'arnLG1',
    name: 'Beine',
    abbr: 'BEIN',
    focus: 'Arnold-Split · Quadrizeps, Beinbeuger & Core',
    color: '#8A8A91',
    colorBg: 'rgba(138,138,145,0.12)',
    grad: '',
    sets: 16,
    mins: 54,
    exercises: [
      { id: 'alg1', name: 'Beinpresse / Kniebeugen', sets: '3', reps: '6–10', muscle: 'Quadrizeps', restSec: 180, stepKg: 5, tip: 'Tiefer, sauberer Bewegungsumfang.' },
      { id: 'alg2', name: 'Romanian Deadlift (RDL)', sets: '3', reps: '8–10', muscle: 'Beinbeuger', restSec: 150, stepKg: 2.5, tip: 'Neutraler Rücken, Hüfte zurück.' },
      { id: 'alg3', name: 'Beinbeuger Maschine (Leg Curl)', sets: '3', reps: '10–12', muscle: 'Beinbeuger', restSec: 90, stepKg: 2.5, tip: 'Becken bleibt auf dem Polster.' },
      { id: 'alg4', name: 'Bulgarian Split Squat', sets: '2', reps: '8–10 je Seite', muscle: 'Quadrizeps', mode: 'unilateral', restSec: 90, stepKg: 2, tip: 'Ferse vorn stabil am Boden.' },
      { id: 'alg5', name: 'Wadenheben stehend', sets: '3', reps: '10–15', muscle: 'Waden', restSec: 60, stepKg: 2.5, tip: 'Volle Dehnung unten pausieren.' },
      { id: 'alg6', name: 'Kabel-Crunches / Beinheben hängend', sets: '2', reps: '10–15', muscle: 'Bauch', restSec: 60, stepKg: 2.5, tip: 'Rippen aktiv Richtung Becken rollen.' },
    ],
  },
];

export const ARNOLD_WEEK = [
  { dow: 1, id: 'arnCB1' },
  { dow: 2, id: 'arnSA1' },
  { dow: 3, id: 'rest' },
  { dow: 4, id: 'arnLG1' },
  { dow: 5, id: 'rest' },
  { dow: 6, id: 'cardio' },
  { dow: 0, id: 'rest' },
];

export const ARNOLD_6_DAYS = [
  { ...ARNOLD_DAYS[0], name: 'Brust & Rücken A', abbr: 'B&R A' },
  { ...ARNOLD_DAYS[1], name: 'Schultern & Arme A', abbr: 'S&A A' },
  { ...ARNOLD_DAYS[2], name: 'Beine A', abbr: 'BEI A' },
  {
    id: 'arnCB2',
    name: 'Brust & Rücken B',
    abbr: 'B&R B',
    focus: 'Arnold-Split · Volumen & Dehnung',
    color: '#FC4C02',
    colorBg: 'rgba(252,76,2,0.12)',
    grad: '',
    sets: 15,
    mins: 51,
    exercises: [
      { id: 'acb21', name: 'Schrägbankdrücken KH', sets: '3', reps: '8–12', muscle: 'Brust', restSec: 150, stepKg: 2, tip: 'Volle Dehnung unten.' },
      { id: 'acb22', name: 'Brustgestütztes Rudern', sets: '3', reps: '8–10', muscle: 'Rücken', restSec: 150, stepKg: 2.5, tip: 'Ohne Schwung aus der Hüfte.' },
      { id: 'acb23', name: 'Brust Dips / Liegestütze', sets: '3', reps: '8–12', muscle: 'Brust', mode: 'bodyweight_plus', restSec: 120, stepKg: 2.5, tip: 'Leicht nach vorn neigen.' },
      { id: 'acb24', name: 'Latzug eng / neutral', sets: '3', reps: '8–12', muscle: 'Rücken', restSec: 120, stepKg: 2.5, tip: 'Schulterblätter kontrolliert lösen.' },
      { id: 'acb25', name: 'Butterfly / Pec Deck', sets: '3', reps: '12–15', muscle: 'Brust', restSec: 75, stepKg: 2.5, tip: 'Konstante Spannung halten.' },
    ],
  },
  {
    id: 'arnSA2',
    name: 'Schultern & Arme B',
    abbr: 'S&A B',
    focus: 'Arnold-Split · seitliche Schulter & Arme',
    color: '#C4C4C8',
    colorBg: 'rgba(196,196,200,0.10)',
    grad: '',
    sets: 15,
    mins: 51,
    exercises: [
      { id: 'asa21', name: 'Schulterdrücken KH', sets: '3', reps: '8–10', muscle: 'Schultern', restSec: 120, stepKg: 2, tip: 'Bank ca. 80°, Ellbogen leicht vorn.' },
      { id: 'asa22', name: 'Seitheben Kabelzug', sets: '3', reps: '12–15', muscle: 'Schultern', restSec: 60, stepKg: 1, tip: 'Gleichmäßige Spannung über den ganzen Weg.' },
      { id: 'asa23', name: 'Reverse Flys Maschine / KH', sets: '3', reps: '12–15', muscle: 'Schultern', restSec: 60, stepKg: 1, tip: 'Hintere Schulter sauber isolieren.' },
      { id: 'asa24', name: 'Schrägbank Curls KH', sets: '3', reps: '10–12', muscle: 'Bizeps', superset: 'B', restSec: 75, stepKg: 1, tip: 'Volle Dehnung unten.' },
      { id: 'asa25', name: 'Trizeps Seilzug Pushdown', sets: '3', reps: '10–14', muscle: 'Trizeps', superset: 'B', restSec: 75, stepKg: 1.25, tip: 'Ellbogen fixiert, unten öffnen.' },
    ],
  },
  {
    id: 'arnLG2',
    name: 'Beine B',
    abbr: 'BEI B',
    focus: 'Arnold-Split · Gesäß & Core',
    color: '#8A8A91',
    colorBg: 'rgba(138,138,145,0.12)',
    grad: '',
    sets: 15,
    mins: 51,
    exercises: [
      { id: 'alg21', name: 'Hip Thrust (Langhantel)', sets: '3', reps: '8–10', muscle: 'Gesäß', restSec: 150, stepKg: 5, tip: 'Oben 1 Sek. anspannen.' },
      { id: 'alg22', name: 'Beinstrecker / Hack Squat', sets: '3', reps: '10–12', muscle: 'Quadrizeps', restSec: 120, stepKg: 2.5, tip: 'Kontrollierte Exzentrik.' },
      { id: 'alg23', name: 'Beinbeuger liegend / sitzend', sets: '3', reps: '10–12', muscle: 'Beinbeuger', restSec: 90, stepKg: 2.5, tip: 'Saubere Spannung im Endbereich.' },
      { id: 'alg24', name: 'Ausfallschritte / Step-Ups', sets: '2', reps: '10–12 je Seite', muscle: 'Gesäß', mode: 'unilateral', restSec: 90, stepKg: 2, tip: 'Knie stabil in Spur halten.' },
      { id: 'alg25', name: 'Wadenheben sitzend', sets: '2', reps: '12–15', muscle: 'Waden', restSec: 60, stepKg: 2.5, tip: 'Unten kurz pausieren.' },
      { id: 'alg26', name: 'Plank', sets: '2', reps: '45–60 Sek.', muscle: 'Bauch', mode: 'time_sec', restSec: 60, tip: 'Rumpf fest, ruhig weiteratmen.' },
    ],
  },
];

export const ARNOLD_6_WEEK = [
  { dow: 1, id: 'arnCB1' },
  { dow: 2, id: 'arnSA1' },
  { dow: 3, id: 'arnLG1' },
  { dow: 4, id: 'arnCB2' },
  { dow: 5, id: 'arnSA2' },
  { dow: 6, id: 'arnLG2' },
  { dow: 0, id: 'rest' },
];

export const PLAN_TEMPLATES = [
  {
    key: 'upperLower',
    name: 'Oberkörper / Unterkörper (4×)',
    subtitle: '4er Split · Ober-/Unterkörper',
    description: 'Ausgewogener 4-Tage-Plan für Kraft & Muskelaufbau — jede Muskelgruppe 2×/Woche.',
    days: UPPER_LOWER_DAYS,
    week: UPPER_LOWER_WEEK,
  },
  {
    key: 'ppl',
    name: 'Push / Pull / Legs (3×)',
    subtitle: '3er Split · Push / Pull / Legs',
    description: 'Klassischer 3-Tage-Split nach Bewegungsmustern mit viel Regeneration.',
    days: PPL_DAYS,
    week: PPL_WEEK,
  },
  {
    key: 'ppl6',
    name: 'Push / Pull / Legs (6×)',
    subtitle: '6er Split · Push / Pull / Legs',
    description: 'Hohe Frequenz — jede Muskelgruppe 2×/Woche mit A- und B-Variation.',
    days: PPL_6_DAYS,
    week: PPL_6_WEEK,
  },
  {
    key: 'arnold',
    name: 'Arnold-Split (3×)',
    subtitle: '3er Split · Arnold-Split',
    description: 'Brust & Rücken · Schultern & Arme · Beine — klassische Antagonisten-Paarung.',
    days: ARNOLD_DAYS,
    week: ARNOLD_WEEK,
  },
  {
    key: 'arnold6',
    name: 'Arnold-Split (6×)',
    subtitle: '6er Split · Arnold-Split',
    description: '6 Tage/Woche im klassischen Arnold-Stil mit abwechslungsreichen A/B-Einheiten.',
    days: ARNOLD_6_DAYS,
    week: ARNOLD_6_WEEK,
  },
  {
    key: 'fullBody',
    name: 'Ganzkörper (3×)',
    subtitle: '3er Split · Ganzkörper',
    description: 'Ideal für Einsteiger oder kompakte 45-Min-Einheiten 3× pro Woche.',
    days: FULL_BODY_DAYS,
    week: FULL_BODY_WEEK,
  },
  {
    key: 'lowerUpper',
    name: 'Unterkörper-Fokus + Oberkörper (4×)',
    subtitle: '4er Split · UK-Fokus & OK',
    description: 'Starker Fokus auf Gesäß, Beine & Core mit vollwertigem Oberkörper-Ausgleich.',
    days: LOWER_EMPHASIS_DAYS,
    week: LOWER_EMPHASIS_WEEK,
  },
  {
    key: 'home',
    name: 'Home / Körpergewicht (3×)',
    subtitle: '3× Home · Ohne Studio',
    description: 'Effektives Ganzkörper-Training zuhause mit Körpergewicht oder Kurzhanteln.',
    days: HOME_BODYWEIGHT_DAYS,
    week: HOME_BODYWEIGHT_WEEK,
  },
];

export const SPLIT_DAY_PRESETS = [
  { key: 'upper', label: 'Oberkörper', abbr: 'OK', source: UPPER_LOWER_DAYS[0] },
  { key: 'lower', label: 'Unterkörper', abbr: 'UK', source: UPPER_LOWER_DAYS[1] },
  { key: 'push', label: 'Push', abbr: 'PUSH', source: PPL_DAYS[0] },
  { key: 'pull', label: 'Pull', abbr: 'PULL', source: PPL_DAYS[1] },
  { key: 'legs', label: 'Beine', abbr: 'BEIN', source: PPL_DAYS[2] },
  { key: 'chestBack', label: 'Brust & Rücken', abbr: 'B&R', source: ARNOLD_DAYS[0] },
  { key: 'shouldersArms', label: 'Schultern & Arme', abbr: 'S&A', source: ARNOLD_DAYS[1] },
  { key: 'fullBody', label: 'Ganzkörper', abbr: 'GK', source: FULL_BODY_DAYS[0] },
  { key: 'empty', label: 'Leerer Tag', abbr: 'TAG', source: null },
];

const WEEK_SLOT_MAP = {
  1: [1],
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 5, 6],
  6: [1, 2, 3, 4, 5, 6],
  7: [1, 2, 3, 4, 5, 6, 0],
};

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

function cloneDay(src, { id, name, abbr, color = '#FC4C02' }) {
  const exercises = (src?.exercises || []).map((ex, i) => ({
    ...ex,
    id: `${id}_${i + 1}`,
  }));
  const setTotal = exercises.reduce((a, e) => a + (parseInt(e.sets, 10) || 0), 0);
  return {
    id,
    name: String(name).slice(0, 40),
    abbr: String(abbr).slice(0, 8),
    focus: String(src?.focus || '').slice(0, 120),
    color,
    colorBg: '',
    grad: '',
    sets: setTotal,
    mins: Math.max(20, Math.round(setTotal * 3 + 6)),
    exercises,
  };
}

function buildBalancedWeek(days) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const n = Math.min(7, days.length);
  const slots = WEEK_SLOT_MAP[n] || WEEK_SLOT_MAP[4];
  const assign = new Map();
  slots.forEach((dow, i) => {
    if (days[i]) assign.set(dow, days[i].id);
  });
  return order.map(dow => {
    if (assign.has(dow)) return { dow, id: assign.get(dow) };
    if (dow === 6 && n <= 4) return { dow, id: 'cardio' };
    return { dow, id: 'rest' };
  });
}

export function buildCustomSplit(options = {}) {
  const clamp = (v, min, max) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
  const splitType = options.splitType || 'upperLower';
  const days = [];
  let subtitle = '';

  const pushGroup = (count, templates, prefix, baseName, abbrBase, color) => {
    for (let i = 0; i < count; i++) {
      if (days.length >= 7) break;
      const src = templates[i % templates.length];
      const suffix = count > 1 ? ` ${LETTERS[i] || i + 1}` : '';
      const id = `${prefix}${i + 1}`;
      days.push(cloneDay(src, {
        id,
        name: `${baseName}${suffix}`,
        abbr: `${abbrBase}${suffix}`,
        color,
      }));
    }
  };

  if (splitType === 'upperLower') {
    let ok = clamp(options.upperCount ?? 2, 0, 4);
    let uk = clamp(options.lowerCount ?? 2, 0, 4);
    if (ok + uk === 0) ok = 1;
    while (ok + uk > 7) {
      if (ok >= uk) ok--;
      else uk--;
    }
    const okPool = [UPPER_LOWER_DAYS[0], UPPER_LOWER_DAYS[2]];
    const ukPool = [UPPER_LOWER_DAYS[1], UPPER_LOWER_DAYS[3]];
    const okDays = [];
    const ukDays = [];
    for (let i = 0; i < ok; i++) {
      const suf = ok > 1 ? ` ${LETTERS[i] || i + 1}` : '';
      okDays.push(cloneDay(okPool[i % okPool.length], { id: `ok${i + 1}`, name: `Oberkörper${suf}`, abbr: `OK${suf}`, color: '#FC4C02' }));
    }
    for (let i = 0; i < uk; i++) {
      const suf = uk > 1 ? ` ${LETTERS[i] || i + 1}` : '';
      ukDays.push(cloneDay(ukPool[i % ukPool.length], { id: `uk${i + 1}`, name: `Unterkörper${suf}`, abbr: `UK${suf}`, color: '#8A8A91' }));
    }
    // Interleave OK and UK cleanly so consecutive days alternate when possible
    const maxLen = Math.max(okDays.length, ukDays.length);
    for (let i = 0; i < maxLen; i++) {
      if (okDays[i]) days.push(okDays[i]);
      if (ukDays[i]) days.push(ukDays[i]);
    }
    const parts = [];
    if (ok > 0) parts.push(`${ok}× OK`);
    if (uk > 0) parts.push(`${uk}× UK`);
    subtitle = `${days.length}er Split · ${parts.join(' / ')}`;
  } else if (splitType === 'ppl') {
    let pu = clamp(options.pushCount ?? 1, 0, 2);
    let pl = clamp(options.pullCount ?? 1, 0, 2);
    let lg = clamp(options.legsCount ?? 1, 0, 2);
    if (pu + pl + lg === 0) pu = 1;
    const puPool = [PPL_6_DAYS[0], PPL_6_DAYS[3]];
    const plPool = [PPL_6_DAYS[1], PPL_6_DAYS[4]];
    const lgPool = [PPL_6_DAYS[2], PPL_6_DAYS[5]];
    const maxR = Math.max(pu, pl, lg);
    for (let r = 0; r < maxR; r++) {
      const suf = (pu > 1 || pl > 1 || lg > 1) ? ` ${LETTERS[r] || r + 1}` : '';
      if (r < pu && days.length < 7) days.push(cloneDay(puPool[r % puPool.length], { id: `push${r + 1}`, name: `Push${pu > 1 ? suf : ''}`, abbr: `PU${pu > 1 ? suf : ''}`, color: '#FC4C02' }));
      if (r < pl && days.length < 7) days.push(cloneDay(plPool[r % plPool.length], { id: `pull${r + 1}`, name: `Pull${pl > 1 ? suf : ''}`, abbr: `PL${pl > 1 ? suf : ''}`, color: '#C4C4C8' }));
      if (r < lg && days.length < 7) days.push(cloneDay(lgPool[r % lgPool.length], { id: `legs${r + 1}`, name: `Beine${lg > 1 ? suf : ''}`, abbr: `LG${lg > 1 ? suf : ''}`, color: '#8A8A91' }));
    }
    subtitle = `${days.length}er Split · Push / Pull / Legs`;
  } else if (splitType === 'arnold') {
    let cb = clamp(options.chestBackCount ?? 1, 0, 2);
    let sa = clamp(options.shouldersArmsCount ?? 1, 0, 2);
    let lg = clamp(options.arnoldLegsCount ?? 1, 0, 2);
    if (cb + sa + lg === 0) cb = 1;
    const cbPool = [ARNOLD_6_DAYS[0], ARNOLD_6_DAYS[3]];
    const saPool = [ARNOLD_6_DAYS[1], ARNOLD_6_DAYS[4]];
    const lgPool = [ARNOLD_6_DAYS[2], ARNOLD_6_DAYS[5]];
    const maxR = Math.max(cb, sa, lg);
    for (let r = 0; r < maxR; r++) {
      const suf = ` ${LETTERS[r] || r + 1}`;
      if (r < cb && days.length < 7) days.push(cloneDay(cbPool[r % cbPool.length], { id: `acb${r + 1}`, name: `Brust & Rücken${cb > 1 ? suf : ''}`, abbr: cb > 1 ? `B&R ${LETTERS[r]}` : 'B&R', color: '#FC4C02' }));
      if (r < sa && days.length < 7) days.push(cloneDay(saPool[r % saPool.length], { id: `asa${r + 1}`, name: `Schultern & Arme${sa > 1 ? suf : ''}`, abbr: sa > 1 ? `S&A ${LETTERS[r]}` : 'S&A', color: '#C4C4C8' }));
      if (r < lg && days.length < 7) days.push(cloneDay(lgPool[r % lgPool.length], { id: `alg${r + 1}`, name: `Beine${lg > 1 ? suf : ''}`, abbr: lg > 1 ? `BEI ${LETTERS[r]}` : 'BEIN', color: '#8A8A91' }));
    }
    subtitle = `${days.length}er Split · Arnold-Split`;
  } else if (splitType === 'home') {
    const cnt = clamp(options.daysCount ?? 3, 2, 5);
    pushGroup(cnt, HOME_BODYWEIGHT_DAYS, 'hm', 'Home', 'HM', '#FC4C02');
    subtitle = `${days.length}× Home · Ohne Studio`;
  } else {
    const cnt = clamp(options.daysCount ?? 3, 2, 5);
    pushGroup(cnt, FULL_BODY_DAYS, 'gk', 'Ganzkörper', 'GK', '#FC4C02');
    subtitle = `${days.length}er Split · Ganzkörper`;
  }

  return { days, week: buildBalancedWeek(days), subtitle };
}

/* Backward-compatible aliases */
export const PLAN_A_DAYS = UPPER_LOWER_DAYS;
export const PLAN_A_WEEK = UPPER_LOWER_WEEK;
export const PLAN_B_DAYS = LOWER_EMPHASIS_DAYS;
export const PLAN_B_WEEK = LOWER_EMPHASIS_WEEK;

export const SEED_USERS = [
  {
    name: 'Profil 1',
    color: '#34D399',
    subtitle: '4er Split · Ober-/Unterkörper',
    startWeight: null,
    goalWeight: null,
    macros: { kcal: 2200, prot: 165, carb: 240, fat: 65 },
    days: UPPER_LOWER_DAYS,
    week: UPPER_LOWER_WEEK,
  },
];
