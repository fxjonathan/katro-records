import React, {useState, useMemo} from 'react';

const CATEGORIES = ['Vinyl', 'Kaset Pita', 'VCD Lagu'];
const PAGE_SIZE = 10;
const clean = value => typeof value === 'string' ? value.trim() : '';
const linesOf = value => clean(value).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
const tidy = value => linesOf(value).join('\n');
const norm = value => clean(value).normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
const stored = item => clean(item.metadata?.ocr_tracklist);

// Conservative text-only suggestions. No photo requests or OCR reruns.
// Unnumbered lines without a trailing time are intentionally left for review.
const TRACK_TIME = /\s*[\[(]?\d{1,2}[:.]\d{2}[\])]?\s*$/;
const EXPLICIT_PREFIX = /^(?:track\s*)?(?:[A-D]\s*\d{1,2}|\d{1,2})\s*[.)\-:]\s+/i;
const SIDE_PREFIX = /^[A-D]\s*\d{1,2}\s+(?=\S)/i;
const NUMBER_PREFIX = /^(\d{1,2})\s+(?=\S)/;
const SIDE_HEADER = /^(?:(?:side|sisi|disc|disk|cd|vcd|tape)\s*(?:[A-D]|one|two|three|four|[1-4]|satu|dua)|(?:track\s*list|tracklist|daftar lagu|song list|bonus tracks?|stereo|mono))\s*[:.\-]?$/i;
const BOILERPLATE = /(?:©|℗|\bcopyright\b|\ball rights reserved\b|\b(?:produced|manufactured|distributed|published|recorded|mixed|mastered|printed|licensed)\s+(?:by|at|in|under)\b|\b(?:made in|hak cipta|dilarang memperbanyak|barcode|catalog(?:ue)?\s*(?:no|number)|total\s+(?:time|duration)|running time)\b|https?:\/\/|www\.|\b(?:records|recordings)\s+(?:inc\.?|ltd\.?|corp\.?|co\.?)(?:\s|$))/i;
function normalizedLine(s){return s.normalize('NFKC').replace(/[\u00a0\t]+/g,' ').replace(/^\s*[•●▪]\s*/,'').trim();}
function splitTrackLine(line){
  // Only split clearly punctuated, sequential numbers within a line.
  // This avoids treating ordinary numbers inside a title as separate tracks.
  const markers=[...line.matchAll(/(?:^|\s)([A-D]?\d{1,2})[.)]\s+(?=\S)/gi)];
  if(markers.length<2||markers[0].index!==0)return [line];
  const sequential=markers.every((m,i)=>{
    if(!i)return true;
    const a=markers[i-1][1].match(/^([A-D]?)(\d+)$/i), b=m[1].match(/^([A-D]?)(\d+)$/i);
    return a[1].toUpperCase()===b[1].toUpperCase()&&Number(b[2])===Number(a[2])+1;
  });
  return sequential?markers.map((m,i)=>line.slice(m.index,markers[i+1]?.index??line.length).trim()):[line];
}
export function extractTracklist(item){
  const raw=linesOf(item?.metadata?.ocr_text).map(normalizedLine).flatMap(splitTrackLine);
  const metadataWords=[item?.title,item?.artist,item?.label,item?.identifier,item?.metadata?.publisher]
    .filter(Boolean).map(norm);
  const bareNumberRows=raw.map(line=>line.match(NUMBER_PREFIX)?.[1]).filter(v=>v!=null).map(Number);
  const hasNumberSequence=bareNumberRows.some((n,i)=>i>0&&n===bareNumberRows[i-1]+1);
  const titles=[];
  const seen=new Set();
  for(let line of raw){
    if(!line||SIDE_HEADER.test(line)||BOILERPLATE.test(line))continue;
    const timed=TRACK_TIME.test(line);
    const explicit=EXPLICIT_PREFIX.test(line)||SIDE_PREFIX.test(line);
    const bare=NUMBER_PREFIX.test(line)&&(timed||hasNumberSequence);
    if(!explicit&&!bare&&!timed)continue;
    if(EXPLICIT_PREFIX.test(line))line=line.replace(EXPLICIT_PREFIX,'');
    else if(SIDE_PREFIX.test(line))line=line.replace(SIDE_PREFIX,'');
    if(!explicit&&bare)line=line.replace(NUMBER_PREFIX,'');
    line=line.replace(TRACK_TIME,'').replace(/\s*[.…·]{2,}\s*$/,'').trim();
    // Remove obvious OCR punctuation at edges, but preserve title punctuation.
    line=line.replace(/^[|•●▪]+\s*/,'').replace(/\s*[|•●▪]+$/,'').trim();
    if(!line||line.length>180||(!/[\p{L}]/u.test(line)&&!(explicit&&/^\d{1,4}$/.test(line)))||SIDE_HEADER.test(line)||BOILERPLATE.test(line))continue;
    // Album-title/artist matches are allowed if explicitly numbered: they can be real songs.
    if(!explicit&&!bare&&metadataWords.includes(norm(line)))continue;
    if(!explicit&&!bare&&/\b(?:record label|record company|records|recordings|publishing)\s*$/i.test(line))continue;
    const key=norm(line);
    if(!seen.has(key)){seen.add(key);titles.push(line);}
  }
  return titles.join('\n');
}


