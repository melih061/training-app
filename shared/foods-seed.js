/* Curated German nutrition staples (BLS / OpenNutriTracker per-100g averages).
   Enables instant offline food search, camera-AI deterministic macro mapping,
   and accurate student meal logging without external API latency. */

export const SEED_FOODS = [
  // Milchprodukte & Protein-Basis
  { id: 'bls-magerquark', name: 'Magerquark (Speisequark mager)', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 67, prot: 12.0, carb: 4.1, fat: 0.3, defaultG: 250, state: 'fertig', aliases: 'quark topfen' },
  { id: 'bls-skyr', name: 'Skyr natur', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 63, prot: 11.0, carb: 4.0, fat: 0.2, defaultG: 250, state: 'fertig', aliases: 'island joghurt' },
  { id: 'bls-huettenkaese', name: 'Hüttenkäse light', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 72, prot: 12.5, carb: 2.0, fat: 1.5, defaultG: 200, state: 'fertig', aliases: 'körniger frischkäse cottage' },
  { id: 'bls-griech-joghurt-2', name: 'Griechischer Joghurt 2 %', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 73, prot: 9.0, carb: 4.0, fat: 2.0, defaultG: 200, state: 'fertig', aliases: 'joghurt' },
  { id: 'bls-milch-15', name: 'Milch 1,5 % Fett', brand: 'BLS', category: 'Milchprodukte', source: 'bls', kcal: 47, prot: 3.4, carb: 4.8, fat: 1.5, defaultG: 250, state: 'fertig', aliases: 'kuhmilch' },
  { id: 'bls-hafermilch', name: 'Haferdrink ungesüßt', brand: 'BLS', category: 'Milchprodukte', source: 'bls', kcal: 42, prot: 1.0, carb: 6.5, fat: 1.2, defaultG: 250, state: 'fertig', aliases: 'hafermilch' },
  { id: 'bls-mozzarella-light', name: 'Mozzarella light', brand: 'BLS', category: 'Milchprodukte', source: 'bls', kcal: 157, prot: 19.0, carb: 1.0, fat: 8.5, defaultG: 125, state: 'fertig', aliases: 'käse' },
  { id: 'bls-feta-light', name: 'Feta / Hirtenkäse light', brand: 'BLS', category: 'Milchprodukte', source: 'bls', kcal: 185, prot: 16.5, carb: 1.0, fat: 12.5, defaultG: 100, state: 'fertig', aliases: 'schafskäse' },
  { id: 'bls-parmesan', name: 'Parmesan gerieben', brand: 'BLS', category: 'Milchprodukte', source: 'bls', kcal: 392, prot: 35.0, carb: 0.0, fat: 28.0, defaultG: 20, state: 'fertig', aliases: 'käse grana' },
  { id: 'bls-ei', name: 'Hühnerei (Größe M)', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 155, prot: 12.6, carb: 1.1, fat: 10.6, defaultG: 60, state: 'fertig', aliases: 'ei eier rührei spiegelei' },
  { id: 'bls-eiklar', name: 'Eiklar (flüssig)', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 49, prot: 10.9, carb: 0.7, fat: 0.2, defaultG: 150, state: 'fertig', aliases: 'eiweiß' },
  { id: 'bls-whey', name: 'Whey Protein Isolat', brand: 'Basis', category: 'Protein', source: 'bls', kcal: 375, prot: 84.0, carb: 4.0, fat: 2.0, defaultG: 30, state: 'fertig', aliases: 'proteinpulver shake eiweißpulver' },
  { id: 'bls-proteinriegel', name: 'Proteinriegel (Standard)', brand: 'Basis', category: 'Snack', source: 'bls', kcal: 345, prot: 33.0, carb: 30.0, fat: 10.0, defaultG: 60, state: 'fertig', aliases: 'bar riegel' },

  // Fleisch, Fisch & Pflanzliche Proteine
  { id: 'bls-haehnchen-roh', name: 'Hähnchenbrustfilet (roh)', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 110, prot: 23.0, carb: 0.0, fat: 1.8, defaultG: 200, state: 'roh', aliases: 'chicken huhn geflügel' },
  { id: 'bls-haehnchen-gebr', name: 'Hähnchenbrust (gebraten)', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 165, prot: 31.0, carb: 0.0, fat: 3.6, defaultG: 180, state: 'gekocht', aliases: 'chicken huhn geflügel' },
  { id: 'bls-putenbrust', name: 'Putenbrustfilet (roh)', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 106, prot: 24.0, carb: 0.0, fat: 1.0, defaultG: 200, state: 'roh', aliases: 'pute turkey' },
  { id: 'bls-rinderhack-mager', name: 'Rinderhackfleisch mager (5 %)', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 137, prot: 21.4, carb: 0.0, fat: 5.0, defaultG: 180, state: 'roh', aliases: 'hack beef rind' },
  { id: 'bls-rind-steak', name: 'Rindersteak / Hüftsteak (gebraten)', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 195, prot: 29.0, carb: 0.0, fat: 8.2, defaultG: 200, state: 'gekocht', aliases: 'steak rindfleisch' },
  { id: 'bls-lachs-gebr', name: 'Lachsfilet (gebraten)', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 208, prot: 20.4, carb: 0.0, fat: 13.4, defaultG: 150, state: 'gekocht', aliases: 'fisch salmon' },
  { id: 'bls-thunfisch', name: 'Thunfisch im eigenen Saft', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 108, prot: 25.0, carb: 0.0, fat: 0.9, defaultG: 150, state: 'fertig', aliases: 'dose fisch tuna' },
  { id: 'bls-garnelen', name: 'Garnelen (gegart)', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 99, prot: 24.0, carb: 0.2, fat: 0.3, defaultG: 150, state: 'gekocht', aliases: 'shrimps scampi' },
  { id: 'bls-tofu', name: 'Tofu natur', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 126, prot: 14.0, carb: 1.5, fat: 6.5, defaultG: 200, state: 'roh', aliases: 'soja vegan' },
  { id: 'bls-tofu-raeucher', name: 'Räuchertofu', brand: 'BLS', category: 'Protein', source: 'bls', kcal: 176, prot: 19.0, carb: 1.8, fat: 9.8, defaultG: 150, state: 'fertig', aliases: 'tofu vegan' },
  { id: 'bls-linsen-gek', name: 'Rote Linsen (gekocht)', brand: 'BLS', category: 'Kohlenhydrate', source: 'bls', kcal: 116, prot: 9.0, carb: 20.0, fat: 0.4, defaultG: 200, state: 'gekocht', aliases: 'hülsenfrüchte' },
  { id: 'bls-kichererbsen', name: 'Kichererbsen (gekocht / Dose)', brand: 'BLS', category: 'Kohlenhydrate', source: 'bls', kcal: 139, prot: 8.5, carb: 20.0, fat: 2.3, defaultG: 180, state: 'gekocht', aliases: 'hülsenfrüchte' },
  { id: 'bls-kidneybohnen', name: 'Kidneybohnen (Dose)', brand: 'BLS', category: 'Kohlenhydrate', source: 'bls', kcal: 105, prot: 7.5, carb: 15.0, fat: 0.6, defaultG: 180, state: 'gekocht', aliases: 'bohnen' },

  // Kohlenhydrate & Beilagen
  { id: 'bls-haferflocken', name: 'Haferflocken (zart)', brand: 'BLS', category: 'Kohlenhydrate', source: 'bls', kcal: 372, prot: 13.5, carb: 58.7, fat: 7.0, defaultG: 60, state: 'roh', aliases: 'oats porridge müsli' },
  { id: 'bls-basmati-roh', name: 'Basmatireis (roh)', brand: 'BLS', category: 'Kohlenhydrate', source: 'bls', kcal: 350, prot: 7.5, carb: 77.0, fat: 0.6, defaultG: 80, state: 'roh', aliases: 'reis rice' },
  { id: 'bls-basmati-gek', name: 'Basmatireis (gekocht)', brand: 'BLS', category: 'Kohlenhydrate', source: 'bls', kcal: 121, prot: 2.6, carb: 26.5, fat: 0.2, defaultG: 220, state: 'gekocht', aliases: 'reis rice jasmin' },
  { id: 'bls-vollkornnudeln-roh', name: 'Vollkornnudeln (roh)', brand: 'BLS', category: 'Kohlenhydrate', source: 'bls', kcal: 348, prot: 13.0, carb: 65.0, fat: 2.5, defaultG: 90, state: 'roh', aliases: 'pasta nudeln' },
  { id: 'bls-nudeln-gek', name: 'Pasta / Nudeln (gekocht)', brand: 'BLS', category: 'Kohlenhydrate', source: 'bls', kcal: 157, prot: 5.5, carb: 30.8, fat: 0.9, defaultG: 230, state: 'gekocht', aliases: 'spaghetti penne pasta' },
  { id: 'bls-kartoffel-gek', name: 'Kartoffeln (gekocht)', brand: 'BLS', category: 'Kohlenhydrate', source: 'bls', kcal: 77, prot: 2.0, carb: 17.0, fat: 0.1, defaultG: 300, state: 'gekocht', aliases: 'pellkartoffel salzkartoffel' },
  { id: 'bls-suesskartoffel', name: 'Süßkartoffel (gebacken)', brand: 'BLS', category: 'Kohlenhydrate', source: 'bls', kcal: 90, prot: 2.0, carb: 20.7, fat: 0.2, defaultG: 250, state: 'gekocht', aliases: 'sweet potato' },
  { id: 'bls-vollkornbrot', name: 'Vollkornbrot', brand: 'BLS', category: 'Kohlenhydrate', source: 'bls', kcal: 215, prot: 7.5, carb: 38.0, fat: 2.0, defaultG: 80, state: 'fertig', aliases: 'brot scheibe' },
  { id: 'bls-reiskuchen', name: 'Reiswaffeln', brand: 'BLS', category: 'Kohlenhydrate', source: 'bls', kcal: 382, prot: 7.5, carb: 81.0, fat: 2.8, defaultG: 30, state: 'fertig', aliases: 'snack' },
  { id: 'bls-wrap', name: 'Weizentortilla / Wrap', brand: 'BLS', category: 'Kohlenhydrate', source: 'bls', kcal: 304, prot: 8.5, carb: 52.0, fat: 6.2, defaultG: 62, state: 'fertig', aliases: 'tortilla' },
  { id: 'bls-quinoa-gek', name: 'Quinoa (gekocht)', brand: 'BLS', category: 'Kohlenhydrate', source: 'bls', kcal: 120, prot: 4.4, carb: 21.3, fat: 1.9, defaultG: 200, state: 'gekocht', aliases: 'bowl' },
  { id: 'bls-couscous-gek', name: 'Couscous (gekocht)', brand: 'BLS', category: 'Kohlenhydrate', source: 'bls', kcal: 112, prot: 3.8, carb: 23.2, fat: 0.2, defaultG: 200, state: 'gekocht', aliases: 'beilage' },

  // Obst & Gemüse
  { id: 'bls-banane', name: 'Banane', brand: 'BLS', category: 'Obst', source: 'bls', kcal: 89, prot: 1.1, carb: 22.8, fat: 0.3, defaultG: 120, state: 'roh', aliases: 'obst frucht' },
  { id: 'bls-apfel', name: 'Apfel', brand: 'BLS', category: 'Obst', source: 'bls', kcal: 52, prot: 0.3, carb: 13.8, fat: 0.2, defaultG: 150, state: 'roh', aliases: 'obst' },
  { id: 'bls-blaubeeren', name: 'Blaubeeren / Heidelbeeren', brand: 'BLS', category: 'Obst', source: 'bls', kcal: 57, prot: 0.7, carb: 14.5, fat: 0.3, defaultG: 100, state: 'roh', aliases: 'beeren berries' },
  { id: 'bls-erdbeeren', name: 'Erdbeeren', brand: 'BLS', category: 'Obst', source: 'bls', kcal: 32, prot: 0.7, carb: 7.7, fat: 0.3, defaultG: 150, state: 'roh', aliases: 'beeren' },
  { id: 'bls-brokkoli', name: 'Brokkoli (gedämpft)', brand: 'BLS', category: 'Gemüse', source: 'bls', kcal: 35, prot: 2.4, carb: 7.2, fat: 0.4, defaultG: 200, state: 'gekocht', aliases: 'gemüse broccoli' },
  { id: 'bls-spinat', name: 'Blattspinat', brand: 'BLS', category: 'Gemüse', source: 'bls', kcal: 23, prot: 2.9, carb: 3.6, fat: 0.4, defaultG: 150, state: 'roh', aliases: 'gemüse' },
  { id: 'bls-paprika', name: 'Paprika (rot)', brand: 'BLS', category: 'Gemüse', source: 'bls', kcal: 31, prot: 1.0, carb: 6.0, fat: 0.3, defaultG: 150, state: 'roh', aliases: 'gemüse' },
  { id: 'bls-gurke', name: 'Salatgurke', brand: 'BLS', category: 'Gemüse', source: 'bls', kcal: 15, prot: 0.7, carb: 3.6, fat: 0.1, defaultG: 150, state: 'roh', aliases: 'salat gemüse' },
  { id: 'bls-tomate', name: 'Tomaten', brand: 'BLS', category: 'Gemüse', source: 'bls', kcal: 18, prot: 0.9, carb: 3.9, fat: 0.2, defaultG: 150, state: 'roh', aliases: 'salat gemüse' },
  { id: 'bls-gemischter-salat', name: 'Gemischter Salat', brand: 'BLS', category: 'Gemüse', source: 'bls', kcal: 17, prot: 1.3, carb: 2.8, fat: 0.2, defaultG: 120, state: 'roh', aliases: 'salat grüner salat' },

  // Gesunde Fette, Öle & Saucen
  { id: 'bls-avocado', name: 'Avocado', brand: 'BLS', category: 'Fette', source: 'bls', kcal: 160, prot: 2.0, carb: 8.5, fat: 14.7, defaultG: 75, state: 'roh', aliases: 'guacamole fett' },
  { id: 'bls-olivenoel', name: 'Olivenöl', brand: 'BLS', category: 'Fette', source: 'bls', kcal: 884, prot: 0.0, carb: 0.0, fat: 100.0, defaultG: 10, state: 'fertig', aliases: 'öl bratöl' },
  { id: 'bls-butter', name: 'Butter', brand: 'BLS', category: 'Fette', source: 'bls', kcal: 741, prot: 0.7, carb: 0.6, fat: 83.0, defaultG: 10, state: 'fertig', aliases: 'fett' },
  { id: 'bls-erdnussbutter', name: 'Erdnussbutter (100 %)', brand: 'BLS', category: 'Fette', source: 'bls', kcal: 598, prot: 25.0, carb: 16.0, fat: 50.0, defaultG: 20, state: 'fertig', aliases: 'peanut butter erdnussmus' },
  { id: 'bls-mandeln', name: 'Mandeln', brand: 'BLS', category: 'Fette', source: 'bls', kcal: 579, prot: 21.0, carb: 22.0, fat: 50.0, defaultG: 25, state: 'roh', aliases: 'nüsse' },
  { id: 'bls-walnuesse', name: 'Walnüsse', brand: 'BLS', category: 'Fette', source: 'bls', kcal: 654, prot: 15.0, carb: 14.0, fat: 65.0, defaultG: 25, state: 'roh', aliases: 'nüsse' },
  { id: 'bls-honig', name: 'Honig', brand: 'BLS', category: 'Snack', source: 'bls', kcal: 304, prot: 0.3, carb: 82.0, fat: 0.0, defaultG: 15, state: 'fertig', aliases: 'süß' },
  { id: 'bls-tomatensauce', name: 'Tomatensauce / Passata', brand: 'BLS', category: 'Sauce', source: 'bls', kcal: 32, prot: 1.3, carb: 5.5, fat: 0.2, defaultG: 120, state: 'fertig', aliases: 'sauce pasta' },
  { id: 'bls-pesto', name: 'Pesto Verde', brand: 'BLS', category: 'Sauce', source: 'bls', kcal: 420, prot: 4.5, carb: 8.0, fat: 41.0, defaultG: 25, state: 'fertig', aliases: 'sauce' },
  { id: 'bls-doener-teller', name: 'Döner-Teller (Fleisch, Reis, Salat)', brand: 'Schätzung', category: 'Mahlzeit', source: 'bls', kcal: 175, prot: 11.5, carb: 15.5, fat: 7.2, defaultG: 480, state: 'fertig', aliases: 'döner kebab' },
  { id: 'bls-burger', name: 'Rindfleisch-Burger (hausgemacht)', brand: 'Schätzung', category: 'Mahlzeit', source: 'bls', kcal: 235, prot: 15.0, carb: 21.0, fat: 10.0, defaultG: 250, state: 'fertig', aliases: 'burger' },
];
