import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate, useLocation, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  PackageSearch,
  ScanLine,
  UserCog,
  LogOut,
  Menu,
  X,
  ExternalLink
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from './BrandLogo';
import './Layout.css';

const PAGE_TITLES = {
  '/dashboard': {
    title: 'Operations Overview',
    subtitle: 'Live freshness telemetry, category health, and recent inspection activity.'
  },
  '/scanner': {
    title: 'Freshness Scanner',
    subtitle: 'Upload produce imagery or capture via camera for MobileNetV2 classification.'
  },
  '/inventory': {
    title: 'Produce Inventory',
    subtitle: 'Track batch freshness scores, shelf-life estimates, and storage actions.'
  },
  '/profile': {
    title: 'Profile & Security',
    subtitle: 'Manage your workspace identity, role, and account password.'
  }
};

const Layout = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const currentMeta = PAGE_TITLES[location.pathname] || {
    title: 'Workspace',
    subtitle: 'FreshDetect Food Quality Intelligence'
  };

  const initials = (user?.name || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <div className="workspace-shell">
      {mobileMenuOpen && (
        <div
          className="sidebar-backdrop"
          onClick={closeMobileMenu}
          aria-hidden="true"
        />
      )}

      <aside className={`workspace-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="sidebar-top">
          <div className="sidebar-brand-row">
            <Link to="/" onClick={closeMobileMenu}>
              <BrandLogo light size="sm" />
            </Link>
            <button
              type="button"
              className="mobile-close-btn"
              onClick={closeMobileMenu}
              aria-label="Close navigation menu"
            >
              <X size={20} />
            </button>
          </div>

          <nav className="sidebar-nav" aria-label="Workspace Navigation">
            <NavLink
              to="/dashboard"
              onClick={closeMobileMenu}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <LayoutDashboard size={18} />
              <span>Dashboard</span>
            </NavLink>

            <NavLink
              to="/scanner"
              onClick={closeMobileMenu}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <ScanLine size={18} />
              <span>Freshness Scanner</span>
            </NavLink>

            <NavLink
              to="/inventory"
              onClick={closeMobileMenu}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <PackageSearch size={18} />
              <span>Inventory</span>
            </NavLink>

            <NavLink
              to="/profile"
              onClick={closeMobileMenu}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <UserCog size={18} />
              <span>Profile &amp; Settings</span>
            </NavLink>
          </nav>
        </div>

        <div className="sidebar-bottom">
          <Link to="/" className="sidebar-secondary-link">
            <ExternalLink size={15} />
            <span>Public Overview</span>
          </Link>

          <div className="sidebar-user-card">
            <div className="user-avatar-sm">{initials}</div>
            <div className="user-meta-sm">
              <span className="user-name-sm">{user?.name || 'User'}</span>
              <span className="user-role-sm">{user?.role || 'Staff'}</span>
            </div>
          </div>

          <button type="button" className="sidebar-logout-btn" onClick={handleLogout}>
            <LogOut size={17} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="workspace-main">
        <header className="workspace-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="topbar-title">{currentMeta.title}</h1>
              <p className="topbar-subtitle">{currentMeta.subtitle}</p>
            </div>
          </div>

          <Link to="/profile" className="topbar-user-pill" title="Profile & Settings">
            <span className="topbar-avatar">{initials}</span>
            <span className="topbar-user-text">
              <strong>{user?.name || 'Operator'}</strong>
              <small>{user?.role || 'Staff'}</small>
            </span>
          </Link>
        </header>

        <main className="workspace-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
