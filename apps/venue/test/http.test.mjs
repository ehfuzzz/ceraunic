import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, liveDirs } from '../server.js';

async function boot(options = { forecast: null }) {
  const server = createServer(options);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, body) => {
    const response = await fetch(base + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: response.status, type: response.headers.get('content-type'), body: await (path.startsWith('/api/') ? response.json() : response.text()) };
  };
  return { server, call, get: (path) => call('GET', path), post: (path, body) => call('POST', path, body ?? {}) };
}

const keys = (object) => Object.keys(object).sort();

test('HTTP: meta and markets, price, request -> accept -> advance -> settled, with the shapes in API.md', async () => {
  const { server, get, post } = await boot();
  try {
    assert.equal(server.address().address, '127.0.0.1');
    const state = (await get('/api/state')).body;
    assert.deepEqual([state.simDate, state.dataEnd], ['2025-11-10', '2026-10-31']);
    assert.deepEqual(keys(state.counts), ['contractsOpen', 'contractsTraded', 'fillable', 'marketWindows', 'markets', 'places', 'presets', 'velocity']);
    assert.deepEqual(keys(state.stats), ['fees', 'fillRate', 'matched', 'payouts', 'premium', 'quotes', 'requests', 'trades', 'vaultReturnPct']);
    assert.deepEqual(keys(state.ledgers), ['defaultFund', 'escrow', 'expected', 'makers', 'partners', 'total', 'treasury', 'vault', 'wallets']);

    const meta = (await get('/api/meta')).body;
    assert.deepEqual(keys(meta), ['families', 'features', 'makers', 'places', 'presets', 'readings', 'takerLimits', 'tiers', 'windowKinds']);
    assert.equal(meta.places.length, state.counts.places);
    assert.deepEqual(keys(meta.places[0]), ['code', 'country', 'forecast', 'hourly', 'id', 'lat', 'lon', 'name']);
    assert.equal(meta.presets.length, state.counts.presets);
    assert.deepEqual(keys(meta.presets[0]), ['code', 'days', 'end', 'hours', 'kind', 'label', 'preset', 'start', 'startHour']);
    assert.deepEqual(meta.windowKinds.map((k) => k.kind), ['day', 'week', 'month', 'season', 'custom', 'hours']);
    assert.deepEqual(Object.keys(meta.tiers), ['A', 'B', 'C']);
    for (const r of meta.readings) for (const key of ['id', 'label', 'unit', 'plain', 'family', 'measure', 'fillable', 'velocity', 'hours']) assert.ok(key in r, `${r.id}.${key}`);
    assert.ok(meta.readings.every((r) => meta.families.some((f) => f.id === r.family)));

    const list = (await get('/api/markets?family=rain&status=open&sort=id')).body;
    assert.equal(list.total, list.markets.length);
    assert.deepEqual(keys(list.markets[0]), ['id', 'interestCount', 'openInterest', 'placesTraded', 'reading', 'requests', 'status', 'tier', 'tierReason', 'trades', 'windows']);
    assert.ok(list.markets.some((m) => m.id === 'RAIN-1DMAX') && list.markets.every((m) => m.reading.family === 'rain'));
    assert.equal((await get('/api/markets')).body.total, state.counts.markets);

    const detail = (await get('/api/markets/RAIN?place=NYC&window=2025W47')).body;
    assert.deepEqual([detail.id, detail.place.code, detail.window.code], ['RAIN', 'NYC', '2025W47']);
    assert.ok(detail.lines.length >= 2 && detail.source.includes('NASA POWER') && detail.lineGrid.step === 1);
    for (const key of ['contractKey', 'place', 'line', 'unit', 'window', 'leadDays', 'status', 'chance', 'bid', 'ask', 'tier', 'tierReason', 'method', 'plain', 'vaultRoom']) assert.ok(key in detail.lines[0], key);
    const line = detail.lines.at(-1).line;
    const price = (await get(`/api/markets/RAIN/price?place=NYC&line=${line}&window=2025W47`)).body;
    assert.deepEqual([price.contractKey, price.status, price.method, price.leadDays], [`RAIN@NYC:${line}:2025W47`, 'open', 'H-2.0', 7]);
    assert.ok(price.history.length > 30 && price.totalYears === price.history.length);
    const custom = (await get('/api/markets/HEAT-JUMP/price?place=london&line=6&start=2025-12-02&days=20')).body;
    assert.deepEqual([custom.window.kind, custom.window.code, custom.tier], ['custom', '20251202D20', 'B']);

    // Hours: the hour blocks are presets, places say whether they have an hourly table, and an hour window is
    // priced and quoted from that table.
    assert.equal(meta.presets.filter((w) => w.kind === 'hours').length, 12);
    assert.deepEqual([meta.places.find((p) => p.id === 'newyork').hourly, meta.places.find((p) => p.id === 'london').hourly], [true, false]);
    const hourPrice = (await get('/api/markets/HEAT/price?place=NYC&line=12&start=2025-11-12T12&hours=6')).body;
    assert.deepEqual([hourPrice.contractKey, hourPrice.method, hourPrice.tier, hourPrice.window.kind, hourPrice.window.startHour, hourPrice.window.hours], ['HEAT@NYC:12:20251112H12x6', 'HH-2.0', 'B', 'hours', 12, 6]);
    assert.ok(hourPrice.chance > 0 && hourPrice.chance < 1 && hourPrice.plain.includes('hourly station table'));
    const hourRfq = await post('/api/rfq', { account: 'web-1', market: 'TEMP-3H', place: 'NYC', line: 4, window: { start: '2025-11-12T09', hours: 5 }, side: 'yes', size: 100 });
    assert.deepEqual([hourRfq.status, hourRfq.body.legs[0].contractKey, hourRfq.body.expiresIn, hourRfq.body.quotes[0].method], [200, 'TEMP-3H@NYC:4:20251112H09x5', 120, 'HH-2.0']);
    const refusedHours = await post('/api/rfq', { account: 'web-1', market: 'RAIN-1H', place: 'LON', line: 2, window: { code: '20251112H12x6' }, side: 'yes', size: 100 });
    assert.deepEqual([refusedHours.status, refusedHours.body.error], [409, 'no_fill_tier']);
    const wrongHours = await get('/api/markets/SNOW/price?place=NYC&line=5&window=20251112H12x6');
    assert.deepEqual([wrongHours.status, wrongHours.body.error], [400, 'bad_request']);

    assert.equal((await post('/api/faucet', { account: 'web-1' })).body.wallet, 10000);
    const second = await post('/api/faucet', { account: 'web-1' });
    assert.deepEqual([second.status, second.body.error], [409, 'locked']);

    const rfq = (await post('/api/rfq', { account: 'web-1', market: 'RAIN', place: 'NYC', line, window: { code: '2025W47' }, side: 'yes', size: 500, partner: 'app' })).body;
    assert.deepEqual(keys(rfq), ['closing', 'expiresIn', 'legs', 'quotes', 'requestId', 'status']);
    assert.equal(rfq.expiresIn, 120);
    assert.deepEqual(keys(rfq.legs[0]), ['contractKey', 'line', 'market', 'place', 'side', 'size', 'window']);
    for (const key of ['quoteId', 'requestId', 'maker', 'makerName', 'side', 'price', 'total', 'fee', 'maxSize', 'validUntil', 'closing', 'legs', 'strip', 'stripDiscount', 'parts', 'method', 'tier', 'matchedWith']) assert.ok(key in rfq.quotes[0], key);
    assert.ok(rfq.quotes[0].validUntil > Date.now());
    assert.equal((await get(`/api/rfq/${rfq.requestId}`)).body.status, 'open');
    const waiting = (await get('/api/maker/requests?maker=desk')).body.requests.find((r) => r.requestId === rfq.requestId);
    assert.deepEqual(keys(waiting), ['closing', 'expiresIn', 'houseQuote', 'legs', 'requestId']);

    const accepted = (await post(`/api/rfq/${rfq.requestId}/accept`, { quoteId: rfq.quotes[0].quoteId, size: 300 })).body;
    assert.deepEqual(keys(accepted), ['positions', 'wallet']);
    assert.deepEqual(keys(accepted.positions[0]), ['account', 'bundleId', 'closedOn', 'contractKey', 'cost', 'feePaid', 'id', 'line', 'maker', 'market', 'openedOn', 'partner', 'payout', 'place', 'pricePaid', 'side', 'size', 'status', 'value', 'window']);
    assert.deepEqual([accepted.positions[0].size, accepted.positions[0].status], [300, 'open']);
    const again = await post(`/api/rfq/${rfq.requestId}/accept`, { quoteId: rfq.quotes[0].quoteId });
    assert.deepEqual([again.status, again.body.error], [409, 'quote_used']);

    const advanced = (await post('/api/clock/advance', { days: 14 })).body;
    assert.deepEqual(keys(advanced), ['marginCalls', 'settled', 'simDate', 'stopped', 'voided', 'withdrawalsPaid']);
    assert.equal(advanced.simDate, '2025-11-24');
    const row = advanced.settled.find((r) => r.contractKey === rfq.legs[0].contractKey);
    assert.ok(typeof row.hit === 'boolean' && typeof row.value === 'number');
    assert.equal(row.paid, row.hit ? 300 : 0);

    const account = (await get('/api/accounts/web-1')).body;
    assert.deepEqual(keys(account), ['account', 'events', 'interest', 'positions', 'takerLimits', 'totals', 'vault', 'wallet']);
    assert.deepEqual([account.positions[0].status, account.positions[0].payout], ['settled', row.paid]);
    assert.equal(account.wallet, Math.round((accepted.wallet + row.paid) * 100) / 100);
    assert.deepEqual(keys(account.events[0]), ['simDate', 'text', 'type']);
    assert.ok(account.events.some((e) => e.type === 'settle'));
    assert.equal((await get(`/api/markets/RAIN/price?place=NYC&line=${line}&window=2025W47`)).body.status, 'settled');
    assert.equal((await get('/api/meta')).body.presets[0].code, '20251125', 'presets rolled with the clock');

    const activity = (await get('/api/activity?limit=500')).body;
    for (const type of ['faucet', 'request', 'quote', 'trade', 'settle', 'clock']) assert.ok(activity.events.some((e) => e.type === type), type);
    assert.equal(activity.total, activity.events.length);
    assert.ok(activity.events[0].seq > activity.events[1].seq);
    const page = (await get('/api/activity?limit=2&offset=1')).body;
    assert.deepEqual([page.total, page.events.map((e) => e.seq)], [activity.total, activity.events.slice(1, 3).map((e) => e.seq)]);
    assert.deepEqual((await get('/api/activity?type=trade')).body.total, 1);

    const vault = (await get('/api/vault')).body;
    assert.deepEqual([vault.history.length, vault.limits.length, vault.publicDeposits], [15, 8, false]);
    const ledgers = (await get('/api/state')).body.ledgers;
    assert.equal(ledgers.total, ledgers.expected);
  } finally {
    server.close();
  }
});

