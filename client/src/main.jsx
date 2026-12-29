import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import { NoticeProvider } from './components/Notice.jsx';
import { applySettings, readSettings } from './accessibility.js';
import { restoreHandwriting } from './handwriting.js';
import { restoreLanguage } from './language.js';
import { watchCrystals } from './crystal.js';
// Courier Prime: typewriter font, bundled with the site (no Google Fonts request at runtime).
import '@fontsource/courier-prime/400.css';
import '@fontsource/courier-prime/700.css';
import '@fontsource/courier-prime/400-italic.css';
import './styles.css';

// Before the first render, so a visitor's own settings don't appear with a flash.
applySettings(readSettings());
restoreHandwriting();
restoreLanguage();
watchCrystals();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <NoticeProvider>
          <App />
        </NoticeProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
