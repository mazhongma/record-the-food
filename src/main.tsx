import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { seedDemoData } from './dev/demoSeed';
import './styles/app.css';

if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo')) {
  seedDemoData();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
