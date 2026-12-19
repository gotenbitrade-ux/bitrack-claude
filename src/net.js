// Helper jaringan: JSON-RPC (dengan batch + fallback antar-RPC) dan harga.
import { getState, setState, now } from './db.js';
import { HL_INFO } from './chains.js';

async function post(url, body, timeoutMs = 15000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': 'bitrack/1.0' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!r.ok) throw new Error(`HTTP ${r.status} dari ${new URL(url).host}`);
    return await r.json();
  } finally { clearTimeout(t); }
}

// Satu panggilan JSON-RPC, mencoba RPC cadangan bila gagal.
export async function rpc(urls, method, params = []) {
  let last;
  for (const u of urls) {
    try {
      const j = await post(u, { jsonrpc: '2.0', id: 1, method, params });
      if (j.error) throw new Error(`${method}: ${j.error.message || JSON.stringify(j.error)}`);
      return j.result;
    } catch (e) { last = e; }
  }
  throw last;
}

// Batch JSON-RPC: calls = [[method, params], ...]. Hasil berurutan; gagal per item -> {error}.
export async function rpcBatch(urls, calls) {
  if (!calls.length) return [];
  if (calls.length === 1) {
    try { return [await rpc(urls, calls[0][0], calls[0][1])]; } catch (e) { return [{ error: e.message }]; }
  }
  const out = new Array(calls.length).fill(null);
  for (const u of urls) {
    try {
      const body = calls.map(([method, params], i) => ({ jsonrpc: '2.0', id: i + 1, method, params }));
      const j = await post(u, body);
      if (!Array.isArray(j)) throw new Error(j?.error?.message || 'RPC tidak mendukung batch');
      for (const r of j) {
        const k = Number(r.id) - 1;
        if (k >= 0 && k < calls.length && !r.error && r.result !== undefined) out[k] = r.result;
      }
      if (out.every(x => x !== null)) return out;
    } catch {}
  }
  // Cadangan: item yang belum terjawab dipanggil satu per satu
  for (let i = 0; i < calls.length; i++) {
    if (out[i] !== null) continue;
    try { out[i] = await rpc(urls, calls[i][0], calls[i][1]); } catch (e) { out[i] = { error: e.message }; }
  }
  return out;
}

export async function hlInfo(body) {
  return post(HL_INFO, body);
}

// Harga USD. Sumber utama: Hyperliquid allMids (1 request untuk semua koin), cadangan: CoinGecko.
export async function getPrices(env, force = false) {
  const cached = await getState(env, 'prices');
  if (!force && cached && now() - cached.at < 300) return cached.p;
  const keys = ['BTC', 'ETH', 'SOL', 'HYPE', 'BNB'];
  const p = {};
  try {
    const m = await hlInfo({ type: 'allMids' });
    for (const k of keys) if (+m[k] > 0) p[k] = +m[k];
  } catch {}
  if (keys.some(k => !(p[k] > 0))) {
    try {
      const r = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,hyperliquid,binancecoin&vs_currencies=usd');
      const j = await r.json();
      const g = { BTC: j.bitcoin?.usd, ETH: j.ethereum?.usd, SOL: j.solana?.usd, HYPE: j.hyperliquid?.usd, BNB: j.binancecoin?.usd };
      for (const k of keys) if (!(p[k] > 0) && g[k] > 0) p[k] = g[k];
    } catch {}
  }
  for (const k of keys) if (!(p[k] > 0) && cached?.p?.[k] > 0) p[k] = cached.p[k];
  if (!(p.ETH > 0)) return cached?.p || null;
  p.USD = 1;
  await setState(env, 'prices', { at: now(), p });
  return p;
}
