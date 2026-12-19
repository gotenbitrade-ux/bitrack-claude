// Pelacak trader perp Hyperliquid: catat posisi besar (>= perp_usd) beserta PnL-nya.
import { hlInfo } from './net.js';
import { now } from './db.js';
import { sendToAll, fmtUsd } from './telegram.js';

export const PERP_COINS = ['BTC', 'ETH', 'SOL', 'HYPE', 'XRP', 'DOGE', 'SUI', 'BNB'];
const PER_TICK = 6; // jumlah trader yang dicek posisinya tiap menit
const short = a => a.slice(0, 6) + '…' + a.slice(-4);

export async function perpTick(env, settings) {
  const minPos = settings.perp_usd;
  const candUsd = Math.min(100000, minPos);
  const t = now();

  // 1) kandidat trader dari trade besar terbaru
  const trades = await Promise.allSettled(PERP_COINS.map(coin => hlInfo({ type: 'recentTrades', coin })));
  const cands = new Set();
  for (const r of trades) {
    if (r.status !== 'fulfilled') continue;
    for (const x of r.value || []) {
      if (Number(x.px) * Number(x.sz) >= candUsd && x.users) x.users.forEach(u => cands.add(u.toLowerCase()));
    }
  }
  if (cands.size) {
    await env.DB.batch([...cands].map(u => env.DB.prepare(
      `INSERT INTO perp_traders (user, first_seen, checked_at, priority) VALUES (?, ?, 0, 1)
       ON CONFLICT(user) DO UPDATE SET priority = 1`
    ).bind(u, t)));
  }

  // 2) cek posisi: kandidat baru dulu, lalu yang punya posisi terbuka, lalu sisanya bergiliran
  const rows = (await env.DB.prepare(
    `SELECT user FROM perp_traders ORDER BY priority DESC, has_open DESC, checked_at ASC LIMIT ?`
  ).bind(PER_TICK).all()).results;
  const states = await Promise.allSettled(rows.map(r => hlInfo({ type: 'clearinghouseState', user: r.user })));

  const stmts = [];
  const opened = [];
  for (let i = 0; i < rows.length; i++) {
    const user = rows[i].user;
    const s = states[i];
    if (s.status !== 'fulfilled' || !s.value) continue;
    const open = (await env.DB.prepare(`SELECT id, coin, side FROM perp_positions WHERE user = ? AND status = 'open'`)
      .bind(user).all()).results;
    const openBy = Object.fromEntries(open.map(o => [o.coin, o]));
    const keep = new Set();
    for (const ap of s.value.assetPositions || []) {
      const p = ap.position || {};
      const size = Number(p.szi);
      if (!size) continue;
      const side = size > 0 ? 'LONG' : 'SHORT';
      const notional = Math.abs(Number(p.positionValue));
      const v = {
        size, entry: Number(p.entryPx), notional, mark: notional / Math.abs(size),
        lev: Number(p.leverage?.value) || null, liq: p.liquidationPx ? Number(p.liquidationPx) : null,
        margin: Number(p.marginUsed) || null, pnl: Number(p.unrealizedPnl) || 0,
      };
      const ex = openBy[p.coin];
      if (ex && ex.side === side) {
        keep.add(ex.id);
        stmts.push(env.DB.prepare(
          `UPDATE perp_positions SET size = ?, entry_px = ?, notional = ?, mark_px = ?, leverage = ?, liq_px = ?,
             margin = ?, upnl = ?, max_notional = MAX(max_notional, ?), updated_at = ? WHERE id = ?`
        ).bind(v.size, v.entry, v.notional, v.mark, v.lev, v.liq, v.margin, v.pnl, v.notional, t, ex.id));
        continue;
      }
      if (notional < minPos) continue;
      stmts.push(env.DB.prepare(
        `INSERT INTO perp_positions (user, coin, side, size, entry_px, notional, mark_px, leverage, liq_px, margin,
           upnl, max_notional, opened_at, updated_at, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`
      ).bind(user, p.coin, side, v.size, v.entry, v.notional, v.mark, v.lev, v.liq, v.margin, v.pnl, v.notional, t, t));
      opened.push({ user, coin: p.coin, side, ...v });
    }
    // posisi yang hilang (ditutup / berbalik arah) -> tutup dengan PnL terakhir
    for (const o of open) {
      if (!keep.has(o.id)) stmts.push(env.DB.prepare(
        `UPDATE perp_positions SET status = 'closed', closed_at = ? WHERE id = ?`).bind(t, o.id));
    }
    const stillOpen = keep.size + opened.filter(x => x.user === user).length;
    stmts.push(env.DB.prepare(
      `UPDATE perp_traders SET checked_at = ?, priority = 0, has_open = ?, account_value = ? WHERE user = ?`
    ).bind(t, stillOpen ? 1 : 0, Number(s.value.marginSummary?.accountValue) || null, user));
  }
  if (stmts.length) await env.DB.batch(stmts);

  // bersihkan trader lama yang tidak punya posisi besar (lebih dari 3 hari)
  if (t % 3600 < 60) {
    await env.DB.prepare(`DELETE FROM perp_traders WHERE has_open = 0 AND first_seen < ?`).bind(t - 3 * 86400).run();
  }

  if (opened.length && settings.perp_alert !== 0) {
    opened.sort((a, b) => b.notional - a.notional);
    const lines = opened.slice(0, 6).map(p =>
      `${p.side === 'LONG' ? '🟢' : '🔴'} <b>${p.coin} ${p.side} ${fmtUsd(p.notional)}</b>${p.lev ? ` · ${p.lev}x` : ''}\n` +
      `Entry ${fmtPx(p.entry)} · Liq ${p.liq ? fmtPx(p.liq) : '—'} · PnL ${fmtUsd(Math.abs(p.pnl))}${p.pnl < 0 ? ' rugi' : ''}\n` +
      `Trader: <a href="https://app.hyperliquid.xyz/explorer/address/${p.user}">${short(p.user)}</a>`);
    await sendToAll(env, '🎯 <b>POSISI PERP BESAR (Hyperliquid)</b>\n\n' + lines.join('\n\n'));
  }
  return { candidates: cands.size, checked: rows.length, opened: opened.length };
}

const fmtPx = v => (v >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 1 }) : Number(v.toPrecision(5)).toString());

// Data untuk halaman: posisi + PnL dihitung ulang dari harga mark terkini
export async function perpList(env, status, limit) {
  const rows = (await env.DB.prepare(
    `SELECT * FROM perp_positions WHERE status = ? ORDER BY ${status === 'open' ? 'notional DESC' : 'closed_at DESC'} LIMIT ?`
  ).bind(status, limit).all()).results;
  let mids = {};
  if (status === 'open' && rows.length) {
    try { mids = await hlInfo({ type: 'allMids' }); } catch {}
  }
  for (const r of rows) {
    const m = Number(mids[r.coin]);
    if (status === 'open' && m > 0) {
      r.mark_px = m;
      r.upnl = (m - r.entry_px) * r.size;
      r.notional = Math.abs(m * r.size);
      r.live = 1;
    }
    r.roe = r.margin ? r.upnl / r.margin : null;
  }
  return rows;
}
