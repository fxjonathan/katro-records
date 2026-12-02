import React, {useState} from "react";
import * as XLSX from "xlsx";
import JSZip from "jszip";

// Snapshot CSV lama: dipakai hanya bila identifier database belum terisi.
const LEGACY = {
  "KUR-VNY-0001": [
    9,
    "Vinyl",
    "Alkateri Kontemplasi (Indonesian Top Picks)"
  ],
  "KUR-VNY-0002": [
    10,
    "Vinyl",
    "Billie Eilish When We All Fall Asleep, Where Do We Go' (International Collectible Item)"
  ],
  "KUR-VNY-0003": [
    11,
    "Vinyl",
    "Black Sabath Master of Reality"
  ],
  "KUR-VNY-0004": [
    12,
    "Vinyl",
    "Cigarettes After Sex (International Collectible Item)"
  ],
  "KUR-VNY-0005": [
    13,
    "Vinyl",
    "Coldplay Viva La Vida (International Collectible Item)"
  ],
  "KUR-VNY-0006": [
    14,
    "Vinyl",
    "David Sanborn Voyeur"
  ],
  "KUR-VNY-0007": [
    15,
    "Vinyl",
    "FRIENDSHIP by Lee Ritenour"
  ],
  "KUR-VNY-0008": [
    16,
    "Vinyl",
    "Ghetto Blaster Crusaders"
  ],
  "KUR-VNY-0009": [
    17,
    "Vinyl",
    "Gorillaz Cracker Island (International Collectible Item)"
  ],
  "KUR-VNY-0010": [
    18,
    "Vinyl",
    "Liam Gallagher Why Me' Why Not. (International Collectible Item)"
  ],
  "KUR-VNY-0011": [
    19,
    "Vinyl",
    "MORFEM Hey, Makan Tuh Gitar! (Indonesian Top Picks)"
  ],
  "KUR-VNY-0012": [
    20,
    "Vinyl",
    "Nazareth No Mean City"
  ],
  "KUR-VNY-0013": [
    21,
    "Vinyl",
    "Noel Gallagher's High Flying Birds (International Collectible Item)"
  ],
  "KUR-VNY-0014": [
    22,
    "Vinyl",
    "Prof Jo Jo Soegono La Munai Records"
  ],
  "KUR-VNY-0015": [
    23,
    "Vinyl",
    "Radiohead I Might be Wrong (International Collectible Item)"
  ],
  "KUR-VNY-0016": [
    24,
    "Vinyl",
    "Rolling Stones Beggars Banquet"
  ],
  "KUR-VNY-0017": [
    25,
    "Vinyl",
    "Santana Pack 20"
  ],
  "KUR-VNY-0018": [
    26,
    "Vinyl",
    "Sukses Lancar Rejeki Bisa Meledak"
  ],
  "KUR-VNY-0019": [
    27,
    "Vinyl",
    "The Adams (Indonesian Top Picks)"
  ],
  "KUR-VNY-0020": [
    28,
    "Vinyl",
    "The Beatles Yellow Submarine"
  ],
  "KUR-VNY-0021": [
    29,
    "Vinyl",
    "The Cottons Harapan (Indonesian Top Picks)"
  ],
  "KUR-VNY-0022": [
    30,
    "Vinyl",
    "The Cranberries to The Faithful Departed (International Collectible Item)"
  ],
  "KUR-VNY-0023": [
    31,
    "Vinyl",
    "The Doors Greatest Hits"
  ],
  "KUR-VNY-0024": [
    32,
    "Vinyl",
    "The Smiths 'Strangeways, Here We Come'"
  ],
  "KUR-VNY-0025": [
    33,
    "Vinyl",
    "Whitney Houston"
  ],
  "KUR-KST-0001": [
    34,
    "Kaset Pita",
    "Chrisye Senyawa"
  ],
  "KUR-KST-0002": [
    35,
    "Kaset Pita",
    "Dewa 19 Pandawa Lima"
  ],
  "KUR-KST-0003": [
    36,
    "Kaset Pita",
    "LED ZEPPELIN Presence"
  ],
  "KUR-KST-0004": [
    37,
    "Kaset Pita",
    "MORRISSEY 'Viva Hate'"
  ],
  "KUR-KST-0005": [
    38,
    "Kaset Pita",
    "Metalica (Bootleg)"
  ],
  "KUR-KST-0006": [
    39,
    "Kaset Pita",
    "Metalica"
  ],
  "KUR-KST-0007": [
    40,
    "Kaset Pita",
    "Mocca My Diary"
  ],
  "KUR-KST-0008": [
    41,
    "Kaset Pita",
    "Nike Ardilla Suara Hatiku"
  ],
  "KUR-KST-0009": [
    42,
    "Kaset Pita",
    "Oasis"
  ],
  "KUR-KST-0010": [
    43,
    "Kaset Pita",
    "Pesta Rap"
  ],
  "KUR-KST-0011": [
    44,
    "Kaset Pita",
    "Quo Vadis Sore"
  ],
  "KUR-KST-0012": [
    45,
    "Kaset Pita",
    "STING & THE POLICE"
  ],
  "KUR-KST-0013": [
    46,
    "Kaset Pita",
    "The Beatles SGT PEPPER'S LONENLY HEARTS CLUB BAND"
  ],
  "KUR-KST-0014": [
    47,
    "Kaset Pita",
    "The Brandals Marjin Kasar Maxi Single"
  ],
  "KUR-KST-0015": [
    48,
    "Kaset Pita",
    "The Rolling Stones Aftermath"
  ],
  "KUR-KST-0016": [
    49,
    "Kaset Pita",
    "U2 The Best 1980-1990"
  ],
  "KUR-KST-0017": [
    50,
    "Kaset Pita",
    "Van Halen Balance"
  ],
  "KUR-VCD-0001": [
    51,
    "VCD Lagu",
    "10 ( Celebrating Float's 10th Anniversary) by Float (Indonesian Trending Music)"
  ],
  "KUR-VCD-0002": [
    52,
    "VCD Lagu",
    "Abba Gold Greatest Hits"
  ],
  "KUR-VCD-0003": [
    53,
    "VCD Lagu",
    "Dream Theater A Change of Seasons"
  ],
  "KUR-VCD-0004": [
    54,
    "VCD Lagu",
    "Efek Rumah Kaca (Indonesian Trending Music"
  ],
  "KUR-VCD-0005": [
    55,
    "VCD Lagu",
    "Enema of The State"
  ],
  "KUR-VCD-0006": [
    56,
    "VCD Lagu",
    "Greatest Bee Gees Volume One"
  ],
  "KUR-VCD-0007": [
    57,
    "VCD Lagu",
    "Michael Jackson History Past, Present and Future Book 1"
  ],
  "KUR-VCD-0008": [
    58,
    "VCD Lagu",
    "Pink Floyd The Wall"
  ],
  "KUR-VCD-0009": [
    59,
    "VCD Lagu",
    "Public Enemey Power to The People and The Beats"
  ],
  "KUR-VCD-0010": [
    60,
    "VCD Lagu",
    "Sade Lovers Rock"
  ],
  "KUR-VCD-0011": [
    61,
    "VCD Lagu",
    "Sheila on 7 Kisah Klasik Untuk Masa Depan"
  ],
  "KUR-VCD-0012": [
    62,
    "VCD Lagu",
    "Slipknot 9.0 Live"
  ],
  "KUR-VCD-0013": [
    63,
    "VCD Lagu",
    "Sore Centralismo (Indonesian Trending Music)"
  ],
  "KUR-VCD-0014": [
    64,
    "VCD Lagu",
    "The Cottons Harapan (Indonesian Trending Music)"
  ],
  "KUR-VCDF-001": [
    65,
    "VCD Film",
    "Lion King 3"
  ],
  "KUR-VCDF-002": [
    66,
    "VCD Film",
    "Ratatouille"
  ],
  "KUR-VCDF-003": [
    67,
    "VCD Film",
    "Star Wars The Force Awakens"
  ]
};

