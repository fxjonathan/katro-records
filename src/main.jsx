  import React,{useEffect,useMemo,useRef,useState} from 'react';
  import{createRoot}from'react-dom/client';
  import{createClient}from'@supabase/supabase-js';
  import{heicTo}from'heic-to';
  import{createWorker}from'tesseract.js';
  import{Search,ArrowUpRight,Disc3,Menu,X,Lock,Plus,LogOut,Trash2,Edit3,Upload,ChevronLeft,Music2,Archive,Info,SlidersHorizontal}from'lucide-react';
  import'./style.css';
  import {exhibitionOnly} from './KatroExhibition.js';
  import KatroTimeline from './KatroTimeline.jsx';
  import KatroBulkImport from './KatroBulkImport.jsx';
  import KatroBatchOCR from './KatroBatchOCR.jsx';
  import KatroBulkRotate from './KatroBulkRotate.jsx';
  import KatroBulkAltText from './KatroBulkAltText.jsx';
  import KatroBulkTracklist from './KatroBulkTracklist.jsx';
  import {
  TracklistEditor,
  TracklistPanel,
  TracklistSnippet,
  tracklistText
} from './KatroTracklist.jsx';
  const supabaseUrl=import.meta.env.VITE_SUPABASE_URL, supabaseKey=import.meta.env.VITE_SUPABASE_ANON_KEY;
  const db=supabaseUrl&&supabaseKey?createClient(supabaseUrl,supabaseKey):null;
  const categories=['Semua','Vinyl','Kaset Pita','VCD Lagu','VCD Film','Audio Lagu','Dokumentasi Alat'];
  async function prepareImage(file){
    const isHeic=/\.(heic|heif)$/i.test(file.name)||['image/heic','image/heif','image/heic-sequence','image/heif-sequence'].includes(file.type);
    if(!isHeic)return file;
    let jpegBlob;
    try {
      jpegBlob=await heicTo({blob:file,type:'image/jpeg',quality:0.9});
    } catch (error) {
      console.error('HEIC conversion failed:',error);
      throw new Error(`HEIC tidak bisa dibaca oleh decoder. Coba file HEIC asli dari iPhone atau ekspor ulang sebagai JPEG. Detail: ${error?.message||'format tidak didukung'}`);
    }
    if(!(jpegBlob instanceof Blob)||jpegBlob.size===0)throw new Error('Konversi HEIC menghasilkan file kosong.');
    const baseName=file.name.replace(/\.(heic|heif)$/i,'');
    return new File([jpegBlob],`${baseName}.jpg`,{type:'image/jpeg',lastModified:Date.now()});
  }
  function PrivateAudio({media}) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  async function openAudio() {
    setError('');

    const {data, error} = await db.storage
      .from(media.bucket)
      .createSignedUrl(media.path, 300);

    if (error) {
      setError(error.message);
      return;
    }

    setUrl(data.signedUrl);
  }

  return (
    <div>
      <button
        type="button"
        className="outline"
        onClick={openAudio}
      >
        <Lock size={14}/> Buka audio private
      </button>

      {url && <audio controls src={url}/>}
      {error && <p>{error}</p>}
    </div>
  );
}

async function resolveImageUrl(ref) {
  if (!ref || !ref.startsWith('private:')) return ref;

  const {data, error} = await db.storage
    .from('collection-private')
    .createSignedUrl(ref.slice(8), 300);

  if (error) throw error;
  return data.signedUrl;
}

function AdminImage({src, alt = ''}) {
  const [url, setUrl] = useState('');

  useEffect(() => {
    let active = true;
    setUrl('');

    resolveImageUrl(src)
      .then(result => {
        if (active) setUrl(result);
      })
      .catch(console.error);

    return () => { active = false; };
  }, [src]);

  return url
    ? <img src={url} alt={alt}/>
    : <Lock size={20}/>;
}

function imageAlt(altTexts,src,fallback){
  return String(altTexts?.[src] || '').trim() || fallback;
}

function CollectionCitation({item}){
  const [copyStatus,setCopyStatus] = useState('');

  const artist = item.artist || item.metadata?.creator
    || 'Kreator tidak diketahui';

  const title = item.title || item.metadata?.title
    || 'Koleksi tanpa judul';

  const year = item.year || 't.t.';

  const identifier = item.identifier
    || item.metadata?.identifier;

  const citation =
    `${artist}, ${title} (${year}), `+
    `${identifier ? `${identifier}, ` : ''}`+
    `Katro Records.`;

  async function copyCitation(){
    try{
      await navigator.clipboard.writeText(citation);
      setCopyStatus('Sitasi berhasil disalin.');
    }catch{
      setCopyStatus('Silakan salin teks secara manual.');
    }
  }

  return (
  <div className="collection-citation">
    <dt>Cara mengutip</dt>
    <dd>
      <span>{citation}</span>

      <button
        type="button"
        className="citation-copy"
        onClick={copyCitation}
      >
        {copyStatus === 'Sitasi berhasil disalin.'
          ? '✓ Tersalin'
          : 'Salin sitasi'}
      </button>

      <span className="citation-status" role="status">
        {copyStatus}
      </span>
    </dd>
  </div>
);
}

function photoAngle(rotations,src){
  return Number(rotations?.[src]) || 0;
}

