// components/NavBar.jsx
// Top navigation. Uses <Link> so moving between pages never reloads the browser.
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function NavBar() {
  const { user, role, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  // Links depend on who is logged in.
  const links =
    role === 'doctor'
      ? [{ to: '/doctor', label: 'Doctor Panel' }]
      : role === 'patient'
        ? [
            { to: '/book', label: 'Book Appointment' },
            { to: '/my-appointments', label: 'My Appointments' },
          ]
        : [];

  function handleLogout() {
    logout();
    setMenuOpen(false);
    navigate('/');
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to={user ? (role === 'doctor' ? '/doctor' : '/my-appointments') : '/'} className="brand">
          <span className="brand-mark" aria-hidden="true">+</span>
          <span>
            Medi<strong>Slot</strong>
          </span>
        </Link>

        {user && (
          <button
            type="button"
            className="menu-toggle"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            ☰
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
              {user.name} <span className="role-chip">{role}</span>
            </span>
            <button type="button" className="btn btn-outline btn-small" onClick={handleLogout}>
              Logout
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}
