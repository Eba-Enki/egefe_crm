var musterilerPage=1;var _musteriFilterHash='';
var _musteriSortCol='kurum';var _musteriSortDir='asc';
function setMusterilerPage(n){musterilerPage=n;renderMusteriler();}
function sortMusteri(col){
  if(_musteriSortCol===col)_musteriSortDir=_musteriSortDir==='asc'?'desc':'asc';
  else{_musteriSortCol=col;_musteriSortDir='asc';}
  document.querySelectorAll('[id^=msort-]').forEach(function(el){el.innerHTML='';});
  var el=document.getElementById('msort-'+col);
  if(el)el.innerHTML=_musteriSortDir==='asc'?'<i class="ti ti-arrow-narrow-up"></i>':'<i class="ti ti-arrow-narrow-down"></i>';
  renderMusteriler();
}
var urunlerPage=1;var _urunFilterHash='';
function setUrunlerPage(n){urunlerPage=n;renderUrunler();}
function formatTel(raw){var d=(raw||'').replace(/\D/g,'');if(d.length===12&&d.startsWith('90'))d=d.slice(2);if(d.length===11&&d.startsWith('0'))d=d.slice(1);if(d.length!==10)return(raw||'').trim();return'0 ('+d.slice(0,3)+') '+d.slice(3,6)+' '+d.slice(6,8)+' '+d.slice(8,10);}

async function loadMusteriler(){
  try{
    var res=await apiGet('musteriler?portal='+currentPortal);
    state.musteriler=res.musteriler||[];
  }catch(e){
    toast(e.message||'Müşteriler yüklenemedi.','error');
    state.musteriler=state.musteriler||[];
  }
  renderMusteriler();
}
function renderMusteriler(){
  let data=[...state.musteriler];
  const q=(document.getElementById('fm-ara').value||'').toLowerCase();
  if(q)data=data.filter(m=>(m.kurum+m.kisi+m.tel).toLowerCase().includes(q));
  document.getElementById('musteri-count').textContent=data.length+' müşteri';
  var newMH=JSON.stringify([q,_musteriSortCol,_musteriSortDir]);if(newMH!==_musteriFilterHash){musterilerPage=1;_musteriFilterHash=newMH;}
  // Yurtdışı Satış Portalı'nda Şehir sütunu yerine Ülke gösterilir
  var isIhracat=currentPortal==='ihracat';
  var _sortKey=(isIhracat&&_musteriSortCol==='sehir')?'ulke':_musteriSortCol;
  var thSehir=document.getElementById('th-musteri-sehir');if(thSehir)thSehir.textContent=isIhracat?'Ülke':'Şehir';
  data.sort(function(a,b){var va=(a[_sortKey]||'').toString().toLowerCase(),vb=(b[_sortKey]||'').toString().toLowerCase(),dir=_musteriSortDir==='asc'?1:-1;return va<vb?-dir:va>vb?dir:0;});
  var canEdit=state.currentUser&&state.currentUser.rol!=='izleyici';
  bulkSetVisible('musteriList',data.map(function(m){return m.id;}));
  var thCheck=document.getElementById('th-musteri-check');
  if(thCheck){thCheck.style.display=canEdit?'':'none';var thCb=thCheck.querySelector('input');if(thCb)thCb.checked=canEdit&&bulkAllChecked('musteriList');}
  var bulkBarEl=document.getElementById('musteri-bulk-bar');
  var bulkCountEl=document.getElementById('musteri-bulk-count');
  var selCount=canEdit?bulkCount('musteriList'):0;
  if(bulkCountEl)bulkCountEl.textContent=selCount>0?selCount+' öğe seçildi':'';
  if(bulkBarEl)bulkBarEl.innerHTML=selCount>0?'<button class="btn btn-danger btn-sm" onclick="confirmDeleteBulk(\'musteri\',bulkSelectedIds(\'musteriList\'))"><i class="ti ti-trash"></i> Seçilenleri Sil</button>':'';
  const tbody=document.getElementById('musteri-table-body');
  if(!data.length){tbody.innerHTML='';document.getElementById('musteri-empty').style.display='';renderPagination('musteri-pagination',1,0,'setMusterilerPage');return}
  document.getElementById('musteri-empty').style.display='none';
  var pagedM=data.slice((musterilerPage-1)*PAGE_SIZE,musterilerPage*PAGE_SIZE);
  renderPagination('musteri-pagination',musterilerPage,data.length,'setMusterilerPage');
  tbody.innerHTML=pagedM.map(m=>{return`<tr>${canEdit?`<td onclick="event.stopPropagation()"><input type="checkbox" ${bulkIsChecked('musteriList',m.id)?'checked':''} onchange="bulkToggleRow('musteriList','${esc(m.id)}','renderMusteriler')"></td>`:''}<td style="text-align:center"><span class="kn-badge" style="color:var(--accent);font-size:10px">${esc(m.kayitNo||'—')}</span></td><td style="font-weight:500;max-width:220px;white-space:normal;word-break:break-word">${esc(m.kurum)}</td><td style="color:var(--text2);text-align:center">${esc(m.kisi||'—')}</td><td class="td-mono" style="text-align:center">${esc(m.tel||'—')}</td><td style="color:var(--text2);text-align:center">${esc(m.email||'—')}</td><td style="text-align:center">${esc((isIhracat?m.ulke:m.sehir)||'—')}</td><td><div class="action-row" style="justify-content:flex-end"><button class="btn-icon" onclick="goMusteriForm('${esc(m.id)}')"><i class="ti ti-edit" style="color:var(--accent)"></i></button><button class="btn-icon" style="color:var(--red)" onclick="confirmDelete('musteri','${esc(m.id)}')"><i class="ti ti-trash"></i></button></div></td></tr>`;}).join('');
}
// ════ MÜŞTERİ İLGİLİ KİŞİLERİ (yalnızca Satış Pazarlama Portalı) ════
var musteriKisiler=[];
function addMusteriKisi(){musteriKisiler.push({ad:'',departman:'',tel:'',email:''});renderMusteriKisiler();}
function removeMusteriKisi(i){if(musteriKisiler.length>1)musteriKisiler.splice(i,1);else musteriKisiler=[{ad:'',departman:'',tel:'',email:''}];renderMusteriKisiler();}
function renderMusteriKisiler(){
  var body=document.getElementById('mk-body');if(!body)return;
  body.innerHTML=musteriKisiler.map(function(k,i){
    return `<tr>
      <td class="mk-ad"><input type="text" value="${esc(k.ad||'')}" placeholder="Ad Soyad" oninput="musteriKisiler[${i}].ad=this.value"></td>
      <td class="mk-departman"><input type="text" value="${esc(k.departman||'')}" placeholder="Satın Alma, Teknik..." oninput="musteriKisiler[${i}].departman=this.value"></td>
      <td class="mk-tel"><input type="tel" value="${esc(k.tel||'')}" oninput="musteriKisiler[${i}].tel=this.value"></td>
      <td class="mk-email"><input type="email" value="${esc(k.email||'')}" oninput="musteriKisiler[${i}].email=this.value"></td>
      <td class="mk-del"><button class="btn-icon" style="color:var(--red)" onclick="removeMusteriKisi(${i})"><i class="ti ti-trash"></i></button></td>
    </tr>`;
  }).join('');
}
async function saveMusteri(){
  // Yurtdışı müşterilerde Türkçe büyük/küçük harf ve TR telefon biçimlendirmesi uygulanmaz (GmbH, LLC, +49...)
  const isIhracat=currentPortal==='ihracat';
  const _case=isIhracat?function(v){return v;}:toTitleCase;
  const _tel=isIhracat?function(v){return(v||'').trim();}:formatTel;
  const kurum=_case(document.getElementById('mf-kurum').value.trim());if(!kurum)return toast('Kurum adı zorunlu.','error');
  const editId=document.getElementById('mf-edit-id').value;
  const isSatisPortal=currentPortal==='satis'||isIhracat;
  var kisiListesi=[];
  var birincil={kisi:'',tel:'',email:''};
  if(isSatisPortal){
    kisiListesi=musteriKisiler.map(function(k){return{ad:_case((k.ad||'').trim()),departman:_case((k.departman||'').trim()),tel:_tel(k.tel||''),email:(k.email||'').trim()};}).filter(function(k){return k.ad;});
    if(kisiListesi.length)birincil={kisi:kisiListesi[0].ad,tel:kisiListesi[0].tel,email:kisiListesi[0].email};
  } else {
    birincil={kisi:toTitleCase(document.getElementById('mf-kisi').value.trim()),tel:formatTel(document.getElementById('mf-tel').value),email:document.getElementById('mf-email').value.trim()};
  }
  const payload={kurum,kisi:birincil.kisi,tel:birincil.tel,email:birincil.email,iletisimKisileri:kisiListesi,sehir:_case(document.getElementById('mf-sehir').value.trim()),ulke:isIhracat?document.getElementById('mf-ulke').value.trim():'',adres:_case(document.getElementById('mf-adres').value.trim()),not:document.getElementById('mf-not').value.trim()};
  var savedMId;
  try{
    if(editId){
      const res=await apiPut('musteriler',{...payload,id:editId});
      const idx=state.musteriler.findIndex(x=>x.id===editId);
      if(idx>=0)state.musteriler[idx]=res.musteri;
      savedMId=editId;
      toast('Güncellendi.','success');
    } else {
      const res=await apiPost('musteriler',{...payload,portal:currentPortal});
      state.musteriler.push(res.musteri);
      savedMId=res.musteri.id;
      toast('Müşteri eklendi.','success');
    }
  }catch(e){
    return toast(e.message||'Müşteri kaydedilemedi.','error');
  }
  var ret=state._musterAddReturn;
  if(ret){
    state._musterAddReturn=null;
    _formDirty=false;showPage(ret.returnPage,true);
    var inp=document.getElementById(ret.inputId);if(inp)inp.value=payload.kurum;
    lockMusteriField(ret.inputId,savedMId);
    if(ret.inputId==='itf-kurum'){
      ihrMusteriSecildi(state.musteriler.find(function(x){return x.id===savedMId;}));
    } else if(ret.inputId==='tf-kurum'){
      var ki=document.getElementById('tf-ilgiliKisi');if(ki)ki.value=payload.kisi||'';
      var tel=document.getElementById('tf-telefon');if(tel)tel.value=payload.tel||'';
      var eml=document.getElementById('tf-email');if(eml)eml.value=payload.email||'';
      if(typeof refreshTfIlgiliKisiPicker==='function')refreshTfIlgiliKisiPicker(state.musteriler.find(function(x){return x.id===savedMId;}));
    } else if(ret.inputId==='sf-kurumAdi'){
      var ki2=document.getElementById('sf-ilgiliKisi');if(ki2)ki2.value=payload.kisi||'';
      var tel2=document.getElementById('sf-telefon');if(tel2)tel2.value=payload.tel||'';
      var eml2=document.getElementById('sf-email');if(eml2)eml2.value=payload.email||'';
    }
  } else {_formDirty=false;showPage('musteriler');}
}

