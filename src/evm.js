// Pemindai jaringan EVM: Ethereum, BNB Chain, Base, HyperEVM, Robinhood Chain.
import { EVM_CHAINS, TRANSFER_TOPIC } from './chains.js';
import { rpc, rpcBatch } from './net.js';
import { getState, setState, now } from './db.js';

const hex = n => '0x' + n.toString(16);
const addrFromTopic = t => '0x' + t.slice(-40).toLowerCase();

function toAmount(raw, decimals) {
  // BigInt -> Number dengan presisi cukup untuk nilai USD
  const big = BigInt(raw);
  const d = 10n ** BigInt(decimals);
  return Number(big / d) + Number(big % d) / Number(d);
}

export async function scanEvm(env, key, prices, minUsd, scale = 1) {
  const cfg = EVM_CHAINS[key];
  const latest = parseInt(await rpc(cfg.rpc, 'eth_blockNumber'), 16);
  const cursor = await getState(env, 'cursor:' + key);
  const span = Math.max(1, Math.round(Math.max(cfg.maxBlocks, cfg.nativeBlocks) * scale));
  const nSpan = Math.max(1, Math.round(cfg.nativeBlocks * scale));
  const from = cursor ? Math.max(cursor + 1, latest - span + 1) : latest - span + 1;
  if (from > latest) return { latest, scanned: 0, transfers: [] };

  const calls = [];
  if (cfg.tokens.length && cfg.maxBlocks > 0) {
    calls.push(['eth_getLogs', [{
      fromBlock: hex(from), toBlock: hex(latest),
      address: cfg.tokens.map(t => t.address), topics: [TRANSFER_TOPIC],
    }]]);
  }
  const nFrom = Math.max(from, latest - nSpan + 1);
  for (let b = nFrom; b <= latest; b++) calls.push(['eth_getBlockByNumber', [hex(b), true]]);

  const res = await rpcBatch(cfg.rpc, calls);
  const out = [];
  const errors = [];
  const tsByBlock = {};
  let i = 0;

  if (cfg.tokens.length && cfg.maxBlocks > 0) {
    const logs = res[i++];
    if (logs?.error) errors.push('logs: ' + logs.error);
    else if (Array.isArray(logs)) {
      const tok = Object.fromEntries(cfg.tokens.map(t => [t.address, t]));
      for (const l of logs) {
        const t = tok[l.address.toLowerCase()];
        if (!t || l.topics.length < 3 || !l.data || l.data === '0x') continue;
        const amount = toAmount(l.data, t.decimals);
        const usd = amount * (prices[t.price] || 0);
        if (usd < minUsd) continue;
        out.push({
          chain: key, hash: l.transactionHash, block: parseInt(l.blockNumber, 16), ts: null,
          from: addrFromTopic(l.topics[1]), to: addrFromTopic(l.topics[2]),
          asset: t.symbol, amount, usd,
        });
      }
    }
  }
  for (; i < res.length; i++) {
    const blk = res[i];
    if (!blk || blk.error) { if (blk?.error) errors.push('block: ' + blk.error); continue; }
    const bn = parseInt(blk.number, 16);
    const ts = parseInt(blk.timestamp, 16);
    tsByBlock[bn] = ts;
    for (const tx of blk.transactions || []) {
      if (!tx.to || !tx.value || tx.value === '0x0') continue;
      const amount = toAmount(tx.value, 18);
      const usd = amount * (prices[cfg.price] || 0);
      if (usd < minUsd) continue;
      out.push({
        chain: key, hash: tx.hash, block: bn, ts,
        from: tx.from.toLowerCase(), to: tx.to.toLowerCase(), asset: cfg.native, amount, usd,
      });
    }
  }
  const t0 = now();
  for (const t of out) if (!t.ts) t.ts = tsByBlock[t.block] || t0;

  // Kalau semua panggilan gagal, jangan majukan cursor
  if (errors.length < calls.length) await setState(env, 'cursor:' + key, latest);
  return { latest, scanned: latest - from + 1, transfers: out, errors };
}
