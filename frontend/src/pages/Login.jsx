import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import { PageTransition } from '../components/MotionPrimitives';
import './Auth.css';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login, isAuthenticated, sessionMessage, clearSessionMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from?.pathname || '/dashboard';

  useEffect(() => {
    if (isAuthenticated) {
      navigate(fromPath, { replace: true });
    }
  }, [isAuthenticated, navigate, fromPath]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    clearSessionMessage();
    setSubmitting(true);

    try {
      await login(email.trim(), password);
      navigate(fromPath, { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition className="auth-shell">
      <div className="auth-brand-pane">
        <div className="auth-brand-top">
          <Link to="/" className="auth-back-link">
            <ArrowLeft size={16} /> Back to overview
          </Link>
          <BrandLogo light size="lg" />
        </div>

        <div className="auth-brand-body">
          <h1>Food quality intelligence, built for daily operations.</h1>
          <p>
            Inspect produce freshness in real time, monitor shelf-life risk across batches,
            and maintain an auditable record of every scan.
          </p>
        </div>

        <div className="auth-brand-footer">
          <span>MobileNetV2 Vision Engine</span>
          <span>•</span>
          <span>JWT Protected Workspace</span>
        </div>
      </div>

      <div className="auth-form-pane">
        <div className="auth-card">
          <div className="auth-mobile-logo">
            <BrandLogo />
          </div>

          <div className="auth-card-header">
            <h2>Sign in to FreshDetect</h2>
            <p>Enter your workspace credentials to continue.</p>
          </div>

          {(error || sessionMessage) && (
            <div className="alert-banner alert-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>{error || sessionMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <div className="field-group">
              <label htmlFor="login-email" className="field-label">Email Address</label>
              <div className="input-wrap">
                <Mail size={17} className="input-icon-left" />
                <input
                  id="login-email"
                  type="email"
                  className="field-input has-icon"
                  placeholder="you@organization.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="login-password" className="field-label">Password</label>
              <div className="input-wrap">
                <Lock size={17} className="input-icon-left" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="field-input has-icon has-right-btn"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary w-full btn-lg" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="auth-switch-text">
            Don&apos;t have an account? <Link to="/register">Create one</Link>
          </p>
        </div>
      </div>
    </PageTransition>
  );
};

export default Login;