// ════ ÜRÜNLER ════
async function loadUrunler(){
  try{
    var res=await apiGet('urunler?portal='+encodeURIComponent(currentPortal));
    state.urunler=res.urunler||[];
  }catch(e){
    toast(e.message||'Ürünler yüklenemedi.','error');
    state.urunler=state.urunler||[];
  }
  renderUrunler();
}
function renderUrunler(){
  let data=[...state.urunler];
  const q=(document.getElementById('fu-ara').value||'').toLowerCase();
  if(q)data=data.filter(u=>(u.urunAdi+u.marka+u.model+u.kategori).toLowerCase().includes(q));
  document.getElementById('urun-count').textContent=`${data.length} ürün`;
  var newUH=JSON.stringify([q]);if(newUH!==_urunFilterHash){urunlerPage=1;_urunFilterHash=newUH;}
  const tbody=document.getElementById('urun-table-body');
  if(!data.length){tbody.innerHTML='';document.getElementById('urun-empty').style.display='';renderPagination('urun-pagination',1,0,'setUrunlerPage');return}
  document.getElementById('urun-empty').style.display='none';
  const isSatis=currentPortal==='satis';
  const isServis=currentPortal==='servis';
  const sorted=isServis
    ?[...data].sort((a,b)=>(a.model||'').localeCompare(b.model||'','tr')||(a.urunAdi||'').localeCompare(b.urunAdi||'','tr'))
    :[...data].sort((a,b)=>kategoriSiraIndex(a.kategori)-kategoriSiraIndex(b.kategori)||(a.urunKodu||'').localeCompare(b.urunKodu||'','tr',{numeric:true,sensitivity:'base'}));
  var pagedU=sorted.slice((urunlerPage-1)*PAGE_SIZE,urunlerPage*PAGE_SIZE);
  renderPagination('urun-pagination',urunlerPage,sorted.length,'setUrunlerPage');
  const _fmtFiyat=(v,pb)=>{if(!v)return'—';const sym={'TRY':'₺','USD':'$','EUR':'€','GBP':'£'};return(sym[pb||'TRY']||'₺')+' '+new Intl.NumberFormat('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);};
  const colCount=isSatis?7:6;
  let lastGrp=undefined;let rows='';
  pagedU.forEach(u=>{
    if(isSatis){
      const kat=u.kategori||'';
      if(kat!==lastGrp){
        if(kat)rows+=`<tr><td colspan="${colCount}" style="padding:6px 12px 4px;font-size:10px;font-weight:700;color:var(--accent);letter-spacing:.08em;text-transform:uppercase;background:var(--accent-soft);border-top:1px solid var(--accent-glow);border-bottom:1px solid var(--accent-glow);user-select:none">${esc(kat)}</td></tr>`;
        lastGrp=kat;
      }
    } else if(isServis){
      const mod=u.model||'';
      if(mod!==lastGrp){
        if(mod)rows+=`<tr><td colspan="${colCount}" style="padding:6px 12px 4px;font-size:10px;font-weight:700;color:var(--accent);letter-spacing:.08em;text-transform:uppercase;background:var(--accent-soft);border-top:1px solid var(--accent-glow);border-bottom:1px solid var(--accent-glow);user-select:none">${esc(mod)}</td></tr>`;
        lastGrp=mod;
      }
    }
    rows+=`<tr><td class="td-mono" style="color:var(--accent);font-size:11px;text-align:center">${esc(u.urunKodu||'—')}</td><td style="font-weight:500">${esc(u.urunAdi)}</td><td style="color:var(--text2);text-align:center">${esc(u.marka||'—')}</td>${isSatis?`<td style="color:var(--text2);font-size:12px;text-align:center">${esc(u.kategori||'—')}</td>`:''}<td class="td-mono" style="color:var(--text2);text-align:center">${esc(u.model||'—')}</td><td class="td-mono" style="color:var(--amber);text-align:right">${_fmtFiyat(u.fiyat,u.paraBirimi)}</td><td><div class="action-row" style="justify-content:flex-end"><button class="btn-icon" onclick="goUrunForm('${esc(u.id)}')"><i class="ti ti-edit" style="color:var(--accent)"></i></button><button class="btn-icon" style="color:var(--red)" onclick="confirmDelete('urun','${esc(u.id)}')"><i class="ti ti-trash"></i></button></div></td></tr>`;
  });
  tbody.innerHTML=rows;
}
async function saveUrun(){
  const urunAdi=document.getElementById('uf-urunAdi').value.trim();if(!urunAdi)return toast('Ürün adı zorunlu.','error');
  const editId=document.getElementById('uf-edit-id').value;
  const fiyatEl=document.getElementById('uf-fiyat');const fiyat=fiyatEl?parseFloat(fiyatEl.value)||0:0;
  var urunKoduEl=document.getElementById('uf-urunKodu');var urunKodu=urunKoduEl?urunKoduEl.value.trim():'';
  const pbEl2=document.getElementById('uf-paraBirimi');const paraBirimi=pbEl2?pbEl2.value:'TRY';
  const katEl=document.getElementById('uf-kategori');
  var markaVal,modelVal;
  if(currentPortal==='servis'){
    var markaSelEl=document.getElementById('uf-marka-sel');markaVal=markaSelEl?markaSelEl.value:'';
    var modelSelEl=document.getElementById('uf-model-sel');modelVal=modelSelEl?modelSelEl.value:'';
  }else{
    markaVal=toTitleCase(document.getElementById('uf-marka').value.trim());
    modelVal=toTitleCase(document.getElementById('uf-model').value.trim());
  }
  const payload={portal:currentPortal,urunAdi:toTitleCase(urunAdi),urunKodu,marka:markaVal,model:modelVal,kategori:katEl?katEl.value:'',fiyat,paraBirimi,aciklama:document.getElementById('uf-aciklama').value.trim()};
  try{
    if(editId){
      const idx=state.urunler.findIndex(x=>x.id===editId);
      if(idx<0)return;
      const res=await apiPut('urunler',{...payload,id:editId});
      state.urunler[idx]=res.urun;
      toast('Güncellendi.','success');
    }else{
      const res=await apiPost('urunler',payload);
      state.urunler.push(res.urun);
      toast('Ürün eklendi.','success');
    }
  }catch(e){
    return toast(e.message||'Ürün kaydedilemedi.','error');
  }
  _formDirty=false;showPage('urunler');
}


// ════ TUTANAKLAR ════
function renderTutanaklar(){
  var tbody=document.getElementById('tutanak-table-body');
  var emptyEl=document.getElementById('tutanak-empty');
  if(!tbody)return;
  var canEdit=state.currentUser&&state.currentUser.rol!=='izleyici';
  bulkSetVisible('tutanakList',savedTutanaklar.map(function(t){return t.no;}));
  var thCheck=document.getElementById('th-tutanak-check');
  if(thCheck){thCheck.style.display=canEdit?'':'none';var thCb=thCheck.querySelector('input');if(thCb)thCb.checked=canEdit&&bulkAllChecked('tutanakList');}
  var bulkBarEl=document.getElementById('tutanak-bulk-bar');
  var bulkCountEl=document.getElementById('tutanak-bulk-count');
  var selCount=canEdit?bulkCount('tutanakList'):0;
  if(bulkCountEl)bulkCountEl.textContent=selCount>0?selCount+' öğe seçildi':'';
  if(bulkBarEl)bulkBarEl.innerHTML=selCount>0?'<button class="btn btn-danger btn-sm" onclick="confirmDeleteBulk(\'tutanak\',bulkSelectedIds(\'tutanakList\'))"><i class="ti ti-trash"></i> Seçilenleri Sil</button>':'';
  if(!savedTutanaklar.length){tbody.innerHTML='';if(emptyEl)emptyEl.style.display='';return;}
  if(emptyEl)emptyEl.style.display='none';
  tbody.innerHTML=savedTutanaklar.map(function(t){
    return '<tr style="cursor:pointer" onclick="previewTutanak(\''+t.no+'\')">'
      +(canEdit?'<td onclick="event.stopPropagation()"><input type="checkbox" '+(bulkIsChecked('tutanakList',t.no)?'checked':'')+' onchange="bulkToggleRow(\'tutanakList\',\''+t.no+'\',\'renderTutanaklar\')"></td>':'')
      +'<td><span class="kn-badge" style="border:none;background:transparent;padding:0">'+t.no+'</span></td>'
      +'<td class="td-mono">'+fmtDate(t.tarih)+'</td>'
      +'</tr>';
  }).join('');
}
// ════ ÜRÜN KATEGORİLERİ ════
function renderUrunKategorileri(){
  const el=document.getElementById('urun-kategori-list');if(!el)return;
  const cats=state.settings.urunKategoriler||[];
  if(!cats.length){el.innerHTML='<div style="font-size:12px;color:var(--text3)">Henüz kategori yok.</div>';return;}
  el.innerHTML=cats.map((k,i)=>`<div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;background:var(--bg3);border:1px solid var(--border);border-radius:6px;margin-bottom:6px">
    <span style="font-size:13px;color:var(--text)">${esc(k)}</span>
    <div style="display:flex;align-items:center;gap:2px;flex-shrink:0">
      <button class="btn-icon" title="Yukarı taşı" style="${i===0?'opacity:.3;pointer-events:none':''}" onclick="moveUrunKategori(${i},-1)"><i class="ti ti-arrow-narrow-up"></i></button>
      <button class="btn-icon" title="Aşağı taşı" style="${i===cats.length-1?'opacity:.3;pointer-events:none':''}" onclick="moveUrunKategori(${i},1)"><i class="ti ti-arrow-narrow-down"></i></button>
      <button class="btn-icon" style="color:var(--red)" title="Sil" onclick="deleteUrunKategori(${i})"><i class="ti ti-trash"></i></button>
    </div>
  </div>`).join('');
}
async function moveUrunKategori(i,dir){
  var list=state.settings.urunKategoriler||[];
  var j=i+dir;
  if(j<0||j>=list.length)return;
  var prev=list;
  var next=list.slice();
  var tmp=next[i];next[i]=next[j];next[j]=tmp;
  state.settings.urunKategoriler=next;
  try{
    await apiPut(currentPortal+'/ayarlar',state.settings);
  }catch(e){
    state.settings.urunKategoriler=prev;
    return toast(e.message||'Sıra güncellenemedi.','error');
  }
  renderUrunKategorileri();
}
async function addUrunKategori(){
  const inp=document.getElementById('yeni-kategori-input');if(!inp)return;
  const val=inp.value.trim();if(!val)return toast('Kategori adı girin.','error');
  if(!state.settings.urunKategoriler)state.settings.urunKategoriler=[];
  if(state.settings.urunKategoriler.includes(val))return toast('Bu kategori zaten mevcut.','error');
  var prev=state.settings.urunKategoriler;
  state.settings.urunKategoriler=prev.concat(val);
  try{
    await apiPut(currentPortal+'/ayarlar',state.settings);
  }catch(e){
    state.settings.urunKategoriler=prev;
    return toast(e.message||'Kategori eklenemedi.','error');
  }
  inp.value='';renderUrunKategorileri();toast('Kategori eklendi.','success');
}
async function deleteUrunKategori(i){
  if(!state.settings.urunKategoriler)return;
  var prev=state.settings.urunKategoriler;
  state.settings.urunKategoriler=prev.filter((_,idx)=>idx!==i);
  try{
    await apiPut(currentPortal+'/ayarlar',state.settings);
  }catch(e){
    state.settings.urunKategoriler=prev;
    return toast(e.message||'Kategori silinemedi.','error');
  }
  renderUrunKategorileri();toast('Kategori silindi.','info');
}

// ════ ÜRÜN MARKA & MODEL ════
function renderUrunMarkalari(){
  const el=document.getElementById('urun-marka-list');if(!el)return;
  const markalar=state.settings.urunMarkalar||[];
  if(!markalar.length){el.innerHTML='<div style="font-size:12px;color:var(--text3)">Henüz marka yok.</div>';return;}
  el.innerHTML=markalar.map((m,i)=>{
    const modeller=m.modeller||[];
    const modelChips=modeller.length?modeller.map((mod,j)=>`<span style="display:inline-flex;align-items:center;gap:4px;background:var(--bg4);border:1px solid var(--border2);border-radius:5px;padding:3px 4px 3px 9px;font-size:12px;color:var(--text2)">${esc(mod)}<button class="btn-icon" style="width:18px;height:18px;color:var(--red)" title="Modeli sil" onclick="deleteUrunModel(${i},${j})"><i class="ti ti-x" style="font-size:11px"></i></button></span>`).join(''):'<span style="font-size:11px;color:var(--text3)">Henüz model yok.</span>';
    return `<div style="background:var(--bg3);border:1px solid var(--border);border-radius:8px;margin-bottom:10px;padding:10px 12px">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <span style="font-size:13px;font-weight:600;color:var(--text)">${esc(m.ad)}</span>
        <div style="display:flex;align-items:center;gap:2px;flex-shrink:0">
          <button class="btn-icon" title="Yukarı taşı" style="${i===0?'opacity:.3;pointer-events:none':''}" onclick="moveUrunMarka(${i},-1)"><i class="ti ti-arrow-narrow-up"></i></button>
          <button class="btn-icon" title="Aşağı taşı" style="${i===markalar.length-1?'opacity:.3;pointer-events:none':''}" onclick="moveUrunMarka(${i},1)"><i class="ti ti-arrow-narrow-down"></i></button>
          <button class="btn-icon" style="color:var(--red)" title="Markayı sil" onclick="deleteUrunMarka(${i})"><i class="ti ti-trash"></i></button>
        </div>
      </div>
      <div style="margin:8px 0 6px;display:flex;flex-wrap:wrap;gap:6px">${modelChips}</div>
      <div style="display:flex;gap:6px">
        <input type="text" id="yeni-model-input-${i}" placeholder="Yeni model adı" style="flex:1;font-size:12px" onkeydown="if(event.key==='Enter'){event.preventDefault();addUrunModel(${i})}">
        <button class="btn btn-ghost btn-sm" onclick="addUrunModel(${i})">+ Model</button>
      </div>
    </div>`;
  }).join('');
}
async function moveUrunMarka(i,dir){
  var list=state.settings.urunMarkalar||[];
  var j=i+dir;if(j<0||j>=list.length)return;
  var prev=list;var next=list.slice();
  var tmp=next[i];next[i]=next[j];next[j]=tmp;
  state.settings.urunMarkalar=next;
  try{
    await apiPut('servis/ayarlar',state.settings);
  }catch(e){
    state.settings.urunMarkalar=prev;
    return toast(e.message||'Sıra güncellenemedi.','error');
  }
  renderUrunMarkalari();
}
async function addUrunMarka(){
  const inp=document.getElementById('yeni-marka-input');if(!inp)return;
  const val=toTitleCase(inp.value.trim());if(!val)return toast('Marka adı girin.','error');
  if(!state.settings.urunMarkalar)state.settings.urunMarkalar=[];
  if(state.settings.urunMarkalar.some(m=>m.ad===val))return toast('Bu marka zaten mevcut.','error');
  var prev=state.settings.urunMarkalar;
  state.settings.urunMarkalar=prev.concat([{ad:val,modeller:[]}]);
  try{
    await apiPut('servis/ayarlar',state.settings);
  }catch(e){
    state.settings.urunMarkalar=prev;
    return toast(e.message||'Marka eklenemedi.','error');
  }
  inp.value='';renderUrunMarkalari();toast('Marka eklendi.','success');
}
async function deleteUrunMarka(i){
  if(!state.settings.urunMarkalar)return;
  var prev=state.settings.urunMarkalar;
  state.settings.urunMarkalar=prev.filter((_,idx)=>idx!==i);
  try{
    await apiPut('servis/ayarlar',state.settings);
  }catch(e){
    state.settings.urunMarkalar=prev;
    return toast(e.message||'Marka silinemedi.','error');
  }
  renderUrunMarkalari();toast('Marka silindi.','info');
}
async function addUrunModel(markaIdx){
  var inp=document.getElementById('yeni-model-input-'+markaIdx);if(!inp)return;
  var val=toTitleCase(inp.value.trim());if(!val)return toast('Model adı girin.','error');
  var list=state.settings.urunMarkalar||[];
  var marka=list[markaIdx];if(!marka)return;
  if((marka.modeller||[]).includes(val))return toast('Bu model zaten mevcut.','error');
  var prev=state.settings.urunMarkalar;
  var next=prev.map((m,idx)=>idx===markaIdx?{...m,modeller:(m.modeller||[]).concat(val)}:m);
  state.settings.urunMarkalar=next;
  try{
    await apiPut('servis/ayarlar',state.settings);
  }catch(e){
    state.settings.urunMarkalar=prev;
    return toast(e.message||'Model eklenemedi.','error');
  }
  renderUrunMarkalari();toast('Model eklendi.','success');
}
async function deleteUrunModel(markaIdx,modelIdx){
  var prev=state.settings.urunMarkalar||[];
  var next=prev.map((m,idx)=>idx===markaIdx?{...m,modeller:(m.modeller||[]).filter((_,j)=>j!==modelIdx)}:m);
  state.settings.urunMarkalar=next;
  try{
    await apiPut('servis/ayarlar',state.settings);
  }catch(e){
    state.settings.urunMarkalar=prev;
    return toast(e.message||'Model silinemedi.','error');
  }
  renderUrunMarkalari();toast('Model silindi.','info');
}

// ════ AYARLAR ════
function switchSettingsPanel(name){
  document.querySelectorAll('.settings-nav-item').forEach(function(el){el.classList.toggle('active',el.dataset.panel===name);});
  document.querySelectorAll('.settings-panel').forEach(function(el){el.classList.toggle('active',el.id==='sp-'+name);});
}
function updateSettingsPreview(){
  var sp=document.getElementById('set-servis-prefix');var sd=document.getElementById('set-servis-digits');
  var tp=document.getElementById('set-teklif-prefix');var td=document.getElementById('set-teklif-digits');
  var ps=document.getElementById('preview-servis');var pt=document.getElementById('preview-teklif');
  var sipp=document.getElementById('set-siparis-prefix');var sipd=document.getElementById('set-siparis-digits');var prs=document.getElementById('preview-siparis');
  if(sp&&sd&&ps){var p=sp.value.trim().toUpperCase()||'KN';var d=Math.min(9,Math.max(3,parseInt(sd.value)||6));ps.textContent=p+String(1).padStart(d,'0');}
  if(tp&&td&&pt){var p2=tp.value.trim().toUpperCase()||'TKL';var d2=Math.min(9,Math.max(3,parseInt(td.value)||5));pt.textContent=p2+String(1).padStart(d2,'0');}
  if(sipp&&sipd&&prs){var p3=sipp.value.trim().toUpperCase()||'SIP';var d3=Math.min(9,Math.max(3,parseInt(sipd.value)||5));prs.textContent=p3+String(1).padStart(d3,'0');}
  var ymp=document.getElementById('set-ym-prefix');var ymb=document.getElementById('set-ym-baslangic');var prym=document.getElementById('preview-ym');
  if(ymp&&ymb&&prym){prym.textContent=(ymp.value.trim().toUpperCase()||'YM')+String(Math.max(1,parseInt(ymb.value)||1)).padStart(4,'0');}
}
// seciliParametreler ve eski veri uyumluluğu için: {id,ad,kisaltma} objesini veya encode string'i parse eder
function parseParam(p){
  if(typeof p!=='string'){
    var k=((p&&(p.kisaltma||p.ad))||'').toString();
    var a=(p&&p.ad&&p.ad!==k)?p.ad:'';
    return {ad:a,kisaltma:k};
  }
  var sep=p.indexOf('||');
  if(sep===-1)return {ad:'',kisaltma:p};
  return {ad:p.slice(0,sep),kisaltma:p.slice(sep+2)};
}

var _paramSatisEditIdx=null;
function paramSatisFormAc(idx){
  _paramSatisEditIdx=(idx!==undefined&&idx!==null)?idx:null;
  var card=document.getElementById('param-satis-form-card');
  var title=document.getElementById('param-satis-form-title');
  var adEl=document.getElementById('param-satis-ad');
  var kisEl=document.getElementById('param-satis-kisaltma');
  var idxEl=document.getElementById('param-satis-edit-idx');
  if(!card)return;
  if(_paramSatisEditIdx!==null){
    var p=state.settings.parametreler[_paramSatisEditIdx]||{};
    if(title)title.textContent='Parametreyi Düzenle';
    if(adEl)adEl.value=p.ad||'';
    if(kisEl)kisEl.value=p.kisaltma||'';
  } else {
    if(title)title.textContent='Yeni Parametre';
    if(adEl)adEl.value='';
    if(kisEl)kisEl.value='';
  }
  if(idxEl)idxEl.value=_paramSatisEditIdx!==null?String(_paramSatisEditIdx):'';
  card.style.display='';
  if(adEl)adEl.focus();
}
function paramSatisFormKapat(){
  var card=document.getElementById('param-satis-form-card');
  if(card)card.style.display='none';
  _paramSatisEditIdx=null;
}
async function saveParam(){
  var adEl=document.getElementById('param-satis-ad');
  var kisEl=document.getElementById('param-satis-kisaltma');
  var idxEl=document.getElementById('param-satis-edit-idx');
  var ad=(adEl?adEl.value||'':'').trim();
  var kisaltma=(kisEl?kisEl.value||'':'').trim().toUpperCase();
  var idxStr=idxEl?idxEl.value:'';
  var editIdx=idxStr!==''?parseInt(idxStr):null;
  if(!kisaltma)return toast('Kısaltma zorunludur.','error');
  var list=state.settings.parametreler||[];
  if(list.some(function(p,j){return p.kisaltma===kisaltma&&j!==editIdx;}))return toast('Bu kısaltma zaten kullanılıyor.','error');
  if(ad&&list.some(function(p,j){return p.ad===ad&&j!==editIdx;}))return toast('Bu parametre adı zaten mevcut.','error');
  try{
    var res;
    if(editIdx!==null){
      res=await apiPut('satis/parametreler',{id:list[editIdx].id,ad:ad,kisaltma:kisaltma,aktif:true});
      list[editIdx]=res.parametre;
    }else{
      res=await apiPost('satis/parametreler',{ad:ad,kisaltma:kisaltma,aktif:true});
      list.push(res.parametre);
    }
  }catch(e){
    return toast(e.message||'Kaydedilemedi.','error');
  }
  list.sort(function(a,b){return (a.ad||a.kisaltma).localeCompare(b.ad||b.kisaltma,'tr');});
  state.settings.parametreler=list;
  paramSatisFormKapat();renderParametreler();
  toast(editIdx!==null?'Parametre güncellendi.':'Parametre eklendi.','success');
}
function addParametre(){paramSatisFormAc();}
function renderParametreler(){
  var params=state.settings.parametreler||[];
  var el=document.getElementById('parametre-list');if(!el)return;
  if(!params.length){el.innerHTML='<div style="padding:28px;text-align:center;color:var(--text3);font-size:13px">Henüz parametre eklenmedi.</div>';return;}
  var canWrite=state.currentUser&&state.currentUser.rol!=='izleyici';
  var html='<div class="table-wrap"><table class="compact-table"><thead><tr><th style="width:40px">#</th><th>Parametre Adı</th><th>Kısaltma</th><th></th></tr></thead><tbody>';
  params.forEach(function(p,i){
    html+='<tr>'
      +'<td style="font-family:var(--font-mono);font-size:12px;color:var(--text3)">'+(i+1)+'</td>'
      +'<td style="font-weight:500">'+esc(p.ad||'')+'</td>'
      +'<td style="font-family:var(--font-mono);font-size:13px;font-weight:600;color:var(--accent)">'+esc(p.kisaltma||p.ad||'')+'</td>'
      +'<td><div class="action-row">'
        +(canWrite?'<button class="btn-icon" title="Düzenle" onclick="paramSatisFormAc('+i+')"><i class="ti ti-edit" style="color:var(--accent)"></i></button>':'')
        +(canWrite?'<button class="btn-icon" style="color:var(--red)" title="Sil" onclick="deleteParametre('+i+')"><i class="ti ti-trash"></i></button>':'')
      +'</div></td>'
      +'</tr>';
  });
  el.innerHTML=html+'</tbody></table></div>';
}
async function deleteParametre(i){
  var list=state.settings.parametreler||[];
  var p=list[i];if(!p)return;
  try{
    await apiDelete('satis/parametreler?id='+p.id);
  }catch(e){
    return toast(e.message||'Parametre silinemedi.','error');
  }
  state.settings.parametreler=list.filter(function(_,idx){return idx!==i;});
  renderParametreler();
  toast('Parametre silindi.','info');
}
async function loadSettings(){
  try {
    var res=await apiGet(currentPortal+'/ayarlar');
    var _s=res.ayarlar||{};delete _s.parametreler;
    state.settings=Object.assign({},state.settings,_s);
    if(!state.settings.urunKategoriler)state.settings.urunKategoriler=[];
    if(!state.settings.urunMarkalar)state.settings.urunMarkalar=[];
  } catch(e){}
  if(currentPortal==='satis'){
    try{
      var pRes=await apiGet('satis/parametreler');
      state.settings.parametreler=pRes.parametreler||[];
    }catch(e){
      state.settings.parametreler=[];
    }
  }
  if(!state.settings.parametreler)state.settings.parametreler=[];
  ['firma','tel','faks','adres','email','web','vergiDairesi','vergiNo'].forEach(k=>{const id='set-'+(k==='vergiDairesi'?'vergi-dairesi':k==='vergiNo'?'vergi-no':k);const el=document.getElementById(id);if(el)el.value=state.settings[k]||''});
  var spEl=document.getElementById('set-servis-prefix');if(spEl)spEl.value=state.settings.servisPrefix||'KN';
  var sdEl=document.getElementById('set-servis-digits');if(sdEl)sdEl.value=state.settings.servisDigits||6;
  var tpEl=document.getElementById('set-teklif-prefix');if(tpEl)tpEl.value=state.settings.teklifPrefix||'TKL';
  var tdEl=document.getElementById('set-teklif-digits');if(tdEl)tdEl.value=state.settings.teklifDigits||5;
  var sipPEl=document.getElementById('set-siparis-prefix');if(sipPEl)sipPEl.value=state.settings.siparisPrefix||'SIP';
  var sipDEl=document.getElementById('set-siparis-digits');if(sipDEl)sipDEl.value=state.settings.siparisDigits||5;
  var ymPEl=document.getElementById('set-ym-prefix');if(ymPEl)ymPEl.value=state.settings.ymPrefix||'YM';
  var ymBEl=document.getElementById('set-ym-baslangic');if(ymBEl)ymBEl.value=state.settings.ymBaslangic||1;
  var servisDiv=document.getElementById('settings-servis-kayit');
  var siparisDiv=document.getElementById('settings-siparis-no');
  var isSatis=typeof currentPortal!=='undefined'&&currentPortal==='satis';
  if(servisDiv)servisDiv.style.display=currentPortal==='servis'?'':'none';
  if(siparisDiv)siparisDiv.style.display=isSatis?'':'none';
  updateSettingsPreview();
  renderUrunKategorileri();
  renderUrunMarkalari();
  renderParametreler();
  if(currentPortal==='ihracat')ihrRenderBankaHesaplari();
}
function renderFooter(){
  var s=state.settings||{};
  var tel=s.tel||'0(312) 482 54 53';
  var faks=s.faks||'0(312) 482 54 51';
  var email=s.email||'info@ege-fe.com';
  var parts=[];
  parts.push('Tel: '+tel);
  parts.push('Fax: '+faks);
  parts.push('E-mail: '+email);
  var el=document.getElementById('footer-contact-text');
  if(el)el.innerHTML=parts.join(' &nbsp;|&nbsp; ');
  syncFooterSpacing();
}
async function saveSettings(){
  var prev=Object.assign({},state.settings);
  ['firma','tel','faks','adres','email','web','vergiDairesi','vergiNo'].forEach(k=>{const id='set-'+(k==='vergiDairesi'?'vergi-dairesi':k==='vergiNo'?'vergi-no':k);const el=document.getElementById(id);if(el)state.settings[k]=el.value});
  var spEl=document.getElementById('set-servis-prefix');if(spEl&&spEl.value.trim())state.settings.servisPrefix=spEl.value.trim().toUpperCase();
  var sdEl=document.getElementById('set-servis-digits');if(sdEl&&sdEl.value)state.settings.servisDigits=Math.min(9,Math.max(3,parseInt(sdEl.value)||6));
  var tpEl=document.getElementById('set-teklif-prefix');if(tpEl&&tpEl.value.trim())state.settings.teklifPrefix=tpEl.value.trim().toUpperCase();
  var tdEl=document.getElementById('set-teklif-digits');if(tdEl&&tdEl.value)state.settings.teklifDigits=Math.min(9,Math.max(3,parseInt(tdEl.value)||5));
  var sipPEl=document.getElementById('set-siparis-prefix');if(sipPEl&&sipPEl.value.trim())state.settings.siparisPrefix=sipPEl.value.trim().toUpperCase();
  var sipDEl=document.getElementById('set-siparis-digits');if(sipDEl&&sipDEl.value)state.settings.siparisDigits=Math.min(9,Math.max(3,parseInt(sipDEl.value)||5));
  if(currentPortal==='ihracat'){
    var ymPEl=document.getElementById('set-ym-prefix');if(ymPEl&&ymPEl.value.trim())state.settings.ymPrefix=ymPEl.value.trim().toUpperCase();
    var ymBEl=document.getElementById('set-ym-baslangic');if(ymBEl&&ymBEl.value)state.settings.ymBaslangic=Math.max(1,parseInt(ymBEl.value)||1);
  }
  try{
    await apiPut(currentPortal+'/ayarlar',state.settings);
  }catch(e){
    state.settings=prev;
    return toast(e.message||'Ayarlar kaydedilemedi.','error');
  }
  saveAll();
  renderFooter();toast('Ayarlar kaydedildi.','success');
}

// ════ CONFIRM DELETE ════
function confirmDelete(type,id){
  const msgs={servis:'Bu servis kaydını silmek istiyor musunuz? İlişkili teklifler de silinecek.',teklif:'Bu teklifi silmek istiyor musunuz?',siparis:'Bu siparişi silmek istiyor musunuz?',fatura:'Bu faturayı silmek istiyor musunuz?',musteri:'Bu müşteriyi silmek istiyor musunuz?',urun:'Bu ürünü silmek istiyor musunuz?',kullanici:'Bu kullanıcıyı silmek istiyor musunuz?'};
  if(type==='teklif'){const st=state.teklifler.find(x=>x.id===id);if(st)msgs.teklif='Yalnızca '+st.teklifNo+' silinecek. Onaylıyor musunuz?';}
  showConfirm(msgs[type]||'Emin misiniz?',async function(){
    if(type==='servis'){
      try{await apiDelete('servisler?id='+encodeURIComponent(id));}
      catch(e){return toast(e.message||'Servis kaydı silinemedi.','error');}
      state.servisler=state.servisler.filter(x=>x.id!==id);
      state.teklifler=state.teklifler.filter(t=>t.servisId!==id);
    }
    else if(type==='teklif'){
      let silRes;
      try{silRes=await apiDelete('teklifler?id='+encodeURIComponent(id));}
      catch(e){return toast(e.message||'Teklif silinemedi.','error');}
      state.teklifler=state.teklifler.filter(x=>x.id!==id);
      if(silRes&&silRes.guncellenen)teklifListeBirlestir(silRes.guncellenen);
    }
    else if(type==='musteri'){
      try{await apiDelete('musteriler?id='+encodeURIComponent(id));}
      catch(e){return toast(e.message||'Müşteri silinemedi.','error');}
      state.musteriler=state.musteriler.filter(x=>x.id!==id);
    }
    else if(type==='urun'){
      try{await apiDelete('urunler?id='+encodeURIComponent(id));}
      catch(e){return toast(e.message||'Ürün silinemedi.','error');}
      state.urunler=state.urunler.filter(x=>x.id!==id);
    }
    else if(type==='siparis'){
      try{await apiDelete('siparisler?id='+encodeURIComponent(id));}
      catch(e){return toast(e.message||'Sipariş silinemedi.','error');}
      state.siparisler=(state.siparisler||[]).filter(function(x){return x.id!==id;});
    }
    else if(type==='fatura'){
      var fat=(state.faturalar||[]).find(function(x){return x.id===id;});
      try{await apiDelete('faturalar?id='+encodeURIComponent(id));}
      catch(e){return toast(e.message||'Fatura silinemedi.','error');}
      state.faturalar=(state.faturalar||[]).filter(function(x){return x.id!==id;});
      if(fat&&fat.siparisId){
        try{var sr=await apiGet('siparisler');state.siparisler=sr.siparisler||[];}catch(e){}
        renderSiparisler();
      }
    }
    if(type!=='musteri') saveAll();
    const refreshMap={servis:()=>{renderTable();renderDashboard()},teklif:renderTeklifler,siparis:renderSiparisler,fatura:renderFaturalar,musteri:renderMusteriler,urun:renderUrunler};
    if(refreshMap[type])refreshMap[type]();
    toast('Silindi.','info');
  });
}

function confirmDeleteBulk(type,ids){
  if(!ids||!ids.length)return;
  if(type==='tutanak'){
    showConfirm(ids.length+' tutanağı silmek istiyor musunuz?',async function(){
      var failed=0;
      for(var i=0;i<ids.length;i++){
        var no=ids[i];
        try{await apiDelete('tutanaklar?id='+encodeURIComponent(no));}
        catch(e){failed++;continue;}
        savedTutanaklar=savedTutanaklar.filter(function(t){return t.no!==no;});
      }
      bulkClear('tutanakList');
      renderTutanaklar();
      toast(failed?(ids.length-failed)+' silindi, '+failed+' başarısız.':ids.length+' tutanak silindi.',failed?'error':'info');
    },{okText:'Sil',okClass:'btn-danger'});
    return;
  }
  const endpoints={servis:'servisler',teklif:'teklifler',musteri:'musteriler',urun:'urunler',siparis:'siparisler',fatura:'faturalar'};
  const stateKeys={servis:'servisler',teklif:'teklifler',musteri:'musteriler',urun:'urunler',siparis:'siparisler',fatura:'faturalar'};
  const ep=endpoints[type]; if(!ep)return;
  const silNolar=type==='teklif'?ids.map(i=>(state.teklifler.find(x=>x.id===i)||{}).teklifNo).filter(Boolean).join(', '):'';
  showConfirm(silNolar?'Şu '+ids.length+' teklif silinecek: '+silNolar+'. Onaylıyor musunuz?':ids.length+' kaydı silmek istiyor musunuz?',async function(){
    var failed=0;
    for(var i=0;i<ids.length;i++){
      var id=ids[i];
      var bulkRes;
      try{bulkRes=await apiDelete(ep+'?id='+encodeURIComponent(id));}
      catch(e){failed++;continue;}
      if(type==='teklif'&&bulkRes)teklifListeBirlestir(bulkRes.guncellenen);
      state[stateKeys[type]]=state[stateKeys[type]].filter(function(x){return x.id!==id;});
      if(type==='servis')state.teklifler=state.teklifler.filter(function(t){return t.servisId!==id;});
    }
    if(type==='fatura'){
      try{var srb=await apiGet('siparisler');state.siparisler=srb.siparisler||[];}catch(e){}
      renderSiparisler();
    }
    if(type!=='musteri') saveAll();
    const refreshMap={servis:()=>{renderTable();renderDashboard()},teklif:renderTeklifler,siparis:renderSiparisler,fatura:renderFaturalar,musteri:renderMusteriler,urun:renderUrunler};
    if(refreshMap[type])refreshMap[type]();
    toast(failed?(ids.length-failed)+' silindi, '+failed+' başarısız.':ids.length+' kayıt silindi.',failed?'error':'info');
  },{okText:'Sil',okClass:'btn-danger'});
}


// ════ EXCEL IMPORT — MÜŞTERİLER ════
function downloadMusteriSablon(){
  if(!window.XLSX){toast('Excel kütüphanesi yüklenemedi.','error');return;}
  var wb=XLSX.utils.book_new();
  var isIhracat=currentPortal==='ihracat';
  var ws=XLSX.utils.aoa_to_sheet([isIhracat?['Kurum Adı*','İlgili Kişi','Telefon','E-posta','Şehir','Ülke','Adres','Notlar']:['Kurum Adı*','İlgili Kişi','Telefon','E-posta','Şehir','Adres','Notlar']]);
  ws['!cols']=isIhracat?[{wch:30},{wch:20},{wch:15},{wch:25},{wch:15},{wch:15},{wch:35},{wch:30}]:[{wch:30},{wch:20},{wch:15},{wch:25},{wch:15},{wch:35},{wch:30}];
  XLSX.utils.book_append_sheet(wb,ws,'Müşteriler');
  var wbout=XLSX.write(wb,{bookType:'xlsx',type:'array'});
  var blob=new Blob([wbout],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  var url=URL.createObjectURL(blob);
  var a=document.createElement('a');a.href=url;a.download='musteri-sablon.xlsx';
  document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(url);
}

function importMusterilerExcel(e){
  var file=e.target.files[0];e.target.value='';if(!file)return;
  if(!window.XLSX){toast('Excel kütüphanesi yüklenemedi.','error');return;}
  var reader=new FileReader();
  reader.onload=async function(ev){
    try{
      var wb=XLSX.read(ev.target.result,{type:'array'});
      var ws=wb.Sheets[wb.SheetNames[0]];
      var rows=XLSX.utils.sheet_to_json(ws,{defval:''});
      var eklenen=0,atlanan=0;
      for(const row of rows){
        var kurum=(row['Kurum Adı*']||row['Kurum Adı']||'').toString().trim();
        if(!kurum){atlanan++;continue;}
        var mevcutMu=state.musteriler.some(function(m){return m.kurum.toLowerCase()===kurum.toLowerCase();});
        if(mevcutMu){atlanan++;continue;}
        var _case=currentPortal==='ihracat'?function(v){return v;}:toTitleCase;
        var payload={
          kurum:_case(kurum),
          kisi:_case((row['İlgili Kişi']||'').toString().trim()),
          tel:(row['Telefon']||'').toString().trim(),
          email:(row['E-posta']||'').toString().trim(),
          sehir:_case((row['Şehir']||'').toString().trim()),
          ulke:(row['Ülke']||'').toString().trim(),
          adres:_case((row['Adres']||'').toString().trim()),
          not:(row['Notlar']||'').toString().trim()
        };
        try{
          var res=await apiPost('musteriler',{...payload,portal:currentPortal});
          state.musteriler.push(res.musteri);
          eklenen++;
        }catch(err){atlanan++;}
      }
      renderMusteriler();
      if(eklenen&&atlanan)toast(eklenen+' müşteri eklendi, '+atlanan+' satır atlandı (zaten mevcut veya boş).','success');
      else if(eklenen)toast(eklenen+' müşteri eklendi.','success');
      else toast('Eklenecek yeni kayıt bulunamadı.','info');
    }catch(err){toast('Dosya okunamadı: '+err.message,'error');}
  };
  reader.readAsArrayBuffer(file);
}

// ════ EXCEL IMPORT — ÜRÜNLER ════
function downloadUrunSablon(){
  if(!window.XLSX){toast('Excel kütüphanesi yüklenemedi.','error');return;}
  var wb=XLSX.utils.book_new();
  var ws=XLSX.utils.aoa_to_sheet([['Ürün / İşlem Adı*','Ürün Kodu','Marka','Model','Liste Fiyatı','Para Birimi (TRY/USD/EUR/GBP)','Kategori','Açıklama']]);
  ws['!cols']=[{wch:30},{wch:15},{wch:15},{wch:20},{wch:12},{wch:28},{wch:20},{wch:35}];
  XLSX.utils.book_append_sheet(wb,ws,'Ürünler');
  var wbout=XLSX.write(wb,{bookType:'xlsx',type:'array'});
  var blob=new Blob([wbout],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  var url=URL.createObjectURL(blob);
  var a=document.createElement('a');a.href=url;a.download='urun-sablon.xlsx';
  document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(url);
}

function importUrunlerExcel(e){
  var file=e.target.files[0];e.target.value='';if(!file)return;
  if(!window.XLSX){toast('Excel kütüphanesi yüklenemedi.','error');return;}
  var reader=new FileReader();
  reader.onload=async function(ev){
    try{
      var wb=XLSX.read(ev.target.result,{type:'array'});
      var ws=wb.Sheets[wb.SheetNames[0]];
      var rows=XLSX.utils.sheet_to_json(ws,{defval:''});
      var eklenen=0,atlanan=0;
      for(const row of rows){
        var urunAdi=(row['Ürün / İşlem Adı*']||row['Ürün / İşlem Adı']||'').toString().trim();
        if(!urunAdi){atlanan++;continue;}
        var urunKodu=(row['Ürün Kodu']||'').toString().trim();
        var mevcutMu=state.urunler.some(function(u){
          if(urunKodu&&u.urunKodu)return u.urunKodu.toLowerCase()===urunKodu.toLowerCase();
          return u.urunAdi.toLowerCase()===urunAdi.toLowerCase();
        });
        if(mevcutMu){atlanan++;continue;}
        var fiyatRaw=(row['Liste Fiyatı']||'').toString().replace(',','.');
        var fiyat=parseFloat(fiyatRaw)||0;
        var pb=(row['Para Birimi (TRY/USD/EUR/GBP)']||'TRY').toString().trim().toUpperCase();
        if(!['TRY','USD','EUR','GBP'].includes(pb))pb='TRY';
        var payload={
          portal:currentPortal,
          urunAdi:toTitleCase(urunAdi),
          urunKodu:urunKodu,
          marka:toTitleCase((row['Marka']||'').toString().trim()),
          model:toTitleCase((row['Model']||'').toString().trim()),
          fiyat:fiyat,
          paraBirimi:pb,
          kategori:(row['Kategori']||'').toString().trim(),
          aciklama:(row['Açıklama']||'').toString().trim()
        };
        try{
          var res=await apiPost('urunler',payload);
          state.urunler.push(res.urun);
          eklenen++;
        }catch(err){atlanan++;}
      }
      renderUrunler();
      if(eklenen&&atlanan)toast(eklenen+' ürün eklendi, '+atlanan+' satır atlandı (zaten mevcut veya boş).','success');
      else if(eklenen)toast(eklenen+' ürün eklendi.','success');
      else toast('Eklenecek yeni kayıt bulunamadı.','info');
    }catch(err){toast('Dosya okunamadı: '+err.message,'error');}
  };
  reader.readAsArrayBuffer(file);
}
