import React, {useMemo,useState} from 'react';

const norm = v => ((Number(v || 0) % 360)+360)%360;
const imagesOf = item => (Array.isArray(item.images) ? item.images : [item.images]).filter(url=>typeof url==='string' && url && !url.startsWith('private:'));
const keyOf = (id,url) => JSON.stringify([id,url]);

export default function KatroBulkRotate({db,items=[],onDone}) {
  const [open,setOpen]=useState(false);
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState('');
  const [onlyLandscape,setOnlyLandscape]=useState(false);
  const [ratios,setRatios]=useState({});
  const [selected,setSelected]=useState(new Set());
  const [draft,setDraft]=useState({});
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [visibleCount,setVisibleCount]=useState(48);
  const photos=useMemo(()=>items.flatMap(item=>imagesOf(item).map((url,index)=>({item,url,index,key:keyOf(item.id,url),original:norm(item.metadata?.image_rotations?.[url])}))),[items]);
  const categories=[...new Set(items.map(x=>x.category).filter(Boolean))].sort();
  const filtered=photos.filter(p=>(!category||p.item.category===category)&&`${p.item.title||''} ${p.item.artist||''} ${p.item.identifier||''}`.toLowerCase().includes(query.trim().toLowerCase())&&(!onlyLandscape||ratios[p.key]>1));
  const shown=filtered.slice(0,visibleCount);
  const rotation=p=>draft[p.key]??p.original;
  const changed=photos.filter(p=>rotation(p)!==p.original);

  function rotate(keys,amount){
    setDraft(prev=>{
      const next={...prev};
      for(const p of photos){
        if(!keys.has(p.key)) continue;
        const value=amount===null?0:norm((prev[p.key]??p.original)+amount);
        if(value===p.original) delete next[p.key]; else next[p.key]=value;
      }
      return next;
    });
  }
  function toggle(key){setSelected(prev=>{const next=new Set(prev);if(next.has(key))next.delete(key);else next.add(key);return next;});}

  async function save(){
    if(busy||!db||!changed.length)return;
    setBusy(true);setNotice('Menyimpan rotasi...');
    const groups=new Map();
    for(const p of changed){if(!groups.has(p.item.id))groups.set(p.item.id,[]);groups.get(p.item.id).push(p);}
    const succeeded=new Set();const errors=[];
    try{
      for(const [id,group] of groups){
        try{
          const {data:current,error:readError}=await db.from('collections').select('id,images,metadata').eq('id',id).single();
          if(readError)throw readError;
          const refs=Array.isArray(current.images)?current.images:[current.images];
          if(group.some(p=>!refs.includes(p.url)))throw new Error('Daftar foto berubah. Muat ulang data.');
          const metadata={...(current.metadata||{})};
          const rotations={...(metadata.image_rotations||{})};
          for(const p of group){
            const currentRotation=norm(rotations[p.url]);
            if(currentRotation!==p.original&&currentRotation!==rotation(p))throw new Error('Rotasi telah diubah di sesi lain. Muat ulang data.');
            if(rotation(p)===0)delete rotations[p.url];else rotations[p.url]=rotation(p);
          }
          metadata.image_rotations=rotations;
          const {error}=await db.from('collections').update({metadata}).eq('id',id).select('id').single();
          if(error)throw error;
          group.forEach(p=>succeeded.add(p.key));
        }catch(error){errors.push(`${group[0].item.title}: ${error.message||'Gagal menyimpan'}`);}
      }
      if(succeeded.size){
        await onDone?.();
        setDraft(prev=>Object.fromEntries(Object.entries(prev).filter(([key])=>!succeeded.has(key))));
        setSelected(prev=>new Set([...prev].filter(key=>!succeeded.has(key))));
      }
      setNotice(`${succeeded.size} foto tersimpan.${errors.length?' Gagal: '+errors.join(' | '):''}`);
    }catch(error){setNotice(`Penyimpanan atau muat ulang gagal: ${error.message||error}. Periksa data sebelum mencoba lagi.`);}
    finally{setBusy(false);}
  }

  return <section className="katro-bulk-rotate">
    <style>{`
      .katro-bulk-rotate{margin:18px 0;padding:18px;border:1px solid var(--line);background:var(--paper);color:var(--ink)}
      .katro-bulk-rotate .kr-head,.katro-bulk-rotate .kr-tools,.katro-bulk-rotate .kr-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .katro-bulk-rotate .kr-head{justify-content:space-between}.katro-bulk-rotate h3{margin:0;font-size:16px}.katro-bulk-rotate p{font-size:12px;line-height:1.6;margin:10px 0}
      .katro-bulk-rotate .kr-tools{margin:14px 0}.katro-bulk-rotate input:not([type=checkbox]),.katro-bulk-rotate select{min-width:0;padding:9px;border:1px solid var(--line);background:#fff;font-size:12px}.katro-bulk-rotate label{font-size:12px;display:flex;gap:6px;align-items:center}
      .katro-bulk-rotate .kr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin:14px 0}.katro-bulk-rotate .kr-card{min-width:0;border:1px solid var(--line);padding:8px;background:#fff}.katro-bulk-rotate .kr-card.kr-selected{outline:2px solid var(--red);outline-offset:-2px}
      .katro-bulk-rotate .kr-preview{aspect-ratio:1;background:#dedbd0;display:grid;place-items:center;overflow:hidden;cursor:pointer;position:relative}.katro-bulk-rotate .kr-preview img{display:block;width:100%;height:100%;object-fit:contain;grid-area:1/1}.katro-bulk-rotate .kr-card label{margin:8px 0;overflow-wrap:anywhere}.katro-bulk-rotate .kr-card small{display:block;font-size:11px;color:var(--muted);margin:6px 0}
      .katro-bulk-rotate button{min-height:36px;padding:6px 10px;font-size:12px;border:1px solid var(--line);background:transparent;color:var(--ink)}.katro-bulk-rotate button:hover:not(:disabled){border-color:var(--red);color:var(--red)}.katro-bulk-rotate button:disabled{opacity:.45;cursor:default}.katro-bulk-rotate .kr-save{background:var(--ink);color:var(--paper)}.katro-bulk-rotate .kr-card .kr-actions button{flex:1;padding:4px}.katro-bulk-rotate .kr-status{overflow-wrap:anywhere}.katro-bulk-rotate .kr-changed{color:var(--red);font-weight:700}
    `}</style>
    <div className="kr-head"><h3>Bulk Rotate Foto</h3><button type="button" onClick={()=>setOpen(v=>!v)} disabled={busy}>{open?'Tutup panel':'Buka panel'}</button></div>
    {open&&<>
      <p>Pilih foto yang perlu dikoreksi, putar sekaligus, lalu simpan. File asli tidak diubah.</p>
      <div className="kr-tools">
        <input aria-label="Cari koleksi" placeholder="Cari judul atau identifier..." value={query} disabled={busy} onChange={e=>{setQuery(e.target.value);setVisibleCount(48);}}/>
        <select aria-label="Kategori" value={category} disabled={busy} onChange={e=>{setCategory(e.target.value);setVisibleCount(48);}}><option value="">Semua kategori</option>{categories.map(c=><option key={c}>{c}</option>)}</select>
        <label><input type="checkbox" checked={onlyLandscape} disabled={busy} onChange={e=>{setOnlyLandscape(e.target.checked);setVisibleCount(48);}}/> Landscape yang telah dimuat</label>
      </div>
      <div className="kr-actions">
        <button type="button" disabled={busy||!shown.length} onClick={()=>setSelected(prev=>new Set([...prev,...shown.map(p=>p.key)]))}>Pilih foto yang tampil</button>
        <button type="button" disabled={busy||!selected.size} onClick={()=>setSelected(new Set())}>Batal pilih</button>
        <button type="button" disabled={busy||!selected.size} onClick={()=>rotate(selected,-90)}>↶ Putar kiri</button>
        <button type="button" disabled={busy||!selected.size} onClick={()=>rotate(selected,90)}>↷ Putar kanan</button>
        <button type="button" disabled={busy||!selected.size} onClick={()=>rotate(selected,null)}>Reset rotasi</button>
      </div>
      <p>{selected.size} dipilih · {changed.length} foto diubah · {filtered.length} foto cocok. Filter landscape hanya mencakup foto yang sudah dimuat; tidak mendeteksi arah tulisan.</p>
      <div className="kr-grid">{shown.map(p=><div key={p.key} className={'kr-card'+(selected.has(p.key)?' kr-selected':'')}>
        <div className="kr-preview" onClick={()=>{if(!busy)toggle(p.key)}}><img src={p.url} alt={`${p.item.title} — foto ${p.index+1}`} loading="lazy" onLoad={e=>{const img=e.currentTarget;if(img.naturalHeight){const r=img.naturalWidth/img.naturalHeight;setRatios(prev=>prev[p.key]===r?prev:{...prev,[p.key]:r});}}} style={{transform:`rotate(${rotation(p)}deg)`}}/></div>
        <label><input type="checkbox" checked={selected.has(p.key)} disabled={busy} onChange={()=>toggle(p.key)}/>{p.item.title}</label>
        <small>Foto {p.index+1} · {rotation(p)}° {rotation(p)!==p.original&&<span className="kr-changed">· Diubah</span>}</small>
        <div className="kr-actions"><button type="button" aria-label="Putar foto ke kiri" disabled={busy} onClick={()=>rotate(new Set([p.key]),-90)}>↶</button><button type="button" aria-label="Putar foto ke kanan" disabled={busy} onClick={()=>rotate(new Set([p.key]),90)}>↷</button></div>
      </div>)}</div>
      {shown.length<filtered.length&&<button type="button" disabled={busy} onClick={()=>setVisibleCount(v=>v+48)}>Tampilkan 48 foto berikutnya</button>}
      <div className="kr-actions" style={{marginTop:14}}><button type="button" className="kr-save" disabled={busy||!changed.length||!db} onClick={save}>{busy?'Menyimpan...':`Simpan ${changed.length} perubahan foto`}</button><button type="button" disabled={busy||!Object.keys(draft).length} onClick={()=>setDraft({})}>Batalkan perubahan</button></div>
      {notice&&<p role="status" className="kr-status">{notice}</p>}
    </>}
  </section>;
}
