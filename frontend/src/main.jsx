// main.jsx – the entry point. Mounts <App /> into <div id="root"> in index.html.
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import App from './App.jsx';
import './index.css';

// BrowserRouter enables client-side routing (URL changes without page reloads).
// AuthProvider makes user/token/role/login/logout available to every component.
// (React.StrictMode is left out on purpose: in development it runs every effect twice,
//  which would show two identical API calls in the Network tab and confuse the demo.)
createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <App />
    </AuthProvider>
  </BrowserRouter>
);
