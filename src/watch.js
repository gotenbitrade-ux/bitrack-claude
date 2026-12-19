// Pemantau wallet bertanda ⭐ (Wallet Tersimpan): SETIAP pergerakan dikirim ke Telegram.
// Berjalan tiap menit. Sumber gratis:
//  - EVM (Ethereum / BNB): eth_getLogs Transfer yang difilter ke alamat wallet (semua token ERC-20)
//    + eth_getBalance untuk perubahan koin native.
//  - Hyperliquid (HyperCore): userFillsByTime (trade spot & perp) + userNonFundingLedgerUpdates
//    (deposit / withdraw / transfer).
import { EVM_CHAINS, TRANSFER_TOPIC, CHAIN_INFO } from './chains.js';
import { rpc, rpcBatch, hlInfo } from './net.js';
import { getState, setState, now } from './db.js';
import { sendToAll, fmtUsd } from './telegram.js';

export const WATCH_CHAINS = ['eth', 'bnb', 'hype'];
const EVM_WATCH = ['eth', 'bnb'];
const MAX_BLOCKS = { eth: 150, bnb: 600 };   // batas mundur bila lama tidak dicek (~30 menit)
const HL_PER_TICK = 3;                       // wallet Hyperliquid yang dicek per menit
const SITE = 'https://bitrack.space';

const hex = n => '0x' + n.toString(16);
const pad = a => '0x' + a.slice(2).padStart(64, '0');
const fromTopic = t => '0x' + t.slice(-40).toLowerCase();
const short = a => (a ? a.slice(0, 6) + '…' + a.slice(-4) : '—');
const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const fnum = v => {
  const a = Math.abs(v);
  return Number(a >= 1000 ? a.toFixed(0) : a >= 1 ? a.toFixed(2) : a.toPrecision(4)).toLocaleString('en-US');
};
function toAmount(raw, decimals) {
  const big = BigInt(raw === '0x' ? 0 : raw);
  const d = 10n ** BigInt(decimals);
  return Number(big / d) + Number(big % d) / Number(d);
}
function decodeString(h) {
  if (!h || h === '0x') return null;
  const b = h.slice(2);
  try {
    if (b.length >= 128) {
      const len = parseInt(b.slice(64, 128), 16);
      const bytes = b.slice(128, 128 + len * 2);
      return decodeURIComponent(bytes.replace(/(..)/g, '%$1')).replace(/[^\x20-\x7e]/g, '').slice(0, 16) || null;
    }
    return decodeURIComponent(b.replace(/(00)+$/, '').replace(/(..)/g, '%$1')).replace(/[^\x20-\x7e]/g, '').slice(0, 16) || null;
  } catch { return null; }
}

async function watchedWallets(env, chain) {
  return (await env.DB.prepare(
    'SELECT address, label FROM wallets WHERE chain = ? AND watch = 1 ORDER BY checked_at ASC'
  ).bind(chain).all()).results;
}

// Info token (simbol, desimal) + harga, disimpan di state agar tidak dipanggil berulang.
async function tokenInfo(env, key, cfg, addrs, prices) {
  const cache = (await getState(env, 'tok:' + key, {})) || {};
  for (const t of cfg.tokens) cache[t.address] = { s: t.symbol, d: t.decimals, p: t.price };
  const missing = addrs.filter(a => !cache[a]).slice(0, 8);
  if (missing.length) {
    const calls = missing.flatMap(a => [
      ['eth_call', [{ to: a, data: '0x95d89b41' }, 'latest']],
      ['eth_call', [{ to: a, data: '0x313ce567' }, 'latest']],
    ]);
    const res = await rpcBatch(cfg.rpc, calls);
    missing.forEach((a, i) => {
      const sym = typeof res[2 * i] === 'string' ? decodeString(res[2 * i]) : null;
      const dec = typeof res[2 * i + 1] === 'string' && res[2 * i + 1] !== '0x' ? parseInt(res[2 * i + 1], 16) : null;
      cache[a] = { s: sym || short(a), d: Number.isFinite(dec) && dec <= 36 ? dec : 18 };
    });
  }
  // Harga token lain dari CoinGecko (gratis), disegarkan tiap 10 menit
  const platform = key === 'eth' ? 'ethereum' : 'binance-smart-chain';
  const t = now();
  const stale = addrs.filter(a => cache[a] && !cache[a].p && (!cache[a].pt || t - cache[a].pt > 600)).slice(0, 20);
  if (stale.length) {
    try {
      const r = await fetch('https://api.coingecko.com/api/v3/simple/token_price/' + platform + '?contract_addresses=' + stale.join(',') + '&vs_currencies=usd');
      if (r.ok) {
        const j = await r.json();
        for (const a of stale) { cache[a].usd = j[a]?.usd || 0; cache[a].pt = t; }
      }
    } catch {}
  }
  await setState(env, 'tok:' + key, cache);
  const price = a => (cache[a]?.p ? prices[cache[a].p] || 0 : cache[a]?.usd || 0);
  return { cache, price };
}

