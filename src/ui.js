// Halaman web (satu file HTML, tanpa dependensi eksternal)
export const HTML = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>BITRACK · Whale Tracker</title>
<meta name="theme-color" content="#07090d">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🐋</text></svg>">
<style>
:root{--bg:#07090d;--panel:#0e121a;--line:#1c2330;--txt:#e6ebf2;--mut:#7b8798;--acc:#36d7b7;--warn:#ffb547;--bad:#ff5d6c;--good:#3ddc84}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--txt);font:14px/1.45 ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
a{color:var(--acc);text-decoration:none}a:hover{text-decoration:underline}
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.5px}
header{display:flex;align-items:center;gap:16px;padding:14px 20px;border-bottom:1px solid var(--line);position:sticky;top:0;background:rgba(7,9,13,.92);backdrop-filter:blur(8px);z-index:5;flex-wrap:wrap}
.logo{font-weight:800;letter-spacing:.14em;font-size:15px}.logo span{color:var(--acc)}
.live{width:8px;height:8px;border-radius:50%;background:var(--good);box-shadow:0 0 10px var(--good);animation:p 2s infinite}@keyframes p{50%{opacity:.35}}
.prices{display:flex;gap:14px;margin-left:auto;color:var(--mut);font-size:12.5px;flex-wrap:wrap}.prices b{color:var(--txt);font-weight:600}
main{max-width:1280px;margin:0 auto;padding:18px 20px 60px}
.chains{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:10px;margin-bottom:18px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:11px 13px}
.card h4{margin:0 0 4px;font-size:12.5px;font-weight:600;display:flex;align-items:center;gap:7px}
.dot{width:7px;height:7px;border-radius:50%;background:var(--mut);flex:none}.dot.ok{background:var(--good)}.dot.err{background:var(--bad)}
.card .big{font-size:18px;font-weight:700}.card small{color:var(--mut);font-size:11.5px;display:block}
nav{display:flex;gap:4px;border-bottom:1px solid var(--line);margin-bottom:14px}
nav button{background:none;border:0;color:var(--mut);padding:10px 14px;font:inherit;font-weight:600;cursor:pointer;border-bottom:2px solid transparent}
nav button.on{color:var(--txt);border-color:var(--acc)}
.bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
input,select,button.b{background:var(--panel);border:1px solid var(--line);color:var(--txt);border-radius:8px;padding:8px 10px;font:inherit}
input:focus,select:focus{outline:1px solid var(--acc)}
button.b{cursor:pointer;font-weight:600}button.b:hover{border-color:var(--acc)}button.p{background:var(--acc);color:#04201a;border-color:var(--acc)}
.tbl{overflow-x:auto;background:var(--panel);border:1px solid var(--line);border-radius:10px}
table{width:100%;border-collapse:collapse;min-width:760px}
th,td{padding:9px 12px;text-align:left;border-bottom:1px solid var(--line);white-space:nowrap}
th{color:var(--mut);font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.05em}
tr:last-child td{border-bottom:0}tbody tr:hover{background:#121826}
.usd{font-weight:700}.usd.h{color:var(--warn)}.usd.x{color:var(--bad)}
.tag{display:inline-block;padding:2px 7px;border-radius:5px;font-size:11.5px;font-weight:600;background:#1a2130;color:#b8c4d6}
.tag.trade{background:#2a2142;color:#c6a8ff}.tag.deposit{background:#123326;color:#7be3ac}.tag.withdraw{background:#3a1f22;color:#ff9aa3}
.star{cursor:pointer;font-size:16px;color:#444d5c;background:none;border:0}.star.on{color:var(--warn)}
.empty{padding:40px;text-align:center;color:var(--mut)}
.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px}
.card h3{margin:0 0 10px;font-size:14px}.row{display:flex;gap:8px;align-items:center;margin:8px 0;flex-wrap:wrap}.row label{min-width:170px;color:var(--mut)}
.note{color:var(--mut);font-size:12.5px}.ok{color:var(--good)}.bad{color:var(--bad)}
ol{padding-left:18px;margin:6px 0}ol li{margin:4px 0}
#toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:#1b2433;border:1px solid var(--line);padding:10px 16px;border-radius:8px;display:none;z-index:9}
.lnk{cursor:pointer;color:var(--txt)}.lnk:hover{color:var(--acc)}
.chip{display:inline-flex;gap:6px;align-items:center;background:#16202e;border:1px solid var(--line);padding:4px 10px;border-radius:20px;font-size:12.5px}
.chip button{background:none;border:0;color:var(--mut);cursor:pointer}
.wrow{cursor:pointer}
.pos{color:var(--good)}.neg{color:var(--bad)}.b.on2{border-color:var(--acc);color:var(--acc)}
#wmodal{position:fixed;inset:0;background:rgba(3,5,8,.78);z-index:20;overflow:auto;padding:28px 14px}
.mbox{max-width:1040px;margin:0 auto;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:18px 18px 22px;position:relative}
.mbox h4{margin:18px 0 8px;font-size:13px;color:var(--mut);text-transform:uppercase;letter-spacing:.06em}
#wclose{position:absolute;right:12px;top:10px}
</style>
</head>
<body>
<header>
  <div class="live"></div><div class="logo">BIT<span>RACK</span></div>
  <div class="note">Whale tracker · ETH · Solana · BNB · Hyperliquid</div>
  <div class="prices" id="prices"></div>
</header>
<main>
  <div class="chains" id="chains"></div>
  <nav>
    <button data-t="tx" class="on">Transaksi Besar</button>
    <button data-t="wl">Wallet Tersimpan</button>
    <button data-t="pp">Trader Perp</button>
    <button data-t="st">Pengaturan</button>
  </nav>

  <section id="tx">
    <div class="bar">
      <select id="fChain"></select>
      <select id="fMin"><option value="">Semua nilai</option><option value="100000">≥ $100K</option><option value="500000">≥ $500K</option><option value="1000000">≥ $1M</option><option value="10000000">≥ $10M</option></select>
      <select id="fKind"><option value="">Semua jenis</option><option value="transfer">Transfer</option><option value="trade">Trade (HL)</option><option value="deposit">Deposit</option><option value="withdraw">Withdraw</option></select>
      <span id="fWallet"></span>
      <span class="note" id="txCount"></span>
    </div>
    <div class="tbl"><table><thead><tr><th>Waktu</th><th>Jaringan</th><th>Jenis</th><th>Nilai</th><th>Jumlah</th><th>Dari</th><th>Ke</th><th></th></tr></thead><tbody id="txBody"></tbody></table></div>
  </section>

  <section id="wl" hidden>
    <div class="bar">
      <input id="wQ" placeholder="Cari alamat / label…" style="min-width:220px">
      <select id="wChain"></select>
      <select id="wSort"><option value="max">Transfer terbesar</option><option value="total">Total volume</option><option value="recent">Aktivitas terbaru</option><option value="count">Jumlah transaksi</option></select>
      <label class="note"><input type="checkbox" id="wWatch"> Hanya ⭐</label>
      <span class="note" id="wlCount"></span>
    </div>
    <div class="bar" id="addBox">
      <select id="aChain"></select><input id="aAddr" placeholder="Alamat wallet" style="min-width:320px" class="mono"><input id="aLabel" placeholder="Label (opsional)">
      <label class="note"><input type="checkbox" id="aWatch" checked> ⭐ pantau</label>
      <button class="b p" id="aBtn">+ Tambah wallet</button>
    </div>
    <div class="tbl"><table><thead><tr><th></th><th>Jaringan</th><th>Alamat</th><th>Label</th><th>Transfer terbesar</th><th>Total volume</th><th>Tx</th><th>Terakhir aktif</th><th></th></tr></thead><tbody id="wlBody"></tbody></table></div>
  </section>

  <section id="pp" hidden>
    <div class="bar">
      <button class="b on2" data-ps="open">Posisi terbuka</button><button class="b" data-ps="closed">Riwayat ditutup</button>
      <select id="pCoin"><option value="">Semua koin</option></select>
      <select id="pSide"><option value="">Long &amp; Short</option><option>LONG</option><option>SHORT</option></select>
      <span class="note" id="ppCount"></span> <span class="note" id="ppLive"></span>
    </div>
    <div class="tbl"><table><thead><tr><th>Terdeteksi</th><th>Koin</th><th>Arah</th><th>Nilai posisi</th><th>Entry</th><th>Harga kini</th><th>PnL</th><th>ROE</th><th>Lev</th><th>Likuidasi</th><th>Trader</th></tr></thead><tbody id="ppBody"></tbody></table></div>
    <p class="note">Sumber: API publik Hyperliquid. Posisi perp yang nilainya di atas ambang dicatat saat pertama terdeteksi. PnL posisi terbuka dihitung ulang dari harga mark setiap 10 detik; PnL di riwayat adalah PnL terakhir sebelum posisi ditutup.</p>
  </section>

  <section id="st" hidden>
    <div class="grid2">
      <div class="card">
        <h3>🔑 Akses admin</h3>
        <p class="note">Admin key dipakai untuk menambah wallet, mengubah ambang, dan tes notifikasi. Disimpan hanya di browser ini.</p>
        <div class="row"><input id="key" type="password" placeholder="ADMIN_KEY" style="flex:1"><button class="b p" id="keyBtn">Simpan</button></div>
        <div class="note" id="keyStat"></div>
      </div>
      <div class="card">
        <h3>📱 Notifikasi Telegram (iPhone)</h3>
        <div id="tgStat" class="note"></div>
        <ol class="note">
          <li>Di Telegram, chat <b>@BotFather</b> → <code>/newbot</code> → salin token bot.</li>
          <li>Cloudflare → Workers → <b>bitrack</b> → Settings → Variables and Secrets → tambah secret <code>TELEGRAM_BOT_TOKEN</code>.</li>
          <li>Buka bot Anda di Telegram dan kirim <code>/start</code>. Dalam ±1 menit bot membalas "BITRACK terhubung".</li>
        </ol>
        <button class="b" id="tgTest">Kirim tes notifikasi</button>
      </div>
      <div class="card">
        <h3>🐋 Ambang (USD)</h3>
        <div class="row"><label>Simpan wallet jika transfer ≥</label><input id="sWhale" type="number" min="1000" step="1000"></div>
        <div class="row"><label>Notifikasi Telegram jika ≥</label><input id="sAlert" type="number" min="1000" step="1000"></div>
        <div class="row"><label>Wallet ⭐: kirim setiap pergerakan ≥</label><input id="sWatch" type="number" min="100" step="100"></div>
        <div class="row"><label>Posisi perp dicatat jika ≥</label><input id="sPerp" type="number" min="10000" step="10000"></div>
        <div class="row"><label>Jeda jaringan</label><span id="sPause"></span></div>
        <button class="b p" id="sBtn">Simpan pengaturan</button>
      </div>
      <div class="card">
        <h3>⚙️ Pemindai</h3>
        <p class="note" id="modeNote"></p>
        <div class="row" id="runBtns"></div>
        <pre class="mono note" id="runOut" style="white-space:pre-wrap;max-height:240px;overflow:auto"></pre>
      </div>
    </div>
  </section>
</main>
<div id="toast"></div>
<div id="wmodal" hidden><div class="mbox"><button class="b" id="wclose">✕ Tutup</button><div id="wbody"></div></div></div>
<script>
const $=s=>document.querySelector(s);
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let S=null, walletFilter=null;
const KEY=()=>localStorage.getItem('bitrack_key')||'';
const TASKN={eth:'Ethereum',bnb:'BNB Chain',hype:'HyperEVM',sol:'Solana',hypercore:'HyperCore'};
const usd=v=>v>=1e9?'$'+(v/1e9).toFixed(2)+'B':v>=1e6?'$'+(v/1e6).toFixed(2)+'M':v>=1e3?'$'+(v/1e3).toFixed(1)+'K':'$'+Math.round(v);
const ago=t=>{if(!t)return'—';const s=Math.floor(Date.now()/1000)-t;return s<60?s+' dtk':s<3600?Math.floor(s/60)+' mnt':s<86400?Math.floor(s/3600)+' jam':Math.floor(s/86400)+' hari'};
const short=a=>a?(a.length>14?a.slice(0,6)+'…'+a.slice(-4):a):'—';
function exp(c){return S?.chains?.[c]?.explorer||''}
function txUrl(t){if(t.chain==='hype'&&(t.kind!=='transfer'||!t.block))return t.tx_hash.startsWith('tid:')?null:'https://app.hyperliquid.xyz/explorer/tx/'+t.tx_hash;return exp(t.chain)+'/tx/'+t.tx_hash}
function aUrl(c,a){return c==='sol'?'https://solscan.io/account/'+a:c==='hype'?'https://app.hyperliquid.xyz/explorer/address/'+a:exp(c)+'/address/'+a}
function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(t._);t._=setTimeout(()=>t.style.display='none',3500)}
async function call(path,opt={}){opt.headers={'content-type':'application/json','x-admin-key':KEY(),...(opt.headers||{})};const r=await fetch(path,opt);const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||('HTTP '+r.status));return j}
function addrCell(c,a){if(!a)return'<span class="note">—</span>';return '<span class="mono lnk" data-w="'+E(c)+'|'+E(a)+'" title="'+E(a)+'">'+E(short(a))+'</span> <a href="'+E(aUrl(c,a))+'" target="_blank" rel="noopener">↗</a>'}

async function loadStats(){
  S=await call('/api/stats');
  const p=S.prices||{};
  $('#prices').innerHTML=['BTC','ETH','SOL','BNB','HYPE'].filter(k=>p[k]).map(k=>k+' <b>$'+Number(p[k]).toLocaleString('en-US',{maximumFractionDigits:2})+'</b>').join('');
  const w={},t={};S.wallets.forEach(x=>w[x.chain]=x);S.last24h.forEach(x=>t[x.chain]=x);
  $('#chains').innerHTML=Object.keys(TASKN).map(k=>{const ck=k==='hypercore'?'hype':k;const r=S.runs[k];const cls=!r?'':r.ok?'ok':'err';
    const info=!r?'Belum jalan':r.ok?('Scan '+ago(r.at)+' lalu'+(r.found!=null?' · '+r.found+' besar':'')):('Error: '+E(r.error||'').slice(0,60));
    return '<div class="card" title="'+E(r?JSON.stringify(r):'')+'"><h4><span class="dot '+cls+'"></span>'+TASKN[k]+'</h4><div class="big">'+(t[ck]?.c||0)+' <small style="display:inline">tx 24j</small></div><small>'+(w[ck]?.c||0)+' wallet · '+info+'</small></div>'}).join('');
  const opts='<option value="">Semua jaringan</option>'+Object.entries(S.chains).map(([k,v])=>'<option value="'+k+'">'+E(v.name)+'</option>').join('');
  for(const id of ['#fChain','#wChain']){const el=$(id),v=el.value;el.innerHTML=opts;el.value=v}
  const a=$('#aChain'),av=a.value;a.innerHTML=Object.entries(S.chains).map(([k,v])=>'<option value="'+k+'">'+E(v.name)+'</option>').join('');if(av)a.value=av;
  const st=S.settings;if(!$('#sWhale').value){$('#sWhale').value=st.whale_usd;$('#sAlert').value=st.alert_usd;$('#sWatch').value=st.watch_usd;$('#sPerp').value=st.perp_usd}
  if(!$('#sPause').innerHTML)$('#sPause').innerHTML=Object.entries(S.chains).map(([k,v])=>'<label class="note"><input type="checkbox" value="'+k+'" '+(S.paused.includes(k)?'checked':'')+'> '+E(v.name)+'</label>').join(' ');
  $('#tgStat').innerHTML=!S.telegram.token?'<span class="bad">● Token bot belum diisi</span>':S.telegram.chats?'<span class="ok">● Terhubung ke '+S.telegram.chats+' chat</span>':'<span class="bad">● Token ada, tapi belum ada chat. Kirim /start ke bot.</span>';
  $('#modeNote').textContent=S.mode==='paid'?'Mode PAID: semua jaringan dipindai tiap menit dengan jendela blok lebih lebar.':'Gratis: satu jaringan dipindai per menit secara bergiliran, jadi tiap jaringan dicek kira-kira setiap 5 menit. Wallet bertanda ⭐ dicek tiap menit dan setiap pergerakannya dikirim ke Telegram. Tombol di bawah menjalankan pemindaian satu jaringan sekarang juga.';
  if(!S.admin)$('#keyStat').innerHTML='<span class="bad">ADMIN_KEY belum diisi di Cloudflare (Settings → Variables and Secrets).</span>';
}
async function loadTx(){
  const q=new URLSearchParams();if($('#fChain').value)q.set('chain',$('#fChain').value);if($('#fMin').value)q.set('min',$('#fMin').value);if($('#fKind').value)q.set('kind',$('#fKind').value);if(walletFilter)q.set('wallet',walletFilter.a);q.set('limit','200');
  const rows=await call('/api/transfers?'+q);
  $('#fWallet').innerHTML=walletFilter?'<span class="chip mono">'+E(short(walletFilter.a))+' <button id="clrW">✕</button></span>':'';
  $('#txCount').textContent=rows.length+' transaksi';
  const alertU=S?.settings?.alert_usd||5e5;
  $('#txBody').innerHTML=rows.length?rows.map(t=>{const u=txUrl(t);return '<tr><td title="'+new Date(t.ts*1000).toLocaleString('id-ID')+'">'+ago(t.ts)+'</td><td>'+E(S.chains[t.chain]?.name||t.chain)+'</td><td><span class="tag '+E(t.kind)+'">'+E(t.kind)+'</span></td><td class="usd '+(t.usd>=1e7?'x':t.usd>=alertU?'h':'')+'">'+usd(t.usd)+(t.alerted?' 🔔':'')+'</td><td>'+Number(t.amount.toPrecision(6)).toLocaleString('en-US')+' '+E(t.asset)+'</td><td>'+addrCell(t.chain,t.from_addr)+'</td><td>'+addrCell(t.chain,t.to_addr)+'</td><td>'+(u?'<a href="'+E(u)+'" target="_blank" rel="noopener">tx ↗</a>':'')+'</td></tr>'}).join(''):'<tr><td colspan="8" class="empty">Belum ada transaksi besar. Pemindai berjalan otomatis tiap menit.</td></tr>';
}
async function loadWl(){
  const q=new URLSearchParams();if($('#wChain').value)q.set('chain',$('#wChain').value);if($('#wQ').value)q.set('q',$('#wQ').value);q.set('sort',$('#wSort').value);if($('#wWatch').checked)q.set('watch','1');
  const rows=await call('/api/wallets?'+q);
  $('#wlCount').textContent=rows.length+' wallet';
  $('#wlBody').innerHTML=rows.length?rows.map(w=>'<tr class="wrow" data-row="'+E(w.chain)+'|'+E(w.address)+'" title="Klik untuk melihat isi wallet"><td><button class="star '+(w.watch?'on':'')+'" data-star="'+E(w.chain)+'|'+E(w.address)+'|'+w.watch+'">★</button></td><td>'+E(S.chains[w.chain]?.name||w.chain)+'</td><td>'+addrCell(w.chain,w.address)+'</td><td><span class="lnk" data-lbl="'+E(w.chain)+'|'+E(w.address)+'">'+(w.label?E(w.label):'<span class="note">+ label</span>')+'</span> <span class="tag">'+E(w.source)+'</span></td><td class="usd">'+usd(w.max_usd)+'</td><td>'+usd(w.total_usd)+'</td><td>'+w.tx_count+'</td><td>'+ago(w.last_seen)+'</td><td><button class="star" title="Hapus" data-del="'+E(w.chain)+'|'+E(w.address)+'">🗑</button></td></tr>').join(''):'<tr><td colspan="9" class="empty">Belum ada wallet tersimpan.</td></tr>';
}
let pStatus='open';
const fpx=v=>v==null?'—':(v>=1000?Number(v).toLocaleString('en-US',{maximumFractionDigits:1}):Number(Number(v).toPrecision(5)).toString());
const sgn=v=>(v>=0?'+':'-')+usd(Math.abs(v));
async function loadPerp(){
  const rows=await call('/api/perp?status='+pStatus+'&limit=200');
  const coins=[...new Set(rows.map(r=>r.coin))].sort();const pc=$('#pCoin'),pv=pc.value;pc.innerHTML='<option value="">Semua koin</option>'+coins.map(c=>'<option>'+E(c)+'</option>').join('');pc.value=coins.includes(pv)?pv:'';
  const f=rows.filter(r=>(!pc.value||r.coin===pc.value)&&(!$('#pSide').value||r.side===$('#pSide').value));
  $('#ppCount').textContent=f.length+' posisi';
  $('#ppLive').textContent=pStatus==='open'?'· live, diperbarui '+new Date().toLocaleTimeString('id-ID'):'';
  $('#ppBody').innerHTML=f.length?f.map(r=>'<tr><td title="'+new Date(r.opened_at*1000).toLocaleString('id-ID')+'">'+ago(r.opened_at)+(pStatus==='closed'?' · tutup '+ago(r.closed_at)+' lalu':'')+'</td><td><b>'+E(r.coin)+'</b></td><td><span class="tag '+(r.side==='LONG'?'deposit':'withdraw')+'">'+E(r.side)+'</span></td><td class="usd">'+usd(r.notional)+'</td><td>'+fpx(r.entry_px)+'</td><td>'+fpx(r.mark_px)+'</td><td class="usd '+(r.upnl>=0?'pos':'neg')+'">'+sgn(r.upnl)+'</td><td class="'+(r.roe>=0?'pos':'neg')+'">'+(r.roe==null?'—':(r.roe*100).toFixed(1)+'%')+'</td><td>'+(r.leverage?r.leverage+'x':'—')+'</td><td>'+fpx(r.liq_px)+'</td><td>'+addrCell('hype',r.user)+'</td></tr>').join(''):'<tr><td colspan="11" class="empty">'+(pStatus==='open'?'Belum ada posisi perp di atas ambang yang terdeteksi. Pemindai mengecek trader baru setiap menit.':'Belum ada posisi yang ditutup.')+'</td></tr>';
}
document.querySelectorAll('[data-ps]').forEach(b=>b.onclick=()=>{pStatus=b.dataset.ps;document.querySelectorAll('[data-ps]').forEach(x=>x.classList.toggle('on2',x===b));loadPerp().catch(e=>toast(e.message))});
['#pCoin','#pSide'].forEach(s=>$(s).onchange=()=>loadPerp().catch(()=>{}));
setInterval(()=>{if(!$('#pp').hidden&&pStatus==='open')loadPerp().catch(()=>{})},10000);
function tab(t){document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));['tx','wl','pp','st'].forEach(s=>$('#'+s).hidden=s!==t);if(t==='tx')loadTx();if(t==='wl')loadWl();if(t==='pp')loadPerp().catch(e=>toast(e.message))}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>tab(b.dataset.t));
['#fChain','#fMin','#fKind'].forEach(s=>$(s).onchange=loadTx);
['#wChain','#wSort','#wWatch'].forEach(s=>$(s).onchange=loadWl);let qt;$('#wQ').oninput=()=>{clearTimeout(qt);qt=setTimeout(loadWl,300)};
document.body.addEventListener('click',async e=>{
  const el=e.target;
  if(el.id==='clrW'){walletFilter=null;loadTx();return}
  if(el.dataset.w){const [c,a]=el.dataset.w.split('|');openWallet(c,a);return}
  if(el.id==='showUnpriced'){document.querySelectorAll('.unp').forEach(r=>r.hidden=!r.hidden);el.textContent=el.textContent.startsWith('Tampilkan')?'Sembunyikan token tanpa harga':'Tampilkan '+el.dataset.n+' token tanpa harga (kemungkinan spam)';return}
  const row=el.closest&&el.closest('[data-row]');if(row&&!el.closest('button,a,[data-lbl]')){const [c,a]=row.dataset.row.split('|');openWallet(c,a);return}
  if(el.id==='wclose'||el.id==='wmodal'){closeWallet();return}
  try{
    if(el.dataset.star){const [c,a,w]=el.dataset.star.split('|');await call('/api/wallets?chain='+c+'&address='+encodeURIComponent(a),{method:'PATCH',body:JSON.stringify({watch:w!=='1'})});loadWl()}
    if(el.dataset.lbl){const [c,a]=el.dataset.lbl.split('|');const l=prompt('Label untuk '+a);if(l===null)return;await call('/api/wallets?chain='+c+'&address='+encodeURIComponent(a),{method:'PATCH',body:JSON.stringify({label:l})});loadWl()}
    if(el.dataset.del){const [c,a]=el.dataset.del.split('|');if(!confirm('Hapus wallet '+a+' dari daftar?'))return;await call('/api/wallets?chain='+c+'&address='+encodeURIComponent(a),{method:'DELETE'});loadWl()}
  }catch(err){toast(err.message)}
});
$('#aBtn').onclick=async()=>{try{await call('/api/wallets',{method:'POST',body:JSON.stringify({chain:$('#aChain').value,address:$('#aAddr').value,label:$('#aLabel').value,watch:$('#aWatch').checked})});$('#aAddr').value='';$('#aLabel').value='';toast('Wallet ditambahkan');loadWl()}catch(e){toast(e.message)}};
$('#keyBtn').onclick=async()=>{localStorage.setItem('bitrack_key',$('#key').value.trim());try{await call('/api/auth',{method:'POST',body:'{}'});$('#keyStat').innerHTML='<span class="ok">✓ Admin key benar</span>'}catch(e){$('#keyStat').innerHTML='<span class="bad">'+E(e.message)+'</span>'}};
$('#tgTest').onclick=async()=>{try{const r=await call('/api/telegram/test',{method:'POST',body:'{}'});toast(r.sent?'Terkirim ke '+r.sent+' chat':'Belum ada chat terhubung')}catch(e){toast(e.message)}};
$('#sBtn').onclick=async()=>{try{await call('/api/settings',{method:'POST',body:JSON.stringify({whale_usd:$('#sWhale').value,alert_usd:$('#sAlert').value,watch_usd:$('#sWatch').value,perp_usd:$('#sPerp').value,paused:[...document.querySelectorAll('#sPause input:checked')].map(i=>i.value)})});toast('Pengaturan disimpan');loadStats()}catch(e){toast(e.message)}};
$('#runBtns').innerHTML=Object.entries({...TASKN,perp:'Trader Perp'}).map(([k,v])=>'<button class="b" data-run="'+k+'">'+v+'</button>').join('');
$('#runBtns').onclick=async e=>{const k=e.target.dataset.run;if(!k)return;$('#runOut').textContent='Menjalankan '+k+'…';try{const r=await call('/api/run?task='+k,{method:'POST',body:'{}'});$('#runOut').textContent=JSON.stringify(r,null,2);loadStats()}catch(err){$('#runOut').textContent=err.message}};
const fnum=v=>{if(v==null)return'—';v=Number(v);return Math.abs(v)>=1000?v.toLocaleString('en-US',{maximumFractionDigits:2}):Number(v.toPrecision(6)).toLocaleString('en-US',{maximumFractionDigits:8})};
function actUrl(c,h){if(!h||h.startsWith('tid:'))return null;if(c==='sol')return 'https://solscan.io/tx/'+h;if(c==='hype')return 'https://app.hyperliquid.xyz/explorer/tx/'+h;return exp(c)+'/tx/'+h}
function closeWallet(){$('#wmodal').hidden=true;if(location.hash.startsWith('#/wallet/'))history.pushState('',document.title,location.pathname+location.search)}
function routeWallet(){const p=location.hash.split('/');if(p[0]==='#'&&p[1]==='wallet'&&p[2]&&p[3]){showWallet(p[2],p[3])}else $('#wmodal').hidden=true}
window.addEventListener('hashchange',routeWallet);
function openWallet(c,a){const h='#/wallet/'+c+'/'+a;if(location.hash!==h)location.hash=h;else showWallet(c,a)}
async function showWallet(c,a){
  if(!S){try{await loadStats()}catch{}}
  $('#wmodal').hidden=false;$('#wbody').innerHTML='<p class="note">Memuat isi wallet dari blockchain…</p>';
  try{const d=await call('/api/wallet?chain='+encodeURIComponent(c)+'&address='+encodeURIComponent(a));renderWallet(c,a,d);if(await enrichClient(c,a,d)&&location.hash.indexOf(a)>0)renderWallet(c,a,d)}catch(e){$('#wbody').innerHTML='<p class="bad">Gagal memuat: '+E(e.message)+'</p>'}
}
// Ambil data token & riwayat langsung dari browser (kuota gratis per pengguna) bila server dibatasi
async function getJ(u){const r=await fetch(u,{headers:{accept:'application/json'}});if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();if(j&&j.error)throw new Error(j.error.message||'error');return j}
async function enrichClient(c,a,d){
  if(c!=='eth'&&c!=='bnb')return false;
  const nat=c==='eth'?'ETH':'BNB',base=c==='eth'?'https://api.ethplorer.io':'https://api.binplorer.com',me=a.toLowerCase();let changed=false;
  if(!d.balances.some(b=>b.symbol!==nat)){
    $('#wbody').insertAdjacentHTML('afterbegin','<p class="note" id="enrNote">Memuat daftar token dari browser…</p>');
    let toks=null;
    if(c==='eth'){try{const j=await getJ('https://eth.blockscout.com/api/v2/addresses/'+a+'/tokens?type=ERC-20');toks=(j.items||[]).map(it=>{const t=it.token||{},dec=Number(t.decimals||0),amount=Number(it.value||0)/Math.pow(10,dec),price=Number(t.exchange_rate)||0;return{symbol:t.symbol||'?',name:t.name||'',amount,usd:price?amount*price:null,price:price||null}})}catch(e){}}
    if(!toks){try{const i=await getJ(base+'/getAddressInfo/'+a+'?apiKey=freekey');toks=(i.tokens||[]).map(t=>{const ti=t.tokenInfo||{},dec=Number(ti.decimals||0),amount=(t.rawBalance?Number(t.rawBalance):Number(t.balance||0))/Math.pow(10,dec),price=Number(ti.price&&ti.price.rate)||0;return{symbol:ti.symbol||'?',name:ti.name||'',amount,usd:price?amount*price:null,price:price||null}})}catch(e){}}
    if(toks){d.balances=d.balances.concat(toks.filter(b=>b.amount>0));d.errors=d.errors.filter(e=>e.indexOf('daftar token')!==0);changed=true}
  }
  if(!d.activity.length){
    try{const h=await getJ(base+'/getAddressHistory/'+a+'?apiKey=freekey&limit=25');for(const o of h.operations||[]){const ti=o.tokenInfo||{},dec=Number(ti.decimals||0),amount=Number(o.value||0)/Math.pow(10,dec),price=Number(ti.price&&ti.price.rate)||0,out=String(o.from).toLowerCase()===me;d.activity.push({ts:o.timestamp,hash:o.transactionHash,asset:ti.symbol||'?',amount,usd:price?amount*price:null,dir:out?'keluar':'masuk',cp:out?o.to:o.from})}d.errors=d.errors.filter(e=>e.indexOf('riwayat token')!==0);changed=true}catch(e){}
    try{const t=await getJ(base+'/getAddressTransactions/'+a+'?apiKey=freekey&limit=15');for(const x of t||[]){if(!(Number(x.value)>0))continue;const out=String(x.from).toLowerCase()===me;d.activity.push({ts:x.timestamp,hash:x.hash,asset:nat,amount:Number(x.value),usd:Number(x.usdValue)||null,dir:out?'keluar':'masuk',cp:out?x.to:x.from,failed:x.success===false})}changed=true}catch(e){}
    d.activity.sort((p,q)=>q.ts-p.ts);
  }
  if(changed){d.balances.sort((p,q)=>(q.usd==null?-1:q.usd)-(p.usd==null?-1:p.usd));d.total_usd=d.balances.reduce((s,b)=>s+(b.usd||0),0);d.unpriced=d.balances.filter(b=>b.usd==null).length}
  const n=$('#enrNote');if(n)n.remove();
  return changed;
}
function renderWallet(c,a,d){
  const w=d.wallet;
  let h='<div class="note">'+E(S.chains[c]?.name||c)+(w&&w.label?' · <b style="color:var(--txt)">'+E(w.label)+'</b>':'')+(w&&w.watch?' ⭐':'')+'</div>';
  h+='<h3 class="mono" style="word-break:break-all;margin:4px 90px 8px 0">'+E(a)+' <a href="'+E(aUrl(c,a))+'" target="_blank" rel="noopener">explorer ↗</a></h3>';
  h+='<div style="font-size:26px;font-weight:800">'+usd(d.total_usd||0)+'</div><div class="note">Total nilai aset yang punya harga'+(d.unpriced?' · '+d.unpriced+' token tanpa harga':'')+(d.cached?' · data maks. 2 menit lalu':'')+'</div>';
  if(d.errors&&d.errors.length)h+='<p class="note bad">⚠ Sebagian data gagal dimuat: '+d.errors.map(E).join(' · ')+'</p>';
  if(d.perp&&d.perp.positions.length){h+='<h4>Posisi perp Hyperliquid · nilai akun '+usd(d.perp.accountValue)+'</h4><div class="tbl"><table><thead><tr><th>Koin</th><th>Arah</th><th>Nilai</th><th>Entry</th><th>PnL</th><th>ROE</th><th>Lev</th><th>Likuidasi</th></tr></thead><tbody>'+d.perp.positions.map(p=>'<tr><td><b>'+E(p.coin)+'</b></td><td><span class="tag '+(p.side==='LONG'?'deposit':'withdraw')+'">'+p.side+'</span></td><td class="usd">'+usd(p.notional)+'</td><td>'+fpx(p.entry)+'</td><td class="usd '+(p.pnl>=0?'pos':'neg')+'">'+sgn(p.pnl)+'</td><td class="'+((p.roe||0)>=0?'pos':'neg')+'">'+(p.roe==null?'—':(p.roe*100).toFixed(1)+'%')+'</td><td>'+(p.lev?p.lev+'x':'—')+'</td><td>'+fpx(p.liq)+'</td></tr>').join('')+'</tbody></table></div>'}
  const nUnp=d.balances.filter(b=>b.usd==null).length;
  h+='<h4>Aset ('+(d.balances.length-nUnp)+' dengan harga)</h4><div class="tbl"><table><thead><tr><th>Aset</th><th>Jumlah</th><th>Harga</th><th>Nilai</th></tr></thead><tbody>'+(d.balances.length?d.balances.map(b=>'<tr'+(b.usd==null?' class="unp" hidden':'')+'><td><b>'+E(b.symbol)+'</b> <span class="note">'+E(b.name||'')+'</span></td><td>'+fnum(b.amount)+'</td><td>'+(b.price?'$'+fpx(b.price):'—')+'</td><td class="usd">'+(b.usd==null?'<span class="note">—</span>':usd(b.usd))+'</td></tr>').join(''):'<tr><td colspan="4" class="empty">Tidak ada aset di wallet ini.</td></tr>')+'</tbody></table></div>'+(nUnp?'<button class="b" style="margin-top:8px" id="showUnpriced" data-n="'+nUnp+'">Tampilkan '+nUnp+' token tanpa harga (kemungkinan spam)</button>':'');
  h+='<h4>Aktivitas terbaru</h4><div class="tbl"><table><thead><tr><th>Waktu</th><th>Jenis</th><th>Aset</th><th>Nilai</th><th>Lawan</th><th></th></tr></thead><tbody>'+(d.activity.length?d.activity.map(x=>{const u=actUrl(c,x.hash);return '<tr><td title="'+(x.ts?new Date(x.ts*1000).toLocaleString('id-ID'):'')+'">'+ago(x.ts)+'</td><td><span class="tag '+(x.dir==='masuk'?'deposit':x.dir==='keluar'?'withdraw':'')+'">'+E(x.dir)+'</span>'+(x.failed?' <span class="bad">gagal</span>':'')+'</td><td>'+(x.asset?fnum(x.amount)+' '+E(x.asset)+(x.px?' @ '+fpx(x.px):''):'<span class="note">'+E(x.memo||'lihat di explorer')+'</span>')+'</td><td class="usd">'+(x.usd==null?'—':usd(x.usd))+(x.pnl?' <span class="'+(x.pnl>=0?'pos':'neg')+'">'+sgn(x.pnl)+'</span>':'')+'</td><td>'+(x.cp?addrCell(c,x.cp):'')+'</td><td>'+(u?'<a href="'+E(u)+'" target="_blank" rel="noopener">tx ↗</a>':'')+'</td></tr>'}).join(''):'<tr><td colspan="6" class="empty">Belum ada aktivitas terbaru.</td></tr>')+'</tbody></table></div>';
  h+='<h4>Transaksi besar yang tercatat BITRACK</h4><div class="tbl"><table><thead><tr><th>Waktu</th><th>Jenis</th><th>Nilai</th><th>Jumlah</th><th>Dari</th><th>Ke</th></tr></thead><tbody>'+(d.big.length?d.big.map(t=>'<tr><td>'+ago(t.ts)+'</td><td><span class="tag '+E(t.kind)+'">'+E(t.kind)+'</span></td><td class="usd">'+usd(t.usd)+'</td><td>'+fnum(t.amount)+' '+E(t.asset)+'</td><td>'+addrCell(t.chain,t.from_addr)+'</td><td>'+addrCell(t.chain,t.to_addr)+'</td></tr>').join(''):'<tr><td colspan="6" class="empty">Belum ada transaksi di atas ambang yang terekam untuk wallet ini.</td></tr>')+'</tbody></table></div>';
  h+='<p class="note">Sumber gratis: '+(c==='eth'?'Blockscout, RPC publik & Ethplorer':c==='bnb'?'Binplorer':c==='sol'?'RPC publik Solana':'API publik Hyperliquid')+'. Klik alamat lain untuk membuka isinya.</p>';
  $('#wbody').innerHTML=h;$('#wmodal').scrollTop=0;
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeWallet()});
routeWallet();
$('#key').value=KEY();
(async()=>{try{await loadStats();await loadTx()}catch(e){toast(e.message)}})();
setInterval(async()=>{try{await loadStats();if(!$('#tx').hidden)loadTx()}catch{}},30000);
</script>
</body>
</html>`;
