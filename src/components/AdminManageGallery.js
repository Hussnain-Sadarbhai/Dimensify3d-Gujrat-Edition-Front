import React, { useEffect, useState, useRef } from 'react';
import { Image, Upload, Trash2, Loader2, X, FolderOpen, ChevronDown } from 'lucide-react';
import API_BASE_URL from './apiConfig';

const CATEGORIES = [
  'Industrial Workflow Models',
  'Mechanical Miniatures',
  'Architectural Scale Models',
  'Product Prototypes',
  'Custom Engineering Projects',
  'Production & Batch Manufacturing',
];

// Endpoints appended to API_BASE_URL (includes /api prefix)
const GALLERY_API = `${API_BASE_URL}/api/gallery`;

// How many images to show per category at first / per "Load more" click
const CHUNK_SIZE = 12;

export default function AdminManageGallery() {
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [loadingGallery, setLoadingGallery] = useState(true);
  const [gallery, setGallery] = useState({});
  const [toast, setToast] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  // Per-category visible count (for chunked rendering)
  const [visibleCounts, setVisibleCounts] = useState({});
  const fileInputRef = useRef(null);

  useEffect(() => {
    const styleTag = document.createElement('style');
    styleTag.innerHTML = `
      html, body {
        background: linear-gradient(135deg, #f5f5f5 0%, #e9edf2 25%, #dce2e8 50%, #cfd6dd 75%, #e9edf2 100%) !important;
        margin: 0; padding: 0; min-height: 100vh;
        font-family: 'Inter', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      }
      #root { background: transparent !important; }

      @keyframes fadeInUp {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
      }
      @keyframes spin { to { transform: rotate(360deg); } }
      @keyframes slideInRight {
        from { opacity: 0; transform: translateX(60px); }
        to { opacity: 1; transform: translateX(0); }
      }
      @keyframes fadeInImg {
        from { opacity: 0; }
        to { opacity: 1; }
      }

      .mg-fade { animation: fadeInUp 0.5s ease-out both; }
      .mg-toast { animation: slideInRight 0.35s ease-out both; }
      .mg-spin { animation: spin 1s linear infinite; }

      .mg-card {
        background: rgba(255,255,255,0.95);
        border-radius: 20px;
        border: 1px solid rgba(255,255,255,0.4);
        box-shadow: 0 10px 30px rgba(0,0,0,0.08);
        backdrop-filter: blur(10px);
      }

      .mg-dropzone {
        border: 2px dashed rgba(42,101,197,0.4);
        border-radius: 16px;
        padding: 36px 20px;
        text-align: center;
        cursor: pointer;
        transition: all 0.25s ease;
        background: rgba(42,101,197,0.03);
      }
      .mg-dropzone:hover, .mg-dropzone.drag {
        border-color: rgb(42,101,197);
        background: rgba(42,101,197,0.08);
      }

      .mg-thumb-wrap {
        position: relative;
        border-radius: 14px;
        overflow: hidden;
        aspect-ratio: 1 / 1;
        background: #eef2f7;
        box-shadow: 0 4px 12px rgba(0,0,0,0.08);
        transition: transform 0.25s ease, box-shadow 0.25s ease;
      }
      .mg-thumb-wrap:hover {
        transform: translateY(-4px);
        box-shadow: 0 10px 24px rgba(0,0,0,0.16);
      }
      .mg-thumb-wrap img {
        width: 100%; height: 100%; object-fit: cover; display: block;
        opacity: 0; transition: opacity 0.3s ease;
      }
      .mg-thumb-wrap img.loaded { opacity: 1; animation: fadeInImg 0.3s ease; }
      .mg-thumb-del {
        position: absolute; top: 8px; right: 8px;
        width: 32px; height: 32px; border-radius: 50%;
        background: rgba(239,68,68,0.92);
        color: #fff; border: none; cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        opacity: 0; transform: scale(0.85);
        transition: all 0.2s ease;
      }
      .mg-thumb-wrap:hover .mg-thumb-del {
        opacity: 1; transform: scale(1);
      }
      .mg-thumb-del:hover { background: #dc2626; }

      .mg-select {
        width: 100%;
        padding: 14px 16px;
        border-radius: 12px;
        border: 2px solid rgba(42,101,197,0.25);
        background: #fff;
        font-size: 15px;
        font-weight: 500;
        color: #1f2937;
        outline: none;
        transition: all 0.2s ease;
        appearance: none;
        background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%232a65c5' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
        background-repeat: no-repeat;
        background-position: right 14px center;
        background-size: 18px;
      }
      .mg-select:focus {
        border-color: rgb(42,101,197);
        box-shadow: 0 0 0 4px rgba(42,101,197,0.12);
      }

      .mg-btn-primary {
        display: inline-flex; align-items: center; justify-content: center; gap: 8px;
        padding: 14px 28px; border-radius: 12px; border: none; cursor: pointer;
        background: linear-gradient(316deg, rgb(42,101,197) 0%, rgb(10,80,177) 100%);
        color: #fff; font-size: 15px; font-weight: 600;
        box-shadow: 0 8px 20px rgba(42,101,197,0.3);
        transition: all 0.25s ease;
      }
      .mg-btn-primary:hover:not(:disabled) {
        transform: translateY(-2px);
        box-shadow: 0 12px 26px rgba(42,101,197,0.4);
      }
      .mg-btn-primary:disabled {
        opacity: 0.6; cursor: not-allowed;
      }

      .mg-btn-more {
        display: inline-flex; align-items: center; justify-content: center; gap: 6px;
        padding: 10px 20px; border-radius: 10px; cursor: pointer;
        background: rgba(42,101,197,0.08);
        border: 1px solid rgba(42,101,197,0.25);
        color: rgb(42,101,197);
        font-size: 14px; font-weight: 600;
        transition: all 0.2s ease;
        margin: 16px auto 0;
      }
      .mg-btn-more:hover {
        background: rgba(42,101,197,0.16);
      }
    `;
    document.head.appendChild(styleTag);
    return () => document.head.removeChild(styleTag);
  }, []);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // GET  <API_BASE_URL>/api/gallery
  const fetchGallery = async () => {
    setLoadingGallery(true);
    try {
      const res = await fetch(GALLERY_API, { method: 'GET' });
      const data = await res.json();
      if (data.success) {
        setGallery(data.gallery || {});
        // Reset visible counts so chunks start fresh after refetch
        setVisibleCounts({});
      } else {
        throw new Error(data.error || 'Failed to load gallery');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingGallery(false);
    }
  };

  useEffect(() => { fetchGallery(); }, []);

  // ---- Single file selection ----
  const handleFiles = (fileList) => {
    const accepted = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (accepted.length === 0) return;

    const single = accepted[0];
    if (preview?.url) URL.revokeObjectURL(preview.url);

    setFile(single);
    setPreview({
      file: single,
      url: URL.createObjectURL(single),
      name: single.name,
    });
  };

  const onInputChange = (e) => {
    handleFiles(e.target.files);
    e.target.value = '';
  };

  const onDrop = (e) => {
    e.preventDefault();
    e.currentTarget.classList.remove('drag');
    if (e.dataTransfer.files?.length) handleFiles(e.dataTransfer.files);
  };

  const removePreview = () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
    setPreview(null);
    setFile(null);
  };

  // ---- Upload ---- POST <API_BASE_URL>/api/gallery/upload
  const handleUpload = async () => {
    if (!file) {
      showToast('Please select an image', 'error');
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('category', category);
      formData.append('images', file);

      const res = await fetch(`${GALLERY_API}/upload`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Upload failed');

      if (preview?.url) URL.revokeObjectURL(preview.url);
      setFile(null);
      setPreview(null);
      showToast(`Image uploaded to "${category}"`);
      await fetchGallery();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploading(false);
    }
  };

  // ---- Delete ---- DELETE <API_BASE_URL>/api/gallery/:category/:id
  const handleDelete = async (cat, id) => {
    if (!window.confirm('Delete this image permanently?')) return;
    setDeletingId(id);
    try {
      const res = await fetch(
        `${GALLERY_API}/${encodeURIComponent(cat)}/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Delete failed');
      showToast('Image deleted');
      await fetchGallery();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeletingId(null);
    }
  };

  // Load more handler per category
  const loadMore = (cat, total) => {
    setVisibleCounts((prev) => {
      const current = prev[cat] ?? CHUNK_SIZE;
      return { ...prev, [cat]: Math.min(current + CHUNK_SIZE, total) };
    });
  };

  const totalImages = Object.values(gallery).reduce((sum, arr) => sum + arr.length, 0);

  return (
    <div style={{ minHeight: '100vh', padding: '32px 24px', maxWidth: 1300, margin: '0 auto' }}>
      {/* Header */}
      <div className="mg-fade" style={{ marginBottom: 28 }}>
        <div style={{
          background: 'linear-gradient(316deg, rgb(42,101,197) 0%, rgb(10,80,177) 100%)',
          borderRadius: 20, padding: '28px 32px', color: '#fff',
          boxShadow: '0 10px 30px rgba(42,101,197,0.3)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexWrap: 'wrap', gap: 16,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{
              width: 56, height: 56, borderRadius: 14,
              background: 'rgba(255,255,255,0.2)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: '2px solid rgba(255,255,255,0.3)',
            }}>
              <Image size={28} />
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, letterSpacing: 0.5 }}>
                Gallery Management
              </h1>
              <p style={{ margin: '4px 0 0', fontSize: 14, opacity: 0.9 }}>
                Upload and organize photos by category
              </p>
            </div>
          </div>
          <div style={{
            background: 'rgba(255,255,255,0.2)', padding: '10px 20px',
            borderRadius: 12, fontSize: 14, fontWeight: 600,
          }}>
            {totalImages} total images
          </div>
        </div>
      </div>

      {/* Upload Card */}
      <div className="mg-card mg-fade" style={{ padding: 28, marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <Upload size={22} color="rgb(42,101,197)" />
          <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700, color: '#1f2937' }}>
            Upload New Image
          </h2>
        </div>

        {/* Category dropdown */}
        <div style={{ marginBottom: 18 }}>
          <label style={{
            display: 'block', marginBottom: 8, fontSize: 14,
            fontWeight: 600, color: '#374151',
          }}>
            Category
          </label>
          <select
            className="mg-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            disabled={uploading}
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>

        {/* Dropzone */}
        <div
          className="mg-dropzone"
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('drag'); }}
          onDragLeave={(e) => e.currentTarget.classList.remove('drag')}
          onDrop={onDrop}
        >
          <Upload size={36} color="rgb(42,101,197)" style={{ marginBottom: 10 }} />
          <p style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 600, color: '#1f2937' }}>
            Click to select or drag & drop an image
          </p>
          <p style={{ margin: 0, fontSize: 13, color: '#6b7280' }}>
            JPG, PNG, WEBP — up to 10MB
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={onInputChange}
            style={{ display: 'none' }}
          />
        </div>

        {/* Single preview */}
        {preview && (
          <div style={{ marginTop: 20 }}>
            <div style={{
              display: 'flex', justifyContent: 'space-between',
              alignItems: 'center', marginBottom: 12,
            }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#374151' }}>
                Selected image
              </span>
              <button
                onClick={removePreview}
                disabled={uploading}
                style={{
                  background: 'none', border: 'none', color: '#ef4444',
                  fontSize: 13, fontWeight: 600, cursor: 'pointer',
                }}
              >
                Remove
              </button>
            </div>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
              gap: 12,
              maxWidth: 200,
            }}>
              <div className="mg-thumb-wrap">
                <img src={preview.url} alt={preview.name} className="loaded" />
                <button
                  className="mg-thumb-del"
                  onClick={removePreview}
                  disabled={uploading}
                  title="Remove"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Submit */}
        <div style={{ marginTop: 22, display: 'flex', justifyContent: 'flex-end' }}>
          <button
            className="mg-btn-primary"
            onClick={handleUpload}
            disabled={uploading || !file}
          >
            {uploading ? (
              <>
                <Loader2 size={18} className="mg-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload size={18} />
                Upload Image
              </>
            )}
          </button>
        </div>
      </div>

      {/* Gallery by category */}
      {loadingGallery ? (
        <div className="mg-card mg-fade" style={{
          padding: 60, textAlign: 'center', color: '#6b7280',
        }}>
          <Loader2 size={32} className="mg-spin" color="rgb(42,101,197)" />
          <p style={{ marginTop: 12 }}>Loading gallery...</p>
        </div>
      ) : (
        CATEGORIES.map((cat) => {
          const items = gallery[cat] || [];
          const visible = visibleCounts[cat] ?? CHUNK_SIZE;
          const shown = items.slice(0, visible);
          const remaining = items.length - shown.length;

          return (
            <div key={cat} className="mg-card mg-fade" style={{ padding: 24, marginBottom: 24 }}>
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                marginBottom: 16, paddingBottom: 14,
                borderBottom: '2px solid rgba(42,101,197,0.1)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <FolderOpen size={20} color="rgb(42,101,197)" />
                  <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: '#1f2937' }}>
                    {cat}
                  </h3>
                </div>
                <span style={{
                  background: 'rgba(42,101,197,0.1)', color: 'rgb(42,101,197)',
                  padding: '4px 12px', borderRadius: 20, fontSize: 13, fontWeight: 600,
                }}>
                  {items.length}
                </span>
              </div>

              {items.length === 0 ? (
                <p style={{
                  textAlign: 'center', color: '#9ca3af',
                  fontSize: 14, padding: '24px 0', margin: 0,
                }}>
                  No images in this category yet.
                </p>
              ) : (
                <>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
                    gap: 14,
                  }}>
                    {shown.map((img) => (
                      <div key={img.id} className="mg-thumb-wrap">
                        <img
                          src={img.url}
                          alt={img.name || 'gallery'}
                          loading="lazy"
                          decoding="async"
                          onLoad={(e) => e.currentTarget.classList.add('loaded')}
                        />
                        <button
                          className="mg-thumb-del"
                          onClick={() => handleDelete(cat, img.id)}
                          disabled={deletingId === img.id}
                          title="Delete"
                        >
                          {deletingId === img.id ? (
                            <Loader2 size={16} className="mg-spin" />
                          ) : (
                            <Trash2 size={16} />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>

                  {remaining > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                      <button
                        className="mg-btn-more"
                        onClick={() => loadMore(cat, items.length)}
                      >
                        <ChevronDown size={16} />
                        Load more ({Math.min(remaining, CHUNK_SIZE)} of {remaining} remaining)
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })
      )}

      {/* Toast */}
      {toast && (
        <div className="mg-toast" style={{
          position: 'fixed', top: 24, right: 24, zIndex: 9999,
          background: toast.type === 'error' ? '#ef4444' : '#10b981',
          color: '#fff', padding: '14px 20px', borderRadius: 12,
          fontSize: 14, fontWeight: 600,
          boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
          display: 'flex', alignItems: 'center', gap: 8,
        }}>
          {toast.message}
        </div>
      )}
    </div>
  );
}