async function watchEvm(env, key, prices, minUsd) {
  const cfg = EVM_CHAINS[key];
  const wallets = await watchedWallets(env, key);
  if (!wallets.length) return { wallets: 0, events: [] };
  const W = new Map(wallets.map(w => [w.address, w]));
  const addrs = [...W.keys()];
  const latest = parseInt(await rpc(cfg.rpc, 'eth_blockNumber'), 16);
  const cursor = await getState(env, 'wcursor:' + key);
  const from = cursor ? Math.max(cursor + 1, latest - MAX_BLOCKS[key]) : latest;
  const events = [];
  const errors = [];

  const calls = [];
  if (from <= latest) {
    const range = { fromBlock: hex(from), toBlock: hex(latest) };
    calls.push(['eth_getLogs', [{ ...range, topics: [TRANSFER_TOPIC, addrs.map(pad)] }]]);
    calls.push(['eth_getLogs', [{ ...range, topics: [TRANSFER_TOPIC, null, addrs.map(pad)] }]]);
  }
  for (const a of addrs) calls.push(['eth_getBalance', [a, 'latest']]);
  const res = await rpcBatch(cfg.rpc, calls);
  let i = 0;
  const logs = [];
  if (from <= latest) {
    for (const r of [res[i++], res[i++]]) {
      if (Array.isArray(r)) logs.push(...r);
      else if (r?.error) errors.push('logs: ' + r.error);
    }
  }

  // --- token ERC-20: kelompokkan per (wallet, transaksi)
  const seen = new Set();
  const groups = new Map();
  for (const l of logs) {
    if (l.topics?.length < 3 || !l.data) continue;
    const id = l.transactionHash + ':' + l.logIndex;
    if (seen.has(id)) continue;
    seen.add(id);
    const tok = l.address.toLowerCase();
    const f = fromTopic(l.topics[1]), t = fromTopic(l.topics[2]);
    for (const [w, dir] of [[f, -1], [t, 1]]) {
      if (!W.has(w) || f === t) continue;
      const k = w + ':' + l.transactionHash;
      if (!groups.has(k)) groups.set(k, { wallet: w, hash: l.transactionHash, block: parseInt(l.blockNumber, 16), legs: [] });
      groups.get(k).legs.push({ tok, raw: l.data, dir, other: dir < 0 ? t : f });
    }
  }
  if (groups.size) {
    const toks = [...new Set([...groups.values()].flatMap(g => g.legs.map(x => x.tok)))];
    const { cache, price } = await tokenInfo(env, key, cfg, toks, prices);
    for (const g of groups.values()) {
      const legs = g.legs.map(x => {
        const info = cache[x.tok] || { s: short(x.tok), d: 18 };
        const amount = toAmount(x.raw, info.d) * x.dir;
        return { ...x, sym: info.s, amount, usd: Math.abs(amount) * price(x.tok) };
      });
      // abaikan token sampah: masuk tanpa harga (airdrop spam) atau nilai kecil
      const real = legs.filter(x => (x.usd > 0 ? x.usd >= minUsd : x.dir < 0));
      if (!real.length) continue;
      if (!legs.some(x => x.usd >= minUsd) && !real.some(x => x.dir < 0)) continue;
      events.push({ chain: key, wallet: g.wallet, label: W.get(g.wallet).label, hash: g.hash, block: g.block, legs });
    }
  }

  // --- koin native (ETH/BNB): bandingkan saldo dengan pengecekan sebelumnya
  const prevBal = (await getState(env, 'wbal:' + key, {})) || {};
  const nextBal = { ...prevBal };
  addrs.forEach((a, j) => {
    const r = res[i + j];
    if (typeof r !== 'string') return;
    const bal = toAmount(r, 18);
    nextBal[a] = bal;
    if (prevBal[a] === undefined) return;            // pengecekan pertama: hanya simpan
    const delta = bal - prevBal[a];
    const usd = Math.abs(delta) * (prices[cfg.price] || 0);
    if (usd < minUsd) return;                        // abaikan biaya gas & receh
    events.push({ chain: key, wallet: a, label: W.get(a).label, hash: null, block: latest,
      legs: [{ sym: cfg.native, amount: delta, usd, dir: Math.sign(delta), native: true }] });
  });
  await setState(env, 'wbal:' + key, nextBal);
  if (errors.length < 2) await setState(env, 'wcursor:' + key, latest);
  return { wallets: addrs.length, blocks: from <= latest ? latest - from + 1 : 0, events, errors };
}

