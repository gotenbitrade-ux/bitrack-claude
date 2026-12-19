# 🐋 BITRACK — Whale Wallet Tracker

Website pemantau wallet besar di **Ethereum, Solana, BNB Chain, dan Hyperliquid (HyperEVM + HyperCore)**.

- Memindai transaksi besar otomatis **setiap menit** (Cloudflare Cron).
- **Menyimpan wallet** yang mengirim/menerima transfer ≥ ambang. Fokusnya whale yang membeli koin di luar koin besar, jadi untuk **transfer spot** wallet **tidak** disimpan bila koinnya ETH/BNB/BTC (termasuk WETH, WBNB, WBTC) atau stablecoin (USDT, USDC, dll.), atau bila salah satu sisi transfer adalah exchange terpusat (daftar bawaan di `src/chains.js`: deposit, penarikan, maupun exchange → exchange). Aturan ini **tidak berlaku untuk perp**: trader perp (termasuk BTC/ETH/BNB) tetap disimpan dan posisinya tetap dicatat di halaman Trader Perp.
- **Notifikasi Telegram** ke iPhone untuk transaksi ≥ $500K (bisa diubah), dan untuk wallet berbintang ⭐ mulai $50K. Transfer **spot** ETH/BTC/BNB (termasuk WETH/WBTC/WBNB), stablecoin, dan transfer yang melibatkan exchange **tidak dikirim** — fokusnya koin yang lebih kecil yang dibeli dalam jumlah besar. Trade & posisi perp tetap dikirim.
- Dashboard web: daftar transaksi besar, daftar wallet, label, bintang, tambah wallet manual, pengaturan.

Semua sumber data publik dan gratis, **tanpa API key berbayar**.

## Trader Perp (Hyperliquid)

Halaman **Trader Perp** mencatat posisi perpetual di Hyperliquid yang nilainya ≥ **$500K** (ambang bisa diubah di Pengaturan):

- Setiap menit pemindai melihat trade besar terbaru di BTC, ETH, SOL, HYPE, XRP, DOGE, SUI, BNB, lalu mengecek posisi trader yang terlibat (6 trader per menit).
- Posisi ≥ ambang dicatat: arah LONG/SHORT, ukuran, entry, leverage, harga likuidasi.
- **PnL live**: posisi terbuka dihitung ulang dari harga mark Hyperliquid setiap 10 detik selama halaman dibuka.
- Posisi yang hilang dari akun trader dipindah ke **Riwayat ditutup** dengan PnL terakhir yang terlihat.
- Notifikasi Telegram dikirim untuk setiap posisi besar yang baru terdeteksi.

Hanya Hyperliquid yang bisa dipantau, karena posisi trader di bursa terpusat (Binance, OKX, dll.) tidak publik.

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
| Hyperliquid | HyperEVM RPC + API `info` HyperCore | Transfer HYPE, WHYPE, USDT0; trade perp besar (BTC/ETH/SOL/HYPE); deposit/withdraw/transfer wallet tersimpan |
| Solana | RPC publik | Whale ditemukan dari pemegang USDC/USDT terbesar + wallet manual; transaksi SOL/USDC/USDT dipantau |

## 100% gratis

Proyek ini sengaja dibuat agar berjalan di paket **Cloudflare Workers Free** dengan API publik gratis saja.
Paket gratis membatasi 10 ms CPU dan 50 request keluar per eksekusi, jadi pemindai bekerja **bergiliran:
satu jaringan per menit** (urutan: Ethereum → BNB → HyperEVM → Solana → HyperCore),
sehingga tiap jaringan dicek kira-kira setiap 5 menit dengan sampel blok terbaru.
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
