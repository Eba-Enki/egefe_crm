// ════ SİPARİŞLER ════
var siparislerPage=1;var _siparisFilterHash='';
function setSiparislerPage(n){siparislerPage=n;renderSiparisler();}
var faturalarPage=1;var _faturaFilterHash='';
function setFaturalarPage(n){faturalarPage=n;renderFaturalar();}
const SP_DURUM_LIST=['Hazırlanıyor','Kısmi Teslimat','Teslim Edildi','İptal'];
const SP_DURUM_CSS={'Hazırlanıyor':'badge-yeni','Kısmi Teslimat':'badge-sf','Teslim Edildi':'badge-teslim','İptal':'badge-reddedildi','Fatura Edildi':'badge-onaylandi'};
const ARSIV_SIPARISLER=['Fatura Edildi','İptal'];
const ARSIV_FATURALAR=['Ödendi'];
let siparisTab='aktif';
let faturaTab='aktif';

function switchSiparisTab(tab){
  siparisTab=tab;
  var aktifBtn=document.getElementById('tab-siparis-aktif');
  var arsivBtn=document.getElementById('tab-siparis-arsiv');
  if(aktifBtn)aktifBtn.classList.toggle('active',tab==='aktif');
  if(arsivBtn)arsivBtn.classList.toggle('active',tab==='arsiv');
  var e=document.getElementById('sp-f-durum');if(e)e.value='';
  renderSiparisler();
}
function switchFaturaTab(tab){
  faturaTab=tab;
  var aktifBtn=document.getElementById('tab-fatura-aktif');
  var arsivBtn=document.getElementById('tab-fatura-arsiv');
  if(aktifBtn)aktifBtn.classList.toggle('active',tab==='aktif');
  if(arsivBtn)arsivBtn.classList.toggle('active',tab==='arsiv');
  var e=document.getElementById('ft-f-durum');if(e)e.value='';
  renderFaturalar();
}

// ════ SİPARİŞLER — API ════
async function loadSiparisler(){
  try{
    var res=await apiGet('siparisler');
    state.siparisler=res.siparisler||[];
  }catch(e){
    toast(e.message||'Siparişler yüklenemedi.','error');
    state.siparisler=state.siparisler||[];
  }
  renderSiparisler();
}
async function updateSiparisDurum(siparisId,changes){
  var idx=state.siparisler.findIndex(function(x){return x.id===siparisId;});
  if(idx<0)return null;
  try{
    var res=await apiPut('siparisler',Object.assign({},state.siparisler[idx],changes,{id:siparisId}));
    state.siparisler[idx]=res.siparis;
    return res.siparis;
  }catch(e){
    toast(e.message||'Sipariş güncellenemedi.','error');
    return null;
  }
}

async function quickSiparisDurumChange(sid,yeni){
  var idx=(state.siparisler||[]).findIndex(function(x){return x.id===sid;});
  if(idx<0)return;
  var tekId=state.siparisler[idx].teklifId;
  var oncekiDurum=state.siparisler[idx].durum;
  var updated=await updateSiparisDurum(sid,{durum:yeni});
  if(!updated)return;
  if(yeni==='İptal'&&tekId&&oncekiDurum!=='İptal'){
    var ti=state.teklifler.findIndex(function(x){return x.id===tekId;});
    if(ti>=0)teklifYerelDurum(state.teklifler[ti],'Reddedildi','Sipariş İptal');
  }
  renderSiparisler();
  toast('Sipariş durumu: '+yeni,'success');
}

async function siparisGeriAl(sid){
  showConfirm('Sipariş "Hazırlanıyor" durumuna geri alınacak ve teslim edilen miktarlar sıfırlanacak. Onaylıyor musunuz?',async function(){
    var sp=(state.siparisler||[]).find(function(x){return x.id===sid;});
    if(!sp)return;
    var satirlarSifir=(sp.satirlar||[]).map(function(s){return Object.assign({},s,{gonderilen:0});});
    var updated=await updateSiparisDurum(sid,{durum:'Hazırlanıyor',satirlar:satirlarSifir});
    if(!updated)return;
    renderSiparisler();
    toast('Sipariş Hazırlanıyor durumuna alındı.','success');
  });
}

var SP_GECIS={
  'Hazırlanıyor':['İptal'],
  'Kısmi Teslimat':['İptal'],
  'Teslim Edildi':[]
};
function showSiparisDurumMenu(sid,btnEl){
  document.querySelectorAll('.durum-quick-menu').forEach(function(m){m.remove();});
  var s=(state.siparisler||[]).find(function(x){return x.id===sid;});
  if(!s)return;
  var izinliDurumlar=SP_GECIS[s.durum];
  if(!izinliDurumlar||!izinliDurumlar.length)return;
  var menu=document.createElement('div');
  menu.className='durum-quick-menu';
  menu.style.cssText='position:fixed;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;z-index:600;min-width:170px;box-shadow:0 8px 24px rgba(0,0,0,.5);overflow:hidden;';
  menu.innerHTML=izinliDurumlar.map(function(d){
    var isIptal=d==='İptal';
    return '<div onmousedown="event.stopPropagation();quickSiparisDurumChange(\''+sid+'\',\''+d+'\');document.querySelectorAll(\'.durum-quick-menu\').forEach(function(m){m.remove();});" style="padding:9px 14px;font-size:13px;cursor:pointer;color:'+(isIptal?'var(--red)':'var(--text2)')+'">'+d+'</div>';
  }).join('');
  document.body.appendChild(menu);
  var r=btnEl.getBoundingClientRect();
  menu.style.top=(r.bottom+2)+'px';
  menu.style.left=Math.max(8,r.right-170)+'px';
  setTimeout(function(){document.addEventListener('click',function _c(){menu.remove();document.removeEventListener('click',_c);});},10);
}

function showTeklifDurumMenu(tid,btnEl){
  document.querySelectorAll('.durum-quick-menu').forEach(function(m){m.remove();});
  var t=state.teklifler.find(function(x){return x.id===tid;});
  if(!t)return;
  var SATIS_DUR=['Reddedildi'];
  var SERVIS_DUR=['İletildi','Kabul Edildi','Reddedildi','Kapandı'];
  var IHRACAT_DUR=['Kabul Edildi','Reddedildi'];
  var durList=currentPortal==='satis'?SATIS_DUR:currentPortal==='ihracat'?IHRACAT_DUR:SERVIS_DUR;
  var menu=document.createElement('div');
  menu.className='durum-quick-menu';
  menu.style.cssText='position:fixed;background:var(--bg3);border:1px solid var(--border2);border-radius:8px;z-index:600;min-width:180px;box-shadow:0 8px 24px rgba(0,0,0,.5);overflow:hidden;';
  menu.innerHTML=durList.map(function(d){
    var active=d===t.durum;
    var needsReason=d==='Reddedildi'&&!active;
    var action=needsReason
      ?'document.querySelectorAll(\'.durum-quick-menu\').forEach(function(m){m.remove();});openRedNedenModal(\''+tid+'\',\''+d+'\');'
      :'changeTeklifDurum(\''+tid+'\',\''+d+'\');document.querySelectorAll(\'.durum-quick-menu\').forEach(function(m){m.remove();});';
    return '<div onmousedown="event.stopPropagation();'+action+'" style="padding:9px 14px;font-size:13px;cursor:pointer;'+(active?'background:var(--accent-soft);color:var(--accent);font-weight:600':'color:var(--text2)')+'">'+(active?'✓ ':'')+d+'</div>';
  }).join('');
  document.body.appendChild(menu);
  var r=btnEl.getBoundingClientRect();
  menu.style.top=(r.bottom+2)+'px';
  menu.style.left=Math.max(8,r.right-180)+'px';
  setTimeout(function(){document.addEventListener('click',function _c(){menu.remove();document.removeEventListener('click',_c);});},10);
}

