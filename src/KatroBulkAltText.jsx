import React, {useMemo, useState} from 'react';

const PAGE_SIZE = 24;
const clean = value => typeof value === 'string' ? value.trim() : '';
const refsOf = item => (Array.isArray(item.images) ? item.images : [item.images]);
const keyOf = (id, url) => JSON.stringify([id, url]);
const angleOf = (item, url) => ((Number(item.metadata?.image_rotations?.[url]) || 0) % 360 + 360) % 360;
const initialPhotos = items => items.flatMap(item => {
  if (item.id == null) return [];
  const seen = new Set();
  return refsOf(item).flatMap((url, index) => {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url) || seen.has(url)) return [];
    seen.add(url);
    return [{item, url, index, key:keyOf(item.id,url), original:clean(item.metadata?.image_alt_texts?.[url]), rotation:angleOf(item,url)}];
  });
});
function template(p, role) {
  const title = clean(p.item.title) || 'tanpa judul';
  const artist = clean(p.item.artist);
  const media = ({'Vinyl':'piringan hitam','Kaset Pita':'kaset pita','VCD Lagu':'VCD musik','VCD Film':'VCD film'})[p.item.category] || 'koleksi';
  return `${role} ${media} ${title}${artist ? ` karya ${artist}` : ''}.`;
}

