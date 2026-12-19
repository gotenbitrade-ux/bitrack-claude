// Solana: (1) temukan whale dari pemegang USDC/USDT terbesar, (2) pantau transaksi wallet tersimpan.
import { SOL_RPC, SOL_MINTS } from './chains.js';
import { rpcBatch } from './net.js';
import { getState, setState, now } from './db.js';

export async function discoverSolana(env, prices, whaleUsd) {
  const last = await getState(env, 'sol:discover', 0);
  if (now() - last < 6 * 3600) return 0;
  const stableMints = Object.entries(SOL_MINTS).filter(([, m]) => m.price === 'USD').map(([k]) => k);
  const tops = await rpcBatch(SOL_RPC, stableMints.map(m => ['getTokenLargestAccounts', [m]]));
  if (tops.every(r => !r || r.error)) {
    // gagal (biasanya dibatasi RPC publik): coba lagi 30 menit lagi, bukan 6 jam
    await setState(env, 'sol:discover', now() - 6 * 3600 + 1800);
    return 'gagal: ' + String(tops[0]?.error || 'tanpa jawaban').slice(0, 120);
  }
  const accs = [];
  tops.forEach((r, i) => {
    for (const a of r?.value || []) {
      const usd = (a.uiAmount || 0) * (prices[SOL_MINTS[stableMints[i]].price] || 1);
      if (usd >= whaleUsd) accs.push({ ta: a.address, usd, sym: SOL_MINTS[stableMints[i]].symbol });
    }
  });
  if (!accs.length) { await setState(env, 'sol:discover', now()); return 0; }
  const [info] = await rpcBatch(SOL_RPC, [['getMultipleAccounts', [accs.map(a => a.ta), { encoding: 'jsonParsed' }]]]);
  const t = now();
  const stmts = [];
  (info?.value || []).forEach((v, i) => {
    const owner = v?.data?.parsed?.info?.owner;
    if (!owner) return;
    stmts.push(env.DB.prepare(
      `INSERT INTO wallets (chain, address, label, source, first_seen, last_seen, max_usd)
       VALUES ('sol', ?, ?, 'holder', ?, ?, ?)
       ON CONFLICT(chain, address) DO UPDATE SET max_usd = MAX(max_usd, excluded.max_usd),
         label = COALESCE(wallets.label, excluded.label)`
    ).bind(owner, `Top holder ${accs[i].sym}`, t, t, accs[i].usd));
  });
  if (stmts.length) await env.DB.batch(stmts);
  await setState(env, 'sol:discover', now());
  return stmts.length;
}

function analyze(tx, wallet, prices) {
  const keys = tx.transaction.message.accountKeys.map(k => (typeof k === 'string' ? k : k.pubkey));
  const pre = tx.meta.preBalances, post = tx.meta.postBalances;
  const res = [];
  const idx = keys.indexOf(wallet);
  if (idx >= 0) {
    const d = (post[idx] - pre[idx]) / 1e9;
    if (d !== 0) {
      // lawan transaksi: akun dengan perubahan SOL berlawanan terbesar
      let cp = null, best = 0;
      keys.forEach((k, j) => {
        const dj = (post[j] - pre[j]) / 1e9;
        if (j !== idx && Math.sign(dj) === -Math.sign(d) && Math.abs(dj) > best) { best = Math.abs(dj); cp = k; }
      });
      res.push({ asset: 'SOL', amount: Math.abs(d), usd: Math.abs(d) * prices.SOL, out: d < 0, cp });
    }
  }
  const bal = {};
  for (const [arr, sign] of [[tx.meta.preTokenBalances || [], -1], [tx.meta.postTokenBalances || [], 1]]) {
    for (const b of arr) {
      if (!SOL_MINTS[b.mint]) continue;
      const k = b.owner + '|' + b.mint;
      bal[k] = (bal[k] || 0) + sign * Number(b.uiTokenAmount.uiAmountString || 0);
    }
  }
  for (const [k, d] of Object.entries(bal)) {
    const [owner, mint] = k.split('|');
    if (owner !== wallet || d === 0) continue;
    let cp = null, best = 0;
    for (const [k2, d2] of Object.entries(bal)) {
      const [o2, m2] = k2.split('|');
      if (m2 === mint && o2 !== wallet && Math.sign(d2) === -Math.sign(d) && Math.abs(d2) > best) { best = Math.abs(d2); cp = o2; }
    }
    const m = SOL_MINTS[mint];
    res.push({ asset: m.symbol, amount: Math.abs(d), usd: Math.abs(d) * (prices[m.price] || 0), out: d < 0, cp });
  }
  return res;
}

export async function monitorSolana(env, prices, minUsd, perRun = 4) {
  const rows = (await env.DB.prepare(
    `SELECT address, cursor FROM wallets WHERE chain = 'sol' ORDER BY watch DESC, checked_at ASC LIMIT ?`
  ).bind(perRun).all()).results;
  if (!rows.length) return { checked: 0, transfers: [] };

  const sigs = await rpcBatch(SOL_RPC, rows.map(r => ['getSignaturesForAddress', [r.address, { limit: 5 }]]));
  const todo = [];
  const updates = [];
  const t = now();
  rows.forEach((r, i) => {
    const list = Array.isArray(sigs[i]) ? sigs[i].filter(s => !s.err) : [];
    const newest = list[0]?.signature || r.cursor;
    if (r.cursor) {
      for (const s of list) { if (s.signature === r.cursor) break; todo.push({ wallet: r.address, sig: s.signature }); }
    }
    updates.push(env.DB.prepare(`UPDATE wallets SET cursor = ?, checked_at = ? WHERE chain = 'sol' AND address = ?`)
      .bind(newest || null, t, r.address));
  });
  if (updates.length) await env.DB.batch(updates);

  const out = [];
  const picks = todo.slice(0, 8);
  if (picks.length) {
    const txs = await rpcBatch(SOL_RPC, picks.map(p => ['getTransaction', [p.sig, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }]]));
    txs.forEach((tx, i) => {
      if (!tx || tx.error || !tx.meta) return;
      for (const m of analyze(tx, picks[i].wallet, prices)) {
        if (m.usd < minUsd) continue;
        out.push({
          chain: 'sol', hash: picks[i].sig, block: tx.slot, ts: tx.blockTime || t,
          from: m.out ? picks[i].wallet : m.cp, to: m.out ? m.cp : picks[i].wallet,
          asset: m.asset, amount: m.amount, usd: m.usd,
        });
      }
    });
  }
  return { checked: rows.length, transfers: out };
}
