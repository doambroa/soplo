import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';
import web from './webapi';
if (!window.soplo) { window.soplo = web; document.documentElement.classList.add('web'); if (/[?&]embed\b/.test(location.search)) document.documentElement.classList.add('embed'); }
createRoot(document.getElementById('root')).render(<App />);