const SHEETS = ['Vinyl','Kaset Pita','VCD Lagu','VCD Film'];
const text = v => v == null ? '' : String(v).trim();
const norm = v => text(v).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
const folderKey = v => norm(v).replace(/lonenly/g,'lonely');
const idKey = v => text(v).toUpperCase();
const dateText = v => {
  if (v instanceof Date) return Number.isNaN(v.valueOf()) ? '' : v.toISOString().slice(0,10);
  const n = Number(v);
  if (text(v) && Number.isFinite(n) && n > 10000 && n < 100000) {
    const d = XLSX.SSF.parse_date_code(n);
    if (d) return `${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`;
  }
  return text(v);
};

async function readMetadata(file) {
  const wb = XLSX.read(await file.arrayBuffer(), {type:'array', cellDates:true});
  const rows = [];
  for (const category of SHEETS) {
    const sheet = wb.Sheets[category];
    if (!sheet) continue;
    const matrix = XLSX.utils.sheet_to_json(sheet, {header:1, defval:'', raw:true, blankrows:false});
    const headers = matrix.shift() || [];
    const idx = key => headers.findIndex(h => norm(h) === norm(key));
    const required = ['identifier (internal)','title','Nama folder di Drive'];
    if (required.some(h => idx(h) < 0)) throw new Error(`Header sheet ${category} tidak sesuai template Excel Katro.`);
    for (const r of matrix) {
      const get = h => r[idx(h)];
      const identifier = idKey(get('identifier (internal)'));
      const title = text(get('title'));
      const drive_folder = text(get('Nama folder di Drive'));
      if (!identifier && !title && !drive_folder) continue;
      if (!identifier || !title) throw new Error(`Ada baris tanpa identifier atau judul di ${category}.`);
      if (!/^[A-Z0-9_-]+$/.test(identifier)) throw new Error(`Identifier tidak valid: ${identifier}`);
      const metadata = {
        identifier, title, creator:text(get('creator')), subject:text(get('subject')),
        type:text(get('type')), format:text(get('format')), language:text(get('language')),
        date:dateText(get('date')), publisher:text(get('publisher')),
        description:text(get('description (kondisi fisik)')), source:text(get('Sumber')),
        rights:text(get('rights')), drive_folder, drive_photo_date:dateText(get('Tanggal foto (Drive)')),
        checksum:text(get('Checksum'))
      };
      // Kosong di Excel tidak menghapus nilai yang sudah ada di database.
      rows.push({identifier, category, title, metadata:Object.fromEntries(Object.entries(metadata).filter(([,v]) => v !== ''))});
    }
  }
  if (!rows.length) throw new Error('Tidak ada data di empat sheet koleksi fisik.');
  if (new Set(rows.map(r=>r.identifier)).size !== rows.length) throw new Error('Identifier duplikat pada Excel. Perbaiki sebelum import.');
  return rows;
}