function renderSiparisler(){
  var allData=state.siparisler||[];
  var aktifSayisi=allData.filter(function(s){return ARSIV_SIPARISLER.indexOf(s.durum)<0;}).length;
  var arsivSayisi=allData.filter(function(s){return ARSIV_SIPARISLER.indexOf(s.durum)>=0;}).length;
  var aktifEl=document.getElementById('tab-siparis-aktif-count');
  var arsivEl=document.getElementById('tab-siparis-arsiv-count');
  if(aktifEl)aktifEl.textContent=aktifSayisi;
  if(arsivEl)arsivEl.textContent=arsivSayisi;
  var isArsiv=siparisTab==='arsiv';
  var data=isArsiv
    ?allData.filter(function(s){return ARSIV_SIPARISLER.indexOf(s.durum)>=0;})
    :allData.filter(function(s){return ARSIV_SIPARISLER.indexOf(s.durum)<0;});
  var fK=(document.getElementById('sp-f-kurum')||{}).value||'';
  var fN=(document.getElementById('sp-f-no')||{}).value||'';
  var fD=(document.getElementById('sp-f-durum')||{}).value||'';
  var fTs=(document.getElementById('sp-f-ts')||{}).value||'';
  var fTe=(document.getElementById('sp-f-te')||{}).value||'';
  var filtered=data.filter(function(s){
    var tarih=s.siparisTarihi||s.teklifTarihi||(s.olusturmaTarihi||'').slice(0,10);
    return(!fK||(s.kurum||'').toLowerCase().includes(fK.toLowerCase()))
      &&(!fN||(s.siparisNo||'').toLowerCase().includes(fN.toLowerCase()))
      &&(!fD||s.durum===fD)
      &&(!fTs||tarih>=fTs)
      &&(!fTe||tarih<=fTe);
  });
  var cntEl=document.getElementById('siparis-filter-count');
  if(cntEl)cntEl.textContent=filtered.length+' kayıt';
  var tbody=document.getElementById('siparis-table-body');
  var emptyEl=document.getElementById('siparis-empty');
  if(!tbody)return;
  var canEdit=state.currentUser&&state.currentUser.rol!=='izleyici';
  var canBulk=isArsiv&&canEdit;
  if(!isArsiv) bulkClear('siparisArsiv');
  bulkSetVisible('siparisArsiv',filtered.map(function(s){return s.id;}));
  var thCheck=document.getElementById('th-siparis-check');
  if(thCheck){
    thCheck.style.display=canBulk?'':'none';
    var thCb=thCheck.querySelector('input');if(thCb)thCb.checked=canBulk&&bulkAllChecked('siparisArsiv');
  }
  var bulkBarEl=document.getElementById('siparis-bulk-bar');
  var bulkCountEl=document.getElementById('siparis-bulk-count');
  var selCount=canBulk?bulkCount('siparisArsiv'):0;
  if(bulkCountEl)bulkCountEl.textContent=selCount>0?selCount+' öğe seçildi':'';
  if(bulkBarEl)bulkBarEl.innerHTML=selCount>0
    ?'<button class="btn btn-danger btn-sm" onclick="confirmDeleteBulk(\'siparis\',bulkSelectedIds(\'siparisArsiv\'))"><i class="ti ti-trash"></i> Seçilenleri Sil</button>'
    :'';
  if(!filtered.length){tbody.innerHTML='';if(emptyEl)emptyEl.style.display='';renderPagination('siparis-pagination',1,0,'setSiparislerPage');return;}
  if(emptyEl)emptyEl.style.display='none';
  var newSPH=JSON.stringify([fK,fN,fD,fTs,fTe,siparisTab]);if(newSPH!==_siparisFilterHash){siparislerPage=1;_siparisFilterHash=newSPH;}
  var currency={'TRY':'₺','USD':'$','EUR':'€','GBP':'£'};
  var sortedSp=filtered.sort(function(a,b){return new Date(b.olusturmaTarihi)-new Date(a.olusturmaTarihi);});
  var pagedSp=sortedSp.slice((siparislerPage-1)*PAGE_SIZE,siparislerPage*PAGE_SIZE);
  renderPagination('siparis-pagination',siparislerPage,filtered.length,'setSiparislerPage');
  tbody.innerHTML=pagedSp.map(function(s){
    var toplam=(s.satirlar||[]).reduce(function(a,i){return a+i.miktar*i.birimFiyat;},0);
    var cur=currency[s.paraBirimi||'TRY']||'₺';
    return '<tr style="cursor:pointer" onclick="openSiparisDetay(\''+s.id+'\')">'
      +(canBulk?'<td onclick="event.stopPropagation()"><input type="checkbox" '+(bulkIsChecked('siparisArsiv',s.id)?'checked':'')+' onchange="bulkToggleRow(\'siparisArsiv\',\''+s.id+'\',\'renderSiparisler\')"></td>':'')
      +'<td style="text-align:center"><span class="kn-badge" style="border:none;background:transparent;padding:0">'+esc(s.siparisNo)+'</span></td>'
      +'<td class="td-mono" style="color:var(--text2);text-align:center">'+fmtDate(s.siparisTarihi||s.teklifTarihi||s.olusturmaTarihi)+'</td>'
      +'<td style="font-weight:500;max-width:220px;white-space:normal;word-break:break-word">'+esc(s.kurum||'—')+'</td>'
      +'<td style="font-family:DM Mono,monospace;color:var(--amber);text-align:right">'+esc(cur)+' '+fmtNum(toplam)+'</td>'
      +'<td style="text-align:center"><span class="badge '+(SP_DURUM_CSS[s.durum]||'badge-sf')+'">'+esc(s.durum)+'</span></td>'
      +'<td style="font-size:12px;color:var(--text3);text-align:center">'+esc(s.satisTemsilcisi||s.sorumlu||'—')+'</td>'
      +'<td style="text-align:right"><div class="action-row" onclick="event.stopPropagation()">'
      +(canEdit&&['Hazırlanıyor','Kısmi Teslimat'].indexOf(s.durum)>=0
        ?'<button class="btn-icon" title="Teslimat Gir" style="color:var(--teal)" onclick="openKismiTeslim(\''+s.id+'\')"><i class="ti ti-truck-delivery"></i></button>'
        :'')
      +(canEdit&&ARSIV_SIPARISLER.indexOf(s.durum)<0?'<button class="btn-icon" title="Faturaya Aktar" style="color:var(--amber)" onclick="openFaturaModal(\''+s.id+'\')"><i class="ti ti-file-invoice"></i></button>':'')
      +(canEdit&&(s.durum==='Kısmi Teslimat'||s.durum==='Teslim Edildi')?'<button class="btn-icon" title="İşlemi Geri Al" style="color:var(--text3)" onclick="siparisGeriAl(\''+s.id+'\')">↩</button>':'')
      +(canEdit&&SP_GECIS[s.durum]&&SP_GECIS[s.durum].length?'<button class="btn-icon" title="Durum Değiştir" style="color:var(--accent)" onclick="showSiparisDurumMenu(\''+s.id+'\',this)"><i class="ti ti-loader"></i></button>':'')
      +'</div></td>'
      +'</tr>';
  }).join('');
}


// ════ FATURA & KISMİ TESLİM ════
var _activeFaturaSpId='';
var _activeKismiSpId='';

