// Tes offline: D1 tiruan (node:sqlite) + RPC tiruan. Jalankan: node test/parse.test.js
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import worker from '../src/index.js';

// ---- D1 shim ----
const sql = new DatabaseSync(':memory:');
sql.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
function stmt(q, args = []) {
  return {
    bind: (...a) => stmt(q, a),
    first: async () => sql.prepare(q).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(q).all(...args) }),
    run: async () => sql.prepare(q).run(...args),
    _exec() { return sql.prepare(q).run(...args); },
  };
}
const DB = { prepare: q => stmt(q), batch: async list => list.map(s => s._exec()) };

// ---- fetch tiruan ----
const pad = h => '0x' + h.replace(/^0x/, '').padStart(64, '0');
const usdtLog = (from, to, amount6) => ({
  address: '0xdac17f958d2ee523a2206206994597c13d831ec7', blockNumber: '0x64',
  transactionHash: '0xaaa' + amount6, topics: ['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef', pad(from), pad(to)],
  data: '0x' + (BigInt(amount6) * 10n ** 6n).toString(16),
});
const sent = [];
let solCalls = 0;
let perpOpen = true;
let balEth = 10n;
let fillCalls = 0;
const T_LEDGER = Date.now() + 600000;
globalThis.fetch = async (url, opt = {}) => {
  const u = String(url);
  const body = opt.body ? JSON.parse(opt.body) : null;
  const ok = j => new Response(JSON.stringify(j), { status: 200 });
  if (u.includes('api.telegram.org')) {
    if (u.endsWith('/getUpdates')) return ok({ ok: true, result: [{ update_id: 7, message: { text: '/start', chat: { id: 123, first_name: 'Sely' } } }] });
    sent.push(body); return ok({ ok: true });
  }
  if (u.includes('eth.blockscout.com/api/v2/addresses/')) return ok({ items: [
    { token: { symbol: 'UNI', name: 'Uniswap', decimals: '18', exchange_rate: '4', address_hash: '0xUNI' }, value: '1' + '0'.repeat(23) },
    { token: { symbol: 'UСDC', name: 'spam', decimals: '6', exchange_rate: null }, value: '1000000' }] });
  if (u.includes('api.ethplorer.io/getAddressInfo')) return ok({ ETH: { balance: 12.5, price: { rate: 4000 } }, tokens: [
    { tokenInfo: { symbol: 'PEPE', name: 'Pepe', decimals: '18', address: '0xpepe', price: { rate: 0.00001 } }, rawBalance: '5' + '0'.repeat(28) },
    { tokenInfo: { symbol: 'SPAM', decimals: '0', price: false }, balance: 100 }] });
  if (u.includes('api.ethplorer.io/getAddressHistory')) return ok({ operations: [{ timestamp: 1700000000, transactionHash: '0xop1', tokenInfo: { symbol: 'PEPE', decimals: '18', price: { rate: 0.00001 } }, from: '0x' + '9'.repeat(40), to: '0x' + 'a'.repeat(40), value: '1' + '0'.repeat(28) }] });
  if (u.includes('api.ethplorer.io/getAddressTransactions')) return ok([{ timestamp: 1700000100, hash: '0xtx1', from: '0x' + 'a'.repeat(40), to: '0x' + '8'.repeat(40), value: 2, usdValue: 8000, success: true }]);
  if (u.includes('hyperliquid.xyz/info')) {
    if (body.type === 'allMids') return ok({ BTC: '100000', ETH: '4000', SOL: '200', HYPE: '40', BNB: '900' });
    if (body.type === 'recentTrades') return ok(body.coin === 'BTC' ? [{ coin: 'BTC', side: 'B', px: '100000', sz: '12', time: Date.now(), hash: '0x' + 'ab'.repeat(32), tid: 1, users: ['0x' + '1'.repeat(40), '0x' + '2'.repeat(40)] }] : []);
    if (body.type === 'clearinghouseState') return ok(perpOpen ? { marginSummary: { accountValue: '2000000' }, assetPositions: [
      { position: { coin: 'BTC', szi: '-15', entryPx: '101000', positionValue: '1500000', unrealizedPnl: '15000', leverage: { value: 10 }, liquidationPx: '140000', marginUsed: '150000' } },
      { position: { coin: 'ETH', szi: '10', entryPx: '4000', positionValue: '40000', unrealizedPnl: '0', leverage: { value: 5 }, marginUsed: '8000' } }] } : { assetPositions: [] });
    if (body.type === 'spotClearinghouseState') return ok({ balances: [{ coin: 'USDC', total: '250000', entryNtl: '0' }, { coin: 'PURR', total: '1000', entryNtl: '200' }] });
    if (body.type === 'userFillsByTime') return ok(fillCalls++ > 0 ? [] : [{ coin: 'PURR/USDC', px: '0.2', sz: '100000', side: 'B', time: Date.now() + 5, hash: '0xspot', dir: 'Buy', closedPnl: '0' }, { coin: 'HYPE', px: '40', sz: '2000', side: 'B', time: Date.now() + 5, hash: '0xperp', dir: 'Open Long', closedPnl: '0' }]);
    if (body.type === 'userFills') return ok([{ coin: 'BTC', px: '100000', sz: '2', side: 'B', time: Date.now(), hash: '0xfill', dir: 'Open Long', closedPnl: '0' }]);
    if (body.type === 'userNonFundingLedgerUpdates') return ok(body.startTime > T_LEDGER ? [] : [{ time: T_LEDGER, hash: '0x' + 'cd'.repeat(32), delta: { type: 'withdraw', usdc: '750000' } }]);
  }
  const calls = Array.isArray(body) ? body : [body];
  const res = calls.map(c => {
    let result;
    if (c.method === 'eth_blockNumber') result = '0x64';
    if (c.method === 'eth_getBalance') result = '0x' + (balEth * 10n ** 18n).toString(16);
    if (c.method === 'eth_getLogs') result = [usdtLog('0x' + 'a'.repeat(40), '0x' + 'b'.repeat(40), 900000), usdtLog('0x' + 'c'.repeat(40), '0x' + 'd'.repeat(40), 5000)];
    if (c.method === 'eth_getBlockByNumber') result = { number: c.params[0], timestamp: '0x6560f000', transactions: [
      { hash: '0xnat1', from: '0x' + 'E'.repeat(40), to: '0x' + 'f'.repeat(40), value: '0x' + (200n * 10n ** 18n).toString(16) },
      { hash: '0xnat2', from: '0x' + 'e'.repeat(40), to: null, value: '0x1' }] };
    const W = 'WhaLe111111111111111111111111111111111111', C = 'CexHot22222222222222222222222222222222222';
    if (c.method === 'getTokenLargestAccounts') result = { value: [{ address: 'TokAcc' + '3'.repeat(38), uiAmount: 5e6 }] };
    if (c.method === 'getMultipleAccounts') result = { value: [{ data: { parsed: { info: { owner: W } } } }] };
    if (c.method === 'getSignaturesForAddress') result = solCalls++ === 0 ? [{ signature: 'sigOld' }] : [{ signature: 'sigNew' }, { signature: 'sigOld' }];
    if (c.method === 'getTransaction') result = { slot: 9, blockTime: 1700000000, transaction: { message: { accountKeys: [{ pubkey: W }, { pubkey: C }] } },
      meta: { preBalances: [5000e9, 1e9], postBalances: [1000e9, 4001e9],
        preTokenBalances: [{ owner: W, mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', uiTokenAmount: { uiAmountString: '2000000' } }],
        postTokenBalances: [{ owner: W, mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', uiTokenAmount: { uiAmountString: '0' } },
          { owner: C, mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', uiTokenAmount: { uiAmountString: '2000000' } }] } };
    return { jsonrpc: '2.0', id: c.id, result };
  });
  return ok(Array.isArray(body) ? res : res[0]);
};

const env = { DB, MODE: 'free', ADMIN_KEY: 'k', TELEGRAM_BOT_TOKEN: 't' };
const post = (p, b) => worker.fetch(new Request('https://x' + p, { method: 'POST', headers: { 'x-admin-key': 'k' }, body: JSON.stringify(b || {}) }), env);

let r = await (await post('/api/run?task=eth')).json();
console.log('eth', r.eth);
assert.equal(r.eth.ok, true);
assert.equal(r.eth.found, 2);         // 900K USDT + 200 ETH ($800K); $5K diabaikan
assert.equal(r.eth.saved, 2);
assert.equal(r.eth.alerts, 0, 'USDT & ETH tidak dikirim ke Telegram');
assert.equal(r.telegram.ok, true);
assert.ok(!sent.some(m => m.text.includes('WHALE ALERT')), 'tidak ada alert transfer spot koin besar');

r = await (await post('/api/run?task=eth')).json();
assert.equal(r.eth.saved, 0, 'tidak dobel');

r = await (await post('/api/run?task=hypercore')).json();
console.log('hypercore', r.hypercore);
assert.equal(r.hypercore.ok, true);

r = await (await post('/api/run?task=hypercore')).json();
console.log('hypercore#2', r.hypercore);
assert.ok(r.hypercore.saved >= 1, 'withdraw $750K dari wallet tersimpan');

r = await (await post('/api/run?task=sol')).json();
console.log('sol#1', r.sol);
assert.equal(r.sol.discovered, 1);
r = await (await post('/api/run?task=sol')).json();
console.log('sol#2', r.sol);
assert.equal(r.sol.saved, 2, '4000 SOL ($800K) + 2M USDC keluar');
const solTx = await (await worker.fetch(new Request('https://x/api/transfers?chain=sol'), env)).json();
console.log(solTx.map(t => `${t.asset} ${t.usd} ${t.from_addr.slice(0, 5)}->${t.to_addr.slice(0, 5)}`));
assert.ok(solTx.every(t => t.from_addr.startsWith('WhaLe') && t.to_addr.startsWith('CexHot')));

r = await (await post('/api/run?task=perp')).json();
console.log('perp', r.perp);
assert.equal(r.perp.opened, 2, 'BTC short $1.5M dari 2 trader (ETH $40K diabaikan)');
let pp = await (await worker.fetch(new Request('https://x/api/perp'), env)).json();
console.log(pp.map(p => `${p.coin} ${p.side} ${p.notional} pnl=${p.upnl} roe=${p.roe}`));
assert.equal(pp[0].upnl, (100000 - 101000) * -15, 'PnL live dari mark');
assert.ok(sent.some(m => m.text.includes('POSISI PERP')));
perpOpen = false;
await post('/api/run?task=perp'); await post('/api/run?task=perp');
pp = await (await worker.fetch(new Request('https://x/api/perp?status=closed'), env)).json();
assert.equal(pp.length, 2, 'posisi ditutup masuk riwayat');

let wd = await (await worker.fetch(new Request('https://x/api/wallet?chain=eth&address=0x' + 'A'.repeat(40)), env)).json();
console.log('wallet eth', wd.total_usd, wd.balances.map(b => b.symbol + '=' + Math.round(b.usd ?? -1)), wd.activity.length, wd.errors);
assert.equal(Math.round(wd.total_usd), 40000 + 400000, 'ETH 10 (RPC) * 4000 + UNI 100000 * 4 dari Blockscout');
assert.equal(wd.unpriced, 1);
assert.equal(wd.activity.length, 2);
wd = await (await worker.fetch(new Request('https://x/api/wallet?chain=hype&address=0x' + '1'.repeat(40)), env)).json();
console.log('wallet hype', Math.round(wd.total_usd), wd.perp?.positions?.length, wd.activity[0]?.dir, wd.errors);
assert.ok(wd.balances.some(b => b.symbol === 'PURR' && Math.round(b.usd) === 200) && wd.activity[0].dir.startsWith('BELI'));

const wl = await (await worker.fetch(new Request('https://x/api/wallets'), env)).json();
console.log('wallets', wl.length, wl.map(w => w.chain + ':' + w.address.slice(0, 8)));
assert.ok(!wl.some(w => w.address === '0x' + 'e'.repeat(40) || w.address === '0x' + 'f'.repeat(40)), 'transfer ETH native tidak menyimpan wallet');
assert.ok(!wl.some(w => w.address === '0x' + 'a'.repeat(40)), 'transfer stablecoin USDT tidak menyimpan wallet');
assert.ok(wl.some(w => w.address === '0x' + '2'.repeat(40) && w.source === 'trader'), 'trader BTC-PERP tetap disimpan (aturan koin besar hanya untuk spot)');
const perpOpenNow = await (await worker.fetch(new Request('https://x/api/perp?status=closed'), env)).json();
assert.ok(perpOpenNow.some(p => p.coin === 'BTC'), 'posisi perp BTC tetap tercatat di halaman Trader Perp');
const st = await (await worker.fetch(new Request('https://x/api/stats'), env)).json();
assert.equal(st.telegram.chats, 1);
const html = await (await worker.fetch(new Request('https://x/'), env)).text();
assert.ok(html.includes('BITRACK'));
// ---- wallet ⭐: setiap pergerakan dikirim ke Telegram ----
const A = '0x' + 'a'.repeat(40);
await post('/api/wallets', { chain: 'eth', address: A, label: 'Wallet Tes', watch: true });
await post('/api/wallets', { chain: 'hype', address: '0x' + '1'.repeat(40), label: 'Trader Tes', watch: true });
let before = sent.length;
r = await (await post('/api/run?task=watch')).json();
console.log('watch#1', JSON.stringify(r.watch));
let msgs = sent.slice(before).map(m => m.text);
assert.ok(msgs.some(t => t.includes('WALLET TERSIMPAN BERGERAK') && t.includes('Wallet Tes') && t.includes('KIRIM') && t.includes('900,000 USDT')), 'USDT keluar dari wallet ⭐ dikirim');
assert.ok(msgs.some(t => t.includes('Trader Tes') && t.includes('PURR/USDC') && t.includes('Open Long')), 'trade spot & perp wallet ⭐ Hyperliquid dikirim');
assert.ok(!msgs.some(t => t.includes('5,000 USDT')), 'wallet lain tidak ikut');
balEth = 20n;
before = sent.length;
r = await (await post('/api/run?task=watch')).json();
console.log('watch#2', JSON.stringify(r.watch));
msgs = sent.slice(before).map(m => m.text);
assert.ok(msgs.some(t => t.includes('SALDO NAIK') && t.includes('10 ETH')), 'perubahan saldo ETH native terdeteksi');
assert.ok(!msgs.some(t => t.includes('USDT')), 'tidak dikirim ulang');
before = sent.length;
r = await (await post('/api/run?task=watch')).json();
assert.ok(!sent.slice(before).some(m => m.text.includes('WALLET TERSIMPAN')), 'tanpa pergerakan = tanpa notifikasi');
const wdA = await (await worker.fetch(new Request('https://x/api/wallet?chain=eth&address=' + A), env)).json();
assert.ok(wdA.big.some(t => t.asset === 'USDT'), 'pergerakan tercatat di halaman wallet');
console.log(sent.filter(m => m.text.includes('WALLET TERSIMPAN')).map(m => m.text).join('\n-----\n'));

await worker.scheduled({}, env, { waitUntil: p => p });
console.log('SEMUA TES LULUS ✔');
