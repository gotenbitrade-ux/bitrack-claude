// Pendaki Bitcoin: menyajikan halaman dan data awal (kebiasaan BTC beberapa jam terakhir)
const REPO = 'https://raw.githubusercontent.com/gotenbitrade-ux/bitrack-claude/__SHA__/pendaki/';
const FILES = ['awan', 'banteng', 'batu', 'beruang', 'gunung', 'hutan1', 'hutan2', 'pendaki', 'rumput'];
async function J(u) {
  const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(new URL(u).host + ' ' + r.status);
  return r.json();
}
async function binance() {
  const B = 'https://fapi.binance.com', q = 'symbol=BTCUSDT';
  const [k, oh, on, f, d] = await Promise.all([J(`${B}/fapi/v1/klines?${q}&interval=1m&limit=480`), J(`${B}/futures/data/openInterestHist?${q}&period=15m&limit=480`), J(`${B}/fapi/v1/openInterest?${q}`), J(`${B}/fapi/v1/premiumIndex?${q}`), J(`${B}/fapi/v1/ticker/24hr?${q}`)]);
  return { src: 'binance', k: k.map(x => [+x[0], +x[1], +x[2], +x[3], +x[4], +x[7], +x[10]]), oi: oh.map(x => +x.sumOpenInterest), oiNow: +on.openInterest, fr: +f.lastFundingRate, open24: +d.openPrice };
}
async function bybit() {
  const B = 'https://api.bybit.com/v5/market/', q = 'category=linear&symbol=BTCUSDT';
  const [k, oh, t] = await Promise.all([J(`${B}kline?${q}&interval=1&limit=480`), J(`${B}open-interest?${q}&intervalTime=1h&limit=120`), J(`${B}tickers?${q}`)]);
  const x = t.result.list[0];
  return { src: 'bybit', k: k.result.list.reverse().map(r => [+r[0], +r[1], +r[2], +r[3], +r[4], +r[6], null]), oi: oh.result.list.map(r => +r.openInterest).reverse(), oiNow: +x.openInterest, fr: +x.fundingRate, open24: +x.prevPrice24h };
}
async function init(ctx) {
  const key = new Request('https://cache.pendaki/init'), c = caches.default, hit = await c.match(key);
  if (hit) return hit;
  let d, err = [];
  for (const f of [binance, bybit]) { try { d = await f(); break; } catch (e) { err.push(String(e.message)); } }
  if (!d) return Response.json({ err }, { status: 502, headers: { 'cache-control': 'no-store' } });
  d.note = err;
  const res = Response.json(d, { headers: { 'cache-control': 'public, max-age=20' } });
  ctx.waitUntil(c.put(key, res.clone()));
  return res;
}
export default {
  async fetch(req, env, ctx) {
    const p = new URL(req.url).pathname;
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('', { status: 405 });
    if (p === '/api/init') return init(ctx);
    const m = p.match(/^\/([a-z0-9]+)\.webp$/), page = p === '/' || p === '/index.html';
    if (!page && !(m && FILES.includes(m[1]))) return new Response('Tidak ditemukan', { status: 404 });
    const r = await fetch(REPO + (page ? 'index.html' : m[1] + '.webp'), { cf: { cacheEverything: true, cacheTtl: 31536000 } });
    if (!r.ok) return new Response('Halaman sedang bermasalah, coba lagi sebentar.', { status: 502 });
    return new Response(r.body, { headers: { 'content-type': page ? 'text/html; charset=utf-8' : 'image/webp', 'cache-control': page ? 'no-cache' : 'public, max-age=86400', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' } });
  }
};
