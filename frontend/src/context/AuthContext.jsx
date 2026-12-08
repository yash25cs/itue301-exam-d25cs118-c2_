// context/AuthContext.jsx
// Global authentication state shared through React Context.
// Any component can call useAuth() to get { user, token, role, login, logout }
// without passing props down through every level ("prop drilling").
import { createContext, useContext, useState } from 'react';

const TOKEN_KEY = 'medislot_token';
const USER_KEY = 'medislot_user';

const AuthContext = createContext(null);

// Reads the saved user from localStorage so a page refresh keeps you logged in.
function readStoredUser() {
  try {
    const saved = localStorage.getItem(USER_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  // The function form of useState runs only once, on the first render.
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(readStoredUser);

  // role is derived from user – no separate state needed.
  const role = user ? user.role : null;

  // Called after a successful login/registration with the API response.
  function login(newToken, newUser) {
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  }

  // Clears everything – used by the Logout button and when the API returns 401.
  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }

  const value = { user, token, role, login, logout };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Custom hook: a short way to read the context (uses useContext internally).
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return context;
}