function ZoomableImage({src, alt, photos=[src], index=0, title='', rotations={}, altTexts={}}) {
  const dialogRef = useRef(null);
  const viewportRef = useRef(null);
  const pointers = useRef(new Map());
  const swipeStart = useRef(null);

  const [photoRatio,setPhotoRatio] = useState(1);
  const [activeIndex,setActiveIndex] = useState(index);
  const [view,setView] = useState({scale:1,x:0,y:0});

  const activeSrc = photos[activeIndex] || src;
  const activeRotation = photoAngle(rotations,activeSrc);
  const originalRotation = photoAngle(rotations,src);
  const activeAlt = imageAlt(
  altTexts,
  activeSrc,
  title ? `${title} - foto ${activeIndex+1}` : alt
);

  const clamp = n => Math.max(1,Math.min(8,n));

function limitPan(scale,x,y){
  const el = viewportRef.current;

  if(!el || scale<=1){
    return {scale,x:0,y:0};
  }

  const w = el.clientWidth;
  const h = el.clientHeight;
  const img = el.querySelector('img');

  const ratio = img?.naturalHeight
    ? (img.dataset.sideways==='true'
    ? img.naturalHeight/img.naturalWidth
    : img.naturalWidth/img.naturalHeight)
    : w/h;

  const imageWidth = Math.min(w,h*ratio);
  const imageHeight = Math.min(h,w/ratio);

  const maxX = Math.max(0,(imageWidth*scale-w)/2);
  const maxY = Math.max(0,(imageHeight*scale-h)/2);

  return {
    scale,
    x:Math.max(-maxX,Math.min(maxX,x)),
    y:Math.max(-maxY,Math.min(maxY,y))
  };
}

  function reset(){
    pointers.current.clear();
    swipeStart.current = null;
    setView({scale:1,x:0,y:0});
  }

  function changePhoto(direction){
    const next = activeIndex + direction;

    if(next<0 || next>=photos.length) return;

    reset();
    setActiveIndex(next);
  }

  function zoomAt(factor,px=0,py=0,dx=0,dy=0){
    setView(v=>{
      const scale = clamp(v.scale*factor);

      if(scale===1){
        return {scale:1,x:0,y:0};
      }

      const ratio = scale/v.scale;

      return limitPan(
  scale,
  px-(px-v.x)*ratio+dx,
  py-(py-v.y)*ratio+dy
);
    });
  }

  useEffect(()=>{
    const el = viewportRef.current;
    if(!el) return;

    function wheel(e){
      e.preventDefault();

      const rect = el.getBoundingClientRect();
      const px = e.clientX-rect.left-rect.width/2;
      const py = e.clientY-rect.top-rect.height/2;

      const delta = e.deltaY *
        (e.deltaMode===1 ? 16 :
         e.deltaMode===2 ? rect.height : 1);

      zoomAt(Math.exp(-delta*0.002),px,py);
    }

    el.addEventListener('wheel',wheel,{passive:false});

    return ()=>el.removeEventListener('wheel',wheel);
  },[]);

  function pointerDown(e){
    if(e.pointerType==='mouse' && e.button!==0) return;

    e.currentTarget.setPointerCapture(e.pointerId);

    pointers.current.set(e.pointerId,{
      x:e.clientX,
      y:e.clientY
    });

    if(pointers.current.size===1 &&
       view.scale===1 &&
       e.pointerType==='touch'){
      swipeStart.current = {
        x:e.clientX,
        y:e.clientY
      };
    }else{
      swipeStart.current = null;
    }
  }

  function pointerMove(e){
    const map = pointers.current;
    const old = map.get(e.pointerId);

    if(!old) return;

    const next = {x:e.clientX,y:e.clientY};
    const dx = next.x-old.x;
    const dy = next.y-old.y;

    if(map.size===1){
      setView(v=>v.scale>1
  ? limitPan(v.scale,v.x+dx,v.y+dy)
  : v
);
    }

    if(map.size===2){
      swipeStart.current = null;

      const other = [...map.entries()]
        .find(([id])=>id!==e.pointerId)?.[1];

      if(other){
        const before = Math.hypot(
          old.x-other.x,old.y-other.y
        );

        const after = Math.hypot(
          next.x-other.x,next.y-other.y
        );

        const rect = e.currentTarget.getBoundingClientRect();

        const px = (old.x+other.x)/2
          -rect.left-rect.width/2;

        const py = (old.y+other.y)/2
          -rect.top-rect.height/2;

        if(before>0){
          zoomAt(after/before,px,py,dx/2,dy/2);
        }
      }
    }

    map.set(e.pointerId,next);
  }

  function pointerUp(e){
    const start = swipeStart.current;

    if(start && view.scale===1){
      const dx = e.clientX-start.x;
      const dy = e.clientY-start.y;

      if(Math.abs(dx)>60 &&
         Math.abs(dx)>Math.abs(dy)*1.5){
        changePhoto(dx<0 ? 1 : -1);
      }
    }

    pointers.current.delete(e.pointerId);
    swipeStart.current = null;
  }

  function pointerCancel(e){
    pointers.current.delete(e.pointerId);
    swipeStart.current = null;
  }

  return (
    <>
      <button
        type="button"
        className="katro-zoom-trigger"
        aria-label={'Perbesar '+alt}
        onClick={()=>{
          reset();
          setActiveIndex(index);
          dialogRef.current?.showModal();
        }}
      >
        <img
  src={src}
  alt={alt}
  data-sideways={originalRotation%180!==0}
  style={{
    transform:`translate(-50%,-50%) rotate(${originalRotation}deg)`
  }}
/>
        <div className="katro-zoom-hint">
          <Search size={18}/>
        </div>
      </button>

      <dialog
        ref={dialogRef}
        className="katro-zoom-dialog"
        aria-label={'Penampil '+activeAlt}
        onClose={reset}
onClick={e=>{
  if(e.target===e.currentTarget){
    e.stopPropagation();
    dialogRef.current?.close();
  }
}}
        onKeyDown={e=>{
          if(e.key==='ArrowLeft'){
            e.preventDefault();
            changePhoto(-1);
          }

          if(e.key==='ArrowRight'){
            e.preventDefault();
            changePhoto(1);
          }
        }}
      >
        <button
          type="button"
          className="katro-zoom-close"
          aria-label="Tutup gambar"
          onClick={()=>dialogRef.current?.close()}
        >
          <X size={24}/>
        </button>

        {photos.length>1 && (
          <>
            <button
              type="button"
              className="katro-lightbox-arrow katro-lightbox-prev"
              aria-label="Foto sebelumnya"
              disabled={activeIndex===0}
              onClick={()=>changePhoto(-1)}
            >
              <ChevronLeft size={26}/>
            </button>

            <button
              type="button"
              className="katro-lightbox-arrow katro-lightbox-next"
              aria-label="Foto berikutnya"
              disabled={activeIndex===photos.length-1}
              onClick={()=>changePhoto(1)}
            >
              <ChevronLeft size={26}/>
            </button>
          </>
        )}

        <div
          ref={viewportRef}
          className="katro-zoom-viewport"
          style={{'--photo-ratio':photoRatio}}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
          onPointerCancel={pointerCancel}
          onLostPointerCapture={pointerCancel}
        >
          <img
            key={`${activeSrc}-${activeRotation}`}
src={activeSrc}
data-sideways={activeRotation%180!==0}
            alt={activeAlt}
            draggable={false}
            onLoad={e=>{
              const img = e.currentTarget;

              if(img.naturalHeight){
  setPhotoRatio(
    activeRotation%180!==0
      ? img.naturalHeight/img.naturalWidth
      : img.naturalWidth/img.naturalHeight
  );
}
            }}
            style={{
              transform:
                `translate(-50%,-50%) translate(${view.x}px,${view.y}px) scale(${view.scale}) rotate(${activeRotation}deg)`
            }}
          />
        </div>

        <div className="katro-lightbox-counter">
          {String(activeIndex+1).padStart(2,'0')}
          {' / '}
          {String(photos.length).padStart(2,'0')}
        </div>

        <div className="katro-zoom-controls">
          <button
            type="button"
            aria-label="Perkecil gambar"
            disabled={view.scale<=1}
            onClick={()=>zoomAt(1/1.2)}
          >
            −
          </button>

          <output>
            {Math.round(view.scale*100)}%
          </output>

          <button
            type="button"
            aria-label="Perbesar gambar"
            disabled={view.scale>=8}
            onClick={()=>zoomAt(1.2)}
          >
            +
          </button>

          <button type="button" onClick={reset}>
            Reset
          </button>
        </div>

        <p className="katro-zoom-instruction">
          <span className="zoom-desktop-hint">
            Scroll untuk zoom · Tarik untuk menggeser
          </span>

          <span className="zoom-mobile-hint">
            Pinch untuk zoom · Swipe untuk berpindah foto
          </span>
        </p>
      </dialog>
    </>
  );
}

