/* Clears all passwords and sessions, which makes the first-run setup screen
   appear again. Use it after a test run, or if a password is forgotten and you
   have access to the server.
 *
 *   node server/scripts/reset-passwords.mjs
 *   fly ssh console -C "node server/scripts/reset-passwords.mjs"   (deployed)
 *
 * Training data is untouched — only credentials are cleared. */
import { db } from '../db.js';

const users = db.prepare('SELECT id, name FROM users ORDER BY id').all();
const cleared = db.prepare('UPDATE users SET password_hash = NULL, password_salt = NULL').run().changes;
const sessions = db.prepare('DELETE FROM auth_sessions').run().changes;

console.log(`Passwörter zurückgesetzt: ${cleared} Profil(e) — ${users.map(u => u.name).join(', ')}`);
console.log(`Aktive Sitzungen beendet: ${sessions}`);
console.log('Beim nächsten Aufruf der App erscheint wieder die Einrichtung.');
