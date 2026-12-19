// Helper database D1
import { MAJOR_ASSETS, STABLE_ASSETS, baseAsset, isExchange } from './chains.js';
export const now = () => Math.floor(Date.now() / 1000);

// Transfer SPOT yang bukan fokus (koin besar ETH/BNB/BTC & wrapped, stablecoin, atau melibatkan exchange).
// Transfer seperti ini tidak menyimpan wallet baru dan tidak dikirim ke Telegram. Trade perp tidak terkena.
export function isSpotNoise(t) {
  if (t.kind === 'trade') return false;
  const asset = baseAsset(t.asset);
  return MAJOR_ASSETS.has(asset) || STABLE_ASSETS.has(asset) || isExchange(t.from) || isExchange(t.to);
}

export async function getState(env, key, fallback = null) {
  const r = await env.DB.prepare('SELECT value FROM state WHERE key = ?').bind(key).first();
  if (!r) return fallback;
  try { return JSON.parse(r.value); } catch { return r.value; }
}

export async function setState(env, key, value) {
  await env.DB.prepare(
    'INSERT INTO state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).bind(key, JSON.stringify(value)).run();
}

export const DEFAULT_SETTINGS = {
  whale_usd: 100000,   // transfer >= ini: simpan wallet pengirim & penerima
  alert_usd: 500000,   // transfer >= ini: kirim notifikasi Telegram
  watch_usd: 1000,     // wallet ⭐: setiap pergerakan >= ini dikirim ke Telegram
  perp_usd: 500000,    // posisi perp Hyperliquid >= ini: dicatat di halaman Trader Perp
};

export async function getSettings(env) {
  const s = await getState(env, 'settings', {});
  return { ...DEFAULT_SETTINGS, ...(s || {}) };
}

// Simpan transfer besar + wallet yang terlibat. Mengembalikan transfer yang BARU (belum pernah tersimpan).
export async function saveTransfers(env, list) {
  const fresh = [];
  for (const t of list) {
    const r = await env.DB.prepare(
      `INSERT OR IGNORE INTO transfers (chain, tx_hash, block, ts, kind, from_addr, to_addr, asset, amount, usd)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`
    ).bind(t.chain, t.hash, t.block ?? null, t.ts, t.kind || 'transfer', t.from || null, t.to || null,
      t.asset, t.amount, t.usd).first();
    if (!r) continue;
    t.id = r.id;
    fresh.push(t);
  }
  if (!fresh.length) return fresh;

  const stmts = [];
  const upsert = env.DB.prepare(
    `INSERT INTO wallets (chain, address, source, first_seen, last_seen, max_usd, total_usd, tx_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)
     ON CONFLICT(chain, address) DO UPDATE SET
       last_seen = MAX(last_seen, excluded.last_seen),
       max_usd = MAX(max_usd, excluded.max_usd),
       total_usd = total_usd + excluded.total_usd,
       tx_count = tx_count + 1`
  );
  // Wallet yang sudah tersimpan (manual / ⭐) tetap diperbarui statistiknya
  const bump = env.DB.prepare(
    `UPDATE wallets SET last_seen = MAX(last_seen, ?), max_usd = MAX(max_usd, ?), total_usd = total_usd + ?,
       tx_count = tx_count + 1 WHERE chain = ? AND address = ?`
  );
  for (const t of fresh) {
    // Aturan ini hanya untuk transfer SPOT (bukan trade perp): wallet baru TIDAK disimpan bila
    // koinnya koin besar (ETH/BNB/BTC & versi wrapped) atau stablecoin, atau bila salah satu sisi
    // transfer adalah exchange (deposit / penarikan / exchange ke exchange). Trader perp selalu disimpan.
    const skipNew = isSpotNoise(t);
    for (const a of [t.from, t.to]) {
      if (!a || /^0x0+$/.test(a)) continue;
      if (skipNew) stmts.push(bump.bind(t.ts, t.usd, t.usd, t.chain, a));
      else stmts.push(upsert.bind(t.chain, a, t.kind === 'trade' ? 'trader' : 'auto', t.ts, t.ts, t.usd, t.usd));
    }
  }
  if (stmts.length) await env.DB.batch(stmts);
  return fresh;
}

export async function watchedSet(env, chain, addrs) {
  const uniq = [...new Set(addrs.filter(Boolean))];
  if (!uniq.length) return new Set();
  const q = `SELECT address FROM wallets WHERE chain = ? AND watch = 1 AND address IN (${uniq.map(() => '?').join(',')})`;
  const r = await env.DB.prepare(q).bind(chain, ...uniq).all();
  return new Set(r.results.map(x => x.address));
}

export async function saveRun(env, task, info) {
  await setState(env, 'run:' + task, { ...info, at: now() });
}