function App(){const galleryRef=useRef(null);const[items,setItems]=useState([]),[loading,setLoading]=useState(true),[category,setCategory]=useState('Semua'),[query,setQuery]=useState(''),[selected,setSelected]=useState(null),[page,setPage]=useState(
  /^\/admin\/?$/.test(window.location.pathname)
    ? 'admin'
    : 'home'
),[mobile,setMobile]=useState(false),[session,setSession]=useState(null),[adminItems,setAdminItems]=useState([]),[editing,setEditing]=useState(null),[notice,setNotice]=useState(''),[saving,setSaving]=useState(false),[saveStep,setSaveStep]=useState(''),[photoOrder,setPhotoOrder]=useState([]),[dragIndex,setDragIndex]=useState(null),[filterOpen,setFilterOpen]=useState(false),[genreFilter,setGenreFilter]=useState('Semua'),[yearFrom,setYearFrom]=useState(''),[yearTo,setYearTo]=useState(''),[formCategory,setFormCategory]=useState('Vinyl');
  const [adminUserId,setAdminUserId]=useState(null);
  const [authReady,setAuthReady]=useState(false);
  const isAdmin=!!session && adminUserId===session.user.id;
  const [archiveStatus,setArchiveStatus]=useState('');
  const loadSequence=useRef(0);

  async function load(){
    const sequence=++loadSequence.current;
    setLoading(true);
    let timer;
    const controller=new AbortController();
    try {
      if(!db) throw new Error('Supabase belum terhubung');
      const result=await Promise.race([
        db.from('collections').select('*').order('category').order('title')
          .abortSignal(controller.signal),
        new Promise((_,reject)=>{
          timer=setTimeout(()=>{
            controller.abort();
            reject(new Error('Waktu akses Supabase habis'));
          },8000);
        })
      ]);
      if(result.error) throw result.error;
      if(sequence!==loadSequence.current) return;
      setAdminItems(result.data || []);
      setItems(exhibitionOnly(result.data || []));
      setArchiveStatus('');
    } catch(error) {
      console.warn('Akses arsip utama gagal:',error);
      if(sequence!==loadSequence.current) return;
      setAdminItems([]);
      try {
        const response=await fetch('/catalog-fallback.json',{cache:'no-cache'});
        if(!response.ok) throw new Error('Katalog cadangan tidak tersedia');
        const data=await response.json();
        if(!Array.isArray(data)) throw new Error('Format katalog cadangan tidak valid');
        if(sequence!==loadSequence.current) return;
        setItems(exhibitionOnly(data));
        setArchiveStatus('snapshot');
      } catch(fallbackError) {
        console.error(fallbackError);
        if(sequence!==loadSequence.current) return;
        setItems([]);
        setArchiveStatus('unavailable');
      }
    } finally {
      clearTimeout(timer);
      if(sequence===loadSequence.current) setLoading(false);
    }
  }

  // Public archive loading must not wait for the authentication service.
  useEffect(()=>{load();},[]);
  useEffect(()=>{
  if(!db){
    setAuthReady(true);
    return;
  }

  const {data:{subscription}} = db.auth.onAuthStateChange((_e,s)=>{
    setSession(s);
    setAuthReady(true);
  });

  return ()=>subscription.unsubscribe();
},[]);

useEffect(()=>{
  if(!authReady) return;

  let active=true;

  async function checkAccess(){
    setAdminUserId(null);
    setAdminItems([]);
    setEditing(null);
    setPhotoOrder([]);

    if(db && session){
      const {data,error}=await db.rpc('is_archive_admin');

      if(!active) return;

      if(!error && data===true){
        setAdminUserId(session.user.id);
      }else{
        setNotice('Akun ini tidak memiliki akses Admin.');
      }
    }

    if(active && session) await load();
  }

  checkAccess();

  return ()=>{active=false;};
},[authReady,session?.user?.id]);
  const yearOf=(value)=>{const match=String(value||'').match(/\d{4}/);return match?Number(match[0]):null;};
  const yearScopeItems=items.filter(x=>(category==='Semua'||x.category===category)&&(genreFilter==='Semua'||x.genre===genreFilter));
  const availableYears=yearScopeItems.map(x=>yearOf(x.year||x.metadata?.date)).filter(y=>y!==null);
  const hasYearData=availableYears.length>0;
  const minAvailableYear=hasYearData?Math.min(...availableYears):0;
  const maxAvailableYear=hasYearData?Math.max(...availableYears):0;
  const selectedYearFrom=hasYearData?(yearFrom?Number(yearFrom):minAvailableYear):0;
  const selectedYearTo=hasYearData?(yearTo?Number(yearTo):maxAvailableYear):0;
  const yearSpan=Math.max(1,maxAvailableYear-minAvailableYear);
  const rangeStartPercent=hasYearData?((selectedYearFrom-minAvailableYear)/yearSpan)*100:0;
  const rangeEndPercent=hasYearData?((selectedYearTo-minAvailableYear)/yearSpan)*100:100;
  const genres=Array.from(new Set(items.map(x=>String(x.genre||'').trim()).filter(Boolean))).sort((a,b)=>a.localeCompare(b,'id'));
  const filtered=useMemo(()=>items.filter(x=>{
  const normalize = value => String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g,' ')
    .trim();

  const text = normalize([
    x.title,
    x.artist,
    x.genre,
    x.label,
    x.category,
    x.description,
    x.identifier,
    x.metadata?.content_description,
    x.metadata?.description,
    x.metadata?.subject,
    tracklistText(x)
  ].join(' '));

  const y=yearOf(x.year||x.metadata?.date);

  return (category==='Semua'||x.category===category)
    && (genreFilter==='Semua'||x.genre===genreFilter)
    && (!yearFrom||(y!==null&&y>=Number(yearFrom)))
    && (!yearTo||(y!==null&&y<=Number(yearTo)))
    && text.includes(normalize(query));

}),[items,category,genreFilter,yearFrom,yearTo,query]);(()=>items.filter(x=>{
    const text=`${x.title} ${x.artist||''} ${x.genre||''} ${x.label||''} ${x.metadata?.content_description||''} ${x.metadata?.subject||''} ${x.identifier||''}${x.metadata?.ocr_text||''}`.toLowerCase();
    const y=yearOf(x.year||x.metadata?.date);
    return (category==='Semua'||x.category===category)
      && (genreFilter==='Semua'||x.genre===genreFilter)
      && (!yearFrom||(y!==null&&y>=Number(yearFrom)))
      && (!yearTo||(y!==null&&y<=Number(yearTo)))
      && (text+' '+String(x.metadata?.ocr_text||'').toLowerCase())
      .replace(/\s+/g,' ')
      .includes(query.toLowerCase().trim().replace(/\s+/g,' '));
  }),[items,category,genreFilter,yearFrom,yearTo,query]);
  useEffect(()=>{
  if(page!=='admin' || !editing) return;

  const frame = requestAnimationFrame(()=>{
    document
      .querySelector('.admin-page .edit-form')
      ?.scrollIntoView({
        behavior:'instant',
        block:'start'
      });
  });

  return ()=>cancelAnimationFrame(frame);
},[editing,page]);