function openFaturaModal(sipId){
  _activeFaturaSpId=sipId;
  var sp=(state.siparisler||[]).find(function(x){return x.id===sipId;});
  var el_fn=document.getElementById('fm-faturaNo');
  var el_ft=document.getElementById('fm-faturaTarihi');
  var el_vt=document.getElementById('fm-vadeTarihi');
  if(el_fn)el_fn.value='';
  if(el_ft)el_ft.value=today();
  if(el_vt)el_vt.value='';
  if(!sp)return;
  var cur={'TRY':'₺','USD':'$','EUR':'€','GBP':'£'}[sp.paraBirimi||'TRY']||'₺';
  var ozetEl=document.getElementById('sp-fatura-ozet');
  if(ozetEl)ozetEl.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px">'
    +'<div><div style="font-size:10px;color:var(--text3);letter-spacing:.05em">SİPARİŞ</div><div style="font-weight:600">'+esc(sp.siparisNo)+'</div></div>'
    +'<div style="flex:1"><div style="font-size:10px;color:var(--text3);letter-spacing:.05em">MÜŞTERİ</div><div style="font-weight:500">'+esc(sp.kurum||'')+'</div></div>'
    +'</div>'
    +(sp.durum==='Hazırlanıyor'?'<div style="font-size:11px;color:var(--amber);margin-bottom:10px;padding:6px 10px;background:rgba(var(--amber-rgb,245,158,11),0.1);border-radius:6px">⚠ Ürün henüz gönderilmedi — ön fatura oluşturuluyor</div>':'')
    +'<table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:4px">'
    +'<thead><tr style="border-bottom:1px solid var(--border)"><th style="text-align:left;padding:4px 6px;color:var(--text3)">Kalem</th><th style="text-align:center;padding:4px 6px;color:var(--text3)">Sipariş</th><th style="text-align:center;padding:4px 6px;color:var(--text3)">Fatural.</th><th style="text-align:center;padding:4px 6px;color:var(--text3)">Kalan</th><th style="text-align:center;padding:4px 6px;color:var(--text3)">Bu Fatura</th></tr></thead>'
    +'<tbody>'+(sp.satirlar||[]).map(function(k,i){
      var faturalanan=k.faturalanan||0;
      var kalan=k.miktar-faturalanan;
      var sp2=k.seciliParametreler||[];
      var base=sp2.length?(k._baseAciklama||(k.aciklama||'').replace(/\s*\([^)]*\)/g,'').trim()):k.aciklama||'';
      return '<tr style="border-bottom:1px solid var(--border)">'
        +'<td style="padding:5px 6px">'+esc(base)+'</td>'
        +'<td style="text-align:center;padding:5px 6px">'+k.miktar+' '+esc(k.birim||'Adet')+'</td>'
        +'<td style="text-align:center;padding:5px 6px;color:var(--text3)">'+faturalanan+'</td>'
        +'<td style="text-align:center;padding:5px 6px;color:'+(kalan>0?'var(--amber)':'var(--text3)')+'">'+kalan+'</td>'
        +'<td style="text-align:center;padding:5px 6px">'
        +(kalan>0?'<input type="number" id="fm-fat-'+i+'" min="0" max="'+kalan+'" value="'+kalan+'" step="0.001" style="width:70px;padding:3px 6px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text);font-size:12px" oninput="updateFaturaModalToplam()">':'<span style="color:var(--green)">✓</span>')
        +'</td>'
        +'</tr>';
    }).join('')+'</tbody></table>'
    +'<div style="text-align:right;font-size:12px;color:var(--text3);margin-top:4px">Bu fatura toplamı: <b id="fm-fat-toplam" style="color:var(--amber)">'+cur+' 0</b></div>';
  openModal('modal-fatura');
  // Başlangıç toplamını hesapla
  updateFaturaModalToplam();
}

function updateFaturaModalToplam(){
  var sp=(state.siparisler||[]).find(function(x){return x.id===_activeFaturaSpId;});
  if(!sp)return;
  var cur={'TRY':'₺','USD':'$','EUR':'€','GBP':'£'}[sp.paraBirimi||'TRY']||'₺';
  var toplam=0;
  (sp.satirlar||[]).forEach(function(k,i){
    var inp=document.getElementById('fm-fat-'+i);
    if(!inp)return;
    toplam+=(parseFloat(inp.value)||0)*(k.birimFiyat||0);
  });
  var el=document.getElementById('fm-fat-toplam');
  if(el)el.textContent=cur+' '+fmtNum(toplam);
}

async function saveFatura(){
  var fatNo=(document.getElementById('fm-faturaNo')||{}).value||'';
  var fatTar=(document.getElementById('fm-faturaTarihi')||{}).value||'';
  if(!fatNo||!fatTar){toast('Fatura No ve Tarih zorunludur.','error');return;}
  var sp=(state.siparisler||[]).find(function(x){return x.id===_activeFaturaSpId;});
  if(!sp)return;
  // Her kalem için faturalanacak miktarları topla
  var satirFaturalananlar=(sp.satirlar||[]).map(function(k,i){
    var inp=document.getElementById('fm-fat-'+i);
    return inp?parseFloat(inp.value)||0:0;
  });
  var payload={
    siparisId:sp.id,faturaNo:fatNo,faturaTarihi:fatTar,
    vadeTarihi:(document.getElementById('fm-vadeTarihi')||{}).value||'',
    satirFaturalananlar:satirFaturalananlar
  };
  var res;
  try{
    res=await apiPost('faturalar',payload);
  }catch(e){
    toast(e.message||'Fatura oluşturulamadı.','error');
    return;
  }
  if(!state.faturalar)state.faturalar=[];
  state.faturalar.push(res.fatura);
  // Siparişi yeniden yükle (faturalanan + durum güncellenmiş olabilir)
  var siRes=await apiGet('siparisler');
  if(siRes&&siRes.siparisler)state.siparisler=siRes.siparisler;
  closeModal('modal-fatura');
  renderSiparisler();renderFaturalar();
  toast('Fatura oluşturuldu: '+fatNo,'success');
}

function openKismiTeslim(sipId){
  _activeKismiSpId=sipId;
  var sp=(state.siparisler||[]).find(function(x){return x.id===sipId;});
  if(!sp)return;
  var ktEl=document.getElementById('kt-kalemler');
  if(!ktEl)return;
  ktEl.innerHTML=(sp.satirlar||[]).map(function(k,i){
    var gonderilen=k.gonderilen||0;
    var kalan=k.miktar-gonderilen;
    var ksp=k.seciliParametreler||[];
    var kBase=ksp.length?(k._baseAciklama||(k.aciklama||'').replace(/\s*\([^)]*\)/g,'').trim()):k.aciklama||'';
    var kpHtml=ksp.length?'<div style="font-size:11px;color:rgb(143,164,176);margin-top:2px;line-height:1.4">('+ksp.map(function(p){return esc(typeof p==='string'?p:(p.deger?p.ad+': '+p.deger:p.ad));}).join(', ')+')</div>':'';
    return '<div style="padding:8px 0;border-bottom:1px solid var(--border)">'
      +'<div style="font-size:13px;font-weight:500;margin-bottom:6px">'+esc(kBase)+kpHtml+'</div>'
      +'<div style="display:flex;gap:12px;font-size:12px;color:var(--text3);margin-bottom:6px">'
      +'<span>Toplam: <b style="color:var(--text)">'+k.miktar+' '+esc(k.birim||'Adet')+'</b></span>'
      +'<span>Gönderilen: <b style="color:var(--green)">'+gonderilen+'</b></span>'
      +'<span>Kalan: <b style="color:var(--amber)">'+kalan+'</b></span></div>'
      +(kalan>0?'<div style="display:flex;align-items:center;gap:8px"><label style="font-size:12px;color:var(--text2)">Bu Sevkiyat:</label><input type="number" id="kt-miktar-'+i+'" min="0" max="'+kalan+'" value="0" style="width:80px;padding:4px 8px;background:var(--bg3);border:1px solid var(--border);border-radius:4px;color:var(--text);font-size:13px"></div>':'<div style="font-size:12px;color:var(--green)">✓ Tamamen gönderildi</div>')
      +'</div>';
  }).join('');
  openModal('modal-kismiteslim');
}

async function saveKismiTeslim(){
  var sp=(state.siparisler||[]).find(function(x){return x.id===_activeKismiSpId;});
  if(!sp)return;
  var tamam=true;
  (sp.satirlar||[]).forEach(function(k,i){
    var inp=document.getElementById('kt-miktar-'+i);
    if(!inp)return;
    var miktar=parseInt(inp.value)||0;
    if(miktar>0){
      k.gonderilen=(k.gonderilen||0)+miktar;
      if(k.gonderilen<k.miktar)tamam=false;
    } else if((k.gonderilen||0)<k.miktar){
      tamam=false;
    }
  });
  var updated=await updateSiparisDurum(_activeKismiSpId,{satirlar:sp.satirlar,durum:tamam?'Teslim Edildi':'Kısmi Teslimat'});
  if(!updated)return;
  // Siparişi yeniden yükle — API otomatik Fatura Edildi'ye çekmiş olabilir
  var siRes=await apiGet('siparisler');
  if(siRes&&siRes.siparisler)state.siparisler=siRes.siparisler;
  closeModal('modal-kismiteslim');
  renderSiparisler();
  toast(tamam?'Tüm kalemler teslim edildi.':'Kısmi teslimat kaydedildi.','success');
}

async function loadFaturalar(){
  try{
    var res=await apiGet('faturalar');
    state.faturalar=res.faturalar||[];
  }catch(e){
    toast(e.message||'Faturalar yüklenemedi.','error');
    state.faturalar=state.faturalar||[];
  }
  renderFaturalar();
}