function AlbumEditor({item, value, original, busy, generated, onGenerate, onReview, onChange, onReset}) {
  const [showRaw,setShowRaw] = useState(false);
  const [picked,setPicked] = useState([]);
  const raw = clean(item.metadata?.ocr_text);
  const lines = linesOf(raw);
  const dirty = tidy(value)!==tidy(original);
  function appendSelected(){
    const current = linesOf(value);
    const seen = new Set(current.map(norm));
    for(const i of [...picked].sort((a,b)=>a-b)){
      const line = lines[i];
      if(line && !seen.has(norm(line))){current.push(line);seen.add(norm(line));}
    }
    onChange(current.join('\n'));
    setPicked([]);
  }
  return <article className={'kbt-card'+(dirty?' kbt-dirty':'')}>
    <header><div><h4>{item.title || 'Koleksi tanpa judul'}</h4><p>{[item.artist,item.category,item.year,item.identifier].filter(Boolean).join(' · ')}</p></div><span>{generated?'Draft otomatis · perlu review':dirty?'Belum disimpan':original?'Sudah diisi':'Belum diisi'}</span></header>
    <div className="kbt-columns">
      <div>
        <label>OCR mentah tersimpan<textarea rows={8} readOnly value={raw} placeholder="Belum ada OCR mentah. Gunakan foto asli dari komputer untuk memeriksa daftar lagu."/></label>
        <div className="kbt-actions">
          <button type="button" className="kbt-generate" disabled={busy||!raw} onClick={onGenerate}>Auto Extract</button>
          <button type="button" disabled={busy||!raw} onClick={()=>{if(!value.trim()||window.confirm('Ganti draft dengan OCR mentah? Hapus semua tulisan selain judul lagu sebelum menyimpan.'))onChange(raw);}}>Salin untuk disunting</button>
          <button type="button" disabled={busy||!raw} aria-expanded={showRaw} onClick={()=>setShowRaw(v=>!v)}>{showRaw?'Tutup pilihan baris':'Pilih baris OCR'}</button>
        </div>
        {showRaw&&<div className="kbt-lines">
          <p>Pilih hanya baris judul lagu. Koreksi nomor, durasi, dan salah baca setelah ditambahkan.</p>
          {lines.map((line,i)=><label key={i}><input type="checkbox" disabled={busy} checked={picked.includes(i)} onChange={e=>{const checked=e.target.checked;setPicked(old=>checked?[...old,i]:old.filter(n=>n!==i));}}/><span>{line}</span></label>)}
          <button type="button" disabled={busy||!picked.length} onClick={appendSelected}>Tambahkan {picked.length} baris terpilih</button>
        </div>}
      </div>
      <div>
        <label>Daftar judul lagu hasil kurasi<textarea rows={8} disabled={busy} value={value} onChange={e=>onChange(e.target.value)} placeholder="Satu judul lagu per baris..."/></label>
        <div className="kbt-actions"><span>{linesOf(value).length} baris judul</span><button type="button" disabled={busy||!dirty} onClick={onReset}>Reset draft</button></div>
        {generated&&<div className="kbt-review"><p>Usulan otomatis, bukan hasil terverifikasi. Periksa dengan cover belakang; daftar mungkin belum lengkap.</p><button type="button" disabled={busy} onClick={onReview}>Tandai sudah diperiksa</button></div>}
        <p>Periksa dengan sampul belakang asli. Hapus nama label, kredit, durasi, nomor katalog, dan teks lainnya. Jangan menebak teks yang tidak terbaca.</p>
      </div>
    </div>
  </article>;
}

