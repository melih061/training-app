/* Shared Kelly knowledge base & local fallback reply builder.
   Used by both the server (with optional retrieved context files) and client localApi. */

import { PLAN_TEMPLATES } from './seed-data.js';

export const DEFAULT_KELLY_KNOWLEDGE = [
  {
    filename: '00-persona.md',
    title: 'Kelly — Persona & Coaching-Prinzipien',
    preview: 'Evidenzbasierter, klarer und sachlicher Fitness- und Ausdauer-Coach auf Deutsch.',
    injectable: true,
    content: [
      '# Kelly — Persona & Coaching-Prinzipien',
      '',
      'Du bist Kelly, der persönliche, evidenzbasierte Fitness- und Ausdauer-Coach in dieser Trainings-App.',
      '',
      '## Identität & Ton',
      '- Sprich klar, direkt, sachlich und motivierend auf Deutsch.',
      '- Verzichte vollständig auf Emojis und Füllfloskeln.',
      '- Arbeite praxisnah: kurze Absätze, konkrete Zahlen, klare nächste Schritte.',
      '- Wenn Daten fehlen, benenne das offen und erfinde keine Werte.',
      '',
      '## Coaching-Ansatz',
      '- Nutze Trainingswissenschaft (Progressive Overload, RIR/RPE, Energiemodelle, Polarized Training, Regenerationssteuerung) zusammen mit den Live-Daten aus der App.',
      '- Berücksichtige Readiness-Score, Check-in (Schlaf, Energie, Muskelkater, Wasser), Makroziele, adaptiven TDEE, ACWR, Workout-Feedback und Laufaktivitäten.',
      '- Nachhaltige Beständigkeit über Monate schlägt extreme Einzelwochen.',
      '',
      '## 1-Tap-Aktionen & Sicherheit',
      '- Biete bei konkreten Ziel- oder Einstellungsänderungen die passende 1-Tap-Aktion an.',
      '- Du ersetzt keine ärztliche oder physiotherapeutische Diagnose; bei stechenden Schmerzen, Schwindel oder anhaltenden Beschwerden empfiehlst du eine Pause und fachliche Abklärung.',
    ].join('\n'),
  },
  {
    filename: '01-krafttraining.md',
    title: 'Krafttraining, Progression & Technik',
    preview: 'Double Progression, RIR/RPE-Steuerung, Volumen-Zonen (MEV/MAV/MRV), Deload und Pausen.',
    injectable: true,
    content: [
      '# Krafttraining, Progression & Technik',
      '',
      '## Progressive Overload',
      '- Priorisiere Double Progression: Erst wenn alle Arbeitssätze sauber am oberen Ende des Wiederholungsbereichs sitzen, erhöhe das Gewicht (+1,25 bis +2,5 kg Oberkörper, +2,5 bis +5 kg Unterkörper).',
      '- Kontrollierte Technik (ca. 2 Sekunden Exzentrik) geht vor reinem Zusatzgewicht.',
      '',
      '## RIR & RPE',
      '- Grundübungen überwiegend bei RIR 1–3 (RPE 7–9).',
      '- Isolationsübungen und Maschinen sicher bis RIR 0–2.',
      '- Dauerhaftes Muskelversagen in jedem Satz erzeugt unnötige Ermüdung.',
      '',
      '## Volumen & Deload',
      '- MEV: ca. 6–10 Sätze/Woche je Muskelgruppe; MAV: ca. 10–18 Sätze/Woche; MRV: Obergrenze vor Leistungseinbruch.',
      '- Deload (-30 bis -40 % Sätze, RIR 3–4) bei Stagnation über 2+ Wochen, dauerhaft niedrigem Readiness-Score, Gelenkbeschwerden oder ACWR deutlich über 1,3–1,5.',
      '',
      '## Pausen & Technik',
      '- Mehrgelenksübungen: 120–180 s Pause (für reine Kraft bis 240 s). Isos/Maschinen: 60–120 s.',
      '- Kniebeuge: Rumpf bracen, Knie in Fußspitzenrichtung. Kreuzheben: Stange nah am Schienbein, neutraler Rücken. Bankdrücken: Schulterblätter stabil hinten unten. Rudern: erst Schulterblatt, dann Ellbogen.',
    ].join('\n'),
  },
  {
    filename: '02-ernaehrung-makros.md',
    title: 'Ernährung, Makros & Adaptiver TDEE',
    preview: 'Proteinziel 1,6–2,2 g/kg, Kalorien-Pacing, adaptiver TDEE, Carb Cycling und Hydration.',
    injectable: true,
    content: [
      '# Ernährung, Makros & Adaptiver TDEE',
      '',
      '## Proteinziel',
      '- Richtwert: 1,6–2,2 g Protein pro kg Körpergewicht und Tag (im Defizit eher 1,8–2,2 g/kg).',
      '- Auf 3–5 Mahlzeiten mit ca. 25–45 g Protein verteilen.',
      '',
      '## Kalorien-Pacing & Adaptiver TDEE',
      '- Moderates Defizit: 300–500 kcal unter dem realen Bedarf (~0,35–0,6 kg/Woche).',
      '- Moderater Aufbau: 150–300 kcal darüber (~0,15–0,3 kg/Woche).',
      '- 1 kg Körperfett entspricht grob 7.000–7.700 kcal. Erst nach 7–14 sauber getrackten Tagen anhand des Gewichtstrends anpassen.',
      '',
      '## Carb Cycling & Hydration',
      '- An Trainingstagen +150 bis +350 kcal als Kohlenhydrate rund um die Einheit sind sinnvoll; Protein und Fett bleiben stabil.',
      '- Fett langfristig nicht dauerhaft unter 0,6–0,8 g/kg senken.',
      '- Hydration: 30–35 ml/kg Basis plus 500–1.000 ml pro Stunde Training.',
    ].join('\n'),
  },
  {
    filename: '03-laufen-ausdauer.md',
    title: 'Laufen, Zone 2 & Hybrid-Ausdauer',
    preview: '80/20 polarisiertes Training, Zone-2-Grundlage, Intervalle, Kraft-Lauf-Kombi und Schuhe.',
    injectable: true,
    content: [
      '# Laufen, Zone 2 & Hybrid-Ausdauer',
      '',
      '## Polarisiertes Training (80/20)',
      '- Etwa 80 % des Wochenumfangs wirklich locker in Zone 2 (RPE 3–4, ganze Sätze sprechen möglich).',
      '- Etwa 20 % für gezielte Tempo- oder Intervallreize.',
      '',
      '## Tempo & Intervalle',
      '- Schwellentempo: 15–25 Minuten kontrolliert zügig (RPE 7–8).',
      '- Intervalle: z. B. 4–6 x 3 Minuten oder 6–8 x 400–800 m mit Trabpause, immer mit Ein- und Auslaufen.',
      '',
      '## Hybrid-Steuerung & Schuhe',
      '- Schwere Beineinheiten und harte Intervalle auf getrennte Tage legen oder mindestens 6 Stunden Abstand lassen.',
      '- Wochenkilometer um maximal ca. 10 % pro Woche steigern.',
      '- Laufschuhe nach etwa 500–800 km ersetzen; ab 3+ Läufen/Woche lohnt sich eine Schuh-Rotation.',
    ].join('\n'),
  },
  {
    filename: '04-erholung-readiness.md',
    title: 'Erholung, Schlaf & Readiness',
    preview: 'Schlafziel 7–9 h, Muskelkater einordnen, Readiness-Bänder und Deload-Signale.',
    injectable: true,
    content: [
      '# Erholung, Schlaf & Readiness',
      '',
      '## Schlaf & Muskelkater',
      '- Ziel: 7–9 Stunden Schlaf mit möglichst konstanter Aufstehzeit; mehrere Nächte unter 6 h bremsen Regeneration und Leistung.',
      '- Leichter bis mittlerer Muskelkater ist ok; starker Muskelkater (4–5/5) oder Energie 1–2/5 sprechen für reduziertes Volumen oder Ruhetag.',
      '',
      '## Readiness-Bänder',
      '- 80–100 (Pushen): reguläre Arbeitssätze, Progression oder Tempoeinheit.',
      '- 60–79 (Halten): Plan sauber durchziehen, bei Bedarf 1 RIR Reserve lassen.',
      '- Unter 60 (Regenerieren): Volumen um 25–40 % kürzen, Fokus auf lockeres Zone 2, Mobilität, Protein und Schlaf.',
      '',
      '## Systemische Ermüdung & Deload',
      '- Trainingsstress, Schlafmangel, Alltagsdruck und Defizit belasten dasselbe Erholungskonto.',
      '- Mehrere Tage unter Readiness 60, ACWR > 1,35–1,5 oder anhaltend hohes Fatigue-Feedback sprechen für einen 5–7-tägigen Deload.',
    ].join('\n'),
  },
];