async function indexPhotos(files, rows, onStatus) {
  const groups = new Map();
  const unknown = [];
  const catByRoot = {'fotovinyl':'Vinyl','fotokasetpita':'Kaset Pita','fotovcdlagu':'VCD Lagu','fotovcdfilm':'VCD Film'};
  const byFolder = new Map();
  for (const r of rows) {
    if (!r.metadata.drive_folder) continue;
    const k = `${r.category}:${folderKey(r.metadata.drive_folder)}`;
    if (byFolder.has(k)) throw new Error(`Folder metadata tidak unik: ${r.metadata.drive_folder}`);
    byFolder.set(k,r.identifier);
  }
  for (const file of files) {
    onStatus(`Membaca ${file.name}...`);
    const zip = await JSZip.loadAsync(file);
    for (const entry of Object.values(zip.files)) {
      if (entry.dir || !/\.(heic|heif|jpe?g|png|webp)$/i.test(entry.name) || entry.name.includes('__MACOSX/')) continue;
      const parts = entry.name.split('/').filter(Boolean);
      const root = parts.findIndex(p => catByRoot[norm(p)]);
      const category = root >= 0 ? catByRoot[norm(parts[root])] : '';
      const folder = root >= 0 ? parts[root+1] : parts.at(-2);
      // File Drive asli dicocokkan berdasarkan kategori dan folder; folder bernama identifier juga didukung.
      const byId = rows.find(r => r.identifier === idKey(folder) && (!category || r.category === category));
      const identifier = byId?.identifier || byFolder.get(`${category}:${folderKey(folder)}`);
      if (!identifier) { unknown.push(entry.name); continue; }
      const filename = parts.at(-1);
      const list = groups.get(identifier) || [];
      if (list.some(x=>x.filename.toLowerCase()===filename.toLowerCase())) throw new Error(`Nama foto duplikat pada ${identifier}: ${filename}`);
      list.push({entry, filename});
      groups.set(identifier,list);
    }
  }
  for (const list of groups.values()) list.sort((a,b)=>a.filename.localeCompare(b.filename,undefined,{numeric:true}));
  return {groups,unknown};
}