function renderFaturalar(){
  var allData=state.faturalar||[];
  var aktifSayisi=allData.filter(function(f){return ARSIV_FATURALAR.indexOf(f.durum)<0;}).length;
  var arsivSayisi=allData.filter(function(f){return ARSIV_FATURALAR.indexOf(f.durum)>=0;}).length;
  var aktifEl=document.getElementById('tab-fatura-aktif-count');
  var arsivEl=document.getElementById('tab-fatura-arsiv-count');
  if(aktifEl)aktifEl.textContent=aktifSayisi;
  if(arsivEl)arsivEl.textContent=arsivSayisi;
  var isArsiv=faturaTab==='arsiv';
  var data=isArsiv
    ?allData.filter(function(f){return ARSIV_FATURALAR.indexOf(f.durum)>=0;})
    :allData.filter(function(f){return ARSIV_FATURALAR.indexOf(f.durum)<0;});
  var fK=(document.getElementById('ft-f-kurum')||{}).value||'';
  var fN=(document.getElementById('ft-f-no')||{}).value||'';
  var fD=(document.getElementById('ft-f-durum')||{}).value||'';
  var fTs=(document.getElementById('ft-f-ts')||{}).value||'';
  var fTe=(document.getElementById('ft-f-te')||{}).value||'';
  var filtered=data.filter(function(f){
    return(!fK||(f.kurum||'').toLowerCase().includes(fK.toLowerCase()))
      &&(!fN||(f.faturaNo||'').toLowerCase().includes(fN.toLowerCase()))
      &&(!fD||f.durum===fD)
      &&(!fTs||(f.faturaTarihi||'')>=fTs)
      &&(!fTe||(f.faturaTarihi||'')<=fTe);
  });
  var cntEl=document.getElementById('fatura-filter-count');
  if(cntEl)cntEl.textContent=filtered.length+' kayıt';
  var today_ms=new Date().getTime();
  var tbody=document.getElementById('fatura-table-body');
  if(!tbody)return;
  var canEdit=state.currentUser&&state.currentUser.rol!=='izleyici';
  var canBulk=isArsiv&&canEdit;
  if(!isArsiv) bulkClear('faturaArsiv');
  bulkSetVisible('faturaArsiv',filtered.map(function(f){return f.id;}));
  var thCheck=document.getElementById('th-fatura-check');
  if(thCheck){
    thCheck.style.display=canBulk?'':'none';
    var thCb=thCheck.querySelector('input');if(thCb)thCb.checked=canBulk&&bulkAllChecked('faturaArsiv');
  }
  var bulkBarEl=document.getElementById('fatura-bulk-bar');
  var bulkCountEl=document.getElementById('fatura-bulk-count');
  var selCount=canBulk?bulkCount('faturaArsiv'):0;
  if(bulkCountEl)bulkCountEl.textContent=selCount>0?selCount+' öğe seçildi':'';
  if(bulkBarEl)bulkBarEl.innerHTML=selCount>0
    ?'<button class="btn btn-danger btn-sm" onclick="confirmDeleteBulk(\'fatura\',bulkSelectedIds(\'faturaArsiv\'))"><i class="ti ti-trash"></i> Seçilenleri Sil</button>'
    :'';
  if(!filtered.length){tbody.innerHTML='';document.getElementById('fatura-empty').style.display='';renderPagination('fatura-pagination',1,0,'setFaturalarPage');return;}
  document.getElementById('fatura-empty').style.display='none';
  var newFH=JSON.stringify([fK,fN,fD,fTs,fTe,faturaTab]);if(newFH!==_faturaFilterHash){faturalarPage=1;_faturaFilterHash=newFH;}
  var currency={TRY:'₺',USD:'$',EUR:'€',GBP:'£'};
  var sortedFt=[...filtered].sort(function(a,b){return new Date(b.olusturmaTarihi)-new Date(a.olusturmaTarihi);});
  var pagedFt=sortedFt.slice((faturalarPage-1)*PAGE_SIZE,faturalarPage*PAGE_SIZE);
  renderPagination('fatura-pagination',faturalarPage,filtered.length,'setFaturalarPage');
  tbody.innerHTML=pagedFt.map(function(f){
    var vadeDate=f.vadeTarihi?new Date(f.vadeTarihi):null;
    var vadeWarn=(vadeDate&&!isNaN(vadeDate)&&vadeDate.getTime()<today_ms&&f.durum==='Ödenmedi')?' <span style="color:var(--red);font-size:10px">⚠ Gecikmiş</span>':'';
    var cur=currency[f.paraBirimi||'TRY']||'₺';
    return '<tr>'
      +(canBulk?'<td><input type="checkbox" '+(bulkIsChecked('faturaArsiv',f.id)?'checked':'')+' onchange="bulkToggleRow(\'faturaArsiv\',\''+f.id+'\',\'renderFaturalar\')"></td>':'')
      +'<td style="text-align:center"><span class="kn-badge" style="border:none;background:transparent;padding:0">'+esc(f.faturaNo)+'</span></td>'
      +'<td style="text-align:center"><span class="kn-badge" style="color:var(--teal)">'+esc(f.siparisNo)+'</span></td>'
      +'<td style="font-weight:500">'+esc(f.kurum||'—')+'</td>'
      +'<td style="font-family:DM Mono,monospace;color:var(--amber);text-align:right">'+cur+' '+fmtNum(f.tutar)+'</td>'
      +'<td class="td-mono" style="text-align:center">'+esc(f.faturaTarihi||'—')+'</td>'
      +'<td class="td-mono" style="text-align:center">'+esc(f.vadeTarihi||'—')+vadeWarn+'</td>'
      +'<td style="text-align:center"><span class="badge '+(f.durum==='Ödendi'?'badge-onaylandi':'badge-reddedildi')+'">'+f.durum+'</span></td>'
      +'<td style="text-align:right"><div class="action-row">'
      +(canEdit?'<button class="btn-icon" title="Düzenle" onclick="openFaturaDuzenle(\''+f.id+'\')"><i class="ti ti-edit" style="color:var(--accent)"></i></button>':'')
      +(canEdit&&f.durum!=='Ödendi'?'<button class="btn-icon" style="color:var(--green)" onclick="markFaturaOdendi(\''+f.id+'\')" title="Ödendi İşaretle"><i class="ti ti-check"></i></button>':'')
      +(canEdit&&f.durum==='Ödendi'?'<button class="btn-icon" style="color:var(--text3)" onclick="markFaturaOdenmedi(\''+f.id+'\')" title="Ödenmedi olarak geri al">↩</button>':'')
      +(canEdit?'<button class="btn-icon" style="color:var(--red)" onclick="confirmDelete(\'fatura\',\''+f.id+'\')"><i class="ti ti-trash"></i></button>':'')
      +'</div></td>'
      +'</tr>';
  }).join('');
}

