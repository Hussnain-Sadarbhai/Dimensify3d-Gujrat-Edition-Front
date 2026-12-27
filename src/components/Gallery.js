import React, { useEffect, useState, useRef, useMemo, useCallback } from 'react';
import {
  Loader2, ChevronDown, X, FolderOpen, ZoomIn,
  ChevronLeft, ChevronRight, Filter, RefreshCw, Layers,
} from 'lucide-react';
import API_BASE_URL from './apiConfig';

const CATEGORIES = [
  'Industrial Workflow Models',
  'Mechanical Miniatures',
  'Architectural Scale Models',
  'Product Prototypes',
  'Custom Engineering Projects',
  'Production & Batch Manufacturing',
];

const ALL = 'All';
const GALLERY_API = `${API_BASE_URL}/api/gallery`;

// Images rendered per chunk per category
const CHUNK_SIZE = 9;

/* ---------- Single masonry tile (handles cached images + skeleton) ---------- */
function Tile({ img, alt, onOpen, width, height }) {
  const [loaded, setLoaded] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth > 0) setLoaded(true);
  }, [img.url]);

  return (
    <div
      className={`g-tile ${loaded ? 'is-loaded' : ''}`}
      style={{ width, height }}
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}
      aria-label={`Open ${alt}`}
    >
      <img
        ref={ref}
        src={img.url}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
      />
      <div className="g-tile-overlay">
        <span className="g-tile-zoom"><ZoomIn size={17} /></span>
      </div>
    </div>
  );
}

/* ---------- Image aspect-ratio cache (persists across renders) ---------- */
const ratioCache = new Map();
const DEFAULT_RATIO = 1.5;
const ROW_GAP = 10;

function targetRowHeight(width) {
  if (width < 520) return 150;
  if (width < 900) return 200;
  return 250;
}

/* ---------- Justified rows: equal-height rows, edge to edge ---------- */
function JustifiedGrid({ items, alt, onOpen }) {
  const wrapRef = useRef(null);
  const itemsKey = items.map((i) => i.url).join('|');
  const [width, setWidth] = useState(0);
  const [, setTick] = useState(0);

  // Track container width
  useEffect(() => {
    const node = wrapRef.current;
    if (!node) return undefined;
    const update = () => {
      const w = Math.floor(node.getBoundingClientRect().width);
      setWidth(w >= 120 ? w : 0);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  // Learn each image's aspect ratio (uses API width/height if provided)
  useEffect(() => {
    let alive = true;
    let changedSync = false;
    items.forEach((img) => {
      if (ratioCache.has(img.url)) return;
      if (img.width > 0 && img.height > 0) {
        ratioCache.set(img.url, img.width / img.height);
        changedSync = true;
        return;
      }
      const probe = new Image();
      probe.onload = () => {
        ratioCache.set(img.url, probe.naturalWidth / probe.naturalHeight || DEFAULT_RATIO);
        if (alive) setTick((t) => t + 1);
      };
      probe.onerror = () => {
        ratioCache.set(img.url, DEFAULT_RATIO);
        if (alive) setTick((t) => t + 1);
      };
      probe.src = img.url;
    });
    if (changedSync) setTick((t) => t + 1);
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey]);

  const ready = items.every((img) => ratioCache.has(img.url));
  const targetH = targetRowHeight(width);

  const rows = useMemo(() => {
    if (!width || !ready) return [];
    const out = [];
    let row = [];
    let sumAR = 0;
    const fit = (n, sum) => (width - ROW_GAP * (n - 1)) / sum;

    items.forEach((img, index) => {
      const ar = ratioCache.get(img.url) || DEFAULT_RATIO;
      row.push({ img, index, ar });
      sumAR += ar;
      const h = fit(row.length, sumAR);
      if (h <= targetH) {
        out.push({ h, tiles: row });
        row = [];
        sumAR = 0;
      }
    });

    if (row.length) {
      // Last row: keep natural height instead of over-stretching
      const h = Math.min(targetH, fit(row.length, sumAR));
      out.push({ h, tiles: row });
    }
    return out;
  }, [items, width, ready, targetH]);

  return (
    <div
      className="g-rows"
      ref={wrapRef}
      style={ready && width ? { minHeight: rows.reduce((t, r) => t + r.h + ROW_GAP, 0) } : undefined}
    >
      {!ready || !width ? (
        // Skeleton rows while sizes are being measured
        [0, 1].map((r) => (
          <div className="g-row" key={r}>
            {[1.5, 1, 1.8, 1.2].map((ar, i) => (
              <div
                key={i}
                className="g-tile g-ph"
                style={{ flex: `${ar} 1 0`, height: targetH || 220 }}
              />
            ))}
          </div>
        ))
      ) : (
        rows.map((row, r) => (
          <div className="g-row" key={r} style={{ height: row.h }}>
            {row.tiles.map(({ img, index, ar }) => (
              <Tile
                key={img.id}
                img={img}
                alt={img.name || alt}
                width={Math.floor(ar * row.h * 100) / 100}
                height={row.h}
                onOpen={() => onOpen(index)}
              />
            ))}
          </div>
        ))
      )}
    </div>
  );
}

/* ---------- Auto-load sentinel (one observer per category) ---------- */
function Sentinel({ onVisible }) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const io = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) onVisible(); },
      { rootMargin: '300px' }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [onVisible]);
  return <div ref={ref} style={{ height: 1 }} />;
}