test('HTTP: bundles, interest and matching, maker desk, top-up, default fund, vault, errors, reset', async () => {
  const { server, get, post } = await boot();
  try {
    const expectError = async (promise, status, code) => {
      const response = await promise;
      assert.deepEqual([response.status, response.body.error], [status, code]);
      assert.ok(response.body.message.length > 10);
    };
    await expectError(get('/api/markets/NOPE'), 404, 'not_found');
    await expectError(get('/api/nothing'), 404, 'not_found');
    await expectError(get('/api/markets/RAIN/price?place=NYC&line=0.5&window=2025W47'), 400, 'bad_request');
    await expectError(post('/api/rfq', { account: 'x', market: 'NOPE', place: 'NYC', line: 5, window: { code: '2025W47' }, side: 'yes', size: 10 }), 404, 'not_found');
    await expectError(post('/api/rfq', { account: 'x', market: 'RAIN', place: 'NYC', line: 5, window: { code: '2025W47' }, side: 'maybe', size: 10 }), 400, 'bad_request');
    await expectError(post('/api/rfq', { account: 'x', market: 'RAIN', place: 'NYC', line: 5, window: { code: '2025W45' }, side: 'yes', size: 10 }), 409, 'closed_for_sale');
    await expectError(post('/api/rfq', { account: 'x', market: 'LIGHTNING-RATE', place: 'NYC', line: 5, window: { code: '2025W47' }, side: 'yes', size: 10 }), 409, 'no_fill_tier');
    await expectError(post('/api/clock/advance', { days: 0 }), 400, 'bad_request');
    for (const account of ['x', 'y']) await post('/api/faucet', { account });
    await expectError(post('/api/vault/deposit', { account: 'x', amount: 100 }), 403, 'not_allowed');
    await expectError(post('/api/vault/withdraw', { account: 'x', shares: 5 }), 402, 'insufficient_funds');

    // A bundle: four months of rain in Paris is a strip.
    const months = (await get('/api/meta')).body.presets.filter((w) => w.kind === 'month').slice(0, 4);
    const legs = months.map((w) => ({ market: 'RAIN', place: 'paris', line: 60, window: { code: w.code }, side: 'yes', size: 200 }));
    const bundle = (await post('/api/rfq', { account: 'x', legs })).body;
    const house = bundle.quotes.find((q) => q.maker === 'house');
    assert.deepEqual([bundle.legs.length, house.strip, house.side, house.price, house.legs.length], [4, true, null, null, 4]);
    assert.ok(house.stripDiscount > 0);
    await expectError(post(`/api/rfq/${bundle.requestId}/accept`, { quoteId: house.quoteId, size: 50 }), 400, 'bad_request');
    const filled = (await post(`/api/rfq/${bundle.requestId}/accept`, { quoteId: house.quoteId })).body;
    assert.equal(filled.positions.length, 4);
    assert.equal(new Set(filled.positions.map((p) => p.bundleId)).size, 1);

    // Interest and matching.
    const contract = { market: 'WIND', place: 'TYO', line: 40, window: { code: '2025W47' } };
    await expectError(post('/api/interest', { account: 'x', ...contract, window: { start: '2025-11-20', days: 3 }, side: 'yes', size: 100, limit: 0.3 }), 400, 'bad_request');
    const rested = (await post('/api/interest', { account: 'x', ...contract, side: 'yes', size: 300, limit: 0.3 })).body;
    assert.deepEqual(keys(rested.interest), ['account', 'contractKey', 'id', 'limit', 'line', 'market', 'place', 'postedOn', 'remaining', 'side', 'size', 'window']);
    assert.deepEqual(rested.matched, []);
    assert.equal((await get('/api/interest?market=WIND&window=2025W47')).body.interest.length, 1);
    assert.equal((await get('/api/interest?account=y')).body.interest.length, 0);
    assert.equal((await get('/api/markets/WIND')).body.interestCount, 1);
    const hit = (await post('/api/rfq', { account: 'y', ...contract, side: 'no', size: 100 })).body;
    const match = hit.quotes.find((q) => q.maker === 'match');
    assert.deepEqual([match.price, match.matchedWith], [0.7, rested.interest.id]);
    const matched = (await post(`/api/rfq/${hit.requestId}/accept`, { quoteId: match.quoteId })).body.positions[0];
    assert.deepEqual([matched.maker, matched.cost, matched.side], ['match', 70, 'no']);
    const crossed = (await post('/api/interest', { account: 'y', ...contract, side: 'no', size: 50, limit: 0.75 })).body;
    assert.deepEqual([crossed.matched.length, crossed.matched[0].cost, crossed.interest.remaining], [1, 35, 0]);
    assert.equal((await get('/api/accounts/x')).body.interest[0].remaining, 150);
    await expectError(post(`/api/interest/${rested.interest.id}/cancel`, { account: 'y' }), 403, 'not_owner');
    assert.deepEqual((await post(`/api/interest/${rested.interest.id}/cancel`, { account: 'x' })).body, { ok: true });
    // A match quote whose resting interest is gone.
    const stale = (await post('/api/interest', { account: 'x', ...contract, side: 'yes', size: 100, limit: 0.3 })).body.interest;
    const late = (await post('/api/rfq', { account: 'y', ...contract, side: 'no', size: 100 })).body;
    await post(`/api/interest/${stale.id}/cancel`, { account: 'x' });
    await expectError(post(`/api/rfq/${late.requestId}/accept`, { quoteId: late.quotes.find((q) => q.maker === 'match').quoteId }), 409, 'match_failed');
    assert.equal((await get('/api/state')).body.stats.matched, 150);

    // Vault.
    assert.deepEqual((await post('/api/vault/deposit', { account: 'investor-1', amount: 1000 })).body.wallet, 99000);
    const withdrawal = (await post('/api/vault/withdraw', { account: 'investor-1', shares: 400 })).body;
    assert.equal(withdrawal.claimableOn, '2025-11-14');

    // Maker desk, top-up, default fund.
    const maker = (await get('/api/maker/monsoonre')).body;
    assert.deepEqual(keys(maker).filter((k) => !['style', 'balance'].includes(k)), ['approved', 'callDueOn', 'collateral', 'defaultFundPaid', 'free', 'locked', 'maker', 'marginStatus', 'name', 'positions', 'required']);
    assert.deepEqual([maker.approved, maker.collateral, maker.required, maker.marginStatus, maker.defaultFundPaid], [true, 50000, 0, 'ok', 10000]);
    assert.deepEqual((await post('/api/maker/desk/topup', { amount: 500 })).body, { collateral: 25500, required: 0, marginStatus: 'ok' });
    await expectError(post('/api/maker/desk/topup', { amount: -5 }), 400, 'bad_request');
    await expectError(post('/api/maker/nobody/topup', { amount: 5 }), 404, 'not_found');
    assert.deepEqual((await get('/api/default-fund')).body, { balance: 10000, paidIn: [{ maker: 'monsoonre', amount: 10000 }], uses: [] });
    const rfq = (await post('/api/rfq', { account: 'x', market: 'RAIN', place: 'london', line: 40, window: { start: '2026-03-02', days: 14 }, side: 'no', size: 250 })).body;
    assert.equal(rfq.legs[0].contractKey, 'RAIN@LON:40:20260302D14');
    const quote = (await post('/api/maker/quote', { maker: 'desk', requestId: rfq.requestId, price: 0.4, maxSize: 250 })).body.quote;
    assert.equal(quote.maker, 'desk');
    const position = (await post(`/api/rfq/${rfq.requestId}/accept`, { quoteId: quote.quoteId })).body.positions[0];
    assert.equal((await get('/api/maker/desk')).body.locked, 150);
    const closing = (await post(`/api/positions/${position.id}/close`, { account: 'x' })).body;
    assert.ok(closing.requestId && Array.isArray(closing.quotes));
    await expectError(post(`/api/positions/${position.id}/close`, { account: 'y' }), 403, 'not_owner');

    const paid = (await post('/api/clock/advance', { days: 4 })).body.withdrawalsPaid;
    assert.deepEqual(paid.map((w) => [w.account, Math.round(w.amount)]), [['investor-1', 400]]);
    const ledgers = (await get('/api/state')).body.ledgers;
    assert.equal(ledgers.total, ledgers.expected);

    assert.deepEqual((await post('/api/reset')).body, { ok: true, simDate: '2025-11-10' });
    assert.equal((await get('/api/accounts/x')).body.wallet, 0);
    assert.equal((await get('/api/interest')).body.interest.length, 0);

    const page = await get('/');
    assert.equal(page.status, 200);
    assert.match(page.type, /text\/html/);
    assert.equal((await get('/../server.js')).status, 404);
  } finally {
    server.close();
  }
});

// The host lets the service write only under --cache, so the forecast cache must sit there too (2026-11-13: it sat
// in the read-only release folder, and every forecast load on the box failed).
test('live folders: with --cache, past weather and forecast runs both sit under it', () => {
  assert.deepEqual(liveDirs(['--mode', 'live', '--cache', '/data/cache'], '/app/var/'), { power: '/data/cache', geos: '/data/cache/geos' });
  assert.deepEqual(liveDirs(['--mode', 'live'], '/app/var/'), { power: '/app/var/cache/power', geos: '/app/var/cache/geos' });
});
