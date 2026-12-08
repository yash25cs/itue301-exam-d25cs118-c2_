// main.jsx – the entry point. Mounts <App /> into <div id="root"> in index.html.
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import App from './App.jsx';

// Self-hosted fonts (npm @fontsource packages) – bundled by Vite, so the app
// looks the same even without internet. Only the weights we use are imported.
import '@fontsource/newsreader/500.css'; // serif: headings and big numbers
import '@fontsource/newsreader/500-italic.css';
import '@fontsource/ibm-plex-sans/400.css'; // sans: body text
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css'; // mono: times, fees, appointment numbers
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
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
