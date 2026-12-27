import React, { useState, useEffect } from 'react';
import { Upload, Check, ArrowUp, MessageCircle, ArrowRight, Images } from 'lucide-react';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useNavigate } from 'react-router-dom';
import Footer from './Footer';
import logo from "../images/logo-1.png";
import API_BASE_URL from "./apiConfig";
import './LandingPage.css';

const CATEGORIES = [
  'Industrial Workflow Models',
  'Mechanical Miniatures',
  'Architectural Scale Models',
  'Product Prototypes',
  'Custom Engineering Projects',
  'Production & Batch Manufacturing',
];

const GALLERY_API = `${API_BASE_URL}/api/gallery`;
const LATEST_LIMIT = 4;

const getUploadTime = (img) => {
  const date = img.createdAt || img.uploadedAt || img.created_at || img.uploaded_at;
  if (date) return new Date(date).getTime() || 0;
  const id = String(img._id || img.id || '');
  if (/^[a-f0-9]{24}$/i.test(id)) return parseInt(id.slice(0, 8), 16) * 1000; // MongoDB id
  const version = String(img.url).match(/\/v(\d{10})\//); // Cloudinary URL
  if (version) return Number(version[1]) * 1000;
  const stamp = `${id} ${img.url}`.match(/1\d{12}/); // timestamp in file name
  return stamp ? Number(stamp[0]) : 0;
};

export default function LandingPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ name: '', phone: '', email: '', requirementType: '', file: null });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [latestImages, setLatestImages] = useState([]);
  const [galleryLoading, setGalleryLoading] = useState(true);

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 300);
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Re-run after the gallery loads so the new cards are revealed too
  useEffect(() => {
    const els = document.querySelectorAll('.land-page-reveal:not(.land-page-in)');
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('land-page-in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [galleryLoading, latestImages]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 980) setMenuOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Fetch latest gallery images
  useEffect(() => {
    let alive = true;
    const fetchLatest = async () => {
      try {
        const res = await fetch(GALLERY_API, { method: 'GET' });
        const data = await res.json();
        if (!alive) return;

        if (data.success && data.gallery) {
          // Take one from each category in turn, so undated photos still give a mix
          const lists = CATEGORIES.map((category) =>
            (data.gallery[category] || []).map((img) => ({ ...img, category }))
          );
          const longest = Math.max(0, ...lists.map((list) => list.length));
          const all = [];
          for (let i = 0; i < longest; i++) {
            lists.forEach((list) => list[i] && all.push(list[i]));
          }
          all.sort((a, b) => getUploadTime(b) - getUploadTime(a));
          setLatestImages(all.slice(0, LATEST_LIMIT));
        }
      } catch (err) {
        console.error('Failed to fetch latest gallery images:', err);
      } finally {
        if (alive) setGalleryLoading(false);
      }
    };
    fetchLatest();
    return () => { alive = false; };
  }, []);

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  const handleWhatsAppClick = () => window.open('https://wa.me/919019303569', '_blank');
  const scrollToId = (id) => (e) => {
    e.preventDefault();
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleExploreMore = (e) => {
    e.preventDefault();
    setMenuOpen(false);
    navigate('/ExploreFeatures');
  };

  const handleGallery = (e) => {
    if (e) e.preventDefault();
    setMenuOpen(false);
    navigate('/gallery');
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    setFormData((prev) => ({ ...prev, [name]: files ? files[0] : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.phone.trim() || !formData.requirementType) {
      toast.error('Please fill in all required fields!', { position: "top-right", autoClose: 5000 });
      return;
    }

    const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
    if (!phoneRegex.test(formData.phone.replace(/\s/g, ''))) {
      toast.error('Please enter a valid phone number!', { position: "top-right", autoClose: 5000 });
      return;
    }

    if (formData.email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.email.trim())) {
        toast.error('Please enter a valid email address!', { position: "top-right", autoClose: 5000 });
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const formDataToSend = new FormData();
      formDataToSend.append('name', formData.name.trim());
      formDataToSend.append('phone', formData.phone.trim());
      formDataToSend.append('email', formData.email.trim());
      formDataToSend.append('requirementType', formData.requirementType);
      if (formData.file) formDataToSend.append('file', formData.file);

      const response = await fetch(`${API_BASE_URL}/api/quote-request`, {
        method: 'POST',
        body: formDataToSend,
      });

      const data = await response.json();

      if (response.ok && data.success) {
        toast.success(`Quote request submitted successfully! Request ID: ${data.data.quoteId}. We will contact you soon.`, { position: "top-right", autoClose: 7000 });
        setFormData({ name: '', phone: '', email: '', requirementType: '', file: null });
        const fileInput = document.getElementById('file-upload');
        if (fileInput) fileInput.value = '';
      } else {
        toast.error(data.message || 'Failed to submit quote request. Please try again.', { position: "top-right", autoClose: 5000 });
      }
    } catch (error) {
      console.error('Error submitting quote request:', error);
      toast.error('Network error. Please check your connection and try again.', { position: "top-right", autoClose: 5000 });
    } finally {
      setIsSubmitting(false);
    }
  };

  const solutions = [
    { title: 'Industrial Workflow Models', desc: 'Factory layouts, assembly lines, automation cells and material flow systems built to precise plant scale.', tags: ['Factory Layouts', 'Automation Cells'] },
    { title: 'Mechanical Miniatures', desc: 'Engine cutaways, gearboxes, EV battery models, machine assemblies and suspension systems.', tags: ['Engine Cutaways', 'EV Battery Models'] },
    { title: 'Architectural Scale Models', desc: 'Residential projects, commercial buildings, townships, master plans and interior layouts.', tags: ['Townships', 'Master Plans'], path: '/Architectural_Scale_Models' },
    { title: 'Product Prototypes', desc: 'Functional prototypes, investor demonstration models, product mockups and concept validation.', tags: ['Functional Protos', 'Investor Models'] },
    { title: 'Custom Engineering Projects', desc: 'Museum displays, exhibition models, educational kits and scientific demonstration pieces.', tags: ['Museum Displays', 'Educational Kits'] },
    { title: 'Production & Batch Manufacturing', desc: 'One-off custom parts, small production batches, tooling, jigs and fixtures, and repeat runs.', tags: ['Jigs & Fixtures', 'Batch Runs'] },
  ];

  const whyItems = [
    { num: '01', title: 'Communicate Complex Ideas', desc: 'Turn dense CAD and drawings into something anyone in the room can read in seconds.' },
    { num: '02', title: 'Improve Technical Training', desc: 'Cutaways and working assemblies teach mechanisms faster than any diagram.' },
    { num: '03', title: 'Support Product Development', desc: 'Catch ergonomic and fit issues early, before tooling costs are committed.' },
    { num: '04', title: 'Win More Business', desc: 'A model on the table closes conversations that a slide deck leaves open.' },
    { num: '05', title: 'Factory Planning', desc: 'Test layout and flow changes on a desk before moving a single machine.' },
    { num: '06', title: 'Trade Shows & Exhibitions', desc: 'Give visitors something to walk around, not just a screen to glance at.' },
    { num: '07', title: 'Investor Demonstrations', desc: 'Tangible proof of concept builds confidence faster than projections alone.' },
    { num: '08', title: 'Engineering Validation', desc: 'Verify assembly, tolerance and fit at scale before committing to production.' },
  ];

  const industries = [
    { name: 'Automotive', desc: 'Powertrain and body-in-white models' },
    { name: 'Manufacturing', desc: 'Plant layouts and process cells' },
    { name: 'Architecture', desc: 'Massing, township and interior models' },
    { name: 'Engineering', desc: 'Mechanism and assembly validation' },
    { name: 'Education', desc: 'Teaching models and demo kits' },
    { name: 'Medical', desc: 'Anatomical and device models' },
    { name: 'Research', desc: 'Experimental rigs and fixtures' },
    { name: 'Robotics', desc: 'Arm, chassis and gripper mockups' },
  ];

  const processSteps = [
    { n: '01', title: 'Share Requirement', desc: 'Send drawings, references or a rough brief.' },
    { n: '02', title: 'Engineering Consultation', desc: 'We scope scale, material and tolerances.' },
    { n: '03', title: 'Design Review', desc: 'Digital review before anything is built.' },
    { n: '04', title: 'Quotation', desc: 'Transparent pricing and timeline.' },
    { n: '05', title: 'Manufacturing', desc: 'Precision printing and machining.' },
    { n: '06', title: 'Post-Processing', desc: 'Finishing, painting and assembly.' },
    { n: '07', title: 'Quality Inspection', desc: 'Dimensional and visual QC.' },
    { n: '08', title: 'Packaging', desc: 'Custom protective packaging.' },
    { n: '09', title: 'Delivery', desc: 'Pan-India, tracked and insured.' },
  ];

  const navLinks = (
    <>
      <a href="#land-page-solutions" onClick={scrollToId('land-page-solutions')}>Solutions</a>
      <a href="#land-page-industries" onClick={scrollToId('land-page-industries')}>Industries</a>
      <a href="#land-page-process" onClick={scrollToId('land-page-process')}>Process</a>
      <a href="#land-page-why" onClick={scrollToId('land-page-why')}>Why Models</a>
      <a href="/gallery" onClick={handleGallery}>Gallery</a>
      <a href="/ExploreFeatures" onClick={handleExploreMore}>Explore More</a>
    </>
  );

  const scrollTopButtonStyle = {
    position: 'fixed', bottom: '100px', right: '30px', width: '50px', height: '50px',
    borderRadius: '50%', backgroundColor: '#2563eb', color: 'white', border: 'none',
    cursor: 'pointer', display: showScrollTop ? 'flex' : 'none', alignItems: 'center',
    justifyContent: 'center', boxShadow: '0 4px 12px rgba(37,99,235,0.4)', zIndex: 1000,
    transition: 'all 0.3s ease'
  };

  const whatsappButtonStyle = {
    position: 'fixed', bottom: '30px', right: '25px', width: '60px', height: '60px',
    borderRadius: '50%', backgroundColor: '#25D366', color: 'white', border: 'none',
    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
    boxShadow: '0 4px 12px rgba(37, 211, 102, 0.4)', zIndex: 1000, transition: 'all 0.3s ease',
    animation: 'landPageWhatsappPulse 2s infinite'
  };

  const hover = (scale, color) => (e) => {
    e.currentTarget.style.transform = `scale(${scale})`;
    e.currentTarget.style.backgroundColor = color;
  };

  const marquee = industries.map((ind) => ind.name);

  const handleSolutionLearnMore = (path) => (e) => {
    if (!path) return; // fall through to default anchor behavior
    e.preventDefault();
    navigate(path);
  };

  return (
    <div className="land-page-root">
      {/* NAV */}
      <header id="land-page-header" className={`land-page-header ${scrolled ? 'land-page-header-scrolled' : ''}`}>
        <div className="land-page-nav-row">
          <a className="land-page-logo" href="#land-page-top">
            <img src={logo} alt="Dimensify3D Logo" className="land-page-logo-img" />
            <div>
              <div className="land-page-brand-text">Dimensify3D</div>
              <div className="land-page-brand-sub">3D Printing Solutions</div>
            </div>
          </a>
          <nav className="land-page-nav-links">{navLinks}</nav>
          <div className="land-page-nav-cta">
            <a href="#land-page-quote" onClick={scrollToId('land-page-quote')} className="land-page-btn land-page-btn-primary">Request a Quote</a>
          </div>
          <button
            className={`land-page-burger ${menuOpen ? 'land-page-burger-open' : ''}`}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span></span>
            <span></span>
            <span></span>
          </button>
        </div>

        <div className={`land-page-mobile-nav ${menuOpen ? 'land-page-mobile-nav-open' : ''}`}>
          {navLinks}
          <a href="#land-page-quote" onClick={scrollToId('land-page-quote')} className="land-page-btn land-page-btn-primary land-page-mobile-cta">Request a Quote</a>
        </div>
      </header>

      <main id="land-page-top">
        {/* HERO */}
        <section className="land-page-hero">
          <div className="land-page-blueprint"></div>
          <div className="land-page-container land-page-hero-grid">
            <div className="land-page-reveal">
              <span className="land-page-eyebrow">Engineering &amp; Rapid Manufacturing</span>
              <h1 className="land-page-hero-title">Engineering Ideas.<br /><em>Built to Scale.</em></h1>
              <p className="land-page-hero-lead">
                We design and manufacture industrial scale models, mechanical miniatures,
                architectural models, functional prototypes, exhibition displays, and custom
                manufacturing solutions for businesses across India.
              </p>
              <div className="land-page-hero-actions">
                <a href="#land-page-quote" onClick={scrollToId('land-page-quote')} className="land-page-btn land-page-btn-primary">
                  Request a Quote <ArrowRight size={16} />
                </a>
                <a href="#land-page-solutions" onClick={scrollToId('land-page-solutions')} className="land-page-btn land-page-btn-ghost">
                  Explore Our Work
                </a>
              </div>
              <div className="land-page-trust-strip">
                <div className="land-page-trust-item"><Check size={16} /> Industrial Engineering Models</div>
                <div className="land-page-trust-item"><Check size={16} /> Rapid Prototyping</div>
                <div className="land-page-trust-item"><Check size={16} /> Bulk Manufacturing</div>
                <div className="land-page-trust-item"><Check size={16} /> Pan-India Delivery</div>
              </div>
            </div>

            <div className="land-page-hero-visual land-page-reveal">
              <div className="land-page-collage">
                {[0, 1, 2, 3].map((i) => {
                  const img = latestImages[i];
                  if (!img) {
                    return (
                      <div
                        key={i}
                        className={`land-page-collage-tile land-page-collage-empty ${galleryLoading ? 'land-page-collage-loading' : ''}`}
                      />
                    );
                  }
                  return (
                    <button
                      type="button"
                      key={i}
                      className="land-page-collage-tile"
                      onClick={handleGallery}
                      aria-label={`View ${img.name || img.category} in gallery`}
                    >
                      <span className="land-page-collage-inner">
                        <img className="land-page-collage-backdrop" src={img.url} alt="" aria-hidden="true" />
                        <img className="land-page-collage-photo" src={img.url} alt={img.name || img.category} />
                        <span className="land-page-collage-label">{img.category}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* MARQUEE */}
        <div className="land-page-marquee-strip">
          <div className="land-page-marquee">
            {[...marquee, ...marquee].map((t, i) => <span key={i}>{t}</span>)}
          </div>
        </div>

        {/* SOLUTIONS */}
        <section className="land-page-pad" id="land-page-solutions">
          <div className="land-page-container">
            <div className="land-page-sec-head land-page-reveal">
              <span className="land-page-eyebrow">Capabilities</span>
              <h2>What can we build for you?</h2>
              <p>Six disciplines, one engineering process — from a single validation piece to production-scale runs.</p>
            </div>
            <div className="land-page-sol-grid">
              {solutions.map((s) => (
                <div className="land-page-sol-card land-page-reveal" key={s.title}>
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                  <div className="land-page-sol-tags">
                    {s.tags.map((t) => <span key={t}>{t}</span>)}
                  </div>
                  <a
                    href={s.path || '#land-page-quote'}
                    onClick={s.path ? handleSolutionLearnMore(s.path) : scrollToId('land-page-quote')}
                    className="land-page-sol-link"
                  >
                    Learn more <ArrowRight size={14} />
                  </a>
                </div>
              ))}
            </div>
            <div className="land-page-badge-run land-page-reveal"><span className="land-page-dot"></span> From 1 piece to large production runs</div>
          </div>
        </section>

        {/* INDUSTRIES */}
        <section className="land-page-pad-tight" id="land-page-industries">
          <div className="land-page-container">
            <div className="land-page-sec-head land-page-reveal">
              <span className="land-page-eyebrow">Industries We Serve</span>
              <h2>Built for how your industry works</h2>
            </div>
            <div className="land-page-ind-grid">
              {industries.map((ind) => (
                <div className="land-page-ind-card land-page-reveal" key={ind.name}>
                  <h4>{ind.name}</h4>
                  <p>{ind.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* PROCESS */}
        <section className="land-page-pad" id="land-page-process">
          <div className="land-page-container">
            <div className="land-page-sec-head land-page-reveal">
              <span className="land-page-eyebrow">Our Process</span>
              <h2>From your brief to your dock</h2>
            </div>
            <div className="land-page-timeline">
              {processSteps.map((step) => (
                <div className="land-page-tl-step land-page-reveal" key={step.n}>
                  <div className="land-page-tl-dot">{step.n}</div>
                  <h4>{step.title}</h4>
                  <p>{step.desc}</p>
                </div>
              ))}
            </div>

            <div className="land-page-sec-head land-page-reveal" style={{ marginTop: '56px' }}>
              <span className="land-page-eyebrow">Scales With You</span>
              <h2>From prototype to production</h2>
              <p>Whether you need one proof of concept or thousands of production parts, our workflow scales with your business.</p>
            </div>
            <div className="land-page-flow-strip land-page-reveal">
              <div className="land-page-flow-node land-page-on">Idea</div><span className="land-page-flow-arrow">→</span>
              <div className="land-page-flow-node">Prototype</div><span className="land-page-flow-arrow">→</span>
              <div className="land-page-flow-node">Validation</div><span className="land-page-flow-arrow">→</span>
              <div className="land-page-flow-node">Pilot Batch</div><span className="land-page-flow-arrow">→</span>
              <div className="land-page-flow-node">Production</div><span className="land-page-flow-arrow">→</span>
              <div className="land-page-flow-node land-page-on">Bulk Manufacturing</div>
            </div>
          </div>
        </section>

        {/* WHY MODELS MATTER */}
        <section className="land-page-pad land-page-why-bg" id="land-page-why">
          <div className="land-page-container">
            <div className="land-page-sec-head land-page-reveal">
              <span className="land-page-eyebrow land-page-eyebrow-light">The Case For Physical</span>
              <h2>Why physical models matter</h2>
              <p>A rendering asks people to imagine. A physical model lets them decide — faster approvals, fewer revisions, clearer conversations.</p>
            </div>
            <div className="land-page-compare-grid">
              {whyItems.map((w) => (
                <div className="land-page-compare-card land-page-reveal" key={w.num}>
                  <div className="land-page-compare-num">{w.num}</div>
                  <h4>{w.title}</h4>
                  <p>{w.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* LATEST GALLERY */}
        <section className="land-page-pad-tight" id="land-page-gallery">
          <div className="land-page-container">
            <div className="land-page-sec-head land-page-reveal">
              <span className="land-page-eyebrow">Our Work</span>
              <h2>Latest from the gallery</h2>
              <p>A quick look at recently completed models, prototypes and engineering builds.</p>
            </div>

            {galleryLoading ? (
              <div className="land-page-gallery-loading">
                <div className="land-page-gallery-spinner" />
                <span>Loading latest work...</span>
              </div>
            ) : latestImages.length === 0 ? (
              <div className="land-page-gallery-empty">
                <Images size={40} />
                <p>No gallery images yet. Check back soon for our latest builds.</p>
              </div>
            ) : (
              <>
                <div className="land-page-gallery-grid">
                  {latestImages.map((img, i) => (
                    <button
                      key={img.id || `${img.url}-${i}`}
                      className="land-page-gallery-card land-page-reveal"
                      onClick={handleGallery}
                      aria-label={`View ${img.name || img.category} in full gallery`}
                    >
                      <img src={img.url} alt={img.name || img.category} loading="lazy" decoding="async" />
                      <span className="land-page-gallery-card-tag">{img.category}</span>
                    </button>
                  ))}
                </div>
                <div className="land-page-gallery-cta">
                  <button className="land-page-btn land-page-btn-primary" onClick={handleGallery}>
                    View More <ArrowRight size={16} />
                  </button>
                </div>
              </>
            )}
          </div>
        </section>

        {/* QUOTE FORM */}
        <section className="land-page-pad" id="land-page-quote">
          <div className="land-page-container">
            <div className="land-page-contact-wrap land-page-reveal">
              <div className="land-page-contact-left">
                <span className="land-page-eyebrow land-page-eyebrow-light">Start A Project</span>
                <h2>Get Your Custom Quote</h2>
                <p>Tell us what you're trying to build. An engineer, not a salesperson, will review your brief and get back to you.</p>
                <ul className="land-page-contact-points">
                  <li><Check size={16} /> Dedicated project consultation</li>
                  <li><Check size={16} /> Confidential handling, NDA supported</li>
                  <li><Check size={16} /> Quotes typically within 48 hours</li>
                  <li><Check size={16} /> Nationwide, tracked delivery</li>
                </ul>
              </div>

              <div className="land-page-contact-right">
                <form onSubmit={handleSubmit}>
                  {[
                    { name: 'name', label: 'Name', type: 'text', required: true, placeholder: 'Enter Your Name' },
                    { name: 'phone', label: 'Phone', type: 'tel', required: true, placeholder: 'Enter Your Phone Number' },
                    { name: 'email', label: 'Email', type: 'email', required: false, placeholder: 'Enter Your Email (Optional)' },
                  ].map((f) => (
                    <div className="land-page-field" key={f.name}>
                      <label className={f.required ? 'land-page-required-field' : 'land-page-optional-field'}>{f.label}</label>
                      <input
                        type={f.type}
                        name={f.name}
                        required={f.required}
                        value={formData[f.name]}
                        onChange={handleChange}
                        placeholder={f.placeholder}
                        disabled={isSubmitting}
                        className="land-page-input"
                      />
                    </div>
                  ))}

                  <div className="land-page-field">
                    <label className="land-page-required-field">Requirement Type</label>
                    <select
                      name="requirementType"
                      required
                      value={formData.requirementType}
                      onChange={handleChange}
                      disabled={isSubmitting}
                      className="land-page-input"
                    >
                      <option value="">Select type</option>
                      <option value="prototype">Prototype</option>
                      <option value="machine-part">Machine Part</option>
                      <option value="model">Model</option>
                      <option value="workflow-design">Workflow Design</option>
                    </select>
                  </div>

                  <div className="land-page-field">
                    <label className="land-page-optional-field">Upload Design (Optional)</label>
                    <div className="land-page-file-upload-area">
                      <Upload size={26} />
                      <p>STL, OBJ, STEP, IGES, DWG, PDF, PNG, JPG up to 10MB</p>
                      {formData.file && (
                        <p className="land-page-file-selected">
                          <Check size={16} /> Selected: {formData.file.name}
                        </p>
                      )}
                      <input
                        type="file"
                        name="file"
                        onChange={handleChange}
                        className="land-page-hidden-input"
                        accept=".stl,.obj,.step,.stp,.iges,.igs,.dwg,.pdf,.png,.jpg,.jpeg"
                        id="file-upload"
                        disabled={isSubmitting}
                      />
                      <label htmlFor="file-upload" className={`land-page-btn land-page-btn-light ${isSubmitting ? 'land-page-disabled' : ''}`}>
                        Choose File
                      </label>
                    </div>
                  </div>

                  <button type="submit" className="land-page-submit-btn" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <span className="land-page-spinner" /> Submitting...
                      </>
                    ) : (
                      'Get Quote Now'
                    )}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />

      <button
        onClick={scrollToTop}
        style={scrollTopButtonStyle}
        onMouseEnter={hover(1.1, '#1e40af')}
        onMouseLeave={hover(1, '#2563eb')}
        aria-label="Scroll to top"
      >
        <ArrowUp size={24} />
      </button>

      <button
        onClick={handleWhatsAppClick}
        style={whatsappButtonStyle}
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