function resetFilters(){setCategory('Semua');setGenreFilter('Semua');setYearFrom('');setYearTo('');setQuery('');}

  const counts=useMemo(()=>Object.fromEntries(categories.slice(1).map(c=>[c,items.filter(x=>x.category===c).length])),[items]);
  function go(p){
  window.history.replaceState(
    null, '', p==='admin' ? '/admin' : '/'
  );
  setPage(p);
  setSelected(null);
  window.scrollTo(0,0);
  setMobile(false);
}
  async function login(e){e.preventDefault();if(!db){setNotice('Hubungkan Supabase terlebih dahulu. Lihat README.');return}const fd=new FormData(e.currentTarget);const{error}=await db.auth.signInWithPassword({email:fd.get('email'),password:fd.get('password')});setNotice(error?.message||'');}

  async function saveItem(e) {
    e.preventDefault();
    if (!db) { setNotice('Hubungkan Supabase terlebih dahulu.'); return; }
    if (saving) return;
    let ocrWorker = null;
    setSaving(true); setNotice('');
    try {
      const fd = new FormData(e.currentTarget);
const reprocessOcr = fd.get('reprocess_ocr') === 'on';
      const read = (name) => String(fd.get(name) || '').trim();
      const row = {
        title: read('title'), artist: read('artist'), category: read('category'),
        genre: read('genre'), year: read('year'), label: read('label'),
        condition: read('condition'), description: read('description'),
        identifier: read('identifier') || null,
        metadata: {
          ...(editing?.metadata || {}),
          identifier: read('identifier'),
          content_description: read('content_description'),
          title: read('title'),
          creator: read('artist'),
          contributor: read('dc_contributor'),
          subject: read('dc_subject'),
          type: read('dc_type'),
          format: read('dc_format'),
          language: read('dc_language'),
          date: read('dc_date'),
          publisher: read('dc_publisher'),
          description: read('dc_description'),
          source: read('dc_source'),
          relation: read('dc_relation'),
          coverage: read('dc_coverage'),
          rights: read('dc_rights'),
          media: editing?.metadata?.media || null,
          ocr_tracklist: fd.has('ocr_tracklist')
  ? read('ocr_tracklist')
  : (editing?.metadata?.ocr_tracklist || ''),

ocr_text: reprocessOcr ? '' : (editing?.metadata?.ocr_text || '')
        },
        images: []
      };
      const mediaFile = fd.get('media_file');
      const hasMediaFile = mediaFile instanceof File && mediaFile.size > 0;
      const expectedMediaKind = row.category === 'Audio Lagu' ? 'audio' : row.category === 'Dokumentasi Alat' ? 'video' : null;
      if (hasMediaFile) {
        if (!expectedMediaKind) throw new Error('File audio/video hanya bisa ditambahkan pada kategori Audio Lagu atau Dokumentasi Alat.');
        if (!mediaFile.type.startsWith(`${expectedMediaKind}/`)) {
          throw new Error(expectedMediaKind === 'audio' ? 'Untuk kategori Audio Lagu, pilih file audio (MP3, WAV, M4A, FLAC, atau format audio lain).' : 'Untuk kategori Dokumentasi Alat, pilih file video (MP4, MOV, WEBM, atau format video lain).');
        }
        setSaveStep('Mengunggah file media...');
        const safeMediaName = mediaFile.name.replace(/[^a-z0-9._-]/gi, '-');
        const mediaPath = `media/${Date.now()}-${safeMediaName}`;
        const mediaBucket = expectedMediaKind === 'audio'
          ? 'collection-private'
          : 'collection-images';

const { error: mediaUploadError } = await db.storage.from(mediaBucket).upload(mediaPath, mediaFile, {
          upsert: false,
          contentType: mediaFile.type || 'application/octet-stream'
        });
        if (mediaUploadError) throw mediaUploadError;
        const mediaPublicData = mediaBucket === 'collection-images'
          ? db.storage.from(mediaBucket).getPublicUrl(mediaPath).data
          : null;
        row.metadata.media = {
          url: mediaPublicData?.publicUrl || null,
          bucket: mediaBucket,
          path: mediaPath,
          filename: mediaFile.name,
          mime_type: mediaFile.type,
          size: mediaFile.size,
          kind: expectedMediaKind
        };
      }
      const previousMediaUrl = editing?.metadata?.media?.url || null;
      // Urutan photoOrder adalah urutan final: foto lama dan foto baru.
      const ordered = photoOrder;
      row.images = [];
      let uploadIndex = 0;
      for (const [index, photo] of ordered.entries()) {
        if (photo.kind === 'existing') {
  if (reprocessOcr) {
    setSaveStep(`Membaca ulang OCR foto lama ${index + 1}...`);

    const imageResponse = await fetch(await resolveImageUrl(photo.url), {
  method: 'GET',
  cache: 'no-store'
});
    if (!imageResponse.ok) {
      throw new Error('Foto lama tidak bisa diakses untuk OCR.');
    }

    const imageBlob = await imageResponse.blob();
    if (!imageBlob.size) {
      throw new Error('Foto lama kosong atau gagal dimuat.');
    }

    const imageFile = new File(
      [imageBlob],
      `foto-lama-${index}.jpg`,
      { type: imageBlob.type || 'image/jpeg' }
    );

    if (!ocrWorker) {
      ocrWorker = await createWorker('ind+eng');
    }

    const ocrResult = await ocrWorker.recognize(imageFile);

    row.metadata.ocr_text = [
      row.metadata.ocr_text || '',
      ocrResult.data.text || ''
    ].filter(Boolean).join('\n');
  }

  row.images.push(photo.url);
  continue;
}
        uploadIndex++;
        setSaveStep(`Mengonversi foto ${uploadIndex} dari ${ordered.filter(x=>x.kind==='new').length}...`);
        const file = await prepareImage(photo.file);

if (!ocrWorker) {
  ocrWorker = await createWorker('ind+eng');
}

const ocrResult = await ocrWorker.recognize(file);
row.metadata.ocr_text = [
  row.metadata.ocr_text || '',
  ocrResult.data.text || ''
].filter(Boolean).join('\n');
        setSaveStep(`Mengunggah foto ${uploadIndex} dari ${ordered.filter(x=>x.kind==='new').length}...`);
        const safeName = file.name.replace(/[^a-z0-9.]/gi, '-');
        const path = `${Date.now()}-${index}-${safeName}`;
        const photoBucket =
  row.category === 'Audio Lagu' ||
  row.identifier === 'KUR-KST-0010' ||
  [43, 72, 73].includes(Number(editing?.id))
    ? 'collection-private'
    : 'collection-images';

const { error: uploadError } = await db.storage
  .from(photoBucket)
  .upload(path, file, {
    upsert: false,
    contentType: file.type || 'image/jpeg'
  });
        if (uploadError) throw uploadError;
        if (photoBucket === 'collection-private') {
  row.images.push('private:' + path);
} else {
  const { data } = db.storage
    .from(photoBucket)
    .getPublicUrl(path);

  row.images.push(data.publicUrl);
}
      }
      row.metadata.image_alt_texts = Object.fromEntries(
  ordered.map((photo,index)=>[
    row.images[index],
    String(
      photo.altText ??
      editing?.metadata?.image_alt_texts?.[photo.url] ??
      ''
    ).trim()
  ]).filter(([url,text])=>url && text)
);

setSaveStep('Menyimpan data koleksi...');
      let result;
      if (editing?.id != null) {
        result = await db.from('collections').update(row).eq('id', editing.id).select('id');
        if (!result.error && (!result.data || result.data.length === 0)) throw new Error('Data tidak berubah. Baris koleksi tidak ditemukan atau akses update ditolak.');
      } else {
        result = await db.from('collections').insert(row).select('id');
      }
      if (result.error) throw result.error;
      const currentMediaUrl = row.metadata?.media?.url || null;
      if (previousMediaUrl && previousMediaUrl !== currentMediaUrl) {
        const oldMediaPath = storagePathFromPublicUrl(previousMediaUrl);
        if (oldMediaPath) {
          const { error: oldMediaError } = await db.storage.from('collection-images').remove([oldMediaPath]);
          if (oldMediaError) console.warn('Data media sudah diperbarui, tetapi file media lama belum terhapus:', oldMediaError);
        }
      }
      const removedImages = (editing?.originalImages || []).filter(url => !row.images.includes(url));
      const removedPaths = removedImages.map(storagePathFromPublicUrl).filter(Boolean);
      if (removedPaths.length) {
        const { error: storageError } = await db.storage.from('collection-images').remove(removedPaths);
        if (storageError) console.warn('Data foto sudah diperbarui, tetapi file Storage belum terhapus:', storageError);
      }
      setSaveStep('Memuat ulang arsip...');
      await load();
      setEditing(null); setPhotoOrder([]); setNotice('Koleksi berhasil disimpan.');
    } catch (error) {
      console.error('Gagal menyimpan koleksi:', error);
      setNotice(`Gagal menyimpan: ${error?.message || 'Terjadi kesalahan.'}`);
    } finally {
      if (ocrWorker) await ocrWorker.terminate();
      setSaving(false);
      setSaveStep('');
    }
  }
  function movePhoto(from,to){
    if(from===null||from===to||to<0||to>=photoOrder.length)return;
    setPhotoOrder(current=>{const next=[...current];const [item]=next.splice(from,1);next.splice(to,0,item);return next;});
  }
  
async function removeItem(id){if(!confirm('Hapus koleksi ini?'))return;const{error}=await db.from('collections').delete().eq('id',id);setNotice(error?.message||'Koleksi dihapus.');load()}