export default function KatroBulkAltText({db, items = [], onDone}) {
  const [open,setOpen] = useState(false);
  const [query,setQuery] = useState('');
  const [category,setCategory] = useState('');
  const [filter,setFilter] = useState('missing');
  const [limit,setLimit] = useState(PAGE_SIZE);
  const [draft,setDraft] = useState({});
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const photos = useMemo(()=>initialPhotos(items),[items]);
  const categories = [...new Set(photos.map(p=>p.item.category).filter(Boolean))].sort();
  const valueOf = p => draft[p.key] ?? p.original;
  const changed = photos.filter(p=>clean(valueOf(p))!==p.original);
  const filled = photos.filter(p=>p.original).length;
  const filtered = photos.filter(p=>{
    const haystack = `${p.item.title||''} ${p.item.artist||''} ${p.item.identifier||''}`.toLowerCase();
    return (!category || p.item.category===category) && haystack.includes(query.trim().toLowerCase()) &&
      (filter==='all' || (filter==='missing' && !p.original) || (filter==='filled' && !!p.original) || (filter==='changed' && clean(valueOf(p))!==p.original));
  });
  const shown = filtered.slice(0,limit);
  function edit(p,value){setDraft(prev=>({...prev,[p.key]:value}));}
  function reset(p){setDraft(prev=>{const next={...prev};delete next[p.key];return next;});}
  function applyTemplate(p,role){
    if(clean(valueOf(p)) && !window.confirm('Ganti alt text foto ini dengan template?')) return;
    edit(p,template(p,role));
  }
  async function save(){
    if(busy || !db || !changed.length)return;
    const deletions=changed.filter(p=>p.original&&!clean(valueOf(p))).length;
    if(deletions && !window.confirm(`Hapus alt text dari ${deletions} foto?`))return;
    const groups=new Map();
    for(const p of changed){
      if(!groups.has(p.item.id))groups.set(p.item.id,[]);
      groups.get(p.item.id).push({...p,target:clean(valueOf(p))});
    }
    setBusy(true);setNotice('Menyimpan alt text...');
    const saved=new Set();const errors=[];let reloadError='';
    try{
      let count=0;
      for(const [id,group] of groups){
        try{
          // Read the latest row, so other metadata (including rotations) is preserved.
          const {data:current,error:readError}=await db.from('collections').select('id,images,metadata').eq('id',id).single();
          if(readError)throw readError;
          if(group.some(p=>!refsOf(current).includes(p.url)))throw new Error('Daftar foto berubah. Muat ulang data.');
          const metadata={...(current.metadata||{})};
          const altTexts={...(metadata.image_alt_texts||{})};
          for(const p of group){
            const latest=clean(altTexts[p.url]);
            if(latest!==p.original && latest!==p.target)throw new Error('Alt text telah berubah di sesi lain. Muat ulang sebelum mengedit.');
            if(p.target)altTexts[p.url]=p.target;else delete altTexts[p.url];
          }
          metadata.image_alt_texts=altTexts;
          const {error:writeError}=await db.from('collections').update({metadata}).eq('id',id).select('id').single();
          if(writeError)throw writeError;
          group.forEach(p=>saved.add(p.key));
        }catch(error){errors.push(`${group[0].item.title||id}: ${error.message||String(error)}`);}
        count++;setNotice(`Memproses ${count}/${groups.size} koleksi · ${saved.size} foto tersimpan.`);
      }
      if(saved.size){
        try{
          await onDone?.();
          setDraft(prev=>Object.fromEntries(Object.entries(prev).filter(([key])=>!saved.has(key))));
        }catch(error){reloadError=` Data tersimpan, tetapi pemuatan ulang gagal: ${error.message||String(error)}. Refresh setelah mencatat perubahan yang belum tersimpan.`;}
      }
      setNotice(`${saved.size} foto berhasil disimpan.${errors.length?' '+errors.length+' koleksi gagal: '+errors.join(' | '):''}${reloadError}`);
    }finally{setBusy(false);}
  }

  return <section className="katro-bulk-alt">
    <style>{`
      .katro-bulk-alt{margin:18px 0;padding:18px;border:1px solid var(--line,#ccc);background:var(--paper,#efede5);color:var(--ink,#20201d)}
      .katro-bulk-alt .ka-head,.katro-bulk-alt .ka-tools,.katro-bulk-alt .ka-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .katro-bulk-alt .ka-head{justify-content:space-between}.katro-bulk-alt h3{margin:0;font-size:16px}.katro-bulk-alt p{font-size:12px;line-height:1.6;margin:10px 0;overflow-wrap:anywhere}
      .katro-bulk-alt .ka-progress{height:5px;background:#d6d3c8;overflow:hidden}.katro-bulk-alt .ka-progress>div{height:100%;background:var(--ink,#242424)}
      .katro-bulk-alt .ka-tools{margin:14px 0}.katro-bulk-alt .ka-tools input,.katro-bulk-alt .ka-tools select{min-width:0;max-width:100%;padding:9px;border:1px solid var(--line,#ccc);background:#fff;color:#222;font-size:12px}.katro-bulk-alt .ka-tools input{flex:1 1 200px}
      .katro-bulk-alt .ka-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr));gap:12px;margin:14px 0}
      .katro-bulk-alt .ka-card{min-width:0;padding:10px;border:1px solid var(--line,#ccc);background:#fff;color:#222;display:flex;flex-direction:column;gap:7px}.katro-bulk-alt .ka-card.ka-edited{border-color:var(--red,#9b382c)}
      .katro-bulk-alt .ka-preview{position:relative;width:100%;aspect-ratio:1;container-type:size;overflow:hidden;background:#e2e0d6}
      .katro-bulk-alt .ka-preview img{position:absolute;top:50%;left:50%;display:block;width:100%;height:100%;object-fit:contain;max-width:none;max-height:none;margin:0;padding:0;transform-origin:center;border:0;box-shadow:none}
      .katro-bulk-alt .ka-preview img[data-sideways=true]{width:100cqh;height:100cqw}
      .katro-bulk-alt .ka-card b{font-size:13px;overflow-wrap:anywhere}.katro-bulk-alt .ka-card small{font-size:11px;color:#555;overflow-wrap:anywhere}.katro-bulk-alt .ka-card label{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:600}
      .katro-bulk-alt textarea{box-sizing:border-box;width:100%;min-height:92px;padding:8px;border:1px solid #bcbab2;background:#f8f7f2;color:#222;font-family:inherit;font-size:12px;line-height:1.5;resize:vertical}
      .katro-bulk-alt button{min-height:34px;padding:6px 10px;border:1px solid var(--line,#bbb);background:transparent;color:inherit;font-size:12px;cursor:pointer}.katro-bulk-alt button:hover:not(:disabled){border-color:var(--red,#9b382c);color:var(--red,#9b382c)}.katro-bulk-alt button:disabled{opacity:.45;cursor:default}.katro-bulk-alt button:focus-visible,.katro-bulk-alt input:focus-visible,.katro-bulk-alt select:focus-visible,.katro-bulk-alt textarea:focus-visible{outline:2px solid var(--red,#9b382c);outline-offset:2px}
      .katro-bulk-alt .ka-card .ka-actions{gap:4px}.katro-bulk-alt .ka-card .ka-actions button{font-size:10px;padding:5px;flex:1 1 auto}.katro-bulk-alt .ka-save{background:var(--ink,#222);color:var(--paper,#fff)}.katro-bulk-alt .ka-save:hover:not(:disabled){color:var(--paper,#fff)}.katro-bulk-alt .ka-footer{border-top:1px solid var(--line,#ccc);padding-top:12px;margin-top:12px}.katro-bulk-alt .ka-dirty{color:var(--red,#9b382c);font-weight:600}
    `}</style>
    <div className="ka-head"><h3>Bulk Alt Text</h3><button type="button" aria-expanded={open} disabled={busy} onClick={()=>setOpen(v=>!v)}>{open?'Tutup panel':'Buka panel'}</button></div>
    {open&&<>
      <p>Isi deskripsi visual tiap foto, lalu simpan sekaligus. Gunakan template hanya jika sesuai dengan foto; tambahkan ciri visual yang penting. Foto dan alt text yang sudah ada tidak diubah otomatis.</p>
      <p><strong>{filled}/{photos.length}</strong> foto memiliki alt text tersimpan · {photos.length-filled} belum diisi · <strong>{changed.length}</strong> perubahan belum disimpan</p>
      <div className="ka-progress" role="progressbar" aria-label="Foto memiliki alt text" aria-valuemin={0} aria-valuemax={100} aria-valuenow={photos.length?Math.round(filled/photos.length*100):0}><div style={{width:`${photos.length?filled/photos.length*100:0}%`}}/></div>
      <div className="ka-tools">
        <input aria-label="Cari koleksi" placeholder="Cari judul, artis, atau identifier..." value={query} disabled={busy} onChange={e=>{setQuery(e.target.value);setLimit(PAGE_SIZE);}}/>
        <select aria-label="Kategori" value={category} disabled={busy} onChange={e=>{setCategory(e.target.value);setLimit(PAGE_SIZE);}}><option value="">Semua kategori</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select>
        <select aria-label="Status alt text" value={filter} disabled={busy} onChange={e=>{setFilter(e.target.value);setLimit(PAGE_SIZE);}}><option value="missing">Belum ada alt text</option><option value="filled">Sudah ada alt text</option><option value="all">Semua foto</option><option value="changed">Perubahan belum disimpan</option></select>
      </div>
      <p>Menampilkan {shown.length} dari {filtered.length} foto. Filter belum/sudah diisi mengikuti data tersimpan agar foto tidak menghilang saat sedang diketik.</p>
      <div className="ka-grid">{shown.map(p=><div key={p.key} className={'ka-card'+(clean(valueOf(p))!==p.original?' ka-edited':'')}>
        <div className="ka-preview"><img loading="lazy" src={p.url} alt={clean(valueOf(p))||`Preview ${p.item.title||'koleksi'} - foto ${p.index+1}`} data-sideways={p.rotation%180!==0} style={{transform:`translate(-50%,-50%) rotate(${p.rotation}deg)`}}/></div>
        <b>{p.item.title||'Tanpa judul'}</b>
        <small>{p.item.identifier||''} · {p.index===0?'Cover / foto 1':`Foto ${p.index+1}`}{clean(valueOf(p))!==p.original&&<span className="ka-dirty"> · Diubah</span>}</small>
        <label>Alt Text<textarea aria-label={`Alt text ${p.item.title||'koleksi'} foto ${p.index+1}`} rows={3} value={valueOf(p)} disabled={busy} onChange={e=>edit(p,e.target.value)} placeholder="Jelaskan isi visual foto..."/></label>
        <div className="ka-actions">
          <button type="button" disabled={busy} onClick={()=>applyTemplate(p,'Sampul depan')}>Sampul depan</button>
          <button type="button" disabled={busy} onClick={()=>applyTemplate(p,'Sampul belakang')}>Sampul belakang</button>
          <button type="button" disabled={busy} onClick={()=>applyTemplate(p,'Tampilan fisik')}>Media fisik</button>
          <button type="button" disabled={busy||clean(valueOf(p))===p.original} onClick={()=>reset(p)}>Reset</button>
        </div>
      </div>)}</div>
      {!filtered.length&&<p>Tidak ada foto yang cocok dengan filter.</p>}
      {shown.length<filtered.length&&<button type="button" disabled={busy} onClick={()=>setLimit(v=>v+PAGE_SIZE)}>Tampilkan {PAGE_SIZE} foto berikutnya</button>}
      <div className="ka-footer"><div className="ka-actions"><button type="button" className="ka-save" disabled={busy||!changed.length||!db} onClick={save}>{busy?'Menyimpan...':`Simpan ${changed.length} perubahan foto`}</button><button type="button" disabled={busy||!changed.length} onClick={()=>{if(window.confirm('Batalkan semua perubahan alt text yang belum disimpan?'))setDraft({});}}>Batalkan perubahan</button></div>{notice&&<p role="status" aria-live="polite">{notice}</p>}</div>
    </>}
  </section>;
}
