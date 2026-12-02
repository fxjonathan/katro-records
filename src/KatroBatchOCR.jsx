import React, { useRef, useState } from 'react';
import { createWorker } from 'tesseract.js';

const BUCKET = 'collection-images';
const photosOf = row => (Array.isArray(row.images) ? row.images : row.images ? [row.images] : []).filter(url => typeof url === 'string' && url.trim());
const fingerprint = urls => JSON.stringify(urls);
const normalized = text => String(text || '').replace(/\s+/g, ' ').trim();
const errorText = e => e?.message || String(e);

async function downloadPhoto(db, url) {
  const parsed = new URL(url, window.location.origin);
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const index = parsed.pathname.indexOf(marker);
  // Try a fresh public download; use the Storage SDK as a fallback.
  try {
    parsed.searchParams.set('_ocr', String(Date.now()));
    const response = await fetch(parsed.href, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    if (!blob.size) throw new Error('Foto kosong');
    return blob;
  } catch (e) {
    if (index < 0) throw e;
    const path = decodeURIComponent(parsed.pathname.slice(index + marker.length));
    const { data, error } = await db.storage.from(BUCKET).download(path);
    if (error || !data?.size) throw new Error(error?.message || errorText(e));
    return data;
  }
}

export default function KatroBatchOCR({ db, onDone }) {
  const [running, setRunning] = useState(false);
  const [force, setForce] = useState(false);
  const [limit, setLimit] = useState('3');
  const [status, setStatus] = useState('');
  const [progress, setProgress] = useState({ done: 0, total: 0, saved: 0, failed: 0, empty: 0 });
  const [errors, setErrors] = useState([]);
  const [example, setExample] = useState('');
  const stop = useRef(false);
  const busy = useRef(false);

  async function run() {
    if (!db || busy.current) return;
    busy.current = true;
    stop.current = false;
    setRunning(true);
    setErrors([]);
    setExample('');
    const stats = { done: 0, total: 0, saved: 0, failed: 0, empty: 0 };
    setProgress({ ...stats });
    let worker;
    let label = 'Memuat OCR';
    let failures = [];
    try {
      setStatus('Memuat daftar koleksi dari Supabase...');
      const { data, error } = await db.from('collections').select('id,title,images,metadata').order('id');
      if (error) throw error;
      const eligible = (data || []).filter(row => photosOf(row).length);
      const pending = eligible.filter(row => force || row.metadata?.ocr_status !== 'complete' || row.metadata?.ocr_image_signature !== fingerprint(photosOf(row)));
      const rows = limit === 'all' ? pending : pending.slice(0, Number(limit));
      stats.total = rows.length;
      setProgress({ ...stats });
      if (!rows.length) { setStatus('Tidak ada koleksi berfoto yang perlu diproses.'); return; }
      setStatus('Memuat mesin OCR dan bahasa Indonesia/Inggris...');
      worker = await createWorker(['eng', 'ind'], 1, { logger: message => {
        if (message.status === 'recognizing text') {
          setStatus(`${label} — ${Math.round((message.progress || 0) * 100)}%`);
        }
      }});
      for (const row of rows) {
        if (stop.current) break;
        const urls = photosOf(row);
        const parts = [];
        try {
          for (let i = 0; i < urls.length; i++) {
            if (stop.current) break;
            label = `${stats.done + 1}/${stats.total}: ${row.title || row.id} — foto ${i + 1}/${urls.length}`;
            setStatus(`${label}: mengunduh...`);
            const blob = await downloadPhoto(db, urls[i]);
            const result = await worker.recognize(blob);
            parts.push(String(result.data?.text || '').trim());
          }
          if (stop.current) break;
          const text = parts.filter(Boolean).join('\n\n');
          // Read the current metadata again so other metadata keys remain intact.
          const fresh = await db.from('collections').select('metadata,images').eq('id', row.id).single();
          if (fresh.error) throw fresh.error;
          if (fingerprint(photosOf(fresh.data)) !== fingerprint(urls)) throw new Error('Galeri berubah saat OCR berjalan. Jalankan ulang.');
          const metadata = { ...(fresh.data.metadata || {}), ocr_text: text, ocr_status: 'complete', ocr_image_signature: fingerprint(urls), ocr_updated_at: new Date().toISOString() };
          setStatus(`${label}: menyimpan teks...`);
          const saved = await db.from('collections').update({ metadata }).eq('id', row.id).select('id').single();
          if (saved.error || !saved.data) throw new Error(saved.error?.message || 'Update tidak tersimpan. Periksa akses admin.');
          stats.saved++;
          if (!normalized(text)) stats.empty++;
          else setExample(`${row.title || row.id}:\n${text.slice(0, 900)}`);
        } catch (e) {
          stats.failed++;
          failures = [...failures, `${row.title || row.id}: ${errorText(e)}`];
          setErrors(failures);
        }
        stats.done++;
        setProgress({ ...stats });
      }
      setStatus(stop.current ? `Dihentikan. ${stats.saved} koleksi sudah tersimpan.` : `Selesai: ${stats.saved} tersimpan, ${stats.failed} gagal, ${stats.empty} tanpa teks terdeteksi. ${Math.max(0, pending.length - rows.length)} koleksi lain di luar batch ini.`);
    } catch (e) {
      setStatus(`OCR tidak dapat dilanjutkan: ${errorText(e)}`);
      setErrors(prev => [...prev, errorText(e)]);
    } finally {
      if (worker) { try { await worker.terminate(); } catch (_) {} }
      busy.current = false;
      setRunning(false);
      if (stats.saved && onDone) { try { await onDone(); } catch (e) { setErrors(prev => [...prev, `Refresh: ${errorText(e)}`]); } }
    }
  }

  return <section style={{ border: '1px solid var(--line, #cec8ba)', padding: '20px', margin: '20px 0' }}>
    <h3 style={{ marginTop: 0 }}>OCR koleksi massal</h3>
    <p className="muted">Baca teks dari foto yang sudah tersimpan. Foto dan file media tidak diunggah ulang.</p>
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px', margin: '12px 0' }}>
      <label>Batch: <select disabled={running} value={limit} onChange={e => setLimit(e.target.value)}>
        <option value="3">Tes 3 koleksi</option><option value="10">10 koleksi</option><option value="all">Semua koleksi</option>
      </select></label>
      <label><input type="checkbox" checked={force} disabled={running} onChange={e => setForce(e.target.checked)} /> Baca ulang koleksi yang sudah diproses</label>
    </div>
    <button type="button" className="primary" disabled={running || !db} onClick={run}>{running ? 'Memproses OCR...' : 'Jalankan OCR'}</button>
    {running && <button type="button" onClick={() => { stop.current = true; setStatus('Menghentikan setelah proses foto aktif selesai...'); }} style={{ marginLeft: '12px' }}>Hentikan</button>}
    {status && <p role="status" style={{ marginTop: '12px' }}>{status}</p>}
    {progress.total > 0 && <><progress value={progress.done} max={progress.total} style={{ width: '100%', accentColor: 'var(--gold, #98701b)' }} /><p>{progress.done}/{progress.total} diproses · {progress.saved} tersimpan · {progress.failed} gagal</p></>}
    {example && <details open><summary>Contoh teks hasil OCR terakhir</summary><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxHeight: '220px', overflow: 'auto' }}>{example}</pre></details>}
    {errors.length > 0 && <details open><summary>Daftar kegagalan</summary><ul>{errors.map((err, i) => <li key={i}>{err}</li>)}</ul></details>}
  </section>;
}