export default function KatroBulkTracklist({db,items=[],onDone}){
  const [open,setOpen] = useState(false);
  const [query,setQuery] = useState('');
  const [category,setCategory] = useState('');
  const [filter,setFilter] = useState('missing');
  const [limit,setLimit] = useState(PAGE_SIZE);
  const [draft,setDraft] = useState({});
  const [savedValues,setSavedValues] = useState({});
  const [generated,setGenerated] = useState({});
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const albums = useMemo(()=>items.filter(x=>x.id!=null&&CATEGORIES.includes(x.category)),[items]);
  const keyOf = x => String(x.id);
  const originalOf = x => savedValues[keyOf(x)] ?? stored(x);
  const valueOf = x => draft[keyOf(x)] ?? originalOf(x);
  const changed = albums.filter(x=>tidy(valueOf(x))!==tidy(originalOf(x)));
  const filled = albums.filter(x=>tidy(originalOf(x))).length;
  const unreviewed = changed.filter(x=>generated[keyOf(x)]).length;
  const eligible = albums.filter(x=>!tidy(originalOf(x))&&!Object.prototype.hasOwnProperty.call(draft,keyOf(x))&&clean(x.metadata?.ocr_text));
  const filtered = albums.filter(x=>{
    const has = !!tidy(originalOf(x));
    return (!category||x.category===category) && norm([x.title,x.artist,x.identifier].filter(Boolean).join(' ')).includes(norm(query)) &&
      (filter==='all'||(filter==='missing'&&!has)||(filter==='filled'&&has)||(filter==='changed'&&tidy(valueOf(x))!==tidy(originalOf(x))));
  });
  const shown = filtered.slice(0,limit);
  function clearReview(x){setGenerated(old=>{const next={...old};delete next[keyOf(x)];return next;});}
  function reset(x){setDraft(old=>{const next={...old};delete next[keyOf(x)];return next;});clearReview(x);}
  function generateOne(x){
    if(busy)return;
    const result=extractTracklist(x);
    if(!result){setNotice(`${x.title||'Koleksi'}: tidak ditemukan pola judul yang cukup jelas. Pilih baris OCR atau isi manual.`);return;}
    if(tidy(valueOf(x))&&!window.confirm('Ganti isi draft daftar lagu ini dengan usulan otomatis? Data tersimpan belum berubah.'))return;
    if(tidy(result)===tidy(originalOf(x))){reset(x);setNotice('Usulan sama dengan daftar tersimpan.');return;}
    setDraft(old=>({...old,[keyOf(x)]:result}));setGenerated(old=>({...old,[keyOf(x)]:true}));
    setNotice(`${x.title||'Koleksi'}: ${linesOf(result).length} usulan judul. Periksa sebelum menyimpan.`);
  }
  function generateAll(){
    if(busy||!eligible.length)return;
    const additions={};const flags={};let skipped=0;let total=0;
    for(const x of eligible){const result=extractTracklist(x);if(!result){skipped++;continue;}additions[keyOf(x)]=result;flags[keyOf(x)]=true;total+=linesOf(result).length;}
    setDraft(old=>({...old,...additions}));setGenerated(old=>({...old,...flags}));
    if(Object.keys(additions).length){setFilter('changed');setCategory('');setQuery('');setLimit(PAGE_SIZE);}
    setNotice(`${Object.keys(additions).length} koleksi memperoleh ${total} usulan judul; ${skipped} koleksi tidak memiliki pola yang cukup jelas. Daftar yang sudah terisi dan draft lama tidak diubah. Periksa hasil sebelum menyimpan.`);
  }
  function reviewAll(){
    if(!unreviewed||busy)return;
    if(window.confirm(`Tandai ${unreviewed} draft otomatis sebagai sudah diperiksa? Pastikan semua judul telah dicocokkan dengan sumber dan kesalahan diperbaiki, termasuk koleksi di halaman berikutnya.`))setGenerated({});
  }
  async function save(){
    if(busy||!db||!changed.length||unreviewed)return;
    const jobs=changed.map(x=>({item:x,original:originalOf(x),target:tidy(valueOf(x))}));
    if(!window.confirm(`Simpan daftar lagu untuk ${jobs.length} koleksi? Pastikan judul telah diperiksa.${jobs.some(j=>!j.target)?' Daftar lagu yang dikosongkan akan dihapus.':''}`))return;
    setBusy(true);setNotice('Menyimpan daftar judul lagu...');
    const done={};const errors=[];
    try{
      for(const [i,job] of jobs.entries()){
        const {item,original,target}=job;
        try{
          const {data:current,error:readError}=await db.from('collections').select('id,category,metadata').eq('id',item.id).single();
          if(readError)throw readError;
          if(current.category!==item.category)throw new Error('Kategori berubah; muat ulang data.');
          const latest=stored(current);
          if(latest!==original&&latest!==target)throw new Error('Daftar lagu berubah di sesi lain; muat ulang dan periksa.');
          if(latest!==target){
            const metadata={...(current.metadata||{}),ocr_tracklist:target};
            const {error:writeError}=await db.from('collections').update({metadata}).eq('id',item.id).select('id').single();
            if(writeError)throw writeError;
          }
          done[keyOf(item)]=target;
        }catch(error){errors.push(`${item.title||item.id}: ${error?.message||String(error)}`);}
        setNotice(`Memproses ${i+1}/${jobs.length} koleksi · ${Object.keys(done).length} tersimpan.`);
      }
      if(Object.keys(done).length){
        setSavedValues(old=>({...old,...done}));
        setGenerated(old=>Object.fromEntries(Object.entries(old).filter(([key])=>!Object.prototype.hasOwnProperty.call(done,key))));
        setDraft(old=>Object.fromEntries(Object.entries(old).filter(([key])=>!Object.prototype.hasOwnProperty.call(done,key))));
      }
      let reloadWarning='';
      if(Object.keys(done).length){try{await onDone?.();}catch(error){reloadWarning=' Pemuatan ulang gagal; refresh setelah mencatat draft yang belum tersimpan.';}}
      setNotice(`${Object.keys(done).length}/${jobs.length} koleksi berhasil disimpan.${errors.length?' Gagal: '+errors.join(' | '):''}${reloadWarning}`);
    }finally{setBusy(false);}
  }
  return <section className="katro-bulk-tracklist">
    <style>{`
      .katro-bulk-tracklist{margin:18px 0;padding:18px;border:1px solid var(--line,#ccc);background:var(--paper,#efede5);color:var(--ink,#20201d)}
      .katro-bulk-tracklist .kbt-head,.katro-bulk-tracklist .kbt-tools,.katro-bulk-tracklist .kbt-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .katro-bulk-tracklist .kbt-head{justify-content:space-between}.katro-bulk-tracklist h3,.katro-bulk-tracklist h4{margin:0;font-size:15px}.katro-bulk-tracklist p{font-size:12px;line-height:1.6;margin:8px 0;overflow-wrap:anywhere}
      .katro-bulk-tracklist .kbt-tools{margin:14px 0}.katro-bulk-tracklist input:not([type=checkbox]),.katro-bulk-tracklist select{padding:9px;min-width:0;max-width:100%;border:1px solid var(--line,#bbb);background:#f8f7f2;color:#222;font:inherit;font-size:12px}.katro-bulk-tracklist .kbt-tools input{flex:1 1 200px}
      .katro-bulk-tracklist .kbt-progress{height:5px;background:#d6d3c8;overflow:hidden}.katro-bulk-tracklist .kbt-progress div{height:100%;background:var(--ink,#222)}
      .katro-bulk-tracklist .kbt-card{min-width:0;padding:14px;margin:10px 0;border:1px solid var(--line,#ccc);background:#f6f5ef}.katro-bulk-tracklist .kbt-dirty{border-color:#98701b}.katro-bulk-tracklist .kbt-card header{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.katro-bulk-tracklist .kbt-card header span{font-size:11px;color:#74644a;flex-shrink:0}.katro-bulk-tracklist .kbt-columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.katro-bulk-tracklist label{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:600;margin:8px 0}.katro-bulk-tracklist textarea{width:100%;min-height:150px;resize:vertical;box-sizing:border-box;padding:10px;border:1px solid #bcbab2;background:#fff;color:#222;font:inherit;font-size:12px;line-height:1.6}.katro-bulk-tracklist textarea[readonly]{background:#eae8df}.katro-bulk-tracklist .kbt-actions span{font-size:11px;color:#555}
      .katro-bulk-tracklist button{min-height:34px;padding:7px 10px;border:1px solid var(--line,#bbb);background:transparent;color:inherit;font:inherit;font-size:12px;cursor:pointer}.katro-bulk-tracklist button:disabled{opacity:.45;cursor:default}.katro-bulk-tracklist button:hover:not(:disabled){border-color:#98701b}.katro-bulk-tracklist button:focus-visible,.katro-bulk-tracklist input:focus-visible,.katro-bulk-tracklist select:focus-visible,.katro-bulk-tracklist textarea:focus-visible{outline:2px solid #98701b;outline-offset:2px}.katro-bulk-tracklist .kbt-save{background:var(--ink,#222);color:var(--paper,#fff)}.katro-bulk-tracklist .kbt-lines{margin-top:10px;padding:8px;border:1px solid var(--line,#ccc);max-height:250px;overflow:auto}.katro-bulk-tracklist .kbt-lines label{flex-direction:row;align-items:flex-start;gap:7px;font-weight:400;overflow-wrap:anywhere}.katro-bulk-tracklist .kbt-lines input{flex-shrink:0}.katro-bulk-tracklist .kbt-footer{border-top:1px solid var(--line,#ccc);padding-top:12px;margin-top:14px}
      .katro-bulk-tracklist .kbt-auto{margin:14px 0;padding:12px;border:1px solid var(--line,#ccc);background:#eae8df}.katro-bulk-tracklist .kbt-generate{background:#e7dfcb;border-color:#98701b;font-weight:600}.katro-bulk-tracklist .kbt-review{padding:8px;margin:8px 0;background:#eee4cb;border-left:2px solid #98701b}.katro-bulk-tracklist .kbt-review p{margin:0 0 6px}
      @media(max-width:700px){.katro-bulk-tracklist .kbt-columns{grid-template-columns:1fr}.katro-bulk-tracklist .kbt-card header{flex-wrap:wrap}}
    `}</style>
    <div className="kbt-head"><h3>Bulk Tracklist OCR</h3><button type="button" aria-expanded={open} disabled={busy} onClick={()=>setOpen(v=>!v)}>{open?'Tutup panel':'Buka panel'}</button></div>
    {open&&<>
      <p>Buat usulan judul lagu otomatis dari OCR lama tanpa mengunduh ulang foto. Algoritma mengenali pola nomor lagu dan durasi; hasil bisa tidak lengkap atau salah. Periksa, koreksi, lalu simpan sekaligus. Hanya daftar judul lagu yang diubah.</p>
      <p><b>{filled}/{albums.length}</b> koleksi memiliki daftar lagu tersimpan · {albums.length-filled} belum diisi · <b>{changed.length}</b> perubahan belum disimpan</p>
      <div className="kbt-progress" role="progressbar" aria-label="Koleksi dengan daftar lagu" aria-valuemin={0} aria-valuemax={100} aria-valuenow={albums.length?Math.round(100*filled/albums.length):0}><div style={{width:`${albums.length?100*filled/albums.length:0}%`}}/></div>
      <div className="kbt-auto">
        <div className="kbt-actions"><button type="button" className="kbt-generate" disabled={busy||!eligible.length} onClick={generateAll}>Generate All ({eligible.length} koleksi)</button><button type="button" disabled={busy||!unreviewed} onClick={reviewAll}>Tandai semua draft sudah diperiksa ({unreviewed})</button></div>
        <p>Generate All memproses semua koleksi musik yang daftar tersimpannya kosong, memiliki OCR mentah, dan belum mempunyai draft — termasuk di luar filter. Tidak menimpa hasil kurasi lama. {unreviewed} draft otomatis belum diperiksa.</p>
      </div>
      <div className="kbt-tools">
        <input type="search" aria-label="Cari koleksi" placeholder="Cari judul, artis, identifier..." value={query} disabled={busy} onChange={e=>{setQuery(e.target.value);setLimit(PAGE_SIZE);}}/>
        <select aria-label="Kategori" value={category} disabled={busy} onChange={e=>{setCategory(e.target.value);setLimit(PAGE_SIZE);}}><option value="">Semua kategori musik</option>{CATEGORIES.map(c=><option key={c} value={c}>{c}</option>)}</select>
        <select aria-label="Status daftar lagu" value={filter} disabled={busy} onChange={e=>{setFilter(e.target.value);setLimit(PAGE_SIZE);}}><option value="missing">Belum diisi</option><option value="filled">Sudah diisi</option><option value="all">Semua koleksi</option><option value="changed">Perubahan belum disimpan</option></select>
      </div>
      <p>Menampilkan {shown.length} dari {filtered.length} koleksi. Draft dipertahankan saat mengganti filter dalam panel ini; simpan sebelum keluar dari dashboard atau membuka Edit Koleksi.</p>
      {shown.map(x=><AlbumEditor key={keyOf(x)} item={x} original={originalOf(x)} value={valueOf(x)} busy={busy} generated={!!generated[keyOf(x)]} onGenerate={()=>generateOne(x)} onReview={()=>clearReview(x)} onChange={value=>setDraft(old=>({...old,[keyOf(x)]:value}))} onReset={()=>reset(x)}/>)}
      {!filtered.length&&<p>Tidak ada koleksi yang cocok.</p>}
      {shown.length<filtered.length&&<button type="button" disabled={busy} onClick={()=>setLimit(n=>n+PAGE_SIZE)}>Tampilkan {PAGE_SIZE} koleksi berikutnya</button>}
      <div className="kbt-footer"><div className="kbt-actions"><button type="button" className="kbt-save" disabled={busy||!db||!changed.length||!!unreviewed} onClick={save}>{busy?'Menyimpan...':`Simpan ${changed.length} koleksi`}</button><button type="button" disabled={busy||!changed.length} onClick={()=>{if(window.confirm('Batalkan seluruh draft yang belum disimpan?')){setDraft({});setGenerated({});}}}>Batalkan draft</button></div><p role="status" aria-live="polite">{notice}</p>{!!unreviewed&&<p>Periksa {unreviewed} draft otomatis terlebih dahulu untuk mengaktifkan penyimpanan.</p>}</div>
    </>}
  </section>;
}
