import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { I18nProvider } from './i18n';
import { RouterProvider } from './lib/router';
import { SiteDataProvider } from './lib/siteData';
import './styles/global.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider>
      <I18nProvider>
        <SiteDataProvider>
          <App />
        </SiteDataProvider>
      </I18nProvider>
    </RouterProvider>
  </StrictMode>,
);