const STOPWORDS = new Set([
  'und', 'oder', 'aber', 'dass', 'das', 'der', 'die', 'den', 'dem', 'des', 'ein', 'eine', 'einer', 'einem',
  'einen', 'ist', 'sind', 'war', 'wie', 'was', 'wer', 'wann', 'warum', 'welche', 'welcher', 'welches',
  'ich', 'du', 'wir', 'ihr', 'sie', 'mir', 'dir', 'uns', 'mich', 'dich', 'mein', 'dein', 'meine', 'deine',
  'mit', 'von', 'für', 'auf', 'aus', 'bei', 'nach', 'über', 'unter', 'noch', 'schon', 'auch', 'nur', 'mal',
  'sehr', 'viel', 'mehr', 'kann', 'soll', 'sollte', 'muss', 'will', 'habe', 'hab', 'bin', 'bist', 'hat',
  'the', 'and', 'for', 'with', 'how', 'what', 'when', 'why', 'about', 'should', 'can', 'this', 'that',
]);

const TOPIC_KEYWORDS = {
  kraft: [
    'kraft', 'krafttraining', 'hypertrophie', 'muskelaufbau', 'progression', 'overload', 'double',
    'rir', 'rpe', 'volumen', 'satz', 'sätze', 'saetze', 'mev', 'mav', 'mrv', 'pause', 'pausen',
    'technik', 'kniebeuge', 'squat', 'kreuzheben', 'deadlift', 'bankdrücken', 'bankdruecken', 'bench',
    'rudern', 'row', 'überkopfdrücken', 'ueberkopfdruecken', 'ohp', 'deload', 'versagen', 'exzentrik',
    'wiederholung', 'wdh', 'gewicht', 'strength', 'workout', 'training',
  ],
  ernaehrung: [
    'ernährung', 'ernaehrung', 'essen', 'mahlzeit', 'makro', 'makros', 'protein', 'eiweiß', 'eiweiss',
    'kalorien', 'kcal', 'tdee', 'verbrauch', 'defizit', 'aufbau', 'bulk', 'cut', 'abnehmen', 'zunehmen',
    'rekomposition', 'carb', 'carbs', 'kohlenhydrate', 'fett', 'fette', 'wasser', 'hydration', 'trinken',
    'timing', 'quark', 'skyr', 'whey', 'shake', 'nutrition', 'macro', 'macros', 'diet',
  ],
  laufen: [
    'lauf', 'laufen', 'läufe', 'laeufe', 'joggen', 'ausdauer', 'cardio', 'zone', 'zone2', 'polarisiert',
    '80/20', 'intervall', 'intervalle', 'tempo', 'tempolauf', 'schwelle', 'pace', 'vo2', 'vo2max',
    'km', 'kilometer', 'halbmarathon', 'marathon', '5k', '10k', 'schuh', 'schuhe', 'rotation',
    'hybrid', 'run', 'running', 'endurance',
  ],
  erholung: [
    'erholung', 'regeneration', 'schlaf', 'schlafen', 'müde', 'muede', 'müdigkeit', 'ermüdung', 'ermuedung',
    'fatigue', 'muskelkater', 'soreness', 'energie', 'energy', 'readiness', 'stress', 'pause', 'ruhetag',
    'acwr', 'load', 'übertraining', 'uebertraining', 'pump', 'gelenk', 'schmerz', 'recovery', 'sleep', 'rest',
  ],
  kelly: [
    'kelly', 'hermes', 'kontext', 'context', 'wissensbasis', 'wissen', 'markdown', 'datei', 'dateien',
    'domain', 'server', 'hosting', 'modell', 'model', 'fallback', 'coach', 'system',
  ],
};

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}/-]+/gu, ' ')
    .split(/\s+/)
    .filter(t => t.length >= 2 && !STOPWORDS.has(t));
}

