import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css'; // prima di App: gli stili dei componenti devono prevalere
import App from './App';

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App />
    </StrictMode>
);
