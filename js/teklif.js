var tekliflerPage=1;var _teklifFilterHash='';
function setTekliflerPage(n){tekliflerPage=n;renderTeklifler();}

// ════ TEKLIFLER — API ════
async function loadTeklifler(){
  try{
    var res=await apiGet('teklifler?portal='+encodeURIComponent(currentPortal));
    state.teklifler=res.teklifler||[];
  }catch(e){
    toast(e.message||'Teklifler yüklenemedi.','error');
    state.teklifler=state.teklifler||[];
  }
  renderTeklifler();
}
async function updateTeklifDurum(teklifId,changes){
  var idx=state.teklifler.findIndex(function(x){return x.id===teklifId;});
  if(idx<0)return null;
  try{
    var res=await apiPut('teklifler',Object.assign({},state.teklifler[idx],changes,{id:teklifId}));
    state.teklifler[idx]=res.teklif;
    return res.teklif;
  }catch(e){
    toast(e.message||'Teklif güncellenemedi.','error');
    return null;
  }
}
function getRedBilgi(t){
  if(!t.redNedeni)return null;
  try{return JSON.parse(t.redNedeni);}catch(e){return{neden:t.redNedeni};}
}

function getCurSymbol(){const pb=(document.getElementById('tf-paraBirimi')||{}).value||'TRY';return{TRY:'₺',USD:'$',EUR:'€',GBP:'£'}[pb]||'₺';}
function fmtCur(v){const pb=(document.getElementById('tf-paraBirimi')||{}).value||'TRY';return new Intl.NumberFormat('tr-TR',{style:'currency',currency:pb,minimumFractionDigits:2}).format(v||0);}
function updateTeklifCurrency(){const sym=getCurSymbol();const h=document.getElementById('ti-cur-sym');if(h)h.textContent=sym;renderTeklifItems();}
function addTeklifItem(){teklifItems.push({aciklama:'',miktar:1,birim:'Adet',birimFiyat:0});renderTeklifItems()}
function removeTeklifItem(i){if(teklifItems.length>1)teklifItems.splice(i,1);renderTeklifItems()}
function renderTeklifItems(){
  document.getElementById('ti-body').innerHTML=teklifItems.map((item,i)=>{
    const params=item.seciliParametreler||[];
    const paramsHtml=params.length?`<div class="ti-params" onclick="openParamSecModal(${i},${params.length})" title="Parametreleri düzenle" style="font-size:11px;color:rgb(143,164,176);margin-top:3px;padding-left:2px;line-height:1.4;cursor:pointer;display:flex;align-items:center;gap:5px;width:fit-content" onmouseover="this.style.color='var(--accent)'" onmouseout="this.style.color='rgb(143,164,176)'">(${params.map(p=>esc(typeof p==='string'?p:(p.deger?p.ad+': '+p.deger:p.ad))).join(', ')})<i class="ti ti-pencil" style="font-size:11px"></i></div>`:'';
    return `<tr>
    <td class="ti-aciklama">
      <input type="text" id="ti-aciklama-${i}" value="${(item.aciklama||'').replace(/"/g,'&quot;')}" placeholder="Yazın veya listeden seçin..." autocomplete="off"
        oninput="teklifItems[${i}].aciklama=this.value;openTiCombo(${i})" onfocus="openTiCombo(${i})" onkeydown="tiKeydown(event,${i})">
      ${paramsHtml}
    </td>
    <td class="ti-miktar" style="vertical-align:top"><input type="number" value="${item.miktar}" min="1" step="1" oninput="teklifItems[${i}].miktar=parseFloat(this.value)||0;updateTeklifTotals()"></td>
    <td class="ti-birim" style="vertical-align:top"><select onchange="teklifItems[${i}].birim=this.value"><option ${item.birim==='Adet'?'selected':''}>Adet</option><option ${item.birim==='Saat'?'selected':''}>Saat</option><option ${item.birim==='Gün'?'selected':''}>Gün</option><option ${item.birim==='Parça'?'selected':''}>Parça</option></select></td>
    <td class="ti-fiyat" style="vertical-align:top"><input type="number" id="ti-fiyat-${i}" value="${item.birimFiyat}" min="0" step="0.01" oninput="teklifItems[${i}].birimFiyat=parseFloat(this.value)||0;updateTeklifTotals()"></td>
    <td class="ti-total" style="vertical-align:top" id="ti-total-${i}">${fmtCur(item.miktar*(item.birimFiyat||0))}</td>
    <td class="ti-del" style="vertical-align:top"><button class="btn-icon" style="color:var(--red)" onclick="removeTeklifItem(${i})"><i class="ti ti-trash"></i></button></td>
  </tr>`;}).join('');
  updateTeklifTotals();
}
function updateTeklifTotals(){
  let araToplam=0;
  teklifItems.forEach(function(item,i){
    const a=item.miktar*(item.birimFiyat||0);
    araToplam+=a;
    const el=document.getElementById('ti-total-'+i);
    if(el)el.textContent=fmtCur(a);
  });
  var kdvCb=document.getElementById('tf-kdv-cb');
  var kdvSel=document.getElementById('tf-kdv-oran');
  var kdvOran=(kdvCb&&kdvCb.checked&&kdvSel)?parseInt(kdvSel.value)||0:0;
  var kdvTutar=Math.round(araToplam*kdvOran)/100;
  var genel=araToplam+kdvTutar;

  var araEl=document.getElementById('tt-ara');if(araEl)araEl.textContent=fmtCur(araToplam);
  var araLabelEl=document.getElementById('tt-ara-label');if(araLabelEl)araLabelEl.textContent=kdvOran>0?'Ara Toplam':'Toplam';
  var araRow=document.getElementById('tt-ara-row');
  if(araRow){if(kdvOran>0)araRow.classList.remove('grand');else araRow.classList.add('grand');}

  var kdvRow=document.getElementById('tt-kdv-row');if(kdvRow)kdvRow.style.display=kdvOran>0?'':'none';
  var kdvLbl=document.getElementById('tt-kdv-label');if(kdvLbl)kdvLbl.textContent='KDV (%'+kdvOran+')';
  var kdvVal=document.getElementById('tt-kdv');if(kdvVal)kdvVal.textContent=fmtCur(kdvTutar);

  var genelRow=document.getElementById('tt-genel-row');if(genelRow)genelRow.style.display=kdvOran>0?'':'none';
  var genEl=document.getElementById('tt-genel');if(genEl)genEl.textContent=fmtCur(genel);
}
function onKdvChange(){
  var cb=document.getElementById('tf-kdv-cb');
  var sel=document.getElementById('tf-kdv-oran');
  if(sel)sel.style.display=(cb&&cb.checked)?'':'none';
  updateTeklifTotals();
}

// ════ ÖDEME ŞEKLİ ════
function onOdemeSekliChange(){
  var sel=document.getElementById('tf-odemeKosulu');
  var vd=document.getElementById('tf-vade');
  if(!sel||!vd)return;
  var isPesin=sel.value==='Peşin';
  vd.disabled=isPesin;
  if(isPesin)vd.value='';
}

// ════ SATIŞ TEMSİLCİSİ ════
// Teklif formundaki temsilci listesini doldurur. Yeni teklifte giriş yapan kullanıcı seçili gelir;
// mevcut temsilcinin portal yetkisi kalkmışsa da listede tutulur ki düzenleme onu değiştirmesin.
async function fillTemsilciSelect(selId,portal,t){
  var sel=document.getElementById(selId);if(!sel)return;
  var cu=state.currentUser||{};
  var seciliId=t?(t.temsilciKullanici||''):(cu.id||'');
  var seciliAd=t?(t.temsilciAd||t.sorumlu||''):(cu.ad||'');
  var tok=String(Date.now())+Math.random();
  sel.dataset.tok=tok;
  sel.innerHTML='<option value="'+esc(seciliId)+'">'+esc(seciliAd||'— Seçilmedi —')+'</option>';
  sel.value=seciliId;
  var liste;
  try{liste=(await apiGet('temsilciler?portal='+encodeURIComponent(portal))).temsilciler||[];}
  catch(e){return;}
  if(sel.dataset.tok!==tok)return; // bu arada form başka bir teklif için açıldı
  var html=seciliId?'':'<option value="">— Seçilmedi —</option>';
  if(seciliId&&!liste.some(function(u){return u.id===seciliId;}))html+='<option value="'+esc(seciliId)+'">'+esc(seciliAd)+'</option>';
  html+=liste.map(function(u){return '<option value="'+esc(u.id)+'">'+esc(u.ad)+'</option>';}).join('');
  sel.innerHTML=html;
  sel.value=seciliId;
}
// PDF "Teklifi Hazırlayan" imzası: seçili temsilci → (eski kayıt) oluşturan → oturumdaki kullanıcı
function teklifImzaKisi(t){
  if(t.temsilciAd)return{ad:t.temsilciAd,email:t.temsilciEmail,telefon:t.temsilciTelefon};
  if(t.olusturanAd)return{ad:t.olusturanAd,email:t.olusturanEmail,telefon:t.olusturanTelefon};
  var cu=state.currentUser||{};
  return{ad:cu.ad,email:cu.email,telefon:cu.telefon};
}