function exportCollections(format){
  if(!items.length){
    setNotice('Belum ada data koleksi untuk diekspor.');
    return;
  }

  const date=new Date().toISOString().slice(0,10);
  let content='';
  let mime='';
  let extension='';

  if(format==='json'){
    content=JSON.stringify(
  items.map(x=>{
    const {ocr_text, ...metadata} = x.metadata || {};
    return {...x, metadata};
  }),
  null,
  2
);
    mime='application/json;charset=utf-8';
    extension='json';
  }else{
    const columns=[
      'ID','Judul','Artis','Kategori','Genre','Tahun',
      'Label','Kondisi','Deskripsi','Identifier',
      'Contributor','Subject','Type','Format','Language',
      'Date','Publisher','Content Description',
      'DC Description','Source','Relation','Coverage','Rights',
      'Images','Media',
      'OCR Tracklist',
      'Image Alt Texts','Image Rotations',
      'Media Filename','Media MIME Type',
      'Media Size (Bytes)','Media Kind',
      'Created At'
    ];

    const escapeCSV=(value)=>{
      let text= value===null||value===undefined
        ? ''
        : typeof value==='object'
          ? JSON.stringify(value)
          : String(value);

      if(/^[=+\-@\t\r]/.test(text)) text="'"+text;

      return `"${text.replace(/"/g,'""')}"`;
    };

    const rows=items.map(x=>{
      const m=x.metadata||{};

      return [
        x.id,x.title,x.artist,x.category,x.genre,x.year,
        x.label,x.condition,x.description,
        x.identifier||m.identifier,
        m.contributor,m.subject,m.type,m.format,m.language,
        m.date,m.publisher,m.content_description,
        m.description,m.source,m.relation,m.coverage,m.rights,
        x.images,m.media,
        m.ocr_tracklist || '',
        m.image_alt_texts || {},
        m.image_rotations || {},
        m.media?.filename || '',
        m.media?.mime_type || '',
        m.media?.size ?? '',
        m.media?.kind || '',
        x.created_at
      ];
    });

    content='\uFEFF'+[
      columns.map(escapeCSV).join(','),
      ...rows.map(row=>row.map(escapeCSV).join(','))
    ].join('\r\n');

    mime='text/csv;charset=utf-8';
    extension='csv';
  }

  const blob=new Blob([content],{type:mime});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');

  link.href=url;
  link.download=`katro-records-archive-${date}.${extension}`;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
  const imagesFor=x=>Array.isArray(x.images)?x.images.filter(Boolean):(x.images?[x.images]:[]);const imageFor=x=>imagesFor(x)[0]||'';
  function storagePathFromPublicUrl(url){const marker='/storage/v1/object/public/collection-images/';const index=url.indexOf(marker);return index<0?null:decodeURIComponent(url.slice(index+marker.length));}
  return <><header className="topbar"><button className="brand" onClick={()=>go('home')}><img src="/katro-logo-hd.webp" alt="Katro Records" className="katro-nav-logo"/><span>KATRO <i>RECORDS</i><small>INDEPENDENT MUSIC ARCHIVE</small></span></button><nav>
  <button onClick={()=>go('home')}>Beranda</button>
  <button onClick={()=>go('archive')}>Arsip</button><button onClick={()=>go('timeline')}>Timeline</button>
  <button onClick={()=>go('about')}>Tentang</button>
  <button onClick={()=>go('curation')}>Tentang Kurasi</button>
</nav><div className="nav-right"></div></header>
  {page!=='admin' && archiveStatus==='unavailable' && <div role="status" style={{padding:'12px 24px',background:'#eee5d2',color:'#30291f',fontSize:'14px',lineHeight:1.5}}>
    {archiveStatus==='snapshot'
      ? 'Mode arsip cadangan — metadata berdasarkan ekspor 6 Desember 2026. Sebagian foto, daftar lagu OCR, dan video belum tersedia sementara layanan utama dalam pemulihan.'
      : 'Arsip sementara tidak dapat dimuat. Silakan coba kembali nanti.'}
  </div>}

  {page==='home'&&<><section className="hero"><div className="hero-index"><span>INDEPENDENT RECORD STORE</span><span>JAKARTA / INDONESIA</span></div><div className="hero-copy"><div className="eyebrow"><span/> AN ARCHIVE OF PHYSICAL SOUND</div><h1>KEEP THE<br/><em>RECORD</em><br/>SPINNING<span className="period">.</span></h1><p>Kaset, piringan hitam, dan rilisan yang menyimpan cerita. Sebagian koleksi Katro Records, dicatat dan dirawat dalam satu arsip digital.</p><button className="primary" onClick={()=>go('archive')}>MASUK KE ARSIP <ArrowUpRight size={17}/></button><div className="hero-foot">EST. ONLINE 2019 <span>／</span> STORE SINCE 2023</div></div><div className="hero-art"><div className="hero-record"><div className="record-label katro-record-logo"><img src="/katro-logo-hd.webp" alt="Katro Records"/></div></div><div className="hero-sleeve"><b className="sleeve-katro">KATRO</b>
<i className="sleeve-records">RECORDS</i><small>SELECTED<br/>SOUNDS<br/>VOL. 01</small></div><div className="hero-caption">FIG. 01 — THE OBJECT IS PART OF THE SOUND</div></div><div className="hero-bottomline"><span>01 / 05 FORMATS</span><span>VINYL · CASSETTE · VCD</span><span>SCROLL TO EXPLORE ↓</span></div></section>
<section className="exhibition-purpose">
  <div className="purpose-heading">
    <span>ABOUT THIS EXHIBITION</span>
    <h2>Tujuan <em>Website.</em></h2>
  </div>

  <div className="purpose-content">
    <p>
      Website arsip digital Katro Records bertujuan memperkenalkan,
      mendokumentasikan, dan menjaga informasi mengenai koleksi musik
      fisik agar dapat diakses oleh publik.
    </p>
  </div>
</section>
<section className="editorial-pick"><div className="pick-heading"><span>FROM THE SHELVES / 001</span><b>OBJECTS WITH<br/>A PAST.</b><p>Setiap media punya bentuk, tekstur, dan cara dengarnya sendiri.</p><button className="text-link" onClick={()=>go('archive')}>BROWSE ALL OBJECTS <ArrowUpRight size={15}/></button></div><div className="pick-images">{items.slice(0,3).map((x,i)=><button key={x.id} className={'pick-item pick-'+i} onClick={()=>setSelected(x)}>{imageFor(x)?<img
  src={imageFor(x)}
  loading="lazy"
  alt={imageAlt(
  x.metadata?.image_alt_texts,
  imageFor(x),
  `Foto koleksi ${x.title}`
)}
  style={{
    rotate:`${photoAngle(x.metadata?.image_rotations,imageFor(x))}deg`
  }}
/>:<div className="pick-no-cover"><img src="/logo.webp" alt="Katro Records"/></div>}<span>0{i+1} / {x.category}</span><b>{x.title}</b></button>)}</div></section><section className="section"><div className="section-head"><div><div className="eyebrow">BROWSE THE COLLECTION</div><h2>Explore the <em>formats.</em></h2></div><button className="text-link" onClick={()=>go('archive')}>Lihat semua arsip <ArrowUpRight size={16}/></button></div><div className="format-grid">{[{n:'01',t:'Vinyl',d:'Piringan hitam',c:counts.Vinyl||0},{n:'02',t:'Kaset Pita',d:'Magnetic tape',c:counts['Kaset Pita']||0},{n:'03',t:'VCD Lagu',d:'Music video collection',c:counts['VCD Lagu']||0},{n:'04',t:'VCD Film',d:'Film on disc',c:counts['VCD Film']||0},{n:'05',t:'Dokumentasi Alat',d:'Audio equipment',c:counts['Dokumentasi Alat']||0}].map(a=><button className="format-card" key={a.t} onClick={()=>{setCategory(a.t);go('archive')}}><span>{a.n} / FORMAT</span><h3>{a.t}</h3><p>{a.d}</p><b>{a.c} <small>ITEM</small></b><ArrowUpRight className="format-arrow"/></button>)}</div></section><section className="quote-band"><span>“</span><p>Setiap rilisan punya cerita, setiap suara menyimpan ingatan.</p><small>— KATRO RECORDS</small></section></>}
  {page==='timeline'&&<KatroTimeline items={items} imageFor={imageFor} onSelect={setSelected} loading={loading}/>}
  {page==='archive'&&<section className="section archive-page"><div className="eyebrow">THE COLLECTION DATABASE</div><h1 className="page-title">Digital <em>Archive.</em></h1><p className="muted">Temukan rilisan fisik yang terdokumentasi di Katro Records.</p><div className="archive-tools"><div className="searchbox"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari judul, artis, genre, atau kode arsip..."/></div><button className={`filter-toggle ${filterOpen?'active':''}`} onClick={()=>setFilterOpen(v=>!v)} aria-expanded={filterOpen}><SlidersHorizontal size={16}/> Filter</button><div className="export-buttons"><button className="filter-toggle" onClick={()=>exportCollections('csv')}><Archive size={16}/> CSV</button><button className="filter-toggle" onClick={()=>exportCollections('json')}><Archive size={16}/> JSON</button></div><span>{filtered.length} koleksi ditemukan</span></div>{filterOpen&&<div className="archive-filter-panel"><div className="archive-filter-head"><b>Filter koleksi</b><button type="button" className="filter-reset" onClick={resetFilters}>Reset filter</button></div><div className="archive-filter-fields"><label>Kategori<select value={category} onChange={e=>{setCategory(e.target.value);setYearFrom("");setYearTo("");}}>{categories.filter(c=>c!=='Audio Lagu').map(c=><option key={c} value={c}>{c}</option>)}</select></label><label>Genre<select value={genreFilter} onChange={e=>setGenreFilter(e.target.value)}><option value="Semua">Semua genre</option>{genres.map(g=><option key={g} value={g}>{g}</option>)}</select></label><div className="year-filter"><b>Tahun rilis</b><div className="year-filter-values"><span>{hasYearData?(yearFrom||minAvailableYear):"—"}</span><span>{hasYearData?(yearTo||maxAvailableYear):"—"}</span></div>{hasYearData?<><div className="year-range-inputs" style={{'--range-start':`${rangeStartPercent}%`,'--range-end':`${rangeEndPercent}%`}}><input aria-label="Tahun minimum" type="range" min={minAvailableYear} max={maxAvailableYear} value={selectedYearFrom} disabled={minAvailableYear===maxAvailableYear} onChange={e=>{const v=Number(e.target.value);setYearFrom(String(v));if(v>selectedYearTo)setYearTo(String(v));}}/><input aria-label="Tahun maksimum" type="range" min={minAvailableYear} max={maxAvailableYear} value={selectedYearTo} disabled={minAvailableYear===maxAvailableYear} onChange={e=>{const v=Number(e.target.value);setYearTo(String(v));if(v<selectedYearFrom)setYearFrom(String(v));}}/></div><small className="muted">{minAvailableYear===maxAvailableYear?'Hanya tersedia satu tahun rilis untuk pilihan ini.':'Geser kedua penanda untuk menentukan rentang tahun.'}</small></>:<small className="muted year-empty">Belum ada data tahun rilis untuk kategori dan genre ini.</small>}</div></div></div>}<div className="filters">{categories.filter(c=>c!=='Audio Lagu').map(c=><button className={category===c?'active':''} onClick={()=>{setCategory(c);setYearFrom("");setYearTo("");}} key={c}>{c}</button>)}</div>{loading?<p>Memuat arsip...</p>:<div className="collection-grid">{filtered.map(x=><button className="collection-card" key={x.id} onClick={()=>setSelected(x)}><div className="cover">{imageFor(x)?<img
  src={imageFor(x)}
  loading="lazy"
  alt={imageAlt(
  x.metadata?.image_alt_texts,
  imageFor(x),
  `Foto koleksi ${x.title}`
)}
  style={{
    rotate:`${photoAngle(x.metadata?.image_rotations,imageFor(x))}deg`
  }}
/>:<div className="no-cover"><img className="default-katro-cover" src="/logo.webp" alt="Katro Records"/><span>KATRO RECORDS</span></div>}<span className="format-tag">{x.category}</span></div><div className="card-info"><h3>{x.title}</h3><p>{x.artist||'Artis belum dicatat'}</p>{x.metadata?.content_description&&<p className="card-description">{x.metadata.content_description}</p>}<TracklistSnippet item={x} query={query}/>

<small>{x.genre||'Genre belum dicatat'}</small></div></button>)}</div>}{filtered.length===0&&<div className="empty">Tidak ada koleksi yang cocok dengan pencarian.</div>}</section>}
  {selected&&<div className="modal-back" onClick={()=>setSelected(null)}><div className={`detail-modal${selected.metadata?.media?.url?` has-media${imagesFor(selected).length?' has-photos':' no-photos'}`:''}`} onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setSelected(null)}><X/></button><div className={`detail-image${(['Audio Lagu','Dokumentasi Alat'].includes(selected.category)&&selected.metadata?.media?.url)?' media-cover-hidden':''}`}>{imagesFor(selected).length?<><div className="detail-gallery-track" ref={galleryRef}>{imagesFor(selected).map((src,i)=><div className="detail-gallery-slide" key={`${src}-${i}`}><ZoomableImage
  src={src}
  alt={imageAlt(
  selected.metadata?.image_alt_texts,
  src,
  `${selected.title} - foto ${i+1}`
)}
  photos={imagesFor(selected)}
  index={i}
  title={selected.title}
  rotations={selected.metadata?.image_rotations || {}}
altTexts={selected.metadata?.image_alt_texts || {}}
/><span>{String(i+1).padStart(2,'0')} / {String(imagesFor(selected).length).padStart(2,'0')}</span></div>)}</div>{imagesFor(selected).length>1&&<><button className="gallery-arrow gallery-prev" onClick={()=>galleryRef.current?.scrollBy({left:-galleryRef.current.clientWidth,behavior:'smooth'})} aria-label="Foto sebelumnya"><ChevronLeft/></button><button className="gallery-arrow gallery-next" onClick={()=>galleryRef.current?.scrollBy({left:galleryRef.current.clientWidth,behavior:'smooth'})} aria-label="Foto berikutnya"><ChevronLeft/></button></>}</>:<Disc3 size={80}/>}</div>{selected.metadata?.media?.url&&<div className={`detail-media-player${['Audio Lagu','Dokumentasi Alat'].includes(selected.category)?' media-cover-player':''}`}>
{['Audio Lagu','Dokumentasi Alat'].includes(selected.category)&&imageFor(selected)&&<img className="media-cover-background" src={imageFor(selected)} alt="" aria-hidden="true"/>}{selected.metadata.media.kind==='audio'?<audio controls preload="metadata" src={selected.metadata.media.url}/>:<video controls preload="none" playsInline poster={imageFor(selected)||undefined} src={selected.metadata.media.url}/>}<small>{selected.metadata.media.filename||'Media koleksi'}</small></div>}<div className="detail-copy"><div className="eyebrow">{selected.category} / COLLECTION RECORD</div><h2>{selected.title}</h2><h3>{selected.artist||'Artis belum dicatat'}</h3><p>{selected.metadata?.content_description||'Belum ada deskripsi isi koleksi.'}</p><dl>{[['Genre',selected.genre],['Tahun rilis',selected.year],['Label',selected.label],['Kondisi',selected.condition]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v||'Belum tersedia'}</dd></div>)}<CollectionCitation
  key={selected.id}
  item={selected}
