// HyperCore (Hyperliquid L1): trade besar + deposit/withdraw/transfer wallet tersimpan.
import { HL_TRADE_COINS } from './chains.js';
import { hlInfo } from './net.js';
import { now } from './db.js';

export async function scanHyperCore(env, prices, minUsd, perRun = 4) {
  const out = [];
  const errors = [];
  // 1) trade besar terbaru di pasar utama -> trader-nya disimpan sebagai whale
  const trades = await Promise.allSettled(HL_TRADE_COINS.map(coin => hlInfo({ type: 'recentTrades', coin })));
  trades.forEach((r, i) => {
    if (r.status !== 'fulfilled') { errors.push(HL_TRADE_COINS[i] + ': ' + r.reason?.message); return; }
    for (const t of r.value || []) {
      const usd = Number(t.px) * Number(t.sz);
      if (usd < minUsd || !t.users) continue;
      const realHash = t.hash && !/^0x0+$/.test(t.hash);
      out.push({
        chain: 'hype', kind: 'trade', hash: realHash ? t.hash : 'tid:' + t.tid, block: null,
        ts: Math.floor(t.time / 1000), from: t.users[1]?.toLowerCase(), to: t.users[0]?.toLowerCase(),
        asset: `${t.coin}-PERP ${t.side === 'B' ? 'BELI' : 'JUAL'}`, amount: Number(t.sz), usd,
      });
    }
  });

  // 2) pergerakan dana wallet Hyperliquid tersimpan (non-⭐; wallet ⭐ dipantau watch.js)
  const rows = (await env.DB.prepare(
    `SELECT address, cursor FROM wallets WHERE chain = 'hype' AND watch = 0 ORDER BY checked_at ASC LIMIT ?`
  ).bind(perRun).all()).results;
  const t0 = now();
  const res = await Promise.allSettled(rows.map(r => hlInfo({
    type: 'userNonFundingLedgerUpdates', user: r.address,
    startTime: r.cursor ? Number(r.cursor) + 1 : (t0 - 3600) * 1000,
  })));
  const updates = [];
  res.forEach((r, i) => {
    const w = rows[i].address;
    let maxTime = rows[i].cursor ? Number(rows[i].cursor) : t0 * 1000;
    if (r.status === 'fulfilled' && Array.isArray(r.value)) {
      for (const u of r.value) {
        maxTime = Math.max(maxTime, u.time);
        const d = u.delta || {};
        const usd = Math.abs(Number(d.usdcValue ?? d.usdc ?? 0));
        if (usd < minUsd) continue;
        let from = w, to = d.destination?.toLowerCase() || null, kind = 'transfer';
        if (d.type === 'deposit') { kind = 'deposit'; from = null; to = w; }
        else if (d.type === 'withdraw') { kind = 'withdraw'; from = w; to = null; }
        else if (d.user && d.user.toLowerCase() !== w) { from = d.user.toLowerCase(); to = w; }
        out.push({
          chain: 'hype', kind, hash: u.hash, block: null, ts: Math.floor(u.time / 1000), from, to,
          asset: d.token ? `${d.token} (HyperCore)` : 'USDC (HyperCore)',
          amount: Math.abs(Number(d.amount ?? d.usdc ?? 0)), usd,
        });
      }
    } else if (r.status === 'rejected') errors.push('ledger: ' + r.reason?.message);
    updates.push(env.DB.prepare(`UPDATE wallets SET cursor = ?, checked_at = ? WHERE chain = 'hype' AND address = ?`)
      .bind(String(maxTime), t0, w));
  });
  if (updates.length) await env.DB.batch(updates);
  return { checked: rows.length, transfers: out, errors };
}
