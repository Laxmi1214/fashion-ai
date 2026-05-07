import { useEffect, useState } from 'react';
import menImage from '../media/men.jpg';
import occasionImage from '../media/occ2.jpg';
import personOneImage from '../media/person1.jpg';
import personTwoImage from '../media/person2.jpg';
import personThreeImage from '../media/person3.jpg';
import womenImage from '../media/women.jpg';

const initialForm = {
  gender: 'Women',
  occasion: 'Wedding',
  vibe: 'Elegant',
  season: 'Summer',
  budget: 'Mid-range',
  colorPalette: '',
  bodyType: '',
  notes: '',
};

const selectOptions = {
  gender: ['Women', 'Men', 'Unisex'],
  occasion: ['Wedding', 'Party', 'Office', 'Casual', 'Date Night', 'Festive Event'],
  vibe: ['Elegant', 'Minimal', 'Streetwear', 'Smart Casual', 'Romantic', 'Bold'],
  season: ['Summer', 'Monsoon', 'Winter', 'Spring', 'All Season'],
  budget: ['Budget-friendly', 'Mid-range', 'Premium'],
};

const hexColorNames = {
  '#000000': 'Black',
  '#ffffff': 'White',
  '#f5f5f5': 'Off White',
  '#f5f5f0': 'Ivory',
  '#f5f3ef': 'Cream',
  '#f5e6cc': 'Beige',
  '#964b00': 'Brown',
  '#8b4513': 'Saddle Brown',
  '#800000': 'Maroon',
  '#ff0000': 'Red',
  '#0000ff': 'Blue',
  '#008000': 'Green',
  '#808000': 'Olive',
  '#ffff00': 'Yellow',
  '#ffa500': 'Orange',
  '#ffc0cb': 'Pink',
  '#800080': 'Purple',
  '#808080': 'Gray',
  '#c0c0c0': 'Silver',
  '#d4af37': 'Gold',
  '#000080': 'Navy',
  '#add8e6': 'Light Blue',
  '#f5f5dc': 'Beige',
};

async function readJsonResponse(response) {
  const rawText = await response.text();

  if (!rawText) {
    return null;
  }

  try {
    return JSON.parse(rawText);
  } catch {
    const contentType = response.headers.get('content-type') || 'unknown response type';
    const preview = rawText.replace(/\s+/g, ' ').slice(0, 120);
    throw new Error(
      `The app expected JSON from /api/generate-look, but received ${contentType}. Make sure the Express server is running with "npm run dev". Response preview: ${preview}`
    );
  }
}

function normalizeColorName(color) {
  const value = String(color || '').trim();
  const lowerValue = value.toLowerCase();

  if (hexColorNames[lowerValue]) {
    return hexColorNames[lowerValue];
  }

  if (/^#[0-9a-f]{6}$/i.test(value)) {
    return 'Signature Tone';
  }

  return value;
}

function readSessionJson(key, fallback) {
  const savedValue = sessionStorage.getItem(key);

  if (!savedValue) {
    return fallback;
  }

  try {
    return JSON.parse(savedValue);
  } catch {
    sessionStorage.removeItem(key);
    return fallback;
  }
}

function normalizeTextList(value) {
  if (Array.isArray(value)) {
    return value.filter(Boolean).map(String);
  }

  if (value) {
    return [String(value)];
  }

  return [];
}

function normalizeForm(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return initialForm;
  }

  return {
    ...initialForm,
    ...value,
  };
}

function UploadField({ label, helper, fileName, preview, onChange }) {
  return (
    <label className="field field-wide upload-field">
      <span>{label}</span>
      <div className="upload-input-shell">
        <input type="file" accept="image/*" onChange={onChange} className="upload-input" />
        <div className="upload-input-content">
          <div className="upload-copy">
            <strong>{fileName ? 'Image Ready' : 'Choose An Image'}</strong>
            <p>{fileName || helper}</p>
          </div>
          <span className="upload-pill">{fileName ? 'Change File' : 'Browse'}</span>
        </div>
        {preview ? <img src={preview} alt="" className="upload-thumb" /> : null}
      </div>
    </label>
  );
}

