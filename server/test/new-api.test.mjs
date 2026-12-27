/* Integration tests for new API routes: Foods, Camera Analyze, GPS Activities,
   Hermes Bearer Tokens (incl. profile isolation), Proposals, and Coach Chat. */

import assert from 'node:assert/strict';
import { BASE, createThrowaway, signInFromEnv, skip } from './helpers.mjs';
import { buildDemoRoute } from '../../shared/gps.js';
import { buildCustomSplit } from '../../shared/seed-data.js';

let passed = 0;
let failed = 0;
async function test(label, fn) {
  try {
    await fn();
    console.log(`  ok   ${label}`);
    passed++;
  } catch (e) {
    console.log(`  FAIL ${label}: ${e.message}`);
    failed++;
  }
}

const auth = await signInFromEnv();
if (auth.skip) skip(auth.skip);

const { session: admin, authDisabled } = auth;
const { user: u1, session: s1 } = await createThrowaway(admin, 'FeatTest1', authDisabled);
const { user: u2, session: s2 } = await createThrowaway(admin, 'FeatTest2', authDisabled);

try {
  console.log('\n## foods & photo analyze');
  await test('search returns seeded German BLS staples offline', async () => {
    const r = await s1.call('GET', '/foods/search?q=quark&local=1');
    assert.equal(r.status, 200);
    assert.ok(r.json.items.some(f => f.name.toLowerCase().includes('magerquark')));
  });
  await test('create custom user food', async () => {
    const r = await s1.call('POST', `/users/${u1.id}/foods`, {
      name: 'Mein Test-Riegel', kcal: 360, prot: 30, carb: 28, fat: 11, defaultG: 60,
    });
    assert.equal(r.status, 201);
    assert.equal(r.json.food.source, 'custom');
  });
  await test('analyze-photo returns editable ingredients from hint', async () => {
    const r = await s1.call('POST', `/users/${u1.id}/nutrition/analyze-photo`, {
      hint: '200g Hähnchenbrust, 220g Reis', plateCm: 26,
    });
    assert.equal(r.status, 200);
    assert.ok(r.json.items.length >= 2);
  });

  console.log('\n## gps activities');
  let activityId;
  await test('saves GPS demo route & calculates stats + splits', async () => {
    const pts = buildDemoRoute(Date.now() - 26 * 60 * 1000);
    const r = await s1.call('POST', `/users/${u1.id}/activities`, {
      title: 'Test Rhein-Runde', type: 'run', points: pts,
    });
    assert.equal(r.status, 201);
    assert.ok(r.json.distanceKm > 3);
    assert.ok(r.json.splits.length >= 3);
    activityId = r.json.id;
  });
  await test('lists and fetches detail, then deletes activity', async () => {
    const list = await s1.call('GET', `/users/${u1.id}/activities`);
    assert.equal(list.status, 200);
    assert.ok(list.json.some(a => a.id === activityId));
    const detail = await s1.call('GET', `/users/${u1.id}/activities/${activityId}`);
    assert.equal(detail.status, 200);
    assert.ok(detail.json.points.length >= 10);
    const del = await s1.call('DELETE', `/users/${u1.id}/activities/${activityId}`);
    assert.equal(del.status, 200);
  });

  console.log('\n## saved routes, shoes & copy-yesterday');
  await test('saves, lists, and deletes planned map routes', async () => {
    const pts = buildDemoRoute(Date.now()).slice(0, 10);
    const created = await s1.call('POST', `/users/${u1.id}/routes`, { name: 'Rheinloop', points: pts });
    assert.equal(created.status, 201);
    assert.ok(created.json.distanceM > 100);
    const list = await s1.call('GET', `/users/${u1.id}/routes`);
    assert.equal(list.status, 200);
    assert.ok(list.json.some(x => x.id === created.json.id));
    const del = await s1.call('DELETE', `/users/${u1.id}/routes/${created.json.id}`);
    assert.equal(del.status, 200);
  });
  await test('creates shoe and auto-accumulates km from linked GPS run', async () => {
    const shoe = await s1.call('POST', `/users/${u1.id}/shoes`, { name: 'Pegasus 41', brand: 'Nike', maxKm: 600, initialKm: 20 });
    assert.equal(shoe.status, 201);
    assert.equal(shoe.json.isDefault, true);
    const pts = buildDemoRoute(Date.now() - 26 * 60 * 1000);
    const run = await s1.call('POST', `/users/${u1.id}/activities`, {
      title: 'Schuh-Testlauf', type: 'run', workoutType: 'tempo', shoeId: shoe.json.id, rpe: 7, notes: 'Locker gestartet', points: pts,
    });
    assert.equal(run.status, 201);
    assert.equal(run.json.shoeId, shoe.json.id);
    const shoesAfter = await s1.call('GET', `/users/${u1.id}/shoes`);
    const updated = shoesAfter.json.find(s => s.id === shoe.json.id);
    assert.ok(updated.loggedKm > 3 && updated.totalKm > 23, JSON.stringify(updated));
    await s1.call('DELETE', `/users/${u1.id}/activities/${run.json.id}`);
    await s1.call('DELETE', `/users/${u1.id}/shoes/${shoe.json.id}`);
  });
  await test('copies yesterday nutrition logs to today', async () => {
    const yDate = new Date(Date.now() - 86400000).toLocaleDateString('sv-SE');
    await s1.call('POST', `/users/${u1.id}/nutrition`, { date: yDate, mealKey: 'quick', label: 'Skyr Test', kcal: 160, prot: 28, carb: 10, fat: 1 });
    const copied = await s1.call('POST', `/users/${u1.id}/nutrition/copy-yesterday`, {});
    assert.equal(copied.status, 201);
    assert.ok(copied.json.copied >= 1 && copied.json.entries.some(e => e.label === 'Skyr Test'));
  });

  console.log('\n## strength set types (drop & failure)');
  await test('logs drop and failure sets and patches setType', async () => {
    const stateRes = await s1.call('GET', `/users/${u1.id}/state`);
    assert.equal(stateRes.status, 200);
    const day = stateRes.json.plan[0];
    const ex = day.exercises[0];
    const dropRes = await s1.call('POST', `/users/${u1.id}/logs`, {
      dayId: day.id, exerciseId: ex.id, kg: 50, reps: 12, setType: 'drop', rir: 1,
    });
    assert.equal(dropRes.status, 201);
    assert.equal(dropRes.json.sets.at(-1).setType, 'drop');
    const failRes = await s1.call('POST', `/users/${u1.id}/logs`, {
      dayId: day.id, exerciseId: ex.id, kg: 60, reps: 8, setType: 'failure', rir: 0,
    });
    assert.equal(failRes.status, 201);
    assert.equal(failRes.json.sets.at(-1).setType, 'failure');
    const patchRes = await s1.call('PATCH', `/users/${u1.id}/logs/${dropRes.json.id}`, { setType: 'working' });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.json.sets.find(s => s.id === dropRes.json.id)?.setType, 'working');
  });

  console.log('\n## split templates & custom split api');
  await test('switches template to arnold (3d) and ppl6 (6d) and saves custom 3x OK / 1x UK split', async () => {
    const arn = await s1.call('POST', `/users/${u1.id}/plan/template`, { template: 'arnold' });
    assert.equal(arn.status, 200);
    assert.equal(arn.json.plan.length, 3);

    const ppl6 = await s1.call('POST', `/users/${u1.id}/plan/template`, { template: 'ppl6' });
    assert.equal(ppl6.status, 200);
    assert.equal(ppl6.json.plan.length, 6);

    const custom = buildCustomSplit({ splitType: 'upperLower', upperCount: 3, lowerCount: 1 });
    const pRes = await s1.call('PUT', `/users/${u1.id}/plan`, { days: custom.days });
    assert.equal(pRes.status, 200);
    assert.equal(pRes.json.plan.length, 4);
    const wRes = await s1.call('PUT', `/users/${u1.id}/week`, { week: custom.week });
    assert.equal(wRes.status, 200);
    assert.equal(wRes.json.week.length, 7);
  });

  console.log('\n## hermes tokens, coach-context, proposals & chat');
  let tokenRaw, tokenId;
  await test('creates scoped Bearer token and reads coach-context', async () => {
    const t = await s1.call('POST', `/users/${u1.id}/tokens`, { name: 'Hermes Test' });
    assert.equal(t.status, 201);
    assert.ok(t.json.token.startsWith('ta_'));
    tokenRaw = t.json.token;
    tokenId = t.json.id;

    const ctxRes = await fetch(`${BASE}/users/${u1.id}/coach-context`, {
      headers: { authorization: `Bearer ${tokenRaw}` },
    });
    assert.equal(ctxRes.status, 200);
    const ctx = await ctxRes.json();
    assert.ok(ctx.readiness && typeof ctx.readiness.score === 'number');
    assert.equal(ctx.user.id, u1.id);
  });

  if (!authDisabled) {
    await test('enforces profile isolation with Bearer token (403 on other user)', async () => {
      const other = await fetch(`${BASE}/users/${u2.id}/coach-context`, {
        headers: { authorization: `Bearer ${tokenRaw}` },
      });
      assert.equal(other.status, 403);
    });
  }

  await test('creates, applies, and persists coach proposal', async () => {
    const prop = await fetch(`${BASE}/users/${u1.id}/proposals`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${tokenRaw}` },
      body: JSON.stringify({
        kind: 'macros_update',
        title: 'Protein auf 195 g erhöhen',
        rationale: 'Optimale Body Recomp Versorgung',
        payload: { kcal: 2250, prot: 195, carb: 220, fat: 65 },
      }),
    }).then(r => r.json());
    assert.equal(prop.status, 'pending');

    const apply = await s1.call('POST', `/users/${u1.id}/proposals/${prop.id}/apply`);
    assert.equal(apply.status, 200);
    assert.equal(apply.json.result.macros.prot, 195);
  });

  await test('coach chat parses instructions and returns actionable cards', async () => {
    const chat = await s1.call('POST', `/users/${u1.id}/coach/chat`, { message: 'Setze Protein auf 185 g' });
    assert.equal(chat.status, 200);
    assert.ok(Array.isArray(chat.json.actions) && chat.json.actions.length >= 1);
    assert.equal(chat.json.actions[0].kind, 'macros_update');
  });

  await test('revoking Bearer token invalidates future access', async () => {
    const rev = await s1.call('DELETE', `/users/${u1.id}/tokens/${tokenId}`);
    assert.equal(rev.status, 200);
    if (!authDisabled) {
      const denied = await fetch(`${BASE}/users/${u1.id}/coach-context`, {
        headers: { authorization: `Bearer ${tokenRaw}` },
      });
      assert.equal(denied.status, 401);
    }
  });
} finally {
  await admin.call('DELETE', `/users/${u1.id}`).catch(() => {});
  await admin.call('DELETE', `/users/${u2.id}`).catch(() => {});
  // Suppress unused warning when authDisabled
  void s2;
}

console.log(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
