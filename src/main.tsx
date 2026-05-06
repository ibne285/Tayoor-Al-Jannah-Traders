import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Global error handler for debugging "white screen" issues on some devices
window.onerror = function(message, source, lineno, colno, error) {
  const root = document.getElementById('root');
  if (root && root.innerHTML === '') {
    root.innerHTML = `
      <div style="padding: 20px; color: red; font-family: sans-serif;">
        <h1 style="font-size: 18px;">Application Error</h1>
        <p style="font-size: 14px;">${message}</p>
        <pre style="font-size: 10px; background: #eee; padding: 10px; overflow: auto;">
${error?.stack || 'No stack trace available'}
        </pre>
        <button onclick="window.location.reload()" style="padding: 10px; background: #059669; color: white; border: none; border-radius: 5px;">Reload App</button>
      </div>
    `;
  }
  return false;
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