function clearSiparisFilters(){
  ['sp-f-kurum','sp-f-no','sp-f-ts','sp-f-te'].forEach(function(id){var e=document.getElementById(id);if(e)e.value='';});
  var e=document.getElementById('sp-f-durum');if(e)e.value='';
  syncCustomSelectLabels();
  renderSiparisler();
}
function clearFaturaFilters(){
  ['ft-f-kurum','ft-f-no','ft-f-ts','ft-f-te'].forEach(function(id){var e=document.getElementById(id);if(e)e.value='';});
  var e=document.getElementById('ft-f-durum');if(e)e.value='';
  syncCustomSelectLabels();
  renderFaturalar();
}
async function updateFaturaDurum(faturaId,changes){
  var idx=state.faturalar.findIndex(function(x){return x.id===faturaId;});
  if(idx<0)return null;
  try{
    var res=await apiPut('faturalar',Object.assign({},state.faturalar[idx],changes,{id:faturaId}));
    state.faturalar[idx]=res.fatura;
    return res.fatura;
  }catch(e){
    toast(e.message||'Fatura güncellenemedi.','error');
    return null;
  }
}
async function markFaturaOdendi(fid){
  var updated=await updateFaturaDurum(fid,{durum:'Ödendi'});
  if(!updated)return;
  renderFaturalar();
  toast('Fatura ödendi olarak işaretlendi.','success');
}
async function markFaturaOdenmedi(fid){
  var updated=await updateFaturaDurum(fid,{durum:'Ödenmedi'});
  if(!updated)return;
  renderFaturalar();
  toast('Fatura ödenmedi olarak geri alındı.','info');
}
var _editFaturaId='';
function openFaturaDuzenle(fatId){
  var f=(state.faturalar||[]).find(function(x){return x.id===fatId;});
  if(!f)return;
  _editFaturaId=fatId;
  var el_id=document.getElementById('fe-fatura-id');if(el_id)el_id.value=fatId;
  var el_no=document.getElementById('fe-faturaNo');if(el_no)el_no.value=f.faturaNo||'';
  var el_ft=document.getElementById('fe-faturaTarihi');if(el_ft)el_ft.value=f.faturaTarihi||'';
  var el_vt=document.getElementById('fe-vadeTarihi');if(el_vt)el_vt.value=f.vadeTarihi||'';
  openModal('modal-fatura-edit');
}
async function saveFaturaDuzenle(){
  var fatNo=(document.getElementById('fe-faturaNo')||{}).value||'';
  var fatTar=(document.getElementById('fe-faturaTarihi')||{}).value||'';
  if(!fatNo||!fatTar){toast('Fatura No ve Tarih zorunludur.','error');return;}
  var vadeTar=(document.getElementById('fe-vadeTarihi')||{}).value||'';
  var updated=await updateFaturaDurum(_editFaturaId,{faturaNo:fatNo,faturaTarihi:fatTar,vadeTarihi:vadeTar});
  if(!updated)return;
  closeModal('modal-fatura-edit');
  renderFaturalar();
  toast('Fatura güncellendi.','success');
}



// ════ SİPARİŞ FORMU ════
function goSiparisForm(teklifId){
  var t=state.teklifler.find(function(x){return x.id===teklifId;});
  if(!t)return;
  document.getElementById('sf2-teklif-id').value=teklifId;
  document.getElementById('sf2-teklif-no').value=t.teklifNo||'';
  document.getElementById('sf2-kurum').value=t.kurum||'';
  document.getElementById('sf2-sorumlu').value=t.sorumlu||state.currentUser?.ad||'';
  document.getElementById('sf2-tarih').value=today();
  document.getElementById('sf2-teslimat').value=t.teslimat||'';
  document.getElementById('sf2-notlar').value=t.notlar||'';
  var cur={'TRY':'₺','USD':'$','EUR':'€','GBP':'£'}[t.paraBirimi||'TRY']||'₺';
  var toplam=0;
  var itemsHtml=(t.satirlar||[]).map(function(s){
    var satir=s.miktar*(s.birimFiyat||0);toplam+=satir;
    var sp=s.seciliParametreler||[];
    var sBase=sp.length?(s._baseAciklama||(s.aciklama||'').replace(/\s*\([^)]*\)/g,'').trim()):s.aciklama||'';
    var pHtml=sp.length?'<div style="font-size:11px;color:rgb(143,164,176);margin-top:2px;line-height:1.4">('+sp.map(function(p){return esc(typeof p==='string'?p:(p.deger?p.ad+': '+p.deger:p.ad));}).join(', ')+')</div>':'';
    return '<tr><td style="padding:6px 8px;font-size:13px">'+esc(sBase)+pHtml+'</td>'
      +'<td style="padding:6px 8px;font-size:12px;text-align:center">'+s.miktar+' '+esc(s.birim||'Adet')+'</td>'
      +'<td style="padding:6px 8px;font-size:12px;text-align:right">'+cur+' '+fmtNum(s.birimFiyat||0)+'</td>'
      +'<td style="padding:6px 8px;font-size:12px;text-align:right;color:var(--amber)">'+cur+' '+fmtNum(satir)+'</td>'
      +'</tr>';
  }).join('');
  var infoEl=document.getElementById('sf2-items-body');if(infoEl)infoEl.innerHTML=itemsHtml;
  var totalEl=document.getElementById('sf2-items-total');if(totalEl)totalEl.textContent=cur+' '+fmtNum(toplam);
  var opEl=document.getElementById('sf2-odeme-info');
  if(opEl)opEl.textContent=(t.odemeKosulu||'')+(t.vade?' · Vade: '+t.vade:'');
  showPage('siparis-form',true);
}

async function saveSiparisForm(){
  var teklifId=document.getElementById('sf2-teklif-id').value;
  var tarih=document.getElementById('sf2-tarih').value;
  if(!tarih){toast('Sipariş tarihi zorunludur.','error');return;}
  var t=state.teklifler.find(function(x){return x.id===teklifId;});
  if(!t)return;
  var satirlar=(t.satirlar||[]).map(function(s){return Object.assign({},s,{gonderilen:0});});
  var payload={
    teklifId:t.id,teklifNo:t.teklifNo,
    kurum:t.kurum||'',ilgiliKisi:t.ilgiliKisi||'',telefon:t.telefon||'',email:t.email||'',
    sorumlu:t.sorumlu||state.currentUser?.ad||'',satisTemsilcisi:t.sorumlu||state.currentUser?.ad||'',
    satirlar:satirlar,paraBirimi:t.paraBirimi||'TRY',
    odemeKosulu:t.odemeKosulu||'',vade:t.vade||'',teslimat:t.teslimat||'',
    teklifTarihi:t.teklifTarihi||'',siparisTarihi:tarih,
    tahminTeslimat:document.getElementById('sf2-teslimat').value||'',
    notlar:document.getElementById('sf2-notlar').value||''
  };
  var res;
  try{
    res=await apiPost('siparisler',payload);
  }catch(e){
    toast(e.message||'Sipariş oluşturulamadı.','error');
    return;
  }
  if(!state.siparisler)state.siparisler=[];
  state.siparisler.push(res.siparis);
  var ti=state.teklifler.findIndex(function(x){return x.id===teklifId;});
  if(ti>=0)teklifYerelDurum(state.teklifler[ti],'Siparişe Dönüştü');
  toast('Sipariş oluşturuldu: '+res.siparis.siparisNo,'success');
  showPage('siparisler');
}

