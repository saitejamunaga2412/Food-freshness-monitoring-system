import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Leaf,
  Microscope,
  ShieldCheck,
  Sparkles,
  ThermometerSnowflake,
  TrendingUp
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import { PageTransition, Reveal } from '../components/MotionPrimitives';
import './Landing.css';

const WORKFLOW_STEPS = [
  {
    step: '01',
    icon: Camera,
    title: 'Capture or Upload Sample',
    description:
      'Use a live camera feed or upload a high-resolution image of produce directly from your receiving dock or kitchen.'
  },
  {
    step: '02',
    icon: Microscope,
    title: 'MobileNetV2 Visual Inspection',
    description:
      'Our TensorFlow deep-learning engine evaluates surface texture, coloration, and spoilage markers in seconds.'
  },
  {
    step: '03',
    icon: ClipboardCheck,
    title: 'Classification & Confidence',
    description:
      'Receive an explicit Fresh, Near Expiry, or Spoiled classification paired with a calibrated freshness score and model confidence.'
  },
  {
    step: '04',
    icon: ThermometerSnowflake,
    title: 'Actionable Storage Guidance',
    description:
      'Log items to inventory with temperature, humidity, packaging, and shelf-life recommendations to prevent waste.'
  }
];

const CAPABILITIES = [
  {
    icon: ShieldCheck,
    title: 'Reliable Quality Gates',
    description:
      'Standardize produce inspection across receiving, cold storage, and retail display with consistent visual scoring.'
  },
  {
    icon: Leaf,
    title: 'Waste Reduction & Triage',
    description:
      'Identify near-expiry batches early so teams can prioritize use, discount, or route spoiled items to composting.'
  },
  {
    icon: TrendingUp,
    title: 'Live Inventory Telemetry',
    description:
      'Track freshness distribution, category health scores, and recent scan history in one unified workspace.'
  }
];

