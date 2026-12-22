import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import { PageTransition } from '../components/MotionPrimitives';
import './Auth.css';

const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await register({
        name: name.trim(),
        email: email.trim(),
        password
      });
      if (data.token) {
        navigate('/dashboard', { replace: true });
      } else {
        navigate('/login');
      }
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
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
          <h1>Standardize produce inspection across your team.</h1>
          <p>
            Create an operator or administrator account to scan produce samples, save batches
            to inventory, and review freshness trends.
          </p>
        </div>

        <div className="auth-brand-footer">
          <span>Bcrypt Password Hashing</span>
          <span>•</span>
          <span>Role-Based Access</span>
        </div>
      </div>

      <div className="auth-form-pane">
        <div className="auth-card">
          <div className="auth-mobile-logo">
            <BrandLogo />
          </div>

          <div className="auth-card-header">
            <h2>Create your account</h2>
            <p>Set up access to the FreshDetect workspace.</p>
          </div>

          {error && (
            <div className="alert-banner alert-error" role="alert">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <div className="field-group">
              <label htmlFor="reg-name" className="field-label">Full Name</label>
              <div className="input-wrap">
                <User size={17} className="input-icon-left" />
                <input
                  id="reg-name"
                  type="text"
                  className="field-input has-icon"
                  placeholder="Dr. Ananya Rao"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="reg-email" className="field-label">Email Address</label>
              <div className="input-wrap">
                <Mail size={17} className="input-icon-left" />
                <input
                  id="reg-email"
                  type="email"
                  className="field-input has-icon"
                  placeholder="ananya@freshdetect.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="reg-password" className="field-label">Password (min. 6 characters)</label>
              <div className="input-wrap">
                <Lock size={17} className="input-icon-left" />
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  className="field-input has-icon has-right-btn"
                  placeholder="Create a secure password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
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
              {submitting ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <p className="auth-switch-text">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </PageTransition>
  );
};

export default Register;
