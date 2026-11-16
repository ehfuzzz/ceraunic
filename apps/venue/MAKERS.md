# Quoting on the Ceraunic testnet as a market maker

Testnet only. Test tokens (tUSDC) have no value. Nothing here is real money, and nothing you do here is a trade in any real market.

## How it works

1. A business or a visitor asks for a price on a weather contract: a place, a weather type, dates, a line and a side. That is a **request**.
2. The house quotes every request from past weather. You may quote too. The buyer takes the best price.
3. If your quote is taken, you lock the payout less the price you received. An official weather reading settles it after the window ends.

Full API: `API.md` (version 4.4 has the maker part).

## Getting in

The owner gives you a maker id and a **key**, a 64-digit hex string, by a private channel. The key is shown once and only its hash is stored, so a lost key means a new one. Your starting collateral is set when you are admitted.

## The loop

```js
// node maker.mjs  (Node 22, no packages)
const BASE = 'https://testnet.ceraunic.com';
const MAKER = 'acme';                 // your id
const KEY = process.env.MAKER_KEY;    // your key, never in code

async function api(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'content-type': 'application/json', ...(method === 'POST' ? { authorization: `Maker ${KEY}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${res.status} ${json.error}: ${json.message}`);
  return json;
}

// Your own pricing goes here. Return null to pass. This one shades the house by a cent on single legs.
function myPrice(request) {
  if (request.legs.length !== 1 || request.closing || !request.houseQuote) return null;
  return Math.round((request.houseQuote.price - 0.01) * 1000) / 1000;
}

const quoted = new Set();
for (;;) {
  const { requests } = await api('GET', `/api/maker/requests?maker=${MAKER}`);
  for (const r of requests) {
    if (quoted.has(r.requestId) || r.expiresIn < 5) continue;
    const price = myPrice(r);
    if (price === null || price <= 0.01) continue;
    try {
      await api('POST', '/api/maker/quote', { maker: MAKER, requestId: r.requestId, price, maxSize: r.legs[0].size });
      quoted.add(r.requestId);
    } catch (e) { console.log(r.requestId, e.message); }
  }
  console.log(await api('GET', `/api/maker/${MAKER}`).then((m) => `free ${m.free}, locked ${m.locked}`));
  await new Promise((done) => setTimeout(done, 10000)); // the visitor limit is 600 calls an hour
}
```

## Rules to know

- **Full collateral.** Each fill locks payout minus price. A quote you cannot cover is refused.
- **Quotes are firm** until the request expires (`expiresIn`, 600 s for dates far out, 120 s close in).
- **Your key quotes for your id only.** Top-ups are closed on the public testnet; ask the owner for more collateral.
- **Settlement** uses NASA POWER grid data for the cell, after the source publishes it, a few days after the window. A contract with no reading by then is void, and everyone gets back what they paid.
- **Limits per visitor** apply to makers too: 600 calls an hour. Poll every 10 seconds or slower.

## What to send back

What you would need to quote for real: settlement source, size, collateral terms, data feeds, which contracts. That feedback is the point of the testnet.