export default function Gallery() {
  const [loading, setLoading] = useState(true);
  const [gallery, setGallery] = useState({});
  const [error, setError] = useState(null);
  const [visibleCounts, setVisibleCounts] = useState({});
  const [activeCategory, setActiveCategory] = useState(ALL);
  // lightbox: { cat, index } — navigable within a category
  const [lightbox, setLightbox] = useState(null);

  /* ---------------- Styles ---------------- */
  useEffect(() => {
    const styleTag = document.createElement('style');
    styleTag.innerHTML = `
      html, body {
        background: #f3f5f9 !important;
        margin: 0; padding: 0; min-height: 100vh;
        font-family: 'Inter', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      }
      #root { background: transparent !important; }

      @keyframes gFadeInUp {
        from { opacity: 0; transform: translateY(18px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes gSpin { to { transform: rotate(360deg); } }
      @keyframes gShimmer {
        0% { background-position: -400px 0; }
        100% { background-position: 400px 0; }
      }
      @keyframes gPop {
        from { opacity: 0; transform: scale(0.95); }
        to { opacity: 1; transform: scale(1); }
      }
      @keyframes gFade { from { opacity: 0; } to { opacity: 1; } }

      .g-root { color: #1f2937; }
      .g-fade { animation: gFadeInUp 0.5s ease-out both; }
      .g-spin { animation: gSpin 1s linear infinite; }

      /* ---------- Hero ---------- */
      .g-hero {
        position: relative; overflow: hidden;
        border-radius: 18px; padding: 16px 28px; color: #fff;
        background: linear-gradient(120deg, #0a3d91 0%, #2a65c5 55%, #3b82f6 100%);
        box-shadow: 0 12px 28px rgba(10,61,145,0.24);
        display: flex; align-items: center; justify-content: space-between;
        flex-wrap: wrap; gap: 16px;
      }
      .g-hero::before, .g-hero::after {
        content: ""; position: absolute; border-radius: 50%;
        background: rgba(255,255,255,0.08); pointer-events: none;
      }
      .g-hero::before { width: 160px; height: 160px; right: -50px; top: -90px; }
      .g-hero::after { width: 100px; height: 100px; right: 160px; bottom: -70px; }
      .g-hero-left { position: relative; z-index: 1; max-width: 620px; }
      .g-hero-tag {
        display: inline-flex; align-items: center; gap: 8px;
        font-size: 12px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase;
        background: rgba(255,255,255,0.16); border: 1px solid rgba(255,255,255,0.28);
        padding: 4px 12px; border-radius: 999px; margin-bottom: 10px;
      }
      .g-hero h1 {
        margin: 0; font-size: clamp(22px, 2.8vw, 28px); font-weight: 700;
        letter-spacing: -0.02em; line-height: 1.1;
      }
      .g-hero p { margin: 4px 0 0; font-size: 14px; opacity: 0.9; line-height: 1.4; }

      /* ---------- Cards ---------- */
      .g-card {
        background: #fff; border-radius: 22px;
        border: 1px solid #e6eaf1;
        box-shadow: 0 6px 22px rgba(20,35,70,0.06);
      }

      /* ---------- Toolbar + dropdown ---------- */
      .g-toolbar {
        display: flex; align-items: center; justify-content: space-between;
        gap: 12px; flex-wrap: wrap; padding: 8px 16px;
      }
      .g-toolbar h2 { margin: 0; font-size: 20px; font-weight: 700; }
      .g-toolbar small { display: block; line-height: 1.2; margin: 0; color: #4b5563; font-size: 14px; font-weight: 500; }
      .g-filter { width: 320px; max-width: 100%; display: flex; align-items: center; }
      .g-filter .g-select-wrap { width: 100%; }
      .g-label {
        display: block; margin-bottom: 8px; font-size: 12.5px; font-weight: 600;
        color: #4b5563; letter-spacing: 0.04em; text-transform: uppercase;
      }
      .g-select-wrap { position: relative; display: flex; align-items: center; }
      .g-select-wrap > svg {
        position: absolute; left: 14px; top: 50%; transform: translateY(-50%);
        color: #2a65c5; pointer-events: none;
      }
      .g-select {
        width: 100%;
        padding: 9px 40px 9px 40px;
        border-radius: 12px;
        border: 1.5px solid #d9e0ec;
        background-color: #fff;
        font-size: 14.5px; font-weight: 600; color: #1f2937;
        outline: none; cursor: pointer;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
        appearance: none; -webkit-appearance: none;
        background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%232a65c5' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
        background-repeat: no-repeat;
        background-position: right 14px center;
        background-size: 18px;
      }
      .g-select:hover { border-color: #b7c4dc; }
      .g-select:focus { border-color: #2a65c5; box-shadow: 0 0 0 4px rgba(42,101,197,0.14); }

      /* ---------- Section ---------- */
      .g-section-head {
        display: flex; align-items: center; justify-content: space-between;
        margin-bottom: 20px; padding-bottom: 16px; border-bottom: 1px solid #edf0f6;
      }
      .g-sh-left { display: flex; align-items: center; gap: 12px; }
      .g-ico {
        width: 40px; height: 40px; border-radius: 12px;
        background: rgba(42,101,197,0.1); color: #2a65c5;
        display: flex; align-items: center; justify-content: center;
      }
      .g-section-head h2 { margin: 0; font-size: 18px; font-weight: 700; }
      .g-badge {
        background: rgba(42,101,197,0.1); color: #2a65c5;
        padding: 5px 14px; border-radius: 999px; font-size: 13px; font-weight: 700;
      }

      /* ---------- Justified rows ---------- */
      .g-rows { display: block; width: 100%; position: relative; }
      .g-row { display: flex !important; flex-direction: row !important; flex-wrap: nowrap !important; gap: 10px; margin-bottom: 10px; box-sizing: border-box; }
      .g-tile {
        flex: 0 0 auto; position: relative; overflow: hidden;
        border-radius: 12px;
        background: linear-gradient(90deg, #eef1f6 0%, #f8f9fc 50%, #eef1f6 100%);
        background-size: 800px 100%;
        animation: gShimmer 1.4s linear infinite;
        box-shadow: 0 3px 10px rgba(20,35,70,0.08);
        transition: transform 0.3s ease, box-shadow 0.3s ease;
        cursor: zoom-in; outline: none;
      }
      .g-tile.is-loaded { animation: none; background: #eef1f6; }
      .g-tile.g-ph { cursor: default; }
      .g-tile:not(.g-ph):hover, .g-tile:focus-visible {
        transform: translateY(-3px);
        z-index: 2;
        box-shadow: 0 14px 28px rgba(20,35,70,0.22);
      }
      .g-tile:focus-visible { box-shadow: 0 0 0 3px #2a65c5, 0 14px 28px rgba(20,35,70,0.2); }
      .g-tile img {
        width: 100%; height: 100%; object-fit: cover; display: block;
        opacity: 0; transition: opacity 0.45s ease, transform 0.6s ease;
      }
      .g-tile.is-loaded img { opacity: 1; }
      .g-tile:hover img { transform: scale(1.05); }
      .g-tile-overlay {
        position: absolute; inset: 0; pointer-events: none;
        background: linear-gradient(to top, rgba(8,16,36,0.55) 0%, transparent 50%);
        opacity: 0; transition: opacity 0.25s ease;
        display: flex; align-items: flex-end; justify-content: flex-end; padding: 14px;
      }
      .g-tile:hover .g-tile-overlay, .g-tile:focus-visible .g-tile-overlay { opacity: 1; }
      .g-tile-zoom {
        width: 38px; height: 38px; border-radius: 50%;
        background: rgba(255,255,255,0.94); color: #1d4ed8;
        display: flex; align-items: center; justify-content: center;
      }

      /* ---------- Buttons ---------- */
      .g-btn-more {
        display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        padding: 11px 24px; border-radius: 999px; cursor: pointer;
        background: #fff; border: 1.5px solid rgba(42,101,197,0.3);
        color: #2a65c5; font-size: 14px; font-weight: 600;
        transition: all 0.2s ease;
      }
      .g-btn-more:hover { background: rgba(42,101,197,0.08); border-color: #2a65c5; }
      .g-btn-primary {
        display: inline-flex; align-items: center; gap: 8px;
        padding: 11px 24px; border-radius: 12px; border: none; cursor: pointer;
        background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%);
        color: #fff; font-weight: 600; font-size: 14px;
        box-shadow: 0 8px 20px rgba(37,99,235,0.28);
      }

      /* ---------- States ---------- */
      .g-state { padding: 80px 24px; text-align: center; color: #6b7280; }
      .g-state p { margin: 14px 0 0; font-size: 15px; }

      /* ---------- Lightbox ---------- */
      .g-lightbox {
        position: fixed; inset: 0; z-index: 9999;
        background: rgba(8,14,30,0.92); backdrop-filter: blur(8px);
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        padding: 28px; animation: gFade 0.25s ease both;
      }
      .g-lightbox-content {
        max-width: 92vw; max-height: 80vh; border-radius: 16px; overflow: hidden;
        box-shadow: 0 30px 80px rgba(0,0,0,0.55);
        animation: gPop 0.3s ease both; background: #000;
      }
      .g-lightbox-content img {
        max-width: 92vw; max-height: 80vh; display: block; object-fit: contain;
      }
      .g-lightbox-caption {
        margin-top: 16px; color: #e5e9f2; font-size: 14px; text-align: center;
      }
      .g-lightbox-caption b { color: #fff; }
      .g-lb-btn {
        position: absolute; width: 46px; height: 46px; border-radius: 50%;
        background: rgba(255,255,255,0.14); color: #fff;
        border: 1px solid rgba(255,255,255,0.25); cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        transition: all 0.2s ease;
      }
      .g-lb-btn:hover { background: rgba(255,255,255,0.28); transform: scale(1.06); }
      .g-lb-close { top: 24px; right: 24px; }
      .g-lb-prev { left: 24px; top: 50%; margin-top: -23px; }
      .g-lb-next { right: 24px; top: 50%; margin-top: -23px; }
      @media (max-width: 640px) {
        .g-hero { padding: 30px 22px; }
        .g-lb-prev { left: 10px; } .g-lb-next { right: 10px; }
      }

      @media (prefers-reduced-motion: reduce) {
        .g-root * { animation: none !important; transition: none !important; }
      }
    `;
    document.head.appendChild(styleTag);
    return () => document.head.removeChild(styleTag);
  }, []);

  /* ---------------- Fetch ---------------- */
  const fetchGallery = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(GALLERY_API, { method: 'GET' });
      const data = await res.json();
      if (data.success) {
        setGallery(data.gallery || {});
        setVisibleCounts({});
      } else {
        throw new Error(data.error || 'Failed to load gallery');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchGallery(); }, []);

  /* ---------------- Load more ---------------- */
  const loadMore = useCallback((cat, total) => {
    setVisibleCounts((prev) => {
      const cur = prev[cat] ?? CHUNK_SIZE;
      if (cur >= total) return prev;
      return { ...prev, [cat]: Math.min(cur + CHUNK_SIZE, total) };
    });
  }, []);

  /* ---------------- Derived ---------------- */
  const categoriesToShow = activeCategory === ALL ? CATEGORIES : [activeCategory];
  const categoryCount = (cat) => (gallery[cat] || []).length;
  const totalImages = useMemo(
    () => Object.values(gallery).reduce((s, a) => s + a.length, 0),
    [gallery]
  );
  const showingCount = categoriesToShow.reduce((s, c) => s + categoryCount(c), 0);

  /* ---------------- Lightbox controls ---------------- */
  const lbItems = lightbox ? gallery[lightbox.cat] || [] : [];
  const lbImage = lightbox ? lbItems[lightbox.index] : null;

  const lbStep = useCallback((dir) => {
    setLightbox((cur) => {
      if (!cur) return cur;
      const list = gallery[cur.cat] || [];
      if (list.length === 0) return null;
      return { ...cur, index: (cur.index + dir + list.length) % list.length };
    });
  }, [gallery]);

  useEffect(() => {
    if (!lightbox) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setLightbox(null);
      else if (e.key === 'ArrowRight') lbStep(1);
      else if (e.key === 'ArrowLeft') lbStep(-1);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [lightbox, lbStep]);

  return (
    <div className="g-root" style={{ minHeight: '100vh', padding: '20px 24px 70px', maxWidth: 1400, margin: '0 auto' }}>
      {/* ---------- Hero ---------- */}
      <div className="g-fade" style={{ marginBottom: 14 }}>
        <div className="g-hero">
          <div className="g-hero-left">
            <h1>Our Gallery</h1>
            <p>Scale models, prototypes and engineering projects.</p>
          </div>
        </div>
      </div>

      {/* ---------- Category dropdown (default: All) ---------- */}
      <div className="g-card g-fade g-toolbar" style={{ marginBottom: 14 }}>
        <div>
          <small>
            Showing {showingCount} photo{showingCount === 1 ? '' : 's'}
            {activeCategory === ALL ? ' from all categories' : ` in ${activeCategory}`}
          </small>
        </div>
        <div className="g-filter">
          <div className="g-select-wrap">
            <Filter size={17} />
            <select
              id="g-category"
              aria-label="Filter by category"
              className="g-select"
              value={activeCategory}
              onChange={(e) => setActiveCategory(e.target.value)}
            >
              <option value={ALL}>All Categories ({totalImages})</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat} disabled={categoryCount(cat) === 0}>
                  {cat} ({categoryCount(cat)})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ---------- States ---------- */}
      {loading && (
        <div className="g-card g-fade g-state">
          <Loader2 size={36} className="g-spin" color="#2a65c5" />
          <p>Loading gallery...</p>
        </div>
      )}

      {!loading && error && (
        <div className="g-card g-fade g-state">
          <p style={{ color: '#ef4444', fontWeight: 700, fontSize: 17, margin: 0 }}>
            Couldn&apos;t load gallery
          </p>
          <p style={{ marginBottom: 20 }}>{error}</p>
          <button className="g-btn-primary" onClick={fetchGallery}>
            <RefreshCw size={16} /> Retry
          </button>
        </div>
      )}

      {!loading && !error && totalImages === 0 && (
        <div className="g-card g-fade g-state">
          <Layers size={46} color="#cbd5e1" />
          <p>No photos in the gallery yet.</p>
        </div>
      )}

      {/* ---------- Categories ---------- */}
      {!loading && !error && totalImages > 0 && categoriesToShow.map((cat) => {
        const items = gallery[cat] || [];
        if (items.length === 0) return null;

        const visible = visibleCounts[cat] ?? CHUNK_SIZE;
        const shown = items.slice(0, visible);
        const remaining = items.length - shown.length;

        return (
          <div key={cat} className="g-card g-fade" style={{ padding: 26, marginBottom: 28 }}>
            <div className="g-section-head">
              <div className="g-sh-left">
                <div className="g-ico"><FolderOpen size={20} /></div>
                <h2>{cat}</h2>
              </div>
              <span className="g-badge">{items.length} {items.length === 1 ? 'photo' : 'photos'}</span>
            </div>

            <JustifiedGrid
              items={shown}
              alt={cat}
              onOpen={(i) => setLightbox({ cat, index: i })}
            />

            {remaining > 0 && (
              <>
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: 24 }}>
                  <button className="g-btn-more" onClick={() => loadMore(cat, items.length)}>
                    <ChevronDown size={16} />
                    Show more ({Math.min(remaining, CHUNK_SIZE)} of {remaining})
                  </button>
                </div>
                {/* Auto-load next chunk when scrolled near the bottom */}
                <Sentinel onVisible={() => loadMore(cat, items.length)} />
              </>
            )}
          </div>
        );
      })}

      {/* ---------- Lightbox ---------- */}
      {lightbox && lbImage && (
        <div className="g-lightbox" onClick={() => setLightbox(null)}>
          <button
            className="g-lb-btn g-lb-close"
            onClick={(e) => { e.stopPropagation(); setLightbox(null); }}
            aria-label="Close"
          >
            <X size={22} />
          </button>

          {lbItems.length > 1 && (
            <>
              <button
                className="g-lb-btn g-lb-prev"
                onClick={(e) => { e.stopPropagation(); lbStep(-1); }}
                aria-label="Previous photo"
              >
                <ChevronLeft size={24} />
              </button>
              <button
                className="g-lb-btn g-lb-next"
                onClick={(e) => { e.stopPropagation(); lbStep(1); }}
                aria-label="Next photo"
              >
                <ChevronRight size={24} />
              </button>
            </>
          )}

          <div className="g-lightbox-content" onClick={(e) => e.stopPropagation()}>
            <img src={lbImage.url} alt={lbImage.name || lightbox.cat} />
          </div>
          <div className="g-lightbox-caption" onClick={(e) => e.stopPropagation()}>
            <b>{lightbox.cat}</b> &nbsp;•&nbsp; {lightbox.index + 1} / {lbItems.length}
          </div>
        </div>
      )}
    </div>
  );
}