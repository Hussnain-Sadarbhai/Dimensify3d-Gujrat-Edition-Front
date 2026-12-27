import React, { useRef, useState } from 'react';
import { Upload, Check, X } from 'lucide-react';
import { toast } from 'react-toastify';
import API_BASE_URL from './apiConfig';
import './LandingPage.css';
import './ServicesPage.css';

const EMPTY = { name: '', phone: '', email: '', requirementType: '', file: null };
const FIELDS = [
  { name: 'name', label: 'Name', type: 'text', required: true, placeholder: 'Enter Your Name' },
  { name: 'phone', label: 'Phone', type: 'tel', required: true, placeholder: 'Enter Your Phone Number' },
  { name: 'email', label: 'Email', type: 'email', required: false, placeholder: 'Enter Your Email (Optional)' },
];

// Reusable quote form. The page using it needs one <ToastContainer />.
export default function QuoteForm({ className = '' }) {
  const [data, setData] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    setData((p) => ({ ...p, [name]: files ? files[0] || null : value }));
  };

  const clearFile = () => {
    setData((p) => ({ ...p, file: null }));
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fail = (msg) => toast.error(msg, { position: 'top-right', autoClose: 5000 });
    if (!data.name.trim() || !data.phone.trim() || !data.requirementType) return fail('Please fill in all required fields!');
    if (!/^[+]?[1-9]\d{0,15}$/.test(data.phone.replace(/\s/g, ''))) return fail('Please enter a valid phone number!');
    if (data.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) return fail('Please enter a valid email address!');

    setBusy(true);
    try {
      const body = new FormData();
      ['name', 'phone', 'email'].forEach((k) => body.append(k, data[k].trim()));
      body.append('requirementType', data.requirementType);
      if (data.file) body.append('file', data.file);

      const res = await fetch(`${API_BASE_URL}/api/quote-request`, { method: 'POST', body });
      const json = await res.json();
      if (res.ok && json.success) {
        toast.success(`Quote request submitted successfully! Request ID: ${json.data.quoteId}. We will contact you soon.`, { position: 'top-right', autoClose: 7000 });
        setData(EMPTY);
        if (fileRef.current) fileRef.current.value = '';
      } else {
        fail(json.message || 'Failed to submit quote request. Please try again.');
      }
    } catch (err) {
      console.error('Error submitting quote request:', err);
      fail('Network error. Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className={`quote-form ${className}`} onSubmit={handleSubmit}>
      {FIELDS.map((f) => (
        <label className="land-page-field" key={f.name}>
          <span className={f.required ? 'land-page-required-field' : ''}>{f.label}</span>
          <input className="land-page-input" {...{ name: f.name, type: f.type, required: f.required, placeholder: f.placeholder }}
            value={data[f.name]} onChange={handleChange} disabled={busy} />
        </label>
      ))}
      <label className="land-page-field">
        <span className="land-page-required-field">Requirement Type</span>
        <select className="land-page-input" name="requirementType" required value={data.requirementType} onChange={handleChange} disabled={busy}>
          <option value="">Select type</option>
          <option value="prototype">Prototype</option>
          <option value="machine-part">Machine Part</option>
          <option value="model">Model</option>
          <option value="workflow-design">Workflow Design</option>
        </select>
      </label>
      <div className="land-page-field">
        <div className="land-page-file-upload-area">
          <Upload size={26} style={{ margin: '0 auto' }} />
          <p>Upload design (optional): STL, OBJ, STEP, IGES, DWG, PDF, PNG, JPG up to 10MB</p>

          {data.file && (
            <div className="land-page-file-selected-pill">
              <span className="land-page-file-selected-text">
                <Check size={16} /> {data.file.name}
              </span>
              <button
                type="button"
                className="land-page-file-remove"
                onClick={clearFile}
                disabled={busy}
                aria-label="Remove selected file"
                title="Remove file"
              >
                <X size={14} />
              </button>
            </div>
          )}

          <input ref={fileRef} type="file" name="file" className="land-page-hidden-input" onChange={handleChange} disabled={busy}
            accept=".stl,.obj,.step,.stp,.iges,.igs,.dwg,.pdf,.png,.jpg,.jpeg" />
          <button type="button" className="land-page-btn land-page-btn-light" style={{ marginTop: 12 }}
            onClick={() => fileRef.current.click()} disabled={busy}>
            {data.file ? 'Change File' : 'Choose File'}
          </button>
        </div>
      </div>
      <button type="submit" className="land-page-submit-btn" disabled={busy}>
        {busy ? <><span className="land-page-spinner" /> Submitting...</> : 'Get Quote Now'}
      </button>
    </form>
  );
}