// ════ SAVE TEKLIF ════
function buildTeklifPayload(){
  var _musteriIdRaw=(document.getElementById('tf-musteri-id')||{}).value||'';
  var _musteriId=(_musteriIdRaw==='__edit_existing__')?'':_musteriIdRaw;
  return{teklifNo:document.getElementById('tf-teklifNo').value,musteriId:_musteriId,servisId:(function(){var _ps=document.getElementById('tf-servis-ara');return _ps?(_ps.dataset.servisid||''):'';})(),kayitNo:document.getElementById('tf-kayitNo').value,seriNo:document.getElementById('tf-seriNo').value,kurum:toTitleCase(document.getElementById('tf-kurum').value),ilgiliKisi:toTitleCase(document.getElementById('tf-ilgiliKisi').value),teklifTarihi:document.getElementById('tf-teklifTarihi').value,gecerlilikTarihi:document.getElementById('tf-gecerlilik').value,notlar:document.getElementById('tf-notlar').value,telefon:(document.getElementById('tf-telefon')||{}).value||'',email:(document.getElementById('tf-email')||{}).value||'',paraBirimi:(document.getElementById('tf-paraBirimi')||{}).value||'TRY',odemeKosulu:(document.getElementById('tf-odemeKosulu')||{}).value||'',vade:(function(){var _v=(document.getElementById('tf-vade')||{}).value||'';return _v?_v+' Gün':'';})(),kdvOran:(function(){var _cb=document.getElementById('tf-kdv-cb');var _sel=document.getElementById('tf-kdv-oran');return(_cb&&_cb.checked&&_sel)?parseInt(_sel.value)||0:0;})(),temsilciKullanici:currentPortal==='satis'?((document.getElementById('tf-temsilci')||{}).value||''):'',satirlar:JSON.parse(JSON.stringify(teklifItems))};
}
async function saveTeklif(andPrint=false){
  const editId=document.getElementById('tf-edit-id').value;
  const kurumVal=(document.getElementById('tf-kurum')||{}).value||'';
  const musteriId=(document.getElementById('tf-musteri-id')||{}).value||'';
  if(!kurumVal)return toast('Kurum / müşteri zorunludur.','error');
  if(!musteriId&&!editId)return toast('Lütfen müşteri listesinden seçin veya "+ Yeni Müşteri Ekle" ile ekleyin.','error');
  const payload=buildTeklifPayload();
  let savedId;
  try{
    if(editId){
      const idx=state.teklifler.findIndex(x=>x.id===editId);
      if(idx<0)return;
      const res=await apiPut('teklifler',{...state.teklifler[idx],...payload,id:editId});
      state.teklifler[idx]=res.teklif;
      savedId=editId;
      toast('Teklif güncellendi.','success');
    } else {
      const res=await apiPost('teklifler',{...payload,portal:currentPortal});
      state.teklifler.push(res.teklif);
      savedId=res.teklif.id;
      toast('Teklif oluşturuldu.','success');
    }
  }catch(e){
    return toast(e.message||'Teklif kaydedilemedi.','error');
  }
  if(payload.servisId){
    const si=state.servisler.findIndex(x=>x.id===payload.servisId);
    if(si>=0&&state.servisler[si].durum==='Arıza Tespitinde')updateServisDurum(payload.servisId,{durum:'Yanıt Bekleniyor'});
  }
  _formDirty=false;showPage('teklifler');
  if(andPrint&&savedId)setTimeout(()=>printTeklifById(savedId),300);
}
function saveTeklifAndPrint(){saveTeklif(true)}

// ════ TEKLIF LIST ════
const TSD={'Taslak':'badge-sf','İletildi':'badge-onay-bekl','Kabul Edildi':'badge-onaylandi','Siparişe Dönüştü':'badge-teslim','Reddedildi':'badge-reddedildi','Kapandı':'badge-teslim','Revize Edildi':'badge-sf'};
function getTeklifArsivDurumlari(){
  if(currentPortal==='satis')return['Siparişe Dönüştü','Reddedildi','Revize Edildi'];
  if(currentPortal==='ihracat')return['Kabul Edildi','Reddedildi','Revize Edildi'];
  return['Reddedildi','Kapandı'];
}
// ════ TEKLİF AİLESİ ════
// Aile = ilk teklif + tüm revizeleri. Ailede açık sürüm varsa Aktif'te, yoksa Arşiv'de tek satır görünür.
const REVIZE_DURUMLARI=['İletildi','Revize Edildi','Siparişe Dönüştü','Kabul Edildi','Reddedildi'];
function teklifKokId(t){return t.parentId||t.id;}
function teklifArsivde(t){return getTeklifArsivDurumlari().includes(t.durum);}
function teklifKilitli(t){return !!t&&currentPortal!=='servis'&&teklifArsivde(t);}
function teklifRevizeEdilebilir(t){return currentPortal!=='servis'&&state.currentUser?.rol!=='izleyici'&&REVIZE_DURUMLARI.includes(t.durum);}
function _teklifSirala(a,b){return(b.revizyonNo||0)-(a.revizyonNo||0)||new Date(b.olusturmaTarihi)-new Date(a.olusturmaTarihi);}
// [{kok, surumler (yeniden eskiye), acik, lider}] — lider: en yeni açık sürüm, yoksa en yeni sürüm
function teklifAileleri(liste){
  const m=new Map();
  (liste||[]).forEach(function(t){const k=teklifKokId(t);if(!m.has(k))m.set(k,[]);m.get(k).push(t);});
  return[...m.entries()].map(function([kok,s]){
    const surumler=s.slice().sort(_teklifSirala);
    const acik=surumler.filter(function(t){return!teklifArsivde(t);});
    return{kok,surumler,acik,lider:acik[0]||surumler[0]};
  });
}
function teklifListeBirlestir(liste){
  (liste||[]).forEach(function(t){const i=state.teklifler.findIndex(x=>x.id===t.id);if(i>=0)state.teklifler[i]=t;});
}
// Sunucunun sipariş işleminde yaptığı durum değişikliğini ekrandaki kayda yansıtır
function teklifYerelDurum(t,durum,olay){
  t.durum=durum;
  const d=new Date(),p=n=>String(n).padStart(2,'0');
  t.durumGecmisi=(t.durumGecmisi||[]).concat({durum:olay||durum,tarih:d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes())+':'+p(d.getSeconds()),kullaniciAd:(state.currentUser||{}).ad||''});
}
const _acikAileler=new Set();
function toggleTeklifAile(kok){if(_acikAileler.has(kok))_acikAileler.delete(kok);else _acikAileler.add(kok);renderTeklifler();}
function bulkToggleAile(kok,checked){
  const s=_bulkSet('teklifArsiv');
  (_bulkVisible['teklifArsiv']||[]).forEach(function(id){
    const t=state.teklifler.find(x=>x.id===id);
    if(t&&teklifKokId(t)===kok){if(checked)s.add(id);else s.delete(id);}
  });
  renderTeklifler();
}
function teklifSiparisi(t){return(state.siparisler||[]).find(function(s){return s.teklifId===t.id;});}
function _tkLink(t){return'<a href="#" class="tk-link" onclick="event.preventDefault();event.stopPropagation();openTeklifDetay(\''+t.id+'\')">'+esc(t.teklifNo)+'</a>';}
// Süreç geçmişi: durum kayıtları + revize bağlantıları (iki yönlü) + sipariş numarası
function teklifGecmisi(t){
  const hepsi=state.teklifler;
  const sp=currentPortal==='satis'?teklifSiparisi(t):null;
  const spEk=sp?' → '+sp.siparisNo:'';
  const gecen=t.yerineGecenId?hepsi.find(x=>x.id===t.yerineGecenId):null;
  const kayitlar=t.durumGecmisi||[];
  // Son "Revize Edildi" kaydı, yerine geçen sürüm biliniyorsa bağlantılı satırla gösterilir
  let sonRev=-1;kayitlar.forEach(function(h,i){if(h.durum==='Revize Edildi')sonRev=i;});
  const items=[];
  kayitlar.forEach(function(h,i){
    const it={tip:'teklif',durum:h.durum,tarih:h.tarih,meta:h.kullaniciAd||''};
    if(i===0&&h.durum==='Taslak'&&(t.kaynakNo||t.parentId)){
      const kay=hepsi.find(x=>x.id===t.kaynakId),kok=hepsi.find(x=>x.id===t.parentId);
      if(t.kaynakNo)it.baslikHtml=(kay?_tkLink(kay):esc(t.kaynakNo))+' üzerinden revize edilerek oluşturuldu';
      else it.baslikHtml=(kok?_tkLink(kok):'İlk teklif')+' ailesinin revizesi olarak oluşturuldu';
      const yerine=hepsi.filter(x=>x.yerineGecenId===t.id&&x.id!==t.kaynakId);
      if(yerine.length)it.metaHtml='Yerine geçtiği sürüm: '+yerine.map(_tkLink).join(', ')+(h.kullaniciAd?' · '+esc(h.kullaniciAd):'');
    }else if(i===sonRev&&gecen){
      if(gecen.kaynakId===t.id)it.baslikHtml='Revize edildi → '+_tkLink(gecen);
      else it.baslikHtml='Yerine '+_tkLink(gecen)+' geçti';
    }else if(h.durum==='Siparişe Dönüştü')it.baslikHtml='Siparişe dönüştü'+esc(spEk);
    else if(h.durum==='Sipariş İptal')it.baslikHtml='Sipariş iptal edildi'+esc(spEk);
    items.push(it);
  });
  // Arşivdeyken bu sürümden alınan revizeler (kendi durumu değişmediği için geçmiş kaydı yoktur)
  hepsi.forEach(function(x){
    if(x.kaynakId!==t.id||(gecen&&x.id===gecen.id))return;
    const ilk=(x.durumGecmisi||[])[0]||{};
    items.push({tip:'teklif',durum:'Revize Edildi',tarih:ilk.tarih||x.olusturmaTarihi,meta:ilk.kullaniciAd||'',baslikHtml:'Revize edildi → '+_tkLink(x)});
  });
  return items.sort(function(a,b){return String(a.tarih).localeCompare(String(b.tarih));});
}

