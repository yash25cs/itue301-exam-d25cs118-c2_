// components/NavBar.jsx
// Top navigation. Uses <Link> so moving between pages never reloads the browser.
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// The MediSlot logo: a plus sign made of four "slots" around a centre square.
function BrandMark() {
  return (
    <svg className="brand-mark" width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <rect width="30" height="30" rx="7" fill="#0f1e33" />
      <rect x="12" y="5" width="6" height="6" rx="1.5" fill="#7fd1c7" />
      <rect x="12" y="19" width="6" height="6" rx="1.5" fill="#7fd1c7" />
      <rect x="5" y="12" width="6" height="6" rx="1.5" fill="#7fd1c7" />
      <rect x="19" y="12" width="6" height="6" rx="1.5" fill="#7fd1c7" />
      <rect x="12" y="12" width="6" height="6" rx="1.5" fill="#ffffff" />
    </svg>
  );
}

export default function NavBar() {
  const { user, role, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  // Links depend on who is logged in.
  const links =
    role === 'doctor'
      ? [{ to: '/doctor', label: 'Doctor panel' }]
      : role === 'patient'
        ? [
            { to: '/book', label: 'Book appointment' },
            { to: '/my-appointments', label: 'My appointments' },
          ]
        : [];

  function handleLogout() {
    logout();
    setMenuOpen(false);
    navigate('/');
  }

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link to={user ? (role === 'doctor' ? '/doctor' : '/my-appointments') : '/'} className="wordmark">
          <BrandMark />
          <span>
            Medi<em>slot</em>
          </span>
        </Link>

        {user && (
          <button
            type="button"
            className="menu-toggle"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        )}

        {user && (
          <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={location.pathname === link.to ? 'nav-link active' : 'nav-link'}
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            <span className="nav-user">
              {user.name}
              <small>{role}</small>
            </span>
            <button type="button" className="btn btn-outline btn-small nav-logout" onClick={handleLogout}>
              Log out
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}