function AppShell() {
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(() => readSessionJson('dresscrush-result', null));
  const [submittedForm, setSubmittedForm] = useState(() => normalizeForm(readSessionJson('dresscrush-form', initialForm)));
  const [imageFile, setImageFile] = useState(null);
  const [uploadedImage, setUploadedImage] = useState(() => sessionStorage.getItem('dresscrush-image') || '');
  const [uploadedImageName, setUploadedImageName] = useState(() => sessionStorage.getItem('dresscrush-image-name') || '');
  const [currentPath, setCurrentPath] = useState(window.location.pathname);

  useEffect(() => {
    const handlePopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (currentPath === '/try-on') {
      navigate('/visualize', { replace: true });
    }
  }, [currentPath]);

  useEffect(() => {
    const elements = document.querySelectorAll('[data-reveal]');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.18, rootMargin: '0px 0px -8% 0px' }
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [currentPath]);

  function navigate(path, options = {}) {
    if (options.replace) {
      window.history.replaceState({}, '', path);
    } else {
      window.history.pushState({}, '', path);
    }

    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function handleImageChange(event) {
    const file = event.target.files?.[0];

    if (!file) {
      setImageFile(null);
      setUploadedImage('');
      setUploadedImageName('');
      sessionStorage.removeItem('dresscrush-image');
      sessionStorage.removeItem('dresscrush-image-name');
      return;
    }

    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      const resultUrl = String(reader.result || '');
      setUploadedImage(resultUrl);
      setUploadedImageName(file.name);
      sessionStorage.setItem('dresscrush-image', resultUrl);
      sessionStorage.setItem('dresscrush-image-name', file.name);
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (!imageFile) {
        throw new Error('Please upload your image before generating your AI look.');
      }

      const formData = new FormData();
      formData.append('image', imageFile);
      Object.entries(form).forEach(([key, value]) => {
        formData.append(key, value);
      });

      const response = await fetch('/api/generate-look', {
        method: 'POST',
        body: formData,
      });

      const data = await readJsonResponse(response);

      if (!response.ok || !data) {
        throw new Error(data?.error || 'We could not generate your AI look right now. Please try again.');
      }

      setResult(data);
      setSubmittedForm(form);
      sessionStorage.setItem('dresscrush-result', JSON.stringify(data));
      sessionStorage.setItem('dresscrush-form', JSON.stringify(form));
      navigate('/results');
    } catch (requestError) {
      setError(requestError.message || 'We could not generate your AI look right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  if (currentPath === '/results') {
    return (
      <ResultsPage
        form={submittedForm}
        result={result}
        uploadedImage={uploadedImage}
        uploadedImageName={uploadedImageName}
        onBack={() => navigate('/visualize')}
        loading={loading}
        error={error}
      />
    );
  }

  if (currentPath === '/visualize') {
    return (
      <TryOnPage
        form={form}
        loading={loading}
        error={error}
        uploadedImage={uploadedImage}
        uploadedImageName={uploadedImageName}
        onBack={() => navigate('/')}
        onChange={handleChange}
        onImageChange={handleImageChange}
        onSubmit={handleSubmit}
      />
    );
  }

  return (
    <LandingPage
      onTryNow={() => navigate('/visualize')}
    />
  );
}

function LandingPage({ onTryNow }) {
  return (
    <>
      <header className="hero" id="top">
        <div className="hero-overlay"></div>
        <nav className="navbar">
          <a href="/" className="brand">DRESSCRUSH</a>
          <div className="nav-links">
            <a href="#about">About</a>
            <a href="#stylist">AI Visualizer</a>
            <a href="#looks">Looks</a>
            <a href="#contact">Contact</a>
          </div>
        </nav>

        <div className="hero-content">
          <p className="eyebrow reveal is-visible" data-reveal style={{ '--delay': '0.05s' }}>AI outfit recommendation for modern personal style</p>
          <h1 className="reveal is-visible" data-reveal style={{ '--delay': '0.12s' }}>Find the look that feels like you.</h1>
          <p className="hero-description reveal is-visible" data-reveal style={{ '--delay': '0.2s' }}>
            DressCrush matches body type, mood, color preferences, and occasion to create outfit ideas that feel personal instead of generic.
          </p>
          <div className="hero-actions reveal is-visible" data-reveal style={{ '--delay': '0.28s' }}>
            <button type="button" className="btn btn-primary" onClick={onTryNow}>Try The AI Visualizer</button>
            <a href="#about" className="btn btn-secondary">How It Works</a>
          </div>
          <div className="hero-stats">
            <div className="stat-card reveal is-visible" data-reveal style={{ '--delay': '0.36s' }}>
              <span className="stat-value">AI-led</span>
              <span className="stat-label">Recommendations tailored to style signals</span>
            </div>
            <div className="stat-card reveal is-visible" data-reveal style={{ '--delay': '0.46s' }}>
              <span className="stat-value">3 Looks</span>
              <span className="stat-label">Distinct outfit directions generated in one request</span>
            </div>
            <div className="stat-card reveal is-visible" data-reveal style={{ '--delay': '0.56s' }}>
              <span className="stat-value">Fast</span>
              <span className="stat-label">Discover better looks in just a few taps</span>
            </div>
          </div>
        </div>
      </header>

      <main>
        <section className="stylist-section reveal-section" id="stylist" data-reveal>
          <div className="section-intro reveal-child" style={{ '--delay': '0.05s' }}>
            <p className="section-tag">Visualization Flow</p>
            <h2>The homepage stays clean. The AI fashion visualization gets its own page.</h2>
          </div>

          <div className="stylist-grid stylist-grid-single">
            <div className="results-preview reveal-child" style={{ '--delay': '0.14s' }}>
              <p className="section-tag">What Happens Next</p>
              <h3>User clicks one button, opens the visualization page, uploads an image, and submits style details there.</h3>
              <p>
                This keeps the landing page focused on brand and storytelling, while the actual AI visualization workflow gets a more product-like space of its own.
              </p>
              <ul className="placeholder-list">
                <li>Main page: brand, explanation, CTA.</li>
                <li>Visualization page: image upload and styling inputs.</li>
                <li>Results page: final recommendation cards in a clean layout.</li>
              </ul>
              <button type="button" className="btn btn-primary" onClick={onTryNow}>Open Visualization Page</button>
            </div>
          </div>
        </section>

        <section className="about-section reveal-section" id="about" data-reveal>
          <div className="section-intro reveal-child" style={{ '--delay': '0.05s' }}>
            <p className="section-tag">What DressCrush Does</p>
            <h2>An extension of your style, not a replacement for it.</h2>
          </div>
          <div className="about-grid">
            <div className="about-lead reveal-child" style={{ '--delay': '0.14s' }}>
              <p>DressCrush helps you discover outfits that truly match your personality, vibe, and everyday needs.</p>
            </div>
            <div className="about-copy reveal-child" style={{ '--delay': '0.24s' }}>
              <p>From casual plans to standout occasions, the platform turns your preferences into practical outfit ideas you can actually wear with confidence.</p>
              <p>It is built to reduce decision fatigue, surface flattering combinations, and help you try styles you might have missed on your own.</p>
            </div>
          </div>
        </section>

        <section className="category-wrapper" id="categories">
          <section className="category-section reveal-section" data-reveal>
            <div className="category-image reveal-child" style={{ '--delay': '0.05s' }}>
              <img src={womenImage} alt="Clothes for her" />
            </div>
            <div className="category-content reveal-child" style={{ '--delay': '0.18s' }}>
              <p className="section-tag">Style Edit</p>
              <h2>Clothes for Her</h2>
              <p className="category-description">Discover looks that balance confidence, comfort, and trend-aware styling.</p>
              <ul className="features">
                <li>Personalized suggestions for body shape and fit</li>
                <li>Colors chosen to complement your skin tone</li>
                <li>Fresh styling ideas based on current fashion moods</li>
              </ul>
            </div>
          </section>

          <section className="category-section reverse reveal-section" data-reveal>
            <div className="category-image reveal-child" style={{ '--delay': '0.05s' }}>
              <img src={menImage} alt="Clothes for him" />
            </div>
            <div className="category-content reveal-child" style={{ '--delay': '0.18s' }}>
              <p className="section-tag">Style Edit</p>
              <h2>Clothes for Him</h2>
              <p className="category-description">Upgrade everyday dressing with pieces that look polished without feeling overdone.</p>
              <ul className="features">
                <li>Smart casual outfit recommendations for daily wear</li>
                <li>Effortless combinations for work, weekends, and events</li>
                <li>AI-powered suggestions that keep style simple and sharp</li>
              </ul>
            </div>
          </section>
        </section>

        <section className="people-section reveal-section" id="looks" data-reveal>
          <div className="section-intro centered reveal-child" style={{ '--delay': '0.05s' }}>
            <p className="section-tag">Styled Inspiration</p>
            <h2>Real people. Real confidence. Refined by DressCrush.</h2>
          </div>
          <div className="people-container">
            <article className="person-card reveal-child" style={{ '--delay': '0.14s' }}>
              <img src={personOneImage} alt="AI styled look example one" />
              <p className="name">AI Styled Look</p>
            </article>
            <article className="person-card reveal-child" style={{ '--delay': '0.22s' }}>
              <img src={personTwoImage} alt="AI styled look example two" />
              <p className="name">Perfect Match by DressCrush</p>
            </article>
            <article className="person-card reveal-child" style={{ '--delay': '0.3s' }}>
              <img src={personThreeImage} alt="AI styled look example three" />
              <p className="name">Curated for Your Style</p>
            </article>
          </div>
        </section>

        <section className="occasion-section reveal-section" data-reveal>
          <div className="occasion-image reveal-child" style={{ '--delay': '0.05s' }}>
            <img src={occasionImage} alt="Style suggestions for different occasions" />
          </div>
          <div className="occasion-content reveal-child" style={{ '--delay': '0.18s' }}>
            <p className="section-tag">Occasion Matching</p>
            <h2>Find your style for every moment that matters.</h2>
            <ul className="occasion-list">
              <li><strong>Wedding Looks</strong> Elegant styling for memorable celebrations.</li>
              <li><strong>Party Wear</strong> Bold, current outfits that help you stand out.</li>
              <li><strong>Office Style</strong> Clean and confident combinations for workdays.</li>
              <li><strong>Casual Outfits</strong> Relaxed fashion that still feels thoughtfully styled.</li>
              <li><strong>Date Night</strong> Looks designed to feel polished, easy, and memorable.</li>
            </ul>
          </div>
        </section>

        <section className="cta-section reveal-section" id="contact" data-reveal>
          <p className="section-tag reveal-child" style={{ '--delay': '0.05s' }}>Ready to Try It</p>
          <h2 className="reveal-child" style={{ '--delay': '0.14s' }}>Fall in love with your style again.</h2>
          <p className="cta-subtext reveal-child" style={{ '--delay': '0.22s' }}>
            Discover outfits tailored for you with AI-powered styling that feels elevated, personal, and easy to explore.
          </p>
          <button type="button" className="btn btn-primary reveal-child" style={{ '--delay': '0.3s' }} onClick={onTryNow}>Go To Visualization Page</button>
          <div className="cta-footer reveal-child" style={{ '--delay': '0.38s' }}>
            <p>DressCrush</p>
            <p>Your Personal AI Fashion Visualizer</p>
            <p>Powered by React, Express, and Groq</p>
          </div>
        </section>
      </main>
    </>
  );
}

function TryOnPage({
  form,
  loading,
  error,
  uploadedImage,
  uploadedImageName,
  onBack,
  onChange,
  onImageChange,
  onSubmit,
}) {
  return (
    <main className="results-page">
      <section className="results-hero">
        <div className="results-shell">
          <button type="button" className="back-link" onClick={onBack}>Back To Home</button>
          <p className="section-tag">AI Fashion Visualization</p>
          <h1>Upload your image and style preferences in one focused space.</h1>
          <p className="results-lead">
            This page is dedicated to the AI look generation flow, so the homepage stays polished while the user gets a clearer product experience here.
          </p>
        </div>
      </section>

      <section className="results-layout">
        <aside className="results-sidebar">
          <h2>Upload Preview</h2>
          <div className="upload-box">
            {uploadedImage ? (
              <>
                <img src={uploadedImage} alt="User upload preview" className="upload-preview" />
                <p className="upload-name">{uploadedImageName}</p>
              </>
            ) : (
              <p>No image selected yet. Upload a photo to preview it here.</p>
            )}
          </div>
        </aside>

        <section className="results-main">
          <form className="stylist-form form-standalone" onSubmit={onSubmit}>
            <div className="form-grid">
              <UploadField
                label="Upload your image"
                helper="Add a clear full-body or upper-body photo so DressCrush can build your fashion visualization."
                fileName={uploadedImageName}
                preview={uploadedImage}
                onChange={onImageChange}
              />
              <FormFields form={form} onChange={onChange} />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Generating Look...' : 'Generate Look'}
              </button>
            </div>
            {error ? <p className="form-error">{error}</p> : null}
          </form>
        </section>
      </section>
    </main>
  );
}

function ResultsPage({
  form,
  result,
  uploadedImage,
  uploadedImageName,
  onBack,
  error,
}) {
  const safeForm = normalizeForm(form);

  return (
    <main className="results-page">
      <section className="results-hero">
        <div className="results-shell">
          <button type="button" className="back-link" onClick={onBack}>Back To Visualizer</button>
          <p className="section-tag">Your Results</p>
          <h1>Your outfit recommendations are ready.</h1>
          <p className="results-lead">
            {result?.summary || 'Your saved outfit recommendations will appear here after you submit the form.'}
          </p>
        </div>
      </section>

      <section className="results-layout">
        <aside className="results-sidebar">
          <h2>Submitted Preferences</h2>
          {uploadedImage ? (
            <div className="upload-box compact">
              <img src={uploadedImage} alt="Submitted user preview" className="upload-preview" />
              <p className="upload-name">{uploadedImageName}</p>
            </div>
          ) : null}
          <ul className="submitted-list">
            <li><strong>For</strong> {safeForm.gender}</li>
            <li><strong>Occasion</strong> {safeForm.occasion}</li>
            <li><strong>Vibe</strong> {safeForm.vibe}</li>
            <li><strong>Season</strong> {safeForm.season}</li>
            <li><strong>Budget</strong> {safeForm.budget}</li>
            <li><strong>Colors</strong> {safeForm.colorPalette || 'No preference added'}</li>
            <li><strong>Fit Notes</strong> {safeForm.bodyType || 'No fit notes added'}</li>
            <li><strong>Extra Notes</strong> {safeForm.notes || 'No extra notes added'}</li>
          </ul>
        </aside>

        <section className="results-main">
          {result?.recommendations?.length ? (
            <div className="results-card-grid">
              {result.recommendations?.map((recommendation, index) => (
                <RecommendationCard
                  key={`${recommendation?.title || 'recommendation'}-${index}`}
                  recommendation={recommendation}
                  index={index}
                />
              ))}
            </div>
          ) : (
            <div className="results-empty">
              <h2>No recommendation loaded yet</h2>
              <p>Go back to the visualizer page, submit your preferences, and DressCrush will open this page with your outfit recommendations.</p>
            </div>
          )}
          {error ? <p className="form-error">{error}</p> : null}
        </section>
      </section>
    </main>
  );
}

function RecommendationCard({ recommendation, index }) {
  const pieces = recommendation?.pieces || {};
  const palette = normalizeTextList(recommendation?.palette);
  const accessories = normalizeTextList(pieces.accessories);

  return (
    <article className="recommendation-card recommendation-card-page">
      <div className="recommendation-topline">
        <span>{recommendation?.occasion || 'Styled Look'}</span>
        <span>{recommendation?.vibe || 'Personalized'}</span>
      </div>
      <h3>{recommendation?.title || `Outfit Recommendation ${index + 1}`}</h3>
      {palette.length ? (
        <div className="palette-list">
          {palette.map((color) => (
            <span className="palette-pill" key={color}>{normalizeColorName(color)}</span>
          ))}
        </div>
      ) : null}
      <ul className="piece-list">
        <li><strong>Top</strong> {pieces.top || 'Not specified'}</li>
        <li><strong>Bottom</strong> {pieces.bottom || 'Not specified'}</li>
        <li><strong>Footwear</strong> {pieces.footwear || 'Not specified'}</li>
        <li><strong>Outerwear</strong> {pieces.outerwear || 'None needed'}</li>
        <li><strong>Accessories</strong> {accessories.length ? accessories.join(', ') : 'Not specified'}</li>
      </ul>
      {recommendation?.stylingTip ? (
        <p className="recommendation-tip"><strong>Styling tip:</strong> {recommendation.stylingTip}</p>
      ) : null}
      {recommendation?.confidenceNote ? <p className="recommendation-note">{recommendation.confidenceNote}</p> : null}
    </article>
  );
}

function FormFields({ form, onChange }) {
  return (
    <>
      <label className="field">
        <span>For</span>
        <select name="gender" value={form.gender} onChange={onChange}>
          {selectOptions.gender.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Occasion</span>
        <select name="occasion" value={form.occasion} onChange={onChange}>
          {selectOptions.occasion.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Vibe</span>
        <select name="vibe" value={form.vibe} onChange={onChange}>
          {selectOptions.vibe.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Season</span>
        <select name="season" value={form.season} onChange={onChange}>
          {selectOptions.season.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Budget</span>
        <select name="budget" value={form.budget} onChange={onChange}>
          {selectOptions.budget.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Preferred colors</span>
        <input name="colorPalette" value={form.colorPalette} onChange={onChange} placeholder="Black, cream, olive" />
      </label>
      <label className="field field-wide">
        <span>Body type or fit notes</span>
        <input name="bodyType" value={form.bodyType} onChange={onChange} placeholder="Petite, athletic, prefers relaxed fit" />
      </label>
      <label className="field field-wide">
        <span>Extra notes</span>
        <textarea
          name="notes"
          value={form.notes}
          onChange={onChange}
          rows="4"
          placeholder="Mention comfort needs, fabric preferences, or anything you want the stylist to avoid."
        />
      </label>
    </>
  );
}

export default AppShell;