let teklifTab='aktif';
function switchTeklifTab(tab){
  teklifTab=tab;
  document.getElementById('tab-teklif-aktif').classList.toggle('active',tab==='aktif');
  document.getElementById('tab-teklif-arsiv').classList.toggle('active',tab==='arsiv');
  var fDEl=document.getElementById('tf-f-durum');if(fDEl)fDEl.value='';
  renderTeklifler();
}
function renderTeklifler(){
  const tl=state.teklifler;
  const aileler=teklifAileleri(tl);
  const aktif=aileler.filter(a=>a.acik.length);
  const arsiv=aileler.filter(a=>!a.acik.length);
  var aktifCntEl=document.getElementById('tab-teklif-aktif-count');
  var arsivCntEl=document.getElementById('tab-teklif-arsiv-count');
  if(aktifCntEl)aktifCntEl.textContent=aktif.length;
  if(arsivCntEl)arsivCntEl.textContent=arsiv.length;
  const isArsiv=teklifTab==='arsiv';
  const tabTl=isArsiv?arsiv:aktif;
  const taslaklar=aktif.filter(a=>a.acik.some(t=>t.durum==='Taslak'));
  const iletilenler=aktif.filter(a=>a.acik.some(t=>t.durum==='İletildi'));
  const re=arsiv.filter(a=>a.lider.durum==='Reddedildi');
  var tsEl=document.getElementById('teklif-stats');
  if(tsEl)tsEl.innerHTML=`
    <div class="stat-card"><div class="stat-label">Toplam Teklif</div><div class="stat-value" style="color:var(--accent)">${aktif.length}</div></div>
    <div class="stat-card"><div class="stat-label">Taslak</div><div class="stat-value" style="color:var(--amber)">${taslaklar.length}</div></div>
    <div class="stat-card"><div class="stat-label">İletildi</div><div class="stat-value" style="color:var(--green)">${iletilenler.length}</div></div>
    <div class="stat-card"><div class="stat-label">Reddedilen</div><div class="stat-value" style="color:var(--red)">${re.length}</div></div>
  `;
  const tbody=document.getElementById('teklif-table-body');
  if(!tabTl.length){tbody.innerHTML='';document.getElementById('teklif-empty').style.display='';return}
  document.getElementById('teklif-empty').style.display='none';
  const canEdit=state.currentUser?.rol!=='izleyici';
  var fK2=(document.getElementById('tf-f-kurum')||{}).value||'';
  var fTN=(document.getElementById('tf-f-teklif')||{}).value||'';
  var fSeri=(document.getElementById('tf-f-seri')||{}).value||'';
  var fD2=(document.getElementById('tf-f-durum')||{}).value||'';
  var fTS2=(document.getElementById('tf-f-ts')||{}).value||'';
  var fTE2=(document.getElementById('tf-f-te')||{}).value||'';
  var surumUyar=function(t){
    return(!fK2||(t.kurum||'').toLowerCase().includes(fK2.toLowerCase()))
      &&(!fTN||(t.teklifNo||'').toLowerCase().includes(fTN.toLowerCase()))
      &&(!fSeri||(t.seriNo||'').toLowerCase().includes(fSeri.toLowerCase()))
      &&(!fD2||t.durum===fD2)&&(!fTS2||t.teklifTarihi>=fTS2)&&(!fTE2||t.teklifTarihi<=fTE2);
  };
  // Aile, sürümlerinden biri filtreye uyuyorsa listelenir
  var filtreVar=!!(fK2||fTN||fSeri||fD2||fTS2||fTE2);
  var filtTl2=tabTl.filter(function(a){return a.surumler.some(surumUyar);});
  var fcEl=document.getElementById('teklif-filter-count');
  if(fcEl)fcEl.textContent=filtTl2.length!==tabTl.length?filtTl2.length+'/'+tabTl.length+' teklif':tabTl.length+' teklif';
  var newTH=JSON.stringify([fK2,fTN,fSeri,fD2,fTS2,fTE2,teklifTab]);if(newTH!==_teklifFilterHash){tekliflerPage=1;_teklifFilterHash=newTH;}
  var showTemsilci=currentPortal==='satis'||currentPortal==='ihracat';
  var thS=document.getElementById('th-sorumlu');
  if(thS)thS.style.display=showTemsilci?'':'none';
  var sfSeriEl=document.getElementById('tf-f-seri');
  if(sfSeriEl)sfSeriEl.style.display=currentPortal==='servis'?'':'none';
  var canBulk=isArsiv&&canEdit;
  if(!isArsiv) bulkClear('teklifArsiv');
  bulkSetVisible('teklifArsiv',isArsiv?[].concat.apply([],filtTl2.map(function(a){return a.surumler.map(function(t){return t.id;});})):[]);
  var thCheck=document.getElementById('th-teklif-check');
  if(thCheck){
    thCheck.style.display=canBulk?'':'none';
    var thCb=thCheck.querySelector('input');if(thCb)thCb.checked=canBulk&&bulkAllChecked('teklifArsiv');
  }
  var bulkBarEl=document.getElementById('teklif-bulk-bar');
  var bulkCountEl=document.getElementById('teklif-bulk-count');
  var selCount=canBulk?bulkCount('teklifArsiv'):0;
  if(bulkCountEl)bulkCountEl.textContent=selCount>0?selCount+' öğe seçildi':'';
  if(bulkBarEl)bulkBarEl.innerHTML=selCount>0
    ?'<button class="btn btn-danger btn-sm" onclick="confirmDeleteBulk(\'teklif\',bulkSelectedIds(\'teklifArsiv\'))"><i class="ti ti-trash"></i> Seçilenleri Sil</button>'
    :'';
  var sonTarih=function(a){return Math.max.apply(null,a.surumler.map(function(t){return new Date(t.olusturmaTarihi).getTime()||0;}));};
  var sortedTl=[...filtTl2].sort((a,b)=>sonTarih(b)-sonTarih(a));
  var pagedTl=sortedTl.slice((tekliflerPage-1)*PAGE_SIZE,tekliflerPage*PAGE_SIZE);
  renderPagination('teklif-pagination',tekliflerPage,filtTl2.length,'setTekliflerPage');
  // aile verilirse üst satır, verilmezse açılan aile içindeki sürüm satırı
  var satir=function(t,aile){
    var cok=aile&&aile.surumler.length>1;
    var acikMi=cok&&aileAcik(aile);
    var cb='';
    if(canBulk){
      var ids=cok?aile.surumler.map(function(x){return x.id;}):[t.id];
      var isaretli=ids.every(function(x){return bulkIsChecked('teklifArsiv',x);});
      cb=`<td onclick="event.stopPropagation()"><input type="checkbox" ${isaretli?'checked':''} onchange="${cok?`bulkToggleAile('${aile.kok}',this.checked)`:`bulkToggleRow('teklifArsiv','${t.id}','renderTeklifler')`}"></td>`;
    }
    return`<tr class="${aile?'':'tk-surum'}" style="cursor:pointer" onclick="openTeklifDetay('${t.id}')">
    ${cb}
    <td style="text-align:center">${cok?`<button class="btn-icon tk-ac" aria-expanded="${acikMi}" title="${acikMi?'Sürümleri gizle':'Sürümleri göster'}" onclick="event.stopPropagation();toggleTeklifAile('${aile.kok}')"><i class="ti ti-chevron-${acikMi?'down':'right'}"></i></button>`:''}<span class="kn-badge" style="border:none;background:transparent;padding:0">${esc(t.teklifNo)}</span>${cok?`<div class="tk-alt">${aile.surumler.length} sürüm${aile.acik.length>1?' · '+aile.acik.length+' açık':''}</div>`:''}${!aile&&t.kaynakNo?`<div class="tk-alt">← ${esc(t.kaynakNo)}</div>`:''}</td>
    <td class="td-mono" style="color:var(--text2);text-align:center">${fmtDate(t.teklifTarihi)}</td>
    <td style="font-weight:500;max-width:220px;white-space:normal;word-break:break-word">${aile?esc(t.kurum||'—'):`<span class="tk-alt">${(t.satirlar||[]).length} kalem</span>`}</td>
    <td style="font-family:'DM Mono',monospace;color:var(--amber);font-size:12px;text-align:right">${fmtParaBirimi(calcTeklifToplam(t),t.paraBirimi)}</td>
    <td style="text-align:center"><span class="badge ${TSD[t.durum]||'badge-sf'}">${esc(t.durum)}</span>${getRedBilgi(t)?'<span title="'+esc(getRedBilgi(t).neden)+'" style="margin-left:6px;font-size:10px;color:var(--text3);cursor:help">📋</span>':''}</td>
    ${showTemsilci?`<td style="font-size:12px;color:var(--text3);text-align:center">${esc(t.sorumlu||'—')}</td>`:''}
    <td style="text-align:right"><div class="action-row" onclick="event.stopPropagation()">
      ${teklifRevizeEdilebilir(t)?`<button class="btn-icon" title="Revize Et" style="color:var(--amber)" onclick="revizeTeklif('${t.id}')"><i class="ti ti-versions"></i></button>`:''}
      ${canEdit&&currentPortal!=='servis'&&t.durum==='Taslak'?`<button class="btn-icon" title="Müşteriye İlet" style="color:var(--teal)" onclick="teklifGonder('${t.id}')"><i class="ti ti-send"></i></button>`:''}
      ${canEdit&&(currentPortal==='servis'||t.durum==='İletildi')?`<button class="btn-icon" title="Durum Değiştir" style="color:var(--accent)" onclick="showTeklifDurumMenu('${t.id}',this)"><i class="ti ti-loader"></i></button>`:''}
      ${canEdit&&currentPortal==='satis'&&t.durum==='İletildi'?`<button class="btn-icon" title="Sipariş Oluştur" style="color:var(--purple)" onclick="goSiparisForm('${t.id}')"><i class="ti ti-cube-send"></i></button>`:''}
    </div></td>
  </tr>`;
  };
  // Aranan sürüm üst satırda değilse aile kendiliğinden açılır
  var aileAcik=function(a){return _acikAileler.has(a.kok)||(filtreVar&&!surumUyar(a.lider));};
  tbody.innerHTML=pagedTl.map(function(a){
    return satir(a.lider,a)+(a.surumler.length>1&&aileAcik(a)?a.surumler.slice().reverse().map(function(t){return satir(t,null);}).join(''):'');
  }).join('');
}
function teklifGonder(id){
  showConfirm('Teklif müşteriye iletildi olarak işaretlensin mi?',async function(){
    const updated=await updateTeklifDurum(id,{durum:'İletildi'});
    if(!updated)return;
    renderTeklifler();renderDashboard();toast('Teklif "İletildi" olarak işaretlendi.','success');
  },{title:'Teklif İlet',okText:'İletildi Olarak İşaretle',okClass:'btn-primary'});
}
function changeTeklifDurum(id,yeni){
  showConfirm('Teklif "'+yeni+'" olarak güncellensin mi?',async function(){
    const t=state.teklifler.find(x=>x.id===id);if(!t)return;
    const sid=t.servisId;
    const updated=await updateTeklifDurum(id,{durum:yeni});
    if(!updated)return;
    if(sid){
      var TEKLIF_SERVIS_MAP={'Kabul Edildi':'Onarımda','Reddedildi':'Reddedildi','Kapandı':'Teslim Edildi'};
      var servisDurum=TEKLIF_SERVIS_MAP[yeni];
      if(servisDurum)updateServisDurum(sid,{durum:servisDurum});
    }
    renderTeklifler();renderDashboard();toast('Teklif "'+yeni+'" olarak güncellendi.','success');

  },{title:'Durum Güncelle',okText:'Evet',okClass:'btn-primary'});
}

