import React, {useMemo, useState} from 'react';
import {ArrowUpRight, Disc3} from 'lucide-react';

function yearOf(item) {
  for (const value of [item.year, item.metadata?.date]) {
    const match = String(value ?? '').match(/\b(?:18|19|20)\d{2}\b/);
    if (match) return Number(match[0]);
  }
  return null;
}

export default function KatroTimeline({items = [], imageFor, onSelect, loading = false}) {
  const [category, setCategory] = useState('Semua');
  const [order, setOrder] = useState('asc');
  const categories = useMemo(() => [...new Set(items.map(x => x.category).filter(Boolean))].sort((a,b) => a.localeCompare(b,'id')), [items]);
  const visible = useMemo(() => items.filter(x => category === 'Semua' || x.category === category), [items, category]);
  const {groups, unknown} = useMemo(() => {
    const map = new Map(), missing = [];
    visible.forEach(item => {
      const year = yearOf(item);
      if (year === null) { missing.push(item); return; }
      if (!map.has(year)) map.set(year, []);
      map.get(year).push(item);
    });
    const byTitle = (a,b) => String(a.title || '').localeCompare(String(b.title || ''),'id');
    return {groups: [...map.entries()].sort(([a],[b]) => order === 'asc' ? a-b : b-a).map(([year,rows]) => [year,rows.sort(byTitle)]), unknown: missing.sort(byTitle)};
  }, [visible, order]);
  const renderItem = item => {
    const cover = imageFor(item);
    return <button type="button" className="ktl-item" key={item.id} onClick={() => onSelect(item)}>
      <span className="ktl-cover">{cover ? <img
  src={cover}
  loading="lazy"
  alt={
  item.metadata?.image_alt_texts?.[cover]?.trim()
  || `Foto koleksi ${item.title}`
}
  style={{
    rotate:`${Number(item.metadata?.image_rotations?.[cover])||0}deg`
  }}
/> : <Disc3 size={23}/>}</span>
      <span className="ktl-info"><small>{item.category || 'Koleksi'}</small><b>{item.title || 'Tanpa judul'}</b>{item.artist && <span>{item.artist}</span>}</span>
      <ArrowUpRight className="ktl-arrow" size={17} aria-hidden="true"/>
    </button>;
  };
  return <section className="section archive-page ktl-page">
    <style>{`
      .ktl-page .ktl-tools { display:flex; flex-wrap:wrap; align-items:end; gap:12px 24px; padding:20px 0; border-bottom:1px solid var(--line,#cec8ba); margin-bottom:36px; }
      .ktl-page .ktl-tools label { display:grid; gap:7px; font-size:12px; font-weight:600; }
      .ktl-page .ktl-tools select { min-width:145px; background:transparent; color:var(--ink,#171717); border:1px solid var(--line,#cec8ba); padding:9px 12px; font:inherit; }
      .ktl-page .ktl-count { margin-left:auto; font-size:12px; color:var(--muted,#747168); }
      .ktl-page .ktl-group { display:grid; grid-template-columns:120px minmax(0,1fr); position:relative; padding-bottom:32px; }
      .ktl-page .ktl-year { font-size:clamp(24px,3vw,42px); letter-spacing:-.04em; color:#98701b; line-height:1; padding-top:3px; }
      .ktl-page .ktl-year small { display:block; font-size:10px; font-weight:400; letter-spacing:.09em; margin-top:10px; color:var(--muted,#747168); }
      .ktl-page .ktl-entries { position:relative; border-left:1px solid var(--line,#cec8ba); padding-left:24px; }
      .ktl-page .ktl-entries:before { content:''; position:absolute; width:9px; height:9px; border-radius:50%; background:#98701b; top:11px; left:-5px; }
      .ktl-page .ktl-item { display:flex; align-items:center; text-align:left; gap:16px; width:100%; padding:12px 0; background:transparent; color:var(--ink,#171717); border:0; border-bottom:1px solid var(--line,#cec8ba); cursor:pointer; font:inherit; }
      .ktl-page .ktl-item:hover .ktl-info b { color:#98701b; }
      .ktl-page .ktl-item:focus-visible { outline:2px solid #98701b; outline-offset:3px; }
      .ktl-page .ktl-cover { width:64px; height:64px; flex:0 0 64px; background:#d5cfc0; display:grid; place-items:center; overflow:hidden; color:#98701b; }
      .ktl-page .ktl-cover img { width:100%; height:100%; object-fit:cover; display:block; }
      .ktl-page .ktl-info { flex:1; min-width:0; display:grid; gap:4px; overflow-wrap:anywhere; }
      .ktl-page .ktl-info small { color:#98701b; font-size:10px; letter-spacing:.08em; text-transform:uppercase; }
      .ktl-page .ktl-info b { font-size:17px; line-height:1.25; }
      .ktl-page .ktl-info span { color:var(--muted,#747168); font-size:12px; }
      .ktl-page .ktl-arrow { flex-shrink:0; color:#98701b; }
      .ktl-page .ktl-unknown .ktl-year { font-size:16px; letter-spacing:0; }
      @media(max-width:600px) { .ktl-page .ktl-group { grid-template-columns:64px minmax(0,1fr); } .ktl-page .ktl-entries { padding-left:12px; } .ktl-page .ktl-cover { width:48px; height:48px; flex-basis:48px; } .ktl-page .ktl-item { gap:9px; } .ktl-page .ktl-info b { font-size:14px; } .ktl-page .ktl-count { margin-left:0; width:100%; } .ktl-page .ktl-unknown .ktl-year { font-size:12px; } }
    `}</style>
    <div className="eyebrow">CHRONOLOGICAL COLLECTION</div>
    <h1 className="page-title">Collection <em>Timeline.</em></h1>
    <p className="muted">Jelajahi koleksi Katro Records berdasarkan tahun yang tercatat dalam metadata.</p>
    <div className="ktl-tools">
      <label>Kategori<select value={category} onChange={e=>setCategory(e.target.value)}><option>Semua</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
      <label>Urutan<select value={order} onChange={e=>setOrder(e.target.value)}><option value="asc">Terlama – terbaru</option><option value="desc">Terbaru – terlama</option></select></label>
      <span className="ktl-count">{visible.length-unknown.length} koleksi bertahun · {unknown.length} tanpa tahun</span>
    </div>
    {loading ? <p>Memuat linimasa...</p> : visible.length === 0 ? <p>Belum ada koleksi.</p> : <>
      {groups.map(([year,rows])=><div className="ktl-group" key={year}><div className="ktl-year">{year}<small>{rows.length} ITEM</small></div><div className="ktl-entries">{rows.map(renderItem)}</div></div>)}
      {unknown.length>0&&<div className="ktl-group ktl-unknown"><div className="ktl-year">Tahun belum diketahui<small>{unknown.length} ITEM</small></div><div className="ktl-entries">{unknown.map(renderItem)}</div></div>}
    </>}
  </section>;
}