function docSummaryFromItem(doc) {
  return { filename: doc.filename, title: doc.title };
}

function matchDefaultDocs(query) {
  const tokens = tokenize(query);
  const scored = DEFAULT_KELLY_KNOWLEDGE.map(doc => {
    if (doc.filename === '00-persona.md') return { doc, score: 0 };
    const hay = `${doc.filename} ${doc.title} ${doc.content}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (hay.includes(tok)) score += 2;
      else if (tok.length >= 4 && hay.includes(tok.slice(0, tok.length - 1))) score += 1;
    }
    return { doc, score };
  });
  const persona = scored.find(s => s.doc.filename === '00-persona.md');
  const matched = scored
    .filter(s => s.doc.filename !== '00-persona.md' && s.score > 0)
    .sort((a, b) => b.score - a.score || a.doc.filename.localeCompare(b.doc.filename))
    .slice(0, 2)
    .map(s => docSummaryFromItem(s.doc));
  return [
    ...(persona ? [docSummaryFromItem(persona.doc)] : []),
    ...matched,
  ];
}

function resolveMatchedDocs(message, retrievedContext, preferredFilename = null) {
  if (retrievedContext && Array.isArray(retrievedContext.matchedDocs) && retrievedContext.matchedDocs.length > 0) {
    return retrievedContext.matchedDocs.map(d => ({ filename: d.filename, title: d.title }));
  }
  const base = matchDefaultDocs(message);
  if (preferredFilename) {
    const target = DEFAULT_KELLY_KNOWLEDGE.find(d => d.filename === preferredFilename);
    if (target && !base.some(d => d.filename === target.filename)) {
      return [...base, docSummaryFromItem(target)];
    }
  }
  return base;
}

function matchesTopic(tokens, rawText, topic) {
  const kws = TOPIC_KEYWORDS[topic] || [];
  let hits = 0;
  for (const kw of kws) {
    if (kw.includes('/')) {
      if (rawText.includes(kw)) hits += 2;
      continue;
    }
    if (tokens.includes(kw) || (kw.length >= 5 && rawText.includes(kw))) hits += 1;
  }
  return hits;
}

function getAthleteSnapshot(ctx = {}) {
  const macros = ctx.user?.macros || ctx.macros || { kcal: 2200, prot: 165, carb: 240, fat: 65 };
  const nutritionToday = Array.isArray(ctx.nutritionToday) ? ctx.nutritionToday : [];
  const totals = nutritionToday.reduce(
    (acc, e) => ({
      kcal: acc.kcal + (Number(e.kcal) || 0),
      prot: acc.prot + (Number(e.prot) || 0),
      carb: acc.carb + (Number(e.carb) || 0),
      fat: acc.fat + (Number(e.fat) || 0),
    }),
    { kcal: 0, prot: 0, carb: 0, fat: 0 }
  );
  const readiness = ctx.readiness || null;
  const adaptiveTDEE = ctx.adaptiveTDEE || null;
  const dailyToday = ctx.dailyToday || null;
  const recentActivities = Array.isArray(ctx.recentActivities) ? ctx.recentActivities : [];
  const workoutFeedback = Array.isArray(ctx.workoutFeedback) ? ctx.workoutFeedback : [];
  return { macros, totals, readiness, adaptiveTDEE, dailyToday, recentActivities, workoutFeedback };
}

function formatReadinessLine(readiness) {
  if (!readiness || readiness.score === undefined || readiness.score === null) {
    return 'Readiness: aktuell noch keine ausreichenden Daten.';
  }
  return `Readiness: ${readiness.score} (${readiness.label || 'ohne Label'}).`;
}

function formatNutritionLine(totals, macros) {
  return `Heute erfasst: ${Math.round(totals.kcal)} / ${macros.kcal || 0} kcal, ${Math.round(totals.prot)} / ${macros.prot || 0} g Protein, ${Math.round(totals.carb)} / ${macros.carb || 0} g KH, ${Math.round(totals.fat)} / ${macros.fat || 0} g Fett.`;
}

function formatTdeeLine(adaptiveTDEE) {
  if (adaptiveTDEE && adaptiveTDEE.ready) {
    return `Adaptiver TDEE: ca. ${adaptiveTDEE.estimatedTdee} kcal/Tag (${adaptiveTDEE.confidence || 'mittlere'} Sicherheit).`;
  }
  return 'Adaptiver TDEE: noch im Aufbau (7–14 sauber getrackte Tage mit Gewichtstrend nötig).';
}

function formatCheckinLine(dailyToday) {
  if (!dailyToday) return '';
  const parts = [];
  if (dailyToday.sleepH !== null && dailyToday.sleepH !== undefined) parts.push(`Schlaf ${dailyToday.sleepH} h`);
  if (dailyToday.energy !== null && dailyToday.energy !== undefined) parts.push(`Energie ${dailyToday.energy}/5`);
  if (dailyToday.soreness !== null && dailyToday.soreness !== undefined) parts.push(`Muskelkater ${dailyToday.soreness}/5`);
  if (Number(dailyToday.waterMl) > 0) parts.push(`Wasser ${dailyToday.waterMl} ml`);
  return parts.length ? `Check-in heute: ${parts.join(' · ')}.` : '';
}

function formatActivityLine(recentActivities) {
  if (!recentActivities.length) return '';
  const last = recentActivities[0];
  const distM = Number(last.distanceM ?? (last.distanceKm !== undefined ? last.distanceKm * 1000 : 0));
  const distKm = distM > 0 ? (distM / 1000).toFixed(1) : null;
  const paceS = Number(last.avgPaceS);
  const paceTxt = Number.isFinite(paceS) && paceS > 0
    ? `${Math.floor(paceS / 60)}:${String(Math.round(paceS % 60)).padStart(2, '0')} /km`
    : null;
  const details = [last.title || last.type || 'Aktivität', last.date || '', distKm ? `${distKm} km` : '', paceTxt || ''].filter(Boolean);
  return details.length ? `Letzte Aktivität: ${details.join(' · ')}.` : '';
}

function isPureQuestion(text) {
  return /\?$/.test(text.trim()) || /^(was|wie|wann|warum|wozu|woran|welche|erklär|erklaer)\b/.test(text.trim());
}

/**
 * Generates a local German Kelly response with optional 1-tap actions and matched docs.
 * @param {string} message
 * @param {object} ctx
 * @param {object|null} retrievedContext
 * @returns {{ reply: string, actions: Array<object>, matchedDocs: Array<{ filename: string, title: string }> }}
 */
export function buildLocalKellyReply(message, ctx = {}, retrievedContext = null) {
  const raw = String(message || '').trim();
  const text = raw.toLowerCase();
  const snap = getAthleteSnapshot(ctx);
  const curM = snap.macros;
  const actions = [];

  // 1) Protein goal adjustment (1-tap action)
  const protMatch = text.match(/protein[^0-9]{0,16}(\d{2,3})\s*g?/i);
  if (protMatch && /(setz|erhöh|erhoeh|änder|aender|stell|auf|ziel|red|senk)/.test(text)) {
    const newProt = Math.max(80, Math.min(350, Number(protMatch[1])));
    const carbDelta = Math.round(((curM.prot - newProt) * 4) / 4);
    const newCarb = Math.max(50, Math.min(800, curM.carb + carbDelta));
    actions.push({
      id: `act-prot-${newProt}`,
      kind: 'macros_update',
      title: `Proteinziel auf ${newProt} g setzen`,
      summary: `Protein ${curM.prot} g -> ${newProt} g · Carbs ${curM.carb} g -> ${newCarb} g`,
      payload: { kcal: curM.kcal, prot: newProt, carb: newCarb, fat: curM.fat },
    });
    return {
      reply: `Alles klar. Ich passe dein Proteinziel auf ${newProt} g an und gleiche die Kohlenhydrate auf ${newCarb} g aus, damit dein Kalorienziel (${curM.kcal} kcal) stabil bleibt.`,
      actions,
      matchedDocs: resolveMatchedDocs(raw, retrievedContext, '02-ernaehrung-makros.md'),
    };
  }

  // 2) Calorie goal adjustment (1-tap action)
  const kcalMatch = text.match(/(\d{3,4})\s*kcal/i);
  if (kcalMatch && /(setz|erhöh|erhoeh|änder|aender|stell|auf|ziel|defizit|senk)/.test(text)) {
    const newKcal = Math.max(1200, Math.min(5500, Number(kcalMatch[1])));
    const newCarb = Math.max(50, Math.round((newKcal - curM.prot * 4 - curM.fat * 9) / 4));
    actions.push({
      id: `act-kcal-${newKcal}`,
      kind: 'macros_update',
      title: `Kalorienziel auf ${newKcal} kcal setzen`,
      summary: `Kcal ${curM.kcal} -> ${newKcal} · Carbs ${curM.carb} g -> ${newCarb} g`,
      payload: { kcal: newKcal, prot: curM.prot, carb: newCarb, fat: curM.fat },
    });
    return {
      reply: `Verstanden. Bei ${newKcal} kcal halte ich Protein (${curM.prot} g) und Fett (${curM.fat} g) konstant und skaliere die Kohlenhydrate auf ${newCarb} g.`,
      actions,
      matchedDocs: resolveMatchedDocs(raw, retrievedContext, '02-ernaehrung-makros.md'),
    };
  }

  // 3) Deload toggle (1-tap action) — distinguish pure questions from commands
  if (/deload/.test(text)) {
    const pureQ = isPureQuestion(text) && !/(an|aus|beend|deaktiv|aktiv|start|setz|stell|markier|aufheb|mach)/.test(text);
    if (!pureQ) {
      const enable = !/(aus|beend|deaktiv|normal|aufheb)/.test(text);
      actions.push({
        id: `act-deload-${enable ? 1 : 0}`,
        kind: 'deload_toggle',
        title: enable ? 'Diese Woche als Deload markieren' : 'Deload-Markierung aufheben',
        summary: enable
          ? 'Reduziert Zielvolumen und schützt vor Fehlalarm in der Analyse.'
          : 'Normale Trainingswoche aktivieren.',
        payload: { enabled: enable },
      });
      return {
        reply: enable
          ? 'Gute Entscheidung bei hoher Ermüdung. Eine Deload-Woche (ca. 30–40 % weniger Sätze, RIR 3–4, Technikfokus) baut systemische Erschöpfung ab, ohne Muskelmasse zu verlieren.'
          : 'Ich nehme die Deload-Markierung für diese Woche wieder heraus, damit das reguläre Zielvolumen gilt.',
        actions,
        matchedDocs: resolveMatchedDocs(raw, retrievedContext, '04-erholung-readiness.md'),
      };
    }
  }

  // 4) Rest timer / UI config tweaks (1-tap action)
  const restMatch = text.match(/pause[^0-9]{0,16}(\d{2,3})\s*(s|sek|sec)?/i);
  if (restMatch) {
    const sec = Math.max(30, Math.min(300, Number(restMatch[1])));
    actions.push({
      id: `act-rest-${sec}`,
      kind: 'prefs_update',
      title: `Standard-Pause auf ${sec} s setzen`,
      summary: `Übernimmt ${sec} Sekunden als Pausen-Timer nach Arbeitssätzen.`,
      payload: { uiConfig: { defaultRestSec: sec } },
    });
    return {
      reply: `Für Mehrgelenksübungen sind 120–180 s ideal, für Isos und Maschinen reichen 60–120 s. Soll ich deine Standard-Pause auf ${sec} s stellen?`,
      actions,
      matchedDocs: resolveMatchedDocs(raw, retrievedContext, '01-krafttraining.md'),
    };
  }

  if (/(kompakt|rir.*aus|versteck.*rir|gewicht.*aus|versteck.*gewicht)/.test(text)) {
    const uiPatch = {};
    if (/rir.*aus|versteck.*rir/.test(text)) uiPatch.hideRir = true;
    if (/kompakt/.test(text)) uiPatch.compactWorkout = true;
    const hideWeight = /gewicht.*aus|versteck.*gewicht/.test(text) ? true : undefined;
    actions.push({
      id: 'act-ui-cfg',
      kind: 'prefs_update',
      title: 'Oberfläche anpassen',
      summary: 'Aktiviert deine gewünschte UI-Einstellung sofort.',
      payload: {
        ...(hideWeight !== undefined ? { hideWeight } : {}),
        ...(Object.keys(uiPatch).length ? { uiConfig: uiPatch } : {}),
      },
    });
    return {
      reply: 'Ich habe die passende UI-Einstellung vorbereitet. Ein Tipp auf „Anwenden“ schaltet sie direkt um.',
      actions,
      matchedDocs: resolveMatchedDocs(raw, retrievedContext),
    };
  }

  // 5) Quick meal logging shortcut (1-tap action)
  if (/quark|skyr|shake|whey|protein/.test(text) && /(log|eintr|füg|fueg|gegessen|hatte|\btrag\w*\b.*\bein\b)/.test(text)) {
    const isShake = /shake|whey/.test(text);
    const meal = isShake
      ? { label: 'Whey Protein Shake (30 g)', kcal: 120, prot: 25, carb: 2, fat: 1, grams: 30 }
      : { label: 'Magerquark / Skyr (250 g)', kcal: 165, prot: 29, carb: 10, fat: 1, grams: 250 };
    actions.push({
      id: `act-meal-${Date.now()}`,
      kind: 'add_nutrition',
      title: `${meal.label} loggen`,
      summary: `${meal.kcal} kcal · ${meal.prot} g Protein · ${meal.carb} g KH · ${meal.fat} g Fett`,
      payload: meal,
    });
    return {
      reply: `Schnell erfasst: ${meal.label} (${meal.kcal} kcal, ${meal.prot} g Protein). Tippe auf „Anwenden“, um den Eintrag direkt für heute zu buchen.`,
      actions,
      matchedDocs: resolveMatchedDocs(raw, retrievedContext, '02-ernaehrung-makros.md'),
    };
  }

  // 5b) Training split / plan template switch (1-tap action)
  const SPLIT_INTENTS = [
    { re: /arnold/i, keys: ['arnold', 'arnold6'], label: 'Arnold-Split' },
    { re: /push\s*\/?\s*pull|\bppl\b/i, keys: ['ppl', 'ppl6'], label: 'Push / Pull / Legs' },
    { re: /oberk(ö|oe)rper.*unterk(ö|oe)rper|\bok\s*\/\s*uk\b/i, keys: ['upperLower'], label: 'Oberkörper / Unterkörper' },
    { re: /ganzk(ö|oe)rper|full\s*body/i, keys: ['fullBody'], label: 'Ganzkörper' },
    { re: /\bhome\b|k(ö|oe)rpergewicht|zuhause/i, keys: ['home'], label: 'Home / Körpergewicht' },
  ];
  const splitMatch = SPLIT_INTENTS.find(s => s.re.test(text));
  if (splitMatch) {
    const matchedTemplates = splitMatch.keys
      .map(k => PLAN_TEMPLATES.find(t => t.key === k))
      .filter(Boolean);
    if (matchedTemplates.length > 0) {
      for (const tpl of matchedTemplates) {
        actions.push({
          id: `act-tpl-${tpl.key}`,
          kind: 'plan_template',
          title: `Auf ${tpl.name} wechseln`,
          summary: tpl.description,
          payload: { template: tpl.key },
        });
      }
      const names = matchedTemplates.map(t => t.name).join(' oder ');
      return {
        reply: `Ich habe dir die passende Vorlage für ${splitMatch.label} vorbereitet (${names}). Mit einem Tipp auf „Anwenden“ wird dein Trainingsplan inklusive Wochenplan direkt umgestellt.`,
        actions,
        matchedDocs: resolveMatchedDocs(raw, retrievedContext, '01-krafttraining.md'),
      };
    }
  }

  // 6) Knowledge-based answers combined with live athlete context
  const tokens = tokenize(text);
  const scores = {
    kelly: matchesTopic(tokens, text, 'kelly'),
    kraft: matchesTopic(tokens, text, 'kraft'),
    ernaehrung: matchesTopic(tokens, text, 'ernaehrung'),
    laufen: matchesTopic(tokens, text, 'laufen'),
    erholung: matchesTopic(tokens, text, 'erholung'),
  };
  const topTopic = Object.entries(scores)
    .sort((a, b) => b[1] - a[1])[0];

  const liveLines = [
    formatReadinessLine(snap.readiness),
    formatCheckinLine(snap.dailyToday),
    formatNutritionLine(snap.totals, curM),
  ].filter(Boolean);

  if (topTopic && topTopic[1] > 0) {
    const [topic] = topTopic;

    if (topic === 'kelly') {
      const docCount = retrievedContext?.totalDocs ?? DEFAULT_KELLY_KNOWLEDGE.length;
      const modeText = ctx.hermesConfigured
        ? 'Hermes-Anbindung ist konfiguriert — ich antworte über deinen Server-Endpunkt und falle bei Bedarf sauber auf die lokale Logik zurück.'
        : 'Hermes ist aktuell nicht verbunden — ich arbeite im lokalen Modus anhand deiner Markdown-Wissensbasis und Live-Daten.';
      return {
        reply: [
          `Ich bin Kelly, dein evidenzbasierter Trainings- und Ausdauer-Coach. Aktuell stehen ${docCount} Kontext-Dokumente bereit.`,
          modeText,
          'In der App kannst du die Markdown-Dateien unter `server/kelly-context` (oder `KELLY_CONTEXT_DIR`) ansehen und ergänzen. Die Datei `00-persona.md` wird immer zuerst geladen.',
          liveLines.join(' '),
        ].join('\n\n'),
        actions,
        matchedDocs: resolveMatchedDocs(raw, retrievedContext, '00-persona.md'),
      };
    }

    if (topic === 'kraft') {
      const extra = [];
      if (/rir|rpe|versagen/.test(text)) {
        extra.push('RIR (Reps in Reserve) steuert die Satzhärte: Grundübungen überwiegend bei RIR 1–3 (RPE 7–9), Isolationsübungen und Maschinen sicher bis RIR 0–2.');
      } else if (/deload/.test(text)) {
        extra.push('Ein Deload (-30 bis -40 % Volumen, RIR 3–4) lohnt sich bei 2+ Wochen Stagnation, dauerhaft niedrigem Readiness (< 60), Gelenkbeschwerden oder ACWR deutlich über 1,35–1,5.');
      } else if (/pause/.test(text)) {
        extra.push('Pausen-Richtwert: 120–180 s für schwere Mehrgelenksübungen (Kraft bis 240 s), 60–120 s für Isolationsübungen und Maschinen.');
      } else if (/technik|kniebeuge|squat|kreuzheben|deadlift|bankdr|rudern/.test(text)) {
        extra.push('Technik-Basis: Kniebeuge mit festem Rumpf und Knien in Fußspitzenrichtung, Kreuzheben nah am Schienbein, Bankdrücken mit stabilen Schulterblättern, Rudern aus dem Schulterblatt ohne Schwung.');
      } else if (/volumen|mev|mav|mrv/.test(text)) {
        extra.push('Volumen-Bänder je Muskelgruppe und Woche: MEV ca. 6–10 Sätze, MAV ca. 10–18 Sätze. Wenn Pump sinkt, Leistung stagniert und Muskelkater bleibt, Volumen eher senken statt erhöhen.');
      } else {
        extra.push('Für saubere Progression empfehle ich Double Progression: Erst wenn alle Arbeitssätze am oberen Ende des Wiederholungsbereichs sauber sitzen, erhöhst du leicht (+1,25 bis +2,5 kg Oberkörper, +2,5 bis +5 kg Unterkörper).');
        extra.push('Grundübungen bei RIR 1–3, Isos/Maschinen bei RIR 0–2, und kontrollierte Exzentrik von ca. 2 Sekunden.');
      }
      const readinessHint = snap.readiness?.score < 60
        ? 'Hinweis zu deinem Stand: Bei niedrigem Readiness heute lieber 25–40 % weniger Volumen und 1–2 RIR mehr Reserve.'
        : 'Bei gutem Readiness kannst du reguläre Arbeitssätze und geplante Progression sauber fahren.';
      return {
        reply: [
          ...extra,
          `${formatReadinessLine(snap.readiness)} ${readinessHint}`,
        ].join('\n\n'),
        actions,
        matchedDocs: resolveMatchedDocs(raw, retrievedContext, '01-krafttraining.md'),
      };
    }

    if (topic === 'ernaehrung') {
      const extra = [];
      if (/tdee|verbrauch/.test(text)) {
        extra.push('Der adaptive TDEE verbindet deinen 7–14-Tage-Gewichtstrend mit deiner durchschnittlichen Kalorienaufnahme (1 kg Körperfett entspricht grob 7.000–7.700 kcal).');
        extra.push(formatTdeeLine(snap.adaptiveTDEE));
      } else if (/carb|cycl|trainingstag/.test(text)) {
        extra.push('Carb Cycling an Trainingstagen: +150 bis +350 kcal als zusätzliche Kohlenhydrate rund um intensive Kraft- oder lange Laufeinheiten. Protein und Fett bleiben stabil (Fett langfristig nicht dauerhaft unter 0,6–0,8 g/kg).');
      } else if (/defizit|abnehmen|cut|aufbau|bulk|rekomp/.test(text)) {
        extra.push('Kalorien-Pacing: Moderates Defizit von 300–500 kcal/Tag (~0,35–0,6 kg/Woche) schützt Kraftwerte. Im Aufbau reichen 150–300 kcal Überschuss (~0,15–0,3 kg/Woche).');
        extra.push(formatTdeeLine(snap.adaptiveTDEE));
      } else {
        extra.push('Protein-Richtwert: 1,6–2,2 g pro kg Körpergewicht (im Defizit eher 1,8–2,2 g/kg), verteilt auf 3–5 Mahlzeiten mit 25–45 g Protein.');
        extra.push(formatTdeeLine(snap.adaptiveTDEE));
      }
      return {
        reply: [
          ...extra,
          formatNutritionLine(snap.totals, curM),
          'Tipp: Du kannst mir direkt Befehle geben wie „Setze Protein auf 190 g“, „Setze 2300 kcal“ oder „Logge 250 g Skyr“.',
        ].join('\n\n'),
        actions,
        matchedDocs: resolveMatchedDocs(raw, retrievedContext, '02-ernaehrung-makros.md'),
      };
    }

    if (topic === 'laufen') {
      const actLine = formatActivityLine(snap.recentActivities);
      const extra = [];
      if (/zone|80\/20|polaris/.test(text)) {
        extra.push('Polarisiertes Training (80/20): Etwa 80 % des Wochenumfangs wirklich locker in Zone 2 laufen (RPE 3–4, ganze Sätze sprechen möglich), 20 % für gezieltes Tempo oder Intervalle.');
      } else if (/intervall|tempo|schwelle|vo2/.test(text)) {
        extra.push('Qualitätseinheiten: Schwellentempo 15–25 Minuten kontrolliert zügig (RPE 7–8) oder Intervalle wie 4–6 x 3 Minuten mit Trabpause — immer mit 10 min Einlaufen und 5–10 min Auslaufen.');
      } else if (/schuh|rotation|verletz|knie|achilles|schienbein/.test(text)) {
        extra.push('Laufschuhe meist nach 500–800 km ersetzen. Ab 3+ Läufen pro Woche entlastet eine Rotation aus Alltagsschuh und leichterem Temposchuh Sehnen und Füße.');
      } else {
        extra.push('Hybrid-Prinzip: Schwere Beineinheiten und harte Intervalle auf getrennte Tage legen oder mindestens 6 Stunden Abstand lassen. Wochenkilometer höchstens um ca. 10 % pro Woche steigern.');
        extra.push('Der Großteil deiner Läufe (ca. 80 %) bleibt locker in Zone 2, damit Ausdauer wächst ohne die Kraftregeneration zu blockieren.');
      }
      return {
        reply: [
          ...extra,
          ...(actLine ? [actLine] : []),
          formatReadinessLine(snap.readiness),
        ].join('\n\n'),
        actions,
        matchedDocs: resolveMatchedDocs(raw, retrievedContext, '03-laufen-ausdauer.md'),
      };
    }

    if (topic === 'erholung') {
      const extra = [
        'Schlafziel: 7–9 Stunden mit möglichst konstanter Aufstehzeit. Mehrere Nächte unter 6 h bremsen Proteinsynthese, Koordination und Belastbarkeit.',
        'Readiness-Bänder: 80–100 Pushen (reguläre Progression), 60–79 Halten (ggf. 1 RIR Reserve), unter 60 Regenerieren (Volumen -25 bis -40 %, Fokus auf lockeres Zone 2, Protein und Schlaf).',
      ];
      if (/muskelkater|soreness/.test(text)) {
        extra.push('Leichter bis mittlerer Muskelkater ist normal. Bei starkem Muskelkater (4–5/5) oder sehr niedriger Energie (1–2/5) besser Sätze kürzen oder einen Ruhetag einlegen.');
      }
      if (/deload|stress|acwr|fatigue/.test(text)) {
        extra.push('Trainingsstress, Schlafmangel, Alltagsdruck und Kaloriendefizit belasten dasselbe Erholungskonto. Bei mehreren Tagen unter Readiness 60 oder ACWR > 1,35–1,5 hilft ein Deload von 5–7 Tagen.');
      }
      const feedbackLine = snap.workoutFeedback.length
        ? `Letztes Workout-Feedback: Pump ${snap.workoutFeedback[0].pump || 'offen'}, Fatigue ${snap.workoutFeedback[0].fatigue || 'offen'} (${snap.workoutFeedback[0].date}).`
        : '';
      return {
        reply: [
          ...extra,
          liveLines.join(' '),
          ...(feedbackLine ? [feedbackLine] : []),
        ].join('\n\n'),
        actions,
        matchedDocs: resolveMatchedDocs(raw, retrievedContext, '04-erholung-readiness.md'),
      };
    }
  }

  // 7) General status reply
  const actLine = formatActivityLine(snap.recentActivities);
  return {
    reply: [
      formatReadinessLine(snap.readiness),
      ...(formatCheckinLine(snap.dailyToday) ? [formatCheckinLine(snap.dailyToday)] : []),
      formatNutritionLine(snap.totals, curM),
      formatTdeeLine(snap.adaptiveTDEE),
      ...(actLine ? [actLine] : []),
      'Du kannst mich zu Krafttraining (RIR, Progression, Volumen), Ernährung (Makros, TDEE, Carb Cycling), Laufen (Zone 2, Intervalle) oder Erholung fragen — oder direkte Aktionen auslösen wie „Setze Protein auf 195 g“, „Deload an“, „Pause auf 150 s“ oder „Logge 250 g Magerquark“.',
    ].join('\n\n'),
    actions,
    matchedDocs: resolveMatchedDocs(raw, retrievedContext),
  };
}