var _activeSiparisDetayId='';
function openSiparisDetay(sipId){
  var s=(state.siparisler||[]).find(function(x){return x.id===sipId;});
  if(!s)return;
  _activeSiparisDetayId=sipId;
  var _pb=document.getElementById('sp-detay-print-btn');
  if(_pb)_pb.style.display='';
  var _db=document.getElementById('sp-detay-delete-btn');
  if(_db)_db.style.display=(state.currentUser&&state.currentUser.rol!=='izleyici')?'':'none';
  document.getElementById('sp-detay-siparisno').textContent=s.siparisNo;
  var _tnw=document.getElementById('sp-detay-teklifno-wrap');
  if(_tnw)_tnw.style.display=s.teklifNo?'':'none';
  document.getElementById('sp-detay-teklifno').textContent=s.teklifNo||'—';
  var cur={'TRY':'₺','USD':'$','EUR':'€','GBP':'£'}[s.paraBirimi||'TRY']||'₺';
  var toplam=0;
  var rowsHtml=(s.satirlar||[]).map(function(k){
    var gonderilen=k.gonderilen||0;var kalan=k.miktar-gonderilen;
    var satir=k.miktar*(k.birimFiyat||0);toplam+=satir;
    var rsp=k.seciliParametreler||[];
    var rRaw=(k._baseAciklama||k.aciklama||'').trim();
    var rParenMatch=rRaw.match(/\(([^()]+)\)\s*$/);
    var rBaseName=(rParenMatch?rRaw.slice(0,rParenMatch.index):rRaw).trim();
    var rKategori=rParenMatch?rParenMatch[1].trim():'';
    if(!rKategori&&rBaseName){
      var rUrun=(state.urunler||[]).find(function(u){return u.urunAdi===rBaseName;})||(state.urunler||[]).find(function(u){return (u.urunAdi||'').trim().toLowerCase()===rBaseName.toLowerCase();});
      rKategori=rUrun?(rUrun.kategori||''):'';
    }
    var rBase=(rBaseName||'—')+(rKategori?' ('+rKategori+')':'');
    var rpHtml=rsp.length?'<div style="font-size:11px;color:rgb(143,164,176);margin-top:2px;line-height:1.4">('+rsp.map(function(p){return esc(typeof p==='string'?p:(p.deger?p.ad+': '+p.deger:p.ad));}).join(', ')+')</div>':'';
    return '<tr>'
      +'<td>'+esc(rBase)+rpHtml+'</td>'
      +'<td class="c" style="color:var(--text2)">'+k.miktar+' '+esc(k.birim||'')+'</td>'
      +'<td class="c" style="color:var(--green)">'+gonderilen+'</td>'
      +'<td class="c" style="color:'+(kalan>0?'var(--amber)':'var(--text3)')+'">'+kalan+'</td>'
      +'<td class="r">'+cur+' '+fmtNum(k.birimFiyat||0)+'</td>'
      +'<td class="r">'+cur+' '+fmtNum(satir)+'</td>'
      +'</tr>';
  }).join('');
  var infoParts='<div class="pd-info-box"><div class="info-item-label">Sipariş Tarihi</div><div class="info-item-val">'+fmtDate(s.siparisTarihi||s.olusturmaTarihi)+'</div></div>';
  if(s.odemeKosulu)infoParts+='<div class="pd-info-box"><div class="info-item-label">Ödeme Koşulu</div><div class="info-item-val">'+esc(s.odemeKosulu)+'</div></div>';
  if(s.vade)infoParts+='<div class="pd-info-box"><div class="info-item-label">Vade</div><div class="info-item-val">'+esc(s.vade)+'</div></div>';
  if(s.tahminTeslimat)infoParts+='<div class="pd-info-box"><div class="info-item-label">Tahmini Teslimat</div><div class="info-item-val">'+fmtDate(s.tahminTeslimat)+'</div></div>';
  if(s.satisTemsilcisi||s.sorumlu)infoParts+='<div class="pd-info-box"><div class="info-item-label">Satış Temsilcisi</div><div class="info-item-val">'+esc(s.satisTemsilcisi||s.sorumlu||'')+'</div></div>';
  var el=document.getElementById('sp-detay-body');if(!el)return;
  el.innerHTML=
    '<div class="pd-contact" style="grid-template-columns:2fr 1fr 1.5fr">'
    +'<div class="pd-contact-cell"><div class="info-item-label">Kurum</div><div class="info-item-val" style="font-weight:600">'+esc(s.kurum||'—')+'</div></div>'
    +'<div class="pd-contact-cell"><div class="info-item-label">Telefon</div><div class="info-item-val">'+esc(s.telefon||'—')+'</div></div>'
    +'<div class="pd-contact-cell"><div class="info-item-label">E-Posta</div><div class="info-item-val">'+esc(s.email||'—')+'</div></div>'
    +'</div>'
    +'<div class="pd-section">'
      +'<div class="pd-section-title">Sipariş Bilgileri</div>'
      +'<div class="pd-info-grid">'+infoParts+'</div>'
    +'</div>'
    +'<div class="pd-section">'
    +'<div class="pd-section-title">Kalemler</div>'
    +'<div class="pd-table-wrap">'
    +'<table class="pd-table">'
    +'<thead><tr>'
    +'<th>Ürün / Hizmet</th>'
    +'<th class="c">Miktar</th>'
    +'<th class="c">Gönderilen</th>'
    +'<th class="c">Kalan</th>'
    +'<th class="r">Birim F.</th>'
    +'<th class="r">Toplam</th>'
    +'</tr></thead><tbody>'+rowsHtml+'</tbody></table>'
    +'</div>'
    +'<div class="pd-totals"><div class="pd-totals-box">'
    +'<div class="pd-total-row final"><span class="pd-tl">Toplam</span><span class="pd-tv">'+cur+' '+fmtNum(toplam)+'</span></div>'
    +'</div></div>'
    +'</div>'
    +(s.notlar?'<div class="pd-section"><div class="pd-section-title">Notlar</div><div class="pd-notes">'+esc(s.notlar)+'</div></div>':'');
  openModal('modal-siparis-detay');
}
function deleteCurrentSiparis(){if(!_activeSiparisDetayId)return;closeModal('modal-siparis-detay');confirmDelete('siparis',_activeSiparisDetayId);}


// ════ ÜRETİM SİPARİŞ FORMU PDF ════
function printSiparisUretimFormu(sipId){
  const s=(state.siparisler||[]).find(x=>x.id===sipId);
  if(!s)return;
  const logoImg=new Image();
  logoImg.onload=function(){
    const cv=document.createElement('canvas');cv.width=534;cv.height=252;
    cv.getContext('2d').drawImage(logoImg,0,0,534,252);
    _generateUretimFormPDF(s,cv.toDataURL('image/png'));
  };
  logoImg.onerror=function(){_generateUretimFormPDF(s,null);};
  logoImg.src='brand_assets/logo_if_bg_white.svg';
}

