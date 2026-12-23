// Pendaki Bitcoin: menyajikan halaman dan data awal (kebiasaan BTC beberapa jam terakhir)
const REPO = 'https://raw.githubusercontent.com/gotenbitrade-ux/bitrack-claude/__SHA__/pendaki/';
const FILES = ['awan', 'banteng', 'batu', 'beruang', 'gunung', 'hutan1', 'hutan2', 'pendaki', 'rumput'];
async function J(u) {
  const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(new URL(u).host + ' ' + r.status);
  return r.json();
}
async function bybit() {
  const B = 'https://api.bybit.com/v5/market/', q = 'category=linear&symbol=BTCUSDT';
  const [k, oh, t] = await Promise.all([J(`${B}kline?${q}&interval=1&limit=480`), J(`${B}open-interest?${q}&intervalTime=1h&limit=120`), J(`${B}tickers?${q}`)]);
  const x = t.result.list[0];
  return { src: 'bybit', k: k.result.list.reverse().map(r => [+r[0], +r[1], +r[2], +r[3], +r[4], +r[6], null]), oi: oh.result.list.map(r => +r.openInterest).reverse(), oiNow: +x.openInterest, fr: +x.fundingRate, open24: +x.prevPrice24h };
}
async function okx() {
  const B = 'https://www.okx.com/api/v5/', q = 'instId=BTC-USDT-SWAP';
  const [k, o, f, t] = await Promise.all([J(B + 'market/candles?' + q + '&bar=1m&limit=300'), J(B + 'rubik/stat/contracts/open-interest-volume?ccy=BTC&period=1H'), J(B + 'public/funding-rate?' + q), J(B + 'market/ticker?' + q)]);
  const oi = o.data.map(r => +r[1]).reverse();
  return { src: 'okx', k: k.data.reverse().map(r => [+r[0], +r[1], +r[2], +r[3], +r[4], +r[7], null]), oi, oiNow: oi[oi.length - 1], fr: +f.data[0].fundingRate, open24: +t.data[0].open24h };
}
async function trades() { // transaksi terbaru Bybit: [waktu, harga, jumlah, urutan, 1 = beli]
  const d = await J('https://api.bybit.com/v5/market/recent-trade?category=linear&symbol=BTCUSDT&limit=1000');
  return { t: d.result.list.map(x => [+x.time, +x.price, +x.size, +x.seq, x.side === 'Buy' ? 1 : 0]).sort((a, b) => a[3] - b[3] || a[0] - b[0]) };
}
async function cached(name, ttl, fns, ctx) {
  const key = new Request('https://cache.pendaki/' + name), c = caches.default, hit = await c.match(key);
  if (hit) return hit;
  const err = [];
  for (const f of fns) {
    try {
      const res = Response.json(await f(), { headers: { 'cache-control': 'public, max-age=' + ttl } });
      ctx.waitUntil(c.put(key, res.clone()));
      return res;
    } catch (e) { err.push(String(e.message)); }
  }
  return Response.json({ err }, { status: 502, headers: { 'cache-control': 'no-store' } });
}
async function file(u) { // coba ulang sekali kalau sumbernya sedang gagal
  for (let n = 0; ; n++) {
    try { const r = await fetch(u, { cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 31536000, '300-599': 0 } } }); if (r.ok || n > 1) return r; } catch (e) { if (n > 1) return new Response('', { status: 502 }); }
  }
}
export default {
  async fetch(req, env, ctx) {
    const p = new URL(req.url).pathname;
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('', { status: 405 });
    if (p === '/api/init') return new URL(req.url).searchParams.get('src') === 'okx' ? cached('okx', 20, [okx], ctx) : cached('bybit', 20, [bybit], ctx);
    if (p === '/api/poll') return cached('poll', 1, [trades], ctx);
    const m = p.match(/^\/([a-z0-9]+)\.webp$/), page = p === '/' || p === '/index.html';
    if (!page && !(m && FILES.includes(m[1]))) return new Response('Tidak ditemukan', { status: 404 });
    const r = await file(REPO + (page ? 'index.html' : m[1] + '.webp'));
    if (!r.ok) return new Response('Halaman sedang bermasalah, coba lagi sebentar.', { status: 502 });
    return new Response(r.body, { headers: { 'content-type': page ? 'text/html; charset=utf-8' : 'image/webp', 'cache-control': page ? 'no-cache' : 'public, max-age=86400', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' } });
  }
};
