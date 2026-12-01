import React from 'react'; import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom'; import App from './App'; import ErrorBoundary from './components/ErrorBoundary'; import './index.css';

// depois de um deploy novo, arquivos antigos deixam de existir: recarrega uma vez
window.addEventListener('vite:preloadError', () => {
  if (!sessionStorage.getItem('reloaded-after-deploy')) { sessionStorage.setItem('reloaded-after-deploy', '1'); location.reload(); }
});

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><ErrorBoundary><BrowserRouter><App /></BrowserRouter></ErrorBoundary></React.StrictMode>);