async function fetchCollections(db) {
  let all=[];
  for(let start=0;;start+=500) {
    const {data,error} = await db.from('collections').select('*').order('id').range(start,start+499);
    if(error) throw error;
    all=all.concat(data||[]);
    if((data||[]).length<500) break;
  }
  return all;
}

function makePlan(rows, groups, existing, allowNew) {
  const used = new Set();
  return rows.map(r => {
    const identifier = r.identifier;
    const exact = existing.filter(x=>idKey(x.identifier || x.metadata?.identifier)===identifier);
    let current = null, error = '';
    if(exact.length>1) error='Identifier duplikat di database';
    else if(exact.length===1) {
      if(exact[0].category!==r.category) error='Kategori identifier berbeda di database';
      else current=exact[0];
    } else {
      const legacy = LEGACY[identifier];
      const noIdentifier = x=>!idKey(x.identifier || x.metadata?.identifier);
      const sameCategory=existing.filter(x=>x.category===r.category);
      const candidates = sameCategory.filter(x=>noIdentifier(x)&&(
        (legacy && String(x.id)===String(legacy[0]) && x.category===legacy[1] && x.title===legacy[2]) ||
        (r.metadata.drive_folder && x.metadata?.drive_folder && folderKey(x.metadata.drive_folder)===folderKey(r.metadata.drive_folder)) ||
        (norm(x.title)===norm(r.title) && norm(x.artist)===norm(r.metadata.creator))
      ));
      if(candidates.length===1) current=candidates[0];
      else if(candidates.length>1) error='Lebih dari satu koleksi cocok';
      else {
        const possible=sameCategory.some(x=>norm(x.title)===norm(r.title) || (legacy && String(x.id)===String(legacy[0])));
        if(possible) error='Ada kemungkinan duplikat; periksa identifier di Admin';
        else if(!allowNew) error='Belum ada koleksi dengan identifier ini';
      }
    }
    if(current && used.has(String(current.id))) error='Satu baris database cocok dengan lebih dari satu metadata';
    if(current) used.add(String(current.id));
    return {...r,current,error,photos:groups.get(identifier)||[]};
  });
}

function createRow(p, urls) {
  const old = p.current || {};
  const m = p.metadata;
  const metadata = {...(old.metadata || {}),...m};
  const year = /^\d{4}/.exec(m.date || '')?.[0];
  const row = {
    identifier:p.identifier, category:p.category,
    title:p.title, artist:m.creator || old.artist || '',
    year:year || old.year || '', label:m.publisher || old.label || '',
    genre:old.genre || m.subject || '',
    condition:old.condition || 'Belum diperiksa',
    description:m.description || old.description || '', metadata
  };
  if(urls.length) row.images=urls;
  else if(!p.current) row.images=[];
  return row;
}

