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
};

export const CHAIN_INFO = {
  eth: { name: 'Ethereum', explorer: 'https://etherscan.io' },
  bnb: { name: 'BNB Chain', explorer: 'https://bscscan.com' },
  hype: { name: 'Hyperliquid', explorer: 'https://hyperevmscan.io' },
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
export const TASKS = ['eth', 'bnb', 'hype', 'sol', 'hypercore'];

// Koin besar: transfernya tidak membuat wallet baru disimpan (fokus ke whale yang membeli koin lebih kecil)
export const MAJOR_ASSETS = new Set(['ETH', 'WETH', 'BNB', 'WBNB', 'BTC', 'WBTC']);
export const baseAsset = a => String(a || '').split(/[- ]/)[0].toUpperCase();
// Stablecoin: transfernya juga tidak membuat wallet baru disimpan (bukan pembelian koin kecil)
export const STABLE_ASSETS = new Set(['USDT', 'USDC', 'USDT0', 'DAI', 'FDUSD', 'USDE', 'PYUSD', 'TUSD']);

// Alamat hot wallet exchange terpusat (daftar bawaan, huruf kecil). Tidak pernah disimpan sebagai whale.
export const EXCHANGES = new Set([
  // Binance
  '0x28c6c06298d514db089934071355e5743bf21d60', '0x21a31ee1afc51d94c2efccaa2092ad1028285549',
  '0xdfd5293d8e347dfe59e90efd55b2956a1343963d', '0x56eddb7aa87536c09ccc2793473599fd21a8b17f',
  '0x9696f59e4d72e237be84ffd425dcad154bf96976', '0xf977814e90da44bfa03b6295a0616a897441acec',
  '0xbe0eb53f46cd790cd13851d5eff43d12404d33e8', '0x5a52e96bacdabb82fd05763e25335261b270efcb',
  '0x3f5ce5fbfe3e9af3971dd833d26ba9b5c936f0be', '0xd551234ae421e3bcba99a0da6d736074f22192ff',
  '0x564286362092d8e7936f0549571a803b203aaced', '0x0681d8db095565fe8a346fa0277bffde9c0edbbf',
  '0xfe9e8709d3215310075d67e3ed32a380ccf451c8', '0x4e9ce36e442e55ecd9025b9a6e0d88485d628a67',
  '0x8894e0a0c962cb723c1976a4421c95949be2d4e3', '0xe2fc31f816a9b94326492132018c3aecc4a93ae1',
  // Coinbase
  '0x71660c4005ba85c37ccec55d0c4493e66fe775d3', '0x503828976d22510aad0201ac7ec88293211d23da',
  '0xddfabcdc4d8ffc6d5beaf154f18b778f892a0740', '0x3cd751e6b0078be393132286c442345e5dc49699',
  '0xb5d85cbf7cb3ee0d56b3bb207d5fc4b82f43f511', '0xeb2629a2734e272bcc07bda959863f316f4bd4cf',
  '0xa9d1e08c7793af67e9d92fe308d5697fb81d3e43', '0x77696bb39917c91a0c3908d577d5e322095425ca',
  // OKX
  '0x6cc5f688a315f3dc28a7781717a9a798a59fda7b', '0x236f9f97e0e62388479bf9e5ba4889e46b0273c3',
  '0xa7efae728d2936e78bda97dc267687568dd593f3',
  // Kraken, Bybit, Bitfinex, Gemini, KuCoin, Gate, HTX, Crypto.com, Bitget, MEXC
  '0x2910543af39aba0cd09dbb2d50200b3e800a63d2', '0x267be1c1d684f78cb4f6a176c4911b741e4ffdc0',
  '0xf89d7b9c864f589bbf53a82105107622b35eaa40',
  '0x77134cbc06cb00b66f4c7e623d5fdbf6777635ec', '0x742d35cc6634c0532925a3b844bc454e4438f44e',
  '0xd24400ae8bfebb18ca49be86258a3c749cf46853',
  '0x2b5634c42055806a59e9107ed44d43c426e58258', '0xd6216fc19db775df9774a6e33526131da7d19a2c',
  '0x0d0707963952f2fba59dd06f2b425ace40b492fe',
  '0xab5c66752a9e8167967685f1450532fb96d5d24f', '0x46705dfff24256421a05d056c29e81bdc09723b8',
  '0x6262998ced04146fa42253a5c0af90ca02dfd2a3', '0x46340b20830761efd32832a74d7169b29feb9758',
  '0x5bdf85216ec1e38d6458c870992a69e38e03f7ef',
  '0x75e89d5979e4f6fba9f97c104c2f0afb3f1dcb88',
]);
export const isExchange = a => !!a && EXCHANGES.has(String(a).toLowerCase());
