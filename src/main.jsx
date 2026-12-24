import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './lib/auth.jsx';
import { LangProvider } from './lib/i18n.jsx';
import App from './App.jsx';
import './styles/global.css';
import './styles/components.css';
import './styles/pages.css';
import './styles/theme-clinical.css'; // Option A theme. Remove this line to go back to the editorial design.

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <LangProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </LangProvider>
    </BrowserRouter>
  </StrictMode>
);