function openTeklifDetay(id){
  const t=state.teklifler.find(x=>x.id===id);if(!t)return;
  state.activeTeklifId=id;
  const toplam=calcTeklifToplam(t);
  let ara=0;
  const sarHtml=currentPortal==='ihracat'?ihrDetaySatirlarHtml(t):(t.satirlar||[]).map(s=>{const a=s.miktar*s.birimFiyat;ara+=a;const sp=s.seciliParametreler||[];const rawAciklama=(s._baseAciklama||s.aciklama||'').trim();const parenMatch=rawAciklama.match(/\(([^()]+)\)\s*$/);const baseName=(parenMatch?rawAciklama.slice(0,parenMatch.index):rawAciklama).trim();let kategori=parenMatch?parenMatch[1].trim():'';if(!kategori&&baseName){const urun=(state.urunler||[]).find(u=>u.urunAdi===baseName)||(state.urunler||[]).find(u=>(u.urunAdi||'').trim().toLowerCase()===baseName.toLowerCase());kategori=urun?(urun.kategori||''):'';}const baseAciklama=(baseName||'—')+(kategori?' ('+kategori+')':'');const pHtml=sp.length?`<div class="pd-sub-text">(${sp.map(p=>esc(typeof p==='string'?p:(p.deger?p.ad+': '+p.deger:p.ad))).join(', ')})</div>`:'';return`<tr><td>${esc(baseAciklama)}${pHtml}</td><td class="r" style="color:var(--text2)">${s.miktar} ${esc(s.birim)}</td><td class="r">${fmtParaBirimi(s.birimFiyat,t.paraBirimi)}</td><td class="r">${fmtParaBirimi(a,t.paraBirimi)}</td></tr>`;}).join('');
  const canEdit=state.currentUser?.rol!=='izleyici';
  document.getElementById('td-teklifno').textContent=t.teklifNo;
  document.getElementById('td-durum').innerHTML=`<span class="badge ${TSD[t.durum]||'badge-sf'}">${esc(t.durum)}</span>`;
  var _kw=document.getElementById('td-kayitno-wrap');
  if(_kw)_kw.style.display=currentPortal==='servis'?'':'none';
  document.getElementById('td-kayitno').textContent=t.kayitNo||'—';
  var _eb=document.getElementById('td-edit-btn');if(_eb)_eb.style.display=(canEdit&&!teklifKilitli(t))?'':'none';
  var _db=document.getElementById('td-delete-btn');if(_db)_db.style.display=canEdit?'':'none';
  var _rb=document.getElementById('td-revize-btn');if(_rb)_rb.style.display=teklifRevizeEdilebilir(t)?'':'none';
  document.getElementById('td-body').innerHTML=`
    ${canEdit&&currentPortal==='servis'&&t.durum==='İletildi'?`<div style="display:flex;gap:8px;margin-bottom:14px"><button class="btn btn-green btn-sm" onclick="changeTeklifDurum('${t.id}','Kabul Edildi');closeModal('modal-teklif-detay')">✓ Kabul Et</button><button class="btn btn-danger btn-sm" onclick="changeTeklifDurum('${t.id}','Reddedildi');closeModal('modal-teklif-detay')">✕ Reddet</button></div>`:''}
    <div class="pd-contact" style="grid-template-columns:2fr 1fr 1.5fr">
      <div class="pd-contact-cell"><div class="info-item-label">Kurum</div><div class="info-item-val" style="font-weight:600">${esc(t.kurum||'—')}</div></div>
      <div class="pd-contact-cell"><div class="info-item-label">Telefon</div><div class="info-item-val">${esc(t.telefon||'—')}</div></div>
      <div class="pd-contact-cell"><div class="info-item-label">E-Posta</div><div class="info-item-val">${esc(t.email||'—')}</div></div>
    </div>
    <div class="pd-section">
      <div class="pd-section-title">Teklif Bilgileri</div>
      <div class="pd-info-grid">
        ${currentPortal==='servis'?`<div class="pd-info-box"><div class="info-item-label">Seri No</div><div class="info-item-val">${esc(t.seriNo||'—')}</div></div>`:''}
        <div class="pd-info-box"><div class="info-item-label">Teklif Tarihi</div><div class="info-item-val">${fmtDate(t.teklifTarihi)||'—'}</div></div>
        <div class="pd-info-box"><div class="info-item-label">Geçerlilik</div><div class="info-item-val">${fmtDate(t.gecerlilikTarihi)||'—'}</div></div>
        ${t.odemeKosulu?`<div class="pd-info-box"><div class="info-item-label">${currentPortal==='ihracat'?'Ödeme Koşulları':'Ödeme Şekli'}</div><div class="info-item-val">${esc(t.odemeKosulu)}</div></div>`:''}
        ${t.vade?`<div class="pd-info-box"><div class="info-item-label">Vade</div><div class="info-item-val">${esc(t.vade)}</div></div>`:''}
        ${t.incoterm?`<div class="pd-info-box"><div class="info-item-label">Incoterms</div><div class="info-item-val">${esc(t.incoterm+(t.teslimYeri?' '+t.teslimYeri:''))}</div></div>`:''}
        ${currentPortal==='ihracat'&&t.teslimat?`<div class="pd-info-box"><div class="info-item-label">Teslim Süresi</div><div class="info-item-val">${esc(t.teslimat)}</div></div>`:''}
        ${t.bankaHesabi&&t.bankaHesabi.iban?`<div class="pd-info-box"><div class="info-item-label">Banka</div><div class="info-item-val">${esc((t.bankaHesabi.bankaAdi||'')+' · '+t.bankaHesabi.paraBirimi)}</div></div>`:''}
      </div>
    </div>
    <div class="pd-section">
      <div class="pd-section-title">Kalemler</div>
      <div class="pd-table-wrap">
        <table class="pd-table">
          <thead><tr><th>Açıklama</th><th class="r">Miktar</th><th class="r">Birim F.</th><th class="r">Toplam</th></tr></thead>
          <tbody>${sarHtml}</tbody>
        </table>
      </div>
      <div class="pd-totals">
        <div class="pd-totals-box">
          <div class="pd-total-row final"><span class="pd-tl">Genel Toplam</span><span class="pd-tv">${fmtParaBirimi(toplam,t.paraBirimi)}</span></div>
        </div>
      </div>
    </div>
    <div class="pd-section">
      <div class="pd-section-title">Süreç Geçmişi</div>
      ${sgBuildItemsHtml(teklifGecmisi(t))}
    </div>
    ${t.notlar?`<div class="pd-section"><div class="pd-section-title">Notlar</div><div class="pd-notes">${esc(t.notlar)}</div></div>`:''}
  `;

  // Show red/iptal info if exists
  var rb=getRedBilgi(t);
  if(rb){
    var rbEl=document.createElement('div');
    rbEl.style.cssText='margin-top:12px;background:var(--bg4);border:1px solid var(--border);border-radius:8px;padding:12px;border-left:3px solid var(--red)';
    rbEl.innerHTML='<div style="font-size:11px;font-weight:700;letter-spacing:.06em;color:var(--red);margin-bottom:8px">RED BİLGİSİ</div>'
      +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:12px">'
      +'<div><span style="color:var(--text3)">Neden: </span><b>'+esc(rb.neden||'—')+'</b></div>'
      +'<div><span style="color:var(--text3)">Rakip: </span><b>'+esc(rb.rakip||'—')+'</b></div>'
      +'<div><span style="color:var(--text3)">Rakip Fiyatı: </span><b>'+esc(rb.rakipFiyat||'—')+'</b></div>'
      +'<div><span style="color:var(--text3)">Tarih: </span><b>'+fmtDate(rb.tarih)+'</b></div>'
      +(rb.notlar?'<div style="grid-column:1/-1"><span style="color:var(--text3)">Not: </span><b>'+esc(rb.notlar)+'</b></div>':'')
      +'</div>';
    document.getElementById('td-body').appendChild(rbEl);
  }
  openModal('modal-teklif-detay');
}
function editCurrentTeklif(){closeModal('modal-teklif-detay');if(state.activeTeklifId)goTeklifForm(state.activeTeklifId)}
function printCurrentTeklif(){if(state.activeTeklifId)printTeklifById(state.activeTeklifId)}
function deleteCurrentTeklif(){if(!state.activeTeklifId)return;closeModal('modal-teklif-detay');confirmDelete('teklif',state.activeTeklifId);}
// ════ REVİZE ════
var _revKaynakId='',_revAcikIds=[],_revKayit=false;
function _revNorm(s){return String(s||'').trim().toLocaleLowerCase('tr-TR').replace(/\s+/g,' ');}
function _revParam(s){return(s.seciliParametreler||[]).map(p=>typeof p==='string'?p:(p.ad||'')).map(_revNorm).sort().join('|');}
// Kaynak kalemin ailede verilmiş (iptal olmayan) siparişleri: [{surumNo, siparisNo, miktar, birim}]
function _revSiparisleri(kalem,satirlar,surumler){
  const ad=_revNorm(kalem.aciklama);if(!ad)return[];
  // Aynı ad birden çok kalemde geçiyorsa parametreler de eşleşmeli
  const tekrar=satirlar.filter(x=>_revNorm(x.aciklama)===ad).length>1;
  const out=[];
  (state.siparisler||[]).forEach(function(sp){
    if(sp.durum==='İptal')return;
    const t=surumler.find(x=>x.id===sp.teklifId);if(!t)return;
    (sp.satirlar||[]).forEach(function(k){
      if(_revNorm(k.aciklama)!==ad||(tekrar&&_revParam(k)!==_revParam(kalem)))return;
      out.push({surumNo:t.teklifNo,siparisNo:sp.siparisNo,miktar:k.miktar,birim:k.birim});
    });
  });
  return out;
}
async function revizeTeklif(id){
  const t=state.teklifler.find(x=>x.id===id);if(!t||!teklifRevizeEdilebilir(t))return;
  let uyari='';
  if(currentPortal==='satis'){
    try{const r=await apiGet('siparisler');state.siparisler=r.siparisler||[];}
    catch(e){uyari='Sipariş bilgisi alınamadı. Daha önce sipariş edilen kalemler işaretlenmemiş olabilir.';}
  }
  const surumler=state.teklifler.filter(x=>teklifKokId(x)===teklifKokId(t));
  const acik=surumler.filter(x=>x.id!==t.id&&!teklifArsivde(x)).sort(_teklifSirala);
  _revKaynakId=id;_revAcikIds=acik.map(x=>x.id);
  document.getElementById('rev-title').textContent=t.teklifNo+' üzerinden revize al';
  const satirlar=t.satirlar||[];
  document.getElementById('rev-body').innerHTML=
    '<p class="rev-not">'+(t.durum==='İletildi'
      ?'<b>'+esc(t.teklifNo)+'</b> "Revize Edildi" olarak arşive geçecek.'
      :'<b>'+esc(t.teklifNo)+'</b> arşivde kalacak, durumu değişmeyecek.')+'</p>'
    +(uyari?'<p class="rev-uyari">'+esc(uyari)+'</p>':'')
    +'<div class="rev-baslik">Yeni revizeye alınacak kalemler</div>'
    +'<div class="rev-liste">'+satirlar.map(function(s,i){
      const sp=currentPortal==='satis'?_revSiparisleri(s,satirlar,surumler):[];
      const alt=(s.seciliParametreler||[]).map(p=>typeof p==='string'?p:(p.ad||'')).filter(Boolean).join(', ');
      return'<label class="rev-kalem"><input type="checkbox" class="rev-cb" value="'+i+'"'+(sp.length?'':' checked')+'><span class="rev-ad">'
        +(s.urunKodu?esc(s.urunKodu)+' · ':'')+esc(s.aciklama||'—')+(alt?' <span class="rev-alt">('+esc(alt)+')</span>':'')
        +sp.map(o=>'<span class="rev-siparis">'+esc(o.surumNo)+' ile sipariş edildi: '+esc(o.siparisNo)+' ('+o.miktar+' '+esc(o.birim)+')</span>').join('')
        +'</span><span class="rev-mik">'+s.miktar+' '+esc(s.birim)+'</span></label>';
    }).join('')+'</div>'
    +(acik.length?'<div class="rev-baslik">Açık başka sürüm var: '+acik.map(x=>esc(x.teklifNo)+' ('+esc(x.durum)+')').join(', ')+'</div>'
      +'<label class="rev-kalem"><input type="radio" name="rev-acik" value="yerine"><span class="rev-ad">Yeni revize açık sürümün yerine geçsin<span class="rev-alt rev-blok">Açık sürüm arşive gider.</span></span></label>'
      +'<label class="rev-kalem"><input type="radio" name="rev-acik" value="birlikte"><span class="rev-ad">Hepsi açık kalsın<span class="rev-alt rev-blok">Müşteriye birden fazla seçenek sunulacaksa.</span></span></label>':'');
  openModal('modal-revize');
}
async function revizeOnayla(){
  if(_revKayit)return;
  const t=state.teklifler.find(x=>x.id===_revKaynakId);if(!t)return;
  const secili=[...document.querySelectorAll('#rev-body .rev-cb:checked')].map(c=>parseInt(c.value));
  if((t.satirlar||[]).length&&!secili.length)return toast('En az bir kalem seçin.','error');
  let yerineGecen=[];
  if(_revAcikIds.length){
    const r=document.querySelector('input[name="rev-acik"]:checked');
    if(!r)return toast('Açık sürüm için bir seçenek işaretleyin.','error');
    if(r.value==='yerine')yerineGecen=_revAcikIds;
  }
  const payload={
    kaynakId:t.id,yerineGecen:yerineGecen,
    musteriId:t.musteriId,kurum:t.kurum,ilgiliKisi:t.ilgiliKisi,telefon:t.telefon,email:t.email,
    teklifTarihi:today(),gecerlilikTarihi:t.gecerlilikTarihi,notlar:t.notlar,
    paraBirimi:t.paraBirimi,odemeKosulu:t.odemeKosulu,vade:t.vade,kdvOran:t.kdvOran,
    teslimat:t.teslimat,incoterm:t.incoterm,teslimYeri:t.teslimYeri,bankaHesabi:t.bankaHesabi,
    satirlar:JSON.parse(JSON.stringify((t.satirlar||[]).filter((s,i)=>secili.includes(i)))),
    sorumlu:t.sorumlu,temsilciKullanici:t.temsilciKullanici||'',portal:currentPortal
  };
  _revKayit=true;
  const btn=document.getElementById('rev-ok-btn');if(btn)btn.disabled=true;
  try{
    const res=await apiPost('teklifler',payload);
    state.teklifler.push(res.teklif);
    teklifListeBirlestir(res.guncellenen);
    closeModal('modal-revize');closeModal('modal-teklif-detay');
    renderTeklifler();renderDashboard();
    toast('Revize oluşturuldu: '+res.teklif.teklifNo,'success');
    goTeklifForm(res.teklif.id);
  }catch(e){toast(e.message||'Revize oluşturulamadı.','error');}
  finally{_revKayit=false;if(btn)btn.disabled=false;}
}

