/* Curated, evidence-based exercise library (~60 exercises across all major muscles).
 * Powers both the searchable plan builder and "Heute tauschen" (busy-gym swaps). */

export const EXERCISE_LIBRARY = [
  // Brust
  { name: 'Flachbankdrücken LH', muscle: 'Brust', stepKg: 2.5, restSec: 180, barbell: true, tip: 'Füße fest, Schulterblätter zusammen, Ellbogen ca. 45° zum Körper.' },
  { name: 'Flachbankdrücken KH', muscle: 'Brust', stepKg: 2, restSec: 150, tip: 'Volle sichere Dehnung unten, Kurzhanteln leicht schräg halten.' },
  { name: 'Schrägbankdrücken KH', muscle: 'Brust', stepKg: 2, restSec: 150, tip: 'Bank 30° Neigung, kontrolliert 2 Sek. absenken bis zur Dehnung.' },
  { name: 'Schrägbankdrücken LH', muscle: 'Brust', stepKg: 2.5, restSec: 150, barbell: true, tip: '30° Neigung, Stange kontrolliert zum oberen Brustbereich führen.' },
  { name: 'Brustpresse Maschine', muscle: 'Brust', stepKg: 2.5, restSec: 120, tip: 'Sitzhöhe so wählen, dass Griffe auf mittlerer Brusthöhe liegen.' },
  { name: 'Schrägbank-Presse (Maschine)', muscle: 'Brust', stepKg: 2.5, restSec: 120, tip: 'Schultern tief am Polster lassen, kraftvoll nach vorn-oben drücken.' },
  { name: 'Butterfly / Pec Deck', muscle: 'Brust', stepKg: 2.5, restSec: 75, tip: 'Ellbogen leicht gebeugt, Arme vor der Brust bewusst zusammenführen.' },
  { name: 'Kabelzug Crossover', muscle: 'Brust', stepKg: 1.25, restSec: 75, tip: 'Stabiler Stand, Arme kontrolliert im Bogen vor die Brust ziehen.' },
  { name: 'Brust Dips', muscle: 'Brust', mode: 'bodyweight_plus', stepKg: 2.5, restSec: 150, tip: 'Oberkörper leicht nach vorn neigen, nur so tief wie schulterfrei möglich.' },
  { name: 'Liegestütze', muscle: 'Brust', mode: 'bodyweight_plus', stepKg: 2.5, restSec: 90, tip: 'Rumpf als gerade Linie, Brust kontrolliert Richtung Boden.' },

  // Rücken
  { name: 'Klimmzüge / Latzug', muscle: 'Rücken', mode: 'bodyweight_plus', stepKg: 2.5, restSec: 150, tip: 'Schulterbreit greifen, Brust zur Stange, Ellbogen Richtung Hüfte ziehen.' },
  { name: 'Latzug eng / neutral', muscle: 'Rücken', stepKg: 2.5, restSec: 120, tip: 'Neutraler Parallelgriff, volle Dehnung oben zulassen.' },
  { name: 'Kabelrudern V-Griff', muscle: 'Rücken', stepKg: 2.5, restSec: 120, tip: 'Aufrecht sitzen, zum unteren Brustbein ziehen, Schulterblätter zusammen.' },
  { name: 'Brustgestütztes Rudern', muscle: 'Rücken', stepKg: 2.5, restSec: 120, tip: 'Brust bleibt am Polster, kein Schwung aus dem unteren Rücken.' },
  { name: 'Langhantelrudern vorgebeugt', muscle: 'Rücken', stepKg: 2.5, restSec: 150, barbell: true, tip: 'Rücken neutral, Stange kontrolliert Richtung Bauchnabel ziehen.' },
  { name: 'T-Bar Rudern', muscle: 'Rücken', stepKg: 2.5, restSec: 150, tip: 'Stabiler Rumpf, Schulterblätter am Umkehrpunkt bewusst zusammenführen.' },
  { name: 'Einarmiges KH Rudern', muscle: 'Rücken', mode: 'unilateral', stepKg: 2, restSec: 90, tip: 'Auf Bank abstützen, Hantel im leichten Bogen Richtung Hüfte ziehen.' },
  { name: 'Überzüge am Kabelzug (Straight Arm)', muscle: 'Rücken', stepKg: 1.25, restSec: 75, tip: 'Arme fast gestreckt, aus dem Latissimus bis zu den Oberschenkeln ziehen.' },
  { name: 'Rückenstrecker (Hyperextension)', muscle: 'Rücken', stepKg: 2.5, restSec: 90, tip: 'Kontrolliert aus der Hüfte aufrichten, nicht überstrecken.' },

  // Schultern
  { name: 'Schulterdrücken KH', muscle: 'Schultern', stepKg: 2, restSec: 150, tip: 'Bank ca. 75–80°, Ellbogen leicht vor dem Körper, kein Hohlkreuz.' },
  { name: 'Schulterdrücken LH (Overhead Press)', muscle: 'Schultern', stepKg: 2.5, restSec: 150, barbell: true, tip: 'Gesäß & Bauch fest, Stange gerade über die Kopfmitte drücken.' },
  { name: 'Schulterpresse Maschine', muscle: 'Schultern', stepKg: 2.5, restSec: 120, tip: 'Kontrolliert bis Ohrhöhe absenken, Schultern nicht hochziehen.' },
  { name: 'Seitheben KH', muscle: 'Schultern', stepKg: 1, restSec: 75, tip: 'In der Skapula-Ebene (~30° vor dem Körper) mit neutralen Daumen heben.' },
  { name: 'Seitheben Kabelzug', muscle: 'Schultern', mode: 'unilateral', stepKg: 1, restSec: 60, tip: 'Kabel auf Hüft- bis Kniehöhe, konstante Spannung in der gedehnten Position.' },
  { name: 'Seitheben Maschine', muscle: 'Schultern', stepKg: 2.5, restSec: 75, tip: 'Aus den Ellbogen führen, kein Schwung aus dem Oberkörper.' },
  { name: 'Face Pulls (Seilzug)', muscle: 'Schultern', stepKg: 1.25, restSec: 60, tip: 'Auf Stirnhöhe ziehen und Hände außen rotieren für Schultergesundheit.' },
  { name: 'Reverse Butterfly (Hintere Schulter)', muscle: 'Schultern', stepKg: 2.5, restSec: 75, tip: 'Arme leicht gebeugt, nach hinten-außen führen ohne Schulterhochziehen.' },

  // Bizeps
  { name: 'Hammer Curls KH', muscle: 'Bizeps', stepKg: 1, restSec: 75, tip: 'Neutraler Griff (Daumen oben), Ellbogen ruhig am Körper.' },
  { name: 'Bizeps Curl KH (Schrägbank)', muscle: 'Bizeps', stepKg: 1, restSec: 75, tip: 'Bank 45°, Arme hinter dem Körper für starke Dehnung des langen Kopfs.' },
  { name: 'Langhantel / EZ-Bar Curl', muscle: 'Bizeps', stepKg: 2.5, restSec: 90, barbell: true, tip: 'Oberkörper ruhig, sauber bis zur vollen Beugung curlen.' },
  { name: 'Preacher Curl (Scottbank)', muscle: 'Bizeps', stepKg: 1.25, restSec: 75, tip: 'Arme fest am Polster, unten kontrolliert fast ganz strecken.' },
  { name: 'Kabelzug Bizeps Curl', muscle: 'Bizeps', stepKg: 1.25, restSec: 60, tip: 'Konstante Spannung über den gesamten Bewegungsweg.' },

  // Trizeps
  { name: 'Trizepsstrecken über Kopf (Kabel)', muscle: 'Trizeps', stepKg: 1.25, restSec: 75, tip: 'Arm über Kopf stabil für maximale Dehnung des langen Trizepskopfs.' },
  { name: 'Trizeps Seilzug Pushdown', muscle: 'Trizeps', stepKg: 1.25, restSec: 75, tip: 'Ellbogen fix am Körper, Seil unten kontrolliert öffnen.' },
  { name: 'Skull Crushers / French Press EZ', muscle: 'Trizeps', stepKg: 2.5, restSec: 90, tip: 'Oberarme leicht nach hinten geneigt, kontrolliert hinter die Stirn senken.' },
  { name: 'Close Grip Bench Press', muscle: 'Trizeps', stepKg: 2.5, restSec: 150, barbell: true, tip: 'Schulterbreiter Griff, Ellbogen nah am Körper führen.' },
  { name: 'Trizeps Dips (Barren)', muscle: 'Trizeps', mode: 'bodyweight_plus', stepKg: 2.5, restSec: 120, tip: 'Aufrechter Oberkörper, Schultern stabil unten halten.' },

  // Quadrizeps
  { name: 'Kniebeugen (Langhantel)', muscle: 'Quadrizeps', stepKg: 2.5, restSec: 180, barbell: true, tip: 'Rumpf fest, kontrollierte Tiefe, Knie folgen der Fußspitze.' },
  { name: 'Beinpresse', muscle: 'Quadrizeps', stepKg: 5, restSec: 150, tip: 'Unterer Rücken bleibt fest am Polster, volle kontrollierte Tiefe.' },
  { name: 'Hack Squat (Maschine)', muscle: 'Quadrizeps', stepKg: 5, restSec: 150, tip: 'Tiefe Kniebeugung, Fersen fest auf der Plattform.' },
  { name: 'Bulgarian Split Squat', muscle: 'Quadrizeps', mode: 'unilateral', stepKg: 2, restSec: 90, tip: 'Gewicht auf dem ganzen vorderen Fuß, kontrolliert tief gehen.' },
  { name: 'Beinstrecker Maschine', muscle: 'Quadrizeps', stepKg: 2.5, restSec: 75, tip: 'Oben kurz anspannen, 2 Sek. kontrolliert absenken.' },
  { name: 'Goblet Squat KH', muscle: 'Quadrizeps', stepKg: 2, restSec: 120, tip: 'Hantel vor der Brust, aufrechter Oberkörper, saubere Tiefe.' },

  // Beinbeuger
  { name: 'Romanian Deadlift (RDL)', muscle: 'Beinbeuger', stepKg: 2.5, restSec: 150, barbell: true, tip: 'Hüfte zurückschieben, neutraler Rücken, Dehnung im Beinbeuger.' },
  { name: 'Beinbeuger sitzend (Leg Curl)', muscle: 'Beinbeuger', stepKg: 2.5, restSec: 90, tip: 'Oberschenkelpolster fest anlegen — maximale Dehnung aus der Sitzposition.' },
  { name: 'Beinbeuger liegend (Leg Curl)', muscle: 'Beinbeuger', stepKg: 2.5, restSec: 90, tip: 'Hüfte bleibt am Polster, kein Hohlkreuz beim Anziehen.' },
  { name: 'Kreuzheben (Langhantel)', muscle: 'Beinbeuger', stepKg: 5, restSec: 180, barbell: true, tip: 'Stange nah am Schienbein, Rumpf fest, aus Beinen & Hüfte heben.' },
  { name: 'Romanian Deadlift KH', muscle: 'Beinbeuger', stepKg: 2, restSec: 120, tip: 'Kurzhanteln eng am Bein führen, Hüfte weit zurückschieben.' },
  { name: 'Nordic Hamstring Curl', muscle: 'Beinbeuger', stepKg: 2.5, restSec: 120, tip: 'So langsam wie möglich nach vorn absenken, Hüfte gestreckt halten.' },

  // Gesäß
  { name: 'Hip Thrust (Langhantel)', muscle: 'Gesäß', stepKg: 5, restSec: 150, barbell: true, tip: 'Schienbeine oben senkrecht, Becken aktiv aufrichten, 1 Sek. halten.' },
  { name: 'Hip Thrust Maschine', muscle: 'Gesäß', stepKg: 5, restSec: 120, tip: 'Volle Hüftstreckung oben, Kopf neutral nach vorn.' },
  { name: 'Ausfallschritte / Walking Lunges', muscle: 'Gesäß', mode: 'unilateral', stepKg: 2, restSec: 90, tip: 'Großer Schritt, sauber über die vordere Ferse abdrücken.' },
  { name: 'Step-Ups (KH)', muscle: 'Gesäß', mode: 'unilateral', stepKg: 2, restSec: 90, tip: 'Aus dem oberen Bein hochdrücken, unteres Bein nicht abstoßen.' },
  { name: 'Abduktor Maschine', muscle: 'Gesäß', stepKg: 2.5, restSec: 75, tip: 'Kraftvoll nach außen drücken, langsam kontrolliert schließen.' },
  { name: 'Glute Bridge (Boden / einbeinig)', muscle: 'Gesäß', stepKg: 2.5, restSec: 75, tip: 'Fersen nah am Gesäß, oben aktiv anspannen.' },

  // Waden
  { name: 'Wadenheben stehend', muscle: 'Waden', stepKg: 2.5, restSec: 60, tip: 'Unten 1–2 Sek. in voller Dehnung pausieren (kein Federn).' },
  { name: 'Wadenheben sitzend', muscle: 'Waden', stepKg: 2.5, restSec: 60, tip: 'Betont den Soleus. Langsam absenken, unten kurz halten.' },
  { name: 'Wadenheben Beinpresse', muscle: 'Waden', stepKg: 5, restSec: 60, tip: 'Knie fast gestreckt, Fußballen sicher am unteren Rand.' },

  // Bauch
  { name: 'Kabel-Crunches', muscle: 'Bauch', stepKg: 2.5, restSec: 60, tip: 'Rippen aktiv Richtung Becken einrollen, Hüfte bleibt still.' },
  { name: 'Beinheben hängend', muscle: 'Bauch', stepKg: 1, restSec: 75, tip: 'Becken am Ende mit einrollen, kein Pendeln.' },
  { name: 'Ab Wheel Rollout', muscle: 'Bauch', stepKg: 1, restSec: 90, tip: 'Gesäß & Bauch fest, kein Durchhängen im unteren Rücken.' },
  { name: 'Plank', muscle: 'Bauch', mode: 'time_sec', stepKg: 2.5, restSec: 60, tip: 'Neutrale Linie, Gesäß fest, ruhig atmen.' },
  { name: 'Side Plank', muscle: 'Bauch', mode: 'time_sec', stepKg: 1, restSec: 60, tip: 'Hüfte hoch halten, pro Seite gleich lang.' },
  { name: 'Dead Bug', muscle: 'Bauch', stepKg: 1, restSec: 60, tip: 'Unterer Rücken bleibt die gesamte Zeit flach am Boden.' },
];

export function isBarbellExercise(ex) {
  const n = String(ex?.name || '').toLowerCase();
  if (/\b(lh|langhantel|barbell|close grip bench|overhead press|kreuzheben|romanian deadlift|rdl|kniebeugen)\b/i.test(n)) {
    return !/\b(kh|kurzhantel|maschine|kabel|boden)\b/i.test(n);
  }
  const hit = EXERCISE_LIBRARY.find(e => e.name.toLowerCase() === n);
  return Boolean(hit?.barbell);
}

/* Returns curated same-muscle swap candidates (excluding the current exercise) */
export function alternativesFor(ex, muscle) {
  const curName = String(ex?.name || '').toLowerCase();
  return EXERCISE_LIBRARY.filter(
    item => item.muscle === muscle && item.name.toLowerCase() !== curName
  );
}
