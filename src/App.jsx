import { startTransition, useDeferredValue, useEffect, useState } from 'react';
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

function App() {
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const deferredRecommendations = useDeferredValue(result?.recommendations ?? []);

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
      {
        threshold: 0.18,
        rootMargin: '0px 0px -8% 0px',
      }
    );

    elements.forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/recommend', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(form),
      });

      const rawText = await response.text();
      const data = rawText ? JSON.parse(rawText) : null;

      if (!response.ok) {
        throw new Error(data?.error || 'Unable to generate recommendations right now.');
      }

      if (!data) {
        throw new Error('The server returned an empty response. Check whether the backend is running and whether the xAI request succeeded.');
      }

      startTransition(() => {
        setResult(data);
      });
    } catch (requestError) {
      setError(requestError.message || 'Something went wrong while requesting recommendations.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <header className="hero" id="top">
        <div className="hero-overlay"></div>
        <nav className="navbar">
          <a href="#top" className="brand">DRESSCRUSH</a>
          <div className="nav-links">
            <a href="#about">About</a>
            <a href="#stylist">AI Stylist</a>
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
            <a href="#stylist" className="btn btn-primary">Try The AI Stylist</a>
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
            <p className="section-tag">AI Stylist</p>
            <h2>Tell DressCrush what you need. Groq handles the outfit planning.</h2>
          </div>

          <div className="stylist-grid">
            <form className="stylist-form reveal-child" style={{ '--delay': '0.14s' }} onSubmit={handleSubmit}>
              <div className="form-grid">
                <label className="field">
                  <span>For</span>
                  <select name="gender" value={form.gender} onChange={handleChange}>
                    {selectOptions.gender.map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Occasion</span>
                  <select name="occasion" value={form.occasion} onChange={handleChange}>
                    {selectOptions.occasion.map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Vibe</span>
                  <select name="vibe" value={form.vibe} onChange={handleChange}>
                    {selectOptions.vibe.map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Season</span>
                  <select name="season" value={form.season} onChange={handleChange}>
                    {selectOptions.season.map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Budget</span>
                  <select name="budget" value={form.budget} onChange={handleChange}>
                    {selectOptions.budget.map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span>Preferred colors</span>
                  <input
                    name="colorPalette"
                    value={form.colorPalette}
                    onChange={handleChange}
                    placeholder="Black, cream, olive"
                  />
                </label>

                <label className="field field-wide">
                  <span>Body type or fit notes</span>
                  <input
                    name="bodyType"
                    value={form.bodyType}
                    onChange={handleChange}
                    placeholder="Petite, athletic, prefers relaxed fit"
                  />
                </label>

                <label className="field field-wide">
                  <span>Extra notes</span>
                  <textarea
                    name="notes"
                    value={form.notes}
                    onChange={handleChange}
                    rows="4"
                    placeholder="Mention comfort needs, fabric preferences, or anything you want the stylist to avoid."
                  />
                </label>
              </div>

              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Creating Your Looks...' : 'Get Recommendations'}
                </button>
              </div>

              {error ? <p className="form-error">{error}</p> : null}
            </form>

            <div className="results-panel reveal-child" style={{ '--delay': '0.24s' }}>
              <div className="results-header">
                <p className="section-tag">Results</p>
                <h3>Your outfit recommendations appear here.</h3>
              </div>

              {result ? (
                <>
                  <p className="results-summary">{result.summary}</p>
                  <div className="recommendation-list">
                    {deferredRecommendations.map((recommendation) => (
                      <article className="recommendation-card" key={recommendation.title}>
                        <div className="recommendation-topline">
                          <span>{recommendation.occasion}</span>
                          <span>{recommendation.vibe}</span>
                        </div>
                        <h4>{recommendation.title}</h4>
                        <div className="palette-list">
                          {recommendation.palette.map((color) => (
                            <span className="palette-pill" key={color}>{color}</span>
                          ))}
                        </div>
                        <ul className="piece-list">
                          <li><strong>Top</strong> {recommendation.pieces.top}</li>
                          <li><strong>Bottom</strong> {recommendation.pieces.bottom}</li>
                          <li><strong>Footwear</strong> {recommendation.pieces.footwear}</li>
                          <li><strong>Outerwear</strong> {recommendation.pieces.outerwear}</li>
                          <li><strong>Accessories</strong> {recommendation.pieces.accessories.join(', ')}</li>
                        </ul>
                        <p className="recommendation-tip"><strong>Styling tip:</strong> {recommendation.stylingTip}</p>
                        <p className="recommendation-note">{recommendation.confidenceNote}</p>
                      </article>
                    ))}
                  </div>
                </>
              ) : (
                <div className="results-placeholder">
                  <p>Choose the occasion, vibe, and budget, then let Groq generate three tailored outfit directions for you.</p>
                  <ul className="placeholder-list">
                    <li>Structured output keeps the recommendations clean and easy to render.</li>
                    <li>You can tune prompts later without rebuilding the whole frontend.</li>
                    <li>This section is ready for real API-backed fashion results.</li>
                  </ul>
                </div>
              )}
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
              <p>
                DressCrush helps you discover outfits that truly match your personality, vibe, and everyday needs.
              </p>
            </div>

            <div className="about-copy reveal-child" style={{ '--delay': '0.24s' }}>
              <p>
                From casual plans to standout occasions, the platform turns your preferences into practical outfit ideas you can actually wear with confidence.
              </p>
              <p>
                It is built to reduce decision fatigue, surface flattering combinations, and help you try styles you might have missed on your own.
              </p>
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
          <a href="#stylist" className="btn btn-primary reveal-child" style={{ '--delay': '0.3s' }}>Generate My Looks</a>

          <div className="cta-footer reveal-child" style={{ '--delay': '0.38s' }}>
            <p>DressCrush</p>
            <p>Your Personal AI Stylist</p>
            <p>Powered by React, Express, and Groq</p>
          </div>
        </section>
      </main>
    </>
  );
}

export default App;
