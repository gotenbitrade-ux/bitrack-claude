// Bot Telegram: polling getUpdates (tanpa webhook, jadi tidak tergantung domain) + kirim alert.
import { CHAIN_INFO } from './chains.js';
import { getState, setState, now } from './db.js';

const api = (env, method, body) =>
  fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  }).then(r => r.json());

export const fmtUsd = v => '$' + (v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : v.toFixed(0));
const short = a => (a ? (a.length > 14 ? a.slice(0, 6) + '…' + a.slice(-4) : a) : '—');
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export function txUrl(t) {
  if (t.chain === 'hype' && (t.kind !== 'transfer' || !t.block)) {
    return t.hash.startsWith('tid:') ? null : `https://app.hyperliquid.xyz/explorer/tx/${t.hash}`;
  }
  return `${CHAIN_INFO[t.chain].explorer}/tx/${t.hash}`;
}
export function addrUrl(chain, a) {
  if (chain === 'sol') return `https://solscan.io/account/${a}`;
  if (chain === 'hype') return `https://app.hyperliquid.xyz/explorer/address/${a}`;
  return `${CHAIN_INFO[chain].explorer}/address/${a}`;
}

export async function pollTelegram(env) {
  if (!env.TELEGRAM_BOT_TOKEN) return { ok: false, reason: 'TELEGRAM_BOT_TOKEN belum diisi' };
  const offset = await getState(env, 'tg:offset', 0);
  const j = await api(env, 'getUpdates', { offset, timeout: 0, allowed_updates: ['message'] });
  if (!j.ok) return { ok: false, reason: j.description };
  let maxId = offset - 1;
  for (const u of j.result) {
    maxId = Math.max(maxId, u.update_id);
    const m = u.message;
    if (!m?.text) continue;
    const chatId = String(m.chat.id);
    const text = m.text.trim();
    const known = await env.DB.prepare('SELECT 1 FROM chats WHERE chat_id = ?').bind(chatId).first();
    if (text.startsWith('/start')) {
      const count = (await env.DB.prepare('SELECT COUNT(*) c FROM chats').first()).c;
      const key = text.split(/\s+/)[1];
      if (known) await reply(env, chatId, '✅ Chat ini sudah terhubung ke BITRACK.');
      else if (count === 0 || (env.ADMIN_KEY && key === env.ADMIN_KEY)) {
        await env.DB.prepare('INSERT INTO chats (chat_id, name, created) VALUES (?, ?, ?)')
          .bind(chatId, m.chat.username || m.chat.first_name || m.chat.title || '', now()).run();
        await reply(env, chatId, '🐋 <b>BITRACK terhubung!</b>\nNotifikasi transaksi whale akan dikirim ke chat ini.\n\nPerintah: /status, /stop');
      } else await reply(env, chatId, '🔒 Bot ini privat. Kirim <code>/start ADMIN_KEY</code> untuk menghubungkan chat ini.');
    } else if (!known) {
      continue;
    } else if (text.startsWith('/stop')) {
      await env.DB.prepare('DELETE FROM chats WHERE chat_id = ?').bind(chatId).run();
      await reply(env, chatId, '🔕 Notifikasi dimatikan. Kirim /start untuk menyalakan lagi.');
    } else if (text.startsWith('/status')) {
      const w = (await env.DB.prepare('SELECT COUNT(*) c FROM wallets').first()).c;
      const t = (await env.DB.prepare('SELECT COUNT(*) c FROM transfers WHERE ts > ?').bind(now() - 86400).first()).c;
      await reply(env, chatId, `📊 <b>Status BITRACK</b>\nWallet tersimpan: ${w}\nTransaksi besar 24 jam: ${t}`);
    }
  }
  if (j.result.length) await setState(env, 'tg:offset', maxId + 1);
  return { ok: true, updates: j.result.length };
}

const reply = (env, chat_id, text) =>
  api(env, 'sendMessage', { chat_id, text, parse_mode: 'HTML', disable_web_page_preview: true });

export async function sendToAll(env, text) {
  if (!env.TELEGRAM_BOT_TOKEN) return 0;
  const chats = (await env.DB.prepare('SELECT chat_id FROM chats').all()).results;
  let sent = 0;
  for (const c of chats) {
    const r = await reply(env, c.chat_id, text);
    if (r.ok) sent++;
  }
  return sent;
}

export function alertText(list, watched) {
  const lines = list.slice(0, 8).map(t => {
    const url = txUrl(t);
    const star = watched.has(t.from) || watched.has(t.to) ? '⭐ ' : '';
    const kind = t.kind === 'trade' ? '📈 TRADE' : t.kind === 'deposit' ? '📥 DEPOSIT' : t.kind === 'withdraw' ? '📤 WITHDRAW' : '🔁 TRANSFER';
    return `${star}<b>${kind} ${fmtUsd(t.usd)}</b> — ${esc(CHAIN_INFO[t.chain].name)}\n` +
      `${Number(t.amount.toPrecision(6)).toLocaleString('en-US')} ${esc(t.asset)}\n` +
      `Dari: <code>${short(t.from)}</code>\nKe: <code>${short(t.to)}</code>` +
      (url ? `\n<a href="${url}">Lihat transaksi</a>` : '');
  });
  const more = list.length > 8 ? `\n\n…dan ${list.length - 8} transaksi lainnya (lihat di website)` : '';
  return '🐋 <b>WHALE ALERT</b>\n\n' + lines.join('\n\n') + more;
}