export default function KatroBulkImport({db, prepareImage, onDone}) {
  const [xlsx,setXlsx]=useState(null);
  const [zips,setZips]=useState([]);
  const [allowNew,setAllowNew]=useState(false);
  const [replace,setReplace]=useState(false);
  const [preview,setPreview]=useState(null);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const [errors,setErrors]=useState([]);
  const [progress,setProgress]=useState(0);
  const invalidate=()=>{setPreview(null);setStatus('');setErrors([]);setProgress(0);};
  const previewImport=async()=>{
    if(!xlsx || !db || busy) return;
    setBusy(true);invalidate();
    try {
      setStatus('Membaca metadata Excel...');
      const rows=await readMetadata(xlsx);
      const {groups,unknown}=await indexPhotos(zips,rows,setStatus);
      setStatus('Mencocokkan koleksi dengan database...');
      const plan=makePlan(rows,groups,await fetchCollections(db),allowNew);
      setPreview({rows,groups,unknown,plan});
      setStatus('Preview siap diperiksa. Belum ada perubahan pada database.');
    } catch(e) {setStatus(`Gagal: ${e?.message || e}`);}
    finally {setBusy(false);}
  };
  const ready=preview?.plan.filter(p=>!p.error)||[];
  const photos=ready.reduce((n,p)=>n+p.photos.length,0);
  const blocked=preview?.plan.filter(p=>p.error)||[];
  const importNow=async()=>{
    if(!preview || !db || busy || !ready.length || blocked.length || preview.unknown.length || (photos&&!replace)) return;
    if(!window.confirm(`Import ${ready.length} koleksi dan ${photos} foto? ${photos?'Galeri koleksi yang memiliki foto ZIP akan diganti. File lama tidak dihapus dari Storage. ':''}Data audio/video tidak akan diubah.`)) return;
    setBusy(true);setErrors([]);setProgress(0);
    let completed=0,donePhotos=0;
    const failures=[];
    try {
      setStatus('Memeriksa ulang database...');
      const fresh=makePlan(preview.rows,preview.groups,await fetchCollections(db),allowNew);
      if(fresh.some((p,i)=>p.error||String(p.current?.id||'')!==String(preview.plan[i].current?.id||''))) throw new Error('Data berubah sejak preview. Buat preview ulang.');
      for(const p of fresh) {
        try {
          const urls=[];
          for(const photo of p.photos) {
            setStatus(`Mengonversi foto ${donePhotos+1}/${photos}: ${p.title}`);
            const blob=await photo.entry.async('blob');
            const original=new File([blob],photo.filename,{type:/\.hei[cf]$/i.test(photo.filename)?'image/heic':blob.type});
            const file=await prepareImage(original);
            const path=`bulk/${p.identifier}/${file.name.replace(/[^a-z0-9._-]/gi,'-')}`;
            setStatus(`Mengunggah foto ${donePhotos+1}/${photos}: ${p.title}`);
            const contentType=file.type || (/\.png$/i.test(file.name)?'image/png':/\.webp$/i.test(file.name)?'image/webp':'image/jpeg');
            const {error}=await db.storage.from('collection-images').upload(path,file,{upsert:true,contentType});
            if(error) throw error;
            const {data}=db.storage.from('collection-images').getPublicUrl(path);
            urls.push(data.publicUrl);donePhotos++;
          }
          setStatus(`Menyimpan metadata ${p.identifier}...`);
          const row=createRow(p,urls);
          let result;
          if(p.current) {
            let q=db.from('collections').update(row).eq('id',p.current.id).eq('category',p.category);
            q=p.current.identifier==null?q.is('identifier',null):q.eq('identifier',p.current.identifier);
            result=await q.select('id');
          } else result=await db.from('collections').insert(row).select('id');
          if(result.error) throw result.error;
          if(!result.data?.length) throw new Error('Tidak ada baris tersimpan; cek RLS atau identifier.');
          completed++;
        } catch(e) {
          failures.push(`${p.identifier} — ${e?.message || e}`);
          setErrors([...failures]);
        } finally {setProgress(n=>n+1);}
      }
      setPreview(null);
      setStatus(`${completed}/${fresh.length} koleksi tersimpan. ${failures.length?`${failures.length} gagal; periksa daftar error lalu buat preview ulang.`:'Import selesai.'}`);
      if(onDone) await onDone();
    } catch(e) {setStatus(`Import dihentikan: ${e?.message || e}`);}
    finally {setBusy(false);}
  };
  return <details className="edit-form" style={{margin:'20px 0',padding:20}}>
    <summary style={{cursor:'pointer',fontWeight:600}}>Import koleksi massal (Excel + ZIP foto)</summary>
    <p className="muted">Upload Excel dan ZIP dari Drive. Sistem memperbarui metadata berdasarkan identifier, tanpa membuat duplikat. Audio dan video tidak diproses di sini.</p>
    <div className="form-grid">
      <label>Metadata Excel (.xlsx)<input type="file" accept=".xlsx" disabled={busy} onChange={e=>{setXlsx(e.target.files?.[0]||null);invalidate();}}/></label>
      <label>ZIP foto (boleh pilih keempat ZIP sekaligus)<input type="file" accept=".zip,application/zip" multiple disabled={busy} onChange={e=>{setZips(Array.from(e.target.files||[]));invalidate();}}/></label>
      <label style={{display:'flex',gap:8,alignItems:'center'}}><input type="checkbox" checked={allowNew} disabled={busy} onChange={e=>{setAllowNew(e.target.checked);invalidate();}}/> Izinkan membuat koleksi baru jika tidak ditemukan</label>
      <label style={{display:'flex',gap:8,alignItems:'center'}}><input type="checkbox" checked={replace} disabled={busy} onChange={e=>setReplace(e.target.checked)}/> Ganti galeri dengan foto ZIP (file lama tidak dihapus)</label>
    </div>
    <p><button type="button" className="outline" disabled={!xlsx||busy} onClick={previewImport}>Cek dan cocokkan data</button></p>
    {status&&<p role="status" className="notice">{status}</p>}
    {busy&&<progress max={preview?.plan.length||1} value={progress} style={{width:'100%'}}/>}
    {preview&&<div>
      <p><b>{ready.length} siap</b> · {photos} foto · {blocked.length} bermasalah · {preview.unknown.length} foto tidak cocok</p>
      <div style={{overflow:'auto',maxHeight:340}}><table style={{width:'100%',textAlign:'left',fontSize:13}}><thead><tr><th>Identifier</th><th>Judul</th><th>Kategori</th><th>Foto</th><th>Status</th></tr></thead><tbody>
        {preview.plan.map(p=><tr key={p.identifier}><td>{p.identifier}</td><td>{p.title}</td><td>{p.category}</td><td>{p.photos.length}</td><td>{p.error|| (p.current?'Update':'Baru')}</td></tr>)}
      </tbody></table></div>
      {!!preview.unknown.length&&<p className="warning">Foto tidak cocok: {preview.unknown.join(', ')}</p>}
      {!!photos&&!replace&&<p className="muted">Centang persetujuan ganti galeri untuk melanjutkan upload foto.</p>}
      <p><button type="button" className="primary" disabled={busy||!ready.length||!!blocked.length||!!preview.unknown.length||(!!photos&&!replace)} onClick={importNow}>{busy?'Memproses...':`Import ${ready.length} koleksi`}</button></p>
    </div>}
    {!!errors.length&&<div className="warning"><b>Gagal diproses:</b>{errors.map((e,i)=><p key={i}>{e}</p>)}</div>}
  </details>;
}
