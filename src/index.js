// BITRACK — pemantau wallet whale multi-chain (Cloudflare Worker + D1 + Telegram)
import { EVM_CHAINS, TASKS, CHAIN_INFO } from './chains.js';
import { getState, setState, getSettings, saveTransfers, watchedSet, saveRun, now, isSpotNoise } from './db.js';
import { getPrices } from './net.js';
import { scanEvm } from './evm.js';
import { discoverSolana, monitorSolana } from './solana.js';
import { scanHyperCore } from './hyper.js';
import { pollTelegram, sendToAll, alertText } from './telegram.js';
import { HTML } from './ui.js';
import { perpTick, perpList } from './perp.js';
import { walletDetail } from './wallet.js';
import { watchTick, WATCH_CHAINS } from './watch.js';

// ---------- Pemindaian ----------
async function runTask(env, task, prices, settings, scale) {
  // Wallet ⭐ di ETH/BNB/Hyperliquid dipantau terpisah oleh watch.js (tiap menit)
  const minUsd = Math.min(settings.whale_usd, settings.watch_usd);
  let r;
  if (EVM_CHAINS[task]) r = await scanEvm(env, task, prices, settings.whale_usd, scale);
  else if (task === 'sol') {
    const found = await discoverSolana(env, prices, settings.whale_usd);
    r = await monitorSolana(env, prices, minUsd, Math.round(4 * scale));
    r.discovered = found;
  } else if (task === 'hypercore') r = await scanHyperCore(env, prices, settings.whale_usd, Math.round(4 * scale));
  return r;
}

async function processResults(env, chainKey, transfers, settings) {
  if (!transfers.length) return { saved: 0, alerts: 0 };
  const watched = await watchedSet(env, chainKey, transfers.flatMap(t => [t.from, t.to]));
  const keep = transfers.filter(t =>
    t.usd >= settings.whale_usd || ((watched.has(t.from) || watched.has(t.to)) && t.usd >= settings.watch_usd));
  const fresh = await saveTransfers(env, keep);
  // Telegram hanya untuk yang sesuai fokus: transfer spot ETH/BTC/BNB, stablecoin & exchange tidak dikirim
  // Wallet ⭐ di jaringan yang dipantau watch.js sudah dikirim dari sana -> jangan dobel
  const viaWatch = WATCH_CHAINS.includes(chainKey);
  const alerts = fresh.filter(t => !isSpotNoise(t) && !(viaWatch && (watched.has(t.from) || watched.has(t.to))) &&
    (t.usd >= settings.alert_usd || ((watched.has(t.from) || watched.has(t.to)) && t.usd >= settings.watch_usd)));
  if (alerts.length) {
    alerts.sort((a, b) => b.usd - a.usd);
    const sent = await sendToAll(env, alertText(alerts, watched));
    if (sent) await env.DB.prepare(`UPDATE transfers SET alerted = 1 WHERE id IN (${alerts.map(() => '?').join(',')})`)
      .bind(...alerts.map(a => a.id)).run();
  }
  return { saved: fresh.length, alerts: alerts.length };
}

async function tick(env, only) {
  const settings = await getSettings(env);
  const paused = await getState(env, 'paused', []);
  const paid = env.MODE === 'paid';
  const scale = paid ? Number(env.SCAN_SCALE || 5) : 1;
  const summary = {};
  try { summary.telegram = await pollTelegram(env); } catch (e) { summary.telegram = { ok: false, reason: e.message }; }
  const prices = await getPrices(env);
  if (!prices) return { error: 'Harga tidak tersedia', summary };

  if (!only || only === 'perp') {
    try { summary.perp = await perpTick(env, settings); await saveRun(env, 'perp', { ok: true, ...summary.perp }); }
    catch (e) { summary.perp = { ok: false, error: String(e.message || e).slice(0, 300) }; await saveRun(env, 'perp', summary.perp); }
    if (only === 'perp') return summary;
  }
  if (!only || only === 'watch') {
    try { summary.watch = await watchTick(env, prices, settings); await saveRun(env, 'watch', { ok: true, ...summary.watch }); }
    catch (e) { summary.watch = { ok: false, error: String(e.message || e).slice(0, 300) }; await saveRun(env, 'watch', summary.watch); }
    if (only === 'watch') return summary;
  }

  let tasks;
  if (only) tasks = [only];
  else if (paid) tasks = TASKS;
  else {
    const n = (await getState(env, 'tick', 0)) + 1;
    await setState(env, 'tick', n);
    tasks = [TASKS[n % TASKS.length]];
  }
  tasks = tasks.filter(t => only || !paused.includes(t === 'hypercore' ? 'hype' : t));

  await Promise.all(tasks.map(async task => {
    const chainKey = task === 'hypercore' ? 'hype' : task;
    const started = Date.now();
    try {
      const r = await runTask(env, task, prices, settings, scale);
      const p = await processResults(env, chainKey, r.transfers, settings);
      const info = {
        ok: true, ms: Date.now() - started, found: r.transfers.length, ...p,
        latest: r.latest, scanned: r.scanned, checked: r.checked, discovered: r.discovered,
        errors: r.errors?.length ? r.errors.slice(0, 3) : undefined,
      };
      await saveRun(env, task, info);
      summary[task] = info;
    } catch (e) {
      const info = { ok: false, ms: Date.now() - started, error: String(e.message || e).slice(0, 300) };
      await saveRun(env, task, info);
      summary[task] = info;
    }
  }));
  return summary;
}

