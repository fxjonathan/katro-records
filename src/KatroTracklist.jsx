import React, {useState} from 'react';
import {createWorker} from 'tesseract.js';

const musicCategories = ['Vinyl', 'Kaset Pita', 'VCD Lagu'];
const isMusic = item => musicCategories.includes(item?.category);
const clean = value => String(value ?? '').trim();
const normalize = value => clean(value).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ');

export function tracklistText(item) {
  return isMusic(item) ? clean(item?.metadata?.ocr_tracklist) : '';
}

function tracklistLines(item) {
  return tracklistText(item).split(/\r?\n/).map(clean).filter(Boolean);
}

function matchLines(item, query) {
  const q = normalize(query);
  return q ? tracklistLines(item).filter(line => normalize(line).includes(q)) : [];
}

function Highlight({text, query}) {
  const q = clean(query);
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.split(new RegExp(`(${escaped})`, 'gi')).map((part, i) =>
    i % 2 ? <mark key={i}>{part}</mark> : <React.Fragment key={i}>{part}</React.Fragment>
  );
}

export function TracklistSnippet({item, query}) {
  const line = matchLines(item, query)[0];
  if (!line) return null;
  return <span className="katro-ocr-snippet"><span>Kecocokan judul lagu:</span> <Highlight text={line} query={query}/></span>;
}

export function TracklistPanel({item, initialQuery = ''}) {
  const lines = tracklistLines(item);
  const [query, setQuery] = useState(() => matchLines(item, initialQuery).length ? initialQuery : '');
  if (!isMusic(item)) return null;
  const q = normalize(query);
  const visible = q ? lines.filter(line => normalize(line).includes(q)) : lines;
  return (
    <details className="detail-ocr">
      <summary><span>TEKS HASIL OCR</span><span className="katro-ocr-toggle" aria-hidden="true"/></summary>
      <div className="katro-ocr-body">
        {!lines.length ? <p>Daftar judul lagu belum dikurasi.</p> : <>
          <p>Daftar judul lagu hasil kurasi OCR.</p>
          <input type="search" aria-label="Cari judul lagu dalam koleksi ini" placeholder="Cari judul lagu..." value={query} onChange={e=>setQuery(e.target.value)}/>
          <small role="status">{q ? `${visible.length} hasil ditemukan` : `${lines.length} baris judul lagu`}</small>
          <div className="katro-ocr-lines">
            {visible.length ? visible.map((line,i)=><div key={i}><Highlight text={line} query={query}/></div>) : <p>Tidak ada judul yang cocok.</p>}
          </div>
        </>}
      </div>
    </details>
  );
}

export function TracklistEditor({item, category, photos = [], resolveImageUrl, prepareImage, saving = false}) {
  const [value,setValue] = useState(() => clean(item?.metadata?.ocr_tracklist));
  const [raw,setRaw] = useState(() => clean(item?.metadata?.ocr_text));
  const [rawLabel,setRawLabel] = useState('OCR mentah tersimpan (dapat berasal dari beberapa foto)');
  const [photoKey,setPhotoKey] = useState('');
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState('');
  const photo = photos.find(p=>p.key === photoKey);
  if (!musicCategories.includes(category)) return null;

  async function recognizeBack() {
    if (!photo || busy || saving) return;
    setBusy(true);
    setStatus('Membaca foto pilihan...');
    let worker;
    try {
      let source;
      if (photo.kind === 'new') {
        source = await prepareImage(photo.file);
      } else {
        const url = await resolveImageUrl(photo.url);
        const response = await fetch(url);
        if (!response.ok) throw new Error('Foto tidak bisa dimuat.');
        source = await response.blob();
      }
      if (!source?.size) throw new Error('File foto kosong.');
      worker = await createWorker('ind+eng');
      const result = await worker.recognize(source);
      setRaw(clean(result.data.text));
      setRawLabel('OCR mentah dari foto pilihan');
      setStatus('Selesai. Pilih judul lagu saja dan periksa dengan cover asli.');
    } catch (error) {
      setStatus(`OCR gagal: ${error?.message || 'Kesalahan tidak diketahui'}`);
    } finally {
      if (worker) { try { await worker.terminate(); } catch {} }
      setBusy(false);
    }
  }

  function copyRaw() {
    if (value && !window.confirm('Ganti isi daftar judul lagu dengan OCR mentah untuk disunting ulang?')) return;
    setValue(raw);
    setStatus('Hapus tulisan selain judul lagu, lalu periksa hasilnya sebelum menyimpan.');
  }

  return (
    <section className="wide katro-tracklist-editor">
      <h3>Kurasi OCR — Daftar judul lagu</h3>
      <p className="muted">Gunakan OCR yang sudah tersimpan, atau pilih foto cover belakang secara manual dan jalankan OCR khusus foto itu. Jangan mengandalkan nomor foto untuk menentukan cover belakang.</p>
      <div className="katro-ocr-admin-actions">
        <label>Pilih foto sumber
          <select value={photoKey} disabled={saving || busy} onChange={e=>setPhotoKey(e.target.value)}>
            <option value="">Pilih foto cover belakang</option>
            {photos.map((p,i)=><option key={p.key} value={p.key}>Foto {i+1}{i===0?' (cover utama)':''}</option>)}
          </select>
        </label>
        <button type="button" className="outline" onClick={recognizeBack} disabled={!photo || saving || busy}>{busy?'Membaca OCR...':'OCR foto pilihan'}</button>
      </div>
      <label>{rawLabel}<textarea rows={5} value={raw} readOnly placeholder="Belum ada hasil OCR."/></label>
      <button type="button" className="outline" disabled={!raw || busy || saving} onClick={copyRaw}>Salin OCR mentah untuk disunting</button>
      <label>Judul lagu hasil kurasi — satu judul per baris
        <textarea name="ocr_tracklist" rows={8} value={value} onChange={e=>setValue(e.target.value)} readOnly={saving} placeholder={'Mother’s Little Helper\nStupid Girl\nLady Jane'}/>
      </label>
      <p className="muted">Hanya kolom judul lagu di atas yang akan ditampilkan dan digunakan untuk pencarian OCR publik. Hapus kode katalog, kredit, label, dan tulisan lain. Klik Simpan koleksi setelah diperiksa.</p>
      <p role="status" className="muted">{status}</p>
    </section>
  );
}
