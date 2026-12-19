// Detail wallet: saldo, token, aktivitas terbaru. Semua sumber gratis tanpa API key berbayar.
//   Ethereum  -> Blockscout (token + harga, tanpa key) + RPC publik (saldo ETH); cadangan Ethplorer freekey
//   BNB Chain -> Binplorer  (apiKey=freekey, API sama dengan Ethplorer)
//   Solana    -> RPC publik
//   Hyperliquid -> API info publik (perp, spot, trade) + saldo HYPE di HyperEVM
import { SOL_RPC, SOL_MINTS, EVM_CHAINS } from './chains.js';
import { rpc, rpcBatch, hlInfo } from './net.js';
import { getState, setState, now } from './db.js';

const PLORER = { eth: 'https://api.ethplorer.io', bnb: 'https://api.binplorer.com' };
const CACHE_SEC = 120; // hemat kuota freekey (100 permintaan/jam)

async function getJson(url) {
  const r = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0 (compatible; BITRACK/1.0; +https://bitrack.space)' } });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error(`HTTP ${r.status} dari ${new URL(url).host}`);
  if (j.error) throw new Error(j.error.message || JSON.stringify(j.error));
  return j;
}

// Token ERC-20 + harga dari Blockscout (gratis, tanpa API key)
async function blockscoutTokens(address) {
  const j = await getJson(`https://eth.blockscout.com/api/v2/addresses/${address}/tokens?type=ERC-20`);
  return (j.items || []).map(it => {
    const t = it.token || {};
    const dec = Number(t.decimals || 0);
    const amount = Number(it.value || 0) / 10 ** dec;
    const price = Number(t.exchange_rate) || 0;
    return { symbol: t.symbol || '?', name: t.name || '', address: String(t.address_hash || t.address || '').toLowerCase(),
      amount, usd: price ? amount * price : null, price: price || null };
  }).filter(b => b.amount > 0);
}

async function plorer(chain, address, prices) {
  const base = PLORER[chain];
  const native = chain === 'eth' ? 'ETH' : 'BNB';
  const errors = [];
  const [info, hist, txs, bsTokens, nativeBal] = await Promise.allSettled([
    getJson(`${base}/getAddressInfo/${address}?apiKey=freekey`),
    getJson(`${base}/getAddressHistory/${address}?apiKey=freekey&limit=25`),
    getJson(`${base}/getAddressTransactions/${address}?apiKey=freekey&limit=15`),
    chain === 'eth' ? blockscoutTokens(address) : Promise.reject(new Error('-')),
    rpc(EVM_CHAINS[chain].rpc, 'eth_getBalance', [address, 'latest']),
  ]);
  const balances = [];
  const np0 = prices[native] || 0;
  if (bsTokens.status === 'fulfilled') {
    // Sumber utama Ethereum: Blockscout + saldo ETH dari RPC
    const wei = nativeBal.status === 'fulfilled' && /^0x[0-9a-f]+$/i.test(nativeBal.value) ? Number(BigInt(nativeBal.value)) / 1e18 : null;
    if (wei != null) balances.push({ symbol: native, name: native, amount: wei, usd: wei * np0, price: np0 || null });
    else errors.push('saldo ' + native + ': RPC tidak menjawab');
    balances.push(...bsTokens.value);
  } else if (info.status === 'fulfilled') {
    const i = info.value;
    const nb = Number(i.ETH?.balance || 0);
    const np = Number(i.ETH?.price?.rate) || prices[native] || 0;
    balances.push({ symbol: native, name: native, amount: nb, usd: nb * np, price: np });
    for (const t of i.tokens || []) {
      const ti = t.tokenInfo || {};
      const dec = Number(ti.decimals || 0);
      const amount = t.rawBalance ? Number(t.rawBalance) / 10 ** dec : Number(t.balance || 0) / 10 ** dec;
      const price = Number(ti.price?.rate) || 0;
      if (!(amount > 0)) continue;
      balances.push({ symbol: ti.symbol || '?', name: ti.name || '', address: ti.address, amount, usd: price ? amount * price : null, price: price || null });
    }
  } else {
    // Cadangan terakhir: saldo native dari RPC saja
    const wei = nativeBal.status === 'fulfilled' && /^0x[0-9a-f]+$/i.test(nativeBal.value) ? Number(BigInt(nativeBal.value)) / 1e18 : null;
    if (wei != null) balances.push({ symbol: native, name: native, amount: wei, usd: wei * np0, price: np0 || null });
    errors.push('daftar token: ' + (chain === 'eth' ? 'Blockscout ' + (bsTokens.reason?.message || '') + ' & ' : '') + (info.reason?.message || 'gagal'));
  }

  const activity = [];
  const me = address.toLowerCase();
  if (hist.status === 'fulfilled') {
    for (const o of hist.value.operations || []) {
      const ti = o.tokenInfo || {};
      const dec = Number(ti.decimals || 0);
      const amount = Number(o.value || 0) / 10 ** dec;
      const price = Number(ti.price?.rate) || 0;
      activity.push({
        ts: o.timestamp, hash: o.transactionHash, asset: ti.symbol || '?', amount,
        usd: price ? amount * price : null, dir: o.from?.toLowerCase() === me ? 'keluar' : 'masuk',
        cp: o.from?.toLowerCase() === me ? o.to : o.from,
      });
    }
  } else errors.push('riwayat token (sumber gratis sedang dibatasi, coba lagi nanti): ' + hist.reason?.message);
  if (txs.status === 'fulfilled' && Array.isArray(txs.value)) {
    for (const t of txs.value) {
      if (!(Number(t.value) > 0)) continue;
      activity.push({
        ts: t.timestamp, hash: t.hash, asset: native, amount: Number(t.value),
        usd: Number(t.usdValue) || Number(t.value) * (prices[native] || 0),
        dir: t.from?.toLowerCase() === me ? 'keluar' : 'masuk', cp: t.from?.toLowerCase() === me ? t.to : t.from,
        failed: t.success === false,
      });
    }
  }
  activity.sort((a, b) => b.ts - a.ts);
  return { balances, activity: activity.slice(0, 30), errors };
}

async function solana(address, prices) {
  const errors = [];
  const [bal, toks, sigs] = await rpcBatch(SOL_RPC, [
    ['getBalance', [address]],
    ['getTokenAccountsByOwner', [address, { programId: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA' }, { encoding: 'jsonParsed' }]],
    ['getSignaturesForAddress', [address, { limit: 15 }]],
  ]);
  const balances = [];
  if (bal && !bal.error) {
    const sol = Number(bal.value ?? bal) / 1e9;
    balances.push({ symbol: 'SOL', name: 'Solana', amount: sol, usd: sol * (prices.SOL || 0), price: prices.SOL || null });
  } else errors.push('saldo SOL: ' + (bal?.error || 'tanpa jawaban'));
  if (toks && !toks.error) {
    for (const a of toks.value || []) {
      const inf = a.account?.data?.parsed?.info;
      const amount = Number(inf?.tokenAmount?.uiAmountString || 0);
      if (!(amount > 0)) continue;
      const m = SOL_MINTS[inf.mint];
      const price = m ? prices[m.price] || 0 : 0;
      balances.push({ symbol: m?.symbol || inf.mint.slice(0, 4) + '…' + inf.mint.slice(-4), name: m ? m.symbol : 'Token SPL', address: inf.mint, amount, usd: price ? amount * price : null, price: price || null });
    }
  } else errors.push('token: ' + (toks?.error || 'tanpa jawaban'));
  const activity = [];
  if (Array.isArray(sigs)) {
    for (const s of sigs) activity.push({ ts: s.blockTime, hash: s.signature, asset: null, amount: null, usd: null, dir: s.err ? 'gagal' : 'transaksi', memo: s.memo || null });
  } else errors.push('transaksi: ' + (sigs?.error || 'tanpa jawaban'));
  return { balances, activity, errors };
}

async function hyperliquid(address, prices) {
  const errors = [];
  const [ch, spot, fills, evm] = await Promise.allSettled([
    hlInfo({ type: 'clearinghouseState', user: address }),
    hlInfo({ type: 'spotClearinghouseState', user: address }),
    hlInfo({ type: 'userFills', user: address }),
    rpc(EVM_CHAINS.hype.rpc, 'eth_getBalance', [address, 'latest']),
  ]);
  const balances = [];
  let perp = null;
  if (ch.status === 'fulfilled' && ch.value) {
    const c = ch.value;
    perp = {
      accountValue: Number(c.marginSummary?.accountValue) || 0,
      marginUsed: Number(c.marginSummary?.totalMarginUsed) || 0,
      withdrawable: Number(c.withdrawable) || 0,
      positions: (c.assetPositions || []).map(ap => {
        const p = ap.position || {};
        const size = Number(p.szi);
        return {
          coin: p.coin, side: size > 0 ? 'LONG' : 'SHORT', size, entry: Number(p.entryPx),
          notional: Math.abs(Number(p.positionValue)), pnl: Number(p.unrealizedPnl) || 0,
          roe: Number(p.returnOnEquity) || null, lev: Number(p.leverage?.value) || null,
          liq: p.liquidationPx ? Number(p.liquidationPx) : null,
        };
      }).filter(p => p.size),
    };
    if (perp.accountValue) balances.push({ symbol: 'USDC', name: 'Akun perp (nilai akun)', amount: perp.accountValue, usd: perp.accountValue, price: 1 });
  } else errors.push('perp: ' + (ch.reason?.message || 'tanpa jawaban'));
  if (spot.status === 'fulfilled') {
    for (const b of spot.value?.balances || []) {
      const amount = Number(b.total);
      if (!(amount > 0)) continue;
      const price = b.coin === 'USDC' ? 1 : prices[b.coin] || (Number(b.entryNtl) > 0 ? Number(b.entryNtl) / amount : 0);
      balances.push({ symbol: b.coin, name: 'Spot HyperCore', amount, usd: price ? amount * price : null, price: price || null });
    }
  } else errors.push('spot: ' + spot.reason?.message);
  if (evm.status === 'fulfilled' && typeof evm.value === 'string' && /^0x[0-9a-f]+$/i.test(evm.value)) {
    const h = Number(BigInt(evm.value)) / 1e18;
    if (h > 0) balances.push({ symbol: 'HYPE', name: 'HyperEVM', amount: h, usd: h * (prices.HYPE || 0), price: prices.HYPE || null });
  }
  const activity = [];
  if (fills.status === 'fulfilled' && Array.isArray(fills.value)) {
    for (const f of fills.value.slice(0, 30)) {
      activity.push({
        ts: Math.floor(f.time / 1000), hash: f.hash, asset: f.coin, amount: Number(f.sz), usd: Number(f.px) * Number(f.sz),
        dir: `${f.side === 'B' ? 'BELI' : 'JUAL'}${f.dir ? ' · ' + f.dir : ''}`, px: Number(f.px),
        pnl: Number(f.closedPnl) || null,
      });
    }
  } else errors.push('trade: ' + (fills.reason?.message || 'tanpa jawaban'));
  return { balances, activity, perp, errors };
}

export async function walletDetail(env, chain, address) {
  const key = `wd:${chain}:${address}`;
  const cached = await getState(env, key);
  if (cached && now() - cached.at < CACHE_SEC) return { ...cached.d, cached: true };
  const prices = (await getState(env, 'prices'))?.p || {};
  let d;
  if (chain === 'eth' || chain === 'bnb') d = await plorer(chain, address, prices);
  else if (chain === 'sol') d = await solana(address, prices);
  else if (chain === 'hype') d = await hyperliquid(address, prices);
  else throw new Error('Jaringan tidak dikenal');
  d.balances.sort((a, b) => (b.usd ?? -1) - (a.usd ?? -1));
  d.total_usd = d.balances.reduce((s, b) => s + (b.usd || 0), 0);
  d.unpriced = d.balances.filter(b => b.usd == null).length;
  d.balances = d.balances.slice(0, 60);
  const w = await env.DB.prepare('SELECT * FROM wallets WHERE chain = ? AND address = ?').bind(chain, address).first();
  d.wallet = w || null;
  d.big = (await env.DB.prepare(
    `SELECT * FROM transfers WHERE chain = ? AND (from_addr = ? OR to_addr = ?) ORDER BY ts DESC LIMIT 30`
  ).bind(chain, address, address).all()).results;
  if (!d.errors.length) await setState(env, key, { at: now(), d }); // jangan simpan cache bila ada sumber yang gagal
  return d;
}
