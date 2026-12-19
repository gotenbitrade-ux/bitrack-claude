# 🐋 BITRACK — Whale Wallet Tracker

Website pemantau wallet besar di **Ethereum, Solana, BNB Chain, Hyperliquid (HyperEVM + HyperCore), Robinhood Chain, dan Base (Coinbase)**.

- Memindai transaksi besar otomatis **setiap menit** (Cloudflare Cron).
- **Menyimpan wallet** yang mengirim/menerima transfer ≥ ambang (default $100K).
- **Notifikasi Telegram** ke iPhone untuk transaksi ≥ $500K (bisa diubah), dan untuk wallet berbintang ⭐ mulai $50K.
- Dashboard web: daftar transaksi besar, daftar wallet, label, bintang, tambah wallet manual, pengaturan.

Semua sumber data publik dan gratis, **tanpa API key berbayar**.

## Arsitektur

| Bagian | Teknologi |
|---|---|
| Website + API | Cloudflare Worker (`src/index.js`, halaman di `src/ui.js`) |
| Database | Cloudflare D1 (`schema.sql`) |
| Penjadwal | Cron Trigger `* * * * *` |
| Notifikasi | Bot Telegram (polling `getUpdates`, tidak perlu webhook) |
| Harga | Hyperliquid `allMids`, cadangan CoinGecko |

### Cara tiap jaringan dipantau

| Jaringan | Sumber | Yang dideteksi |
|---|---|---|
| Ethereum | RPC publik (publicnode, drpc) | Transfer ETH, USDT, USDC, WETH, WBTC |
| BNB Chain | RPC publik | Transfer BNB, USDT, USDC, WBNB |
| Base (Coinbase) | `mainnet.base.org` | Transfer ETH, USDC, WETH |
| Hyperliquid | HyperEVM RPC + API `info` HyperCore | Transfer HYPE, WHYPE, USDT0; trade perp besar (BTC/ETH/SOL/HYPE); deposit/withdraw/transfer wallet tersimpan |
| Robinhood Chain | `rpc.mainnet.chain.robinhood.com` | Transfer ETH native |
| Solana | RPC publik | Whale ditemukan dari pemegang USDC/USDT terbesar + wallet manual; transaksi SOL/USDC/USDT dipantau |

## 100% gratis

Proyek ini sengaja dibuat agar berjalan di paket **Cloudflare Workers Free** dengan API publik gratis saja.
Paket gratis membatasi 10 ms CPU dan 50 request keluar per eksekusi, jadi pemindai bekerja **bergiliran:
satu jaringan per menit** (urutan: Ethereum → BNB → Base → HyperEVM → Robinhood → Solana → HyperCore),
sehingga tiap jaringan dicek kira-kira setiap 7 menit dengan sampel blok terbaru.
Artinya ini menangkap *contoh* transaksi whale, bukan setiap transaksi.

(Variabel `MODE=paid` tetap tersedia di kode kalau suatu saat ingin memindai semua jaringan tiap menit.)

## Setup

1. **Secret di Cloudflare** (Workers → `bitrack` → Settings → Variables and Secrets):
   - `ADMIN_KEY` — kata sandi bebas buatan Anda untuk aksi admin di website.
   - `TELEGRAM_BOT_TOKEN` — token dari [@BotFather](https://t.me/BotFather) (`/newbot`).
2. Buka bot Anda di Telegram, kirim `/start`. Chat pertama otomatis jadi pemilik.
   Chat lain harus mengirim `/start ADMIN_KEY`.
3. Buka website → **Pengaturan** → isi admin key → klik **Kirim tes notifikasi**.

Perintah bot: `/status`, `/stop`.

## Deploy manual (opsional)

```bash
npm install
npx wrangler d1 create bitrack-db      # salin database_id ke wrangler.jsonc
npm run db:init
npx wrangler secret put ADMIN_KEY
npx wrangler secret put TELEGRAM_BOT_TOKEN
npm run deploy
```

## Domain sendiri

Cloudflare → Workers → `bitrack` → Settings → Domains & Routes → **Add Custom Domain**
(domain harus sudah aktif di akun Cloudflare yang sama).

## Tes

```bash
npm test   # tes offline dengan data tiruan (butuh Node 22+)
```