// ---------- HTTP API ----------
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
const normAddr = (chain, a) => (chain === 'sol' ? a.trim() : a.trim().toLowerCase());
const validAddr = (chain, a) => chain === 'sol' ? /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a) : /^0x[0-9a-f]{40}$/.test(a);

function isAdmin(req, env) {
  return env.ADMIN_KEY && req.headers.get('x-admin-key') === env.ADMIN_KEY;
}

async function api(req, env, url, ctx) {
  const p = url.pathname;
  const q = url.searchParams;
  const m = req.method;

  if (p === '/api/stats') {
    const [w, t24, chats] = await Promise.all([
      env.DB.prepare('SELECT chain, COUNT(*) c, SUM(watch) s FROM wallets GROUP BY chain').all(),
      env.DB.prepare('SELECT chain, COUNT(*) c, SUM(usd) v FROM transfers WHERE ts > ? GROUP BY chain').bind(now() - 86400).all(),
      env.DB.prepare('SELECT COUNT(*) c FROM chats').first(),
    ]);
    const runs = {};
    for (const t of [...TASKS, 'perp', 'watch']) runs[t] = await getState(env, 'run:' + t);
    return json({
      chains: CHAIN_INFO, wallets: w.results, last24h: t24.results, runs,
      prices: (await getState(env, 'prices'))?.p || null,
      settings: await getSettings(env), paused: await getState(env, 'paused', []),
      telegram: { token: !!env.TELEGRAM_BOT_TOKEN, chats: chats.c },
      admin: !!env.ADMIN_KEY, mode: env.MODE || 'free',
    });
  }

  if (p === '/api/transfers' && m === 'GET') {
    const where = [], args = [];
    if (q.get('chain')) { where.push('chain = ?'); args.push(q.get('chain')); }
    if (q.get('min')) { where.push('usd >= ?'); args.push(Number(q.get('min'))); }
    if (q.get('kind')) { where.push('kind = ?'); args.push(q.get('kind')); }
    if (q.get('wallet')) { const a = q.get('wallet').trim(); where.push('(from_addr IN (?, ?) OR to_addr IN (?, ?))'); args.push(a, a.toLowerCase(), a, a.toLowerCase()); }
    const limit = Math.min(Number(q.get('limit') || 100), 500);
    const r = await env.DB.prepare(
      `SELECT * FROM transfers ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ts DESC, id DESC LIMIT ?`
    ).bind(...args, limit).all();
    return json(r.results);
  }

  if (p === '/api/wallet' && m === 'GET') {
    const chain = q.get('chain');
    if (!CHAIN_INFO[chain]) return json({ error: 'Jaringan tidak dikenal' }, 400);
    const a = normAddr(chain, q.get('address') || '');
    if (!validAddr(chain, a)) return json({ error: 'Format alamat tidak valid' }, 400);
    return json(await walletDetail(env, chain, a));
  }

  if (p === '/api/perp' && m === 'GET') {
    const status = q.get('status') === 'closed' ? 'closed' : 'open';
    return json(await perpList(env, status, Math.min(Number(q.get('limit') || 100), 300)));
  }

  if (p === '/api/wallets' && m === 'GET') {
    const where = [], args = [];
    if (q.get('chain')) { where.push('chain = ?'); args.push(q.get('chain')); }
    if (q.get('watch') === '1') where.push('watch = 1');
    if (q.get('q')) { where.push('(address LIKE ? OR label LIKE ?)'); args.push(`%${q.get('q').trim()}%`, `%${q.get('q').trim()}%`); }
    const sort = { max: 'max_usd DESC', total: 'total_usd DESC', recent: 'last_seen DESC', count: 'tx_count DESC' }[q.get('sort')] || 'max_usd DESC';
    const limit = Math.min(Number(q.get('limit') || 200), 1000);
    const r = await env.DB.prepare(
      `SELECT chain, address, label, source, watch, first_seen, last_seen, max_usd, total_usd, tx_count
       FROM wallets ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY watch DESC, ${sort} LIMIT ?`
    ).bind(...args, limit).all();
    return json(r.results);
  }

  // ---- Aksi admin (butuh header x-admin-key) ----
  if (m !== 'GET') {
    if (!env.ADMIN_KEY) return json({ error: 'ADMIN_KEY belum diisi di pengaturan Worker Cloudflare' }, 503);
    if (!isAdmin(req, env)) return json({ error: 'Admin key salah' }, 401);
    const body = m === 'DELETE' ? {} : await req.json().catch(() => ({}));

    if (p === '/api/auth') return json({ ok: true });

    if (p === '/api/wallets' && m === 'POST') {
      const chain = body.chain;
      if (!CHAIN_INFO[chain]) return json({ error: 'Jaringan tidak dikenal' }, 400);
      const a = normAddr(chain, body.address || '');
      if (!validAddr(chain, a)) return json({ error: 'Format alamat tidak valid untuk jaringan ini' }, 400);
      const t = now();
      await env.DB.prepare(
        `INSERT INTO wallets (chain, address, label, source, watch, first_seen, last_seen)
         VALUES (?, ?, ?, 'manual', ?, ?, ?)
         ON CONFLICT(chain, address) DO UPDATE SET label = COALESCE(excluded.label, wallets.label), watch = excluded.watch`
      ).bind(chain, a, body.label || null, body.watch ? 1 : 0, t, t).run();
      return json({ ok: true });
    }
    if (p === '/api/wallets' && (m === 'PATCH' || m === 'DELETE')) {
      const chain = q.get('chain'), a = q.get('address');
      if (m === 'DELETE') {
        await env.DB.prepare('DELETE FROM wallets WHERE chain = ? AND address = ?').bind(chain, a).run();
      } else {
        if ('label' in body) await env.DB.prepare('UPDATE wallets SET label = ? WHERE chain = ? AND address = ?').bind(body.label || null, chain, a).run();
        if ('watch' in body) await env.DB.prepare('UPDATE wallets SET watch = ? WHERE chain = ? AND address = ?').bind(body.watch ? 1 : 0, chain, a).run();
      }
      return json({ ok: true });
    }
    if (p === '/api/settings' && m === 'POST') {
      const cur = await getSettings(env);
      for (const k of Object.keys(cur)) if (Number(body[k]) > 0) cur[k] = Number(body[k]);
      await setState(env, 'settings', cur);
      if (Array.isArray(body.paused)) await setState(env, 'paused', body.paused.filter(c => CHAIN_INFO[c]));
      return json({ ok: true, settings: cur });
    }
    if (p === '/api/telegram/test' && m === 'POST') {
      const sent = await sendToAll(env, '✅ <b>Tes notifikasi BITRACK</b>\nKalau pesan ini masuk ke iPhone Anda, notifikasi whale sudah siap.');
      return json({ ok: sent > 0, sent });
    }
    if (p === '/api/run' && m === 'POST') {
      const only = q.get('task');
      if (only && only !== 'perp' && only !== 'watch' && !TASKS.includes(only)) return json({ error: 'Tugas tidak dikenal' }, 400);
      return json(await tick(env, only || undefined));
    }
  }
  return json({ error: 'Tidak ditemukan' }, 404);
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) {
      try { return await api(req, env, url, ctx); }
      catch (e) { return json({ error: String(e.message || e) }, 500); }
    }
    return new Response(HTML, {
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' },
    });
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(tick(env));
  },
};