/>
</dl>

<TracklistPanel
  key={selected.id}
  item={selected}
  initialQuery={query}
/>

<details className="detail-metadata">
    <summary>
      <span>METADATA ARSIP</span>
      <span>LIHAT DETAIL +</span>
    </summary>
    <div className="detail-metadata-grid">
  {[
    ['Identifier', selected.identifier || selected.metadata?.identifier],
    ['Contributor', selected.metadata?.contributor],
    ['Subject', selected.metadata?.subject],
    ['Type', selected.metadata?.type],
    ['Format', selected.metadata?.format],
    ['Language', selected.metadata?.language],
    ['Date', selected.metadata?.date]
  ].filter(([label, value]) => value && String(value).trim())
    .map(([label, value]) => (
      <div className="detail-metadata-item" key={label}>
        <small>{label}</small>
        <p>{value}</p>
      </div>
    ))}

  <div className="detail-metadata-columns">
    {[
      [
        ['Publisher', selected.metadata?.publisher],
        ['Source', selected.metadata?.source],
        ['Relation', selected.metadata?.relation]
      ],
      [
        ['Description', selected.metadata?.description],
        ['Rights', selected.metadata?.rights],
        ['Coverage', selected.metadata?.coverage]
      ]
    ].map((column, index) => (
      <div className="detail-metadata-stack" key={index}>
        {column.filter(([label, value]) => value && String(value).trim())
          .map(([label, value]) => (
            <div className="detail-metadata-item" key={label}>
              <small>{label}</small>
              <p>{value}</p>
            </div>
          ))}
      </div>
    ))}
  </div>
</div>
  </details>



</div></div></div>}