async function _generateUretimFormPDF(s,logoPngDataUrl){
  const toB64=buf=>{const b=new Uint8Array(buf);let r='';for(let i=0;i<b.byteLength;i++)r+=String.fromCharCode(b[i]);return btoa(r);};
  const [regularBuf,boldBuf]=await Promise.all([
    fetch('fonts/Arial.ttf').then(r=>r.arrayBuffer()),
    fetch('fonts/Arial_Bold.ttf').then(r=>r.arrayBuffer())
  ]);
  const fmtD=d=>{if(!d)return '—';const p=(d||'').split('-');return p.length===3?p[2]+'.'+p[1]+'.'+p[0]:d;};

  const C={
    primary:[29,125,149],textDark:[26,46,59],textMid:[46,64,80],
    textLight:[143,164,176],textLabel:[74,96,112],
    border:[194,208,216],tableBg:[228,245,249],boxBg:[247,249,250],white:[255,255,255]
  };
  const mm=v=>v*2.83465;
  const pageW=mm(210),pageH=mm(297);

  const {jsPDF}=window.jspdf;
  const doc=new jsPDF({orientation:'portrait',unit:'pt',format:'a4'});
  doc.addFileToVFS('Arial.ttf',toB64(regularBuf));
  doc.addFont('Arial.ttf','Arial','normal');
  doc.addFileToVFS('Arial_Bold.ttf',toB64(boldBuf));
  doc.addFont('Arial_Bold.ttf','Arial','bold');
  doc.setFont('Arial');doc.setCharSpace(0);

  // ── LOGO ──
  if(logoPngDataUrl){try{doc.addImage(logoPngDataUrl,'PNG',mm(19.812),mm(9.737),mm(39.793),mm(19.389),'','FAST');}catch(e){}}

  doc.setDrawColor(...C.border);doc.setLineWidth(0.75);
  doc.line(mm(63.765),mm(11.642),mm(63.765),mm(25.517));

  const st=state.settings||{};
  doc.setFontSize(9);doc.setFont('Arial','bold');doc.setTextColor(...C.textMid);
  doc.text(st.firma||'Egefe Bilişim Sağlık San. ve Tic. A.Ş.',mm(68.457),mm(11.188)+9);
  doc.setFontSize(8);doc.setFont('Arial','normal');doc.setTextColor(...C.textLight);
  doc.text(st.adres||'Harbiye Mah. Hürriyet Cad. No:7/12 Çankaya / Ankara',mm(68.457),mm(16.829)+6);
  const vergiText=st.vergiDairesi&&st.vergiNo?`${st.vergiDairesi} Vergi Dairesi: ${st.vergiNo}`:'Ulus Vergi Dairesi: 5590520620';
  doc.text(vergiText,mm(68.457),mm(21.192)+6);
  doc.text(st.web||'www.ege-fe.com',mm(68.457),mm(25.555)+6);

  // ── PRİMARY ÇİZGİ ──
  doc.setDrawColor(...C.primary);doc.setLineWidth(2);
  doc.line(mm(15.446),mm(33.955),mm(194.556),mm(33.955));

  // ── BAŞLIK (sağ) ──
  doc.setFontSize(14);doc.setFont('Arial','bold');doc.setTextColor(...C.textMid);
  doc.text('SİPARİŞ İŞ EMRİ',mm(194.556),mm(42.395)+11,{align:'right'});

  // ── SİPARİŞ BİLGİLERİ (sağ) ──
  const rx1=mm(141.66),rx2=mm(165.354),rx3=mm(171.249);
  doc.setFontSize(8);
  doc.setFont('Arial','bold');doc.setTextColor(...C.textMid);
  doc.text('Sipariş No',rx1,mm(50.611)+6);doc.text(':',rx2,mm(50.611)+6);
  doc.setFont('Arial','normal');doc.text(s.siparisNo||'-',rx3,mm(50.611)+6);

  doc.setFont('Arial','bold');doc.text('Sipariş Tarihi',rx1,mm(55.109)+6);doc.text(':',rx2,mm(55.109)+6);
  doc.setFont('Arial','normal');doc.text(fmtD(s.siparisTarihi||(s.olusturmaTarihi||'').slice(0,10)),rx3,mm(55.109)+6);

  if(s.tahminTeslimat){
    doc.setFont('Arial','bold');doc.text('Tahmini Teslimat',rx1,mm(59.58)+6);doc.text(':',rx2,mm(59.58)+6);
    doc.setFont('Arial','normal');doc.text(fmtD(s.tahminTeslimat),rx3,mm(59.58)+6);
  }

  // Öncelik — üretim elle işaretler
  const _onY=(s.tahminTeslimat?mm(64.05):mm(59.58))+6;
  doc.setFont('Arial','bold');doc.text('Öncelik',rx1,_onY);doc.text(':',rx2,_onY);
  doc.setFont('Arial','normal');doc.setDrawColor(...C.textLight);doc.setLineWidth(0.6);
  doc.rect(rx3,_onY-mm(2.4),mm(2.6),mm(2.6));doc.text('Normal',rx3+mm(3.8),_onY);
  doc.rect(rx3+mm(15),_onY-mm(2.4),mm(2.6),mm(2.6));doc.text('Acil',rx3+mm(18.3),_onY);

  // ── MÜŞTERİ BİLGİLERİ (sol) ──
  const lx1=mm(15.446),lx2=mm(41.228),lx3=mm(44.126);
  const _slMaxW=mm(93),_slRGap=mm(4.291),_slLh8=8*1.15;
  let _scurY=mm(42.774)+6;
  const _smRec=(state.musteriler||[]).find(function(m){return m.kurum===s.kurum;});

  // Kurum Adı — wrap long names
  doc.setFont('Arial','bold');doc.setTextColor(...C.textMid);
  doc.text('Kurum Adı',lx1,_scurY);doc.text(':',lx2,_scurY);
  doc.setFont('Arial','normal');
  const _skurumLines=doc.splitTextToSize(s.kurum||'',_slMaxW);
  doc.text(_skurumLines,lx3,_scurY);
  _scurY+=(_skurumLines.length-1)*_slLh8+_slRGap;

  // Adres + Şehir
  const _sAdresParts=[(_smRec&&_smRec.adres)||'',(_smRec&&_smRec.sehir)||''].filter(Boolean);
  const _sAdresVal=_sAdresParts.join(', ');
  doc.setFont('Arial','bold');doc.text('Adres',lx1,_scurY);doc.text(':',lx2,_scurY);
  doc.setFont('Arial','normal');
  if(_sAdresVal){
    const _sAdresLines=doc.splitTextToSize(_sAdresVal,_slMaxW);
    doc.text(_sAdresLines,lx3,_scurY);
    _scurY+=(_sAdresLines.length-1)*_slLh8+_slRGap;
  } else { _scurY+=_slRGap; }

  // İlgili Kişi
  doc.setFont('Arial','bold');doc.text('İlgili Kişi',lx1,_scurY);doc.text(':',lx2,_scurY);
  doc.setFont('Arial','normal');doc.text(s.ilgiliKisi||'',lx3,_scurY);
  _scurY+=_slRGap;

  // Satış Temsilcisi
  doc.setFont('Arial','bold');doc.text('Satış Temsilcisi',lx1,_scurY);doc.text(':',lx2,_scurY);
  doc.setFont('Arial','normal');doc.text(s.satisTemsilcisi||s.sorumlu||'',lx3,_scurY);
  _scurY+=_slRGap;

  // ── AYRAÇ ──
  doc.setDrawColor(...C.tableBg);doc.setLineWidth(0.75);
  const _sdivY=Math.max(mm(70),_scurY+mm(3));
  doc.line(mm(15.446),_sdivY,mm(194.63),_sdivY);

  // ── TABLO (klasik iş emri: kalem başına tek satır) ──
  const L=mm(15.446),R=mm(194.556),TW=R-L; // toplam genişlik mm(179.108)
  const tableY=_sdivY+mm(3);
  const fmtN=n=>Number.isInteger(n)?String(n):String(Math.round(n*1000)/1000).replace('.',',');
  const findUrun=base=>(state.urunler||[]).find(u=>u.urunAdi===base)
    ||(state.urunler||[]).find(u=>(u.urunAdi||'').trim().toLocaleLowerCase('tr')===base.toLocaleLowerCase('tr'));

  // Kalemleri normalize et, hizmet kalemlerini çıkar ve aynı ürünleri topla.
  // Teklifte satırlar ayrı gösterilir; iş emrinde ürün + parametre/çeşit + birim aynı olan
  // satırlar tek satırda birleştirilir (miktar kırılımı altında gösterilir).
  const gruplar=[];const grupMap={};
  (s.satirlar||[]).forEach(k=>{
    // Açıklamadaki "Ürün Adı (…)" eki: virgüllü ise parametre listesi (THC, OPI, AMP),
    // değilse ürünün çeşidi/kategorisi (Pozitif, Boş, İdrar …) olarak yorumlanır.
    const rawAciklama=(k._baseAciklama||k.aciklama||'').trim();
    const parenMatch=rawAciklama.match(/\(([^()]+)\)\s*$/);
    const base=(parenMatch?rawAciklama.slice(0,parenMatch.index):rawAciklama).trim();
    if(/hizmet/i.test(base))return; // hizmet kalemleri üretim iş emrinde yer almaz
    const ek=parenMatch?parenMatch[1].trim():'';
    let paramList=(k.seciliParametreler||[]).map(p=>typeof p==='string'?p:(p.ad||'')).map(x=>x.trim()).filter(Boolean);
    let cesit='';
    if(ek){
      if(!paramList.length&&ek.includes(','))paramList=ek.split(',').map(x=>x.trim()).filter(Boolean);
      else if(!ek.includes(','))cesit=ek;
    }
    paramList=[...new Set(paramList)].sort((a,b)=>a.localeCompare(b,'tr'));
    const urun=findUrun(base);
    if(!cesit&&!paramList.length&&urun&&urun.kategori)cesit=urun.kategori;
    const kod=urun?(urun.urunKodu||''):'';
    const birim=k.birim||'Adet';
    const key=[base,cesit,paramList.join('|'),birim].map(x=>x.toLocaleLowerCase('tr')).join('§');
    const miktar=Number(k.miktar)||0;
    if(grupMap[key]){grupMap[key].miktarlar.push(miktar);}
    else{const g={base,kod,cesit,paramList,birim,miktarlar:[miktar]};grupMap[key]=g;gruplar.push(g);}
  });

  const tableBody=gruplar.map((g,i)=>{
    const toplam=g.miktarlar.reduce((a,b)=>a+b,0);
    const urunTxt=g.base+(g.kod?'\nKod: '+g.kod:'');
    const pcParts=[];
    if(g.paramList.length)pcParts.push(g.paramList.join(', ')+'\n('+g.paramList.length+' parametre)');
    if(g.cesit)pcParts.push(g.cesit);
    const miktarTxt=fmtN(toplam)+(g.miktarlar.length>1?'\n('+g.miktarlar.map(fmtN).join(' + ')+')':'');
    return [String(i+1),urunTxt,pcParts.join('\n')||'—',miktarTxt,g.birim,'','',''];
  });

  const colW=[mm(8),mm(46),mm(37),mm(22),mm(12),mm(18),mm(20)];
  colW.push(TW-colW.reduce((a,b)=>a+b,0)); // SKT: kalan genişlik
  let tableEndY=tableY;
  doc.autoTable({
    startY:tableY,
    head:[['#','Ürün','Parametre / Çeşit','Sipariş\nMiktarı','Birim','Üretilen\nMiktar','LOT No','SKT']],
    body:tableBody,
    theme:'grid',
    showHead:'everyPage',
    styles:{font:'Arial',fontSize:8,cellPadding:{top:2.5,right:3,bottom:2.5,left:3},textColor:C.textDark,lineColor:C.border,lineWidth:0.5,valign:'middle',minCellHeight:mm(9)},
    headStyles:{fillColor:C.tableBg,textColor:C.textMid,fontStyle:'bold',fontSize:7.5,halign:'center',valign:'middle',minCellHeight:mm(8)},
    columnStyles:{
      0:{cellWidth:colW[0],halign:'center',fontStyle:'bold'},
      1:{cellWidth:colW[1]},
      2:{cellWidth:colW[2]},
      3:{cellWidth:colW[3],halign:'center'},
      4:{cellWidth:colW[4],halign:'center'},
      5:{cellWidth:colW[5]},
      6:{cellWidth:colW[6]},
      7:{cellWidth:colW[7]}
    },
    didParseCell:(data)=>{
      // Üretimin dolduracağı sütunlar hafif tonlu
      if(data.section==='body'&&data.column.index>=5)data.cell.styles.fillColor=C.boxBg;
      // Toplam miktar kalın
      if(data.section==='body'&&data.column.index===3)data.cell.styles.fontStyle='bold';
    },
    margin:{left:L,right:L,top:mm(20),bottom:mm(18)},
    didDrawPage:(data)=>{tableEndY=data.cursor.y;}
  });
  doc.setCharSpace(0);doc.setFont('Arial','normal');

  // ── ALT BÖLÜM: not + ambalaj talimatı + imzalar (sığmazsa yeni sayfa) ──
  const footerTop=pageH-mm(18);
  doc.setFontSize(8);
  const notLines=s.notlar?doc.splitTextToSize(s.notlar,TW-mm(32)):[];
  const notH=notLines.length?notLines.length*mm(4)+mm(3):0;
  const ambH=mm(13);
  const sigH=mm(27),sigGap=mm(5),sigW=(TW-2*sigGap)/3;
  const blockH=mm(7)+notH+ambH+mm(5)+sigH;
  let y=tableEndY+mm(7);
  if(y-mm(7)+blockH>footerTop){doc.addPage();y=mm(20);}

  const lblX=L,valX=L+mm(32);
  if(notLines.length){
    doc.setFont('Arial','bold');doc.setTextColor(...C.textLabel);
    doc.text('Not / Özel Talimat :',lblX,y);
    doc.setFont('Arial','normal');doc.setTextColor(...C.textMid);
    doc.text(notLines,valX,y);
    y+=notH;
  }
  // Ambalaj / Etiket talimatı — elle doldurulacak iki satır
  doc.setFont('Arial','bold');doc.setTextColor(...C.textLabel);
  doc.text('Ambalaj / Etiket :',lblX,y);
  doc.setDrawColor(...C.border);doc.setLineWidth(0.5);
  doc.setLineDashPattern([1,1.5],0);
  doc.line(valX,y+mm(0.8),R,y+mm(0.8));
  doc.line(valX,y+mm(7),R,y+mm(7));
  doc.setLineDashPattern([],0);
  y+=ambH;

  // İmza kutuları: Hazırlayan · Üretim · Kalite Kontrol / Onay
  const sigY=y;
  const sigBoxes=[
    {t:'HAZIRLAYAN (SATIŞ)',f:['Ad Soyad :','Tarih :','İmza :']},
    {t:'ÜRETİM',f:['Başlangıç :','Bitiş :','Ad Soyad / İmza :']},
    {t:'KALİTE KONTROL / ONAY',f:['Ad Soyad :','Tarih :','İmza :']}
  ];
  sigBoxes.forEach((b,i)=>{
    const x=L+i*(sigW+sigGap);
    doc.setDrawColor(...C.border);doc.setLineWidth(0.75);
    doc.setFillColor(...C.boxBg);
    doc.roundedRect(x,sigY,sigW,sigH,2,2,'FD');
    doc.setFontSize(7.5);doc.setFont('Arial','bold');doc.setTextColor(...C.textLight);
    doc.text(b.t,x+mm(3),sigY+mm(5));
    doc.setFont('Arial','normal');doc.setTextColor(...C.textMid);
    b.f.forEach((f,j)=>doc.text(f,x+mm(3),sigY+mm(11.5+j*6)));
  });

  // ── FOOTER (her sayfaya) ──
  const pageCount=doc.getNumberOfPages();
  for(let p=1;p<=pageCount;p++){
    doc.setPage(p);
    if(p>1){ // devam sayfası başlığı
      doc.setFontSize(8);doc.setFont('Arial','bold');doc.setTextColor(...C.textMid);
      doc.text('SİPARİŞ İŞ EMRİ — '+(s.siparisNo||''),mm(15.446),mm(12));
      doc.setFont('Arial','normal');doc.setTextColor(...C.textLight);
      doc.text((s.kurum||'')+' (devam)',pageW-mm(15.446),mm(12),{align:'right'});
      doc.setDrawColor(...C.primary);doc.setLineWidth(1);
      doc.line(mm(15.446),mm(14),pageW-mm(15.446),mm(14));
    }
    doc.setDrawColor(...C.border);doc.setLineWidth(0.5);
    doc.line(mm(15.446),pageH-mm(14),pageW-mm(15.446),pageH-mm(14));
    doc.setFontSize(7);doc.setFont('Arial','normal');doc.setTextColor(...C.textLight);
    doc.text('Bu form üretim birimi için düzenlenmiştir. Ticari bilgi içermez.',mm(15.446),pageH-mm(10));
    if(pageCount>1)doc.text('Sayfa '+p+' / '+pageCount,pageW/2,pageH-mm(10),{align:'center'});
    doc.text(st.firma||'Egefe Bilişim Sağlık San. ve Tic. A.Ş.',pageW-mm(15.446),pageH-mm(10),{align:'right'});
  }

  doc.save('is-emri-'+(s.siparisNo||'siparis')+'.pdf');
}