async function watchHyper(env, minUsd) {
  const rows = (await env.DB.prepare(
    "SELECT address, label FROM wallets WHERE chain = 'hype' AND watch = 1 ORDER BY checked_at ASC LIMIT ?"
  ).bind(HL_PER_TICK).all()).results;
  if (!rows.length) return { wallets: 0, events: [] };
  const tMs = Date.now();
  const cur = await Promise.all(rows.map(r => getState(env, 'whl:' + r.address)));
  const reqs = rows.flatMap((r, i) => {
    const start = cur[i]?.t ? cur[i].t + 1 : tMs;
    return [
      hlInfo({ type: 'userFillsByTime', user: r.address, startTime: start, aggregateByTime: true }),
      hlInfo({ type: 'userNonFundingLedgerUpdates', user: r.address, startTime: start }),
    ];
  });
  const res = await Promise.allSettled(reqs);
  const events = [];
  const errors = [];
  const stmts = [];
  rows.forEach((r, i) => {
    const fills = res[2 * i], ledger = res[2 * i + 1];
    let maxT = cur[i]?.t || tMs;
    const legs = [];
    // trade: gabungkan per koin + arah
    if (fills.status === 'fulfilled' && Array.isArray(fills.value)) {
      const agg = new Map();
      for (const f of fills.value) {
        maxT = Math.max(maxT, f.time);
        const k = f.coin + '|' + (f.dir || f.side);
        const a = agg.get(k) || { coin: f.coin, dir: f.dir || (f.side === 'B' ? 'Buy' : 'Sell'), sz: 0, usd: 0, pnl: 0, n: 0, hash: f.hash };
        a.sz += Number(f.sz); a.usd += Number(f.px) * Number(f.sz); a.pnl += Number(f.closedPnl || 0); a.n++;
        agg.set(k, a);
      }
      for (const a of agg.values()) if (a.usd >= minUsd) legs.push({ trade: true, ...a });
    } else if (fills.status === 'rejected') errors.push('fills: ' + fills.reason?.message);
    // deposit / withdraw / transfer
    if (ledger.status === 'fulfilled' && Array.isArray(ledger.value)) {
      for (const u of ledger.value) {
        maxT = Math.max(maxT, u.time);
        const d = u.delta || {};
        const usd = Math.abs(Number(d.usdcValue ?? d.usdc ?? 0));
        if (usd < minUsd) continue;
        legs.push({ ledger: true, type: d.type, usd, token: d.token || 'USDC', amount: Math.abs(Number(d.amount ?? d.usdc ?? 0)),
          other: d.destination || d.user || null, hash: u.hash });
      }
    } else if (ledger.status === 'rejected') errors.push('ledger: ' + ledger.reason?.message);
    if (legs.length) events.push({ chain: 'hype', wallet: r.address, label: r.label, legs });
    if (fills.status === 'fulfilled' || ledger.status === 'fulfilled') stmts.push(
      env.DB.prepare('INSERT INTO state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
        .bind('whl:' + r.address, JSON.stringify({ t: maxT })));
    stmts.push(env.DB.prepare("UPDATE wallets SET checked_at = ? WHERE chain = 'hype' AND address = ?").bind(now(), r.address));
  });
  if (stmts.length) await env.DB.batch(stmts);
  return { wallets: rows.length, events, errors };
}

function txLink(chain, hash) {
  if (!hash) return null;
  return chain === 'hype' ? 'https://app.hyperliquid.xyz/explorer/tx/' + hash : CHAIN_INFO[chain].explorer + '/tx/' + hash;
}

export function eventText(e) {
  const head = '👁 <b>WALLET TERSIMPAN BERGERAK</b>\n⭐ <b>' + esc(e.label || short(e.wallet)) + '</b> · ' + esc(CHAIN_INFO[e.chain].name) + '\n<code>' + e.wallet + '</code>';
  const lines = [];
  if (e.chain === 'hype') {
    for (const l of e.legs) {
      if (l.trade) {
        const perp = !l.coin.startsWith('@') && !l.coin.includes('/');
        const pnl = l.pnl ? ' · PnL ' + (l.pnl > 0 ? '+' : '−') + fmtUsd(Math.abs(l.pnl)) : '';
        lines.push('📈 <b>' + esc(l.dir) + '</b> ' + fnum(l.sz) + ' ' + esc(l.coin) + (perp ? ' (perp)' : '') + ' ≈ <b>' + fmtUsd(l.usd) + '</b>' + pnl);
      } else {
        const icon = l.type === 'deposit' ? '📥 DEPOSIT' : l.type === 'withdraw' ? '📤 WITHDRAW' : '🔁 ' + esc(String(l.type || 'transfer').toUpperCase());
        lines.push(icon + ' ' + fnum(l.amount) + ' ' + esc(l.token) + ' ≈ <b>' + fmtUsd(l.usd) + '</b>' + (l.other ? ' · lawan <code>' + short(String(l.other).toLowerCase()) + '</code>' : ''));
      }
    }
  } else {
    const out = e.legs.filter(l => l.dir < 0), inn = e.legs.filter(l => l.dir > 0);
    const fmt = l => fnum(l.amount) + ' ' + esc(l.sym) + (l.usd > 0 ? ' (' + fmtUsd(l.usd) + ')' : '');
    if (e.legs.length === 1 && e.legs[0].native) {
      const l = e.legs[0];
      lines.push((l.dir > 0 ? '📥 SALDO NAIK' : '📤 SALDO TURUN') + ' ' + fmt(l));
    } else if (out.length && inn.length) {
      lines.push('🔄 <b>SWAP</b>\nKeluar: ' + out.map(fmt).join(', ') + '\nMasuk: ' + inn.map(fmt).join(', '));
    } else {
      for (const l of out) lines.push('📤 <b>KIRIM</b> ' + fmt(l) + ' → <code>' + short(l.other) + '</code>');
      for (const l of inn) lines.push('📥 <b>TERIMA</b> ' + fmt(l) + ' ← <code>' + short(l.other) + '</code>');
    }
  }
  const hash = e.hash || e.legs.find(l => l.hash)?.hash;
  const link = txLink(e.chain, hash);
  return head + '\n\n' + lines.slice(0, 10).join('\n') + (lines.length > 10 ? '\n…+' + (lines.length - 10) + ' lainnya' : '') +
    (link ? '\n<a href="' + link + '">Lihat transaksi</a> · ' : '\n') + '<a href="' + SITE + '/#/wallet/' + e.chain + '/' + e.wallet + '">Buka wallet</a>';
}

// Simpan ke tabel transfers (untuk halaman wallet). Tidak menambah wallet baru.
async function record(env, e) {
  const t = now();
  const stmts = [];
  for (const l of e.legs) {
    const usd = l.usd || 0;
    const hash = l.hash || e.hash || 'bal:' + e.block;
    if (e.chain === 'hype') {
      const asset = l.trade ? l.coin + ' ' + l.dir : l.token + ' (HyperCore)';
      const kind = l.trade ? 'trade' : l.type === 'deposit' ? 'deposit' : l.type === 'withdraw' ? 'withdraw' : 'transfer';
      stmts.push([e.chain, hash, null, t, kind, e.wallet, l.other ? String(l.other).toLowerCase() : null, asset, l.trade ? l.sz : l.amount, usd]);
    } else {
      const [f, to] = l.dir < 0 ? [e.wallet, l.other || null] : [l.other || null, e.wallet];
      stmts.push([e.chain, hash, e.block, t, 'transfer', f, to, l.sym, Math.abs(l.amount), usd]);
    }
  }
  if (!stmts.length) return;
  await env.DB.batch(stmts.map(v => env.DB.prepare(
    'INSERT OR IGNORE INTO transfers (chain, tx_hash, block, ts, kind, from_addr, to_addr, asset, amount, usd, alerted) ' +
    'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)').bind(...v)));
}

export async function watchTick(env, prices, settings) {
  const minUsd = settings.watch_usd;
  const summary = {};
  const all = [];
  const jobs = [...EVM_WATCH.map(k => ['evm', k]), ['hl', 'hype']];
  await Promise.all(jobs.map(async ([type, k]) => {
    try {
      const r = type === 'evm' ? await watchEvm(env, k, prices, minUsd) : await watchHyper(env, minUsd);
      summary[k] = { wallets: r.wallets, events: r.events.length, blocks: r.blocks, errors: r.errors?.length ? r.errors.slice(0, 2) : undefined };
      all.push(...r.events);
    } catch (e) { summary[k] = { error: String(e.message || e).slice(0, 200) }; }
  }));
  let sent = 0;
  for (const e of all.slice(0, 8)) {
    if (await sendToAll(env, eventText(e))) sent++;
    try { await record(env, e); } catch {}
  }
  summary.sent = sent;
  return summary;
}
