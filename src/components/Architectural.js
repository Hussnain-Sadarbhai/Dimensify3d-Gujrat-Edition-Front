import React, { useEffect, useLayoutEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { ArrowRight, ArrowUp, MessageCircle, Building2, Home, Map, Sofa } from 'lucide-react';
import Footer from './Footer';
import QuoteForm from './QuoteForm';
import logo from '../images/logo-1.png';
import API_BASE_URL from './apiConfig';
import './LandingPage.css';
import './ServicesPage.css';

const NAV = [['services', 'Our services'], ['making', 'How we make'], ['process', 'Our process'], ['projects', 'Project gallery']];
const CATEGORY = 'Architectural Scale Models';
const ACCENT = '#0f766e'; // change this colour for each page

// Page theme (all colours come from ACCENT)
const THEME_CSS = `
/* One accent per page: set --accent on the .sp element */
.land-page-root.sp { --lp-blue: var(--accent); --lp-sky: var(--accent); --tint: color-mix(in srgb, var(--accent) 7%, #fff); --line: color-mix(in srgb, var(--accent) 22%, #fff); --lp-blue-dim: var(--tint); }

.sp .land-page-btn-primary { background: var(--accent) !important; border-color: var(--accent) !important; }
.sp .land-page-btn-primary:hover { filter: brightness(0.85); }

.sp main section.sp-first { background: linear-gradient(var(--tint), #fff 60%); }
.sp main section.sp-dark, .sp main section.sp-soft { background: var(--tint); color: #14171c; }
.sp main .sp-dark p { color: #5f6368; }
.sp .sp-methods > div { border-top-color: var(--line); }
.sp .sp-methods h3, .sp .sp-services svg { color: var(--accent); }
.sp .sp-services article { border-color: var(--line); border-top-color: var(--accent); }
.sp .sp-steps li { border-top-color: var(--accent); }
.sp .sp-steps li::before { background: var(--accent); }
.sp .sp-gallery button { border-color: var(--line); }
.sp .sp-gallery button:focus-visible { outline-color: var(--accent); }

/* Light quote form */
.sp .quote-form { background: #fff; color: #14171c; border: 1px solid var(--line); border-top: 4px solid var(--accent); }
.sp .quote-form .land-page-field > span { color: #5f6368; }
.sp .quote-form .land-page-input { background: #fff; color: #14171c; border-color: #cfd4da; }
.sp .quote-form .land-page-input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--line); }
.sp .quote-form .land-page-file-upload-area { background: var(--tint); border-color: var(--accent); color: #5f6368; }
.sp .quote-form .land-page-btn-light { background: #fff; color: var(--accent); border-color: var(--accent); }
.sp .quote-form .land-page-submit-btn { background: var(--accent); }
.sp .quote-form .land-page-submit-btn:hover { filter: brightness(0.85); }
.sp .quote-form .land-page-file-selected, .sp .quote-form .land-page-file-selected-pill { color: var(--accent); }
.sp .quote-form .land-page-file-selected-pill { background: #fff; border-color: var(--accent); }
.sp .quote-form .land-page-file-selected-text svg { color: var(--accent); }
.sp .quote-form .land-page-file-remove { color: #14171c; border-color: #cfd4da; }
.sp .quote-form .land-page-file-remove:hover { color: #fff; }
`;

const getUploadTime = (img) => {
  const date = img.createdAt || img.uploadedAt || img.created_at || img.uploaded_at;
  if (date) return new Date(date).getTime() || 0;
  const id = String(img._id || img.id || '');
  if (/^[a-f0-9]{24}$/i.test(id)) return parseInt(id.slice(0, 8), 16) * 1000;
  const version = String(img.url).match(/\/v(\d{10})\//);
  if (version) return Number(version[1]) * 1000;
  const stamp = `${id} ${img.url}`.match(/1\d{12}/);
  return stamp ? Number(stamp[0]) : 0;
};

const SERVICES = [
  [Home, 'Residential projects', 'Villas and apartment models that help buyers picture their future home.'],
  [Building2, 'Commercial buildings', 'Office, retail and mixed-use models for client and investor presentations.'],
  [Map, 'Townships and master plans', 'Site layouts showing blocks, roads and landscaping in one view.'],
  [Sofa, 'Interior layouts', 'Cutaway models that explain rooms, furniture placement and flow.'],
];
const METHODS = [
  ['Drawings to digital model', 'Your plans and elevations are prepared as a scaled 3D model.'],
  ['3D printed building parts', 'FDM for structures and terrain, SLA resin for fine facade details.'],
  ['Acrylic and glazing', 'Transparent elements for windows, glass fronts and water features.'],
  ['Landscape and site detail', 'Roads, trees and open spaces built around the buildings.'],
  ['Painting and lighting', 'Matched colours, with optional LED lighting inside and around the model.'],
  ['Base and packing', 'Mounted on a presentation base, inspected and packed for delivery.'],
];
const STEPS = [
  ['Share your plans', 'Send drawings, elevations or references.'],
  ['Consultation', 'We agree scale, materials and detail level.'],
  ['Design review', 'You approve the digital model first.'],
  ['Quotation', 'Clear pricing and timeline.'],
  ['Model making', 'Printing, assembly, painting and lighting.'],
  ['Delivery', 'Quality checked, packed and delivered across India.'],
];

export default function Architectural() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [images, setImages] = useState([]);
  const [status, setStatus] = useState('loading');
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Always open this page at the top
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 300);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const hover = (scale, color) => (e) => {
    e.currentTarget.style.transform = `scale(${scale})`;
    e.currentTarget.style.backgroundColor = color;
  };
  const floatStyle = {
    position: 'fixed', borderRadius: '50%', color: 'white', border: 'none', cursor: 'pointer',
    alignItems: 'center', justifyContent: 'center', zIndex: 1000, transition: 'all 0.3s ease',
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/gallery`);
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error('Gallery request failed');
        if (!alive) return;
        const list = [...(json.gallery?.[CATEGORY] || [])];
        list.sort((a, b) => getUploadTime(b) - getUploadTime(a));
        setImages(list.slice(0, 4));
        setStatus('done');
      } catch (err) {
        console.error(err);
        if (alive) setStatus('error');
      }
    })();
    return () => { alive = false; };
  }, []);

  const go = (id) => (e) => {
    e.preventDefault();
    setOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };
  const links = NAV.map(([id, label]) => <a key={id} href={`#${id}`} onClick={go(id)}>{label}</a>);
  const quoteBtn = (
    <a href="#quote" onClick={go('quote')} className="land-page-btn land-page-btn-primary">Request a Quote</a>
  );

  return (
    <div className="land-page-root sp" style={{ '--accent': ACCENT }}>
      <style>{THEME_CSS}</style>
      <header className="land-page-header land-page-header-scrolled">
        <div className="land-page-nav-row">
          <a className="land-page-logo" href="/" onClick={(e) => { e.preventDefault(); navigate('/'); }}>
            <img src={logo} alt="Dimensify3D logo" className="land-page-logo-img" />
            <div>
              <div className="land-page-brand-text">Dimensify3D</div>
              <div className="land-page-brand-sub">3D Printing Solutions</div>
            </div>
          </a>
          <nav className="land-page-nav-links">{links}</nav>
          <div className="land-page-nav-cta">{quoteBtn}</div>
          <button className={`land-page-burger ${open ? 'land-page-burger-open' : ''}`} aria-label="Toggle menu"
            aria-expanded={open} onClick={() => setOpen(!open)}><span /><span /><span /></button>
        </div>
        <div className={`land-page-mobile-nav ${open ? 'land-page-mobile-nav-open' : ''}`}>{links}{quoteBtn}</div>
      </header>

      <main>
        <section id="services" className="sp-first">
          <div className="land-page-container">
            <div className="land-page-hero-grid sp-hero">
              <div>
                <h1>Architectural scale models that bring your project to life</h1>
                <p className="sp-lead">Residential projects, commercial buildings, townships, master plans and interiors, built to scale.</p>
                {quoteBtn}
              </div>
              <div className="land-page-hero-visual">
                <div className="land-page-collage">
                  {[0, 1, 2, 3].map((i) => {
                    const img = images[i];
                    if (!img) {
                      return <div key={i} className={`land-page-collage-tile land-page-collage-empty ${status === 'loading' ? 'land-page-collage-loading' : ''}`} />;
                    }
                    return (
                      <button type="button" key={i} className="land-page-collage-tile" onClick={() => navigate('/gallery')}
                        aria-label={`View ${img.name || 'architectural model'} in gallery`}>
                        <span className="land-page-collage-inner">
                          <img className="land-page-collage-backdrop" src={img.url} alt="" />
                          <img className="land-page-collage-photo" src={img.url} alt={img.name || CATEGORY} />
                          <span className="land-page-collage-label">{CATEGORY}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="sp-services">
              {SERVICES.map(([Icon, title, desc]) => (
                <article key={title}><Icon size={26} /><h3>{title}</h3><p>{desc}</p></article>
              ))}
            </div>
          </div>
        </section>

        <section id="making" className="sp-dark">
          <div className="land-page-container">
            <h2>How we make</h2>
            <p className="sp-lead">How your building plans become a physical model.</p>
            <div className="sp-methods">
              {METHODS.map(([title, desc]) => <div key={title}><h3>{title}</h3><p>{desc}</p></div>)}
            </div>
          </div>
        </section>

        <section id="process">
          <div className="land-page-container">
            <h2>Our process</h2>
            <ol className="sp-steps">
              {STEPS.map(([title, desc]) => <li key={title}><h3>{title}</h3><p>{desc}</p></li>)}
            </ol>
          </div>
        </section>

        <section id="projects" className="sp-soft">
          <div className="land-page-container">
            <h2>Project gallery</h2>
            <p className="sp-lead">Architectural scale models from our workshop.</p>
            {status === 'loading' && <p role="status">Loading projects…</p>}
            {status === 'error' && <p role="alert">Projects could not load. Refresh the page or open the full gallery.</p>}
            {status === 'done' && !images.length && <p>No architectural models have been added yet.</p>}
            <div className="sp-gallery">
              {images.map((img, i) => (
                <button key={img.id || img.url} onClick={() => navigate('/gallery')}>
                  <img src={img.url} alt={img.name || `Architectural model ${i + 1}`} loading="lazy" />
                </button>
              ))}
            </div>
            <button className="land-page-btn land-page-btn-primary" onClick={() => navigate('/gallery')}>
              View More <ArrowRight size={16} />
            </button>
          </div>
        </section>

        <section id="quote">
          <div className="land-page-container sp-quote">
            <div>
              <h2>Request a quote</h2>
              <p className="sp-lead">Tell us about your architectural project. Share plans if you have them.</p>
            </div>
            <QuoteForm />
          </div>
        </section>
      </main>
      <div className="sp-footer"><Footer /></div>
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        style={{ ...floatStyle, display: showScrollTop ? 'flex' : 'none', bottom: 100, right: 30, width: 50, height: 50, backgroundColor: 'var(--accent)', boxShadow: '0 4px 12px rgba(0,0,0,0.2)' }}
        onMouseEnter={hover(1.1, 'var(--accent)')}
        onMouseLeave={hover(1, 'var(--accent)')}
        aria-label="Scroll to top"
      >
        <ArrowUp size={24} />
      </button>

      <button
        type="button"
        onClick={() => window.open('https://wa.me/919019303569', '_blank')}
        style={{ ...floatStyle, display: 'flex', bottom: 30, right: 25, width: 60, height: 60, backgroundColor: '#25D366', boxShadow: '0 4px 12px rgba(37,211,102,0.4)', animation: 'landPageWhatsappPulse 2s infinite' }}
        onMouseEnter={hover(1.1, '#128C7E')}
        onMouseLeave={hover(1, '#25D366')}
        aria-label="Contact us on WhatsApp"
      >
        <MessageCircle size={28} />
      </button>

      <ToastContainer />
    </div>
  );
}