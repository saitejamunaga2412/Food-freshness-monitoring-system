import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, Mail, Shield, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageTransition } from '../components/MotionPrimitives';
import './Profile.css';

const Profile = () => {
  const { user, updateProfile, logout } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }

    if (newPassword && newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    setSaving(true);
    try {
      const payload = { name: name.trim() };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }
      await updateProfile(payload);
      setCurrentPassword('');
      setNewPassword('');
      setSuccess('Profile settings updated.');
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageTransition className="profile-wrap">
      <div className="profile-grid">
        <section className="surface-card profile-summary-card">
          <div className="profile-badge-row">
            <div className="profile-avatar-lg">
              {(user?.name || 'U').slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2>{user?.name || 'User'}</h2>
              <span className="status-badge status-fresh">{user?.role || 'Staff'}</span>
            </div>
          </div>

          <div className="profile-meta-list">
            <div className="profile-meta-item">
              <Mail size={16} />
              <span>{user?.email || 'No email on record'}</span>
            </div>
            <div className="profile-meta-item">
              <Shield size={16} />
              <span>JWT Authenticated Session</span>
            </div>
          </div>

          <button type="button" className="btn btn-danger-soft w-full" onClick={() => logout()}>
            Sign Out of Workspace
          </button>
        </section>

        <section className="surface-card profile-form-card">
          <h3>Account &amp; Security Settings</h3>
          <p className="profile-form-desc">
            Update your display name or rotate your workspace password.
          </p>

          {error && (
            <div className="alert-banner alert-error" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="alert-banner alert-success" role="status">
              <CheckCircle2 size={18} />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="profile-form">
            <div className="field-group">
              <label htmlFor="prof-name" className="field-label">Display Name</label>
              <div className="input-wrap">
                <User size={17} className="input-icon-left" />
                <input
                  id="prof-name"
                  type="text"
                  className="field-input has-icon"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="prof-cur-pw" className="field-label">
                Current Password (only required when changing password)
              </label>
              <div className="input-wrap">
                <Lock size={17} className="input-icon-left" />
                <input
                  id="prof-cur-pw"
                  type="password"
                  className="field-input has-icon"
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="prof-new-pw" className="field-label">New Password</label>
              <div className="input-wrap">
                <Lock size={17} className="input-icon-left" />
                <input
                  id="prof-new-pw"
                  type="password"
                  className="field-input has-icon"
                  placeholder="Leave blank to keep current password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving Changes...' : 'Save Changes'}
            </button>
          </form>
        </section>
      </div>
    </PageTransition>
  );
};

export default Profile;