const Landing = () => {
  const { isAuthenticated } = useAuth();

  return (
    <PageTransition className="landing-page">
      {/* Navigation */}
      <header className="landing-nav">
        <div className="landing-container nav-inner">
          <Link to="/" aria-label="FreshDetect Home">
            <BrandLogo />
          </Link>

          <nav className="nav-links" aria-label="Primary">
            <a href="#how-it-works" className="nav-item">How It Works</a>
            <a href="#features" className="nav-item">Capabilities</a>
            <a href="#about" className="nav-item">System</a>
          </nav>

          <div className="nav-actions">
            {isAuthenticated ? (
              <Link to="/dashboard" className="btn btn-primary">
                Open Dashboard <ArrowRight size={16} />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost">Sign In</Link>
                <Link to="/register" className="btn btn-primary">
                  Get Started <ArrowRight size={16} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="hero-section">
        <div className="landing-container hero-grid">
          <div className="hero-copy">
            <div className="hero-eyebrow">
              <Sparkles size={14} />
              <span>Food Quality &amp; Freshness Intelligence</span>
            </div>
            <h1 className="hero-title">
              Precision freshness inspection for modern food operations.
            </h1>
            <p className="hero-subtitle">
              Evaluate produce quality in seconds using computer vision. FreshDetect pairs
              a trained deep-learning classification model with storage guidance and real-time
              inventory tracking.
            </p>
            <div className="hero-cta-row">
              <Link to={isAuthenticated ? '/scanner' : '/register'} className="btn btn-primary btn-lg">
                {isAuthenticated ? 'Launch Freshness Scanner' : 'Create Free Account'}
                <ArrowRight size={18} />
              </Link>
              <a href="#how-it-works" className="btn btn-secondary btn-lg">
                See How It Works
              </a>
            </div>
            <div className="hero-trust-row">
              <div className="trust-item">
                <CheckCircle2 size={16} className="trust-icon" />
                <span>MobileNetV2 Deep Learning</span>
              </div>
              <div className="trust-item">
                <CheckCircle2 size={16} className="trust-icon" />
                <span>Live Camera &amp; Upload</span>
              </div>
              <div className="trust-item">
                <CheckCircle2 size={16} className="trust-icon" />
                <span>Cold-Chain Storage Tips</span>
              </div>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-showcase-card">
              <div className="showcase-header">
                <div>
                  <span className="showcase-kicker">Inspection Pipeline</span>
                  <h3>Produce Quality Matrix</h3>
                </div>
                <span className="status-badge status-fresh">Model Ready</span>
              </div>

              <div className="showcase-illustration" aria-hidden="true">
                <svg viewBox="0 0 360 190" fill="none" xmlns="http://www.w3.org/2000/svg" className="showcase-svg">
                  <rect width="360" height="190" rx="14" fill="#122d22" />
                  <circle cx="95" cy="95" r="56" fill="rgba(34, 107, 71, 0.25)" stroke="rgba(230, 242, 235, 0.22)" strokeDasharray="4 4" />
                  <path d="M95 56C116 56 132 73 132 95C132 117 116 134 95 134C74 134 58 117 58 95C58 73 74 56 95 56Z" fill="#226b47" stroke="#e6f2eb" strokeWidth="2" />
                  <path d="M95 56C95 46 103 39 112 38" stroke="#b48534" strokeWidth="2.5" strokeLinecap="round" />
                  <path d="M180 62H318" stroke="rgba(247,244,236,0.18)" strokeWidth="1.5" />
                  <rect x="180" y="76" width="138" height="10" rx="5" fill="rgba(247,244,236,0.12)" />
                  <rect x="180" y="76" width="118" height="10" rx="5" fill="#226b47" />
                  <rect x="180" y="102" width="138" height="10" rx="5" fill="rgba(247,244,236,0.12)" />
                  <rect x="180" y="102" width="94" height="10" rx="5" fill="#b48534" />
                  <rect x="180" y="128" width="138" height="10" rx="5" fill="rgba(247,244,236,0.12)" />
                  <rect x="180" y="128" width="42" height="10" rx="5" fill="#b63327" />
                </svg>
              </div>

              <div className="showcase-states">
                <div className="showcase-state-row">
                  <span className="status-badge status-fresh">Fresh</span>
                  <span>Optimal cold-chain storage &amp; shelf-life guidance</span>
                </div>
                <div className="showcase-state-row">
                  <span className="status-badge status-near-expiry">Near Expiry</span>
                  <span>Priority dispatch &amp; consumption window alerts</span>
                </div>
                <div className="showcase-state-row">
                  <span className="status-badge status-spoiled">Spoiled</span>
                  <span>Defect region highlight &amp; composting disposal guide</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="section-band section-cream">
        <div className="landing-container">
          <Reveal>
            <div className="section-header">
              <span className="section-kicker">Workflow</span>
              <h2 className="section-title">From sample capture to storage decision</h2>
              <p className="section-desc">
                A four-step inspection pipeline designed for speed, clarity, and repeatable quality control.
              </p>
            </div>
          </Reveal>

          <div className="steps-grid">
            {WORKFLOW_STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.step} delay={idx * 0.08}>
                  <article className="surface-card step-card">
                    <div className="step-card-top">
                      <div className="step-icon-box">
                        <Icon size={20} />
                      </div>
                      <span className="font-mono step-number">{item.step}</span>
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Capabilities / Features */}
      <section id="features" className="section-band">
        <div className="landing-container">
          <Reveal>
            <div className="section-header">
              <span className="section-kicker">Capabilities</span>
              <h2 className="section-title">Built for food safety, clarity, and zero waste</h2>
              <p className="section-desc">
                Every scan connects directly to your inventory ledger and storage recommendations.
              </p>
            </div>
          </Reveal>

          <div className="features-grid">
            {CAPABILITIES.map((cap, idx) => {
              const Icon = cap.icon;
              return (
                <Reveal key={cap.title} delay={idx * 0.08}>
                  <article className="surface-card surface-card-hover feature-card">
                    <div className="feature-icon-wrap">
                      <Icon size={22} />
                    </div>
                    <h3>{cap.title}</h3>
                    <p>{cap.description}</p>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* About the System */}
      <section id="about" className="section-band section-forest">
        <div className="landing-container about-grid">
          <Reveal>
            <div className="about-copy">
              <span className="section-kicker kicker-light">System Architecture</span>
              <h2 className="section-title title-light">
                Scientific computer vision backed by a full-stack operations ledger
              </h2>
              <p className="about-desc">
                FreshDetect separates visual inference from operational state: a dedicated Python
                FastAPI + TensorFlow service handles image classification, while our Node.js API
                and MongoDB store manage authenticated user sessions, scan history, and inventory batches.
              </p>
              <div className="about-actions">
                <Link to={isAuthenticated ? '/dashboard' : '/login'} className="btn btn-accent btn-lg">
                  {isAuthenticated ? 'Go to Workspace' : 'Sign In to Workspace'}
                  <ArrowRight size={18} />
                </Link>
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="architecture-panel">
              <div className="arch-row">
                <span className="arch-label">Vision Engine</span>
                <span className="arch-value font-mono">TensorFlow / MobileNetV2</span>
              </div>
              <div className="arch-row">
                <span className="arch-label">Inference API</span>
                <span className="arch-value font-mono">FastAPI + OpenCV / PIL</span>
              </div>
              <div className="arch-row">
                <span className="arch-label">Application Server</span>
                <span className="arch-value font-mono">Express.js + JWT Auth</span>
              </div>
              <div className="arch-row">
                <span className="arch-label">Persistence</span>
                <span className="arch-value font-mono">MongoDB (Inventory &amp; Scan History)</span>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Footer */}
      <footer className="landing-footer">
        <div className="landing-container footer-inner">
          <BrandLogo size="sm" />
          <p className="footer-copy">
            FreshDetect — Food Freshness &amp; Quality Monitoring Platform
          </p>
        </div>
      </footer>
    </PageTransition>
  );
};

export default Landing;
