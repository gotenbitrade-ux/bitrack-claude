// Konfigurasi jaringan. Semua RPC di sini publik & gratis (tanpa API key).
// maxBlocks   = jumlah blok terakhir yang dipindai untuk transfer token (eth_getLogs)
// nativeBlocks = jumlah blok terakhir yang dibaca penuh untuk transfer koin native
// Di mode "paid" kedua angka ini dikali SCAN_SCALE.

export const TRANSFER_TOPIC =
  '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

export const EVM_CHAINS = {
  eth: {
    name: 'Ethereum',
    rpc: ['https://ethereum-rpc.publicnode.com', 'https://eth.drpc.org'],
    native: 'ETH', price: 'ETH',
    explorer: 'https://etherscan.io',
    maxBlocks: 3, nativeBlocks: 1,
    tokens: [
      { symbol: 'USDT', address: '0xdac17f958d2ee523a2206206994597c13d831ec7', decimals: 6, price: 'USD' },
      { symbol: 'USDC', address: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', decimals: 6, price: 'USD' },
      { symbol: 'WETH', address: '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2', decimals: 18, price: 'ETH' },
      { symbol: 'WBTC', address: '0x2260fac5e5542a773aa44fbcfedf7c193bc2c599', decimals: 8, price: 'BTC' },
    ],
  },
  bnb: {
    name: 'BNB Chain',
    rpc: ['https://bsc-rpc.publicnode.com', 'https://bsc-dataseed.bnbchain.org'],
    native: 'BNB', price: 'BNB',
    explorer: 'https://bscscan.com',
    maxBlocks: 3, nativeBlocks: 1,
    tokens: [
      { symbol: 'USDT', address: '0x55d398326f99059ff775485246999027b3197955', decimals: 18, price: 'USD' },
      { symbol: 'USDC', address: '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d', decimals: 18, price: 'USD' },
      { symbol: 'WBNB', address: '0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c', decimals: 18, price: 'BNB' },
    ],
  },
  base: {
    name: 'Base (Coinbase)',
    rpc: ['https://mainnet.base.org', 'https://base.drpc.org', 'https://base-rpc.publicnode.com'],
    native: 'ETH', price: 'ETH',
    explorer: 'https://basescan.org',
    maxBlocks: 10, nativeBlocks: 1,
    tokens: [
      { symbol: 'USDC', address: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', decimals: 6, price: 'USD' },
      { symbol: 'WETH', address: '0x4200000000000000000000000000000000000006', decimals: 18, price: 'ETH' },
    ],
  },
  hype: {
    name: 'Hyperliquid (HyperEVM)',
    rpc: ['https://rpc.hyperliquid.xyz/evm'],
    native: 'HYPE', price: 'HYPE',
    explorer: 'https://hyperevmscan.io',
    maxBlocks: 20, nativeBlocks: 2,
    tokens: [
      { symbol: 'WHYPE', address: '0x5555555555555555555555555555555555555555', decimals: 18, price: 'HYPE' },
      { symbol: 'USDT0', address: '0xb8ce59fc3717ada4c02eadf9682a9e934f625ebb', decimals: 6, price: 'USD' },
    ],
  },
  robinhood: {
    name: 'Robinhood Chain',
    rpc: ['https://rpc.mainnet.chain.robinhood.com'],
    native: 'ETH', price: 'ETH',
    explorer: 'https://robinhoodchain.blockscout.com',
    maxBlocks: 0, nativeBlocks: 8,
    tokens: [],
  },
};

export const CHAIN_INFO = {
  eth: { name: 'Ethereum', explorer: 'https://etherscan.io' },
  bnb: { name: 'BNB Chain', explorer: 'https://bscscan.com' },
  base: { name: 'Base (Coinbase)', explorer: 'https://basescan.org' },
  hype: { name: 'Hyperliquid', explorer: 'https://hyperevmscan.io' },
  robinhood: { name: 'Robinhood Chain', explorer: 'https://robinhoodchain.blockscout.com' },
  sol: { name: 'Solana', explorer: 'https://solscan.io' },
};

export const SOL_RPC = ['https://solana-rpc.publicnode.com', 'https://api.mainnet-beta.solana.com'];
export const SOL_MINTS = {
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { symbol: 'USDC', price: 'USD' },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: { symbol: 'USDT', price: 'USD' },
  So11111111111111111111111111111111111111112: { symbol: 'wSOL', price: 'SOL' },
};

export const HL_INFO = 'https://api.hyperliquid.xyz/info';
export const HL_TRADE_COINS = ['BTC', 'ETH', 'SOL', 'HYPE'];

export const ZERO = '0x0000000000000000000000000000000000000000';

// Urutan rotasi tugas cron (mode free: 1 tugas per menit)
export const TASKS = ['eth', 'bnb', 'base', 'hype', 'robinhood', 'sol', 'hypercore'];
