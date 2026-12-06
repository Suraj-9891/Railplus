import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { store } from './store';
import App from './App';
import './index.css';

// Capture early beforeinstallprompt events fired before React mounts PWAProvider
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    window.__railpulseDeferredInstallPrompt = event;
  });
  window.addEventListener('appinstalled', () => {
    window.__railpulseDeferredInstallPrompt = null;
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </React.StrictMode>
);