// ════ PDF ════
function printTeklifById(id){
  const t=state.teklifler.find(x=>x.id===id);if(!t)return;
  if(t.portal==='ihracat')return printIhracatTeklif(t);
  const imzaGizle=!!(document.getElementById('tf-imza-gizle')||{}).checked;
  const logoImg=new Image();
  logoImg.onload=function(){
    const cv=document.createElement('canvas');cv.width=534;cv.height=252;
    cv.getContext('2d').drawImage(logoImg,0,0,534,252);
    const logoPng=cv.toDataURL('image/png');
    var brandImg=new Image();
    brandImg.onload=function(){
      var cv2=document.createElement('canvas');cv2.width=674;cv2.height=212;
      cv2.getContext('2d').drawImage(brandImg,0,0,674,212);
      _generateTeklifPDF(t,logoPng,cv2.toDataURL('image/png'),imzaGizle);
    };
    brandImg.onerror=function(){_generateTeklifPDF(t,logoPng,null,imzaGizle);};
    brandImg.src='brand_assets/crom_test_logo.svg';
  };
  logoImg.onerror=function(){_generateTeklifPDF(t,null,null,imzaGizle);};
  logoImg.src='brand_assets/logo_if_bg_white.svg';
}
async function _generateTeklifPDF(t,logoPngDataUrl,brandLogoPngDataUrl,imzaGizle=false){
  // Embed Arial fonts for full Turkish character support
  const toB64 = buf => {
    const bytes = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.byteLength; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  };
  const [regularBuf, boldBuf] = await Promise.all([
    fetch('fonts/Arial.ttf').then(r => r.arrayBuffer()),
    fetch('fonts/Arial_Bold.ttf').then(r => r.arrayBuffer())
  ]);

  // titleCase: capitalize first letter of each word, no ASCII downgrade needed
  const titleCase = (str) => {
    if (!str) return '';
    return String(str).replace(/\S+/g, w => w.charAt(0).toUpperCase() + w.slice(1));
  };

  const fmtN = (v) => new Intl.NumberFormat('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v||0);

  // Türkiye numaralarını tek formata getir: +90 (312) 482 54 51
  const fmtPhone = (v) => {
    let d = String(v || '').replace(/\D/g, '');
    if (d.startsWith('90') && d.length === 12) d = d.slice(2);
    else if (d.startsWith('0') && d.length === 11) d = d.slice(1);
    if (d.length !== 10) return String(v || '').trim();
    return `+90 (${d.slice(0,3)}) ${d.slice(3,6)} ${d.slice(6,8)} ${d.slice(8)}`;
  };

  const C = {
    primary:    [29, 125, 149],
    textDark:   [26, 46, 59],
    textMid:    [46, 64, 80],
    textLight:  [143, 164, 176],
    textLabel:  [74, 96, 112],
    border:     [194, 208, 216],
    tableBg:    [228, 245, 249],
    boxBg:      [247, 249, 250],
    white:      [255, 255, 255]
  };

  const mm = (v) => v * 2.83465;
  const pageW = mm(210), pageH = mm(297);

  let araToplam = 0;
  const satirlar = (t.satirlar || []).map((s, idx) => {
    const tutar = s.miktar * s.birimFiyat;
    araToplam += tutar;
    return {
      no: idx + 1,
      aciklama: ((s.seciliParametreler||[]).length ? (s._baseAciklama||(s.aciklama||'').replace(/\s*\([^)]*\)/g,'').trim()) : s.aciklama) || '—',
      miktar: s.miktar || 0,
      birim: s.birim || 'Adet',
      birimFiyat: s.birimFiyat || 0,
      tutar: tutar,
      seciliParametreler: s.seciliParametreler || []
    };
  });

  const kdvOranPDF = (currentPortal === 'satis') ? (t.kdvOran || 0) : 0;
  const kdvTutar = Math.round(araToplam * kdvOranPDF) / 100;
  const genelToplam = araToplam + kdvTutar;
  const pb = t.paraBirimi || 'TRY';
  const pbSymbol = {TRY:'TL',USD:'USD',EUR:'EUR',GBP:'GBP'}[pb] || 'TL';

  // jsPDF init
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({orientation: 'portrait', unit: 'pt', format: 'a4'});
  doc.addFileToVFS('Arial.ttf', toB64(regularBuf));
  doc.addFont('Arial.ttf', 'Arial', 'normal');
  doc.addFileToVFS('Arial_Bold.ttf', toB64(boldBuf));
  doc.addFont('Arial_Bold.ttf', 'Arial', 'bold');
  doc.setFont('Arial');
  doc.setCharSpace(0);

  // ── HEADER ──
  if(logoPngDataUrl) {
    try {
      doc.addImage(logoPngDataUrl, 'PNG', mm(19.812), mm(9.737), mm(39.793), mm(19.389), '', 'FAST');
    } catch(e) {}
  }

  doc.setDrawColor(...C.border);
  doc.setLineWidth(0.75);
  doc.line(mm(63.765), mm(11.642), mm(63.765), mm(25.517));

  const st = state.settings || {};

  doc.setFontSize(9);
  doc.setFont('Arial', 'bold');
  doc.setTextColor(...C.textMid);
  doc.text(st.firma || 'Egefe Bilişim Sağlık San. ve Tic. A.Ş.', mm(68.457), mm(11.188)+9);

  doc.setFontSize(8);
  doc.setFont('Arial', 'normal');
  doc.setTextColor(...C.textLight);
  doc.text(st.adres || 'Harbiye Mah. Hürriyet Cad. No:7/12 Çankaya / Ankara', mm(68.457), mm(16.829)+6);

  const vergiText = st.vergiDairesi && st.vergiNo
    ? `${st.vergiDairesi} Vergi Dairesi: ${st.vergiNo}`
    : 'Başkent Vergi Dairesi: 5590520620';
  doc.text(vergiText, mm(68.457), mm(21.192)+6);

  doc.text(st.web || 'www.ege-fe.com', mm(68.457), mm(25.555)+6);

  doc.setDrawColor(...C.primary);
  doc.setLineWidth(2);
  doc.line(mm(15.446), mm(33.955), mm(194.556), mm(33.955));

  // ── RIGHT SIDE - TEKLİF MEKTUBU ──
  // Tüm blok mm(194.556) sağ kenara hizalı:
  //   değer sütunu → sağa yaslanmış mm(194.556)
  //   iki nokta    → mm(170.556)  (değer sütunundan 24mm solda)
  //   etiket       → sağa yaslanmış mm(168.556)  (iki noktadan 2mm solda)
  const _rEdge   = mm(194.556);
  const _colonX  = _rEdge - mm(24);
  const _labelRX = _colonX - mm(2);

  doc.setFontSize(14);
  doc.setFont('Arial', 'bold');
  doc.setTextColor(...C.textMid);
  doc.text('TEKLİF MEKTUBU', _rEdge, mm(42.395)+11, {align: 'right'});

  doc.setFontSize(8);
  doc.setFont('Arial', 'bold');
  doc.setTextColor(...C.textMid);
  doc.text('Teklif No', _labelRX, mm(50.611)+6, {align: 'right'});
  doc.text(':', _colonX, mm(50.611)+6);
  doc.setFont('Arial', 'normal');
  doc.text(t.teklifNo || '-', _rEdge, mm(50.611)+6, {align: 'right'});

  doc.setFont('Arial', 'bold');
  doc.text('Teklif Tarihi', _labelRX, mm(55.109)+6, {align: 'right'});
  doc.text(':', _colonX, mm(55.109)+6);
  doc.setFont('Arial', 'normal');
  doc.text(fmtDate(t.teklifTarihi)||'-', _rEdge, mm(55.109)+6, {align: 'right'});

  doc.setFont('Arial', 'bold');
  doc.text('Geçerlilik Tarihi', _labelRX, mm(59.58)+6, {align: 'right'});
  doc.text(':', _colonX, mm(59.58)+6);
  doc.setFont('Arial', 'normal');
  doc.text(fmtDate(t.gecerlilikTarihi)||'-', _rEdge, mm(59.607)+6, {align: 'right'});

  // ── BILL TO SECTION ──
  doc.setFontSize(8);
  doc.setTextColor(...C.textMid);
  const _lx1=mm(15.446),_lx2=mm(41.228),_lx3=mm(44.126);
  const _lMaxW=mm(72); // right column starts at mm(137), leave adequate buffer
  const _rGap=mm(4.291);  // baseline-to-baseline normal row gap
  const _lh8=8*1.15;      // 8pt line height in pt (unit='pt' doc)
  let _curY=mm(42.774)+6;

  // Kurum Adı — wrap long names
  doc.setFont('Arial','bold');
  doc.text('Kurum Adı',_lx1,_curY); doc.text(':',_lx2,_curY);
  doc.setFont('Arial','normal');
  const _kurumLines=doc.splitTextToSize(titleCase(t.kurum||''),_lMaxW);
  doc.text(_kurumLines,_lx3,_curY);
  _curY+=(_kurumLines.length-1)*_lh8+_rGap;

  // Adres + Şehir — look up from musteriler, wrap
  const _mRec=(state.musteriler||[]).find(function(m){return m.kurum===t.kurum;});
  const _adresParts=[(_mRec&&_mRec.adres)||'',(_mRec&&_mRec.sehir)||''].filter(Boolean);
  const _adresVal=_adresParts.join(', ');
  doc.setFont('Arial','bold');
  doc.text('Adres',_lx1,_curY); doc.text(':',_lx2,_curY);
  doc.setFont('Arial','normal');
  if(_adresVal){
    const _adresLines=doc.splitTextToSize(titleCase(_adresVal),_lMaxW);
    doc.text(_adresLines,_lx3,_curY);
    _curY+=(_adresLines.length-1)*_lh8+_rGap;
  } else {
    _curY+=_rGap;
  }

  // İlgili Kişi
  doc.setFont('Arial','bold');
  doc.text('İlgili Kişi',_lx1,_curY); doc.text(':',_lx2,_curY);
  doc.setFont('Arial','normal');
  doc.text(titleCase(t.ilgiliKisi||''),_lx3,_curY);
  _curY+=_rGap;

  // e-posta
  doc.setFont('Arial','bold');
  doc.text('e-posta',_lx1,_curY); doc.text(':',_lx2,_curY);
  doc.setFont('Arial','normal');
  doc.text(t.email||'',_lx3,_curY);
  _curY+=_rGap;

  // Tel
  doc.setFont('Arial','bold');
  doc.text('Tel',_lx1,_curY); doc.text(':',_lx2,_curY);
  doc.setFont('Arial','normal');
  doc.text(t.telefon||'',_lx3,_curY);
  _curY+=_rGap;

  doc.setDrawColor(...C.tableBg);
  doc.setLineWidth(0.75);
  const _divY=Math.max(mm(67.900),_curY+mm(3));
  doc.line(mm(15.446),_divY,mm(194.63),_divY);

  // ── TABLE ──
  const tableY=_divY+mm(2.517);
  // Pre-split params with 7pt font BEFORE autoTable (avoids state interference)
  const _col1Inner = mm(90.652) - 4; // cell width minus l+r padding (2+2)
  const _p7lh = 7 * 1.15 * 0.3528;  // 7pt line height in mm
  const _pGap = 6;                   // mm gap between product name and params
  doc.setFontSize(7); doc.setFont('Arial', 'normal');
  const _bodyRows = satirlar.map(s => {
    const params = s.seciliParametreler || [];
    const paramsStr = params.length ? '(' + params.map(p=>typeof p==='string'?p:(p.deger?p.ad+': '+p.deger:p.ad)).join(', ') + ')' : '';
    const row = [s.no, s.aciklama, s.miktar, s.birim, fmtN(s.birimFiyat), fmtN(s.tutar)];
    if (paramsStr) {
      const pls = doc.splitTextToSize(paramsStr, _col1Inner);
      row._pls = pls;
      row._extraPad = pls.length * _p7lh + _pGap + 0.5;
    }
    return row;
  });
  doc.setFontSize(8); doc.setFont('Arial', 'normal');
  doc.autoTable({
    startY: tableY,
    head: [[' #', 'ÜRÜN ADI VE AÇIKLAMASI', 'MİKTAR', 'BİRİM', 'BİRİM FİYATI', 'TUTAR']],
    body: _bodyRows,
    theme: 'plain',
    styles: {
      font: 'Arial',
      fontSize: 8,
      cellPadding: {top: 4, right: 2, bottom: 4, left: 2},
      textColor: C.textDark,
      lineColor: C.tableBg,
      lineWidth: 0.5
    },
    headStyles: {
      fillColor: C.tableBg,
      textColor: C.primary,
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center',
      cellPadding: {top: 4, right: 2, bottom: 4, left: 2}
    },
    columnStyles: {
      0: {halign: 'center', valign: 'middle', cellWidth: mm(9.525)},
      1: {halign: 'left', valign: 'top', cellWidth: mm(90.652)},
      2: {halign: 'center', valign: 'middle', cellWidth: mm(16.669)},
      3: {halign: 'center', valign: 'middle', cellWidth: mm(16.404)},
      4: {halign: 'right', valign: 'middle', cellWidth: mm(21.111)},
      5: {halign: 'right', valign: 'middle', cellWidth: mm(24.823)}
    },
    margin: {left: mm(15.446), right: mm(210 - 179.184 - 15.446)},
    didParseCell: (data) => {
      if (data.section === 'head') {
        if (data.column.index === 1) data.cell.styles.halign = 'left';
        if (data.column.index === 4) data.cell.styles.halign = 'right';
        if (data.column.index === 5) data.cell.styles.halign = 'right';
      }
      if (data.section === 'body' && data.column.index === 1) {
        const extra = data.row.raw._extraPad || 0;
        if (extra > 0) {
          const p = data.cell.styles.cellPadding;
          data.cell.styles.cellPadding = typeof p === 'object'
            ? Object.assign({}, p, {bottom: (p.bottom || 1.5) + extra})
            : {top: 1.5, right: 2, bottom: 1.5 + extra, left: 2};
        }
      }
    },
    didDrawCell: (data) => {
      if (data.section !== 'body' || data.column.index !== 1) return;
      const pls = data.row.raw._pls;
      if (!pls || !pls.length) return;
      const extra = data.row.raw._extraPad || 0;
      const pad = data.cell.styles.cellPadding;
      const lpad = typeof pad === 'object' ? (pad.left || 2) : 2;
      // Params area starts after product name text + gap
      const paramsAreaTop = data.cell.y + data.cell.height - 1.5 - extra + _pGap;
      const pt7asc = 7 * 0.3528 * 0.82; // baseline offset for 7pt text
      doc.setFontSize(7);
      doc.setFont('Arial', 'normal');
      doc.setTextColor(...C.textLight);
      pls.forEach((line, i) => {
        doc.text(line, data.cell.x + lpad, paramsAreaTop + pt7asc + i * _p7lh);
      });
      doc.setFontSize(8);
      doc.setTextColor(...C.textDark);
    },
    didDrawPage: (data) => {
      tableEndY = data.cursor.y;
    }
  });
  doc.setCharSpace(0);
  doc.setFont('Arial','normal');

  const sectionY  = tableEndY + mm(5);
  const leftX     = mm(15.446);
  const leftAreaW = mm(115);
  const isSatisPDF = currentPortal === 'satis';
  const hasKdvRows = isSatisPDF && kdvOranPDF > 0;

  // ── TİCARİ KOŞULLAR (sağdaki Ara Toplam / KDV satırlarıyla aynı hizada) ──
  // Satış: Ödeme Şekli + KDV notu (+ Seri No) · Servis: Seri No + KDV notu (ödeme şekli yok)
  const vadeGun = t.odemeKosulu === 'Peşin' ? '' : String(t.vade || '').replace(/\s*Gün$/i, '').trim();
  let odemeText = '';
  if (t.odemeKosulu && vadeGun) odemeText = `${t.odemeKosulu} (${vadeGun} Gün)`;
  else if (t.odemeKosulu)       odemeText = t.odemeKosulu;
  else if (vadeGun)             odemeText = `Vade: ${vadeGun} Gün`;
  const pbLabel = {TRY:'TL',USD:'USD',EUR:'EUR',GBP:'GBP'}[pb] || 'TL';
  const kdvNote = isSatisPDF
    ? (kdvOranPDF > 0
        ? `Fiyatlarımız ${pbLabel} cinsinden verilmiş olup KDV (%${kdvOranPDF}) dahildir.`
        : `Fiyatlarımız ${pbLabel} cinsinden verilmiş olup KDV dahil değildir.`)
    : `Fiyatlarımız ${pbLabel} cinsinden verilmiş olup KDV (%20) dahil değildir.`;
  const seriRow = t.seriNo ? ['Cihaz Seri No:', t.seriNo] : null;
  // [etiket, değer] ya da [null, düz metin]
  const infoRows = (isSatisPDF
    ? [odemeText ? ['Ödeme Şekli:', odemeText] : null, [null, kdvNote], seriRow]
    : [seriRow, [null, kdvNote]]
  ).filter(Boolean);

  const rowPitch = hasKdvRows ? mm(6) : mm(5);
  const rowBase0 = sectionY + (hasKdvRows ? mm(5) : mm(4));
  let notesFirstBaseline = rowBase0;

  if (infoRows.length > 0) {
    doc.setFontSize(8);
    infoRows.forEach(([label, val], i) => {
      const y = rowBase0 + i * rowPitch;
      let labelW = 0;
      if (label) {
        doc.setFont('Arial', 'bold');
        doc.setTextColor(...C.textLabel);
        doc.text(label, leftX, y);
        labelW = doc.getTextWidth(label + ' ');
      }
      doc.setFont('Arial', 'normal');
      doc.setTextColor(...C.textMid);
      doc.text(String(val), leftX + labelW, y);
    });
    const lastBase = rowBase0 + (infoRows.length - 1) * rowPitch;
    // KDV satırları varsa ayırıcı, sağdaki Ara Toplam/KDV çizgisiyle aynı yükseklikte
    const divY = hasKdvRows ? Math.max(sectionY + mm(14), lastBase + mm(3)) : lastBase + mm(3);
    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.3);
    doc.line(leftX, divY, leftX + leftAreaW, divY);
    // İlk not satırı "TEKLİF TOPLAMI" etiketiyle aynı hizada
    notesFirstBaseline = divY + mm(6);
  }

  // ── NOTES ──
  const notTextW = leftAreaW;
  const pt8lh    = mm(4.5);

  doc.setFontSize(8);
  doc.setFont('Arial', 'normal');

  // KDV notu yukarıdaki ticari koşullarda; burada yalnızca kullanıcı notu
  let allNotLines = [];
  const notText  = t.notlar || 'Teklifimiz, yukarıda belirtilen tarihe kadar geçerlidir.';
  const rawLines = notText.split('\n');
  rawLines.forEach(line => {
    if(line.trim() === ''){
      allNotLines.push('');
    } else {
      allNotLines = allNotLines.concat(doc.splitTextToSize(line, notTextW));
    }
  });

  doc.setFont('Arial', 'normal');
  doc.setTextColor(...C.textMid);
  allNotLines.forEach((line, i) => {
    doc.text(line, leftX, notesFirstBaseline + i * pt8lh);
  });

  const leftEndY   = notesFirstBaseline + Math.max(0, allNotLines.length - 1) * pt8lh + mm(1.5);
  const totalsEndY = hasKdvRows ? sectionY + mm(16) + mm(12.40) : sectionY + mm(12.40);

  // ── TOTALS SECTION (Right side) ──
  const totalsY = sectionY;
  const totalBoxX = mm(141.901);
  const totalBoxRightEdge = mm(194.63);
  const totalBoxW = totalBoxRightEdge - totalBoxX;

  if(currentPortal === 'satis' && kdvOranPDF > 0){
    // Ara Toplam row
    doc.setFontSize(8);
    doc.setFont('Arial','bold');
    doc.setTextColor(...C.textLabel);
    doc.text('Ara Toplam', mm(143), totalsY + mm(5));
    doc.setFont('Arial','normal');
    doc.setTextColor(...C.textMid);
    doc.text(`${fmtN(araToplam)} ${pbSymbol}`, totalBoxRightEdge - mm(2.5), totalsY + mm(5), {align:'right'});

    // KDV row
    doc.setFont('Arial','bold');
    doc.setTextColor(...C.textLabel);
    doc.text(`KDV (%${kdvOranPDF})`, mm(143), totalsY + mm(11));
    doc.setFont('Arial','normal');
    doc.setTextColor(...C.textMid);
    doc.text(`${fmtN(kdvTutar)} ${pbSymbol}`, totalBoxRightEdge - mm(2.5), totalsY + mm(11), {align:'right'});

    // Divider
    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.3);
    doc.line(mm(143), totalsY + mm(14), totalBoxRightEdge, totalsY + mm(14));

    // TEKLİF TOPLAMI box (shifted down)
    const totalBoxY = totalsY + mm(16);
    doc.setDrawColor(...C.primary);
    doc.setLineWidth(1.5);
    doc.setFillColor(...C.white);
    doc.roundedRect(totalBoxX, totalBoxY, totalBoxW, mm(12.40), 2, 2, 'FD');
    doc.setFontSize(8);
    doc.setFont('Arial','bold');
    doc.setTextColor(...C.primary);
    doc.text('TEKLİF TOPLAMI', totalBoxRightEdge - mm(2.5), totalBoxY + mm(4.0), {align:'right'});
    doc.setFontSize(11);
    doc.setFont('Arial','bold');
    doc.setTextColor(...C.textMid);
    doc.text(`${fmtN(genelToplam)} ${pbSymbol}`, totalBoxRightEdge - mm(2.5), totalBoxY + mm(9.2), {align:'right'});
  } else {
    // No KDV: single box (mevcut görünüm)
    const totalBoxY = totalsY;
    doc.setDrawColor(...C.primary);
    doc.setLineWidth(1.5);
    doc.setFillColor(...C.white);
    doc.roundedRect(totalBoxX, totalBoxY, totalBoxW, mm(12.40), 2, 2, 'FD');
    doc.setFontSize(8);
    doc.setFont('Arial','bold');
    doc.setTextColor(...C.primary);
    doc.text('TEKLİF TOPLAMI', totalBoxRightEdge - mm(2.5), totalBoxY + mm(4.0), {align:'right'});
    doc.setFontSize(11);
    doc.setFont('Arial','bold');
    doc.setTextColor(...C.textMid);
    doc.text(`${fmtN(genelToplam)} ${pbSymbol}`, totalBoxRightEdge - mm(2.5), totalBoxY + mm(9.2), {align:'right'});
  }

  // ── İMZA TABLOSU: Teklifi Hazırlayan | Müşteri Onayı (imza gizlenmemişse) ──
  if(!imzaGizle){
    // Marka logosu yalnızca Satış Pazarlama Portalında
    const sigLogo = isSatisPDF ? brandLogoPngDataUrl : null;
    const sigX   = leftX;
    const sigW   = totalBoxRightEdge - leftX;
    const colW   = sigW / 2;
    const sigH   = mm(27);
    const sigPad = mm(3.5);
    const sigGap = mm(6);   // yazı ile logo arasındaki sabit boşluk
    const bLogoW = sigLogo ? mm(26) : 0;
    let sigY = Math.max(leftEndY, totalsEndY) + mm(6);
    // Alt bilgiye taşacaksa tablo bütün olarak yeni sayfaya geçer
    if(sigY + sigH > mm(274)){
      doc.addPage();
      sigY = mm(20);
    }

    // Çerçeve + orta bölme çizgisi
    doc.setDrawColor(...C.border);
    doc.setLineWidth(0.4);
    doc.roundedRect(sigX, sigY, sigW, sigH, 2, 2, 'S');
    doc.line(sigX + colW, sigY, sigX + colW, sigY + sigH);

    // Sütun başlıkları
    doc.setFontSize(7);
    doc.setFont('Arial','bold');
    doc.setTextColor(...C.primary);
    doc.text('TEKLİFİ HAZIRLAYAN', sigX + colW / 2,     sigY + mm(5), {align:'center'});
    doc.text('MÜŞTERİ ONAYI',      sigX + colW * 1.5,   sigY + mm(5), {align:'center'});

    // Sol sütun: hazırlayan bilgisi + marka logosu
    const u = teklifImzaKisi(t);
    // Teknik Servis: iletişim bilgisi portal ayarlarından (servis e-postası/telefonu); boşsa kişisel bilgi
    if(!isSatisPDF){
      if(st.email) u.email   = st.email;
      if(st.tel)   u.telefon = fmtPhone(st.tel);
    }

    // En uzun satırı ölç; sütuna sığmazsa font küçültülür
    const measureSig = fs => {
      doc.setFontSize(fs);
      doc.setFont('Arial','bold');
      let w = u.ad ? doc.getTextWidth(u.ad) : 0;
      doc.setFont('Arial','normal');
      if(u.email)   w = Math.max(w, doc.getTextWidth(u.email));
      if(u.telefon) w = Math.max(w, doc.getTextWidth(u.telefon));
      return w;
    };
    const textMaxW = colW - sigPad * 2 - (bLogoW ? sigGap + bLogoW : 0);
    let sigFs = 8;
    let maxTextW = u.ad ? measureSig(sigFs) : 0;
    if(maxTextW > textMaxW){
      sigFs = Math.max(5.5, sigFs * textMaxW / maxTextW);
      maxTextW = measureSig(sigFs);
    }
    // Logo varsa yazı + boşluk + logo tek grup olarak sütunda ortalanır; logo yoksa yazı sola yaslı
    const groupW = maxTextW + (bLogoW ? (maxTextW > 0 ? sigGap : 0) + bLogoW : 0);
    const groupX = sigLogo ? sigX + (colW - groupW) / 2 : sigX + sigPad;

    if(u.ad){
      doc.setFontSize(sigFs);
      doc.setFont('Arial','bold');
      doc.setTextColor(...C.textMid);
      doc.text(u.ad, groupX, sigY + mm(11));
      doc.setFont('Arial','normal');
      doc.setTextColor(...C.textLight);
      if(u.email)   doc.text(u.email,   groupX, sigY + mm(16));
      if(u.telefon) doc.text(u.telefon, groupX, sigY + mm(21));
    }

    if(sigLogo){
      const bLogoH = mm(26 * (212/674));
      const bLogoX = groupX + groupW - bLogoW;
      const bLogoY = sigY + mm(15) - bLogoH / 2;
      try{ doc.addImage(sigLogo,'PNG', bLogoX, bLogoY, bLogoW, bLogoH,'','FAST'); }catch(e){}
    }

    // Sağ sütun: kaşe / imza alanı
    doc.setFontSize(7);
    doc.setFont('Arial','normal');
    doc.setTextColor(...C.textLight);
    doc.text('Kaşe / İmza', sigX + colW * 1.5, sigY + mm(10), {align:'center'});
  }

  // ── FOOTER ──
  doc.setDrawColor(...C.primary);
  doc.setLineWidth(2);
  doc.line(mm(15.446), mm(279.929), mm(194.556), mm(279.929));

  doc.setFontSize(7);
  doc.setFont('Arial', 'normal');
  doc.setTextColor(...C.textLight);

  const emailText = st.email || 'info@ege-fe.com';
  const telText = fmtPhone(st.tel || '0 (312) 482 5451');
  const faxText = fmtPhone(st.faks || st.fax || '0 (312) 480 5453');

  const footerParts = ['e-posta: ' + emailText];
  if (telText) footerParts.push('Tel: ' + telText);
  if (faxText) footerParts.push('Fax: ' + faxText);
  // ── TRADEMARK FOOTNOTE (sadece Satış Pazarlama Portalı) ──
  if(currentPortal === 'satis' && !imzaGizle){
    doc.setFont('Arial','normal');
    doc.setTextColor(...C.textLight);
    const tmSeg1 = 'CROMTEST';
    const tmSeg2 = ' markası, Egefe Bilişim Sağlık Sanayi ve Ticaret A.Ş.\'nin tescilli markasıdır.';
    doc.setFontSize(5.5);
    const s1W  = doc.getTextWidth(tmSeg1);
    const regW = doc.getTextWidth('®');
    const s2W  = doc.getTextWidth(tmSeg2);
    const totalW = s1W + regW + s2W;
    const fnStartX = mm(105) - totalW / 2;
    const fnY = mm(284.604) + 5;
    doc.text(tmSeg1, fnStartX, fnY);
    doc.setFontSize(3.5);
    const regSmW = doc.getTextWidth('®');
    doc.text('®', fnStartX + s1W + (regW - regSmW) / 2, fnY - mm(0.8));
    doc.setFontSize(5.5);
    doc.text(tmSeg2, fnStartX + s1W + regW, fnY);
  }

  doc.setFontSize(7);
  doc.setFont('Arial', 'normal');
  doc.setTextColor(...C.textLight);
  doc.text(footerParts.join('   |   '), mm(105), mm(284.604)+5+mm(4.5), {align: 'center'});

  doc.save(`Teklif_${t.teklifNo || 'X'}.pdf`);
}

