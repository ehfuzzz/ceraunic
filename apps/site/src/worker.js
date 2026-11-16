const MAX = { name: 120, email: 200, business: 160, businessType: 80, city: 80, otherCity: 120, peril: 10, trigger: 12, payout: 12, start: 10, end: 10, notes: 1000, estimate: 80 };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/request") return env.ASSETS.fetch(request);
    if (request.method !== "POST") return json({ error: "method" }, 405);
    let b;
    try { b = await request.json(); } catch { return json({ error: "bad body" }, 400); }
    if (b.website) return json({ ok: true }); // honeypot
    const clean = {};
    for (const [k, n] of Object.entries(MAX)) clean[k] = String(b[k] ?? "").trim().slice(0, n);
    if (!clean.name || !clean.business || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean.email)) return json({ error: "missing" }, 400);
    const now = new Date().toISOString();
    const key = `req:${now}:${crypto.randomUUID().slice(0, 8)}`;
    await env.REQUESTS.put(key, JSON.stringify({ ...clean, at: now, country: request.cf?.country ?? "" }));
    return json({ ok: true });
  },
};