{page==='about'&&<section className="section about-page">
  <div className="eyebrow">ABOUT THE RECORD STORE</div>
  <h1 className="page-title">More than just<br/><em>a record store.</em></h1>

  <div className="about-columns">
    <p>
      Katro Records berawal dari koleksi musik pribadi yang dikumpulkan oleh dua orang teman. Seiring bertambahnya koleksi, mereka mulai menjual rilisan secara online sekitar tahun 2019 melalui marketplace dan Instagram. Toko fisik Katro Records kemudian dibuka pada tahun 2023.
    </p>
    <p>
      Katro Records merupakan toko musik yang berfokus pada koleksi media musik fisik, seperti vinyl, kaset pita, dan VCD. Setiap koleksi memiliki karakteristik dan cerita tersendiri yang merepresentasikan perjalanan musik serta budaya mendengarkan musik.
    </p>
    <p>
      Arsip digital ini dibuat untuk mendokumentasikan sebagian koleksi fisik Katro Records, memperkenalkan rilisan kepada publik, serta membantu menjaga informasi tentang media musik fisik agar lebih mudah ditemukan dan diakses.
    </p>
  </div>
</section>}

{page==='curation'&&<section className="section curation-page">
  <div className="eyebrow">DIGITAL CURATION / KATRO RECORDS</div>
  <h1 className="page-title">About the <em>Curation.</em></h1>

  <div className="curation-intro">
    <p>Halaman ini menjelaskan pendekatan yang digunakan dalam proses kurasi dan pengelolaan arsip digital Katro Records. Kurasi dilakukan untuk mendokumentasikan koleksi musik fisik serta menjaga informasi yang melekat pada setiap objek.</p>
    <p>Proses kurasi mencakup seleksi koleksi, digitalisasi, pendataan metadata, dan pengelolaan file digital agar koleksi lebih mudah ditemukan dan diakses.</p>
  </div>

  <div className="curation-heading">
    <span>01 / SELECTION METHODOLOGY</span>
    <h2>Metodologi <em>Seleksi.</em></h2>
  </div>
  <div className="curation-content">
    <p>Seleksi dilakukan terhadap koleksi Katro Records yang memiliki nilai dokumentasi dan relevansi dengan tujuan pembentukan arsip digital. Objek yang dipilih mencakup vinyl, kaset pita, VCD lagu, VCD film, dan dokumentasi alat.</p>
    <p>Kriteria seleksi meliputi:</p>
    <ul>
      <li>Relevansi objek dengan ruang lingkup koleksi Katro Records.</li>
      <li>Ketersediaan objek dan izin untuk didokumentasikan.</li>
      <li>Ketersediaan informasi pendukung, seperti judul, artis, tahun, dan label.</li>
      <li>Nilai dokumentasi dan informasi yang dapat diperoleh dari objek.</li>
      <li>Kondisi fisik serta kelayakan objek untuk didokumentasikan.</li>
    </ul>
  </div>

  <div className="curation-heading">
    <span>02 / DIGITIZATION SPECIFICATIONS</span>
    <h2>Spesifikasi <em>Digitalisasi.</em></h2>
  </div>
  <div className="curation-content">
    <p>Digitalisasi dilakukan melalui dokumentasi visual dan penyimpanan file digital sesuai jenis koleksi. Setiap objek direpresentasikan melalui media digital yang relevan.</p>
    <ul>
      <li>Foto koleksi digunakan untuk merekam tampilan fisik objek dan informasi yang tercetak pada kemasannya.</li>
      <li>File audio digunakan untuk mendokumentasikan rekaman suara yang termasuk dalam koleksi.</li>
      <li>Video digunakan untuk mendokumentasikan objek dan kondisi alat musik atau peralatan terkait.</li>
      <li>Informasi digital dilengkapi metadata untuk membantu identifikasi dan penelusuran koleksi.</li>
    </ul>
    <p>File dokumentasi dikelola dalam format digital yang dapat ditampilkan atau diakses melalui website arsip.</p>
  </div>

  <div className="curation-heading">
    <span>03 / PRESERVATION POLICY</span>
    <h2>Kebijakan <em>Preservasi.</em></h2>
  </div>
  <div className="curation-content">
    <p>Preservasi digital dilakukan dengan menjaga file dokumentasi dan metadata agar tetap tersedia serta dapat diakses dalam jangka panjang.</p>
    <ul>
      <li>Menyimpan file digital melalui media penyimpanan yang mendukung akses arsip.</li>
      <li>Mempertahankan keterkaitan antara file dokumentasi dan metadata setiap koleksi.</li>
      <li>Menggunakan penamaan dan pengelompokan data secara teratur.</li>
      <li>Melakukan pemeriksaan file dan akses website secara berkala.</li>
      <li>Mengupayakan salinan cadangan untuk mengurangi risiko kehilangan data.</li>
    </ul>
  </div>

  <div className="curation-heading">
    <span>04 / LIMITATIONS</span>
    <h2>Daftar <em>Keterbatasan.</em></h2>
  </div>
  <div className="curation-content">
    <p>Pengelolaan arsip digital Katro Records masih memiliki sejumlah keterbatasan yang perlu diperhatikan dalam pengembangan dan pemanfaatannya.</p>
    <ul>
      <li>Jumlah koleksi yang didokumentasikan masih merupakan sebagian dari keseluruhan koleksi fisik Katro Records.</li>
      <li>Informasi metadata bergantung pada data yang tersedia dan hasil identifikasi objek.</li>
      <li>Tidak semua objek memiliki dokumentasi visual, audio, atau video yang lengkap.</li>
      <li>Kualitas dokumentasi digital dipengaruhi oleh kondisi objek dan proses pengambilan gambar atau rekaman.</li>
      <li>Akses terhadap file digital bergantung pada ketersediaan website dan layanan penyimpanan yang digunakan.</li>
      <li>Hak cipta dan izin penggunaan konten audio maupun video tetap perlu diperhatikan.</li>
    </ul>
  </div>

  <div className="curation-closing">
    <span>CURATION NOTE</span>
    <p>Arsip digital ini merupakan upaya dokumentasi dan preservasi awal yang dapat terus dikembangkan seiring bertambahnya koleksi dan informasi yang tersedia.</p>
    <button className="text-link" onClick={()=>go('archive')}>JELAJAHI ARSIP <ArrowUpRight size={15}/></button>
  </div>
</section>}
  {page==='admin'&&<section className="section admin-page"><div className="eyebrow">COLLECTION MANAGEMENT</div><h1 className="page-title">Archive <em>Admin.</em></h1>{!isAdmin?<form className="login-card" onSubmit={login}><Lock size={28}/><h2>Admin sign in</h2><p className="muted">Masuk untuk mengelola data koleksi Katro Records.</p><label>Email<input name="email" type="email" required placeholder="admin@email.com"/></label><label>Password<input name="password" type="password" required placeholder="Password"/></label><button className="primary">Masuk <ArrowUpRight size={16}/></button>{!db&&<p className="warning">Supabase belum dikonfigurasi. Ikuti langkah pada README untuk mengaktifkan admin.</p>}{notice&&<p className="notice">{notice}</p>}</form>:<>
<div className="admin-toolbar">
  <p>Login sebagai <b>{session.user.email}</b></p>
  <div>
    
    <button className="outline" onClick={()=>{
      setEditing({});
      setFormCategory('Vinyl');
      setPhotoOrder([]);
      setNotice('');
    }}>
      <Plus size={16}/> Tambah koleksi
    </button>
      <button className="outline" onClick={()=>db.auth.signOut()}>
        <LogOut size={16}/> Keluar
    </button>
  </div>
</div>
{notice&&<p className="notice admin-notice">{notice}</p>}
{!editing&&<KatroBulkImport db={db} prepareImage={prepareImage} onDone={load}/>}
{!editing&&(
  <details className="admin-batch-ocr">
    <summary>OCR koleksi massal</summary>
    <KatroBatchOCR db={db} onDone={load}/>
  </details>
)}
{!editing&&<KatroBulkRotate db={db} items={items} onDone={load}/>}

{!editing&&<KatroBulkAltText db={db} items={items} onDone={load}/>}

{!editing&&<KatroBulkTracklist db={db} items={items} onDone={load}/>}{editing&&<form key={editing.id ?? 'new'} className="edit-form" onSubmit={saveItem}><h2>{editing.id?'Edit koleksi':'Tambah koleksi'}</h2><div className="form-grid"><label>Judul<input name="title" required defaultValue={editing.title}/></label><label>Artis<input name="artist" defaultValue={editing.artist}/></label><label>Kategori<select name="category" value={formCategory} onChange={e=>setFormCategory(e.target.value)}>{categories.slice(1).map(c=><option key={c} value={c}>{c}</option>)}</select></label><label>Genre<input name="genre" defaultValue={editing.genre}/></label><label>Tahun rilis<input name="year" defaultValue={editing.year}/></label><label>Label<input name="label" defaultValue={editing.label}/></label><label>Kondisi<input name="condition" defaultValue={editing.condition}/></label><label>Foto koleksi (bisa pilih beberapa)<input name="photos" type="file" accept="image/*,.heic,.heif" multiple onChange={e=>{const chosen=Array.from(e.target.files||[]).filter(f=>f.size>0);setPhotoOrder(current=>[...current,...chosen.map((file,i)=>({kind:"new",file,preview:URL.createObjectURL(file),key:`new-${Date.now()}-${i}-${file.name}`}))]);e.target.value="";}}/><small className="muted">Pilih beberapa foto. Geser thumbnail di bawah untuk mengatur urutan; foto pertama menjadi cover.</small></label>{editing.id&&photoOrder.some(photo=>photo.kind==='existing')&&<label className="wide ocr-reprocess-option"><span><input type="checkbox" name="reprocess_ocr"/> Proses ulang OCR foto lama</span><small className="muted">Centang untuk membaca ulang seluruh foto yang sudah tersimpan pada koleksi ini.</small></label>}<TracklistEditor
  item={editing}
  category={formCategory}
  photos={photoOrder}
  resolveImageUrl={resolveImageUrl}
  prepareImage={prepareImage}
  saving={saving}
/>

{(formCategory==='Audio Lagu'||formCategory==='Dokumentasi Alat')&&<label className="wide media-upload-field">{formCategory==='Audio Lagu'?'File audio lagu':'Video dokumentasi alat'}<input name="media_file" type="file" accept={formCategory==='Audio Lagu'?'audio/*': 'video/*'} /><small className="muted">{formCategory==='Audio Lagu'?'Pilih file audio seperti MP3, WAV, M4A, atau FLAC.':'Pilih video dokumentasi alat seperti MP4, MOV, atau WEBM.'} File akan disimpan di Supabase Storage.</small>{(editing.metadata?.media?.url||editing.metadata?.media?.path)&&<div className="existing-media-preview"><b>File tersimpan: {editing.metadata.media.filename||'Media koleksi'}</b>{editing.metadata.media.kind==='audio'?(editing.metadata.media.bucket === 'collection-private'
  ? <PrivateAudio key={editing.metadata.media.path} media={editing.metadata.media}/>
  : <audio controls preload="metadata" src={editing.metadata.media.url}/>):<video controls preload="metadata" src={editing.metadata.media.url}/>}<small className="muted">Pilih file baru di atas jika ingin mengganti file ini.</small></div>}</label>}{photoOrder.length>0&&<div className="wide existing-images"><span>Urutan foto — tarik thumbnail untuk mengubah posisi. Foto pertama menjadi cover.</span><div className="sortable-photos">{photoOrder.map((photo,index)=><figure key={photo.key} draggable={!saving} onDragStart={()=>setDragIndex(index)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();movePhoto(dragIndex,index);setDragIndex(null);}} onDragEnd={()=>setDragIndex(null)} className={dragIndex===index?'is-dragging':''}><AdminImage src={photo.kind==='existing'?photo.url:photo.preview} alt={`Foto koleksi ${index+1}`}/><small>{index===0?'COVER':`FOTO ${index+1}`}</small><button type="button" className="outline" disabled={saving} onClick={()=>setPhotoOrder(current=>current.filter((_,i)=>i!==index))}>Hapus foto</button>

<label className="photo-alt-field">
  Alt Text
  <textarea
    rows={3}
    disabled={saving}
    placeholder="Jelaskan isi visual foto..."
    value={
      photo.altText ??
      editing?.metadata?.image_alt_texts?.[photo.url] ??
      ''
    }
    onChange={e=>{
      const value = e.target.value;

      setPhotoOrder(current=>
        current.map((p,i)=>i===index
          ? {...p,altText:value}
          : p
        )
      );
    }}
  />
</label></figure>)}</div></div>}<label className="wide">Deskripsi<textarea name="description" defaultValue={editing.description}/></label></div><details className="metadata-details"><summary>Metadata Dublin Core <span>(lengkapi data arsip)</span></summary><p className="muted">Isi metadata sesuai informasi yang tersedia. Kolom yang belum diketahui boleh dikosongkan dan dilengkapi nanti.</p><div className="form-grid metadata-grid"><label>Identifier / kode arsip<input name="identifier" defaultValue={editing.identifier||''} placeholder="Contoh: KUR-VNY-0001"/></label><label>Contributor<input name="dc_contributor" defaultValue={editing.metadata?.contributor||''}/></label><label>Subject / subjek<input name="dc_subject" defaultValue={editing.metadata?.subject||editing.genre||''}/></label><label>Type<input name="dc_type" defaultValue={editing.metadata?.type||'StillImage'}/></label><label>Format<input name="dc_format" defaultValue={editing.metadata?.format||editing.category||''}/></label><label>Language<input name="dc_language" defaultValue={editing.metadata?.language||''} placeholder="Contoh: ind; eng"/></label><label>Date / tanggal<input name="dc_date" defaultValue={editing.metadata?.date||editing.year||''} placeholder="YYYY-MM-DD atau YYYY"/></label><label>Publisher / penerbit<input name="dc_publisher" defaultValue={editing.metadata?.publisher||editing.label||''}/></label><label className="wide">Deskripsi isi koleksi (ditampilkan di Arsip)<textarea name="content_description" defaultValue={editing.metadata?.content_description||''} placeholder="Jelaskan album, isi kaset/VCD/vinyl, atau lagu-lagu yang terdapat di dalamnya"/></label><label className="wide">Description Dublin Core<textarea name="dc_description" defaultValue={editing.metadata?.description||''} placeholder="Deskripsi objek sesuai metadata Dublin Core"/></label><label className="wide">Source / sumber<input name="dc_source" defaultValue={editing.metadata?.source||''}/></label><label className="wide">Relation / relasi<input name="dc_relation" defaultValue={editing.metadata?.relation||''}/></label><label>Coverage / cakupan<input name="dc_coverage" defaultValue={editing.metadata?.coverage||''}/></label><label>Rights / hak cipta<input name="dc_rights" defaultValue={editing.metadata?.rights||''}/></label></div></details><div className="form-actions"><button type="button" className="outline" onClick={()=>{setEditing(null);setFormCategory('Vinyl');setPhotoOrder([]);}}>Batal</button><button type="submit" className="primary" disabled={saving}>{saving?"Menyimpan...":"Simpan koleksi"}</button></div>{saving&&<div className="save-progress" role="status"><span className="save-spinner"/><div><b>{saveStep||"Sedang menyimpan..."}</b><small>Jangan tutup halaman sampai proses selesai.</small></div></div>}</form>}<div className="admin-list">{adminItems.map(x=><div className="admin-row" key={x.id}><div className="admin-thumb">{imageFor(x)&&<AdminImage src={imageFor(x)}/>}</div><div><b>{x.title}</b><small>{x.category} · {x.artist||'Artis belum dicatat'}</small></div><button onClick={()=>{const imgs=imagesFor(x);setEditing({...x,images:imgs,originalImages:imgs});setFormCategory(x.category||'Vinyl');setPhotoOrder(imgs.map((url,i)=>({kind:'existing',url,key:`old-${x.id}-${i}`})));setNotice('');}}><Edit3 size={16}/></button><button onClick={()=>removeItem(x.id)}><Trash2 size={16}/></button></div>)}</div></>}</section>}
  <footer><div className="footer-brand">KATRO <i>RECORDS</i></div><p>Preserving physical music, one record at a time.</p><span>© 2026 KATRO RECORDS DIGITAL ARCHIVE</span></footer></>}
  createRoot(document.getElementById('root')).render(<App/>);