// ════ RED / İPTAL NEDENİ ════
function openRedNedenModal(teklifId, yeniDurum) {
  document.getElementById('red-teklif-id').value = teklifId;
  document.getElementById('red-yeni-durum').value = yeniDurum;
  document.getElementById('red-modal-title').textContent = 'Red Nedeni';
  document.getElementById('red-neden-label').textContent = 'Red Nedeni *';
  // Reset form
  document.getElementById('red-neden-select').value = '';
  document.getElementById('red-neden-other').value = '';
  document.getElementById('red-rakip').value = '';
  document.getElementById('red-rakip-fiyat').value = '';
  document.getElementById('red-notlar').value = '';
  document.getElementById('red-neden-other-wrap').style.display = 'none';
  openModal('modal-red-neden');
}

function updateRedNedenOther() {
  var val = document.getElementById('red-neden-select').value;
  document.getElementById('red-neden-other-wrap').style.display = val === 'Diğer' ? '' : 'none';
}

async function saveRedNeden() {
  var neden = document.getElementById('red-neden-select').value;
  if (!neden) { toast('Lütfen bir neden seçin.', 'error'); return; }
  var teklifId = document.getElementById('red-teklif-id').value;
  var yeniDurum = document.getElementById('red-yeni-durum').value;
  var redBilgi = {
    neden: neden === 'Diğer' ? document.getElementById('red-neden-other').value : neden,
    rakip: document.getElementById('red-rakip').value,
    rakipFiyat: document.getElementById('red-rakip-fiyat').value,
    notlar: document.getElementById('red-notlar').value,
    tarih: today()
  };
  var tForServis = state.teklifler.find(function(x){return x.id===teklifId;});
  var updated = await updateTeklifDurum(teklifId, {durum: yeniDurum, redNedeni: JSON.stringify(redBilgi)});
  if (!updated) return;
  if (tForServis && tForServis.servisId) {
    var TEKLIF_SERVIS_MAP = {'Kabul Edildi':'Onarımda','Reddedildi':'Reddedildi','Kapandı':'Teslim Edildi'};
    var servisDurum = TEKLIF_SERVIS_MAP[yeniDurum];
    if (servisDurum) updateServisDurum(tForServis.servisId, {durum: servisDurum});
  }
  closeModal('modal-red-neden');
  renderTeklifler();
  toast('Teklif ' + yeniDurum + ' olarak işaretlendi.', 'success');
}

// ════ IMPORT / EXPORT ════
